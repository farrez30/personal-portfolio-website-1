//! Login Google (OIDC, alur kode + PKCE). id_token diterima langsung dari endpoint token Google lewat
//! TLS, sehingga tanda tangannya tidak perlu diperiksa ulang (OpenID Connect Core 3.1.3.7 butir 6);
//! yang diperiksa: penerbit, audiens, kedaluwarsa, nonce, email terverifikasi, dan daftar email.

use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD as B64;
use serde_json::Value;

pub struct Profil {
    pub email: String,
    pub nama: String,
}

pub struct Klaim<'a> {
    pub id_klien: &'a str,
    pub nonce: &'a str,
    pub kini: u64,
    pub email_boleh: &'a [String],
}

/// Alasan penolakan hanya untuk log; halaman untuk editor tidak membedakannya.
pub fn periksa_id_token(id_token: &str, k: &Klaim) -> Result<Profil, &'static str> {
    let isi = id_token.split('.').nth(1).ok_or("id_token tanpa isi")?;
    let j: Value = serde_json::from_slice(&B64.decode(isi.trim_end_matches('=')).map_err(|_| "id_token bukan base64")?)
        .map_err(|_| "id_token bukan JSON")?;
    if !matches!(j["iss"].as_str(), Some("https://accounts.google.com" | "accounts.google.com")) {
        return Err("penerbit salah");
    }
    let aud_cocok = match &j["aud"] {
        Value::String(a) => a == k.id_klien,
        Value::Array(a) => a.iter().any(|a| a.as_str() == Some(k.id_klien)),
        _ => false,
    };
    if !aud_cocok {
        return Err("audiens salah");
    }
    if j["exp"].as_u64().is_none_or(|e| e <= k.kini) {
        return Err("id_token kedaluwarsa");
    }
    if j["nonce"].as_str() != Some(k.nonce) {
        return Err("nonce salah");
    }
    let terverifikasi = j["email_verified"].as_bool() == Some(true) || j["email_verified"].as_str() == Some("true");
    if !terverifikasi {
        return Err("email belum terverifikasi");
    }
    let email = j["email"].as_str().ok_or("tanpa email")?.trim().to_ascii_lowercase();
    if !k.email_boleh.contains(&email) {
        return Err("email di luar daftar");
    }
    let nama = j["name"].as_str().unwrap_or_default().to_string();
    Ok(Profil { email, nama })
}
