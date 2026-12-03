//! Kode tamu dan tiket bank-tamu (ADR 0028), dipindah dari lib/bank/akses.js dengan perilaku sama:
//! kode diketik ulang dari WhatsApp tetap cocok, tiket berisi id kode dan batas waktu, bertanda
//! tangan HMAC.

use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD as B64;
use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use unicode_normalization::UnicodeNormalization;

use crate::kunci::{Kunci, hex, hmac, sama};

pub const COOKIE_TAMU: &str = "bank-tamu";
pub const UMUR_TIKET: i64 = 30 * 24 * 60 * 60; // detik
pub const PANJANG_MIN: usize = 12;

/// Spasi, tanda hubung (termasuk U+2010 sampai U+2015), huruf besar, dan karakter tak terlihat (BOM dari
/// pipa PowerShell 5.1, zero-width dari salinan WhatsApp) diabaikan.
pub fn rapikan(kode: &str) -> String {
    kode.nfkc()
        .filter(|c| {
            !c.is_whitespace()
                && *c != '-'
                && !('\u{2010}'..='\u{2015}').contains(c)
                && !matches!(c, '\u{200b}'..='\u{200d}' | '\u{2060}' | '\u{feff}')
        })
        .flat_map(char::to_lowercase)
        .collect()
}

pub fn sidik(kode: &str, k: &Kunci) -> String {
    hex(&hmac(&k.sidik, rapikan(kode).as_bytes()))
}

pub fn layak(kode: &str) -> Result<(), String> {
    if rapikan(kode).chars().count() < PANJANG_MIN {
        return Err(format!("Kode minimal {PANJANG_MIN} karakter, supaya tidak bisa ditebak."));
    }
    Ok(())
}

#[derive(Serialize, Deserialize)]
struct IsiTiket {
    k: String,
    e: i64,
}

fn tanda(isi: &str, k: &Kunci) -> String {
    B64.encode(hmac(&k.tiket, isi.as_bytes()))
}

pub fn buat_tiket(id: i64, sekarang: i64, k: &Kunci) -> String {
    let isi = serde_json::to_vec(&IsiTiket {
        k: id.to_string(),
        e: sekarang + UMUR_TIKET,
    })
    .expect("serialisasi tiket");
    let isi = B64.encode(isi);
    let sig = tanda(&isi, k);
    format!("{isi}.{sig}")
}

/// Id kode dari tiket yang sah dan belum kedaluwarsa.
pub fn baca_tiket(tiket: &str, k: &Kunci, sekarang: i64) -> Option<i64> {
    let mut bagian = tiket.split('.');
    let (isi, sig) = (bagian.next()?, bagian.next()?);
    if isi.is_empty() || sig.is_empty() || bagian.next().is_some() {
        return None;
    }
    if !sama(sig.as_bytes(), tanda(isi, k).as_bytes()) {
        return None;
    }
    let t: IsiTiket = serde_json::from_slice(&B64.decode(isi).ok()?).ok()?;
    if t.e < sekarang {
        return None;
    }
    t.k.parse().ok()
}

/// Kode masih boleh dipakai: aktif dan belum lewat batasnya.
pub fn berlaku(aktif: bool, kedaluwarsa: Option<OffsetDateTime>, kini: OffsetDateTime) -> bool {
    aktif && kedaluwarsa.is_none_or(|b| b > kini)
}

#[cfg(test)]
mod uji {
    use super::*;
    use time::macros::datetime;

    fn k() -> Kunci {
        Kunci::dari_rahasia(b"rahasia-uji")
    }

