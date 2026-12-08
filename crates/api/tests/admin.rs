//! Uji proxy admin (ADR 0051) ujung ke ujung lewat router, tanpa database. Google dan GitHub ditiru
//! oleh server axum sungguhan di port acak, jadi permintaan keluar proxy benar-benar lewat jaringan
//! lokal dan bisa diperiksa: token mana yang dikirim, header apa yang bocor, berapa kali token ditukar.

use std::collections::HashMap;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};

use axum::Router;
use axum::body::{Body, Bytes};
use axum::extract::{Form, State};
use axum::http::{HeaderMap, Method, Request, StatusCode, Uri, header};
use axum::response::IntoResponse;
use axum::routing::{any, post};
use base64::Engine;
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD as B64};
use http_body_util::BodyExt;
use portofolio_api::admin::{self, Admin, KonfigAdmin, sesi};
use ring::signature::{RSA_PKCS1_2048_8192_SHA256, RsaKeyPair, UnparsedPublicKey};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use tower::ServiceExt;

const SITUS: &str = "https://situs.contoh.test";
const API: &str = "https://api.contoh.test";
const EMAIL: &str = "farrez@contoh.test";
const SESI_KUNCI: &[u8] = b"kunci-sesi-uji-yang-panjangnya-lebih-dari-32";
const KUNCI_B64: &str = include_str!("kunci-uji.b64");

fn pem() -> String {
    let b64 = KUNCI_B64.trim();
    let baris: Vec<&str> = b64.as_bytes().chunks(64).map(|c| std::str::from_utf8(c).unwrap()).collect();
    format!(
        "-----BEGIN RSA PRIVATE KEY-----\n{}\n-----END RSA PRIVATE KEY-----\n",
        baris.join("\n")
    )
}

fn kini() -> u64 {
    sesi::sekarang()
}

// ------------------------------------------------------------------ Google tiruan

#[derive(Default)]
struct Google {
    klaim: Mutex<Value>,
    status: Mutex<u16>,
    dilihat: Mutex<Vec<HashMap<String, String>>>,
}

async fn google_token(State(g): State<Arc<Google>>, Form(f): Form<HashMap<String, String>>) -> axum::response::Response {
    g.dilihat.lock().unwrap().push(f);
    let status = *g.status.lock().unwrap();
    if status != 200 {
        return (StatusCode::from_u16(status).unwrap(), "galat").into_response();
    }
    let isi = g.klaim.lock().unwrap().to_string();
    let token = format!("{}.{}.c2lnbmF0dXJl", B64.encode(r#"{"alg":"RS256"}"#), B64.encode(isi));
    axum::Json(json!({ "id_token": token, "access_token": "tidak-dipakai" })).into_response()
}

// ------------------------------------------------------------------ GitHub tiruan

struct Catatan {
    metode: Method,
    jalur: String,
    h: HeaderMap,
    badan: Vec<u8>,
}

struct Gh {
    log: Mutex<Vec<Catatan>>,
    tukar: AtomicUsize,
    jwt_sah: Mutex<Vec<bool>>,
    publik: Vec<u8>,
    repo: Mutex<Value>,
    token_mati: Mutex<Option<String>>,
    umur_token: Mutex<i64>,
}

fn rfc3339(detik: i64) -> String {
    time::OffsetDateTime::from_unix_timestamp(detik)
        .unwrap()
        .format(&time::format_description::well_known::Rfc3339)
        .unwrap()
}

fn jwt_benar(jwt: &str, publik: &[u8]) -> bool {
    let bagian: Vec<&str> = jwt.split('.').collect();
    let [kepala, isi, tanda] = bagian[..] else { return false };
    let Ok(tanda) = B64.decode(tanda) else { return false };
    let sah = UnparsedPublicKey::new(&RSA_PKCS1_2048_8192_SHA256, publik)
        .verify(format!("{kepala}.{isi}").as_bytes(), &tanda)
        .is_ok();
    let j: Value = serde_json::from_slice(&B64.decode(isi).unwrap_or_default()).unwrap_or_default();
    let (iat, exp) = (j["iat"].as_i64().unwrap_or(0), j["exp"].as_i64().unwrap_or(0));
    sah && j["iss"] == "123"
        && exp - iat <= 600
        && exp > kini() as i64
        && B64.decode(kepala).unwrap_or_default() == br#"{"alg":"RS256","typ":"JWT"}"#
}

async fn gh_semua(State(g): State<Arc<Gh>>, metode: Method, uri: Uri, h: HeaderMap, badan: Bytes) -> axum::response::Response {
    let jalur = uri.path_and_query().map(|p| p.as_str().to_string()).unwrap_or_default();
    if metode == Method::POST && uri.path() == "/app/installations/456/access_tokens" {
        let jwt = h
            .get(header::AUTHORIZATION)
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.strip_prefix("Bearer "))
            .unwrap_or("");
        let sah = jwt_benar(jwt, &g.publik);
        g.jwt_sah.lock().unwrap().push(sah);
        if !sah {
            return (StatusCode::UNAUTHORIZED, axum::Json(json!({ "message": "JWT salah" }))).into_response();
        }
        let n = g.tukar.fetch_add(1, Ordering::SeqCst) + 1;
        let exp = kini() as i64 + *g.umur_token.lock().unwrap();
        return (
            StatusCode::CREATED,
            axum::Json(json!({ "token": format!("ghs_tiruan_{n}"), "expires_at": rfc3339(exp) })),
        )
            .into_response();
    }
    let auth = h.get(header::AUTHORIZATION).and_then(|v| v.to_str().ok()).unwrap_or("").to_string();
    let mati = g.token_mati.lock().unwrap().clone();
    g.log.lock().unwrap().push(Catatan {
        metode: metode.clone(),
        jalur: jalur.clone(),
        h,
        badan: badan.to_vec(),
    });
    if mati.is_some_and(|m| auth.starts_with(&format!("Bearer {m}"))) {
        return (StatusCode::UNAUTHORIZED, axum::Json(json!({ "message": "Bad credentials" }))).into_response();
    }
    if uri.path() == "/repos/farrez30/situs" {
        return ([(header::ETAG, "\"e1\"")], axum::Json(g.repo.lock().unwrap().clone())).into_response();
    }
    if uri.path() == "/graphql" {
        return axum::Json(json!({ "data": { "ok": true } })).into_response();
    }
    axum::Json(json!({ "jalur": jalur })).into_response()
}

async fn nyalakan(r: Router) -> String {
    let l = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let alamat = l.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(l, r).await.unwrap() });
    format!("http://{alamat}")
}

