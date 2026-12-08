//! Uji ujung ke ujung obrolan Izubot: router sungguhan, Postgres per tes (`#[sqlx::test]`), dan dua
//! server palsu di proses yang sama, Turnstile dan gateway LLM. LLM palsu mengalirkan potongan SSE
//! seperti LiteLLM, mencatat tiap permintaan, dan tahu bila koneksinya diputus di tengah.

use std::collections::HashMap;
use std::convert::Infallible;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use axum::Router;
use axum::body::{Body, Bytes};
use axum::extract::{Form, State};
use axum::http::{HeaderMap, Request, StatusCode, header};
use axum::response::{IntoResponse, Response};
use axum::routing::post;
use http_body_util::BodyExt;
use portofolio_api::app::{self, Isi, Status};
use portofolio_api::config::{Config, KonfigIzubot};
use serde_json::{Value, json};
use sqlx::PgPool;
use tower::ServiceExt;

const RAHASIA: &[u8] = b"rahasia-uji-yang-panjangnya-32-byte!!";
const PERANGKAT: &str = "0b5d6a3e-6f6e-4c39-9a3e-2b8f1f8f0a11";
const KUNCI_PAKAI: &str = "kunci-pemakaian-uji-panjangnya-32-karakter";
/// Pertanyaan yang tidak cocok dengan aturan maupun contoh FAQ, jadi jatuh ke LLM.
const SULIT: &str = "Why did Farrez pick Postgres over SQLite for the guest code store last year?";

fn cfg(c: KonfigIzubot) -> Config {
    Config {
        database_url: String::new(),
        bank_kunci: RAHASIA.to_vec(),
        proxy_kunci: None,
        asal_diizinkan: vec![],
        alamat_dengar: "127.0.0.1:0".parse().unwrap(),
        cookie_aman: true,
        bank_batas_gagal: 10,
        bank_jendela: Duration::from_secs(900),
        db_maks_koneksi: 2,
        izubot: c,
        admin: None,
    }
}

fn izubot_dasar(llm: Option<&str>) -> KonfigIzubot {
    KonfigIzubot {
        tanpa_turnstile: true,
        llm_url: llm.unwrap_or("http://127.0.0.1:1").to_string(),
        llm_kunci: llm.map(|_| "kunci-llm-uji".to_string()),
        llm_waktu: Duration::from_secs(3),
        pemakaian_kunci: Some(KUNCI_PAKAI.as_bytes().to_vec()),
        ..Default::default()
    }
}

fn isi(db: &PgPool, c: KonfigIzubot) -> (Status, Router) {
    let s = Isi::baru(db.clone(), cfg(c));
    (s.clone(), app::router(s))
}

async fn layani(r: Router) -> String {
    let l = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let a = l.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(l, r).await.unwrap() });
    format!("http://{a}")
}

// ---- LLM palsu -----------------------------------------------------------------------------

#[derive(Clone, Default)]
struct Naskah {
    status: u16,
    potong: Vec<(u64, String)>,
    tahan: bool,
}

fn teks(t: &str) -> String {
    format!("data: {}\n\n", json!({ "choices": [{ "delta": { "content": t } }] }))
}

fn naskah(potong: &[&str]) -> Naskah {
    let mut p: Vec<(u64, String)> = potong.iter().map(|t| (5, teks(t))).collect();
    p.push((
        0,
        format!(
            "data: {}\n\ndata: [DONE]\n\n",
            json!({ "choices": [], "usage": { "prompt_tokens": 900, "completion_tokens": 40 } })
        ),
    ));
    Naskah {
        status: 200,
        potong: p,
        tahan: false,
    }
}

#[derive(Default)]
struct Palsu {
    naskah: HashMap<String, Naskah>,
    minta: AtomicUsize,
    isi: Mutex<Vec<Value>>,
    auth: Mutex<Vec<String>>,
    putus: AtomicBool,
}

struct Penjaga(Arc<Palsu>, bool);
impl Drop for Penjaga {
    fn drop(&mut self) {
        if !self.1 {
            self.0.putus.store(true, Ordering::SeqCst);
        }
    }
}

async fn llm_palsu(State(p): State<Arc<Palsu>>, h: HeaderMap, axum::Json(v): axum::Json<Value>) -> Response {
    p.minta.fetch_add(1, Ordering::SeqCst);
    p.auth.lock().unwrap().push(
        h.get(header::AUTHORIZATION)
            .map(|v| v.to_str().unwrap().to_string())
            .unwrap_or_default(),
    );
    let model = v["model"].as_str().unwrap_or("").to_string();
    p.isi.lock().unwrap().push(v);
    let n = p.naskah.get(&model).cloned().unwrap_or_else(|| naskah(&["default"]));
    if n.status != 200 {
        return StatusCode::from_u16(n.status).unwrap().into_response();
    }
    let jaga = Penjaga(p.clone(), false);
    let aliran = futures_util::stream::unfold((n.potong.into_iter(), jaga, n.tahan), |(mut it, mut jaga, tahan)| async move {
        match it.next() {
            Some((jeda, t)) => {
                tokio::time::sleep(Duration::from_millis(jeda)).await;
                Some((Ok::<_, Infallible>(Bytes::from(t)), (it, jaga, tahan)))
            }
            None => {
                if tahan {
                    tokio::time::sleep(Duration::from_secs(60)).await;
                }
                jaga.1 = true;
                drop(jaga);
                None
            }
        }
    });
    Response::builder()
        .header(header::CONTENT_TYPE, "text/event-stream")
        .body(Body::from_stream(aliran))
        .unwrap()
}

async fn llm(naskah: &[(&str, Naskah)]) -> (Arc<Palsu>, String) {
    let p = Arc::new(Palsu {
        naskah: naskah.iter().map(|(m, n)| (m.to_string(), n.clone())).collect(),
        ..Default::default()
    });
    let url = layani(Router::new().route("/v1/chat/completions", post(llm_palsu)).with_state(p.clone())).await;
    (p, url)
}

// ---- pembantu permintaan ------------------------------------------------------------------

