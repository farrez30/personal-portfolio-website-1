//! Proxy admin untuk Sveltia CMS (ADR 0051). Sveltia mengira ia bicara dengan GitHub Enterprise di
//! alamat ini. Proxy memberinya login Google (daftar email), token sesi buatan sendiri, profil `/user`
//! sintetis, dan meneruskan panggilan REST dan GraphQL yang lolos `kebijakan` ke api.github.com dengan
//! token instalasi GitHub App yang hanya ada di server.
//!
//! Rute: `GET /auth` (popup login), `GET /auth/google/callback`, `/api/v3/*`, `POST /api/graphql`.

pub mod github;
pub mod google;
pub mod kebijakan;
pub mod sesi;

use std::sync::Arc;
use std::time::Duration;

use axum::Router;
use axum::body::{Body, Bytes};
use axum::extract::{DefaultBodyLimit, Query, State};
use axum::http::{HeaderMap, HeaderName, HeaderValue, Method, StatusCode, Uri, header};
use axum::response::{IntoResponse, Response};
use axum::routing::{any, get, post};
use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD as B64;
use rand::RngExt;
use serde::Deserialize;
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use tower_http::cors::CorsLayer;
use tower_http::timeout::TimeoutLayer;

use crate::kunci::{hmac, sama};
use kebijakan::{Editor, Kebijakan};

pub const BATAS_BADAN: usize = 8 * 1024 * 1024;
const COOKIE_STATE: &str = "adm_state";
const UMUR_STATE: u64 = 600;
const UMUR_SESI: u64 = 12 * 3600;

#[derive(Clone)]
pub struct KonfigAdmin {
    pub google_id: String,
    pub google_rahasia: String,
    pub email: Vec<String>,
    pub sesi_kunci: Vec<u8>,
    /// Asal publik proxy ini (tempat Google mengembalikan editor), tanpa garis miring.
    pub asal_api: String,
    /// Asal situs yang menjalankan Sveltia: satu-satunya yang boleh CORS dan menerima token lewat popup.
    pub asal_situs: String,
    pub gh_app_id: String,
    pub gh_instalasi_id: String,
    pub gh_kunci_pem: String,
    pub repo: String,
    pub cabang: String,
    pub jalur: Vec<String>,
    pub sesi_detik: u64,
    // Alamat luar. Hanya diubah oleh uji; env tidak membacanya.
    pub gh_url: String,
    pub google_auth_url: String,
    pub google_token_url: String,
}

impl std::fmt::Debug for KonfigAdmin {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("KonfigAdmin")
            .field("email", &self.email.len())
            .field("asal_api", &self.asal_api)
            .field("asal_situs", &self.asal_situs)
            .field("repo", &self.repo)
            .field("cabang", &self.cabang)
            .field("jalur", &self.jalur)
            .field("rahasia", &"<disembunyikan>")
            .finish()
    }
}

const BAWAAN_REPO: &str = "farrez30/personal-portfolio-website-1";
const BAWAAN_CABANG: &str = "master";
const BAWAAN_JALUR: &str = "web/content/,public/assets/unggahan/";

fn asal_sah(nama: &str, v: &str) -> Result<String, String> {
    let salah = || format!("{nama} harus asal https (atau http di localhost) tanpa jalur, contoh https://api.contoh.dev");
    let u = reqwest::Url::parse(v.trim()).map_err(|_| salah())?;
    let lokal = matches!(u.host_str(), Some("localhost" | "127.0.0.1"));
    let sah_skema = u.scheme() == "https" || (u.scheme() == "http" && lokal);
    if !sah_skema || u.path() != "/" || u.query().is_some() || u.fragment().is_some() || !u.username().is_empty() || u.password().is_some()
    {
        return Err(salah());
    }
    Ok(u.origin().ascii_serialization())
}

