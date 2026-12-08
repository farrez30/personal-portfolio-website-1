//! Uji ujung ke ujung lewat router dengan database sungguhan. `#[sqlx::test]` membuat database
//! kosong baru per tes dari DATABASE_URL (server uji lokal atau service Postgres di CI, tidak pernah
//! data produksi) dan menjalankan migrasi lebih dulu.

use std::time::Duration;

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode, header};
use http_body_util::BodyExt;
use portofolio_api::app::{self, Isi};
use portofolio_api::config::Config;
use portofolio_api::kode;
use portofolio_api::kunci::Kunci;
use sqlx::PgPool;
use tower::ServiceExt;

const ASAL: &str = "https://farrez.vercel.app";
const RAHASIA: &[u8] = b"rahasia-uji-yang-panjangnya-32-byte!!";
const PROXY: &str = "kunci-proxy-uji-panjangnya-32-karakter";
const KODE: &str = "abcd-efgh-jkmn-pqrs";

fn cfg(batas: i32) -> Config {
    Config {
        database_url: String::new(),
        bank_kunci: RAHASIA.to_vec(),
        proxy_kunci: Some(PROXY.as_bytes().to_vec()),
        asal_diizinkan: vec![ASAL.into()],
        alamat_dengar: "127.0.0.1:0".parse().unwrap(),
        cookie_aman: true,
        bank_batas_gagal: batas,
        bank_jendela: Duration::from_secs(900),
        db_maks_koneksi: 2,
        izubot: Default::default(),
        admin: None,
    }
}

fn router(db: &PgPool, batas: i32) -> Router {
    app::router(Isi::baru(db.clone(), cfg(batas)))
}

async fn kode_baru(db: &PgPool, nama: &str, kode_polos: &str) -> i64 {
    let k = Kunci::dari_rahasia(RAHASIA);
    sqlx::query_scalar("insert into bank.kode (nama, sidik) values ($1, $2) returning id")
        .bind(nama)
        .bind(kode::sidik(kode_polos, &k))
        .fetch_one(db)
        .await
        .unwrap()
}

struct Jawab {
    status: StatusCode,
    lokasi: Option<String>,
    cookie: Option<String>,
    isi: String,
    h: axum::http::HeaderMap,
}

async fn kirim(r: &Router, req: Request<Body>) -> Jawab {
    let res = r.clone().oneshot(req).await.unwrap();
    let status = res.status();
    let h = res.headers().clone();
    let isi = String::from_utf8(res.into_body().collect().await.unwrap().to_bytes().to_vec()).unwrap();
    Jawab {
        status,
        lokasi: h.get(header::LOCATION).map(|v| v.to_str().unwrap().to_string()),
        cookie: h.get(header::SET_COOKIE).map(|v| v.to_str().unwrap().to_string()),
        isi,
        h,
    }
}

fn masuk_dari(ip: &str, kode_polos: &str) -> Request<Body> {
    let isi = format!("kode={}", kode_polos.replace(' ', "+"));
    Request::post("/bank/masuk")
        .header(header::ORIGIN, ASAL)
        .header("cf-connecting-ip", ip)
        .header(header::CONTENT_TYPE, "application/x-www-form-urlencoded")
        .body(Body::from(isi))
        .unwrap()
}

fn sesi(cookie: &str) -> Request<Body> {
    Request::get("/bank/sesi")
        .header(header::COOKIE, cookie)
        .body(Body::empty())
        .unwrap()
}

fn nilai_cookie(set_cookie: &str) -> String {
    set_cookie.split(';').next().unwrap().to_string()
}

async fn percobaan(db: &PgPool) -> i64 {
    sqlx::query_scalar("select coalesce(sum(n), 0)::int8 from bank.percobaan")
        .fetch_one(db)
        .await
        .unwrap()
}