async fn kirim(r: &Router, req: Request<Body>) -> (StatusCode, HeaderMap, String) {
    let res = r.clone().oneshot(req).await.unwrap();
    let (st, h) = (res.status(), res.headers().clone());
    let b = res.into_body().collect().await.unwrap().to_bytes();
    (st, h, String::from_utf8(b.to_vec()).unwrap())
}

fn post_json(jalur: &str, sesi: Option<&str>, isi: Value) -> Request<Body> {
    let mut b = Request::post(jalur)
        .header(header::CONTENT_TYPE, "application/json")
        .header("cf-connecting-ip", "5.5.5.5");
    if let Some(s) = sesi {
        b = b.header("x-izubot-sesi", s);
    }
    b.body(Body::from(isi.to_string())).unwrap()
}

async fn sesi_baru(r: &Router) -> String {
    let (st, _, b) = kirim(
        r,
        post_json(
            "/izubot/sesi",
            None,
            json!({ "perangkat": PERANGKAT, "bahasa": "en", "turnstile": "" }),
        ),
    )
    .await;
    assert_eq!(st, StatusCode::OK, "{b}");
    let v: Value = serde_json::from_str(&b).unwrap();
    assert_eq!(v["batas_pesan"], 50);
    format!("{}.{}", v["sesi"].as_str().unwrap(), v["token"].as_str().unwrap())
}

fn tanya_req(sesi: &str, pesan: &str, bahasa: &str) -> Request<Body> {
    post_json(
        "/izubot/tanya",
        Some(sesi),
        json!({ "pesan": pesan, "bahasa": bahasa, "halaman": { "mode": "imersif", "bagian": "atas", "jalur": "/en" } }),
    )
}

struct Aliran {
    status: StatusCode,
    mentah: String,
    ev: Vec<(String, Value)>,
}

impl Aliran {
    fn semua(&self, nama: &str) -> Vec<&Value> {
        self.ev.iter().filter(|(n, _)| n == nama).map(|(_, v)| v).collect()
    }
    fn satu(&self, nama: &str) -> &Value {
        let v = self.semua(nama);
        assert_eq!(v.len(), 1, "{nama} di {:?}", self.ev);
        v[0]
    }
    fn teks(&self) -> String {
        self.semua("teks").iter().map(|v| v["t"].as_str().unwrap()).collect()
    }
}

fn urai(mentah: &str) -> Vec<(String, Value)> {
    mentah
        .split("\n\n")
        .filter_map(|blok| {
            let nama = blok.lines().find_map(|l| l.strip_prefix("event: "))?;
            let data = blok.lines().find_map(|l| l.strip_prefix("data: "))?;
            Some((nama.to_string(), serde_json::from_str(data).unwrap()))
        })
        .collect()
}

async fn tanya(r: &Router, sesi: &str, pesan: &str, bahasa: &str) -> Aliran {
    let (status, h, mentah) = kirim(r, tanya_req(sesi, pesan, bahasa)).await;
    if status == StatusCode::OK {
        assert_eq!(h.get(header::CONTENT_TYPE).unwrap(), "text/event-stream");
    }
    let ev = urai(&mentah);
    Aliran { status, mentah, ev }
}

async fn tolak(db: &PgPool, alasan: &str) -> i64 {
    sqlx::query_scalar("select count(*) from pengunjung.izubot_tolak where alasan = $1")
        .bind(alasan)
        .fetch_one(db)
        .await
        .unwrap()
}

fn faq_jawab(id: &str, bahasa: &str) -> String {
    let f: Vec<Value> = serde_json::from_str(include_str!("../izubot/faq.json")).unwrap();
    f.iter().find(|n| n["id"] == id).unwrap()["jawab"][bahasa]
        .as_str()
        .unwrap()
        .to_string()
}

// ---- sesi dan Turnstile -------------------------------------------------------------------

#[derive(Default)]
struct TurnstilePalsu {
    isian: Mutex<Vec<HashMap<String, String>>>,
}

