//! Konfigurasi dari env. Debug tidak pernah mencetak rahasia atau URL database.

use std::net::SocketAddr;
use std::time::Duration;

use base64::Engine;

use crate::admin::KonfigAdmin;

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
    pub izubot: KonfigIzubot,
    /// Proxy admin Sveltia (ADR 0051). `None` bila env ADMIN_* kosong.
    pub admin: Option<KonfigAdmin>,
}

/// Obrolan Izubot. Semua opsional, supaya deploy bank yang sudah jalan tetap naik tanpa env baru.
pub struct KonfigIzubot {
    pub turnstile_rahasia: Option<String>,
    /// Hanya untuk dev dan uji: sesi dibuat tanpa Turnstile.
    pub tanpa_turnstile: bool,
    pub turnstile_url: String,
    pub turnstile_waktu: Duration,
    pub llm_url: String,
    pub llm_kunci: Option<String>,
    pub model_murah: String,
    pub model_kuat: String,
    pub max_token: u32,
    pub llm_waktu: Duration,
    pub knn_ambang: f64,
    pub plafon_harian_mikro: i64,
    pub anggaran_bulan_usd: f64,
    /// (model, USD per juta token masuk, USD per juta token keluar)
    pub harga: Vec<(String, f64, f64)>,
    pub serentak: usize,
    pub host_tambahan: Vec<String>,
    pub pemakaian_kunci: Option<Vec<u8>>,
    pub detak: Duration,
}

impl Default for KonfigIzubot {
    fn default() -> Self {
        Self {
            turnstile_rahasia: None,
            tanpa_turnstile: false,
            turnstile_url: "https://challenges.cloudflare.com".into(),
            turnstile_waktu: Duration::from_secs(5),
            llm_url: "http://127.0.0.1:4000".into(),
            llm_kunci: None,
            model_murah: "cepat".into(),
            model_kuat: "gemini".into(),
            max_token: 400,
            llm_waktu: Duration::from_secs(25),
            knn_ambang: 0.62,
            plafon_harian_mikro: 160_000,
            anggaran_bulan_usd: 5.0,
            harga: baca_harga(HARGA_BAWAAN).expect("harga bawaan sah"),
            serentak: 4,
            host_tambahan: Vec::new(),
            pemakaian_kunci: None,
            detak: Duration::from_secs(20),
        }
    }
}

const HARGA_BAWAAN: &str = "cepat=0.15:0.60,gemini=0.50:3.00";

/// `model=masuk:keluar,...`, USD per juta token.
pub fn baca_harga(s: &str) -> Result<Vec<(String, f64, f64)>, String> {
    let mut v = Vec::new();
    for bagian in s.split(',').map(str::trim).filter(|b| !b.is_empty()) {
        let salah = || format!("IZUBOT_HARGA tidak sah di {bagian:?} (contoh: cepat=0.15:0.60)");
        let (model, angka) = bagian.split_once('=').ok_or_else(salah)?;
        let (masuk, keluar) = angka.split_once(':').ok_or_else(salah)?;
        let masuk: f64 = masuk.trim().parse().map_err(|_| salah())?;
        let keluar: f64 = keluar.trim().parse().map_err(|_| salah())?;
        if model.trim().is_empty() || !(masuk >= 0.0 && keluar >= 0.0 && masuk.is_finite() && keluar.is_finite()) {
            return Err(salah());
        }
        v.push((model.trim().to_string(), masuk, keluar));
    }
    if v.is_empty() {
        return Err("IZUBOT_HARGA kosong".into());
    }
    Ok(v)
}

fn opsional(nama: &str) -> Option<String> {
    std::env::var(nama).ok().map(|v| v.trim().to_string()).filter(|v| !v.is_empty())
}

fn usd_ke_mikro(nama: &str, bawaan: f64) -> Result<i64, String> {
    let usd: f64 = angka(nama, bawaan)?;
    if !(usd.is_finite() && usd >= 0.0) {
        return Err(format!("{nama} harus angka tidak negatif"));
    }
    Ok((usd * 1_000_000.0).round() as i64)
}