// ------------------------------------------------------------------ dunia uji

struct Dunia {
    app: Router,
    google: Arc<Google>,
    gh: Arc<Gh>,
}

fn konfig(gh: &str, google: &str) -> KonfigAdmin {
    KonfigAdmin {
        google_id: "klien-id".into(),
        google_rahasia: "klien-rahasia".into(),
        email: vec![EMAIL.into()],
        sesi_kunci: SESI_KUNCI.to_vec(),
        asal_api: API.into(),
        asal_situs: SITUS.into(),
        gh_app_id: "123".into(),
        gh_instalasi_id: "456".into(),
        gh_kunci_pem: pem(),
        repo: "farrez30/situs".into(),
        cabang: "master".into(),
        jalur: vec!["web/content/".into(), "public/assets/unggahan/".into()],
        sesi_detik: 3600,
        gh_url: gh.into(),
        google_auth_url: format!("{google}/auth"),
        google_token_url: format!("{google}/token"),
    }
}

async fn dunia() -> Dunia {
    dunia_dengan(|_| {}).await
}

async fn dunia_dengan(ubah: impl FnOnce(&mut KonfigAdmin)) -> Dunia {
    let der = STANDARD.decode(KUNCI_B64.trim()).unwrap();
    let publik = RsaKeyPair::from_der(&der).unwrap().public().as_ref().to_vec();
    let gh = Arc::new(Gh {
        log: Mutex::new(vec![]),
        tukar: AtomicUsize::new(0),
        jwt_sah: Mutex::new(vec![]),
        publik,
        repo: Mutex::new(json!({ "name": "situs", "full_name": "farrez30/situs", "default_branch": "master" })),
        token_mati: Mutex::new(None),
        umur_token: Mutex::new(3600),
    });
    let google = Arc::new(Google {
        status: Mutex::new(200),
        ..Default::default()
    });
    let gh_url = nyalakan(Router::new().fallback(any(gh_semua)).with_state(gh.clone())).await;
    let g_url = nyalakan(Router::new().route("/token", post(google_token)).with_state(google.clone())).await;
    let mut k = konfig(&gh_url, &g_url);
    ubah(&mut k);
    let app = admin::router(Some(Arc::new(Admin::baru(k).unwrap())));
    Dunia { app, google, gh }
}

struct Jawab {
    status: StatusCode,
    h: HeaderMap,
    isi: String,
}

async fn kirim(d: &Dunia, req: Request<Body>) -> Jawab {
    let res = d.app.clone().oneshot(req).await.unwrap();
    let (status, h) = (res.status(), res.headers().clone());
    let isi = String::from_utf8_lossy(&res.into_body().collect().await.unwrap().to_bytes()).to_string();
    Jawab { status, h, isi }
}

fn klaim_bawaan(nonce: &str) -> Value {
    json!({ "iss": "https://accounts.google.com", "aud": "klien-id", "exp": kini() + 600, "nonce": nonce,
            "email": EMAIL, "email_verified": true, "name": "Farrez Al Hakim" })
}

struct Masuk {
    callback: Jawab,
    lokasi: reqwest::Url,
}

/// Menjalankan seluruh alur: popup, pengalihan ke Google, callback. `ubah` mengatur klaim id_token
/// yang akan dikembalikan Google tiruan (nonce sudah diisi sesuai yang diminta proxy).
async fn login(d: &Dunia, ubah: impl FnOnce(&mut Value)) -> Masuk {
    let r1 = kirim(d, Request::get("/auth").body(Body::empty()).unwrap()).await;
    assert_eq!(r1.status, StatusCode::FOUND);
    let lokasi = reqwest::Url::parse(r1.h[header::LOCATION].to_str().unwrap()).unwrap();
    let q: HashMap<String, String> = lokasi.query_pairs().map(|(k, v)| (k.to_string(), v.to_string())).collect();
    let cookie = r1.h[header::SET_COOKIE].to_str().unwrap().split(';').next().unwrap().to_string();
    let mut klaim = klaim_bawaan(&q["nonce"]);
    ubah(&mut klaim);
    *d.google.klaim.lock().unwrap() = klaim;
    let r2 = kirim(
        d,
        Request::get(format!("/auth/google/callback?code=kode-uji&state={}", q["state"]))
            .header(header::COOKIE, cookie)
            .body(Body::empty())
            .unwrap(),
    )
    .await;
    Masuk { callback: r2, lokasi }
}

