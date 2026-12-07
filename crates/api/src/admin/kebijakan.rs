//! Apa saja yang boleh diteruskan ke GitHub. Token instalasi bisa lebih luas daripada yang dibutuhkan
//! editor, jadi proxy sendiri membatasi: satu repo, satu cabang, hanya folder konten, hanya operasi
//! yang dipakai Sveltia. Semua keputusan di sini murni (tanpa jaringan) supaya mudah dites.

use serde_json::{Map, Value, json};

pub struct Kebijakan {
    pub owner: String,
    pub repo: String,
    pub cabang: String,
    /// Awalan folder yang boleh ditulis, contoh `web/content/`.
    pub jalur: Vec<String>,
}

pub struct Editor<'a> {
    pub nama: &'a str,
    pub email: &'a str,
}

fn sama_huruf(a: &str, b: &str) -> bool {
    a.eq_ignore_ascii_case(b)
}

// ---------------------------------------------------------------- REST

/// `rest` = jalur sesudah `/api/v3/`, belum didekode. Hanya baca: Sveltia 5.3.0 menyimpan lewat GraphQL.
pub fn periksa_rest(k: &Kebijakan, metode: &str, rest: &str) -> Result<(), &'static str> {
    let rendah = rest.to_ascii_lowercase();
    if rendah.contains("%2e") || rendah.contains("%2f") || rendah.contains("%5c") || rendah.contains("%00") || rest.contains('\\') {
        return Err("jalur memuat karakter berbahaya");
    }
    let bagian: Vec<&str> = rest.split('/').collect();
    if bagian.iter().any(|b| b.is_empty() || *b == "." || *b == "..") {
        return Err("jalur tidak rapi");
    }
    if bagian.len() < 3 || bagian[0] != "repos" || !sama_huruf(bagian[1], &k.owner) || !sama_huruf(bagian[2], &k.repo) {
        return Err("bukan repo yang diizinkan");
    }
    if !matches!(metode, "GET" | "HEAD") {
        return Err("hanya baca lewat REST; penulisan lewat GraphQL");
    }
    match bagian.get(3).copied() {
        None => Ok(()),
        Some("branches" | "commits" | "compare" | "contents" | "git") => Ok(()),
        Some(_) => Err("bagian repo ini tidak diizinkan"),
    }
}

// ---------------------------------------------------------------- GraphQL: pemindai

#[derive(Debug, PartialEq)]
enum T {
    Nama(String),
    Teks(String),
    Var(String),
    P(char),
    Lain,
}

fn pindai(q: &str) -> Result<Vec<T>, &'static str> {
    let b: Vec<char> = q.chars().collect();
    let mut i = 0;
    let mut t = Vec::new();
    while i < b.len() {
        let c = b[i];
        match c {
            ' ' | '\t' | '\r' | '\n' | ',' | '\u{feff}' => i += 1,
            '#' => {
                while i < b.len() && b[i] != '\n' {
                    i += 1;
                }
            }
            '"' => {
                let mut s = String::new();
                if b[i..].starts_with(&['"', '"', '"']) {
                    i += 3;
                    loop {
                        if i >= b.len() {
                            return Err("teks blok tidak ditutup");
                        }
                        if b[i..].starts_with(&['\\', '"', '"', '"']) {
                            s.push_str("\"\"\"");
                            i += 4;
                        } else if b[i..].starts_with(&['"', '"', '"']) {
                            i += 3;
                            break;
                        } else {
                            s.push(b[i]);
                            i += 1;
                        }
                    }
                } else {
                    i += 1;
                    loop {
                        match b.get(i) {
                            None | Some('\n') => return Err("teks tidak ditutup"),
                            Some('"') => {
                                i += 1;
                                break;
                            }
                            Some('\\') => {
                                // Hanya dua escape yang dikenali; sisanya tidak dipakai Sveltia dan ditolak.
                                match b.get(i + 1) {
                                    Some('"') => s.push('"'),
                                    Some('\\') => s.push('\\'),
                                    _ => return Err("escape teks tidak dikenal"),
                                }
                                i += 2;
                            }
                            Some(&c) => {
                                s.push(c);
                                i += 1;
                            }
                        }
                    }
                }
                t.push(T::Teks(s));
            }
            '$' | '_' | 'a'..='z' | 'A'..='Z' => {
                let var = c == '$';
                if var {
                    i += 1;
                }
                let mulai = i;
                while i < b.len() && (b[i] == '_' || b[i].is_ascii_alphanumeric()) {
                    i += 1;
                }
                if i == mulai {
                    return Err("nama kosong");
                }
                let n: String = b[mulai..i].iter().collect();
                t.push(if var { T::Var(n) } else { T::Nama(n) });
            }
            '-' | '0'..='9' => {
                while i < b.len() && (b[i] == '-' || b[i] == '+' || b[i] == '.' || b[i] == 'e' || b[i] == 'E' || b[i].is_ascii_digit()) {
                    i += 1;
                }
                t.push(T::Lain);
            }
            '.' => {
                if b[i..].starts_with(&['.', '.', '.']) {
                    i += 3;
                    t.push(T::P('~'));
                } else {
                    return Err("titik tunggal");
                }
            }
            '!' | '&' | '(' | ')' | ':' | '=' | '@' | '[' | ']' | '{' | '|' | '}' => {
                i += 1;
                t.push(T::P(c));
            }
            _ => return Err("karakter tidak dikenal"),
        }
    }
    Ok(t)
}

