//! Peristiwa pengunjung (ADR 0046). Persetujuan dicek di server, bukan dipercaya dari klien: hanya
//! perangkat yang punya catatan persetujuan terakhir "diberikan" yang barisnya membawa id perangkat
//! dan sidik IP. Sec-GPC atau DNT dihormati sebagai penolakan.

use axum::Json;
use axum::extract::State;
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use rand::RngExt;
use serde::Deserialize;
use sqlx::PgPool;
use time::{Date, OffsetDateTime};
use uuid::Uuid;

use crate::app::Status;
use crate::bank::gangguan;
use crate::klien::Klien;
use crate::kunci::{hex, hmac};

pub const MAKS_PERISTIWA: usize = 20;

#[derive(Deserialize)]
pub struct Peristiwa {
    jenis: String,
    bagian: Option<String>,
    objek: Option<String>,
    durasi_ms: Option<i32>,
}

#[derive(Deserialize)]
pub struct Kiriman {
    perangkat: Option<Uuid>,
    #[serde(default)]
    persetujuan: bool,
    bahasa: Option<String>,
    peristiwa: Vec<Peristiwa>,
}

fn nama_sah(s: &str, maks: usize, garis_miring: bool) -> bool {
    !s.is_empty()
        && s.len() <= maks
        && s.bytes()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || b"_.:-".contains(&c) || (garis_miring && c == b'/'))
}

fn bahasa_sah(s: &str) -> bool {
    let b = s.as_bytes();
    match b.len() {
        2 => b.iter().all(u8::is_ascii_lowercase),
        5 => b[..2].iter().all(u8::is_ascii_lowercase) && b[2] == b'-' && b[3..].iter().all(u8::is_ascii_uppercase),
        _ => false,
    }
}

pub fn periksa(k: &Kiriman) -> Result<(), &'static str> {
    if k.peristiwa.is_empty() || k.peristiwa.len() > MAKS_PERISTIWA {
        return Err("peristiwa harus 1 sampai 20");
    }
    if k.bahasa.as_deref().is_some_and(|b| !bahasa_sah(b)) {
        return Err("bahasa tidak dikenal");
    }
    for p in &k.peristiwa {
        if !nama_sah(&p.jenis, 40, false) {
            return Err("jenis tidak sah");
        }
        if [&p.bagian, &p.objek].into_iter().flatten().any(|s| !nama_sah(s, 80, true)) {
            return Err("bagian atau objek tidak sah");
        }
        if p.durasi_ms.is_some_and(|d| !(0..=86_400_000).contains(&d)) {
            return Err("durasi di luar batas");
        }
    }
    Ok(())
}

/// Pengunjung menolak pelacakan lewat sinyal browser.
pub fn menolak(h: &HeaderMap) -> bool {
    ["sec-gpc", "dnt"].iter().any(|n| h.get(*n).is_some_and(|v| v.as_bytes() == b"1"))
}

fn negara(h: &HeaderMap) -> Option<String> {
    let v = h.get("cf-ipcountry")?.to_str().ok()?;
    (v.len() == 2 && v.bytes().all(|c| c.is_ascii_uppercase()) && v != "XX" && v != "T1").then(|| v.to_string())
}

/// Garam hari ini (UTC). Dibuat sekali per hari di database supaya semua proses memakai garam yang sama.
pub async fn garam(db: &PgPool, hari: Date) -> sqlx::Result<Vec<u8>> {
    let baru: [u8; 32] = rand::rng().random();
    sqlx::query!(
        "insert into pengunjung.garam (tanggal, garam) values ($1, $2) on conflict do nothing",
        hari,
        &baru[..]
    )
    .execute(db)
    .await?;
    sqlx::query_scalar!("select garam from pengunjung.garam where tanggal = $1", hari)
        .fetch_one(db)
        .await
}

async fn setuju(db: &PgPool, perangkat: Uuid) -> sqlx::Result<bool> {
    Ok(sqlx::query_scalar!(
        "select diberikan from pengunjung.persetujuan where perangkat = $1 order by waktu desc, id desc limit 1",
        perangkat
    )
    .fetch_optional(db)
    .await?
    .unwrap_or(false))
}