impl KonfigAdmin {
    /// `None` bila tidak satu pun env admin diisi (admin mati, rute menjawab 503). Sebagian diisi berarti
    /// salah setelan, dan itu galat, supaya admin tidak diam-diam setengah hidup.
    pub fn dari_peta(ambil: &dyn Fn(&str) -> Option<String>) -> Result<Option<Self>, String> {
        let isi = |n: &str| ambil(n).map(|v| v.trim().to_string()).filter(|v| !v.is_empty());
        let pem = isi("ADMIN_GH_KUNCI").or_else(|| isi("ADMIN_GH_KUNCI_BERKAS").and_then(|p| std::fs::read_to_string(p).ok()));
        let wajib = [
            ("ADMIN_EMAIL", isi("ADMIN_EMAIL")),
            ("ADMIN_GOOGLE_ID", isi("ADMIN_GOOGLE_ID")),
            ("ADMIN_GOOGLE_RAHASIA", isi("ADMIN_GOOGLE_RAHASIA")),
            ("ADMIN_SESI_KUNCI", isi("ADMIN_SESI_KUNCI")),
            ("ADMIN_ASAL_API", isi("ADMIN_ASAL_API")),
            ("ADMIN_ASAL_SITUS", isi("ADMIN_ASAL_SITUS")),
            ("ADMIN_GH_APP_ID", isi("ADMIN_GH_APP_ID")),
            ("ADMIN_GH_INSTALASI_ID", isi("ADMIN_GH_INSTALASI_ID")),
            ("ADMIN_GH_KUNCI (atau ADMIN_GH_KUNCI_BERKAS)", pem.clone()),
        ];
        if wajib.iter().all(|(_, v)| v.is_none()) && isi("ADMIN_GH_KUNCI_BERKAS").is_none() {
            return Ok(None);
        }
        let hilang: Vec<&str> = wajib.iter().filter(|(_, v)| v.is_none()).map(|(n, _)| *n).collect();
        if !hilang.is_empty() {
            return Err(format!("admin setengah terisi, belum ada: {}", hilang.join(", ")));
        }
        let [
            email,
            google_id,
            google_rahasia,
            sesi_kunci,
            asal_api,
            asal_situs,
            app,
            instalasi,
            pem,
        ] = wajib.map(|(_, v)| v.unwrap());
        let email: Vec<String> = email
            .split(',')
            .map(|e| e.trim().to_ascii_lowercase())
            .filter(|e| !e.is_empty())
            .collect();
        if email.is_empty() || email.iter().any(|e| !e.contains('@') || e.contains(char::is_whitespace)) {
            return Err("ADMIN_EMAIL harus daftar email dipisah koma".into());
        }
        if sesi_kunci.len() < 32 {
            return Err("ADMIN_SESI_KUNCI minimal 32 karakter (openssl rand -hex 32)".into());
        }
        if !app.bytes().all(|b| b.is_ascii_digit()) || !instalasi.bytes().all(|b| b.is_ascii_digit()) {
            return Err("ADMIN_GH_APP_ID dan ADMIN_GH_INSTALASI_ID harus angka".into());
        }
        github::muat_kunci(&pem)?;
        let repo = isi("ADMIN_REPO").unwrap_or_else(|| BAWAAN_REPO.into());
        let sah_nama = |s: &str| !s.is_empty() && s.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.'));
        match repo.split_once('/') {
            Some((o, r)) if sah_nama(o) && sah_nama(r) => {}
            _ => return Err("ADMIN_REPO harus berbentuk pemilik/nama".into()),
        }
        let cabang = isi("ADMIN_CABANG").unwrap_or_else(|| BAWAAN_CABANG.into());
        if cabang.is_empty()
            || cabang.contains("..")
            || !cabang
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'/'))
        {
            return Err("ADMIN_CABANG tidak sah".into());
        }
        let jalur: Vec<String> = isi("ADMIN_JALUR")
            .unwrap_or_else(|| BAWAAN_JALUR.into())
            .split(',')
            .map(|j| j.trim().to_string())
            .filter(|j| !j.is_empty())
            .collect();
        if jalur.is_empty()
            || jalur
                .iter()
                .any(|j| !j.ends_with('/') || j.starts_with('/') || j.contains("..") || j.contains('\\'))
        {
            return Err("ADMIN_JALUR harus daftar folder berakhiran / dan tanpa awalan /".into());
        }
        Ok(Some(Self {
            google_id,
            google_rahasia,
            email,
            sesi_kunci: sesi_kunci.into_bytes(),
            asal_api: asal_sah("ADMIN_ASAL_API", &asal_api)?,
            asal_situs: asal_sah("ADMIN_ASAL_SITUS", &asal_situs)?,
            gh_app_id: app,
            gh_instalasi_id: instalasi,
            gh_kunci_pem: pem,
            repo,
            cabang,
            jalur,
            sesi_detik: UMUR_SESI,
            gh_url: "https://api.github.com".into(),
            google_auth_url: "https://accounts.google.com/o/oauth2/v2/auth".into(),
            google_token_url: "https://oauth2.googleapis.com/token".into(),
        }))
    }
}

pub struct Admin {
    pub k: KonfigAdmin,
    http: reqwest::Client,
    kunci_sesi: [u8; 32],
    kunci_state: [u8; 32],
    gh: github::Instalasi,
    kebijakan: Kebijakan,
}

