//! Router, status bersama, dan lapisan yang berlaku untuk semua route.

use std::net::SocketAddr;
use std::sync::Arc;
use std::time::{Duration, Instant};

use axum::extract::{ConnectInfo, MatchedPath, Request, State};
use axum::http::{HeaderValue, Method, StatusCode, header};
use axum::middleware::{self, Next};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use sqlx::PgPool;
use tower_http::cors::{AllowOrigin, CorsLayer};
use tower_http::limit::RequestBodyLimitLayer;
use tower_http::timeout::TimeoutLayer;

use crate::admin;
use crate::batas::Pembatas;
use crate::config::Config;
use crate::klien;
use crate::kunci::Kunci;
use crate::{bank, izubot, pengunjung};

pub struct Isi {
    pub db: PgPool,
    pub cfg: Config,
    pub kunci: Kunci,
    pub batas_bank: Pembatas,
    pub batas_pengunjung: Pembatas,
    pub izubot: izubot::Izubot,
    pub batas_admin: Pembatas,
    pub admin: Option<Arc<admin::Admin>>,
}

pub type Status = Arc<Isi>;

impl Isi {
    pub fn baru(db: PgPool, cfg: Config) -> Status {
        let kunci = Kunci::dari_rahasia(&cfg.bank_kunci);
        let izubot = izubot::Izubot::baru(&cfg.izubot);
        // Config.dari_env sudah memuat kunci GitHub App sekali; di sini hanya dirakit ulang.
        let admin = cfg
            .admin
            .clone()
            .map(|k| Arc::new(admin::Admin::baru(k).expect("konfigurasi admin sudah divalidasi")));
        Arc::new(Self {
            db,
            cfg,
            kunci,
            batas_bank: Pembatas::baru(30, Duration::from_secs(60)),
            batas_pengunjung: Pembatas::baru(120, Duration::from_secs(60)),
            izubot,
            batas_admin: Pembatas::baru(300, Duration::from_secs(60)),
            admin,
        })
    }
}

async fn kenali(State(s): State<Status>, mut req: Request, next: Next) -> Response {
    let peer = req.extensions().get::<ConnectInfo<SocketAddr>>().map(|c| c.0);
    let k = klien::kenali(req.headers(), peer, s.cfg.proxy_kunci.as_deref());
    let jalur = req.uri().path();
    let pembatas = if jalur.starts_with("/bank/") {
        Some(&s.batas_bank)
    } else if jalur.starts_with("/pengunjung/") {
        Some(&s.batas_pengunjung)
    } else if jalur.starts_with("/izubot/") {
        Some(&s.izubot.batas_ip)
    } else if jalur.starts_with("/auth") || jalur.starts_with("/api/") {
        Some(&s.batas_admin)
    } else {
        None
    };
    if let Some(p) = pembatas
        && let Err(detik) = p.izinkan(&k.alamat, Instant::now())
    {
        if jalur.starts_with("/izubot/") {
            izubot::tolak(&s, "laju_ip").await;
        }
        return (
            StatusCode::TOO_MANY_REQUESTS,
            [(header::RETRY_AFTER, detik.to_string())],
            "Terlalu banyak permintaan.",
        )
            .into_response();
    }
    // Izubot hanya lewat server situs (yang sudah mengecek Turnstile dan asal). Pemakaian punya
    // kunci Bearer sendiri untuk Agent OS. Tanpa PROXY_KUNCI (dev lokal) semua diizinkan.
    if jalur.starts_with("/izubot/") && jalur != "/izubot/pemakaian" && s.cfg.proxy_kunci.is_some() && !k.lewat_proxy {
        izubot::tolak(&s, "asal").await;
        return (StatusCode::FORBIDDEN, Json(serde_json::json!({ "galat": "asal" }))).into_response();
    }
    req.extensions_mut().insert(k);
    next.run(req).await
}