fn ambil_token(html: &str) -> Option<String> {
    let awal = html.find("token\\\":\\\"")? + "token\\\":\\\"".len();
    let sisa = &html[awal..];
    Some(sisa[..sisa.find("\\\"")?].to_string())
}

async fn masuk_ok(d: &Dunia) -> String {
    let m = login(d, |_| {}).await;
    assert_eq!(m.callback.status, StatusCode::OK, "{}", m.callback.isi);
    ambil_token(&m.callback.isi).expect("token di halaman popup")
}

fn api(metode: &str, jalur: &str, token: Option<&str>, badan: Option<Value>) -> Request<Body> {
    let mut r = Request::builder().method(metode).uri(jalur).header(header::ORIGIN, SITUS);
    if let Some(t) = token {
        r = r.header(header::AUTHORIZATION, format!("token {t}"));
    }
    match badan {
        Some(b) => r
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(b.to_string()))
            .unwrap(),
        None => r.body(Body::empty()).unwrap(),
    }
}

fn sesi_buatan(email: &str, x: u64, kunci: &[u8]) -> String {
    let k = portofolio_api::kunci::hmac(kunci, b"admin/sesi/v1");
    sesi::tanda(&k, "sesi", &json!({ "e": email, "n": "Orang", "x": x }))
}

fn commit_sah() -> Value {
    json!({
        "query": "mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid } } }",
        "variables": { "input": {
            "branch": { "repositoryNameWithOwner": "farrez30/situs", "branchName": "master" },
            "message": { "headline": "Update web/content/situs.json" },
            "expectedHeadOid": "abc",
            "fileChanges": { "additions": [{ "path": "web/content/situs.json", "contents": "e30=" }] }
        } }
    })
}

fn jumlah_ke_github(d: &Dunia) -> usize {
    d.gh.log.lock().unwrap().len()
}

// ------------------------------------------------------------------ login

#[tokio::test]
async fn login_sah_dari_popup_sampai_sesi_yang_bisa_dipakai() {
    let d = dunia().await;
    let r1 = kirim(&d, Request::get("/auth").body(Body::empty()).unwrap()).await;
    assert_eq!(r1.status, StatusCode::FOUND);
    let cookie = r1.h[header::SET_COOKIE].to_str().unwrap().to_string();
    for bagian in ["adm_state=", "HttpOnly", "SameSite=Lax", "Secure", "Path=/auth", "Max-Age=600"] {
        assert!(cookie.contains(bagian), "{bagian} di {cookie}");
    }
    assert_eq!(r1.h[header::CACHE_CONTROL], "no-store");

    let m = login(&d, |_| {}).await;
    let q: HashMap<String, String> = m.lokasi.query_pairs().map(|(k, v)| (k.to_string(), v.to_string())).collect();
    assert!(
        m.lokasi
            .as_str()
            .starts_with(&format!("{}/auth?", m.lokasi.origin().ascii_serialization()))
    );
    assert_eq!(q["client_id"], "klien-id");
    assert_eq!(q["redirect_uri"], format!("{API}/auth/google/callback"));
    assert_eq!(q["response_type"], "code");
    assert_eq!(q["scope"], "openid email profile");
    assert_eq!(q["code_challenge_method"], "S256");
    assert!(q["state"].len() >= 32 && q["nonce"].len() >= 32);
    assert!(
        !m.lokasi.as_str().contains("klien-rahasia"),
        "rahasia klien tidak boleh lewat browser"
    );

    let c = m.callback;
    assert_eq!(c.status, StatusCode::OK);
    assert!(c.isi.contains("authorization:github:success:"));
    assert!(c.isi.contains(&format!("\"{SITUS}\"")), "pesan hanya ke asal situs");
    assert!(c.isi.contains("'authorizing:github'"), "salam pembuka protokol Decap");
    let csp = c.h[header::CONTENT_SECURITY_POLICY].to_str().unwrap();
    assert!(csp.contains("default-src 'none'") && csp.contains("nonce-"));
    assert!(
        c.h.get_all(header::SET_COOKIE)
            .iter()
            .any(|v| v.to_str().unwrap().contains("Max-Age=0")),
        "cookie state dihapus"
    );

    // Google tiruan menerima rahasia klien dan verifier PKCE yang cocok dengan tantangannya.
    let f = d.google.dilihat.lock().unwrap().pop().unwrap();
    assert_eq!(f["client_secret"], "klien-rahasia");
    assert_eq!(f["code"], "kode-uji");
    assert_eq!(f["grant_type"], "authorization_code");
    assert_eq!(f["redirect_uri"], format!("{API}/auth/google/callback"));
    assert_eq!(B64.encode(Sha256::digest(f["code_verifier"].as_bytes())), q["code_challenge"]);

    // Token sesi dari halaman bisa memanggil /user, dan tidak ada panggilan ke GitHub untuk itu.
    let token = ambil_token(&c.isi).unwrap();
    let u = kirim(&d, api("GET", "/api/v3/user", Some(&token), None)).await;
    assert_eq!(u.status, StatusCode::OK);
    let u: Value = serde_json::from_str(&u.isi).unwrap();
    assert_eq!(u["login"], "farrez");
    assert_eq!(u["name"], "Farrez Al Hakim");
    assert_eq!(u["email"], EMAIL);
    assert_eq!(jumlah_ke_github(&d), 0);
    assert_eq!(d.gh.tukar.load(Ordering::SeqCst), 0, "/user tidak butuh token GitHub");
}