    #[test]
    fn sidik_tidak_peduli_spasi_tanda_hubung_huruf_besar_tapi_peduli_isi() {
        let k = k();
        assert_eq!(sidik("Abcd-Efgh-Jkmn ", &k), sidik("abcd-efghjkmn", &k));
        assert_eq!(
            sidik("abcd\u{2013}efgh\u{00a0}jkmn", &k),
            sidik("abcdefghjkmn", &k),
            "en dash dan nbsp dari WhatsApp"
        );
        assert_eq!(sidik("ＡＢＣＤ-efgh-jkmn", &k), sidik("abcd-efgh-jkmn", &k), "huruf lebar NFKC");
        assert_eq!(
            sidik("\u{feff}abcd\u{200b}efgh\u{2060}jkmn\r\n", &k),
            sidik("abcdefghjkmn", &k),
            "BOM, zero-width, CRLF"
        );
        assert_ne!(
            sidik("abcdefghjkmn\u{200e}", &k),
            sidik("abcdefghjkmn", &k),
            "tanda arah tidak ikut dibuang"
        );
        assert_ne!(sidik("abcd-efgh-jkmn", &k), sidik("abcd-efgh-jkmp", &k));
        assert_ne!(sidik("abcd-efgh-jkmn", &k), sidik("abcd-efgh-jkmn", &Kunci::dari_rahasia(b"lain")));
        let s = sidik("abcd-efgh-jkmn", &k);
        assert_eq!(s.len(), 64);
        assert!(s.bytes().all(|c| c.is_ascii_hexdigit() && !c.is_ascii_uppercase()));
    }

    #[test]
    fn kode_pendek_ditolak_dihitung_tanpa_spasi() {
        assert!(layak("abcd-efgh-jkmn").is_ok()); // 12
        assert!(layak("abcd-efgh-jkm").unwrap_err().contains("minimal 12")); // 11
        assert!(layak("abc def ghi j").is_err()); // 10 tanpa spasi
        assert!(layak("").is_err());
        assert!(layak("------------").is_err());
        assert_eq!(rapikan(" A-B\u{2013}c "), "abc");
    }

    #[test]
    fn tiket_sah_dibaca_rusak_palsu_atau_kedaluwarsa_ditolak() {
        let k = k();
        let t0 = 1_800_000_000;
        let t = buat_tiket(7, t0, &k);
        assert_eq!(baca_tiket(&t, &k, t0 + 10), Some(7));
        assert_eq!(baca_tiket(&t, &k, t0 + UMUR_TIKET), Some(7), "tepat di batas masih berlaku");
        assert_eq!(baca_tiket(&t, &k, t0 + UMUR_TIKET + 1), None, "kedaluwarsa");
        assert_eq!(baca_tiket(&t, &Kunci::dari_rahasia(b"lain"), t0), None, "kunci lain");
        let (isi, sig) = t.split_once('.').unwrap();
        let isi_lain = B64.encode(br#"{"k":"8","e":1800099999}"#);
        assert_eq!(baca_tiket(&format!("{isi_lain}.{sig}"), &k, t0), None, "id ditukar");
        assert_eq!(baca_tiket(&format!("{isi}.{sig}x"), &k, t0), None, "tanda tangan diubah");
        assert_eq!(baca_tiket(&format!("{t}.lagi"), &k, t0), None, "bagian berlebih");
        for sampah in ["", "a", "a.b", "..", ".x", "x.", "e30.e30"] {
            assert_eq!(baca_tiket(sampah, &k, t0), None, "{sampah:?}");
        }
    }

    #[test]
    fn tiket_bertanda_sah_tapi_isinya_aneh_ditolak() {
        let k = k();
        for isi in [
            &b"bukan json"[..],
            br#"{"k":7,"e":1900000000}"#,
            br#"{"k":"abc","e":1900000000}"#,
            br#"{"k":"7"}"#,
        ] {
            let isi = B64.encode(isi);
            let t = format!("{isi}.{}", tanda(&isi, &k));
            assert_eq!(baca_tiket(&t, &k, 1_800_000_000), None, "{t}");
        }
    }

    #[test]
    fn kode_berlaku_hanya_bila_aktif_dan_belum_lewat() {
        let kini = datetime!(2026-11-23 10:00 UTC);
        assert!(berlaku(true, None, kini));
        assert!(berlaku(true, Some(datetime!(2026-11-24 00:00 UTC)), kini));
        assert!(!berlaku(true, Some(datetime!(2026-11-23 09:59:59 UTC)), kini));
        assert!(!berlaku(true, Some(kini), kini), "tepat di batas sudah tidak berlaku");
        assert!(!berlaku(false, None, kini));
    }
}