impl Admin {
    pub fn baru(k: KonfigAdmin) -> Result<Self, String> {
        let kunci = github::muat_kunci(&k.gh_kunci_pem)?;
        let (owner, repo) = k.repo.split_once('/').ok_or("ADMIN_REPO harus pemilik/nama")?;
        let kebijakan = Kebijakan {
            owner: owner.into(),
            repo: repo.into(),
            cabang: k.cabang.clone(),
            jalur: k.jalur.clone(),
        };
        Ok(Self {
            http: reqwest::Client::builder()
                .redirect(reqwest::redirect::Policy::none())
                .timeout(Duration::from_secs(30))
                .build()
                .map_err(|e| e.to_string())?,
            kunci_sesi: hmac(&k.sesi_kunci, b"admin/sesi/v1"),
            kunci_state: hmac(&k.sesi_kunci, b"admin/state/v1"),
            gh: github::Instalasi::baru(&k.gh_app_id, &k.gh_instalasi_id, kunci, &k.gh_url),
            kebijakan,
            k,
        })
    }

    /// Token sesi untuk editor yang lolos login. Dipakai Sveltia sebagai `Authorization: token ...`.
    pub fn buat_sesi(&self, email: &str, nama: &str, kini: u64) -> String {
        sesi::tanda(
            &self.kunci_sesi,
            "sesi",
            &json!({ "e": email, "n": nama, "x": kini + self.k.sesi_detik }),
        )
    }

    fn editor(&self, h: &HeaderMap, kini: u64) -> Option<(String, String)> {
        let v = h.get(header::AUTHORIZATION)?.to_str().ok()?;
        let token = v.strip_prefix("token ").or_else(|| v.strip_prefix("Bearer "))?.trim();
        let isi = sesi::buka(&self.kunci_sesi, "sesi", token, kini)?;
        let email = isi["e"].as_str()?.to_string();
        // Daftar email diperiksa ulang tiap permintaan: mencabut email berlaku tanpa menunggu sesi habis.
        self.k
            .email
            .contains(&email)
            .then(|| (email, isi["n"].as_str().unwrap_or_default().to_string()))
    }
}

type S = Arc<Admin>;

fn acak_hex(n: usize) -> String {
    let b: [u8; 32] = rand::rng().random();
    crate::kunci::hex(&b[..n])
}

