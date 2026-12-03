//! Konfigurasi dari env. Debug tidak pernah mencetak rahasia atau URL database.

use std::net::SocketAddr;
use std::time::Duration;

use base64::Engine;

pub struct Config {
    pub database_url: String,
    pub bank_kunci: Vec<u8>,
    /// Rahasia bersama dengan server situs yang meneruskan permintaan (Next sekarang, SvelteKit
    /// nanti). Hanya permintaan yang membawanya boleh menyebut IP pengunjung lewat x-klien-ip.
    pub proxy_kunci: Option<Vec<u8>>,
    pub asal_diizinkan: Vec<String>,
    pub alamat_dengar: SocketAddr,
    pub cookie_aman: bool,
    pub bank_batas_gagal: i32,
    pub bank_jendela: Duration,
    pub db_maks_koneksi: u32,
}

fn wajib(nama: &str) -> Result<String, String> {
    std::env::var(nama)
        .ok()
        .filter(|v| !v.trim().is_empty())
        .ok_or_else(|| format!("{nama} belum diisi"))
}

fn angka<T: std::str::FromStr>(nama: &str, bawaan: T) -> Result<T, String> {
    match std::env::var(nama) {
        Ok(v) if !v.trim().is_empty() => v.trim().parse().map_err(|_| format!("{nama} bukan angka")),
        _ => Ok(bawaan),
    }
}

impl Config {
    pub fn dari_env() -> Result<Self, String> {
        let bank_kunci = base64::engine::general_purpose::STANDARD
            .decode(wajib("BANK_KUNCI")?.trim())
            .map_err(|_| "BANK_KUNCI harus base64".to_string())?;
        if bank_kunci.len() < 32 {
            return Err("BANK_KUNCI minimal 32 byte (openssl rand -base64 32)".into());
        }
        let proxy_kunci = match std::env::var("PROXY_KUNCI") {
            Ok(v) if !v.trim().is_empty() => {
                if v.trim().len() < 32 {
                    return Err("PROXY_KUNCI minimal 32 karakter".into());
                }
                Some(v.trim().as_bytes().to_vec())
            }
            _ => None,
        };
        let asal_diizinkan = std::env::var("ASAL_DIIZINKAN")
            .unwrap_or_default()
            .split(',')
            .map(|s| s.trim().trim_end_matches('/').to_string())
            .filter(|s| !s.is_empty())
            .collect();
        Ok(Self {
            database_url: wajib("DATABASE_URL")?,
            bank_kunci,
            proxy_kunci,
            asal_diizinkan,
            alamat_dengar: std::env::var("ALAMAT_DENGAR")
                .unwrap_or_else(|_| "127.0.0.1:8787".into())
                .parse()
                .map_err(|_| "ALAMAT_DENGAR bukan alamat:port".to_string())?,
            cookie_aman: std::env::var("COOKIE_AMAN").map(|v| v != "false").unwrap_or(true),
            bank_batas_gagal: angka("BANK_BATAS_GAGAL", 10)?,
            bank_jendela: Duration::from_secs(angka("BANK_JENDELA_DETIK", 900)?),
            db_maks_koneksi: angka("DB_MAKS_KONEKSI", 5)?,
        })
    }
}

impl std::fmt::Debug for Config {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Config")
            .field("database_url", &"<disembunyikan>")
            .field("bank_kunci", &"<disembunyikan>")
            .field("proxy_kunci", &self.proxy_kunci.as_ref().map(|_| "<disembunyikan>"))
            .field("asal_diizinkan", &self.asal_diizinkan)
            .field("alamat_dengar", &self.alamat_dengar)
            .field("cookie_aman", &self.cookie_aman)
            .field("bank_batas_gagal", &self.bank_batas_gagal)
            .field("bank_jendela", &self.bank_jendela)
            .field("db_maks_koneksi", &self.db_maks_koneksi)
            .finish()
    }
}