#[tokio::test]
async fn setiap_login_memakai_state_nonce_dan_verifier_baru() {
    let d = dunia().await;
    let a = login(&d, |_| {}).await.lokasi;
    let b = login(&d, |_| {}).await.lokasi;
    for k in ["state", "nonce", "code_challenge"] {
        let ambil = |u: &reqwest::Url| u.query_pairs().find(|(n, _)| n == k).unwrap().1.to_string();
        assert_ne!(ambil(&a), ambil(&b), "{k}");
    }
}

#[tokio::test]
async fn login_ditolak_untuk_email_dan_klaim_yang_salah() {
    let d = dunia().await;
    type Ubah = Box<dyn FnOnce(&mut Value)>;
    let kasus: Vec<(&str, Ubah)> = vec![
        ("email di luar daftar", Box::new(|k| k["email"] = json!("orang@lain.test"))),
        (
            "email beda huruf besar tetap dikenali sebagai daftar? tidak: harus di daftar",
            Box::new(|k| k["email"] = json!("farrez@contoh.test.evil")),
        ),
        ("email tanpa verifikasi", Box::new(|k| k["email_verified"] = json!(false))),
        (
            "email_verified hilang",
            Box::new(|k| {
                k.as_object_mut().unwrap().remove("email_verified");
            }),
        ),
        (
            "email hilang",
            Box::new(|k| {
                k.as_object_mut().unwrap().remove("email");
            }),
        ),
        ("audiens salah", Box::new(|k| k["aud"] = json!("klien-lain"))),
        ("penerbit salah", Box::new(|k| k["iss"] = json!("https://evil.test"))),
        ("kedaluwarsa", Box::new(|k| k["exp"] = json!(kini() - 5))),
        (
            "exp hilang",
            Box::new(|k| {
                k.as_object_mut().unwrap().remove("exp");
            }),
        ),
        ("nonce salah", Box::new(|k| k["nonce"] = json!("nonce-lain"))),
        (
            "nonce hilang",
            Box::new(|k| {
                k.as_object_mut().unwrap().remove("nonce");
            }),
        ),
    ];
    for (nama, ubah) in kasus {
        let m = login(&d, ubah).await;
        assert_eq!(m.callback.status, StatusCode::FORBIDDEN, "{nama}");
        assert!(
            !m.callback.isi.contains("authorization:github:success"),
            "{nama}: tidak boleh ada token"
        );
        assert!(m.callback.isi.contains("authorization:github:error"), "{nama}");
    }
    // Email dan alasan tidak bocor ke halaman penolakan.
    let m = login(&d, |k| k["email"] = json!("orang@lain.test")).await;
    assert!(!m.callback.isi.contains("orang@lain.test"));
}

#[tokio::test]
async fn email_beda_huruf_besar_dari_google_tetap_diterima() {
    let d = dunia().await;
    let m = login(&d, |k| k["email"] = json!("Farrez@Contoh.Test")).await;
    assert_eq!(m.callback.status, StatusCode::OK);
}

#[tokio::test]
async fn aud_berbentuk_larik_dan_email_verified_teks_diterima() {
    let d = dunia().await;
    let m = login(&d, |k| {
        k["aud"] = json!(["lain", "klien-id"]);
        k["email_verified"] = json!("true");
    })
    .await;
    assert_eq!(m.callback.status, StatusCode::OK);
}

#[tokio::test]
async fn state_dan_cookie_yang_salah_ditolak_tanpa_menghubungi_google() {
    let d = dunia().await;
    let r1 = kirim(&d, Request::get("/auth").body(Body::empty()).unwrap()).await;
    let cookie = r1.h[header::SET_COOKIE].to_str().unwrap().split(';').next().unwrap().to_string();
    let lokasi = reqwest::Url::parse(r1.h[header::LOCATION].to_str().unwrap()).unwrap();
    let state = lokasi.query_pairs().find(|(k, _)| k == "state").unwrap().1.to_string();
    let balik = |query: String, cookie: Option<String>| {
        let mut r = Request::get(format!("/auth/google/callback?{query}"));
        if let Some(c) = cookie {
            r = r.header(header::COOKIE, c);
        }
        r.body(Body::empty()).unwrap()
    };
    let ganti_akhir = |c: &str| {
        let mut s = c.to_string();
        s.pop();
        s.push(if c.ends_with('A') { 'B' } else { 'A' });
        s
    };
    let kasus = vec![
        ("state salah", balik("code=x&state=salah".into(), Some(cookie.clone()))),
        ("tanpa state", balik("code=x".into(), Some(cookie.clone()))),
        ("tanpa cookie", balik(format!("code=x&state={state}"), None)),
        ("cookie rusak", balik(format!("code=x&state={state}"), Some(ganti_akhir(&cookie)))),
        (
            "cookie sampah",
            balik(format!("code=x&state={state}"), Some("adm_state=sampah".into())),
        ),
        ("tanpa kode", balik(format!("state={state}"), Some(cookie.clone()))),
        ("kode kosong", balik(format!("code=&state={state}"), Some(cookie.clone()))),
        (
            "Google melapor galat",
            balik(format!("error=access_denied&state={state}"), Some(cookie.clone())),
        ),
        (
            "cookie sesi dipakai sebagai state",
            balik(
                format!("code=x&state={state}"),
                Some(format!("adm_state={}", sesi_buatan(EMAIL, kini() + 60, SESI_KUNCI))),
            ),
        ),
    ];
    for (nama, req) in kasus {
        let j = kirim(&d, req).await;
        assert_eq!(j.status, StatusCode::BAD_REQUEST, "{nama}");
        assert!(!j.isi.contains("authorization:github:success"), "{nama}");
    }
    assert!(
        d.google.dilihat.lock().unwrap().is_empty(),
        "Google tidak boleh dihubungi sebelum state terbukti"
    );
}