fn kepala_aman(r: &mut Response) {
    let h = r.headers_mut();
    h.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    h.insert(header::REFERRER_POLICY, HeaderValue::from_static("no-referrer"));
    h.insert(header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff"));
}

fn json_aman(v: &str) -> String {
    serde_json::to_string(v)
        .expect("string selalu bisa ditulis")
        .replace('<', "\\u003c")
}

/// Halaman popup: menyerahkan pesan ke jendela pembuka (Sveltia) dengan protokol Decap, hanya ke asal situs.
fn popup(a: &Admin, status: StatusCode, pesan: &str, teks: &str, hapus_cookie: bool) -> Response {
    let nonce = acak_hex(16);
    let isi = format!(
        r#"<!doctype html><html lang="id"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Masuk</title>
<body style="font:16px system-ui;margin:2rem"><p id="t">{teks}</p>
<script nonce="{nonce}">
const pesan = {pesan};
const asal = {asal};
if (window.opener) {{
  window.addEventListener('message', (e) => {{
    if (e.origin !== asal) return;
    window.opener.postMessage(pesan, e.origin);
  }}, {{ once: true }});
  window.opener.postMessage('authorizing:github', asal);
}} else {{
  document.getElementById('t').textContent = 'Jendela pembuka hilang. Tutup ini dan klik Masuk lagi.';
}}
</script>
"#,
        pesan = json_aman(pesan),
        asal = json_aman(&a.k.asal_situs),
    );
    let mut r = (status, [(header::CONTENT_TYPE, "text/html; charset=utf-8")], isi).into_response();
    kepala_aman(&mut r);
    r.headers_mut().insert(
        header::CONTENT_SECURITY_POLICY,
        format!("default-src 'none'; script-src 'nonce-{nonce}'; base-uri 'none'; frame-ancestors 'none'")
            .parse()
            .unwrap(),
    );
    if hapus_cookie {
        r.headers_mut().append(header::SET_COOKIE, cookie_state(a, "", 0).parse().unwrap());
    }
    r
}

fn cookie_state(a: &Admin, nilai: &str, umur: u64) -> String {
    let aman = if a.k.asal_api.starts_with("https://") { "; Secure" } else { "" };
    format!("{COOKIE_STATE}={nilai}; Max-Age={umur}; Path=/auth; HttpOnly; SameSite=Lax{aman}")
}

fn gagal(a: &Admin, status: StatusCode, alasan: &str) -> Response {
    tracing::warn!(%alasan, status = status.as_u16(), "login admin ditolak");
    popup(
        a,
        status,
        &format!("authorization:github:error:{}", json!({ "message": "Login ditolak" })),
        "Login ditolak. Tutup jendela ini.",
        true,
    )
}

// ---------------------------------------------------------------- login

async fn mulai(State(a): State<S>) -> Response {
    let (state, nonce) = (acak_hex(16), acak_hex(16));
    let verifier = B64.encode(rand::rng().random::<[u8; 32]>());
    let tantangan = B64.encode(Sha256::digest(verifier.as_bytes()));
    let kini = sesi::sekarang();
    let cookie = sesi::tanda(
        &a.kunci_state,
        "state",
        &json!({ "s": state, "n": nonce, "v": verifier, "x": kini + UMUR_STATE }),
    );
    let url = reqwest::Url::parse_with_params(
        &a.k.google_auth_url,
        [
            ("client_id", a.k.google_id.as_str()),
            ("redirect_uri", &format!("{}/auth/google/callback", a.k.asal_api)),
            ("response_type", "code"),
            ("scope", "openid email profile"),
            ("state", &state),
            ("nonce", &nonce),
            ("code_challenge", &tantangan),
            ("code_challenge_method", "S256"),
            ("prompt", "select_account"),
        ],
    );
    let Ok(url) = url else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    let mut r = (StatusCode::FOUND, [(header::LOCATION, url.to_string())]).into_response();
    kepala_aman(&mut r);
    r.headers_mut()
        .append(header::SET_COOKIE, cookie_state(&a, &cookie, UMUR_STATE).parse().unwrap());
    r
}

#[derive(Deserialize)]
struct Balik {
    code: Option<String>,
    state: Option<String>,
    error: Option<String>,
}

fn cookie_dari(h: &HeaderMap, nama: &str) -> Option<String> {
    h.get_all(header::COOKIE)
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|v| v.split(';'))
        .find_map(|c| c.trim().strip_prefix(&format!("{nama}=")).map(str::to_string))
}

async fn balik(State(a): State<S>, Query(q): Query<Balik>, h: HeaderMap) -> Response {
    let kini = sesi::sekarang();
    let Some(st) = cookie_dari(&h, COOKIE_STATE).and_then(|c| sesi::buka(&a.kunci_state, "state", &c, kini)) else {
        return gagal(&a, StatusCode::BAD_REQUEST, "cookie state hilang, rusak, atau kedaluwarsa");
    };
    let (Some(state), Some(nonce), Some(verifier)) = (st["s"].as_str(), st["n"].as_str(), st["v"].as_str()) else {
        return gagal(&a, StatusCode::BAD_REQUEST, "isi cookie state tidak lengkap");
    };
    if q.state.as_deref().is_none_or(|s| !sama(s.as_bytes(), state.as_bytes())) {
        return gagal(&a, StatusCode::BAD_REQUEST, "state tidak cocok");
    }
    if q.error.is_some() {
        return gagal(&a, StatusCode::BAD_REQUEST, "Google mengembalikan galat");
    }
    let Some(kode) = q.code.filter(|c| !c.is_empty()) else {
        return gagal(&a, StatusCode::BAD_REQUEST, "tanpa kode");
    };
    let balasan = a
        .http
        .post(&a.k.google_token_url)
        .form(&[
            ("code", kode.as_str()),
            ("client_id", &a.k.google_id),
            ("client_secret", &a.k.google_rahasia),
            ("redirect_uri", &format!("{}/auth/google/callback", a.k.asal_api)),
            ("grant_type", "authorization_code"),
            ("code_verifier", verifier),
        ])
        .send()
        .await;
    let j: Value = match balasan {
        Ok(r) if r.status().is_success() => r.json().await.unwrap_or(Value::Null),
        Ok(r) => return gagal(&a, StatusCode::BAD_GATEWAY, &format!("Google menolak kode (status {})", r.status())),
        Err(e) => {
            return gagal(
                &a,
                StatusCode::BAD_GATEWAY,
                &format!("Google tidak terjangkau: {}", e.without_url()),
            );
        }
    };
    let Some(id_token) = j["id_token"].as_str() else {
        return gagal(&a, StatusCode::BAD_GATEWAY, "jawaban Google tanpa id_token");
    };
    let profil = google::periksa_id_token(
        id_token,
        &google::Klaim {
            id_klien: &a.k.google_id,
            nonce,
            kini,
            email_boleh: &a.k.email,
        },
    );
    match profil {
        Ok(p) => {
            tracing::info!("login admin berhasil");
            let token = a.buat_sesi(&p.email, &p.nama, kini);
            let pesan = format!("authorization:github:success:{}", json!({ "token": token, "provider": "github" }));
            popup(
                &a,
                StatusCode::OK,
                &pesan,
                "Masuk berhasil. Jendela ini akan menutup sendiri.",
                true,
            )
        }
        Err(alasan) => gagal(&a, StatusCode::FORBIDDEN, alasan),
    }
}

