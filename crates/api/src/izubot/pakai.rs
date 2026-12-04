//! /izubot/pemakaian untuk halaman Agent OS (ADR 0048): angka per hari selama 7 hari (UTC, hari
//! ini terakhir) dan keadaan sekarang. Hanya angka; tidak ada teks pesan, nama, atau sidik.

use std::collections::BTreeMap;

use axum::Json;
use axum::extract::State;
use axum::http::{HeaderMap, StatusCode, header};
use axum::response::{IntoResponse, Response};
use serde_json::{Map, Value, json};
use time::format_description::well_known::Rfc3339;

use crate::app::Status;
use crate::kunci::sama;

fn usd(mikro: i64) -> f64 {
    mikro as f64 / 1_000_000.0
}

pub async fn pemakaian(State(s): State<Status>, h: HeaderMap) -> Response {
    let Some(kunci) = s.cfg.izubot.pemakaian_kunci.as_deref() else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let dikirim = h
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.strip_prefix("Bearer "))
        .map(str::trim)
        .unwrap_or("");
    if !sama(dikirim.as_bytes(), kunci) {
        return (StatusCode::UNAUTHORIZED, [(header::WWW_AUTHENTICATE, "Bearer")]).into_response();
    }
    match hitung(&s).await {
        Ok(v) => ([(header::CACHE_CONTROL, "no-store")], Json(v)).into_response(),
        Err(e) => {
            tracing::error!(galat = %e, "pemakaian izubot");
            (StatusCode::SERVICE_UNAVAILABLE, Json(json!({ "galat": "layanan" }))).into_response()
        }
    }
}

