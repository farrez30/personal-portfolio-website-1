//! Siapa yang bertanya. Server hanya mendengar di 127.0.0.1, jadi semua permintaan datang lewat
//! cloudflared dan CF-Connecting-IP bisa dipercaya. Permintaan yang diteruskan server situs (Next,
//! nanti SvelteKit) membawa PROXY_KUNCI; hanya permintaan itu yang boleh menyebut IP pengunjung
//! lewat x-klien-ip, karena tanpa itu semua pengunjung tampak sebagai IP Vercel.

use std::net::{IpAddr, SocketAddr};

use axum::http::HeaderMap;

use crate::kunci::sama;

pub const HEADER_PROXY: &str = "x-portofolio-proxy";
pub const HEADER_IP: &str = "x-klien-ip";

#[derive(Clone, Debug)]
pub struct Klien {
    pub alamat: String,
    pub lewat_proxy: bool,
}

fn ip(h: &HeaderMap, nama: &str) -> Option<IpAddr> {
    h.get(nama)?.to_str().ok()?.trim().parse().ok()
}

pub fn kenali(h: &HeaderMap, peer: Option<SocketAddr>, proxy_kunci: Option<&[u8]>) -> Klien {
    let lewat_proxy = match (proxy_kunci, h.get(HEADER_PROXY)) {
        (Some(k), Some(v)) => sama(v.as_bytes(), k),
        _ => false,
    };
    if lewat_proxy && let Some(a) = ip(h, HEADER_IP) {
        return Klien {
            alamat: a.to_string(),
            lewat_proxy,
        };
    }
    let alamat = ip(h, "cf-connecting-ip")
        .or(peer.map(|p| p.ip()))
        .map(|a| a.to_string())
        .unwrap_or_else(|| "tanpa-alamat".into());
    Klien { alamat, lewat_proxy }
}

/// Kiriman dari browser langsung harus dari situs yang diizinkan. Kiriman lewat proxy sudah dicek
/// asalnya oleh server situs.
pub fn asal_diizinkan(h: &HeaderMap, k: &Klien, daftar: &[String]) -> bool {
    if k.lewat_proxy {
        return true;
    }
    let Some(asal) = h.get("origin").and_then(|v| v.to_str().ok()) else {
        return false;
    };
    daftar.iter().any(|d| d == asal.trim_end_matches('/'))
}

#[cfg(test)]
mod uji {
    use super::*;

    fn h(pasangan: &[(&'static str, &'static str)]) -> HeaderMap {
        let mut m = HeaderMap::new();
        for (n, v) in pasangan {
            m.insert(*n, v.parse().unwrap());
        }
        m
    }
    const K: &[u8] = b"kunci-proxy-uji-panjangnya-32-karakter";
    const KS: &str = "kunci-proxy-uji-panjangnya-32-karakter";

    #[test]
    fn x_klien_ip_hanya_dipercaya_dengan_kunci_proxy() {
        let peer = Some("127.0.0.1:5000".parse().unwrap());
        let k = kenali(
            &h(&[(HEADER_PROXY, KS), (HEADER_IP, "9.9.9.9"), ("cf-connecting-ip", "76.76.21.1")]),
            peer,
            Some(K),
        );
        assert_eq!((k.alamat.as_str(), k.lewat_proxy), ("9.9.9.9", true));

        let palsu = kenali(
            &h(&[(HEADER_PROXY, "salah"), (HEADER_IP, "9.9.9.9"), ("cf-connecting-ip", "1.1.1.1")]),
            peer,
            Some(K),
        );
        assert_eq!((palsu.alamat.as_str(), palsu.lewat_proxy), ("1.1.1.1", false));

        let tanpa_kunci_server = kenali(&h(&[(HEADER_PROXY, KS), (HEADER_IP, "9.9.9.9")]), peer, None);
        assert_eq!(
            (tanpa_kunci_server.alamat.as_str(), tanpa_kunci_server.lewat_proxy),
            ("127.0.0.1", false)
        );
    }

    #[test]
    fn ip_rusak_jatuh_ke_sumber_berikutnya() {
        let peer = Some("10.0.0.2:1".parse().unwrap());
        assert_eq!(
            kenali(&h(&[(HEADER_PROXY, KS), (HEADER_IP, "bukan-ip")]), peer, Some(K)).alamat,
            "10.0.0.2"
        );
        assert_eq!(kenali(&h(&[("cf-connecting-ip", "2001:db8::1")]), peer, None).alamat, "2001:db8::1");
        assert_eq!(
            kenali(&h(&[("cf-connecting-ip", "1.1.1.1, 2.2.2.2")]), None, None).alamat,
            "tanpa-alamat"
        );
    }

    #[test]
    fn asal_dicek_kecuali_lewat_proxy() {
        let daftar = vec!["https://farrez.vercel.app".to_string()];
        let langsung = Klien {
            alamat: "1.1.1.1".into(),
            lewat_proxy: false,
        };
        assert!(asal_diizinkan(&h(&[("origin", "https://farrez.vercel.app")]), &langsung, &daftar));
        assert!(!asal_diizinkan(&h(&[("origin", "https://jahat.example")]), &langsung, &daftar));
        assert!(!asal_diizinkan(&h(&[("origin", "null")]), &langsung, &daftar));
        assert!(!asal_diizinkan(&h(&[]), &langsung, &daftar), "tanpa origin");
        assert!(!asal_diizinkan(
            &h(&[("origin", "https://farrez.vercel.app.jahat.example")]),
            &langsung,
            &daftar
        ));
        let proxy = Klien {
            lewat_proxy: true,
            ..langsung
        };
        assert!(asal_diizinkan(&h(&[]), &proxy, &daftar));
    }
}
