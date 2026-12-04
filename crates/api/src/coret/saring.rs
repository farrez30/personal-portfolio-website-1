//! Pengeras keluaran LLM. Anggap injeksi prompt berhasil, lalu buat hasilnya tidak berguna: penanda
//! `[[...]]` diurai dan dibuang dari teks, aksi hanya dari daftar, tag `<...>` dibuang, URL ke host di
//! luar daftar dibuang, jawaban dipotong 1200 karakter.
//!
//! Teks datang per potongan, jadi yang mungkin masih bagian penanda, tag, atau URL ditahan dulu:
//! dari `[[` sampai `]]`, dari `<` sampai `>`, dan kata terakhir sampai ada spasi sesudahnya.

use super::{Aksi, suasana_sah};

pub const MAKS_JAWAB: usize = 1200;
const MAKS_PENANDA: usize = 60;
const MAKS_TAG: usize = 200;

pub struct Saring {
    tunda: String,
    host: Vec<String>,
    keluar: usize,
    pub aksi: Option<Aksi>,
    pub suasana: Option<&'static str>,
    pub naik: bool,
    pub dibuang: u32,
}

impl Saring {
    pub fn baru(host: Vec<String>) -> Self {
        Self {
            tunda: String::new(),
            host,
            keluar: 0,
            aksi: None,
            suasana: None,
            naik: false,
            dibuang: 0,
        }
    }

    /// Teks yang aman dikirim sekarang.
    pub fn dorong(&mut self, potong: &str) -> String {
        self.tunda.push_str(potong);
        self.olah(false)
    }

    /// Sisa teks di akhir aliran.
    pub fn akhiri(&mut self) -> String {
        self.olah(true)
    }

    fn olah(&mut self, akhir: bool) -> String {
        let mut keluar = String::new();
        while !self.tunda.is_empty() {
            let t = &self.tunda;
            if t.starts_with("[[") {
                match t.find("]]") {
                    Some(j) if j <= MAKS_PENANDA => {
                        let isi = t[2..j].to_string();
                        self.tunda.drain(..j + 2);
                        self.penanda(isi.trim());
                    }
                    // tidak menutup dalam batas: bukan penanda, kurungnya dibuang
                    Some(_) => drop(self.tunda.drain(..2)),
                    None if t.len() > MAKS_PENANDA || akhir => drop(self.tunda.drain(..2)),
                    None => break,
                }
                continue;
            }
            if t == "[" && !akhir {
                break;
            }
            if t.starts_with('<') {
                match t.find('>') {
                    Some(j) if j <= MAKS_TAG => drop(self.tunda.drain(..=j)),
                    Some(_) => drop(self.tunda.drain(..1)),
                    None if t.len() > MAKS_TAG || akhir => drop(self.tunda.drain(..1)),
                    None => break,
                }
                continue;
            }
            // teks biasa sampai `[` atau `<` berikutnya; `[` tunggal di depan dianggap teks
            let awal = usize::from(t.starts_with('['));
            let ujung = t[awal..].find(['[', '<']).map_or(t.len(), |i| i + awal);
            let ambil = if ujung == t.len() && !akhir {
                match t.rfind(char::is_whitespace) {
                    Some(i) => i + t[i..].chars().next().map_or(1, char::len_utf8),
                    None => break,
                }
            } else {
                ujung
            };
            let bagian: String = self.tunda.drain(..ambil).collect();
            keluar.push_str(&buang_url(&bagian.replace('>', ""), &self.host));
        }
        self.batasi(keluar)
    }

    fn batasi(&mut self, s: String) -> String {
        let sisa = MAKS_JAWAB.saturating_sub(self.keluar);
        let s: String = s.chars().take(sisa).collect();
        self.keluar += s.chars().count();
        s
    }

    fn penanda(&mut self, isi: &str) {
        if isi == "naik" {
            self.naik = true;
        } else if let Some(s) = isi.strip_prefix("suasana:") {
            if let Some(s) = suasana_sah(s.trim()) {
                self.suasana.get_or_insert(s);
            }
        } else if let Some(a) = isi.strip_prefix("aksi:") {
            match Aksi::dari_penanda(a.trim()) {
                Some(a) if self.aksi.is_none() => self.aksi = Some(a),
                _ => self.dibuang += 1,
            }
        }
    }
}

fn host_diizinkan(host: &str, daftar: &[String]) -> bool {
    !host.is_empty()
        && host.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'.' || c == b'-')
        && daftar.iter().any(|d| host == d || host.ends_with(&format!(".{d}")))
}

