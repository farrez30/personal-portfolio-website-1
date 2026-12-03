//! Spike ADR 0051. Satu proses lokal yang:
//! - menyajikan Sveltia CMS di /admin dengan `api_root` menunjuk ke proxy ini;
//! - menjawab popup login gaya Decap di /auth dengan token sesi buatan sendiri (versi nyata: login
//!   Google dulu, lalu daftar email yang diizinkan);
//! - menjawab GET /api/v3/user dengan profil sintetis;
//! - meneruskan semua panggilan REST dan GraphQL lain ke api.github.com dengan token GitHub yang hanya
//!   ada di server (versi nyata: token instalasi GitHub App).
//!
//! Setiap permintaan dicatat ke stderr (metode, jalur, status) supaya terlihat apa saja yang Sveltia
//! kirim lewat proxy. Token tidak pernah dicetak.
//!
//! Env: GH_TOKEN (token server), SVELTIA_DIST (folder dist paket @sveltia/cms), REPO, BRANCH, PORT.

use std::sync::Arc;

use axum::Router;
use axum::body::{Body, Bytes};
use axum::extract::{Path, State};
use axum::http::{HeaderMap, Method, StatusCode, header};
use axum::response::{Html, IntoResponse, Response};
use axum::routing::{any, get};
use rand::RngExt;

struct Isi {
    gh_token: String,
    sesi: String,
    dist: std::path::PathBuf,
    repo: String,
    branch: String,
    asal: String,
    http: reqwest::Client,
}

type S = Arc<Isi>;

fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

async fn admin(State(s): State<S>) -> Html<String> {
    Html(format!(
        r#"<!doctype html><html><head><meta charset="utf-8"><title>Spike Sveltia</title>
<link href="{asal}/admin/config.yml" type="application/yaml" rel="cms-config-url"></head>
<body><script src="{asal}/sveltia/sveltia-cms.js"></script></body></html>"#,
        asal = s.asal
    ))
}

async fn config(State(s): State<S>) -> impl IntoResponse {
    let yml = format!(
        "backend:\n  name: github\n  repo: {repo}\n  branch: {branch}\n  api_root: {asal}\n  base_url: {asal}\n  auth_endpoint: auth\n\
media_folder: spike-sveltia/media\n\
collections:\n  - name: catatan\n    label: Catatan\n    folder: spike-sveltia\n    create: true\n    fields:\n      - {{ name: title, label: Judul, widget: string }}\n      - {{ name: body, label: Isi, widget: markdown }}\n",
        repo = s.repo,
        branch = s.branch,
        asal = s.asal
    );
    ([(header::CONTENT_TYPE, "application/yaml")], yml)
}

async fn sveltia(State(s): State<S>, Path(berkas): Path<String>) -> Response {
    if berkas.contains("..") || berkas.contains('\\') {
        return StatusCode::NOT_FOUND.into_response();
    }
    match tokio::fs::read(s.dist.join(&berkas)).await {
        Ok(b) => (
            [(
                header::CONTENT_TYPE,
                if berkas.ends_with(".js") {
                    "text/javascript"
                } else {
                    "application/octet-stream"
                },
            )],
            b,
        )
            .into_response(),
        Err(_) => StatusCode::NOT_FOUND.into_response(),
    }
}

/// Popup login. Mengikuti protokol Decap: kirim "authorizing:github", tunggu gema dari jendela
/// pembuka, lalu kirim hasilnya ke asal pembuka saja.
async fn auth(State(s): State<S>) -> Html<String> {
    eprintln!("[auth] popup dibuka, sesi diberikan");
    let hasil = serde_json::json!({ "token": s.sesi, "provider": "github" }).to_string();
    Html(format!(
        r#"<!doctype html><meta charset="utf-8"><script>
const pesan = 'authorization:github:success:' + {hasil};
window.addEventListener('message', (e) => {{
  if (e.origin !== {asal}) return;
  window.opener.postMessage(pesan, e.origin);
}}, {{ once: true }});
window.opener.postMessage('authorizing:github', {asal});
</script>"#,
        hasil = serde_json::to_string(&hasil).unwrap(),
        asal = serde_json::to_string(&s.asal).unwrap()
    ))
}