impl KonfigIzubot {
    pub fn dari_env() -> Result<Self, String> {
        let b = Self::default();
        let pemakaian_kunci = match opsional("PEMAKAIAN_KUNCI") {
            Some(v) if v.len() < 32 => return Err("PEMAKAIAN_KUNCI minimal 32 karakter".into()),
            v => v.map(String::into_bytes),
        };
        let knn_ambang: f64 = angka("IZUBOT_KNN_AMBANG", b.knn_ambang)?;
        if !(0.0..=1.0).contains(&knn_ambang) {
            return Err("IZUBOT_KNN_AMBANG harus 0 sampai 1".into());
        }
        let serentak: usize = angka("IZUBOT_SERENTAK", b.serentak)?;
        if serentak == 0 {
            return Err("IZUBOT_SERENTAK minimal 1".into());
        }
        Ok(Self {
            turnstile_rahasia: opsional("TURNSTILE_RAHASIA"),
            tanpa_turnstile: opsional("IZUBOT_TANPA_TURNSTILE").as_deref() == Some("1"),
            turnstile_url: opsional("TURNSTILE_URL")
                .unwrap_or(b.turnstile_url)
                .trim_end_matches('/')
                .to_string(),
            llm_url: opsional("IZUBOT_LLM_URL").unwrap_or(b.llm_url).trim_end_matches('/').to_string(),
            llm_kunci: opsional("IZUBOT_LLM_KUNCI"),
            model_murah: opsional("IZUBOT_MODEL_MURAH").unwrap_or(b.model_murah),
            model_kuat: opsional("IZUBOT_MODEL_KUAT").unwrap_or(b.model_kuat),
            max_token: angka("IZUBOT_MAX_TOKEN", b.max_token)?,
            knn_ambang,
            plafon_harian_mikro: usd_ke_mikro("IZUBOT_PLAFON_HARIAN_USD", 0.16)?,
            anggaran_bulan_usd: angka("IZUBOT_ANGGARAN_BULAN_USD", b.anggaran_bulan_usd)?,
            harga: match opsional("IZUBOT_HARGA") {
                Some(h) => baca_harga(&h)?,
                None => b.harga,
            },
            serentak,
            host_tambahan: opsional("IZUBOT_HOST_TAMBAHAN")
                .unwrap_or_default()
                .split(',')
                .map(|h| h.trim().to_ascii_lowercase())
                .filter(|h| !h.is_empty())
                .collect(),
            pemakaian_kunci,
            ..b
        })
    }
}

impl std::fmt::Debug for KonfigIzubot {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        let rahasia = |v: bool| if v { "<disembunyikan>" } else { "<kosong>" };
        f.debug_struct("KonfigIzubot")
            .field("turnstile_rahasia", &rahasia(self.turnstile_rahasia.is_some()))
            .field("tanpa_turnstile", &self.tanpa_turnstile)
            .field("turnstile_url", &self.turnstile_url)
            .field("llm_url", &self.llm_url)
            .field("llm_kunci", &rahasia(self.llm_kunci.is_some()))
            .field("model_murah", &self.model_murah)
            .field("model_kuat", &self.model_kuat)
            .field("max_token", &self.max_token)
            .field("knn_ambang", &self.knn_ambang)
            .field("plafon_harian_mikro", &self.plafon_harian_mikro)
            .field("anggaran_bulan_usd", &self.anggaran_bulan_usd)
            .field("harga", &self.harga)
            .field("serentak", &self.serentak)
            .field("host_tambahan", &self.host_tambahan)
            .field("pemakaian_kunci", &rahasia(self.pemakaian_kunci.is_some()))
            .finish()
    }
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
            izubot: KonfigIzubot::dari_env()?,
            admin: KonfigAdmin::dari_peta(&|n| std::env::var(n).ok())?,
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
            .field("izubot", &self.izubot)
            .field("admin", &self.admin)
            .finish()
    }
}

#[cfg(test)]
mod uji {
    use super::*;

    #[test]
    fn harga_dibaca_dan_yang_rusak_ditolak() {
        let h = baca_harga(" cepat=0.15:0.60 , gemini=0.5:3").unwrap();
        assert_eq!(h, vec![("cepat".into(), 0.15, 0.60), ("gemini".into(), 0.5, 3.0)]);
        for buruk in ["", "cepat", "cepat=0.1", "=0.1:0.2", "a=x:1", "a=-1:1", "a=1:NaN"] {
            assert!(baca_harga(buruk).is_err(), "{buruk:?}");
        }
    }

    #[test]
    fn debug_izubot_tidak_mencetak_rahasia() {
        let k = KonfigIzubot {
            turnstile_rahasia: Some("rahasia-turnstile".into()),
            llm_kunci: Some("sk-rahasia-llm".into()),
            pemakaian_kunci: Some(b"rahasia-pemakaian-panjang-sekali-32".to_vec()),
            ..Default::default()
        };
        let d = format!("{k:?}");
        for r in ["rahasia-turnstile", "sk-rahasia-llm", "rahasia-pemakaian"] {
            assert!(!d.contains(r), "{d}");
        }
        assert!(d.contains("<disembunyikan>"));
    }
}