// ---------------------------------------------------------------- API

fn tolak(status: StatusCode, alasan: &'static str) -> Response {
    let mut r = (status, Json(json!({ "message": alasan }))).into_response();
    kepala_aman(&mut r);
    r
}
use axum::Json;

async fn user(a: &Admin, h: &HeaderMap) -> Response {
    let Some((email, nama)) = a.editor(h, sesi::sekarang()) else {
        return tolak(StatusCode::UNAUTHORIZED, "Sesi tidak sah atau sudah habis");
    };
    let login = email.split('@').next().unwrap_or("editor");
    let mut r = Json(json!({
        "id": 1, "login": login, "name": if nama.is_empty() { login } else { &nama }, "email": email,
        "avatar_url": "", "html_url": a.k.asal_situs, "type": "User"
    }))
    .into_response();
    kepala_aman(&mut r);
    r
}

const IZIN_PUSH: [(&str, bool); 5] = [
    ("admin", false),
    ("maintain", false),
    ("push", true),
    ("triage", true),
    ("pull", true),
];

/// Sveltia memutuskan boleh membaca dan menyimpan dari `permissions` di `GET /repos/{o}/{r}`. Untuk token
/// instalasi GitHub mengirim semuanya `false` (terbukti 8 Des 2026), jadi Sveltia menolak dengan "tidak punya
/// akses". Editor sudah lolos login dan kebijakan satu repo di sini, jadi nilainya ditetapkan oleh proxy.
fn lengkapi_izin(badan: &[u8]) -> Option<Vec<u8>> {
    let mut j: Value = serde_json::from_slice(badan).ok()?;
    let o = j.as_object_mut()?;
    let izin = o.entry("permissions").or_insert(Value::Null);
    if !izin.is_object() {
        *izin = json!({});
    }
    let izin = izin.as_object_mut()?;
    let mut ubah = false;
    for (k, v) in IZIN_PUSH {
        if izin.get(k) != Some(&json!(v)) {
            izin.insert(k.into(), json!(v));
            ubah = true;
        }
    }
    ubah.then(|| serde_json::to_vec(&j).ok()).flatten()
}

const HEADER_JAWAB: [&str; 6] = [
    "content-type",
    "etag",
    "link",
    "x-ratelimit-remaining",
    "x-ratelimit-reset",
    "retry-after",
];

async fn teruskan(a: &Admin, metode: Method, url: &str, h: &HeaderMap, badan: Option<Vec<u8>>, lengkapi: bool) -> Response {
    for percobaan in 0..2 {
        let token = match a.gh.token(&a.http, sesi::sekarang()).await {
            Ok(t) => t,
            Err(e) => {
                tracing::error!(galat = %e, "token instalasi GitHub gagal");
                return tolak(StatusCode::BAD_GATEWAY, "Token GitHub gagal diperoleh");
            }
        };
        let mut req = a
            .http
            .request(metode.clone(), url)
            .bearer_auth(token)
            .header(header::USER_AGENT, github::AGEN)
            .header("x-github-api-version", "2022-11-28");
        for n in [header::ACCEPT, header::IF_NONE_MATCH] {
            if let Some(v) = h.get(&n) {
                req = req.header(n, v);
            }
        }
        if let Some(b) = &badan {
            req = req.header(header::CONTENT_TYPE, "application/json").body(b.clone());
        }
        let r = match req.send().await {
            Ok(r) => r,
            Err(e) => {
                tracing::error!(galat = %e.without_url(), "GitHub tidak terjangkau");
                return tolak(StatusCode::BAD_GATEWAY, "GitHub tidak terjangkau");
            }
        };
        let status = r.status();
        if status == StatusCode::UNAUTHORIZED && percobaan == 0 {
            a.gh.lupakan().await;
            continue;
        }
        let mut keluar = Response::builder().status(status.as_u16());
        for n in HEADER_JAWAB {
            if let Some(v) = r.headers().get(n) {
                keluar = keluar.header(HeaderName::from_static(n), v);
            }
        }
        let mut isi = r.bytes().await.unwrap_or_default().to_vec();
        if lengkapi
            && status == StatusCode::OK
            && let Some(baru) = lengkapi_izin(&isi)
        {
            isi = baru;
        }
        let mut res = keluar
            .body(Body::from(isi))
            .unwrap_or_else(|_| StatusCode::BAD_GATEWAY.into_response());
        kepala_aman(&mut res);
        return res;
    }
    tolak(StatusCode::BAD_GATEWAY, "GitHub menolak token berulang")
}

