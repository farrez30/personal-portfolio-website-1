//! Pembatas laju per alamat di memori: jendela tetap, cukup untuk satu proses di satu VPS. Penahan
//! tebakan kode bank terpisah dan disimpan di database (bank.rs), karena harus tahan restart.

use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

pub struct Pembatas {
    catatan: Mutex<HashMap<String, (Instant, u32)>>,
    batas: u32,
    jendela: Duration,
}

impl Pembatas {
    pub fn baru(batas: u32, jendela: Duration) -> Self {
        Self {
            catatan: Mutex::new(HashMap::new()),
            batas,
            jendela,
        }
    }

    /// `Err(detik)` bila alamat ini sudah melewati batas; detik = sisa jendela untuk Retry-After.
    pub fn izinkan(&self, alamat: &str, kini: Instant) -> Result<(), u64> {
        let mut c = self.catatan.lock().unwrap_or_else(|e| e.into_inner());
        if c.len() > 10_000 {
            c.retain(|_, (mulai, _)| kini.duration_since(*mulai) < self.jendela);
        }
        let e = c.entry(alamat.to_string()).or_insert((kini, 0));
        if kini.duration_since(e.0) >= self.jendela {
            *e = (kini, 0);
        }
        if e.1 >= self.batas {
            let sisa = self.jendela.saturating_sub(kini.duration_since(e.0));
            return Err(sisa.as_secs().max(1));
        }
        e.1 += 1;
        Ok(())
    }
}

#[cfg(test)]
mod uji {
    use super::*;

    #[test]
    fn menahan_sesudah_batas_dan_lepas_sesudah_jendela() {
        let p = Pembatas::baru(3, Duration::from_secs(60));
        let t0 = Instant::now();
        for _ in 0..3 {
            assert!(p.izinkan("a", t0).is_ok());
        }
        assert_eq!(p.izinkan("a", t0 + Duration::from_secs(10)), Err(50));
        assert!(p.izinkan("b", t0).is_ok(), "alamat lain tidak ikut tertahan");
        assert!(p.izinkan("a", t0 + Duration::from_secs(60)).is_ok(), "jendela lewat");
    }

    #[test]
    fn retry_after_minimal_satu_detik() {
        let p = Pembatas::baru(1, Duration::from_millis(500));
        let t0 = Instant::now();
        p.izinkan("a", t0).unwrap();
        assert_eq!(p.izinkan("a", t0 + Duration::from_millis(400)), Err(1));
    }
}