// ---- bank -------------------------------------------------------------------------------

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn masuk_dengan_kode_yang_diketik_ulang_lalu_sesi_menjawab_tamu(db: PgPool) {
    let id = kode_baru(&db, "Zidni", KODE).await;
    let r = router(&db, 10);
    let j = kirim(&r, masuk_dari("1.1.1.1", "ABCD efgh-JKMN pqrs")).await;
    assert_eq!(j.status, StatusCode::SEE_OTHER);
    assert_eq!(j.lokasi.as_deref(), Some("/bank"));
    let c = j.cookie.expect("cookie tamu");
    for bagian in ["bank-tamu=", "HttpOnly", "SameSite=Lax", "Secure", "Path=/", "Max-Age=2592000"] {
        assert!(c.contains(bagian), "{c} tanpa {bagian}");
    }
    let terakhir: Option<time::OffsetDateTime> = sqlx::query_scalar("select terakhir_masuk from bank.kode where id = $1")
        .bind(id)
        .fetch_one(&db)
        .await
        .unwrap();
    assert!(terakhir.is_some());

    let s = kirim(&r, sesi(&format!("lain=1; {}", nilai_cookie(&c)))).await;
    assert_eq!(s.status, StatusCode::OK);
    assert_eq!(s.h.get(header::CACHE_CONTROL).unwrap(), "no-store");
    assert_eq!(
        serde_json::from_str::<serde_json::Value>(&s.isi).unwrap(),
        serde_json::json!({"peran":"tamu","nama":"Zidni"})
    );
    assert_eq!(percobaan(&db).await, 0, "masuk benar tidak dihitung");
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn kode_dicabut_atau_lewat_batas_berhenti_di_sesi_berikutnya(db: PgPool) {
    let id = kode_baru(&db, "A", KODE).await;
    let r = router(&db, 10);
    let c = nilai_cookie(&kirim(&r, masuk_dari("1.1.1.1", KODE)).await.cookie.unwrap());
    assert_eq!(kirim(&r, sesi(&c)).await.status, StatusCode::OK);

    sqlx::query("update bank.kode set kedaluwarsa = now() - interval '1 second' where id = $1")
        .bind(id)
        .execute(&db)
        .await
        .unwrap();
    assert_eq!(kirim(&r, sesi(&c)).await.status, StatusCode::UNAUTHORIZED, "lewat batas");

    sqlx::query("update bank.kode set kedaluwarsa = null, aktif = false where id = $1")
        .bind(id)
        .execute(&db)
        .await
        .unwrap();
    let s = kirim(&r, sesi(&c)).await;
    assert_eq!(s.status, StatusCode::UNAUTHORIZED, "dicabut");
    assert_eq!(s.isi, r#"{"peran":null}"#);

    sqlx::query("delete from bank.kode where id = $1")
        .bind(id)
        .execute(&db)
        .await
        .unwrap();
    assert_eq!(kirim(&r, sesi(&c)).await.status, StatusCode::UNAUTHORIZED, "dihapus");
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn kode_mati_tidak_bisa_masuk_dan_dihitung_salah(db: PgPool) {
    let id = kode_baru(&db, "A", KODE).await;
    sqlx::query("update bank.kode set aktif = false where id = $1")
        .bind(id)
        .execute(&db)
        .await
        .unwrap();
    let r = router(&db, 10);
    let j = kirim(&r, masuk_dari("1.1.1.1", KODE)).await;
    assert_eq!(j.lokasi.as_deref(), Some("/bank/masuk?galat=salah"));
    assert!(j.cookie.is_none());
    assert_eq!(percobaan(&db).await, 1);
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn sesi_tanpa_tiket_atau_tiket_palsu_ditolak(db: PgPool) {
    let id = kode_baru(&db, "A", KODE).await;
    let r = router(&db, 10);
    assert_eq!(
        kirim(&r, Request::get("/bank/sesi").body(Body::empty()).unwrap()).await.status,
        StatusCode::UNAUTHORIZED
    );
    let palsu = kode::buat_tiket(
        id,
        time::OffsetDateTime::now_utc().unix_timestamp(),
        &Kunci::dari_rahasia(b"kunci-orang-lain"),
    );
    assert_eq!(
        kirim(&r, sesi(&format!("bank-tamu={palsu}"))).await.status,
        StatusCode::UNAUTHORIZED
    );
    let sah = kode::buat_tiket(id, time::OffsetDateTime::now_utc().unix_timestamp(), &Kunci::dari_rahasia(RAHASIA));
    assert_eq!(
        kirim(&r, sesi(&format!("bank-tamu={sah}"))).await.status,
        StatusCode::OK,
        "kontrol: tiket sah diterima"
    );
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn kode_kosong_tidak_dihitung_sebagai_tebakan(db: PgPool) {
    let r = router(&db, 10);
    for isi in ["kode=", "kode=+++", "lain=1", ""] {
        let req = Request::post("/bank/masuk")
            .header(header::ORIGIN, ASAL)
            .header(header::CONTENT_TYPE, "application/x-www-form-urlencoded")
            .body(Body::from(isi))
            .unwrap();
        assert_eq!(kirim(&r, req).await.lokasi.as_deref(), Some("/bank/masuk?galat=kosong"), "{isi:?}");
    }
    let json = Request::post("/bank/masuk")
        .header(header::ORIGIN, ASAL)
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from(r#"{"kode":"x"}"#))
        .unwrap();
    assert_eq!(kirim(&r, json).await.lokasi.as_deref(), Some("/bank/masuk?galat=kosong"));
    assert_eq!(percobaan(&db).await, 0);
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn penahan_menahan_kode_benar_sesudah_batas_lalu_lepas_sesudah_jendela(db: PgPool) {
    kode_baru(&db, "A", KODE).await;
    let r = router(&db, 3);
    for i in 0..3 {
        let j = kirim(&r, masuk_dari("6.6.6.6", &format!("salah-salah-salah-{i}"))).await;
        assert_eq!(j.lokasi.as_deref(), Some("/bank/masuk?galat=salah"), "percobaan {i}");
    }
    let tahan = kirim(&r, masuk_dari("6.6.6.6", KODE)).await;
    assert_eq!(tahan.lokasi.as_deref(), Some("/bank/masuk?galat=tahan"), "kode benar pun ditahan");
    assert!(tahan.cookie.is_none());
    assert_eq!(percobaan(&db).await, 3, "percobaan saat tertahan tidak menambah hitungan");

    let lain = kirim(&r, masuk_dari("7.7.7.7", KODE)).await;
    assert_eq!(lain.lokasi.as_deref(), Some("/bank"), "alamat lain tidak ikut tertahan");

    // Jendela 15 menit lewat: mundurkan awal jendela, bukan menunggu.
    sqlx::query("update bank.percobaan set mulai = now() - interval '901 seconds'")
        .execute(&db)
        .await
        .unwrap();
    assert_eq!(kirim(&r, masuk_dari("6.6.6.6", KODE)).await.lokasi.as_deref(), Some("/bank"));
    // dan tebakan salah sesudahnya mulai hitungan baru dari 1
    kirim(&r, masuk_dari("6.6.6.6", "salah-salah-salah-x")).await;
    assert_eq!(percobaan(&db).await, 1);
    // jendela baru harus bisa menahan lagi, bukan hanya jendela pertama
    for i in 0..2 {
        kirim(&r, masuk_dari("6.6.6.6", &format!("salah-salah-salah-y{i}"))).await;
    }
    assert_eq!(
        kirim(&r, masuk_dari("6.6.6.6", KODE)).await.lokasi.as_deref(),
        Some("/bank/masuk?galat=tahan"),
        "jendela kedua menahan"
    );
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn batas_tepat_sebelum_tertahan_masih_boleh_mencoba(db: PgPool) {
    kode_baru(&db, "A", KODE).await;
    let r = router(&db, 3);
    for i in 0..2 {
        kirim(&r, masuk_dari("6.6.6.6", &format!("salah-salah-salah-{i}"))).await;
    }
    assert_eq!(
        kirim(&r, masuk_dari("6.6.6.6", KODE)).await.lokasi.as_deref(),
        Some("/bank"),
        "2 salah dari batas 3 belum tertahan"
    );
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn tebakan_bersamaan_semuanya_terhitung(db: PgPool) {
    let r = router(&db, 1000);
    let tugas: Vec<_> = (0..12)
        .map(|i| {
            let r = r.clone();
            tokio::spawn(async move { kirim(&r, masuk_dari("8.8.8.8", &format!("salah-salah-salah-{i}"))).await.status })
        })
        .collect();
    for t in tugas {
        assert_eq!(t.await.unwrap(), StatusCode::SEE_OTHER);
    }
    assert_eq!(percobaan(&db).await, 12);
    let alamat: String = sqlx::query_scalar("select alamat from bank.percobaan")
        .fetch_one(&db)
        .await
        .unwrap();
    assert!(!alamat.contains("8.8.8.8") && alamat.len() == 64, "IP tidak disimpan polos");
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn asal_lain_ditolak_proxy_bersandi_diterima_dan_ip_pengunjungnya_dipakai(db: PgPool) {
    kode_baru(&db, "A", KODE).await;
    let r = router(&db, 2);
    let tanpa_asal = Request::post("/bank/masuk")
        .header(header::CONTENT_TYPE, "application/x-www-form-urlencoded")
        .body(Body::from(format!("kode={KODE}")))
        .unwrap();
    assert_eq!(kirim(&r, tanpa_asal).await.status, StatusCode::FORBIDDEN);
    let jahat = Request::post("/bank/masuk")
        .header(header::ORIGIN, "https://jahat.example")
        .header(header::CONTENT_TYPE, "application/x-www-form-urlencoded")
        .body(Body::from(format!("kode={KODE}")))
        .unwrap();
    assert_eq!(kirim(&r, jahat).await.status, StatusCode::FORBIDDEN);

    // Dua pengunjung lewat server situs yang sama (satu IP Vercel): penahan harus per pengunjung.
    let lewat = |ip: &str, kode_polos: &str, kunci: &str| {
        Request::post("/bank/masuk")
            .header("cf-connecting-ip", "76.76.21.21")
            .header("x-portofolio-proxy", kunci)
            .header("x-klien-ip", ip)
            .header(header::CONTENT_TYPE, "application/x-www-form-urlencoded")
            .body(Body::from(format!("kode={kode_polos}")))
            .unwrap()
    };
    for i in 0..2 {
        kirim(&r, lewat("9.9.9.1", &format!("salah-salah-salah-{i}"), PROXY)).await;
    }
    assert_eq!(
        kirim(&r, lewat("9.9.9.1", KODE, PROXY)).await.lokasi.as_deref(),
        Some("/bank/masuk?galat=tahan")
    );
    assert_eq!(
        kirim(&r, lewat("9.9.9.2", KODE, PROXY)).await.lokasi.as_deref(),
        Some("/bank"),
        "pengunjung kedua tidak ikut tertahan"
    );
    // kunci proxy salah: x-klien-ip diabaikan dan asal tetap dicek
    assert_eq!(
        kirim(&r, lewat("9.9.9.3", KODE, "salah-salah-salah-salah-salah-salah"))
            .await
            .status,
        StatusCode::FORBIDDEN
    );
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn keluar_menghapus_cookie_dan_mengecek_asal(db: PgPool) {
    let r = router(&db, 10);
    let j = kirim(
        &r,
        Request::post("/bank/keluar")
            .header(header::ORIGIN, ASAL)
            .body(Body::empty())
            .unwrap(),
    )
    .await;
    assert_eq!(j.status, StatusCode::SEE_OTHER);
    assert_eq!(j.lokasi.as_deref(), Some("/bank/masuk"));
    assert!(j.cookie.unwrap().starts_with("bank-tamu=; Max-Age=0"));
    assert_eq!(
        kirim(&r, Request::post("/bank/keluar").body(Body::empty()).unwrap()).await.status,
        StatusCode::FORBIDDEN
    );
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn pembatas_laju_menjawab_429_dengan_retry_after(db: PgPool) {
    let r = router(&db, 1000);
    for _ in 0..30 {
        assert_eq!(kirim(&r, sesi("x=1")).await.status, StatusCode::UNAUTHORIZED);
    }
    let j = kirim(&r, sesi("x=1")).await;
    assert_eq!(j.status, StatusCode::TOO_MANY_REQUESTS);
    assert!(j.h.get(header::RETRY_AFTER).is_some());
    assert_eq!(
        kirim(&r, Request::get("/health").body(Body::empty()).unwrap()).await.status,
        StatusCode::OK,
        "health tidak dibatasi"
    );
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn isi_terlalu_besar_ditolak(db: PgPool) {
    let r = router(&db, 10);
    let besar = format!("kode={}", "a".repeat(17 * 1024));
    let req = Request::post("/bank/masuk")
        .header(header::ORIGIN, ASAL)
        .header(header::CONTENT_TYPE, "application/x-www-form-urlencoded")
        .body(Body::from(besar))
        .unwrap();
    let j = kirim(&r, req).await;
    assert!(
        j.status == StatusCode::PAYLOAD_TOO_LARGE || j.lokasi.as_deref() == Some("/bank/masuk?galat=kosong"),
        "{:?}",
        j.status
    );
    assert_eq!(percobaan(&db).await, 0);
}

// ---- health -----------------------------------------------------------------------------

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn health_melaporkan_database(db: PgPool) {
    let j = kirim(&router(&db, 10), Request::get("/health").body(Body::empty()).unwrap()).await;
    assert_eq!(j.status, StatusCode::OK);
    assert!(j.isi.contains(r#""db":"ok""#));
}

#[tokio::test]
async fn health_503_bila_database_tidak_bisa_dihubungi() {
    let mati = sqlx::postgres::PgPoolOptions::new()
        .acquire_timeout(Duration::from_millis(500))
        .connect_lazy("postgres://x:y@127.0.0.1:1/z")
        .unwrap();
    let j = kirim(&router(&mati, 10), Request::get("/health").body(Body::empty()).unwrap()).await;
    assert_eq!(j.status, StatusCode::SERVICE_UNAVAILABLE);
    assert!(!j.isi.contains("postgres://"), "URL tidak bocor");
    let m = kirim(&router(&mati, 10), masuk_dari("1.1.1.1", KODE)).await;
    assert_eq!(m.status, StatusCode::SERVICE_UNAVAILABLE);
    assert!(!m.isi.contains("postgres://"));
}

// ---- pengunjung -------------------------------------------------------------------------

const PERANGKAT: &str = "0b5d6a3e-6f6e-4c39-9a3e-2b8f1f8f0a11";

fn json(jalur: &str, isi: serde_json::Value) -> axum::http::request::Builder {
    let _ = isi;
    Request::post(jalur)
        .header(header::ORIGIN, ASAL)
        .header("cf-connecting-ip", "5.5.5.5")
        .header("cf-ipcountry", "ID")
        .header(header::CONTENT_TYPE, "application/json")
}

async fn kirim_json(r: &Router, jalur: &str, isi: serde_json::Value, tambah: &[(&str, &str)]) -> Jawab {
    let mut b = json(jalur, isi.clone());
    for (n, v) in tambah {
        b = b.header(*n, *v);
    }
    kirim(r, b.body(Body::from(isi.to_string())).unwrap()).await
}

fn satu_peristiwa(setuju: bool) -> serde_json::Value {
    serde_json::json!({ "perangkat": PERANGKAT, "persetujuan": setuju, "bahasa": "id", "peristiwa": [{ "jenis": "bagian_lihat", "bagian": "hero", "durasi_ms": 1200 }] })
}

async fn baris(db: &PgPool) -> Vec<(Option<uuid::Uuid>, Option<String>, String, Option<String>)> {
    sqlx::query_as("select perangkat, alamat_sidik, jenis, negara from pengunjung.peristiwa order by id")
        .fetch_all(db)
        .await
        .unwrap()
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn tanpa_persetujuan_server_baris_tidak_membawa_perangkat_atau_ip(db: PgPool) {
    let r = router(&db, 10);
    // klien mengaku setuju, tapi server belum punya catatan persetujuan
    assert_eq!(
        kirim_json(&r, "/pengunjung/peristiwa", satu_peristiwa(true), &[]).await.status,
        StatusCode::NO_CONTENT
    );
    assert_eq!(
        kirim_json(&r, "/pengunjung/peristiwa", satu_peristiwa(false), &[]).await.status,
        StatusCode::NO_CONTENT
    );
    let b = baris(&db).await;
    assert_eq!(b.len(), 2);
    assert!(b.iter().all(|x| x.0.is_none() && x.1.is_none()));
    assert_eq!(b[0].3.as_deref(), Some("ID"));
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn dengan_persetujuan_baris_membawa_perangkat_dan_sidik_ip_yang_bukan_ip(db: PgPool) {
    let r = router(&db, 10);
    let p = serde_json::json!({ "perangkat": PERANGKAT, "diberikan": true, "versi": "2026-12-04" });
    assert_eq!(
        kirim_json(&r, "/pengunjung/persetujuan", p, &[]).await.status,
        StatusCode::NO_CONTENT
    );
    kirim_json(&r, "/pengunjung/peristiwa", satu_peristiwa(true), &[]).await;
    kirim_json(&r, "/pengunjung/peristiwa", satu_peristiwa(true), &[]).await;
    let b = baris(&db).await;
    assert_eq!(b[0].0.unwrap().to_string(), PERANGKAT);
    let s = b[0].1.clone().unwrap();
    assert_eq!(s.len(), 32);
    assert!(!s.contains("5.5.5.5"));
    assert_eq!(b[1].1.as_deref(), Some(s.as_str()), "IP sama di hari sama, sidik sama");

    // tarik persetujuan: baris berikutnya kembali anonim
    let tarik = serde_json::json!({ "perangkat": PERANGKAT, "diberikan": false, "versi": "2026-12-04" });
    kirim_json(&r, "/pengunjung/persetujuan", tarik, &[]).await;
    kirim_json(&r, "/pengunjung/peristiwa", satu_peristiwa(true), &[]).await;
    let b = baris(&db).await;
    assert!(b[2].0.is_none() && b[2].1.is_none());
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn sinyal_gpc_mengalahkan_persetujuan(db: PgPool) {
    let r = router(&db, 10);
    let p = serde_json::json!({ "perangkat": PERANGKAT, "diberikan": true, "versi": "v1" });
    kirim_json(&r, "/pengunjung/persetujuan", p.clone(), &[]).await;
    kirim_json(&r, "/pengunjung/peristiwa", satu_peristiwa(true), &[("sec-gpc", "1")]).await;
    assert!(baris(&db).await[0].0.is_none());
    // persetujuan yang dikirim dari browser ber-GPC dicatat sebagai penolakan
    kirim_json(&r, "/pengunjung/persetujuan", p, &[("sec-gpc", "1")]).await;
    let terakhir: bool = sqlx::query_scalar("select diberikan from pengunjung.persetujuan order by id desc limit 1")
        .fetch_one(&db)
        .await
        .unwrap();
    assert!(!terakhir);
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn hapus_membuang_semua_baris_perangkat_saja(db: PgPool) {
    let r = router(&db, 10);
    let p = serde_json::json!({ "perangkat": PERANGKAT, "diberikan": true, "versi": "v1" });
    kirim_json(&r, "/pengunjung/persetujuan", p, &[]).await;
    kirim_json(&r, "/pengunjung/peristiwa", satu_peristiwa(true), &[]).await;
    kirim_json(&r, "/pengunjung/peristiwa", satu_peristiwa(false), &[]).await; // anonim, tidak terkait
    assert_eq!(
        kirim_json(&r, "/pengunjung/hapus", serde_json::json!({ "perangkat": PERANGKAT }), &[])
            .await
            .status,
        StatusCode::NO_CONTENT
    );
    let b = baris(&db).await;
    assert_eq!(b.len(), 1);
    assert!(b[0].0.is_none());
    let n: i64 = sqlx::query_scalar("select count(*) from pengunjung.persetujuan")
        .fetch_one(&db)
        .await
        .unwrap();
    assert_eq!(n, 0);
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn kiriman_tidak_sah_422_dan_tidak_tersimpan(db: PgPool) {
    let r = router(&db, 10);
    for buruk in [
        serde_json::json!({ "peristiwa": [] }),
        serde_json::json!({ "peristiwa": [{ "jenis": "a", "objek": "nama@surel.id" }] }),
        serde_json::json!({ "perangkat": "bukan-uuid", "peristiwa": [{ "jenis": "a" }] }),
        serde_json::json!("teks"),
    ] {
        assert_eq!(
            kirim_json(&r, "/pengunjung/peristiwa", buruk.clone(), &[]).await.status,
            StatusCode::UNPROCESSABLE_ENTITY,
            "{buruk}"
        );
    }
    assert!(baris(&db).await.is_empty());
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn garam_harian_beda_tiap_hari_dan_dibuang_sesudah_dua_hari(db: PgPool) {
    use portofolio_api::pengunjung::garam;
    use time::macros::date;
    let a = garam(&db, date!(2026 - 12 - 01)).await.unwrap();
    let a2 = garam(&db, date!(2026 - 12 - 01)).await.unwrap();
    let b = garam(&db, date!(2026 - 12 - 02)).await.unwrap();
    assert_eq!(a, a2, "satu hari satu garam");
    assert_ne!(a, b);
    let hari_ini = time::OffsetDateTime::now_utc().date();
    garam(&db, hari_ini).await.unwrap();
    garam(&db, hari_ini.previous_day().unwrap()).await.unwrap();
    app::bersih(&db, Duration::from_secs(900)).await.unwrap();
    let sisa: Vec<time::Date> = sqlx::query_scalar("select tanggal from pengunjung.garam order by tanggal")
        .fetch_all(&db)
        .await
        .unwrap();
    assert_eq!(sisa, vec![hari_ini.previous_day().unwrap(), hari_ini]);
}

#[sqlx::test(migrator = "portofolio_api::MIGRASI")]
async fn cors_hanya_untuk_situs_sendiri(db: PgPool) {
    let r = router(&db, 10);
    let pre = |asal: &str| {
        Request::options("/pengunjung/peristiwa")
            .header(header::ORIGIN, asal)
            .header(header::ACCESS_CONTROL_REQUEST_METHOD, "POST")
            .header(header::ACCESS_CONTROL_REQUEST_HEADERS, "content-type")
            .body(Body::empty())
            .unwrap()
    };
    let ok = kirim(&r, pre(ASAL)).await;
    assert_eq!(ok.h.get(header::ACCESS_CONTROL_ALLOW_ORIGIN).unwrap(), ASAL);
    let jahat = kirim(&r, pre("https://jahat.example")).await;
    assert!(jahat.h.get(header::ACCESS_CONTROL_ALLOW_ORIGIN).is_none());
}