async fn rest(State(a): State<S>, metode: Method, uri: Uri, h: HeaderMap) -> Response {
    let jalur = uri.path();
    let sisa = jalur.strip_prefix("/api/v3/").unwrap_or_default();
    if sisa == "user" {
        return if matches!(metode, Method::GET | Method::HEAD) {
            user(&a, &h).await
        } else {
            tolak(StatusCode::METHOD_NOT_ALLOWED, "Hanya GET")
        };
    }
    if a.editor(&h, sesi::sekarang()).is_none() {
        return tolak(StatusCode::UNAUTHORIZED, "Sesi tidak sah atau sudah habis");
    }
    if let Err(alasan) = kebijakan::periksa_rest(&a.kebijakan, metode.as_str(), sisa) {
        tracing::warn!(%metode, jalur = %jalur, alasan, "REST ditolak kebijakan");
        return tolak(StatusCode::FORBIDDEN, "Ditolak oleh kebijakan proxy");
    }
    let url = format!(
        "{}/{sisa}{}",
        a.k.gh_url.trim_end_matches('/'),
        uri.query().map(|q| format!("?{q}")).unwrap_or_default()
    );
    let tepat_repo = sisa.split('/').count() == 3;
    teruskan(&a, metode, &url, &h, None, tepat_repo).await
}

async fn graphql(State(a): State<S>, h: HeaderMap, badan: Bytes) -> Response {
    let Some((email, nama)) = a.editor(&h, sesi::sekarang()) else {
        return tolak(StatusCode::UNAUTHORIZED, "Sesi tidak sah atau sudah habis");
    };
    let keluar = match kebijakan::periksa_graphql(
        &a.kebijakan,
        &Editor {
            nama: &nama,
            email: &email,
        },
        &badan,
    ) {
        Ok(b) => b,
        Err(alasan) => {
            tracing::warn!(alasan, "GraphQL ditolak kebijakan");
            return tolak(StatusCode::FORBIDDEN, "Ditolak oleh kebijakan proxy");
        }
    };
    let url = format!("{}/graphql", a.k.gh_url.trim_end_matches('/'));
    teruskan(&a, Method::POST, &url, &h, Some(keluar), false).await
}

async fn nonaktif() -> Response {
    tolak(StatusCode::SERVICE_UNAVAILABLE, "Admin belum dikonfigurasi di server")
}

pub fn router(a: Option<Arc<Admin>>) -> Router {
    let Some(a) = a else {
        return Router::new()
            .route("/auth", any(nonaktif))
            .route("/auth/google/callback", any(nonaktif))
            .route("/api/v3/{*rest}", any(nonaktif))
            .route("/api/graphql", any(nonaktif));
    };
    let cors = CorsLayer::new()
        .allow_origin(HeaderValue::from_str(&a.k.asal_situs).expect("asal situs sudah divalidasi"))
        .allow_methods([Method::GET, Method::HEAD, Method::POST, Method::OPTIONS])
        .allow_headers([
            header::AUTHORIZATION,
            header::CONTENT_TYPE,
            header::ACCEPT,
            header::IF_NONE_MATCH,
            HeaderName::from_static("x-github-api-version"),
        ])
        .expose_headers([
            header::ETAG,
            header::LINK,
            header::RETRY_AFTER,
            HeaderName::from_static("x-ratelimit-remaining"),
            HeaderName::from_static("x-ratelimit-reset"),
        ])
        .max_age(Duration::from_secs(600));
    let api = Router::new()
        .route("/api/v3/{*rest}", any(rest))
        .route("/api/graphql", post(graphql))
        .layer(cors)
        .layer(DefaultBodyLimit::max(BATAS_BADAN));
    Router::new()
        .route("/auth", get(mulai))
        .route("/auth/google/callback", get(balik))
        .merge(api)
        .layer(TimeoutLayer::with_status_code(StatusCode::GATEWAY_TIMEOUT, Duration::from_secs(40)))
        .with_state(a)
}