fn galat(pesan: &'static str) -> Response {
    (StatusCode::UNPROCESSABLE_ENTITY, Json(serde_json::json!({ "galat": pesan }))).into_response()
}

pub async fn catat(
    State(s): State<Status>,
    axum::Extension(k): axum::Extension<Klien>,
    h: HeaderMap,
    kiriman: Result<Json<Kiriman>, axum::extract::rejection::JsonRejection>,
) -> Response {
    let Ok(Json(kir)) = kiriman else {
        return galat("isi bukan JSON yang dikenal");
    };
    if let Err(p) = periksa(&kir) {
        return galat(p);
    }

    let mut perangkat = None;
    let mut alamat_sidik = None;
    if let Some(p) = kir.perangkat.filter(|_| kir.persetujuan && !menolak(&h)) {
        match setuju(&s.db, p).await {
            Ok(true) => {
                let hari = OffsetDateTime::now_utc().date();
                match garam(&s.db, hari).await {
                    Ok(g) => alamat_sidik = Some(hex(&hmac(&g, k.alamat.as_bytes()))[..32].to_string()),
                    Err(e) => return gangguan(e),
                }
                perangkat = Some(p);
            }
            Ok(false) => {}
            Err(e) => return gangguan(e),
        }
    }

    let n = kir.peristiwa.len();
    let (mut jenis, mut bagian, mut objek, mut durasi) = (
        Vec::with_capacity(n),
        Vec::with_capacity(n),
        Vec::with_capacity(n),
        Vec::with_capacity(n),
    );
    for p in kir.peristiwa {
        jenis.push(p.jenis);
        bagian.push(p.bagian);
        objek.push(p.objek);
        durasi.push(p.durasi_ms);
    }
    let hasil = sqlx::query!(
        "insert into pengunjung.peristiwa (perangkat, alamat_sidik, jenis, bagian, objek, durasi_ms, bahasa, negara)
         select $1, $2, j, b, o, d, $7, $8
         from unnest($3::text[], $4::text[], $5::text[], $6::int4[]) as t(j, b, o, d)",
        perangkat,
        alamat_sidik,
        &jenis,
        &bagian as &[Option<String>],
        &objek as &[Option<String>],
        &durasi as &[Option<i32>],
        kir.bahasa,
        negara(&h),
    )
    .execute(&s.db)
    .await;
    match hasil {
        Ok(_) => StatusCode::NO_CONTENT.into_response(),
        Err(e) => gangguan(e),
    }
}

#[derive(Deserialize)]
pub struct Persetujuan {
    perangkat: Uuid,
    diberikan: bool,
    versi: String,
}

pub async fn persetujuan(
    State(s): State<Status>,
    h: HeaderMap,
    kiriman: Result<Json<Persetujuan>, axum::extract::rejection::JsonRejection>,
) -> Response {
    let Ok(Json(p)) = kiriman else {
        return galat("isi bukan JSON yang dikenal");
    };
    if !nama_sah(&p.versi, 40, false) {
        return galat("versi tidak sah");
    }
    // GPC adalah penolakan yang sah menurut browsernya sendiri; "ya" dari halaman tidak menimpanya.
    let diberikan = p.diberikan && !menolak(&h);
    match sqlx::query!(
        "insert into pengunjung.persetujuan (perangkat, diberikan, versi) values ($1, $2, $3)",
        p.perangkat,
        diberikan,
        p.versi
    )
    .execute(&s.db)
    .await
    {
        Ok(_) => StatusCode::NO_CONTENT.into_response(),
        Err(e) => gangguan(e),
    }
}

#[derive(Deserialize)]
pub struct Hapus {
    perangkat: Uuid,
}