#[derive(Debug)]
enum Nilai {
    Var(String),
    Teks(String),
    Lain,
}

#[derive(Debug)]
struct Medan {
    nama: String,
    arg: Vec<(String, Nilai)>,
}

#[derive(PartialEq, Debug)]
enum Jenis {
    Query,
    Mutation,
}

/// Satu operasi, tanpa fragmen: jenisnya dan medan tingkat pertama beserta argumennya.
fn bedah(t: &[T]) -> Result<(Jenis, Vec<Medan>), &'static str> {
    let mut i = 0;
    let jenis = match t.first() {
        Some(T::Nama(n)) if n == "query" => Jenis::Query,
        Some(T::Nama(n)) if n == "mutation" => Jenis::Mutation,
        Some(T::P('{')) => Jenis::Query,
        _ => return Err("bukan query atau mutation"),
    };
    // Lewati kepala operasi (nama, definisi variabel) sampai `{` pembuka isi.
    let mut kurung = 0i32;
    while i < t.len() {
        match &t[i] {
            T::P('(' | '[') => kurung += 1,
            T::P(')' | ']') => kurung -= 1,
            T::P('@') if kurung == 0 => return Err("direktif pada operasi tidak diizinkan"),
            T::P('{') if kurung == 0 => break,
            _ => {}
        }
        if kurung < 0 {
            return Err("kurung tidak seimbang");
        }
        i += 1;
    }
    if i >= t.len() {
        return Err("operasi tanpa isi");
    }
    let mut dalam = 0i32; // kedalaman { } di luar kurung
    let mut nest = 0i32; // kedalaman ( ) [ ]
    let mut medan: Vec<Medan> = Vec::new();
    let mut selesai = false;
    while i < t.len() {
        if selesai {
            return Err("lebih dari satu definisi");
        }
        match &t[i] {
            T::P('{') if nest == 0 => dalam += 1,
            T::P('}') if nest == 0 => {
                dalam -= 1;
                if dalam < 0 {
                    return Err("kurung kurawal tidak seimbang");
                }
                if dalam == 0 {
                    selesai = true;
                }
            }
            T::P('(' | '[') => nest += 1,
            T::P(')' | ']') => {
                nest -= 1;
                if nest < 0 {
                    return Err("kurung tidak seimbang");
                }
            }
            T::P('~') if dalam == 1 && nest == 0 => return Err("spread di tingkat pertama tidak diizinkan"),
            T::P('@') if dalam == 1 && nest == 0 => return Err("direktif di tingkat pertama tidak diizinkan"),
            T::Nama(n) if dalam == 1 && nest == 0 => {
                // `alias: nama`: yang dihitung nama aslinya.
                let nama = if t.get(i + 1) == Some(&T::P(':')) {
                    match t.get(i + 2) {
                        Some(T::Nama(asli)) => {
                            i += 2;
                            asli.clone()
                        }
                        _ => return Err("alias tanpa nama medan"),
                    }
                } else {
                    n.clone()
                };
                medan.push(Medan { nama, arg: Vec::new() });
            }
            T::Nama(a) if dalam == 1 && nest == 1 && t.get(i + 1) == Some(&T::P(':')) => {
                let nilai = match t.get(i + 2) {
                    Some(T::Var(v)) => Nilai::Var(v.clone()),
                    Some(T::Teks(s)) => Nilai::Teks(s.clone()),
                    _ => Nilai::Lain,
                };
                if let Some(m) = medan.last_mut() {
                    m.arg.push((a.clone(), nilai));
                }
            }
            _ => {}
        }
        i += 1;
    }
    if dalam != 0 || nest != 0 || !selesai {
        return Err("kurung tidak seimbang");
    }
    Ok((jenis, medan))
}