async fn hitung(s: &Status) -> sqlx::Result<Value> {
    let db = &s.db;
    let k = &s.cfg.izubot;
    let mut hari: BTreeMap<time::Date, Map<String, Value>> = BTreeMap::new();
    let hari_ini = sqlx::query_scalar!(r#"select (now() at time zone 'utc')::date as "d!""#)
        .fetch_one(db)
        .await?;
    for i in (0..7).rev() {
        let d = hari_ini - time::Duration::days(i);
        let mut m = Map::new();
        m.insert("tanggal".into(), json!(d.to_string()));
        for kunci in ["perangkat_unik", "alamat_unik", "sesi_baru", "pesan", "token_masuk", "token_keluar"] {
            m.insert(kunci.into(), json!(0));
        }
        m.insert("per_tingkat".into(), json!({ "0": 0, "1": 0, "2": 0, "3": 0 }));
        m.insert("biaya_usd".into(), json!(0.0));
        m.insert("ms_p50".into(), Value::Null);
        m.insert("ms_p95".into(), Value::Null);
        m.insert("galat".into(), json!({}));
        m.insert("tolak".into(), json!({}));
        hari.insert(d, m);
    }
    let awal = hari_ini - time::Duration::days(6);

    for b in sqlx::query!(
        r#"select (dibuat at time zone 'utc')::date as "d!", count(distinct perangkat) as "perangkat!",
             count(distinct alamat_sidik) as "alamat!", count(*) as "sesi!"
           from pengunjung.izubot_sesi where (dibuat at time zone 'utc')::date >= $1 group by 1"#,
        awal
    )
    .fetch_all(db)
    .await?
    {
        if let Some(m) = hari.get_mut(&b.d) {
            m.insert("perangkat_unik".into(), json!(b.perangkat));
            m.insert("alamat_unik".into(), json!(b.alamat));
            m.insert("sesi_baru".into(), json!(b.sesi));
        }
    }

    for b in sqlx::query!(
        r#"select (waktu at time zone 'utc')::date as "d!",
             count(*) filter (where peran = 'tamu') as "pesan!",
             count(*) filter (where peran = 'izubot' and tingkat = 0) as "t0!",
             count(*) filter (where peran = 'izubot' and tingkat = 1) as "t1!",
             count(*) filter (where peran = 'izubot' and tingkat = 2) as "t2!",
             count(*) filter (where peran = 'izubot' and tingkat = 3) as "t3!",
             coalesce(sum(token_masuk), 0)::int8 as "masuk!", coalesce(sum(token_keluar), 0)::int8 as "keluar!",
             coalesce(sum(biaya_mikro), 0)::int8 as "biaya!",
             percentile_cont(0.5) within group (order by ms) filter (where peran = 'izubot') as p50,
             percentile_cont(0.95) within group (order by ms) filter (where peran = 'izubot') as p95
           from pengunjung.izubot_pesan where (waktu at time zone 'utc')::date >= $1 group by 1"#,
        awal
    )
    .fetch_all(db)
    .await?
    {
        if let Some(m) = hari.get_mut(&b.d) {
            m.insert("pesan".into(), json!(b.pesan));
            m.insert("per_tingkat".into(), json!({ "0": b.t0, "1": b.t1, "2": b.t2, "3": b.t3 }));
            m.insert("token_masuk".into(), json!(b.masuk));
            m.insert("token_keluar".into(), json!(b.keluar));
            m.insert("biaya_usd".into(), json!(usd(b.biaya)));
            m.insert("ms_p50".into(), json!(b.p50.map(f64::round)));
            m.insert("ms_p95".into(), json!(b.p95.map(f64::round)));
        }
    }

    for b in sqlx::query!(
        r#"select (waktu at time zone 'utc')::date as "d!", galat as "galat!", count(*) as "n!"
           from pengunjung.izubot_pesan where galat is not null and (waktu at time zone 'utc')::date >= $1 group by 1, 2"#,
        awal
    )
    .fetch_all(db)
    .await?
    {
        if let Some(Value::Object(g)) = hari.get_mut(&b.d).and_then(|m| m.get_mut("galat")) {
            g.insert(b.galat, json!(b.n));
        }
    }

    for b in sqlx::query!(
        r#"select (waktu at time zone 'utc')::date as "d!", alasan, count(*) as "n!"
           from pengunjung.izubot_tolak where (waktu at time zone 'utc')::date >= $1 group by 1, 2"#,
        awal
    )
    .fetch_all(db)
    .await?
    {
        if let Some(Value::Object(t)) = hari.get_mut(&b.d).and_then(|m| m.get_mut("tolak")) {
            t.insert(b.alasan, json!(b.n));
        }
    }

    let kini = sqlx::query!(
        r#"select count(*) as "tersimpan!",
             count(*) filter (where terakhir > now() - interval '30 minutes' and jumlah_pesan > 0) as "aktif!",
             coalesce(sum(dipadatkan_kali), 0)::int8 as "padat!"
           from pengunjung.izubot_sesi where kedaluwarsa > now()"#
    )
    .fetch_one(db)
    .await?;
    let padat_terakhir: Vec<String> = sqlx::query_scalar!(
        r#"select dipadatkan_pada as "t!" from pengunjung.izubot_sesi
           where dipadatkan_pada is not null order by dipadatkan_pada desc limit 5"#
    )
    .fetch_all(db)
    .await?
    .into_iter()
    .filter_map(|t| t.format(&Rfc3339).ok())
    .collect();
    let biaya = sqlx::query!(
        r#"select coalesce(sum(terpakai_mikro) filter (where tanggal >= date_trunc('month', now() at time zone 'utc')::date), 0)::int8 as "bulan!",
             coalesce(sum(terpakai_mikro) filter (where tanggal = (now() at time zone 'utc')::date), 0)::int8 as "hari_ini!"
           from pengunjung.izubot_biaya"#
    )
    .fetch_one(db)
    .await?;

    let hari: Vec<Value> = hari.into_values().map(Value::Object).collect();
    Ok(json!({
        "hari_ini": hari.last(),
        "hari": hari,
        "kini": {
            "sesi_tersimpan": kini.tersimpan,
            "sesi_aktif": kini.aktif,
            "pemadatan": { "jumlah": kini.padat, "terakhir": padat_terakhir },
            "biaya_bulan_usd": usd(biaya.bulan),
            "anggaran_bulan_usd": k.anggaran_bulan_usd,
            "terpakai_hari_ini_usd": usd(biaya.hari_ini),
            "plafon_harian_usd": usd(k.plafon_harian_mikro),
            "serentak_batas": k.serentak,
            "serentak_jalan": k.serentak - s.izubot.gerbang.available_permits(),
        },
    }))
}
