//! /bank/masuk, /bank/sesi, /bank/keluar: kontrak sama dengan route Next lama (ADR 0028), supaya
//! zona bank-gerak tidak perlu berubah. Jawaban masuk dan keluar selalu pengalihan relatif, jadi form
//! biasa tanpa JavaScript tetap jalan dan Location tetap di domain situs saat diteruskan proxy.

use axum::Extension;
use axum::extract::{Form, State};
use axum::http::{HeaderMap, HeaderValue, StatusCode, header};
use axum::response::{IntoResponse, Response};
use serde::Deserialize;
use sqlx::PgPool;
use time::OffsetDateTime;

use crate::app::Status;
use crate::klien::{Klien, asal_diizinkan};
use crate::kode::{self, COOKIE_TAMU, UMUR_TIKET};
use crate::kunci::sama;

fn ke(jalur: &'static str) -> Response {
    (
        StatusCode::SEE_OTHER,
        [(header::LOCATION, jalur), (header::CACHE_CONTROL, "no-store")],
    )
        .into_response()
}

fn tolak_asal() -> Response {
    (StatusCode::FORBIDDEN, "Asal kiriman tidak dikenal.").into_response()
}

pub fn gangguan(e: sqlx::Error) -> Response {
    // Pesan galat sqlx tidak memuat sandi, tapi URL tetap tidak pernah dicetak.
    tracing::error!(galat = %e, "database");
    (
        StatusCode::SERVICE_UNAVAILABLE,
        [(header::RETRY_AFTER, "30")],
        "Layanan sedang tidak bisa dihubungi.",
    )
        .into_response()
}

fn cookie(isi: &str, umur: i64, aman: bool) -> HeaderValue {
    let aman = if aman { "; Secure" } else { "" };
    HeaderValue::from_str(&format!(
        "{COOKIE_TAMU}={isi}; Max-Age={umur}; Path=/; HttpOnly; SameSite=Lax{aman}"
    ))
    .expect("cookie hanya berisi base64url")
}

/// Tertahan bila dalam jendela yang sama sudah ada `batas` percobaan salah.
pub async fn tertahan(db: &PgPool, alamat: &str, batas: i32, jendela_detik: f64) -> sqlx::Result<bool> {
    let n = sqlx::query_scalar!(
        "select n from bank.percobaan where alamat = $1 and mulai > now() - make_interval(secs => $2)",
        alamat,
        jendela_detik
    )
    .fetch_optional(db)
    .await?;
    Ok(n.is_some_and(|n| n >= batas))
}

/// Catat satu percobaan salah dalam satu pernyataan, supaya dua tebakan bersamaan tidak saling menimpa.
pub async fn catat_gagal(db: &PgPool, alamat: &str, jendela_detik: f64) -> sqlx::Result<()> {
    sqlx::query!(
        "insert into bank.percobaan (alamat, mulai, n) values ($1, now(), 1)
         on conflict (alamat) do update set
           mulai = case when bank.percobaan.mulai <= now() - make_interval(secs => $2) then now() else bank.percobaan.mulai end,
           n     = case when bank.percobaan.mulai <= now() - make_interval(secs => $2) then 1 else bank.percobaan.n + 1 end",
        alamat,
        jendela_detik
    )
    .execute(db)
    .await?;
    Ok(())
}

#[derive(Deserialize)]
pub struct Masuk {
    kode: Option<String>,
}