/// Hak hapus (UU PDP pasal 43-44): semua baris milik perangkat ini, termasuk catatan persetujuannya.
pub async fn hapus(State(s): State<Status>, kiriman: Result<Json<Hapus>, axum::extract::rejection::JsonRejection>) -> Response {
    let Ok(Json(p)) = kiriman else {
        return galat("isi bukan JSON yang dikenal");
    };
    let hasil: sqlx::Result<()> = async {
        let mut tx = s.db.begin().await?;
        sqlx::query!("delete from pengunjung.peristiwa where perangkat = $1", p.perangkat)
            .execute(&mut *tx)
            .await?;
        sqlx::query!("delete from pengunjung.persetujuan where perangkat = $1", p.perangkat)
            .execute(&mut *tx)
            .await?;
        tx.commit().await
    }
    .await;
    match hasil {
        Ok(()) => StatusCode::NO_CONTENT.into_response(),
        Err(e) => gangguan(e),
    }
}

#[cfg(test)]
mod uji {
    use super::*;

    fn kir(json: &str) -> Kiriman {
        serde_json::from_str(json).unwrap()
    }

    #[test]
    fn kiriman_sah_dan_batasnya() {
        assert!(periksa(&kir(r#"{"peristiwa":[{"jenis":"bagian_lihat","bagian":"hero","durasi_ms":0}]}"#)).is_ok());
        assert!(
            periksa(&kir(
                r#"{"bahasa":"pt-BR","peristiwa":[{"jenis":"klik","objek":"proyek/jeda","durasi_ms":86400000}]}"#
            ))
            .is_ok()
        );
        assert!(periksa(&kir(r#"{"peristiwa":[]}"#)).is_err(), "kosong");
        let dua_puluh_satu = format!(r#"{{"peristiwa":[{}]}}"#, vec![r#"{"jenis":"a"}"#; 21].join(","));
        assert!(periksa(&kir(&dua_puluh_satu)).is_err());
        let dua_puluh = format!(r#"{{"peristiwa":[{}]}}"#, vec![r#"{"jenis":"a"}"#; 20].join(","));
        assert!(periksa(&kir(&dua_puluh)).is_ok());
    }

    #[test]
    fn isi_bebas_ditolak_supaya_tidak_ada_data_pribadi_menyelinap() {
        for buruk in [
            r#"{"peristiwa":[{"jenis":"Klik"}]}"#,
            r#"{"peristiwa":[{"jenis":"a b"}]}"#,
            r#"{"peristiwa":[{"jenis":"a/b"}]}"#,
            r#"{"peristiwa":[{"jenis":"a","objek":"budi@contoh.id"}]}"#,
            r#"{"peristiwa":[{"jenis":"a","bagian":""}]}"#,
            r#"{"peristiwa":[{"jenis":"a","durasi_ms":-1}]}"#,
            r#"{"peristiwa":[{"jenis":"a","durasi_ms":86400001}]}"#,
            r#"{"bahasa":"indonesia","peristiwa":[{"jenis":"a"}]}"#,
            r#"{"bahasa":"ID","peristiwa":[{"jenis":"a"}]}"#,
        ] {
            assert!(periksa(&kir(buruk)).is_err(), "{buruk}");
        }
        assert!(periksa(&kir(&format!(r#"{{"peristiwa":[{{"jenis":"{}"}}]}}"#, "a".repeat(41)))).is_err());
    }

    #[test]
    fn gpc_dan_dnt_berarti_menolak() {
        let mut h = HeaderMap::new();
        assert!(!menolak(&h));
        h.insert("sec-gpc", "1".parse().unwrap());
        assert!(menolak(&h));
        let mut h = HeaderMap::new();
        h.insert("dnt", "0".parse().unwrap());
        assert!(!menolak(&h));
        h.insert("dnt", "1".parse().unwrap());
        assert!(menolak(&h));
    }

    #[test]
    fn negara_hanya_kode_dua_huruf_yang_nyata() {
        let n = |v: &'static str| {
            let mut h = HeaderMap::new();
            h.insert("cf-ipcountry", v.parse().unwrap());
            negara(&h)
        };
        assert_eq!(n("ID").as_deref(), Some("ID"));
        for buruk in ["XX", "T1", "id", "IDN", ""] {
            assert_eq!(n(buruk), None, "{buruk}");
        }
    }
}
