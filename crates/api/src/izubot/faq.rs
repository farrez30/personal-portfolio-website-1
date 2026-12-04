//! Tingkat 0 (kata kunci) dan tingkat 1 (kNN trigram huruf TF-IDF) dari izubot/faq.json. Indeks
//! dibangun sekali saat mulai; pencarian hanya perkalian titik ke beberapa puluh contoh.

use std::collections::HashMap;

use serde::Deserialize;

use super::{Aksi, Bahasa};

#[derive(Deserialize, Debug, Clone)]
pub struct Jawab {
    pub en: String,
    pub id: String,
}

impl Jawab {
    pub fn dalam(&self, b: Bahasa) -> &str {
        match b {
            Bahasa::En => &self.en,
            Bahasa::Id => &self.id,
        }
    }
}

#[derive(Deserialize, Debug)]
struct Contoh {
    en: Vec<String>,
    id: Vec<String>,
}

#[derive(Deserialize, Debug)]
struct NiatMentah {
    id: String,
    kata: Vec<String>,
    contoh: Contoh,
    jawab: Jawab,
    aksi: Option<serde_json::Value>,
    suasana: String,
}

#[derive(Debug)]
pub struct Niat {
    pub id: String,
    pub jawab: Jawab,
    pub aksi: Option<Aksi>,
    pub suasana: &'static str,
    kata: Vec<String>,
}

type Vektor = HashMap<String, f64>;

#[derive(Debug)]
pub struct Faq {
    pub niat: Vec<Niat>,
    contoh: Vec<(usize, Vektor)>,
    idf: HashMap<String, f64>,
    idf_asing: f64,
}