/// Satu baris log per permintaan: metode, pola route (bukan URL penuh, jadi query tidak tercatat),
/// status, dan lama. Header, cookie, dan isi tidak pernah dicatat.
async fn catat(req: Request, next: Next) -> Response {
    let metode = req.method().clone();
    let pola = req
        .extensions()
        .get::<MatchedPath>()
        .map(|p| p.as_str().to_string())
        .unwrap_or_else(|| "lain".into());
    let mulai = Instant::now();
    let r = next.run(req).await;
    tracing::info!(metode = %metode, route = %pola, status = r.status().as_u16(), ms = mulai.elapsed().as_millis() as u64, "permintaan");
    r
}

async fn sehat(State(s): State<Status>) -> Response {
    let db = tokio::time::timeout(
        Duration::from_secs(3),
        sqlx::query_scalar!("select 1 as \"satu!\"").fetch_one(&s.db),
    )
    .await;
    let ok = matches!(db, Ok(Ok(1)));
    let status = if ok { StatusCode::OK } else { StatusCode::SERVICE_UNAVAILABLE };
    let isi = serde_json::json!({ "status": if ok { "ok" } else { "gangguan" }, "db": if ok { "ok" } else { "gagal" }, "versi": env!("CARGO_PKG_VERSION") });
    (status, [(header::CACHE_CONTROL, "no-store")], Json(isi)).into_response()
}

pub fn router(s: Status) -> Router {
    let asal: Vec<HeaderValue> = s.cfg.asal_diizinkan.iter().filter_map(|a| a.parse().ok()).collect();
    let cors = CorsLayer::new()
        .allow_origin(AllowOrigin::list(asal))
        .allow_methods([Method::POST])
        .allow_headers([header::CONTENT_TYPE])
        .max_age(Duration::from_secs(3600));
    let pengunjung = Router::new()
        .route("/pengunjung/peristiwa", post(pengunjung::catat))
        .route("/pengunjung/persetujuan", post(pengunjung::persetujuan))
        .route("/pengunjung/hapus", post(pengunjung::hapus))
        .layer(cors);

    let umum = Router::new()
        .route("/health", get(sehat))
        .route("/bank/masuk", post(bank::masuk))
        .route("/bank/sesi", get(bank::sesi))
        .route("/bank/keluar", post(bank::keluar))
        // Izubot hanya dipanggil server situs, jadi tanpa CORS. Jawaban tanya berupa SSE: batas
        // waktu 10 detik di bawah hanya berlaku sampai header terkirim, bukan untuk alirannya.
        .route("/izubot/sesi", post(izubot::sesi))
        .route("/izubot/tanya", post(izubot::tanya))
        .route("/izubot/umpan", post(izubot::umpan))
        .route("/izubot/kenal", post(izubot::kenal))
        .route("/izubot/hapus", post(izubot::hapus))
        .route("/izubot/pemakaian", get(izubot::pakai::pemakaian))
        .merge(pengunjung)
        .layer(middleware::from_fn_with_state(s.clone(), kenali))
        .layer(middleware::from_fn(catat))
        .layer(RequestBodyLimitLayer::new(16 * 1024))
        .layer(TimeoutLayer::with_status_code(StatusCode::GATEWAY_TIMEOUT, Duration::from_secs(10)))
        .with_state(s.clone());
    // Proxy admin membawa batas badan dan batas waktunya sendiri (commit memuat berkas, bisa jauh di
    // atas 16 KB), jadi digabung sesudah lapisan di atas dan hanya memakai pembatas laju dan log.
    let admin = admin::router(s.admin.clone())
        .layer(middleware::from_fn_with_state(s, kenali))
        .layer(middleware::from_fn(catat));
    umum.merge(admin)
}

/// Bersih-bersih tiap jam: garam lewat dua hari dibuang (sidik IP lama jadi tidak bisa dicocokkan
/// lagi), catatan percobaan yang jendelanya sudah lewat dihapus, sesi Izubot lewat 7 hari dibuang.
pub async fn bersih(db: &PgPool, jendela: Duration) -> sqlx::Result<()> {
    sqlx::query!("delete from pengunjung.garam where tanggal < (now() at time zone 'utc')::date - 1")
        .execute(db)
        .await?;
    sqlx::query!(
        "delete from bank.percobaan where mulai < now() - make_interval(secs => $1)",
        jendela.as_secs_f64()
    )
    .execute(db)
    .await?;
    izubot::bersih(db).await
}