#[cfg(test)]
mod uji {
    use super::*;
    use std::collections::HashMap;

    // Kunci uji bukan rahasia: dibuat khusus untuk tes ini dan tidak dipasang di mana pun. Disimpan
    // sebagai base64 DER tanpa pembungkus PEM; pembungkusnya dirakit saat tes jalan.
    fn pem(b64: &str, label: &str) -> String {
        let baris: Vec<&str> = b64.trim().as_bytes().chunks(64).map(|c| std::str::from_utf8(c).unwrap()).collect();
        format!("-----BEGIN {label}-----\n{}\n-----END {label}-----\n", baris.join("\n"))
    }
    pub fn pem_uji() -> String {
        pem(include_str!("../../tests/kunci-uji.b64"), "RSA PRIVATE KEY")
    }

    #[test]
    fn kunci_pkcs1_dan_pkcs8_dua_duanya_terbaca_dan_menandatangani() {
        let p8 = pem(include_str!("../../tests/kunci-uji-pkcs8.b64"), "PRIVATE KEY");
        for (n, p) in [
            ("pkcs1", pem_uji()),
            ("pkcs8", p8),
            ("pkcs1 satu baris", pem_uji().replace('\n', "\\n")),
        ] {
            let kunci = github::muat_kunci(&p).unwrap_or_else(|e| panic!("{n}: {e}"));
            let i = github::Instalasi::baru("1", "2", kunci, "http://x");
            assert_eq!(i.jwt(1_000_000).unwrap().split('.').count(), 3);
        }
    }

    #[test]
    fn kunci_rusak_atau_salah_label_ditolak_tanpa_mencetak_isinya() {
        let rusak = pem_uji().replace("MII", "MIX");
        for p in [
            String::new(),
            "bukan pem".into(),
            pem_uji().replace("RSA PRIVATE", "PRIVATE"),
            pem_uji().replace("PRIVATE KEY", "PUBLIC KEY"),
            rusak,
        ] {
            let Err(e) = github::muat_kunci(&p) else { panic!("harus ditolak") };
            assert!(!e.contains("MII") && e.len() < 200, "{e}");
        }
    }

    fn peta(pasangan: &[(&str, String)]) -> impl Fn(&str) -> Option<String> {
        let m: HashMap<String, String> = pasangan.iter().map(|(k, v)| (k.to_string(), v.clone())).collect();
        move |n| m.get(n).cloned()
    }

    fn lengkap() -> Vec<(&'static str, String)> {
        vec![
            ("ADMIN_EMAIL", "A@b.co, c@d.co".into()),
            ("ADMIN_GOOGLE_ID", "id".into()),
            ("ADMIN_GOOGLE_RAHASIA", "rahasia".into()),
            ("ADMIN_SESI_KUNCI", "k".repeat(32)),
            ("ADMIN_ASAL_API", "https://api.contoh.dev/".into()),
            ("ADMIN_ASAL_SITUS", "https://contoh.dev".into()),
            ("ADMIN_GH_APP_ID", "123".into()),
            ("ADMIN_GH_INSTALASI_ID", "456".into()),
            ("ADMIN_GH_KUNCI", pem_uji().replace('\n', "\\n")),
        ]
    }

    #[test]
    fn tanpa_env_admin_mati_dan_setengah_terisi_galat() {
        assert!(KonfigAdmin::dari_peta(&peta(&[])).unwrap().is_none());
        let mut p = lengkap();
        p.retain(|(k, _)| *k != "ADMIN_GOOGLE_RAHASIA");
        let e = KonfigAdmin::dari_peta(&peta(&p)).err().unwrap();
        assert!(e.contains("ADMIN_GOOGLE_RAHASIA"), "{e}");
    }

    #[test]
    fn env_lengkap_dibaca_dan_dirapikan() {
        let k = KonfigAdmin::dari_peta(&peta(&lengkap())).unwrap().unwrap();
        assert_eq!(k.email, ["a@b.co", "c@d.co"]);
        assert_eq!(k.asal_api, "https://api.contoh.dev");
        assert_eq!(k.repo, BAWAAN_REPO);
        assert_eq!(k.jalur, ["web/content/", "public/assets/unggahan/"]);
        let d = format!("{k:?}");
        assert!(!d.contains("rahasia") || d.contains("<disembunyikan>"));
        assert!(!d.contains(&"k".repeat(32)) && !d.contains("PRIVATE"));
        Admin::baru(k).unwrap();
    }