fn nilai_arg(m: &Medan, nama: &str, vars: &Map<String, Value>) -> Option<String> {
    match &m.arg.iter().find(|(n, _)| n == nama)?.1 {
        Nilai::Teks(s) => Some(s.clone()),
        Nilai::Var(v) => vars.get(v)?.as_str().map(str::to_string),
        Nilai::Lain => None,
    }
}

// ---------------------------------------------------------------- GraphQL: kebijakan

fn jalur_boleh(k: &Kebijakan, p: &str) -> bool {
    !p.is_empty()
        && !p.starts_with('/')
        && !p.contains('\\')
        && !p.contains('\0')
        && p.split('/').all(|s| !s.is_empty() && s != "." && s != "..")
        && k.jalur.iter().any(|a| p.starts_with(a.as_str()))
}

fn bersih_nama(n: &str, email: &str) -> String {
    let s: String = n.chars().filter(|c| !c.is_control() && !matches!(c, '<' | '>')).collect();
    let s = s.trim();
    if s.is_empty() {
        email.split('@').next().unwrap_or("editor").to_string()
    } else {
        s.chars().take(80).collect()
    }
}

/// Buang baris trailer `Co-authored-by:` buatan klien: atribusi hanya boleh datang dari proxy.
fn tanpa_trailer(s: &str) -> String {
    s.lines()
        .filter(|l| !l.trim_start().to_ascii_lowercase().starts_with("co-authored-by:"))
        .collect::<Vec<_>>()
        .join("\n")
        .trim_end()
        .to_string()
}

const KUNCI_INPUT: [&str; 5] = ["branch", "message", "fileChanges", "expectedHeadOid", "clientMutationId"];

fn periksa_commit(k: &Kebijakan, e: &Editor, vars: &mut Map<String, Value>, nama_var: &str) -> Result<(), &'static str> {
    let input = vars
        .get_mut(nama_var)
        .and_then(Value::as_object_mut)
        .ok_or("variabel input tidak ada")?;
    if input.keys().any(|n| !KUNCI_INPUT.contains(&n.as_str())) {
        return Err("kolom input tidak dikenal");
    }
    let cabang = input.get("branch").and_then(Value::as_object).ok_or("tanpa cabang")?;
    let nama_repo = cabang
        .get("repositoryNameWithOwner")
        .and_then(Value::as_str)
        .ok_or("tanpa nama repo")?;
    if !sama_huruf(nama_repo, &format!("{}/{}", k.owner, k.repo)) {
        return Err("repo commit bukan yang diizinkan");
    }
    if cabang.get("branchName").and_then(Value::as_str) != Some(k.cabang.as_str()) {
        return Err("cabang commit bukan yang diizinkan");
    }
    if let Some(fc) = input.get("fileChanges") {
        let fc = fc.as_object().ok_or("fileChanges bukan objek")?;
        for (kolom, daftar) in fc {
            if kolom != "additions" && kolom != "deletions" {
                return Err("kolom fileChanges tidak dikenal");
            }
            for berkas in daftar.as_array().ok_or("daftar berkas bukan larik")? {
                let p = berkas.get("path").and_then(Value::as_str).ok_or("berkas tanpa jalur")?;
                if !jalur_boleh(k, p) {
                    return Err("jalur berkas di luar folder konten");
                }
            }
        }
    }
    let pesan = input
        .get_mut("message")
        .and_then(Value::as_object_mut)
        .ok_or("tanpa pesan commit")?;
    let judul = tanpa_trailer(pesan.get("headline").and_then(Value::as_str).ok_or("tanpa judul commit")?);
    let isi = tanpa_trailer(pesan.get("body").and_then(Value::as_str).unwrap_or(""));
    let trailer = format!("Co-authored-by: {} <{}>", bersih_nama(e.nama, e.email), e.email);
    pesan.insert("headline".into(), Value::String(judul));
    pesan.insert(
        "body".into(),
        Value::String(if isi.is_empty() { trailer } else { format!("{isi}\n\n{trailer}") }),
    );
    Ok(())
}