fn sesi_sah(s: &Isi, h: &HeaderMap) -> bool {
    let Some(v) = h.get(header::AUTHORIZATION).and_then(|v| v.to_str().ok()) else {
        return false;
    };
    let t = v.strip_prefix("token ").or_else(|| v.strip_prefix("Bearer ")).unwrap_or("");
    t == s.sesi
}

async fn user(State(s): State<S>, h: HeaderMap) -> Response {
    let ok = sesi_sah(&s, &h);
    eprintln!("[api] GET /api/v3/user -> {} (sintetis)", if ok { 200 } else { 401 });
    if !ok {
        return StatusCode::UNAUTHORIZED.into_response();
    }
    axum::Json(serde_json::json!({
        "id": 1, "login": "farrez", "name": "Farrez", "email": "farrez@example.invalid",
        "avatar_url": "", "html_url": "https://github.com/farrez30", "type": "User"
    }))
    .into_response()
}

async fn terus(State(s): State<S>, metode: Method, h: HeaderMap, uri: axum::http::Uri, isi: Bytes) -> Response {
    let jalur = uri.path();
    let tujuan = if jalur == "/api/graphql" {
        "https://api.github.com/graphql".to_string()
    } else if let Some(sisa) = jalur.strip_prefix("/api/v3") {
        format!(
            "https://api.github.com{sisa}{}",
            uri.query().map(|q| format!("?{q}")).unwrap_or_default()
        )
    } else {
        eprintln!("[api] {metode} {jalur} -> 404 (jalur tidak dikenal)");
        return StatusCode::NOT_FOUND.into_response();
    };
    if !sesi_sah(&s, &h) {
        eprintln!("[api] {metode} {jalur} -> 401 (tanpa sesi)");
        return StatusCode::UNAUTHORIZED.into_response();
    }
    let mut req = s
        .http
        .request(metode.clone(), &tujuan)
        .header(header::AUTHORIZATION, format!("Bearer {}", s.gh_token))
        .header(header::USER_AGENT, "portofolio-spike-sveltia")
        .header("x-github-api-version", "2022-11-28");
    for n in [header::ACCEPT, header::CONTENT_TYPE, header::IF_NONE_MATCH] {
        if let Some(v) = h.get(&n) {
            req = req.header(n, v);
        }
    }
    let r = match req.body(isi).send().await {
        Ok(r) => r,
        Err(e) => {
            eprintln!("[api] {metode} {jalur} -> 502 ({e})");
            return StatusCode::BAD_GATEWAY.into_response();
        }
    };
    let status = r.status();
    let mut keluar = Response::builder().status(status.as_u16());
    for n in [
        "content-type",
        "etag",
        "link",
        "x-ratelimit-remaining",
        "x-ratelimit-reset",
        "retry-after",
    ] {
        if let Some(v) = r.headers().get(n) {
            keluar = keluar.header(n, v);
        }
    }
    let b = r.bytes().await.unwrap_or_default();
    eprintln!("[api] {metode} {jalur} -> {}", status.as_u16());
    keluar.body(Body::from(b)).unwrap()
}

#[tokio::main]
async fn main() {
    let port: u16 = std::env::var("PORT").ok().and_then(|p| p.parse().ok()).unwrap_or(8790);
    let sesi_acak: [u8; 24] = rand::rng().random();
    let s = Arc::new(Isi {
        gh_token: std::env::var("GH_TOKEN").expect("GH_TOKEN").trim().to_string(),
        sesi: format!("sesi-{}", hex(&sesi_acak)),
        dist: std::env::var("SVELTIA_DIST").expect("SVELTIA_DIST").into(),
        repo: std::env::var("REPO").expect("REPO"),
        branch: std::env::var("BRANCH").expect("BRANCH"),
        asal: format!("http://localhost:{port}"),
        http: reqwest::Client::new(),
    });
    let app = Router::new()
        .route("/admin/", get(admin))
        .route("/admin/config.yml", get(config))
        .route("/sveltia/{*berkas}", get(sveltia))
        .route("/auth", get(auth))
        .route("/api/v3/user", get(user))
        .fallback(any(terus))
        .with_state(s);
    let l = tokio::net::TcpListener::bind(("127.0.0.1", port)).await.unwrap();
    eprintln!("spike di http://localhost:{port}/admin/");
    axum::serve(l, app).await.unwrap();
}