#[tokio::test]
async fn cookie_state_kedaluwarsa_ditolak() {
    let d = dunia().await;
    let k = portofolio_api::kunci::hmac(SESI_KUNCI, b"admin/state/v1");
    let lama = sesi::tanda(&k, "state", &json!({ "s": "abc", "n": "n", "v": "v", "x": kini() - 1 }));
    let j = kirim(
        &d,
        Request::get("/auth/google/callback?code=x&state=abc")
            .header(header::COOKIE, format!("adm_state={lama}"))
            .body(Body::empty())
            .unwrap(),
    )
    .await;
    assert_eq!(j.status, StatusCode::BAD_REQUEST);
    // Sama dengan di atas tetapi belum lewat: lolos ke tahap Google (dibuktikan dengan Google dihubungi).
    let baru = sesi::tanda(&k, "state", &json!({ "s": "abc", "n": "n", "v": "v", "x": kini() + 60 }));
    *d.google.klaim.lock().unwrap() = klaim_bawaan("n");
    let j = kirim(
        &d,
        Request::get("/auth/google/callback?code=x&state=abc")
            .header(header::COOKIE, format!("adm_state={baru}"))
            .body(Body::empty())
            .unwrap(),
    )
    .await;
    assert_eq!(j.status, StatusCode::OK);
}

#[tokio::test]
async fn google_menolak_kode_atau_mati_menghasilkan_502_tanpa_token() {
    let d = dunia().await;
    *d.google.status.lock().unwrap() = 400;
    let m = login(&d, |_| {}).await;
    assert_eq!(m.callback.status, StatusCode::BAD_GATEWAY);
    assert!(!m.callback.isi.contains("success"));
    let d = dunia_dengan(|k| k.google_token_url = "http://127.0.0.1:1/token".into()).await;
    let m = login(&d, |_| {}).await;
    assert_eq!(m.callback.status, StatusCode::BAD_GATEWAY);
}

#[tokio::test]
async fn kode_yang_sama_tanpa_cookie_baru_tidak_bisa_dipakai_dari_perangkat_lain() {
    // Penyerang yang hanya tahu state dan kode (lewat tautan) tidak punya cookie yang terikat ke browser korban.
    let d = dunia().await;
    let r1 = kirim(&d, Request::get("/auth").body(Body::empty()).unwrap()).await;
    let lokasi = reqwest::Url::parse(r1.h[header::LOCATION].to_str().unwrap()).unwrap();
    let state = lokasi.query_pairs().find(|(k, _)| k == "state").unwrap().1.to_string();
    let j = kirim(
        &d,
        Request::get(format!("/auth/google/callback?code=curian&state={state}"))
            .body(Body::empty())
            .unwrap(),
    )
    .await;
    assert_eq!(j.status, StatusCode::BAD_REQUEST);
}

// ------------------------------------------------------------------ sesi