/// Memeriksa satu permintaan GraphQL dari editor dan mengembalikan badan yang boleh dikirim ke GitHub
/// (pada commit, dengan trailer penulis). Selain `query`, `variables`, dan `operationName`, kolom dibuang.
pub fn periksa_graphql(k: &Kebijakan, e: &Editor, badan: &[u8]) -> Result<Vec<u8>, &'static str> {
    let j: Value = serde_json::from_slice(badan).map_err(|_| "badan bukan JSON")?;
    let query = j.get("query").and_then(Value::as_str).ok_or("tanpa query")?;
    let mut vars = match j.get("variables") {
        None | Some(Value::Null) => Map::new(),
        Some(Value::Object(m)) => m.clone(),
        Some(_) => return Err("variables bukan objek"),
    };
    let (jenis, medan) = bedah(&pindai(query)?)?;
    if medan.is_empty() {
        return Err("operasi tanpa medan");
    }
    match jenis {
        Jenis::Query => {
            for m in &medan {
                if m.nama != "repository" {
                    return Err("query hanya boleh membaca repository");
                }
                let (o, n) = (nilai_arg(m, "owner", &vars), nilai_arg(m, "name", &vars));
                match (o, n) {
                    (Some(o), Some(n)) if sama_huruf(&o, &k.owner) && sama_huruf(&n, &k.repo) => {}
                    _ => return Err("query ke repo yang tidak diizinkan"),
                }
            }
        }
        Jenis::Mutation => {
            let [m] = medan.as_slice() else {
                return Err("mutation hanya boleh satu medan");
            };
            if m.nama != "createCommitOnBranch" {
                return Err("mutation selain commit tidak diizinkan");
            }
            let Some((_, Nilai::Var(v))) = m.arg.iter().find(|(n, _)| n == "input") else {
                return Err("input commit harus lewat variabel");
            };
            periksa_commit(k, e, &mut vars, v)?;
        }
    }
    let mut keluar = json!({ "query": query, "variables": vars });
    if let Some(op) = j.get("operationName").and_then(Value::as_str) {
        keluar["operationName"] = json!(op);
    }
    Ok(serde_json::to_vec(&keluar).expect("JSON selalu bisa ditulis"))
}

#[cfg(test)]
mod uji {
    use super::*;

