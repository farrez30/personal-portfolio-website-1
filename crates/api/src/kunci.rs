//! Kunci turunan dan fungsi HMAC. Satu rahasia di env (BANK_KUNCI) diturunkan jadi kunci per
//! keperluan, supaya tanda tangan tiket tidak bisa dipakai sebagai sidik kode atau sidik alamat.

use hmac::{Hmac, KeyInit, Mac};
use sha2::Sha256;
use subtle::ConstantTimeEq;

type HmacSha256 = Hmac<Sha256>;

pub fn hmac(kunci: &[u8], isi: &[u8]) -> [u8; 32] {
    let mut m = <HmacSha256 as KeyInit>::new_from_slice(kunci).expect("HMAC menerima kunci sepanjang apa pun");
    m.update(isi);
    m.finalize().into_bytes().into()
}

pub fn hex(b: &[u8]) -> String {
    const H: &[u8; 16] = b"0123456789abcdef";
    let mut s = String::with_capacity(b.len() * 2);
    for x in b {
        s.push(H[(x >> 4) as usize] as char);
        s.push(H[(x & 15) as usize] as char);
    }
    s
}

/// Bandingkan dua byte string tanpa bocor lewat waktu. Panjang yang beda langsung salah; panjang
/// sidik dan tanda tangan di sini selalu tetap, jadi itu tidak membocorkan apa pun.
pub fn sama(a: &[u8], b: &[u8]) -> bool {
    a.len() == b.len() && bool::from(a.ct_eq(b))
}

pub struct Kunci {
    pub sidik: [u8; 32],
    pub tiket: [u8; 32],
    pub alamat: [u8; 32],
    pub izubot: [u8; 32],
}

impl Kunci {
    pub fn dari_rahasia(rahasia: &[u8]) -> Self {
        Self {
            sidik: hmac(rahasia, b"bank-gerak/sidik/v1"),
            tiket: hmac(rahasia, b"bank-gerak/tiket/v1"),
            alamat: hmac(rahasia, b"bank-gerak/alamat/v1"),
            izubot: hmac(rahasia, b"izubot-sesi"),
        }
    }

    /// Sidik alamat untuk penahan tebakan: tabel percobaan tidak pernah memuat IP polos.
    pub fn sidik_alamat(&self, alamat: &str) -> String {
        hex(&hmac(&self.alamat, alamat.as_bytes()))
    }
}

impl std::fmt::Debug for Kunci {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("Kunci(<disembunyikan>)")
    }
}

#[cfg(test)]
mod uji {
    use super::*;

    #[test]
    fn hmac_cocok_dengan_vektor_rfc4231() {
        // RFC 4231 test case 2
        let h = hmac(b"Jefe", b"what do ya want for nothing?");
        assert_eq!(hex(&h), "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
    }

    #[test]
    fn kunci_turunan_saling_beda_dan_tidak_tercetak() {
        let k = Kunci::dari_rahasia(b"rahasia-uji");
        assert_ne!(k.sidik, k.tiket);
        assert_ne!(k.tiket, k.alamat);
        assert_ne!(k.alamat, k.izubot);
        assert_eq!(format!("{k:?}"), "Kunci(<disembunyikan>)");
        assert_ne!(k.sidik_alamat("1.2.3.4"), k.sidik_alamat("1.2.3.5"));
        assert_ne!(k.sidik_alamat("1.2.3.4"), Kunci::dari_rahasia(b"lain").sidik_alamat("1.2.3.4"));
    }

    #[test]
    fn sama_menolak_panjang_dan_isi_beda() {
        assert!(sama(b"abc", b"abc"));
        assert!(!sama(b"abc", b"abd"));
        assert!(!sama(b"abc", b"abcd"));
        assert!(sama(b"", b""));
    }
}