pub async fn masuk(
    State(s): State<Status>,
    Extension(k): Extension<Klien>,
    h: HeaderMap,
    form: Result<Form<Masuk>, axum::extract::rejection::FormRejection>,
) -> Response {
    if !asal_diizinkan(&h, &k, &s.cfg.asal_diizinkan) {
        return tolak_asal();
    }
    let alamat = s.kunci.sidik_alamat(&k.alamat);
    let jendela = s.cfg.bank_jendela.as_secs_f64();
    match tertahan(&s.db, &alamat, s.cfg.bank_batas_gagal, jendela).await {
        Ok(true) => return ke("/bank/masuk?galat=tahan"),
        Ok(false) => {}
        Err(e) => return gangguan(e),
    }
    let kode = form.ok().and_then(|f| f.0.kode).unwrap_or_default();
    if kode.trim().is_empty() {
        return ke("/bank/masuk?galat=kosong");
    }

    let sidik = kode::sidik(&kode, &s.kunci);
    let baris = match sqlx::query!("select id, sidik, aktif, kedaluwarsa from bank.kode where sidik = $1", sidik)
        .fetch_optional(&s.db)
        .await
    {
        Ok(b) => b,
        Err(e) => return gangguan(e),
    };
    let kini = OffsetDateTime::now_utc();
    let cocok = baris.filter(|b| sama(b.sidik.as_bytes(), sidik.as_bytes()) && kode::berlaku(b.aktif, b.kedaluwarsa, kini));
    let Some(b) = cocok else {
        if let Err(e) = catat_gagal(&s.db, &alamat, jendela).await {
            return gangguan(e);
        }
        tracing::info!(hasil = "salah", "bank masuk");
        return ke("/bank/masuk?galat=salah");
    };

    if let Err(e) = sqlx::query!("update bank.kode set terakhir_masuk = now() where id = $1", b.id)
        .execute(&s.db)
        .await
    {
        return gangguan(e);
    }
    tracing::info!(hasil = "masuk", kode_id = b.id, "bank masuk");
    let mut r = ke("/bank");
    let tiket = kode::buat_tiket(b.id, kini.unix_timestamp(), &s.kunci);
    r.headers_mut()
        .insert(header::SET_COOKIE, cookie(&tiket, UMUR_TIKET, s.cfg.cookie_aman));
    r
}

fn baca_cookie<'a>(h: &'a HeaderMap, nama: &str) -> Option<&'a str> {
    h.get_all(header::COOKIE)
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|v| v.split(';'))
        .filter_map(|p| p.trim().split_once('='))
        .find(|(n, _)| *n == nama)
        .map(|(_, v)| v)
}

/// Ditanya server zona bank-gerak (lewat situs) dengan cookie pengunjung. Hanya menjawab peran dan
/// nama tamu; kode dicek ulang ke database tiap kali, jadi kode yang dicabut langsung mati.
pub async fn sesi(State(s): State<Status>, h: HeaderMap) -> Response {
    let jawab = |status, isi: serde_json::Value| (status, [(header::CACHE_CONTROL, "no-store")], axum::Json(isi)).into_response();
    let kini = OffsetDateTime::now_utc();
    if let Some(id) = baca_cookie(&h, COOKIE_TAMU).and_then(|t| kode::baca_tiket(t, &s.kunci, kini.unix_timestamp())) {
        match sqlx::query!("select nama, aktif, kedaluwarsa from bank.kode where id = $1", id)
            .fetch_optional(&s.db)
            .await
        {
            Ok(Some(b)) if kode::berlaku(b.aktif, b.kedaluwarsa, kini) => {
                return jawab(StatusCode::OK, serde_json::json!({ "peran": "tamu", "nama": b.nama }));
            }
            Ok(_) => {}
            Err(e) => return gangguan(e),
        }
    }
    jawab(StatusCode::UNAUTHORIZED, serde_json::json!({ "peran": null }))
}

pub async fn keluar(State(s): State<Status>, Extension(k): Extension<Klien>, h: HeaderMap) -> Response {
    if !asal_diizinkan(&h, &k, &s.cfg.asal_diizinkan) {
        return tolak_asal();
    }
    let mut r = ke("/bank/masuk");
    r.headers_mut().insert(header::SET_COOKIE, cookie("", 0, s.cfg.cookie_aman));
    r
}

#[cfg(test)]
mod uji {
    use super::*;

    #[test]
    fn cookie_dibaca_dari_beberapa_header_dan_nama_persis() {
        let mut h = HeaderMap::new();
        h.append(header::COOKIE, "a=1; bank-tamu-lama=x".parse().unwrap());
        h.append(header::COOKIE, "payload-token=y; bank-tamu=abc.def".parse().unwrap());
        assert_eq!(baca_cookie(&h, COOKIE_TAMU), Some("abc.def"));
        assert_eq!(baca_cookie(&HeaderMap::new(), COOKIE_TAMU), None);
    }

    #[test]
    fn cookie_tamu_httponly_lax_dan_secure_bila_diminta() {
        let c = cookie("t", 5, true);
        let c = c.to_str().unwrap();
        for bagian in ["bank-tamu=t", "Max-Age=5", "Path=/", "HttpOnly", "SameSite=Lax", "Secure"] {
            assert!(c.contains(bagian), "{c} tanpa {bagian}");
        }
        assert!(!cookie("t", 5, false).to_str().unwrap().contains("Secure"));
    }
}