    fn k() -> Kebijakan {
        Kebijakan {
            owner: "farrez30".into(),
            repo: "situs".into(),
            cabang: "master".into(),
            jalur: vec!["web/content/".into(), "public/assets/unggahan/".into()],
        }
    }
    fn ed() -> Editor<'static> {
        Editor {
            nama: "Farrez Al Hakim",
            email: "farrez@example.test",
        }
    }

    // ---- REST
    #[test]
    fn rest_yang_sah() {
        for (m, p) in [
            ("GET", "repos/farrez30/situs"),
            ("GET", "repos/Farrez30/SITUS"),
            ("HEAD", "repos/farrez30/situs/branches/master"),
            ("GET", "repos/farrez30/situs/contents/web/content/situs.json"),
            ("GET", "repos/farrez30/situs/git/trees/master"),
            ("GET", "repos/farrez30/situs/compare/a...b"),
            ("GET", "repos/farrez30/situs/commits"),
        ] {
            assert_eq!(periksa_rest(&k(), m, p), Ok(()), "{m} {p}");
        }
    }

    #[test]
    fn rest_yang_ditolak() {
        for (m, p) in [
            ("GET", "repos/orang/situs"),
            ("GET", "repos/farrez30/lain"),
            ("GET", "repos/farrez30"),
            ("GET", "user/repos"),
            ("GET", "orgs/x/repos"),
            ("GET", "repos/farrez30/situs/hooks"),
            ("GET", "repos/farrez30/situs/actions/secrets"),
            ("GET", "repos/farrez30/situs/collaborators"),
            ("GET", "repos/farrez30/situs/../../orang/x"),
            ("GET", "repos/farrez30/situs/%2e%2e/x"),
            ("GET", "repos/farrez30/situs/%2E%2e/x"),
            ("GET", "repos/farrez30/situs/contents/%2e%2e/%2e%2e/x"),
            ("GET", "repos/farrez30/situs/git/trees/%2e"),
            ("GET", "repos/farrez30/situs/contents/a%2Fb"),
            ("GET", "repos/farrez30/situs/contents/a%5cb"),
            ("GET", "repos/farrez30/situs/contents/a\\b"),
            ("GET", "repos/farrez30/situs//contents"),
            ("GET", "repos/farrez30/situs/contents/%00"),
            ("GET", "repos/farrez30/situs/contents/./x"),
            ("POST", "repos/farrez30/situs/git/blobs"),
            ("PATCH", "repos/farrez30/situs/git/refs/heads/master"),
            ("PUT", "repos/farrez30/situs/contents/web/content/x.json"),
            ("DELETE", "repos/farrez30/situs"),
            ("POST", "repos/farrez30/situs/dispatches"),
            ("", "repos/farrez30/situs"),
        ] {
            assert!(periksa_rest(&k(), m, p).is_err(), "{m} {p}");
        }
    }

    // ---- GraphQL
    fn commit(vars: Value) -> Vec<u8> {
        serde_json::to_vec(&json!({
            "query": "mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid } } }",
            "variables": vars
        }))
        .unwrap()
    }
    fn input_sah() -> Value {
        json!({ "input": {
            "branch": { "repositoryNameWithOwner": "farrez30/situs", "branchName": "master" },
            "message": { "headline": "Update web/content/situs.json" },
            "expectedHeadOid": "abc",
            "fileChanges": { "additions": [{ "path": "web/content/situs.json", "contents": "e30=" }],
                              "deletions": [{ "path": "public/assets/unggahan/lama.png" }] }
        }})
    }
    fn baca(b: Vec<u8>) -> Value {
        serde_json::from_slice(&b).unwrap()
    }

    #[test]
    fn commit_sah_diberi_trailer_penulis() {
        let j = baca(periksa_graphql(&k(), &ed(), &commit(input_sah())).unwrap());
        let m = &j["variables"]["input"]["message"];
        assert_eq!(m["headline"], "Update web/content/situs.json");
        assert_eq!(m["body"], "Co-authored-by: Farrez Al Hakim <farrez@example.test>");
        assert_eq!(
            j["variables"]["input"]["fileChanges"]["additions"][0]["contents"], "e30=",
            "isi tidak diubah"
        );
    }

    #[test]
    fn trailer_buatan_klien_dibuang_dan_isi_pesan_dipertahankan() {
        let mut v = input_sah();
        v["input"]["message"]["headline"] = json!("Judul\nCo-authored-by: Palsu <palsu@x.y>");
        v["input"]["message"]["body"] = json!("Catatan saya\n\nco-authored-by: Orang Lain <o@l.n>\n  Co-Authored-By: Lagi <l@g.i>");
        let j = baca(periksa_graphql(&k(), &ed(), &commit(v)).unwrap());
        let m = &j["variables"]["input"]["message"];
        assert_eq!(m["headline"], "Judul");
        assert_eq!(m["body"], "Catatan saya\n\nCo-authored-by: Farrez Al Hakim <farrez@example.test>");
    }

    #[test]
    fn nama_editor_dibersihkan() {
        let e = Editor {
            nama: "A <b>\nC\u{7}",
            email: "a@b.c",
        };
        let j = baca(periksa_graphql(&k(), &e, &commit(input_sah())).unwrap());
        assert_eq!(j["variables"]["input"]["message"]["body"], "Co-authored-by: A bC <a@b.c>");
        let kosong = Editor {
            nama: " <> ",
            email: "farrez@x.y",
        };
        let j = baca(periksa_graphql(&k(), &kosong, &commit(input_sah())).unwrap());
        assert_eq!(j["variables"]["input"]["message"]["body"], "Co-authored-by: farrez <farrez@x.y>");
    }

    #[test]
    fn commit_ke_tempat_lain_ditolak() {
        let ditolak = |f: &dyn Fn(&mut Value)| {
            let mut v = input_sah();
            f(&mut v);
            periksa_graphql(&k(), &ed(), &commit(v)).is_err()
        };
        assert!(ditolak(&|v| v["input"]["branch"]["branchName"] = json!("main")));
        assert!(ditolak(&|v| v["input"]["branch"]["branchName"] = json!("MASTER")));
        assert!(ditolak(&|v| v["input"]["branch"]["repositoryNameWithOwner"] = json!("orang/situs")));
        assert!(ditolak(&|v| v["input"]["branch"] = json!({ "id": "R_123" })));
        assert!(ditolak(
            &|v| v["input"]["fileChanges"]["additions"][0]["path"] = json!(".github/workflows/x.yml")
        ));
        assert!(ditolak(
            &|v| v["input"]["fileChanges"]["additions"][0]["path"] = json!("web/content/../../app/x.js")
        ));
        assert!(ditolak(
            &|v| v["input"]["fileChanges"]["additions"][0]["path"] = json!("/web/content/x.json")
        ));
        assert!(ditolak(
            &|v| v["input"]["fileChanges"]["additions"][0]["path"] = json!("web/contentx/x.json")
        ));
        assert!(ditolak(
            &|v| v["input"]["fileChanges"]["additions"][0]["path"] = json!("web/content//x.json")
        ));
        assert!(ditolak(
            &|v| v["input"]["fileChanges"]["deletions"][0]["path"] = json!("package.json")
        ));
        assert!(ditolak(
            &|v| v["input"]["fileChanges"]["additions"][0] = json!({ "contents": "e30=" })
        ));
        assert!(ditolak(&|v| v["input"]["fileChanges"]["perubahan"] = json!([])));
        assert!(ditolak(&|v| v["input"]["tambahan"] = json!(1)));
        assert!(ditolak(&|v| {
            v["input"].as_object_mut().unwrap().remove("message");
        }));
        assert!(ditolak(&|v| v["input"]["message"] = json!({ "body": "tanpa judul" })));
        assert!(ditolak(&|v| v["input"] = json!("bukan objek")));
    }

    #[test]
    fn mutation_lain_atau_berlapis_ditolak() {
        let q = |s: &str| serde_json::to_vec(&json!({ "query": s, "variables": input_sah() })).unwrap();
        for s in [
            "mutation($input: DeleteRefInput!) { deleteRef(input: $input) { clientMutationId } }",
            "mutation($input: X!) { x: deleteRef(input: $input) { clientMutationId } }",
            "mutation($input: X!) { a: createCommitOnBranch(input: $input) { commit { oid } } b: deleteRef(input: $input) { clientMutationId } }",
            "mutation($input: X!) { createCommitOnBranch(input: $input) { commit { oid } } deleteRef(input: $input) { clientMutationId } }",
            "mutation { createCommitOnBranch(input: { branch: { repositoryNameWithOwner: \"farrez30/situs\", branchName: \"master\" } }) { commit { oid } } }",
            "mutation($input: X!) { ... on Mutation { deleteRef(input: $input) { clientMutationId } } }",
            "mutation($input: X!) @include(if: true) { createCommitOnBranch(input: $input) { commit { oid } } }",
            "mutation($input: X!) { createCommitOnBranch(input: $input) { commit { oid } } } mutation M { deleteRef(input: $input) { clientMutationId } }",
            "mutation($input: X!) { createCommitOnBranch(input: $input) { commit { oid } } } fragment F on Q { viewer { login } }",
            "subscription { x }",
            "fragment F on Query { viewer { login } }",
            "{ viewer { login } }",
            "query { viewer { login } }",
            "query($o: String!, $n: String!) { repository(owner: $o, name: $n) { id } viewer { login } }",
            "query($o: String!, $n: String!) { repository(owner: $o, name: $n) { id } ...F }",
            "query { node(id: \"x\") { id } }",
            "",
            "{",
            "query { repository(owner: \"farrez30\", name: \"situs\") { id }",
            "query { repository(owner: \"farrez30\", name: \"situs\") { id } } }",
            "mutation { ` }",
        ] {
            assert!(periksa_graphql(&k(), &ed(), &q(s)).is_err(), "{s}");
        }
    }

    #[test]
    fn kata_mutation_di_komentar_atau_teks_tidak_menipu() {
        let q = |s: &str, v: Value| serde_json::to_vec(&json!({ "query": s, "variables": v })).unwrap();
        // komentar yang menyebut createCommitOnBranch tidak membuat deleteRef lolos
        let s = "# createCommitOnBranch\nmutation($input: X!) { deleteRef(input: $input) { clientMutationId } }";
        assert!(periksa_graphql(&k(), &ed(), &q(s, input_sah())).is_err());
        // "mutation" di dalam teks bukan operasi; ini query sah ke repo sendiri
        let s = "query($o: String!, $n: String!) { repository(owner: $o, name: $n) { object(expression: \"mutation { deleteRef }\") { oid } } }";
        let v = json!({ "o": "farrez30", "n": "situs" });
        assert!(periksa_graphql(&k(), &ed(), &q(s, v)).is_ok());
    }

    #[test]
    fn query_ke_repo_sendiri_lolos_dengan_alias_dan_fragmen_inline() {
        let q = |s: &str, v: Value| serde_json::to_vec(&json!({ "query": s, "variables": v })).unwrap();
        let v = json!({ "owner": "farrez30", "repo": "situs", "branch": "master" });
        let s = "query($owner: String!, $repo: String!, $branch: String!) { head: repository(owner: $owner, name: $repo) { ref(qualifiedName: $branch) { target { ... on Commit { oid } } } } }";
        let hasil = baca(periksa_graphql(&k(), &ed(), &q(s, v.clone())).unwrap());
        assert_eq!(hasil["variables"], v, "query tidak diubah");
        let literal = "{ repository(owner: \"Farrez30\", name: \"situs\") { id } }";
        assert!(periksa_graphql(&k(), &ed(), &q(literal, json!({}))).is_ok());
    }

    #[test]
    fn query_ke_repo_lain_atau_variabel_tak_jelas_ditolak() {
        let q = |s: &str, v: Value| serde_json::to_vec(&json!({ "query": s, "variables": v })).unwrap();
        let s = "query($owner: String!, $repo: String!) { repository(owner: $owner, name: $repo) { id } }";
        for v in [
            json!({ "owner": "orang", "repo": "situs" }),
            json!({ "owner": "farrez30", "repo": "lain" }),
            json!({ "owner": "farrez30" }),
            json!({ "owner": 1, "repo": "situs" }),
            json!({ "owner": ["farrez30"], "repo": "situs" }),
        ] {
            assert!(periksa_graphql(&k(), &ed(), &q(s, v.clone())).is_err(), "{v}");
        }
        assert!(
            periksa_graphql(
                &k(),
                &ed(),
                &q("{ repository(owner: \"orang\", name: \"situs\") { id } }", json!({}))
            )
            .is_err()
        );
        // alias tidak menyembunyikan repo kedua
        let dua = "query($owner: String!, $repo: String!) { a: repository(owner: $owner, name: $repo) { id } b: repository(owner: \"orang\", name: \"x\") { id } }";
        assert!(periksa_graphql(&k(), &ed(), &q(dua, json!({ "owner": "farrez30", "repo": "situs" }))).is_err());
        // objek sebagai nilai argumen tidak bisa diurai, jadi ditolak
        assert!(periksa_graphql(&k(), &ed(), &q("{ repository(owner: {a: 1}, name: \"situs\") { id } }", json!({}))).is_err());
    }

    #[test]
    fn badan_buruk_ditolak_dan_kolom_asing_dibuang() {
        for b in [
            &b"bukan json"[..],
            b"[]",
            b"{}",
            br#"{"query": 1}"#,
            br#"{"query": "{ repository(owner:\"farrez30\", name:\"situs\"){id} }", "variables": [1]}"#,
        ] {
            assert!(periksa_graphql(&k(), &ed(), b).is_err());
        }
        let b = br#"{"query": "{ repository(owner:\"farrez30\", name:\"situs\"){id} }", "operationName": "Q", "extensions": {"x": 1}, "variables": null}"#;
        let j = baca(periksa_graphql(&k(), &ed(), b).unwrap());
        assert!(j.get("extensions").is_none());
        assert_eq!(j["operationName"], "Q");
    }

    #[test]
    fn pemindai_menolak_karakter_aneh() {
        for s in [
            "query { a } \u{0}",
            "query { a; }",
            "query { a . b }",
            "query { \"belum ditutup }",
            "query { \"a\\x\" }",
        ] {
            assert!(pindai(s).is_err(), "{s:?}");
        }
    }
}