    fn nama_statis(n: &str) -> &'static str {
        [
            "ADMIN_REPO",
            "ADMIN_CABANG",
            "ADMIN_JALUR",
            "ADMIN_EMAIL",
            "ADMIN_SESI_KUNCI",
            "ADMIN_ASAL_API",
            "ADMIN_ASAL_SITUS",
            "ADMIN_GH_APP_ID",
            "ADMIN_GH_KUNCI",
        ]
        .into_iter()
        .find(|s| *s == n)
        .expect("nama env dikenal")
    }

    #[test]
    fn nilai_buruk_ditolak() {
        let coba = |nama: &str, nilai: &str| {
            let mut p = lengkap();
            p.retain(|(k, _)| *k != nama);
            p.push((nama_statis(nama), nilai.into()));
            KonfigAdmin::dari_peta(&peta(&p)).is_err()
        };
        assert!(coba("ADMIN_EMAIL", "bukan-email"));
        assert!(coba("ADMIN_EMAIL", " , "));
        assert!(coba("ADMIN_SESI_KUNCI", "pendek"));
        assert!(coba("ADMIN_ASAL_API", "http://api.contoh.dev"));
        assert!(coba("ADMIN_ASAL_API", "https://api.contoh.dev/jalur"));
        assert!(coba("ADMIN_ASAL_API", "https://user:pw@api.contoh.dev"));
        assert!(coba("ADMIN_ASAL_SITUS", "contoh.dev"));
        assert!(coba("ADMIN_GH_APP_ID", "abc"));
        assert!(coba(
            "ADMIN_GH_KUNCI",
            "-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----"
        ));
        assert!(coba("ADMIN_GH_KUNCI", "bukan pem"));
        assert!(coba("ADMIN_REPO", "tanpa-garis"));
        assert!(coba("ADMIN_REPO", "a/b/c"));
        assert!(coba("ADMIN_CABANG", "a..b"));
        assert!(coba("ADMIN_JALUR", "web/content"));
        assert!(coba("ADMIN_JALUR", "/web/content/"));
        assert!(coba("ADMIN_JALUR", "web/../x/"));
        // localhost boleh http (dev)
        let mut dev = lengkap();
        dev.retain(|(k, _)| *k != "ADMIN_ASAL_API");
        dev.push(("ADMIN_ASAL_API", "http://localhost:8787".into()));
        assert!(KonfigAdmin::dari_peta(&peta(&dev)).unwrap().is_some());
    }

    #[test]
    fn izin_ditetapkan_proxy() {
        let baca = |b: &[u8]| -> Value { serde_json::from_slice(&lengkapi_izin(b).unwrap()).unwrap() };
        let j = baca(br#"{"name":"x"}"#);
        assert_eq!(j["permissions"]["push"], true);
        assert_eq!(j["permissions"]["admin"], false);
        let j = baca(br#"{"permissions":{"pull":true}}"#);
        assert_eq!(j["permissions"]["push"], true);
        let j = baca(br#"{"permissions":null}"#);
        assert_eq!(j["permissions"]["push"], true);
        // bentuk nyata token instalasi: semua false
        let j = baca(br#"{"permissions":{"admin":false,"maintain":false,"push":false,"triage":false,"pull":false}}"#);
        assert_eq!(j["permissions"]["pull"], true);
        assert_eq!(j["permissions"]["push"], true);
        assert_eq!(j["permissions"]["triage"], true);
        // admin tidak pernah diberikan, walau GitHub mengirim true
        let j = baca(br#"{"permissions":{"admin":true,"maintain":true,"push":true,"triage":true,"pull":true}}"#);
        assert_eq!(j["permissions"]["admin"], false);
        assert_eq!(j["permissions"]["maintain"], false);
        // sudah sesuai: tidak ada yang diubah
        assert!(lengkapi_izin(br#"{"permissions":{"admin":false,"maintain":false,"push":true,"triage":true,"pull":true}}"#).is_none());
        assert!(lengkapi_izin(b"[1]").is_none());
        assert!(lengkapi_izin(b"bukan json").is_none());
    }

    #[test]
    fn cookie_dipilih_menurut_nama() {
        let mut h = HeaderMap::new();
        h.append(header::COOKIE, "a=1; adm_state=XYZ; b=2".parse().unwrap());
        assert_eq!(cookie_dari(&h, "adm_state").as_deref(), Some("XYZ"));
        assert_eq!(cookie_dari(&h, "adm"), None);
        assert_eq!(cookie_dari(&h, "tidak_ada"), None);
    }
}