/// Buang URL (http, https, www.) yang host-nya tidak di daftar. Domain polos tanpa skema dibiarkan.
pub fn buang_url(s: &str, daftar: &[String]) -> String {
    let kecil = s.to_ascii_lowercase();
    let mut keluar = String::with_capacity(s.len());
    let mut i = 0;
    while i < s.len() {
        let mulai = ["https://", "http://", "www."]
            .iter()
            .filter_map(|p| kecil[i..].find(p).map(|j| (i + j, if *p == "www." { 0 } else { p.len() })))
            .min_by_key(|(j, _)| *j);
        let Some((j, skema)) = mulai else {
            keluar.push_str(&s[i..]);
            break;
        };
        let akhir = s[j..]
            .find(|c: char| c.is_whitespace() || "()[]{}<>\"'`".contains(c))
            .map_or(s.len(), |k| j + k);
        let url = s[j..akhir].trim_end_matches(['.', ',', ';', ':', '!', '?']);
        let akhir = j + url.len();
        let host = kecil[j + skema..akhir].split(['/', '?', '#']).next().unwrap_or("");
        let host = host.rsplit_once(':').map_or(host, |(h, port)| if port.bytes().all(|c| c.is_ascii_digit()) { h } else { host });
        keluar.push_str(&s[i..j]);
        if host_diizinkan(host, daftar) {
            keluar.push_str(url);
        }
        i = akhir;
    }
    keluar
}

#[cfg(test)]
mod uji {
    use super::*;

    fn host() -> Vec<String> {
        ["farrez.vercel.app", "github.com", "linkedin.com", "wa.me"].map(String::from).to_vec()
    }

    fn alir(potong: &[&str]) -> (String, Saring) {
        let mut s = Saring::baru(host());
        let mut t: String = potong.iter().map(|p| s.dorong(p)).collect();
        t.push_str(&s.akhiri());
        (t, s)
    }

    #[test]
    fn penanda_terbelah_diurai_dan_tidak_bocor_ke_teks() {
        let (t, s) = alir(&["Lihat karyanya. [[ak", "si:scroll_to:ker", "ja]]\n[[suasana:ba", "ngga]]"]);
        assert_eq!(t.trim(), "Lihat karyanya.");
        assert_eq!(s.aksi, Some(Aksi::ScrollTo("kerja")));
        assert_eq!(s.suasana, Some("bangga"));
    }

    #[test]
    fn aksi_di_luar_daftar_dibuang_dan_dihitung() {
        let (t, s) = alir(&["Oke [[aksi:scroll_to:admin]] [[aksi:run:rm]] [[aksi:show_hint:ringan-kerja]] [[aksi:open_contact]]"]);
        assert_eq!(t.split_whitespace().collect::<Vec<_>>(), ["Oke"]);
        assert_eq!(s.aksi, Some(Aksi::ShowHint("ringan-kerja")), "aksi sah pertama");
        assert_eq!(s.dibuang, 3, "dua tidak sah, satu kelebihan");
        let (_, s) = alir(&["[[suasana:marah]]"]);
        assert_eq!(s.suasana, None);
    }

    #[test]
    fn url_di_luar_daftar_dibuang_yang_diizinkan_tetap() {
        let (t, _) = alir(&[
            "Kode di https://github.com/farrez30. Jangan ke https://ev",
            "il.example/login atau http://farrez.vercel.app@evil.example/x ya, ",
            "tapi https://farrez.vercel.app/id boleh. www.jahat.id juga dibuang. [tautan](https://evil.example)",
        ]);
        assert!(t.contains("https://github.com/farrez30."), "{t}");
        assert!(t.contains("https://farrez.vercel.app/id boleh"), "{t}");
        for buruk in ["evil", "jahat", "il.example", "@"] {
            assert!(!t.contains(buruk), "{buruk} lolos: {t}");
        }
        assert!(t.contains("[tautan]()"), "{t}");
        assert_eq!(buang_url("lihat https://sub.linkedin.com:443/in/x!", &host()), "lihat https://sub.linkedin.com:443/in/x!");
        assert_eq!(buang_url("HTTPS://EVIL.COM", &host()), "");
    }

    #[test]
    fn tag_html_dibuang_walau_terbelah() {
        let (t, _) = alir(&["Halo <scr", "ipt>alert(1)</script> dan <a href=\"x\">tautan</a> > selesai"]);
        assert!(!t.contains('<') && !t.contains('>'), "{t}");
        assert!(t.contains("alert(1)") && t.contains("tautan"), "isi teks di antara tag tetap: {t}");
    }

    #[test]
    fn naik_terdeteksi_dan_kurung_biasa_tetap_teks() {
        let (t, s) = alir(&["[[na", "ik]]"]);
        assert!(s.naik);
        assert_eq!(t, "");
        let (t, s) = alir(&["Array [1, 2] dan [[ bukan penanda yang tidak pernah ditutup"]);
        assert!(!s.naik);
        assert!(t.contains("[1, 2]"), "{t}");
        assert!(t.contains("bukan penanda"), "{t}");
    }

    #[test]
    fn jawaban_dipotong_1200_karakter() {
        let panjang = "kata ".repeat(400);
        let (t, _) = alir(&[&panjang, &panjang]);
        assert_eq!(t.chars().count(), MAKS_JAWAB);
    }

    #[test]
    fn kata_terakhir_ditahan_sampai_spasi() {
        let mut s = Saring::baru(host());
        assert_eq!(s.dorong("halo dun"), "halo ");
        assert_eq!(s.dorong("ia "), "dunia ");
        assert_eq!(s.dorong("ok"), "");
        assert_eq!(s.akhiri(), "ok");
    }
}