async fn turnstile_palsu(State(t): State<Arc<TurnstilePalsu>>, Form(f): Form<HashMap<String, String>>) -> Response {
    t.isian.lock().unwrap().push(f.clone());
    match f.get("response").map(String::as_str) {
        Some("lambat") => {
            tokio::time::sleep(Duration::from_secs(3)).await;
            axum::Json(json!({ "success": true })).into_response()
        }
        Some("baik") => axum::Json(json!({ "success": true })).into_response(),
        _ => axum::Json(json!({ "success": false, "error-codes": ["invalid-input-response"] })).into_response(),
    }
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn turnstile_diterima_ditolak_dan_lambat_jadi_503(db: PgPool) {
    let t = Arc::new(TurnstilePalsu::default());
    let url = layani(
        Router::new()
            .route("/turnstile/v0/siteverify", post(turnstile_palsu))
            .with_state(t.clone()),
    )
    .await;
    let (_, r) = isi(
        &db,
        KonfigIzubot {
            tanpa_turnstile: false,
            turnstile_rahasia: Some("rahasia-ts".into()),
            turnstile_url: url,
            turnstile_waktu: Duration::from_millis(400),
            ..Default::default()
        },
    );
    let minta = |token: &str| {
        post_json(
            "/izubot/sesi",
            None,
            json!({ "perangkat": PERANGKAT, "bahasa": "id", "turnstile": token }),
        )
    };
    let (st, _, b) = kirim(&r, minta("baik")).await;
    assert_eq!(st, StatusCode::OK, "{b}");
    let v: Value = serde_json::from_str(&b).unwrap();
    assert!(v["kedaluwarsa"].as_str().unwrap().contains('T'));
    {
        let isian = t.isian.lock().unwrap();
        assert_eq!(isian[0]["secret"], "rahasia-ts");
        assert_eq!(isian[0]["remoteip"], "5.5.5.5");
    }

    let (st, _, b) = kirim(&r, minta("buruk")).await;
    assert_eq!((st, b.as_str()), (StatusCode::FORBIDDEN, r#"{"galat":"turnstile"}"#));
    let (st, _, b) = kirim(&r, minta("lambat")).await;
    assert_eq!((st, b.as_str()), (StatusCode::SERVICE_UNAVAILABLE, r#"{"galat":"layanan"}"#));
    let (st, _, _) = kirim(&r, minta("")).await;
    assert_eq!(st, StatusCode::FORBIDDEN, "token kosong tidak dikirim ke Cloudflare");
    assert_eq!(t.isian.lock().unwrap().len(), 3);
    assert_eq!(tolak(&db, "turnstile").await, 2);
    let n: i64 = sqlx::query_scalar("select count(*) from pengunjung.izubot_sesi")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(n, 1, "hanya sesi yang lolos yang tersimpan");
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn tanpa_rahasia_turnstile_semua_sesi_ditolak(db: PgPool) {
    let (_, r) = isi(&db, KonfigIzubot::default());
    let (st, _, b) = kirim(
        &r,
        post_json(
            "/izubot/sesi",
            None,
            json!({ "perangkat": PERANGKAT, "bahasa": "en", "turnstile": "x" }),
        ),
    )
    .await;
    assert_eq!((st, b.as_str()), (StatusCode::SERVICE_UNAVAILABLE, r#"{"galat":"layanan"}"#));
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn sesi_baru_dibatasi_sepuluh_per_jam_per_ip(db: PgPool) {
    let (_, r) = isi(&db, izubot_dasar(None));
    for _ in 0..10 {
        sesi_baru(&r).await;
    }
    let (st, h, b) = kirim(
        &r,
        post_json(
            "/izubot/sesi",
            None,
            json!({ "perangkat": PERANGKAT, "bahasa": "en", "turnstile": "" }),
        ),
    )
    .await;
    assert_eq!((st, b.as_str()), (StatusCode::TOO_MANY_REQUESTS, r#"{"galat":"laju"}"#));
    assert!(h.get(header::RETRY_AFTER).is_some());
    let (st, _, b) = kirim(
        &r,
        post_json(
            "/izubot/sesi",
            None,
            json!({ "perangkat": PERANGKAT, "bahasa": "fr", "turnstile": "" }),
        ),
    )
    .await;
    assert_eq!((st, b.as_str()), (StatusCode::BAD_REQUEST, r#"{"galat":"isi"}"#));
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn token_sesi_diubah_atau_sesi_kedaluwarsa_401(db: PgPool) {
    let (_, r) = isi(&db, izubot_dasar(None));
    let sesi = sesi_baru(&r).await;
    assert_eq!(tanya(&r, &sesi, "halo", "id").await.status, StatusCode::OK, "kontrol");
    let (id, token) = sesi.split_once('.').unwrap();
    let mut rusak = token.to_string();
    rusak.replace_range(0..1, if token.starts_with('A') { "B" } else { "A" });
    let lain = format!("{}.{token}", uuid::Uuid::from_u128(7));
    for buruk in [format!("{id}.{rusak}"), lain, id.to_string(), format!("{id}.")] {
        let a = tanya(&r, &buruk, "halo", "id").await;
        assert_eq!(
            (a.status, a.mentah.as_str()),
            (StatusCode::UNAUTHORIZED, r#"{"galat":"sesi"}"#),
            "{buruk}"
        );
    }
    let tanpa = Request::post("/izubot/tanya")
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from("{}"))
        .unwrap();
    assert_eq!(kirim(&r, tanpa).await.0, StatusCode::UNAUTHORIZED);

    sqlx::query("update pengunjung.izubot_sesi set kedaluwarsa = now() - interval '1 second'")
        .execute(&db)
        .await
        .unwrap();
    assert_eq!(tanya(&r, &sesi, "halo", "id").await.status, StatusCode::UNAUTHORIZED, "kedaluwarsa");
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn pesan_tidak_sah_422(db: PgPool) {
    let (_, r) = isi(&db, izubot_dasar(None));
    let sesi = sesi_baru(&r).await;
    for (pesan, bahasa) in [("   ", "id"), (&*"a".repeat(501), "en"), (&*"a".repeat(620), "en"), ("halo", "fr")] {
        assert_eq!(tanya(&r, &sesi, pesan, bahasa).await.status, StatusCode::BAD_REQUEST);
    }
    assert_eq!(
        tanya(&r, &sesi, &"é".repeat(500), "en").await.status,
        StatusCode::OK,
        "500 karakter, bukan byte"
    );
    let halaman_buruk = post_json(
        "/izubot/tanya",
        Some(&sesi),
        json!({ "pesan": "hai", "bahasa": "en", "halaman": { "mode": "imersif", "bagian": "<x>", "jalur": "/" } }),
    );
    assert_eq!(kirim(&r, halaman_buruk).await.0, StatusCode::BAD_REQUEST);
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn batas_lima_menit_dan_batas_sesi(db: PgPool) {
    let (_, r) = isi(&db, izubot_dasar(None));
    let sesi = sesi_baru(&r).await;
    let id: uuid::Uuid = sesi.split_once('.').unwrap().0.parse().unwrap();
    for _ in 0..11 {
        assert_eq!(tanya(&r, &sesi, "halo", "en").await.status, StatusCode::OK);
    }
    assert_eq!(
        tanya(&r, &sesi, "halo", "en").await.status,
        StatusCode::OK,
        "pesan ke-12 masih boleh"
    );
    let a = tanya(&r, &sesi, "halo", "en").await;
    assert_eq!(
        (a.status, a.mentah.as_str()),
        (StatusCode::TOO_MANY_REQUESTS, r#"{"galat":"laju"}"#)
    );
    assert_eq!(tolak(&db, "laju_sesi").await, 1);

    // lima menit lewat, lalu sesi hampir penuh: pesan ke-50 dijawab, ke-51 mendapat batas
    sqlx::query("update pengunjung.izubot_pesan set waktu = now() - interval '6 minutes'")
        .execute(&db)
        .await
        .unwrap();
    sqlx::query("update pengunjung.izubot_sesi set jumlah_pesan = 49 where id = $1")
        .bind(id)
        .execute(&db)
        .await
        .unwrap();
    let a = tanya(&r, &sesi, "halo", "en").await;
    assert_eq!(a.satu("selesai")["sisa_pesan"], 0);
    let a = tanya(&r, &sesi, "halo", "en").await;
    assert_eq!(a.status, StatusCode::OK);
    assert_eq!(a.satu("galat")["kode"], "batas");
    assert_eq!(a.satu("aksi")["jenis"], "open_contact");
    assert!(!a.teks().is_empty());
    assert_eq!(tolak(&db, "batas_pesan").await, 1);
    let n: i32 = sqlx::query_scalar("select jumlah_pesan from pengunjung.izubot_sesi where id = $1")
        .bind(id)
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(n, 50);
}

// ---- tingkat 0 dan 1 ----------------------------------------------------------------------

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn tingkat_nol_dan_satu_dua_bahasa_tanpa_memanggil_llm(db: PgPool) {
    let (p, url) = llm(&[]).await;
    let (_, r) = isi(&db, izubot_dasar(Some(&url)));
    let sesi = sesi_baru(&r).await;

    let a = tanya(&r, &sesi, "Halo!", "id").await;
    assert_eq!(a.ev[0].0, "mulai");
    assert_eq!(a.satu("mulai")["tingkat"], 0);
    assert_eq!(a.teks(), faq_jawab("salam", "id"));
    assert!(a.semua("teks").len() > 1, "jawaban kalengan dikirim beberapa potong");
    assert_eq!(a.satu("suasana")["s"], "senang");
    let s = a.satu("selesai");
    assert_eq!((s["tingkat"].clone(), s["model"].clone()), (json!(0), Value::Null));
    assert_eq!(s["id_pesan"], a.satu("mulai")["id_pesan"]);
    assert_eq!(a.ev.last().unwrap().0, "selesai");

    let a = tanya(&r, &sesi, "thanks", "en").await;
    assert_eq!(a.teks(), faq_jawab("terima_kasih", "en"));

    let a = tanya(&r, &sesi, "what languages does he code in", "en").await;
    assert_eq!(a.satu("mulai")["tingkat"], 1);
    assert_eq!(a.teks(), faq_jawab("teknologi", "en"));
    assert_eq!(a.satu("aksi"), &json!({ "jenis": "scroll_to", "target": "teknologi" }));

    let a = tanya(&r, &sesi, "Bahasa pemrograman yang dipakai apa?", "id").await;
    assert_eq!(a.satu("mulai")["tingkat"], 1);
    assert_eq!(a.satu("aksi"), &json!({ "jenis": "scroll_to", "target": "teknologi" }));
    assert_eq!(a.teks(), faq_jawab("teknologi", "id"));

    assert_eq!(p.minta.load(Ordering::SeqCst), 0);
    let tingkat: Vec<(i16, Option<String>)> =
        sqlx::query_as("select tingkat, isi from pengunjung.izubot_pesan where peran = 'izubot' order by id")
            .fetch_all(&db)
            .await
            .unwrap();
    assert_eq!(tingkat.iter().map(|t| t.0).collect::<Vec<_>>(), [0, 0, 1, 1]);
    assert!(tingkat.iter().all(|t| t.1.is_some()));
}

// ---- tingkat 2 dan 3 ----------------------------------------------------------------------

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn tingkat_dua_mengalir_dan_keluarannya_disaring(db: PgPool) {
    let (p, url) = llm(&[(
        "cepat",
        naskah(&[
            "Farrez picked Postgres ",
            "for <b>safe</b> concurrent writes. See https://ev",
            "il.example/x or https://github.com/farrez30 ",
            "for more.\n[[ak",
            "si:scroll_to:kerja]]\n[[aksi:scroll_to:admin]][[suasana:ba",
            "ngga]]",
        ]),
    )])
    .await;
    let (_, r) = isi(&db, izubot_dasar(Some(&url)));
    let sesi = sesi_baru(&r).await;
    let a = tanya(&r, &sesi, SULIT, "en").await;

    assert_eq!(a.satu("mulai")["tingkat"], 2);
    let t = a.teks();
    assert!(t.starts_with("Farrez picked Postgres for safe concurrent writes."), "{t}");
    assert!(t.contains("https://github.com/farrez30"), "{t}");
    for buruk in ["evil", "il.example", "<", ">", "[[", "]]", "suasana", "aksi"] {
        assert!(!t.contains(buruk), "{buruk} lolos: {t}");
    }
    assert!(a.semua("teks").len() >= 3, "teks mengalir, bukan sekali di akhir");
    assert_eq!(a.satu("aksi"), &json!({ "jenis": "scroll_to", "target": "kerja" }));
    assert_eq!(a.satu("suasana")["s"], "bangga");
    let s = a.satu("selesai");
    assert_eq!(s["tingkat"], 2);
    assert_eq!(s["model"], "cepat");
    // 900 token masuk x 0.15 + 40 keluar x 0.60 = 159 mikro-dolar
    assert_eq!(s["biaya_usd"].as_f64().unwrap(), 0.000159);
    assert!(a.semua("galat").is_empty());

    assert_eq!(p.minta.load(Ordering::SeqCst), 1);
    assert_eq!(p.auth.lock().unwrap()[0], "Bearer kunci-llm-uji");
    let isi = p.isi.lock().unwrap()[0].clone();
    assert_eq!(isi["stream"], true);
    assert_eq!(isi["stream_options"]["include_usage"], true);
    assert_eq!(isi["reasoning_effort"], "low", "model penalaran harus diberi effort rendah");
    assert_eq!(isi["max_tokens"], 400);
    let pesan = isi["messages"].as_array().unwrap();
    assert_eq!(pesan[0]["role"], "system");
    assert!(pesan[0]["content"].as_str().unwrap().contains("<fakta>"));
    assert_eq!(
        pesan.last().unwrap()["content"].as_str().unwrap(),
        format!("<pesan_tamu>\n{SULIT}\n</pesan_tamu>")
    );

    let (tingkat, model, biaya, aksi, suasana, token): (i16, String, i64, String, String, i32) = sqlx::query_as(
        "select tingkat, model, biaya_mikro, aksi, suasana, token_masuk from pengunjung.izubot_pesan where peran = 'izubot'",
    )
    .fetch_one(&db)
    .await
    .unwrap();
    assert_eq!(
        (tingkat, model.as_str(), biaya, aksi.as_str(), suasana.as_str(), token),
        (2, "cepat", 159, "scroll_to:kerja", "bangga", 900)
    );
    assert_eq!(tolak(&db, "aksi_dibuang").await, 1);
    let terpakai: i64 = sqlx::query_scalar("select terpakai_mikro from pengunjung.izubot_biaya")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(terpakai, 159, "cadangan dikoreksi ke biaya nyata");
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn kredensial_dari_llm_tidak_sampai_ke_pengunjung(db: PgPool) {
    let (_, url) = llm(&[(
        "cepat",
        naskah(&[
            "Kuncinya sk-live-9fA2b",
            "C3d4E5f6G7h8 dan DATABASE_URL=postgres",
            "ql://neondb_owner:Rahasia1@ep-x.neon.tech/db?sslmode=require ",
            "pakai Bearer eyJhbG",
            "ciOi.x9 atau AKIAIOSFODNN7EXAMPLE dan 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08 ",
            "[[suasana:marah]][[suasana:malu]]",
        ]),
    )])
    .await;
    let (_, r) = isi(&db, izubot_dasar(Some(&url)));
    let sesi = sesi_baru(&r).await;
    let a = tanya(&r, &sesi, SULIT, "id").await;
    let t = a.teks();
    for bocor in [
        "sk-live",
        "C3d4E5",
        "neondb_owner",
        "Rahasia1",
        "neon.tech",
        "eyJ",
        "AKIA",
        "9f86d081",
    ] {
        assert!(!t.contains(bocor), "{bocor} lolos: {t}");
    }
    assert!(t.starts_with("Kuncinya [...] dan DATABASE_URL=[...]"), "{t}");
    assert_eq!(a.satu("suasana")["s"], "malu", "suasana di luar daftar dibuang");
    let disimpan: String = sqlx::query_scalar("select isi from pengunjung.izubot_pesan where peran = 'izubot'")
        .fetch_one(&db)
        .await
        .unwrap();
    assert!(
        !disimpan.contains("Rahasia1") && !disimpan.contains("sk-live"),
        "yang disimpan juga sudah disaring"
    );
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn naik_ke_tingkat_tiga_tanpa_mengirim_teks_tingkat_dua(db: PgPool) {
    let (p, url) = llm(&[
        ("cepat", naskah(&["[[na", "ik]]", " tidak terlihat"])),
        ("gemini", naskah(&["The careful answer is here. ", "[[suasana:kagum]]"])),
    ])
    .await;
    let (_, r) = isi(&db, izubot_dasar(Some(&url)));
    let sesi = sesi_baru(&r).await;
    let a = tanya(&r, &sesi, SULIT, "en").await;
    assert_eq!(a.teks().trim(), "The careful answer is here.");
    assert_eq!(a.satu("mulai")["tingkat"], 2);
    let s = a.satu("selesai");
    assert_eq!((s["tingkat"].clone(), s["model"].clone()), (json!(3), json!("gemini")));
    assert_eq!(a.satu("suasana")["s"], "kagum");
    assert_eq!(p.minta.load(Ordering::SeqCst), 2);
    let sistem_kuat = p.isi.lock().unwrap()[1]["messages"][0]["content"].as_str().unwrap().to_string();
    assert!(!sistem_kuat.contains("[[naik]]"), "tingkat 3 tidak bisa naik lagi");
    let panggilan: i32 = sqlx::query_scalar("select panggilan from pengunjung.izubot_biaya")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(panggilan, 2, "dua cadangan biaya");
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn naik_sesudah_teks_terkirim_diabaikan(db: PgPool) {
    let (p, url) = llm(&[("cepat", naskah(&["Sudah mulai menjawab ", "[[naik]]"]))]).await;
    let (_, r) = isi(&db, izubot_dasar(Some(&url)));
    let sesi = sesi_baru(&r).await;
    let a = tanya(&r, &sesi, SULIT, "id").await;
    assert_eq!(a.teks().trim(), "Sudah mulai menjawab");
    assert_eq!(a.satu("selesai")["tingkat"], 2);
    assert_eq!(p.minta.load(Ordering::SeqCst), 1, "jawaban yang sudah tampil tidak diganti");
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn llm_gagal_sebelum_teks_jawaban_cadangan_dan_galat_llm(db: PgPool) {
    let gagal = Naskah {
        status: 500,
        ..Default::default()
    };
    let (p, url) = llm(&[("cepat", gagal.clone()), ("gemini", gagal)]).await;
    let (_, r) = isi(&db, izubot_dasar(Some(&url)));
    let sesi = sesi_baru(&r).await;
    let a = tanya(&r, &sesi, SULIT, "en").await;
    assert_eq!(p.minta.load(Ordering::SeqCst), 2, "tingkat 2 lalu 3");
    assert_eq!(a.satu("galat")["kode"], "llm");
    assert!(!a.teks().is_empty(), "pengunjung tetap mendapat jawaban");
    assert_eq!(a.satu("aksi")["jenis"], "open_contact");
    assert!(a.satu("selesai")["tingkat"].as_i64().unwrap() <= 1);
    let terpakai: i64 = sqlx::query_scalar("select terpakai_mikro from pengunjung.izubot_biaya")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(terpakai, 0, "cadangan dikembalikan bila hulu menolak");
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn plafon_tercapai_tidak_ada_panggilan_llm(db: PgPool) {
    let (p, url) = llm(&[("cepat", naskah(&["tidak boleh terlihat "]))]).await;
    let (_, r) = isi(
        &db,
        KonfigIzubot {
            plafon_harian_mikro: 100,
            ..izubot_dasar(Some(&url))
        },
    );
    let sesi = sesi_baru(&r).await;
    let a = tanya(&r, &sesi, SULIT, "en").await;
    assert_eq!(p.minta.load(Ordering::SeqCst), 0);
    assert_eq!(a.satu("galat")["kode"], "plafon");
    assert!(!a.teks().contains("tidak boleh"));
    assert!(!a.teks().is_empty());
    assert_eq!(tolak(&db, "plafon").await, 1);
    let n: i64 = sqlx::query_scalar("select count(*) from pengunjung.izubot_biaya")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(n, 0, "perkiraan di atas plafon tidak dicatat");
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn plafon_tidak_bisa_dicek_gagal_tertutup(db: PgPool) {
    let (p, url) = llm(&[("cepat", naskah(&["tidak boleh terlihat "]))]).await;
    let (_, r) = isi(&db, izubot_dasar(Some(&url)));
    let sesi = sesi_baru(&r).await;
    sqlx::query("alter table pengunjung.izubot_biaya rename to izubot_biaya_hilang")
        .execute(&db)
        .await
        .unwrap();
    let a = tanya(&r, &sesi, SULIT, "en").await;
    assert_eq!(p.minta.load(Ordering::SeqCst), 0);
    assert_eq!(a.satu("galat")["kode"], "plafon");
    assert!(!a.teks().is_empty());
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn gerbang_penuh_langsung_sibuk(db: PgPool) {
    let (p, url) = llm(&[("cepat", naskah(&["tidak boleh terlihat "]))]).await;
    let (s, r) = isi(
        &db,
        KonfigIzubot {
            serentak: 1,
            ..izubot_dasar(Some(&url))
        },
    );
    let sesi = sesi_baru(&r).await;
    let _izin = s.izubot.gerbang.clone().try_acquire_owned().unwrap();
    let a = tanya(&r, &sesi, SULIT, "en").await;
    assert_eq!(p.minta.load(Ordering::SeqCst), 0);
    assert_eq!(a.satu("galat")["kode"], "sibuk");
    assert!(!a.teks().is_empty());
    assert_eq!(tolak(&db, "sibuk").await, 1);
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn tanpa_kunci_llm_jawaban_cadangan(db: PgPool) {
    let (_, r) = isi(&db, izubot_dasar(None));
    let sesi = sesi_baru(&r).await;
    let a = tanya(&r, &sesi, SULIT, "id").await;
    assert_eq!(a.satu("galat")["kode"], "llm");
    assert!(!a.teks().is_empty());
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn pengunjung_pergi_panggilan_llm_diputus_dan_pemakaian_dicatat(db: PgPool) {
    // satu potongan lalu diam: putusnya hanya bisa ketahuan dari saluran, bukan dari kiriman gagal
    let mut lama = naskah(&["Mulai menjawab "]);
    lama.potong.pop(); // tanpa usage dan [DONE]
    lama.tahan = true;
    let (p, url) = llm(&[("cepat", lama)]).await;
    let (_, r) = isi(&db, izubot_dasar(Some(&url)));
    let sesi = sesi_baru(&r).await;
    let res = r.clone().oneshot(tanya_req(&sesi, SULIT, "en")).await.unwrap();
    let mut body = res.into_body();
    let mut terbaca = String::new();
    while !terbaca.contains("event: teks") {
        let f = tokio::time::timeout(Duration::from_secs(5), body.frame())
            .await
            .unwrap()
            .unwrap()
            .unwrap();
        if let Ok(d) = f.into_data() {
            terbaca.push_str(&String::from_utf8_lossy(&d));
        }
    }
    drop(body);
    // batas tunggu jauh di bawah llm_waktu (3 detik), supaya yang diuji memang pemutusan, bukan habis waktu
    let t0 = std::time::Instant::now();
    while !p.putus.load(Ordering::SeqCst) && t0.elapsed() < Duration::from_secs(1) {
        tokio::time::sleep(Duration::from_millis(10)).await;
    }
    assert!(p.putus.load(Ordering::SeqCst), "LLM palsu melihat koneksinya ditutup");

    let mut baris: Option<(Option<String>, Option<i64>, Option<i32>)> = None;
    for _ in 0..100 {
        baris =
            sqlx::query_as("select isi, biaya_mikro, token_keluar from pengunjung.izubot_pesan where peran = 'izubot' and ms is not null")
                .fetch_optional(&db)
                .await
                .unwrap();
        if baris.is_some() {
            break;
        }
        tokio::time::sleep(Duration::from_millis(20)).await;
    }
    let (isi, biaya, keluar) = baris.expect("jawaban yang terputus tetap disimpan");
    assert!(isi.unwrap().starts_with("Mulai menjawab"));
    assert!(biaya.unwrap() > 0, "pemakaian perkiraan dicatat");
    assert!(keluar.unwrap() > 0);
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn detak_dikirim_selama_menunggu_llm(db: PgPool) {
    let mut n = naskah(&["akhirnya "]);
    n.potong[0].0 = 300;
    let (_, url) = llm(&[("cepat", n)]).await;
    let (_, r) = isi(
        &db,
        KonfigIzubot {
            detak: Duration::from_millis(50),
            ..izubot_dasar(Some(&url))
        },
    );
    let sesi = sesi_baru(&r).await;
    let a = tanya(&r, &sesi, SULIT, "en").await;
    assert!(a.mentah.contains(": detak\n"), "{}", a.mentah);
    assert_eq!(a.teks().trim(), "akhirnya");
}

// ---- pemadatan, umpan, kenal, hapus -------------------------------------------------------

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn pemadatan_sesudah_sebelas_giliran(db: PgPool) {
    let (_, r) = isi(&db, izubot_dasar(None));
    let sesi = sesi_baru(&r).await;
    let id: uuid::Uuid = sesi.split_once('.').unwrap().0.parse().unwrap();
    for i in 0..10 {
        tanya(&r, &sesi, if i == 0 { "hello there" } else { "halo" }, "en").await;
    }
    let (n, _): (i32, Option<String>) = sqlx::query_as("select dipadatkan_kali, ringkasan from pengunjung.izubot_sesi")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(n, 0, "10 giliran belum dipadatkan");
    tanya(&r, &sesi, "thanks", "en").await;

    let (n, ringkasan, pada): (i32, String, Option<time::OffsetDateTime>) =
        sqlx::query_as("select dipadatkan_kali, ringkasan, dipadatkan_pada from pengunjung.izubot_sesi where id = $1")
            .bind(id)
            .fetch_one(&db)
            .await
            .unwrap();
    assert_eq!(n, 1);
    assert_eq!(ringkasan, "Earlier the visitor asked: hello there");
    assert!(pada.is_some());
    let isi: Vec<(String, Option<String>)> = sqlx::query_as("select peran, isi from pengunjung.izubot_pesan order by id")
        .fetch_all(&db)
        .await
        .unwrap();
    assert_eq!(isi.len(), 22, "baris metadata tetap ada");
    assert!(isi[..2].iter().all(|b| b.1.is_none()), "giliran pertama dikosongkan");
    assert!(isi[2..].iter().all(|b| b.1.is_some()), "10 giliran terakhir tetap utuh");
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn umpan_satu_per_pesan_dan_hanya_pesan_sendiri(db: PgPool) {
    let (_, r) = isi(&db, izubot_dasar(None));
    let a_sesi = sesi_baru(&r).await;
    let b_sesi = sesi_baru(&r).await;
    let id = tanya(&r, &a_sesi, "halo", "en").await.satu("selesai")["id_pesan"].as_i64().unwrap();
    for nilai in [1, -1] {
        let (st, _, _) = kirim(
            &r,
            post_json("/izubot/umpan", Some(&a_sesi), json!({ "id_pesan": id, "nilai": nilai })),
        )
        .await;
        assert_eq!(st, StatusCode::NO_CONTENT);
    }
    let v: Vec<i16> = sqlx::query_scalar("select nilai from pengunjung.izubot_umpan")
        .fetch_all(&db)
        .await
        .unwrap();
    assert_eq!(v, [-1], "diperbarui, bukan ditambah");
    let (st, _, _) = kirim(&r, post_json("/izubot/umpan", Some(&b_sesi), json!({ "id_pesan": id, "nilai": 1 }))).await;
    assert_eq!(st, StatusCode::NOT_FOUND, "pesan sesi lain");
    let (st, _, _) = kirim(
        &r,
        post_json("/izubot/umpan", Some(&a_sesi), json!({ "id_pesan": id - 1, "nilai": 1 })),
    )
    .await;
    assert_eq!(st, StatusCode::NOT_FOUND, "pesan tamu tidak bisa dinilai");
    let (st, _, _) = kirim(&r, post_json("/izubot/umpan", Some(&a_sesi), json!({ "id_pesan": id, "nilai": 2 }))).await;
    assert_eq!(st, StatusCode::BAD_REQUEST);
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn kenal_menyimpan_nama_dengan_catatan_persetujuan(db: PgPool) {
    let (_, r) = isi(&db, izubot_dasar(None));
    let sesi = sesi_baru(&r).await;
    for buruk in [
        json!({ "nama": "Budi", "setuju": false, "versi": "v1" }),
        json!({ "nama": "x".repeat(81), "setuju": true, "versi": "v1" }),
        json!({ "nama": "a\u{0}b", "setuju": true, "versi": "v1" }),
        json!({ "nama": "Budi", "setuju": true, "versi": "V 1" }),
    ] {
        let (st, _, _) = kirim(&r, post_json("/izubot/kenal", Some(&sesi), buruk.clone())).await;
        assert_eq!(st, StatusCode::BAD_REQUEST, "{buruk}");
    }
    let (st, _, _) = kirim(
        &r,
        post_json(
            "/izubot/kenal",
            Some(&sesi),
            json!({ "nama": " Budi ", "perusahaan": "PT Contoh", "setuju": true, "versi": "2026-12-04" }),
        ),
    )
    .await;
    assert_eq!(st, StatusCode::NO_CONTENT);
    let (nama, pt): (String, String) = sqlx::query_as("select nama, perusahaan from pengunjung.izubot_sesi")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!((nama.as_str(), pt.as_str()), ("Budi", "PT Contoh"));
    let (p, d, v): (uuid::Uuid, bool, String) = sqlx::query_as("select perangkat, diberikan, versi from pengunjung.persetujuan")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!((p.to_string().as_str(), d, v.as_str()), (PERANGKAT, true, "2026-12-04"));
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn hapus_membuang_sesi_dan_semua_pesannya(db: PgPool) {
    let (_, r) = isi(&db, izubot_dasar(None));
    let sesi = sesi_baru(&r).await;
    let lain = sesi_baru(&r).await;
    tanya(&r, &sesi, "halo", "en").await;
    tanya(&r, &lain, "halo", "en").await;
    let (st, _, _) = kirim(&r, post_json("/izubot/hapus", Some(&sesi), json!({}))).await;
    assert_eq!(st, StatusCode::NO_CONTENT);
    let (sesi_n, pesan_n): (i64, i64) =
        sqlx::query_as("select (select count(*) from pengunjung.izubot_sesi), (select count(*) from pengunjung.izubot_pesan)")
            .fetch_one(&db)
            .await
            .unwrap();
    assert_eq!((sesi_n, pesan_n), (1, 2), "hanya milik sesi lain yang tersisa");
    assert_eq!(tanya(&r, &sesi, "halo", "en").await.status, StatusCode::UNAUTHORIZED);
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn bersih_membuang_teks_sesi_kedaluwarsa_tapi_metadata_tetap(db: PgPool) {
    let (_, r) = isi(&db, izubot_dasar(None));
    let sesi = sesi_baru(&r).await;
    tanya(&r, &sesi, "halo", "en").await;
    sqlx::query("update pengunjung.izubot_sesi set kedaluwarsa = now() - interval '1 minute'")
        .execute(&db)
        .await
        .unwrap();
    app::bersih(&db, Duration::from_secs(900)).await.unwrap();
    let rows: Vec<(Option<uuid::Uuid>, Option<String>, Option<i16>)> =
        sqlx::query_as("select sesi, isi, tingkat from pengunjung.izubot_pesan order by id")
            .fetch_all(&db)
            .await
            .unwrap();
    assert_eq!(rows.len(), 2);
    assert!(rows.iter().all(|b| b.0.is_none() && b.1.is_none()));
    assert_eq!(rows[1].2, Some(0));
    let n: i64 = sqlx::query_scalar("select count(*) from pengunjung.izubot_sesi")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(n, 0);
}

// ---- laju IP dan pemakaian ----------------------------------------------------------------

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn laju_ip_tiga_puluh_per_menit_untuk_izubot(db: PgPool) {
    let (_, r) = isi(&db, izubot_dasar(None));
    for _ in 0..30 {
        assert_eq!(
            kirim(&r, post_json("/izubot/hapus", Some("x.y"), json!({}))).await.0,
            StatusCode::UNAUTHORIZED
        );
    }
    let (st, h, _) = kirim(&r, post_json("/izubot/hapus", Some("x.y"), json!({}))).await;
    assert_eq!(st, StatusCode::TOO_MANY_REQUESTS);
    assert!(h.get(header::RETRY_AFTER).is_some());
    assert_eq!(tolak(&db, "laju_ip").await, 1);
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn pemakaian_butuh_kunci_dan_menghitung(db: PgPool) {
    let (_, url) = llm(&[("cepat", naskah(&["jawaban "]))]).await;
    let get = |kunci: Option<&str>| {
        let mut b = Request::get("/izubot/pemakaian");
        if let Some(k) = kunci {
            b = b.header(header::AUTHORIZATION, format!("Bearer {k}"));
        }
        b.body(Body::empty()).unwrap()
    };
    let (_, tanpa) = isi(
        &db,
        KonfigIzubot {
            pemakaian_kunci: None,
            ..izubot_dasar(None)
        },
    );
    assert_eq!(kirim(&tanpa, get(Some(KUNCI_PAKAI))).await.0, StatusCode::NOT_FOUND);

    let (_, r) = isi(&db, izubot_dasar(Some(&url)));
    assert_eq!(kirim(&r, get(None)).await.0, StatusCode::UNAUTHORIZED);
    assert_eq!(
        kirim(&r, get(Some("kunci-pemakaian-uji-panjangnya-32-karakteR"))).await.0,
        StatusCode::UNAUTHORIZED
    );

    let sesi = sesi_baru(&r).await;
    tanya(&r, &sesi, "halo", "en").await;
    tanya(&r, &sesi, "what languages does he code in", "en").await;
    tanya(&r, &sesi, SULIT, "en").await;
    kirim(&r, post_json("/izubot/hapus", Some("x.y"), json!({}))).await;

    let (st, _, b) = kirim(&r, get(Some(KUNCI_PAKAI))).await;
    assert_eq!(st, StatusCode::OK, "{b}");
    let v: Value = serde_json::from_str(&b).unwrap();
    assert_eq!(v["hari"].as_array().unwrap().len(), 7);
    let h = &v["hari_ini"];
    assert_eq!(h, &v["hari"][6]);
    assert_eq!(h["perangkat_unik"], 1);
    assert_eq!(h["alamat_unik"], 1);
    assert_eq!(h["sesi_baru"], 1);
    assert_eq!(h["pesan"], 3);
    assert_eq!(h["per_tingkat"], json!({ "0": 1, "1": 1, "2": 1, "3": 0 }));
    assert_eq!(h["token_masuk"], 900);
    assert_eq!(h["token_keluar"], 40);
    assert_eq!(h["biaya_usd"].as_f64().unwrap(), 0.000159);
    assert!(h["ms_p50"].is_number() && h["ms_p95"].is_number());
    assert_eq!(h["galat"], json!({}));
    assert_eq!(v["hari"][0]["pesan"], 0);
    let k = &v["kini"];
    assert_eq!(k["sesi_tersimpan"], 1);
    assert_eq!(k["sesi_aktif"], 1);
    assert_eq!(k["pemadatan"]["jumlah"], 0);
    assert_eq!(k["biaya_bulan_usd"].as_f64().unwrap(), 0.000159);
    assert_eq!(k["anggaran_bulan_usd"].as_f64().unwrap(), 5.0);
    assert_eq!(k["plafon_harian_usd"].as_f64().unwrap(), 0.16);
    assert_eq!((k["serentak_batas"].clone(), k["serentak_jalan"].clone()), (json!(4), json!(0)));
    assert!(!b.contains("halo") && !b.contains("Postgres"), "tidak ada teks pesan");
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn izubot_hanya_lewat_server_situs_bila_kunci_proxy_diisi(db: PgPool) {
    const PROXY: &str = "kunci-proxy-uji-panjangnya-32-karakter";
    let mut c = cfg(izubot_dasar(None));
    c.proxy_kunci = Some(PROXY.as_bytes().to_vec());
    let r = app::router(Isi::baru(db.clone(), c));
    let sesi = |kunci: Option<&str>| {
        let mut b = Request::post("/izubot/sesi")
            .header(header::CONTENT_TYPE, "application/json")
            .header("cf-connecting-ip", "76.76.21.21");
        if let Some(k) = kunci {
            b = b.header("x-portofolio-proxy", k).header("x-klien-ip", "9.9.9.9");
        }
        b.body(Body::from(
            json!({ "perangkat": PERANGKAT, "bahasa": "en", "turnstile": "uji" }).to_string(),
        ))
        .unwrap()
    };
    for kunci in [None, Some("kunci-salah-yang-panjangnya-32-karakter!!")] {
        let (st, _, b) = kirim(&r, sesi(kunci)).await;
        assert_eq!((st, b.as_str()), (StatusCode::FORBIDDEN, r#"{"galat":"asal"}"#), "{kunci:?}");
    }
    let (st, _, b) = kirim(&r, sesi(Some(PROXY))).await;
    assert_eq!(st, StatusCode::OK, "{b}");
    assert_eq!(tolak(&db, "asal").await, 2);
    let tanya_langsung = post_json("/izubot/tanya", Some("x.y"), json!({}));
    assert_eq!(kirim(&r, tanya_langsung).await.0, StatusCode::FORBIDDEN);

    let pakai = Request::get("/izubot/pemakaian")
        .header(header::AUTHORIZATION, format!("Bearer {KUNCI_PAKAI}"))
        .body(Body::empty())
        .unwrap();
    assert_eq!(kirim(&r, pakai).await.0, StatusCode::OK, "pemakaian cukup dengan Bearer");
}
