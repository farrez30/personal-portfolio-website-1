//! Token instalasi GitHub App. Kunci privat app menandatangani JWT pendek (RS256), JWT ditukar jadi
//! token instalasi, dan token itu disimpan di memori sampai hampir kedaluwarsa. Token tidak pernah
//! keluar dari proses ini: browser editor hanya memegang token sesi buatan proxy.

use base64::Engine;
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD as B64};
use ring::rand::SystemRandom;
use ring::signature::{RSA_PKCS1_SHA256, RsaKeyPair};
use tokio::sync::Mutex;

pub const AGEN: &str = "portofolio-admin-proxy";

/// PEM dari GitHub ("RSA PRIVATE KEY", PKCS#1) atau dari openssl modern ("PRIVATE KEY", PKCS#8).
/// Boleh memuat `\n` harfiah, karena satu baris env tidak bisa berisi baris baru.
pub fn muat_kunci(pem: &str) -> Result<RsaKeyPair, String> {
    let pem = pem.trim().replace("\\n", "\n");
    let salah = || "kunci privat GitHub App tidak terbaca (butuh PEM RSA, PKCS#1 atau PKCS#8)".to_string();
    let mut baris = pem.lines().map(str::trim).filter(|l| !l.is_empty());
    let awal = baris.next().ok_or_else(salah)?;
    let pkcs1 = match awal {
        "-----BEGIN RSA PRIVATE KEY-----" => true,
        "-----BEGIN PRIVATE KEY-----" => false,
        _ => return Err(salah()),
    };
    let isi: String = baris.take_while(|l| !l.starts_with("-----END")).collect();
    let der = STANDARD.decode(isi).map_err(|_| salah())?;
    let k = if pkcs1 {
        RsaKeyPair::from_der(&der)
    } else {
        RsaKeyPair::from_pkcs8(&der)
    };
    k.map_err(|_| salah())
}

pub struct Instalasi {
    app_id: String,
    instalasi_id: String,
    kunci: RsaKeyPair,
    dasar: String,
    cache: Mutex<Option<(String, u64)>>,
}

impl Instalasi {
    pub fn baru(app_id: &str, instalasi_id: &str, kunci: RsaKeyPair, dasar: &str) -> Self {
        Self {
            app_id: app_id.into(),
            instalasi_id: instalasi_id.into(),
            kunci,
            dasar: dasar.trim_end_matches('/').into(),
            cache: Mutex::new(None),
        }
    }

    /// JWT app: berlaku 9 menit (batas GitHub 10), `iat` mundur semenit untuk selisih jam.
    pub fn jwt(&self, kini: u64) -> Result<String, String> {
        let kepala = B64.encode(br#"{"alg":"RS256","typ":"JWT"}"#);
        let isi = B64.encode(serde_json::json!({ "iat": kini.saturating_sub(60), "exp": kini + 540, "iss": self.app_id }).to_string());
        let bahan = format!("{kepala}.{isi}");
        let mut tanda = vec![0u8; self.kunci.public().modulus_len()];
        self.kunci
            .sign(&RSA_PKCS1_SHA256, &SystemRandom::new(), bahan.as_bytes(), &mut tanda)
            .map_err(|_| "gagal menandatangani JWT".to_string())?;
        Ok(format!("{bahan}.{}", B64.encode(tanda)))
    }

    /// Token instalasi yang masih berlaku; menukar yang baru bila cache kosong atau tinggal semenit.
    pub async fn token(&self, http: &reqwest::Client, kini: u64) -> Result<String, String> {
        let mut c = self.cache.lock().await;
        if let Some((t, exp)) = c.as_ref()
            && kini + 60 < *exp
        {
            return Ok(t.clone());
        }
        let r = http
            .post(format!("{}/app/installations/{}/access_tokens", self.dasar, self.instalasi_id))
            .bearer_auth(self.jwt(kini)?)
            .header(reqwest::header::USER_AGENT, AGEN)
            .header(reqwest::header::ACCEPT, "application/vnd.github+json")
            .header("x-github-api-version", "2022-11-28")
            .send()
            .await
            .map_err(|e| format!("GitHub tidak terjangkau: {}", e.without_url()))?;
        let status = r.status();
        let j: serde_json::Value = r.json().await.map_err(|_| format!("jawaban GitHub bukan JSON (status {status})"))?;
        let token = j.get("token").and_then(|t| t.as_str()).filter(|_| status.is_success());
        let Some(token) = token else {
            return Err(format!("GitHub menolak penukaran token (status {status})"));
        };
        let exp = j
            .get("expires_at")
            .and_then(|e| e.as_str())
            .and_then(|e| time::OffsetDateTime::parse(e, &time::format_description::well_known::Rfc3339).ok())
            .map(|d| d.unix_timestamp().max(0) as u64)
            .unwrap_or(kini + 600);
        *c = Some((token.to_string(), exp));
        Ok(token.to_string())
    }

    /// Dipanggil saat GitHub menolak token cache (dicabut atau jam miring), supaya percobaan berikut menukar baru.
    pub async fn lupakan(&self) {
        *self.cache.lock().await = None;
    }
}
