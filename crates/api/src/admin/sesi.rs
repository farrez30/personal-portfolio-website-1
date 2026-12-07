//! Token bertanda tangan tanpa penyimpanan: `label.isi.tanda`. Dipakai untuk sesi editor dan untuk
//! cookie state login. Label masuk ke bahan HMAC, jadi token satu jenis tidak bisa dipakai sebagai jenis lain.

use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD as B64;
use serde_json::Value;

use crate::kunci::{hmac, sama};

pub fn sekarang() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

pub fn tanda(kunci: &[u8], label: &str, isi: &Value) -> String {
    let bagian = format!("{label}.{}", B64.encode(serde_json::to_vec(isi).expect("JSON selalu bisa ditulis")));
    format!("{bagian}.{}", B64.encode(hmac(kunci, bagian.as_bytes())))
}

/// Isi token bila tanda tangannya cocok, labelnya sama, dan kolom `x` (detik UNIX) belum lewat.
pub fn buka(kunci: &[u8], label: &str, token: &str, kini: u64) -> Option<Value> {
    let (bagian, tanda_b64) = token.rsplit_once('.')?;
    let (l, isi_b64) = bagian.split_once('.')?;
    if l != label {
        return None;
    }
    let tanda = B64.decode(tanda_b64).ok()?;
    if !sama(&tanda, &hmac(kunci, bagian.as_bytes())) {
        return None;
    }
    let isi: Value = serde_json::from_slice(&B64.decode(isi_b64).ok()?).ok()?;
    (isi.get("x")?.as_u64()? > kini).then_some(isi)
}

#[cfg(test)]
mod uji {
    use super::*;
    use serde_json::json;

    const K: &[u8] = b"kunci-uji-sesi-yang-cukup-panjang!!";

    #[test]
    fn bolak_balik_dan_kedaluwarsa() {
        let t = tanda(K, "sesi", &json!({"e": "a@b.c", "x": 100}));
        assert_eq!(buka(K, "sesi", &t, 99).unwrap()["e"], "a@b.c");
        assert!(buka(K, "sesi", &t, 100).is_none(), "tepat di batas dianggap lewat");
        assert!(buka(K, "sesi", &t, 5000).is_none());
    }

    #[test]
    fn label_kunci_dan_isi_yang_diubah_ditolak() {
        let t = tanda(K, "sesi", &json!({"e": "a@b.c", "x": 100}));
        assert!(buka(K, "state", &t, 1).is_none(), "label lain");
        assert!(buka(b"kunci-lain-yang-juga-panjang-sekali!", "sesi", &t, 1).is_none(), "kunci lain");
        let (kepala, _) = t.rsplit_once('.').unwrap();
        let palsu = tanda(K, "sesi", &json!({"e": "x@y.z", "x": 100}));
        let isi_palsu = palsu.split('.').nth(1).unwrap();
        let rakitan = format!("sesi.{isi_palsu}.{}", t.rsplit('.').next().unwrap());
        assert!(buka(K, "sesi", &rakitan, 1).is_none(), "isi diganti, tanda lama");
        for buruk in ["", ".", "sesi", "sesi.x", "sesi..", &format!("{kepala}."), "a.b.c"] {
            assert!(buka(K, "sesi", buruk, 1).is_none(), "{buruk:?}");
        }
    }

    #[test]
    fn tanpa_kolom_x_ditolak() {
        let t = tanda(K, "sesi", &json!({"e": "a@b.c"}));
        assert!(buka(K, "sesi", &t, 1).is_none());
    }
}