/// Huruf kecil, tanda baca jadi spasi, spasi dirapatkan.
pub fn rapikan(s: &str) -> String {
    let polos: String = s
        .chars()
        .flat_map(char::to_lowercase)
        .map(|c| if c.is_alphanumeric() { c } else { ' ' })
        .collect();
    polos.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Kata pengisi EN dan ID yang muncul di hampir semua kalimat. Dibuang sebelum trigram supaya
/// parafrase dengan pengisi berbeda tetap mirip; nama Farrez juga, karena ada di semua niat.
const PENGISI: [&str; 52] = [
    "a", "an", "the", "i", "me", "my", "you", "your", "he", "his", "him", "it", "is", "are", "am", "do", "does", "can", "could", "would",
    "please", "so", "far", "any", "on", "in", "of", "for", "to", "this", "that", "there", "with", "about", "farrez", "ya", "aja", "saja",
    "sih", "dong", "deh", "yang", "di", "ini", "itu", "aku", "kamu", "udah", "sudah", "buat", "untuk", "nya",
];

fn trigram(teks: &str) -> HashMap<String, f64> {
    let isi: Vec<&str> = teks.split(' ').filter(|k| !PENGISI.contains(k)).collect();
    // kalimat yang seluruhnya pengisi tetap punya vektor
    let teks = if isi.is_empty() { teks.to_string() } else { isi.join(" ") };
    let c: Vec<char> = format!(" {teks} ").chars().collect();
    let mut tf = HashMap::new();
    for w in c.windows(3) {
        *tf.entry(w.iter().collect::<String>()).or_insert(0.0) += 1.0;
    }
    tf
}

impl Faq {
    pub fn dari_json(json: &str) -> Result<Self, String> {
        let mentah: Vec<NiatMentah> = serde_json::from_str(json).map_err(|e| format!("faq.json: {e}"))?;
        let mut niat = Vec::new();
        let mut dok: Vec<(usize, HashMap<String, f64>)> = Vec::new();
        for (i, n) in mentah.into_iter().enumerate() {
            let aksi = match n.aksi {
                None => None,
                Some(v) => Some(Aksi::dari_json(&v).ok_or_else(|| format!("faq.json {}: aksi tidak dikenal", n.id))?),
            };
            let suasana = super::suasana_sah(&n.suasana).ok_or_else(|| format!("faq.json {}: suasana tidak dikenal", n.id))?;
            for c in n.contoh.en.iter().chain(&n.contoh.id) {
                dok.push((i, trigram(&rapikan(c))));
            }
            niat.push(Niat {
                id: n.id,
                jawab: n.jawab,
                aksi,
                suasana,
                kata: n.kata.iter().map(|k| rapikan(k)).filter(|k| !k.is_empty()).collect(),
            });
        }
        // idf halus ala scikit-learn: ln((1+N)/(1+df)) + 1
        let n = dok.len() as f64;
        let mut df: HashMap<String, f64> = HashMap::new();
        for (_, tf) in &dok {
            for g in tf.keys() {
                *df.entry(g.clone()).or_insert(0.0) += 1.0;
            }
        }
        let idf: HashMap<String, f64> = df.into_iter().map(|(g, d)| (g, ((1.0 + n) / (1.0 + d)).ln() + 1.0)).collect();
        let idf_asing = (1.0 + n).ln() + 1.0;
        let mut faq = Self {
            niat,
            contoh: Vec::new(),
            idf,
            idf_asing,
        };
        faq.contoh = dok.into_iter().map(|(i, tf)| (i, faq.vektor(tf).0)).collect();
        Ok(faq)
    }

    /// Vektor ternormalisasi, hanya trigram yang dikenal indeks. Norma tetap menghitung trigram
    /// asing, supaya pesan panjang yang kebetulan memuat sedikit trigram umum tidak terlihat mirip.
    fn vektor(&self, tf: HashMap<String, f64>) -> (Vektor, f64) {
        let mut norma = 0.0;
        let mut v = Vektor::new();
        for (g, f) in tf {
            match self.idf.get(&g) {
                Some(idf) => {
                    let w = f * idf;
                    norma += w * w;
                    v.insert(g, w);
                }
                None => norma += (f * self.idf_asing).powi(2),
            }
        }
        let norma = norma.sqrt();
        if norma > 0.0 {
            v.values_mut().for_each(|w| *w /= norma);
        }
        (v, norma)
    }

    /// Tingkat 0: pesan sama persis dengan kata kunci, atau pesan pendek (<= 6 kata) memuat kata
    /// kunci utuh. Kata kunci terpanjang menang, supaya "hi show me projects" jatuh ke proyek.
    pub fn aturan(&self, pesan: &str) -> Option<&Niat> {
        let p = rapikan(pesan);
        if p.is_empty() {
            return None;
        }
        let pendek = p.split(' ').count() <= 6;
        let berpagar = format!(" {p} ");
        self.niat
            .iter()
            .flat_map(|n| n.kata.iter().map(move |k| (n, k)))
            .filter(|(_, k)| **k == p || (pendek && berpagar.contains(&format!(" {k} "))))
            .max_by_key(|(_, k)| k.len())
            .map(|(n, _)| n)
    }

    /// Tingkat 1: niat dengan contoh paling mirip dan skornya.
    pub fn terdekat(&self, pesan: &str) -> Option<(&Niat, f64)> {
        let p = rapikan(pesan);
        if p.is_empty() {
            return None;
        }
        let (q, _) = self.vektor(trigram(&p));
        self.contoh
            .iter()
            .map(|(i, v)| (*i, q.iter().map(|(g, w)| w * v.get(g).unwrap_or(&0.0)).sum::<f64>()))
            .max_by(|a, b| a.1.total_cmp(&b.1))
            .map(|(i, skor)| (&self.niat[i], skor))
    }
}

#[cfg(test)]
mod uji {
    use super::*;

    fn faq() -> Faq {
        Faq::dari_json(include_str!("../../izubot/faq.json")).unwrap()
    }

    #[test]
    fn faq_bawaan_sah_dan_semua_aksinya_di_daftar() {
        let f = faq();
        assert!(f.niat.len() >= 10);
        let mut id: Vec<_> = f.niat.iter().map(|n| n.id.as_str()).collect();
        id.sort();
        id.dedup();
        assert_eq!(id.len(), f.niat.len(), "id niat unik");
    }

    #[test]
    fn rapikan_membuang_tanda_baca_dan_huruf_besar() {
        assert_eq!(rapikan("  Halo,   IZubot!! "), "halo izubot");
        assert_eq!(rapikan("?!"), "");
    }

    #[test]
    fn aturan_utuh_bukan_potongan_kata() {
        let f = faq();
        assert_eq!(f.aturan("Halo!").unwrap().id, "salam");
        assert_eq!(f.aturan("thanks izubot").unwrap().id, "terima_kasih");
        assert_eq!(
            f.aturan("hi, show me projects").unwrap().id,
            "proyek",
            "kata kunci terpanjang menang"
        );
        assert!(f.aturan("this is a highlight").is_none(), "hi di dalam highlight bukan salam");
        assert!(
            f.aturan("I wonder whether the projects were built for clients or for fun really")
                .is_none(),
            "pesan panjang tidak dicocokkan potongan"
        );
    }

    /// Niat yang dipilih tingkat 0 atau 1 dengan ambang bawaan, seperti di router.
    fn rute<'a>(f: &'a Faq, p: &str) -> Option<&'a str> {
        f.aturan(p)
            .or_else(|| f.terdekat(p).filter(|(_, s)| *s >= 0.62).map(|(n, _)| n))
            .map(|n| n.id.as_str())
    }

    #[test]
    fn parafrase_wajar_sampai_ke_niat_yang_benar() {
        let f = faq();
        for (p, niat) in [
            ("how could I get in touch with Farrez about a job?", "kontak"),
            ("what is the easiest way to contact Farrez", "kontak"),
            ("proyek apa aja yang udah dikerjain farrez?", "proyek"),
            ("farrez biasanya pakai tools dan framework apa?", "teknologi"),
            ("teknologi apa yang dipakai untuk bikin situs ini?", "teknologi"),
            ("how can I stop the music on this site", "musik"),
            ("bagaimana cara mematikan musiknya?", "musik"),
            ("thank you so much for helping me", "terima_kasih"),
            ("situsnya berat banget, ada versi ringan?", "mode_ringan"),
            ("aku bingung mulai dari mana", "bantuan"),
        ] {
            assert_eq!(rute(&f, p), Some(niat), "{p}");
        }
    }

    #[test]
    fn pertanyaan_sungguhan_tetap_ke_llm() {
        let f = faq();
        for p in [
            "Why did Farrez pick Postgres over SQLite for the guest code store last year?",
            "Did Farrez ever build something for a bank or fintech client?",
            "What was the hardest bug in the Jeda project?",
            "Does Farrez do freelance work for clients in Switzerland?",
            "How long has Farrez been coding professionally?",
            "apa bedanya proyek jeda dengan proyek lainnya?",
            "berapa lama biasanya farrez mengerjakan satu website?",
            "Is Farrez better at frontend or backend?",
        ] {
            assert_eq!(rute(&f, p), None, "{p}: {:?}", f.terdekat(p).map(|(n, s)| (&n.id, s)));
        }
    }

    #[test]
    fn knn_menemukan_niat_dari_kalimat_mirip_dan_menolak_yang_jauh() {
        let f = faq();
        let (n, skor) = f.terdekat("how can i contact farrez").unwrap();
        assert_eq!(n.id, "kontak");
        assert!(skor > 0.62, "{skor}");
        let (n, _) = f.terdekat("animasinya patah patah banget").unwrap();
        assert_eq!(n.id, "mode_ringan");
        let (_, skor) = f.terdekat("qwxz vbnm plkj").unwrap();
        assert!(skor < 0.35, "{skor}");
    }
}