#[tokio::test]
async fn sesi_yang_tidak_sah_ditolak_di_semua_pintu() {
    let d = dunia().await;
    let kemarin = sesi_buatan(EMAIL, kini() - 1, SESI_KUNCI);
    let kunci_lain = sesi_buatan(EMAIL, kini() + 600, b"kunci-lain-yang-juga-panjang-sekali-xx");
    let email_lain = sesi_buatan("orang@lain.test", kini() + 600, SESI_KUNCI);
    let sah = sesi_buatan(EMAIL, kini() + 600, SESI_KUNCI);
    let rusak = format!("{}x", sah);
    let coba: Vec<(&str, Option<String>)> = vec![
        ("tanpa token", None),
        ("sampah", Some("sampah".into())),
        ("kedaluwarsa", Some(kemarin)),
        ("kunci lain", Some(kunci_lain)),
        ("email di luar daftar", Some(email_lain)),
        ("tanda diubah", Some(rusak)),
        ("cookie state sebagai sesi", Some("state.e30.AAAA".into())),
    ];
    for (nama, t) in coba {
        for (m, p, b) in [
            ("GET", "/api/v3/user", None),
            ("GET", "/api/v3/repos/farrez30/situs", None),
            ("POST", "/api/graphql", Some(commit_sah())),
        ] {
            let j = kirim(&d, api(m, p, t.as_deref(), b)).await;
            assert_eq!(j.status, StatusCode::UNAUTHORIZED, "{nama} {m} {p}");
        }
    }
    assert_eq!(jumlah_ke_github(&d), 0);
    assert_eq!(
        d.gh.tukar.load(Ordering::SeqCst),
        0,
        "tanpa sesi sah, token GitHub tidak pernah ditukar"
    );
    // Token sah dalam header Bearer dan dalam query string: header diterima, query tidak.
    let ok = kirim(
        &d,
        Request::get("/api/v3/user")
            .header(header::AUTHORIZATION, format!("Bearer {sah}"))
            .body(Body::empty())
            .unwrap(),
    )
    .await;
    assert_eq!(ok.status, StatusCode::OK);
    let q = kirim(
        &d,
        Request::get(format!("/api/v3/user?access_token={sah}"))
            .body(Body::empty())
            .unwrap(),
    )
    .await;
    assert_eq!(q.status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn mencabut_email_dari_daftar_memutus_sesi_yang_masih_berlaku() {
    let d = dunia_dengan(|k| k.email = vec!["lain@contoh.test".into()]).await;
    let j = kirim(
        &d,
        api("GET", "/api/v3/user", Some(&sesi_buatan(EMAIL, kini() + 600, SESI_KUNCI)), None),
    )
    .await;
    assert_eq!(j.status, StatusCode::UNAUTHORIZED);
}

// ------------------------------------------------------------------ REST

#[tokio::test]
async fn rest_diteruskan_dengan_token_github_bukan_token_sesi_dan_tanpa_header_bocor() {
    let d = dunia().await;
    let t = masuk_ok(&d).await;
    let req = Request::get("/api/v3/repos/farrez30/situs/contents/web/content/situs.json?ref=master")
        .header(header::AUTHORIZATION, format!("token {t}"))
        .header(header::ORIGIN, SITUS)
        .header(header::COOKIE, "rahasia=1")
        .header(header::REFERER, "https://situs.contoh.test/admin")
        .header("x-forwarded-for", "9.9.9.9")
        .header("x-github-api-version", "2099-01-01")
        .header(header::ACCEPT, "application/vnd.github.raw+json")
        .header(header::IF_NONE_MATCH, "\"abc\"")
        .body(Body::empty())
        .unwrap();
    let j = kirim(&d, req).await;
    assert_eq!(j.status, StatusCode::OK);
    assert_eq!(j.h[header::CACHE_CONTROL], "no-store");
    assert_eq!(j.h[header::ACCESS_CONTROL_ALLOW_ORIGIN], SITUS);
    let log = d.gh.log.lock().unwrap();
    let c = &log[0];
    assert_eq!(c.jalur, "/repos/farrez30/situs/contents/web/content/situs.json?ref=master");
    assert_eq!(c.h[header::AUTHORIZATION], "Bearer ghs_tiruan_1");
    assert!(!format!("{:?}", c.h).contains(&t), "token sesi tidak boleh sampai ke GitHub");
    for dilarang in ["cookie", "referer", "origin", "x-forwarded-for", "host-asli"] {
        assert!(c.h.get(dilarang).is_none(), "{dilarang} bocor");
    }
    assert_eq!(c.h["x-github-api-version"], "2022-11-28", "versi API ditetapkan proxy");
    assert_eq!(c.h[header::USER_AGENT], "portofolio-admin-proxy");
    assert_eq!(c.h[header::ACCEPT], "application/vnd.github.raw+json");
    assert_eq!(c.h[header::IF_NONE_MATCH], "\"abc\"");
    assert_eq!(
        d.gh.jwt_sah.lock().unwrap().as_slice(),
        [true],
        "JWT app bertanda tangan RS256 yang sah"
    );
}

#[tokio::test]
async fn izin_ditetapkan_proxy_walau_github_mengirim_false() {
    let d = dunia().await;
    let t = masuk_ok(&d).await;
    let j = kirim(&d, api("GET", "/api/v3/repos/farrez30/situs", Some(&t), None)).await;
    let j: Value = serde_json::from_str(&j.isi).unwrap();
    assert_eq!(j["permissions"]["push"], true);
    assert_eq!(j["full_name"], "farrez30/situs");
    *d.gh.repo.lock().unwrap() =
        json!({ "permissions": { "admin": false, "maintain": false, "push": false, "triage": false, "pull": false } });
    let j = kirim(&d, api("GET", "/api/v3/repos/farrez30/situs", Some(&t), None)).await;
    let j: Value = serde_json::from_str(&j.isi).unwrap();
    assert_eq!(
        j["permissions"]["pull"], true,
        "token instalasi mengirim semua false; Sveltia butuh pull dan push"
    );
    assert_eq!(j["permissions"]["push"], true);
    assert_eq!(j["permissions"]["admin"], false);
    // Hanya jalur tepat repo yang diperbaiki.
    let j = kirim(&d, api("GET", "/api/v3/repos/farrez30/situs/branches/master", Some(&t), None)).await;
    assert!(!j.isi.contains("permissions"));
}

#[tokio::test]
async fn rest_di_luar_kebijakan_ditolak_dan_tidak_pernah_sampai_ke_github() {
    let d = dunia().await;
    let t = masuk_ok(&d).await;
    let sebelum = d.gh.tukar.load(Ordering::SeqCst);
    for (m, p) in [
        ("GET", "/api/v3/repos/orang/situs"),
        ("GET", "/api/v3/repos/farrez30/lain"),
        ("GET", "/api/v3/user/repos"),
        ("GET", "/api/v3/orgs/x/members"),
        ("GET", "/api/v3/repos/farrez30/situs/hooks"),
        ("GET", "/api/v3/repos/farrez30/situs/actions/secrets"),
        ("GET", "/api/v3/repos/farrez30/situs/%2e%2e/%2e%2e/orang/x"),
        ("GET", "/api/v3/repos/farrez30/situs/contents/%2E%2E%2Fpackage.json"),
        ("GET", "/api/v3/repos/farrez30/situs/contents/a%2fb"),
        ("GET", "/api/v3/repos/farrez30/situs/contents/%2e%2e/%2e%2e/orang"),
        ("GET", "/api/v3/repos/farrez30/situs/../../../user"),
        ("GET", "/api/v3/repos/farrez30/situs//contents"),
        ("GET", "/api/v3/"),
        ("GET", "/api/v3"),
        ("PUT", "/api/v3/repos/farrez30/situs/contents/web/content/situs.json"),
        ("POST", "/api/v3/repos/farrez30/situs/git/blobs"),
        ("PATCH", "/api/v3/repos/farrez30/situs/git/refs/heads/master"),
        ("DELETE", "/api/v3/repos/farrez30/situs"),
        ("POST", "/api/v3/user"),
    ] {
        let j = kirim(&d, api(m, p, Some(&t), None)).await;
        assert!(
            matches!(
                j.status,
                StatusCode::FORBIDDEN | StatusCode::NOT_FOUND | StatusCode::METHOD_NOT_ALLOWED
            ),
            "{m} {p} -> {}",
            j.status
        );
    }
    assert_eq!(
        jumlah_ke_github(&d),
        0,
        "{:?}",
        d.gh.log.lock().unwrap().iter().map(|c| c.jalur.clone()).collect::<Vec<_>>()
    );
    assert_eq!(d.gh.tukar.load(Ordering::SeqCst), sebelum);
}

// ------------------------------------------------------------------ GraphQL

#[tokio::test]
async fn commit_sah_diteruskan_dengan_penulis_dan_token_github() {
    let d = dunia().await;
    let t = masuk_ok(&d).await;
    let mut b = commit_sah();
    b["variables"]["input"]["message"]["body"] = json!("Co-authored-by: Pemalsu <palsu@x.y>");
    let j = kirim(&d, api("POST", "/api/graphql", Some(&t), Some(b))).await;
    assert_eq!(j.status, StatusCode::OK, "{}", j.isi);
    assert_eq!(serde_json::from_str::<Value>(&j.isi).unwrap()["data"]["ok"], true);
    let log = d.gh.log.lock().unwrap();
    let c = &log[0];
    assert_eq!((c.metode.as_str(), c.jalur.as_str()), ("POST", "/graphql"));
    assert_eq!(c.h[header::AUTHORIZATION], "Bearer ghs_tiruan_1");
    assert_eq!(c.h[header::CONTENT_TYPE], "application/json");
    let b: Value = serde_json::from_slice(&c.badan).unwrap();
    let pesan = &b["variables"]["input"]["message"];
    assert_eq!(pesan["headline"], "Update web/content/situs.json");
    assert_eq!(
        pesan["body"], "Co-authored-by: Farrez Al Hakim <farrez@contoh.test>",
        "trailer palsu diganti"
    );
    assert_eq!(b["variables"]["input"]["fileChanges"]["additions"][0]["contents"], "e30=");
}

#[tokio::test]
async fn graphql_di_luar_kebijakan_ditolak_dan_tidak_sampai_ke_github() {
    let d = dunia().await;
    let t = masuk_ok(&d).await;
    let ubah = |f: &dyn Fn(&mut Value)| {
        let mut b = commit_sah();
        f(&mut b);
        b
    };
    let kasus = vec![
        ubah(&|b| b["variables"]["input"]["branch"]["branchName"] = json!("main")),
        ubah(&|b| b["variables"]["input"]["branch"]["repositoryNameWithOwner"] = json!("orang/situs")),
        ubah(&|b| b["variables"]["input"]["fileChanges"]["additions"][0]["path"] = json!(".github/workflows/deploy.yml")),
        ubah(&|b| b["variables"]["input"]["fileChanges"]["additions"][0]["path"] = json!("web/content/../../package.json")),
        ubah(&|b| b["query"] = json!("mutation($input: DeleteRefInput!) { deleteRef(input: $input) { clientMutationId } }")),
        json!({ "query": "{ viewer { login } }" }),
        json!({ "query": "query($o: String!, $n: String!) { repository(owner: $o, name: $n) { id } }", "variables": { "o": "orang", "n": "x" } }),
        json!([1, 2]),
        json!("bukan objek"),
    ];
    for b in kasus {
        let j = kirim(&d, api("POST", "/api/graphql", Some(&t), Some(b.clone()))).await;
        assert_eq!(j.status, StatusCode::FORBIDDEN, "{b}");
    }
    let j = kirim(&d, api("GET", "/api/graphql", Some(&t), None)).await;
    assert_eq!(j.status, StatusCode::METHOD_NOT_ALLOWED);
    assert_eq!(jumlah_ke_github(&d), 0);
}

#[tokio::test]
async fn query_baca_ke_repo_sendiri_diteruskan_apa_adanya() {
    let d = dunia().await;
    let t = masuk_ok(&d).await;
    let b = json!({
        "query": "query($owner: String!, $repo: String!, $branch: String!) { repository(owner: $owner, name: $repo) { ref(qualifiedName: $branch) { target { oid } } } }",
        "variables": { "owner": "farrez30", "repo": "situs", "branch": "master" }
    });
    let j = kirim(&d, api("POST", "/api/graphql", Some(&t), Some(b.clone()))).await;
    assert_eq!(j.status, StatusCode::OK);
    let terkirim: Value = serde_json::from_slice(&d.gh.log.lock().unwrap()[0].badan).unwrap();
    assert_eq!(terkirim["query"], b["query"]);
    assert_eq!(terkirim["variables"], b["variables"]);
}

// ------------------------------------------------------------------ token GitHub

#[tokio::test]
async fn token_instalasi_dipakai_ulang_dan_ditukar_lagi_bila_hampir_habis() {
    let d = dunia().await;
    let t = masuk_ok(&d).await;
    for _ in 0..3 {
        assert_eq!(
            kirim(&d, api("GET", "/api/v3/repos/farrez30/situs", Some(&t), None)).await.status,
            StatusCode::OK
        );
    }
    assert_eq!(d.gh.tukar.load(Ordering::SeqCst), 1, "tiga permintaan, satu penukaran");

    // Token yang umurnya tinggal 30 detik dianggap sudah habis: tiap permintaan menukar baru.
    let d = dunia().await;
    *d.gh.umur_token.lock().unwrap() = 30;
    let t = masuk_ok(&d).await;
    for _ in 0..2 {
        kirim(&d, api("GET", "/api/v3/repos/farrez30/situs", Some(&t), None)).await;
    }
    assert_eq!(d.gh.tukar.load(Ordering::SeqCst), 2);
}

#[tokio::test]
async fn token_dicabut_github_ditukar_ulang_sekali_lalu_dicoba_lagi() {
    let d = dunia().await;
    let t = masuk_ok(&d).await;
    kirim(&d, api("GET", "/api/v3/repos/farrez30/situs", Some(&t), None)).await;
    *d.gh.token_mati.lock().unwrap() = Some("ghs_tiruan_1".into());
    let j = kirim(&d, api("GET", "/api/v3/repos/farrez30/situs", Some(&t), None)).await;
    assert_eq!(j.status, StatusCode::OK, "pulih otomatis");
    assert_eq!(d.gh.tukar.load(Ordering::SeqCst), 2);
    // Kalau token baru pun ditolak, berhenti setelah satu kali coba ulang dan jawabannya 502.
    *d.gh.token_mati.lock().unwrap() = Some("ghs_tiruan_".into()); // semua token ditolak
    let j = kirim(&d, api("GET", "/api/v3/repos/farrez30/situs", Some(&t), None)).await;
    assert_eq!(
        j.status,
        StatusCode::UNAUTHORIZED,
        "401 asli dari GitHub diteruskan setelah satu percobaan ulang"
    );
    assert_eq!(d.gh.tukar.load(Ordering::SeqCst), 3, "tepat satu penukaran ulang, tidak berputar");
}

#[tokio::test]
async fn gagal_menukar_token_menghasilkan_502_tanpa_membocorkan_rincian() {
    let d = dunia_dengan(|k| k.gh_app_id = "999".into()).await; // JWT dengan iss salah ditolak tiruan
    let t = masuk_ok(&d).await;
    let j = kirim(&d, api("GET", "/api/v3/repos/farrez30/situs", Some(&t), None)).await;
    assert_eq!(j.status, StatusCode::BAD_GATEWAY);
    assert!(!j.isi.contains("JWT") && !j.isi.contains("ghs_"), "{}", j.isi);
    assert_eq!(jumlah_ke_github(&d), 0);
}

// ------------------------------------------------------------------ CORS, batas, mati

#[tokio::test]
async fn cors_hanya_untuk_asal_situs() {
    let d = dunia().await;
    let preflight = |asal: &str| {
        Request::builder()
            .method("OPTIONS")
            .uri("/api/graphql")
            .header(header::ORIGIN, asal)
            .header(header::ACCESS_CONTROL_REQUEST_METHOD, "POST")
            .header(header::ACCESS_CONTROL_REQUEST_HEADERS, "authorization,content-type")
            .body(Body::empty())
            .unwrap()
    };
    let ok = kirim(&d, preflight(SITUS)).await;
    assert!(ok.status.is_success(), "{}", ok.status);
    assert_eq!(ok.h[header::ACCESS_CONTROL_ALLOW_ORIGIN], SITUS);
    assert!(
        ok.h[header::ACCESS_CONTROL_ALLOW_HEADERS]
            .to_str()
            .unwrap()
            .contains("authorization")
    );
    let asing = kirim(&d, preflight("https://evil.test")).await;
    // Asal yang diizinkan tetap satu nilai tetap: browser dari asal lain melihat ketidakcocokan dan menolak.
    assert_ne!(
        asing.h.get(header::ACCESS_CONTROL_ALLOW_ORIGIN).map(|v| v.to_str().unwrap()),
        Some("https://evil.test")
    );
    assert_ne!(
        asing.h.get(header::ACCESS_CONTROL_ALLOW_ORIGIN).map(|v| v.to_str().unwrap()),
        Some("*")
    );
    // Token tanpa CORS tidak membuka apa pun: jawaban dari asal asing tidak membawa izin baca.
    let t = masuk_ok(&d).await;
    let mut r = api("GET", "/api/v3/user", Some(&t), None);
    r.headers_mut().insert(header::ORIGIN, "https://evil.test".parse().unwrap());
    let j = kirim(&d, r).await;
    assert_eq!(
        j.h[header::ACCESS_CONTROL_ALLOW_ORIGIN],
        SITUS,
        "selalu asal situs, tidak memantulkan asal peminta"
    );
}

#[tokio::test]
async fn badan_di_atas_batas_ditolak() {
    let d = dunia().await;
    let t = masuk_ok(&d).await;
    let besar = "x".repeat(admin::BATAS_BADAN + 1024);
    let r = Request::post("/api/graphql")
        .header(header::AUTHORIZATION, format!("token {t}"))
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from(besar))
        .unwrap();
    assert_eq!(kirim(&d, r).await.status, StatusCode::PAYLOAD_TOO_LARGE);
    assert_eq!(jumlah_ke_github(&d), 0);
}

#[tokio::test]
async fn tanpa_konfigurasi_semua_pintu_menjawab_503() {
    let app = admin::router(None);
    for (m, p) in [
        ("GET", "/auth"),
        ("GET", "/auth/google/callback?code=x&state=y"),
        ("GET", "/api/v3/user"),
        ("POST", "/api/graphql"),
    ] {
        let res = app
            .clone()
            .oneshot(Request::builder().method(m).uri(p).body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::SERVICE_UNAVAILABLE, "{m} {p}");
    }
}
