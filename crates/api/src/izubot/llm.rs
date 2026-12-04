//! Klien chat completions gaya OpenAI (gateway LiteLLM di ayam-pod) dengan stream: true. Hanya
//! pengurai baris SSE dan harga; alur panggil, plafon, dan penyaring ada di mod.rs.

use serde_json::Value;

use crate::config::KonfigIzubot;

#[derive(Debug, PartialEq)]
pub enum Potong {
    Teks(String),
    Pakai { masuk: i64, keluar: i64 },
}

/// Mengurai `data: {...}` per baris. Potongan jaringan bisa memotong baris di mana saja.
#[derive(Default)]
pub struct Pengurai {
    sisa: Vec<u8>,
    pub selesai: bool,
}

impl Pengurai {
    pub fn dorong(&mut self, b: &[u8]) -> Vec<Potong> {
        self.sisa.extend_from_slice(b);
        let mut keluar = Vec::new();
        while let Some(i) = self.sisa.iter().position(|&c| c == b'\n') {
            let baris: Vec<u8> = self.sisa.drain(..=i).collect();
            let baris = String::from_utf8_lossy(&baris);
            let Some(data) = baris.trim().strip_prefix("data:") else {
                continue;
            };
            let data = data.trim();
            if data == "[DONE]" {
                self.selesai = true;
                continue;
            }
            let Ok(v) = serde_json::from_str::<Value>(data) else {
                continue;
            };
            if let Some(t) = v.pointer("/choices/0/delta/content").and_then(Value::as_str)
                && !t.is_empty()
            {
                keluar.push(Potong::Teks(t.to_string()));
            }
            if let Some(u) = v.get("usage").filter(|u| u.is_object()) {
                keluar.push(Potong::Pakai {
                    masuk: u["prompt_tokens"].as_i64().unwrap_or(0),
                    keluar: u["completion_tokens"].as_i64().unwrap_or(0),
                });
            }
        }
        // hulu yang tidak pernah mengirim baris baru tidak boleh menghabiskan memori
        if self.sisa.len() > 64 * 1024 {
            self.sisa.clear();
        }
        keluar
    }
}

/// USD per juta token = mikro-dolar per token. Model tak dikenal memakai harga termahal di daftar.
pub fn harga(k: &KonfigIzubot, model: &str) -> (f64, f64) {
    k.harga
        .iter()
        .find(|(m, _, _)| m == model)
        .or_else(|| {
            k.harga
                .iter()
                .max_by(|a, b| (a.2, a.1).partial_cmp(&(b.2, b.1)).unwrap_or(std::cmp::Ordering::Equal))
        })
        .map_or((0.0, 0.0), |(_, i, o)| (*i, *o))
}

pub fn token_kira(karakter: usize) -> i64 {
    (karakter as f64 / 3.5).ceil() as i64
}

pub fn biaya_mikro(k: &KonfigIzubot, model: &str, masuk: i64, keluar: i64) -> i64 {
    let (i, o) = harga(k, model);
    (masuk as f64 * i + keluar as f64 * o).ceil() as i64
}

#[cfg(test)]
mod uji {
    use super::*;

    #[test]
    fn baris_terpotong_dan_usage_diurai() {
        let mut p = Pengurai::default();
        assert!(p.dorong(b"data: {\"choices\":[{\"delta\":{\"content\":\"Ha").is_empty());
        assert_eq!(p.dorong(b"lo\"}}]}\r\n\r\n: komentar\n"), vec![Potong::Teks("Halo".into())]);
        let akhir = p.dorong(b"data: {\"choices\":[],\"usage\":{\"prompt_tokens\":12,\"completion_tokens\":3}}\ndata: [DONE]\n");
        assert_eq!(akhir, vec![Potong::Pakai { masuk: 12, keluar: 3 }]);
        assert!(p.selesai);
        assert!(p.dorong(b"data: bukan json\n").is_empty());
    }

    #[test]
    fn model_tak_dikenal_dihitung_termahal() {
        let k = KonfigIzubot::default();
        assert_eq!(harga(&k, "cepat"), (0.15, 0.60));
        assert_eq!(harga(&k, "entah"), (0.50, 3.00));
        assert_eq!(biaya_mikro(&k, "cepat", 1000, 100), 210);
        assert_eq!(token_kira(7), 2);
    }
}
