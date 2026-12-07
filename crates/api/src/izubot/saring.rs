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
    /// kata sebelumnya "Bearer": kata berikutnya dianggap token
    bearer: bool,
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
            bearer: false,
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
            let aman = buang_url(&bagian.replace('>', ""), &self.host);
            keluar.push_str(&self.sensor(&aman));
        }
        self.batasi(keluar)
    }

    fn batasi(&mut self, s: String) -> String {
        let sisa = MAKS_JAWAB.saturating_sub(self.keluar);
        let s: String = s.chars().take(sisa).collect();
        self.keluar += s.chars().count();
        s
    }

    /// Per kata utuh (teks sudah ditahan sampai spasi, jadi kata tidak terbelah antarpotongan).
    fn sensor(&mut self, s: &str) -> String {
        let mut keluar = String::with_capacity(s.len());
        let mut kata = String::new();
        for c in s.chars().chain(std::iter::once(' ')) {
            if !c.is_whitespace() {
                kata.push(c);
                continue;
            }
            if !kata.is_empty() {
                if std::mem::take(&mut self.bearer) && kata.len() >= 8 {
                    keluar.push_str(SENSOR);
                } else {
                    self.bearer = kata.eq_ignore_ascii_case("bearer");
                    if !skema_berbahaya(&kata) {
                        keluar.push_str(&sensor_kata(&buang_domain(&kata, &self.host)));
                    }
                }
                kata.clear();
            }
            keluar.push(c);
        }
        keluar.pop();
        keluar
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

const SENSOR: &str = "[...]";

/// Kata yang memuat skema URL yang bisa menjalankan kode (javascript:, vbscript:, data:, file:) dibuang utuh,
/// walau panel chat tidak pernah menjadikan teks tautan. "data:" di akhir kalimat ("the data:") tetap boleh.
fn skema_berbahaya(kata: &str) -> bool {
    let k = kata.to_ascii_lowercase();
    ["javascript:", "vbscript:", "data:", "file:"].iter().any(|skema| {
        k.match_indices(skema).any(|(j, _)| {
            let awal = k[..j].chars().next_back().is_none_or(|c| !c.is_ascii_alphanumeric());
            awal && k.len() > j + skema.len()
        })
    })
}
const SKEMA_DB: [&str; 8] = [
    "postgres://",
    "postgresql://",
    "mysql://",
    "mariadb://",
    "redis://",
    "rediss://",
    "mongodb://",
    "mongodb+srv://",
];

fn kelas_kunci(c: char) -> bool {
    c.is_ascii_alphanumeric() || "+/=_-".contains(c)
}

/// Deretan karakter yang tampak seperti rahasia: `sk-` + 16 karakter, kunci AWS `AKIA...`, hex 32+,
/// atau 32+ karakter base64 yang mencampur huruf besar, huruf kecil, dan angka. Slug URL dan kata
/// biasa tidak kena karena tidak mencampur ketiganya.
fn mirip_kunci(r: &str) -> bool {
    let sk = r.find("sk-").is_some_and(|i| {
        r[i + 3..]
            .chars()
            .take_while(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
            .count()
            >= 16
    });
    let aws = r.find("AKIA").is_some_and(|i| {
        r[i + 4..]
            .chars()
            .take_while(|c| c.is_ascii_uppercase() || c.is_ascii_digit())
            .count()
            >= 16
    });
    let panjang = r.chars().count() >= 32;
    let hex = panjang && r.chars().all(|c| c.is_ascii_hexdigit());
    let campur = panjang
        && r.chars().any(|c| c.is_ascii_uppercase())
        && r.chars().any(|c| c.is_ascii_lowercase())
        && r.chars().any(|c| c.is_ascii_digit());
    sk || aws || hex || campur
}

fn sensor_kata(kata: &str) -> String {
    let kecil = kata.to_ascii_lowercase();
    if let Some(i) = SKEMA_DB.iter().filter_map(|s| kecil.find(s)).min() {
        return format!("{}{SENSOR}", sensor_kata(&kata[..i]));
    }
    let mut keluar = String::with_capacity(kata.len());
    let mut deret = String::new();
    for c in kata.chars().chain(std::iter::once(' ')) {
        if kelas_kunci(c) {
            deret.push(c);
            continue;
        }
        if !deret.is_empty() {
            keluar.push_str(if mirip_kunci(&deret) { SENSOR } else { &deret });
            deret.clear();
        }
        keluar.push(c);
    }
    keluar.pop();
    keluar
}

const TLD: [&str; 20] = [
    "com", "net", "org", "io", "co", "id", "me", "xyz", "app", "dev", "ly", "info", "biz", "ru", "cn", "tk", "top", "site", "online",
    "example",
];
/// TLD negara dua huruf yang juga ekstensi berkas umum; "fakta.md" dan "Node.js" bukan domain.
const BUKAN_TLD: [&str; 12] = ["md", "js", "rs", "py", "sh", "ts", "cs", "rb", "kt", "ps", "hs", "ml"];

fn tld(label: &str) -> bool {
    let l = label.to_ascii_lowercase();
    TLD.contains(&l.as_str()) || (l.len() == 2 && l.bytes().all(|c| c.is_ascii_lowercase()) && !BUKAN_TLD.contains(&l.as_str()))
}

/// Host polos tanpa skema: `label.label.tld`, punycode `xn--`, atau IPv4.
fn mirip_host(h: &str) -> bool {
    let label: Vec<&str> = h.split('.').collect();
    if label.len() < 2 || label.iter().any(|l| l.is_empty() || l.starts_with('-') || l.ends_with('-')) {
        return false;
    }
    let ipv4 = label.len() == 4 && label.iter().all(|l| l.len() <= 3 && l.bytes().all(|c| c.is_ascii_digit()));
    let puny = label.iter().any(|l| l.to_ascii_lowercase().starts_with("xn--"));
    ipv4 || puny || tld(label[label.len() - 1])
}

/// Buang domain polos (dengan path-nya) yang tidak di daftar, dalam satu kata utuh. Domain sesudah
/// `@` (alamat surel) dibiarkan.
fn buang_domain(kata: &str, daftar: &[String]) -> String {
    let c: Vec<char> = kata.chars().collect();
    let mut keluar = String::with_capacity(kata.len());
    let mut i = 0;
    while i < c.len() {
        if !(c[i].is_ascii_alphanumeric() || c[i] == '-') {
            keluar.push(c[i]);
            i += 1;
            continue;
        }
        let mut j = i;
        while j < c.len() && (c[j].is_ascii_alphanumeric() || c[j] == '-' || c[j] == '.') {
            j += 1;
        }
        let mut akhir = j;
        while akhir > i && c[akhir - 1] == '.' {
            akhir -= 1;
        }
        let host: String = c[i..akhir].iter().collect::<String>().to_ascii_lowercase();
        let sesudah_at = i > 0 && c[i - 1] == '@';
        if !sesudah_at && mirip_host(&host) && !host_diizinkan(&host, daftar) {
            let mut k = akhir;
            if k < c.len() && c[k] == '/' {
                while k < c.len() && !"()[]{}<>\"'`".contains(c[k]) {
                    k += 1;
                }
            }
            i = k;
        } else {
            keluar.extend(&c[i..j]);
            i = j;
        }
    }
    keluar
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
        let host = host
            .rsplit_once(':')
            .map_or(host, |(h, port)| if port.bytes().all(|c| c.is_ascii_digit()) { h } else { host });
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
        ["farrez.dev", "farrez.vercel.app", "github.com", "linkedin.com", "wa.me"]
            .map(String::from)
            .to_vec()
    }

    fn alir(potong: &[&str]) -> (String, Saring) {
        let mut s = Saring::baru(host());
        let mut t: String = potong.iter().map(|p| s.dorong(p)).collect();
        t.push_str(&s.akhiri());
        (t, s)
    }

    #[test]
    fn skema_yang_menjalankan_kode_dibuang() {
        let (t, _) = alir(&[
            "See javas",
            "cript:alert(1) and DATA:text/html,x and (vbscript:msgbox) ok. The data: here",
        ]);
        assert!(!t.to_ascii_lowercase().contains("script:"), "{t}");
        assert!(!t.to_ascii_lowercase().contains("data:text"), "{t}");
        assert!(t.contains("The data: here"), "{t}");
        assert!(!skema_berbahaya("metadata:x"));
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
        assert_eq!(
            buang_url("lihat https://sub.linkedin.com:443/in/x!", &host()),
            "lihat https://sub.linkedin.com:443/in/x!"
        );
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
    fn kredensial_diganti_walau_terbelah() {
        let (t, _) = alir(&[
            "Kunci sk-proj-abc123DEF4",
            "56ghi789 dan postgres://user:pw@db.neon.tech/x?ssl=1 juga ",
            "Authorization: Bearer abcdefgh1234 serta AKIAIOSF",
            "ODNN7EXAMPLE lalu 0123456789abcdef0123456789abcdef dan ",
            "eyJhbGciOiJIUzI1NiJ9xYz012345678 selesai. redis://cache:6379 mysql://x",
        ]);
        for bocor in [
            "sk-proj",
            "56ghi",
            "user:pw",
            "neon",
            "abcdefgh1234",
            "AKIA",
            "EXAMPLE",
            "0123456789abcdef",
            "eyJ",
            "cache",
            "mysql",
        ] {
            assert!(!t.contains(bocor), "{bocor} lolos: {t}");
        }
        assert!(t.contains("Kunci [...] dan [...] juga"), "{t}");
        assert!(t.contains("Bearer [...]"), "{t}");
        assert!(t.contains("selesai."), "{t}");
    }

    #[test]
    fn kata_dan_tautan_biasa_tidak_disensor() {
        let teks = "Lihat https://github.com/farrez30/personal-portfolio-website-1 dan internationalization-localization-tooling, bearer of news, sk-ab, AKIA123.";
        let (t, _) = alir(&[teks]);
        assert_eq!(t, teks);
    }

    #[test]
    fn domain_polos_di_luar_daftar_dibuang_walau_terbelah() {
        let (t, _) = alir(&[
            "Coba evil.co",
            "m atau EVIL.example/log",
            "in, bit.ly/x9, xn--80ak6aa92e.com, 1.2.3.4/a dan sub.evil.co.uk. ",
            "Situsnya farrez.vercel.app/id dan www.linkedin.com/in/x, surel farrez@gmail.com.",
        ]);
        for buruk in ["evil", "EVIL", "login", "bit.ly", "xn--", "1.2.3.4"] {
            assert!(!t.contains(buruk), "{buruk} lolos: {t}");
        }
        assert!(t.contains("farrez.vercel.app/id"), "{t}");
        assert!(t.contains("www.linkedin.com/in/x"), "{t}");
        assert!(t.contains("farrez@gmail.com."), "domain surel dibiarkan: {t}");
    }

    #[test]
    fn prosa_berisi_titik_tidak_dianggap_domain() {
        let teks = "Pakai Node.js dan Next.js 16, e.g. versi v1.2 atau 3.5 kali, i.e. fakta.md, main.rs, app.py, run.sh, Ph.D. U.S. a.k.a. selesai.";
        let (t, _) = alir(&[teks]);
        assert_eq!(t, teks);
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
