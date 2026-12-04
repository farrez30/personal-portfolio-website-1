//! portofolio-api [layani]                 jalankan server
//! portofolio-api migrasi                  jalankan migrasi (DATABASE_URL milik role pemilik)
//! portofolio-api kode-bank buat --nama N [--sampai YYYY-MM-DD] [--catatan C]   kode dibaca dari stdin
//! portofolio-api kode-bank daftar
//! portofolio-api kode-bank cabut --id N

use std::io::Read;
use std::net::SocketAddr;
use std::process::ExitCode;
use std::time::Duration;

use portofolio_api::app::{self, Isi};
use portofolio_api::config::Config;
use portofolio_api::{MIGRASI, kode};
use sqlx::postgres::PgPoolOptions;
use time::macros::format_description;
use tracing_subscriber::EnvFilter;

fn opsi(args: &[String], nama: &str) -> Option<String> {
    args.iter().position(|a| a == nama).and_then(|i| args.get(i + 1)).cloned()
}

async fn kolam(url: &str, maks: u32) -> Result<sqlx::PgPool, String> {
    PgPoolOptions::new()
        .max_connections(maks)
        .acquire_timeout(Duration::from_secs(5))
        .idle_timeout(Duration::from_secs(240))
        .connect(url)
        .await
        .map_err(|e| format!("tidak bisa tersambung ke database: {e}"))
}

async fn layani() -> Result<(), String> {
    let cfg = Config::dari_env()?;
    tracing::info!(config = ?cfg, "mulai");
    if cfg.izubot.tanpa_turnstile && cfg.izubot.turnstile_rahasia.is_none() {
        tracing::warn!("IZUBOT_TANPA_TURNSTILE=1: sesi Izubot dibuat tanpa Turnstile, hanya untuk dev dan uji");
    }
    if cfg.izubot.llm_kunci.is_none() {
        tracing::warn!("IZUBOT_LLM_KUNCI kosong: Izubot hanya menjawab dari FAQ");
    }
    // connect_lazy: server tetap naik walau Neon sedang tidur atau putus; /health yang melaporkannya.
    let db = PgPoolOptions::new()
        .max_connections(cfg.db_maks_koneksi)
        .acquire_timeout(Duration::from_secs(5))
        .idle_timeout(Duration::from_secs(240))
        .connect_lazy(&cfg.database_url)
        .map_err(|e| format!("DATABASE_URL tidak bisa dibaca: {e}"))?;
    let alamat = cfg.alamat_dengar;
    let jendela = cfg.bank_jendela;
    let s = Isi::baru(db.clone(), cfg);

    tokio::spawn(async move {
        let mut t = tokio::time::interval(Duration::from_secs(3600));
        loop {
            t.tick().await;
            if let Err(e) = app::bersih(&db, jendela).await {
                tracing::warn!(galat = %e, "bersih-bersih gagal");
            }
        }
    });

    let pendengar = tokio::net::TcpListener::bind(alamat)
        .await
        .map_err(|e| format!("tidak bisa mendengar di {alamat}: {e}"))?;
    tracing::info!(%alamat, "mendengar");
    axum::serve(pendengar, app::router(s).into_make_service_with_connect_info::<SocketAddr>())
        .with_graceful_shutdown(berhenti())
        .await
        .map_err(|e| e.to_string())
}

async fn kode_bank(args: &[String]) -> Result<(), String> {
    let cfg = Config::dari_env()?;
    let db = kolam(&cfg.database_url, 1).await?;
    match args.first().map(String::as_str) {
        Some("buat") => {
            let nama = opsi(args, "--nama").filter(|n| !n.trim().is_empty()).ok_or("--nama wajib")?;
            let sampai = match opsi(args, "--sampai") {
                Some(t) => Some(
                    time::Date::parse(&t, format_description!("[year]-[month]-[day]"))
                        .map_err(|_| "--sampai harus YYYY-MM-DD")?
                        .midnight()
                        .assume_utc(),
                ),
                None => None,
            };
            let mut kode_polos = String::new();
            std::io::stdin().read_to_string(&mut kode_polos).map_err(|e| e.to_string())?;
            // PowerShell 5.1 menambah BOM dan CRLF saat mem-pipe; keduanya bukan bagian kode.
            let kode_polos = kode_polos.trim_start_matches('\u{feff}').trim();
            kode::layak(kode_polos)?;
            let k = portofolio_api::kunci::Kunci::dari_rahasia(&cfg.bank_kunci);
            let id = sqlx::query_scalar!(
                "insert into bank.kode (nama, sidik, kedaluwarsa, catatan) values ($1, $2, $3, $4) returning id",
                nama.trim(),
                kode::sidik(kode_polos, &k),
                sampai,
                opsi(args, "--catatan")
            )
            .fetch_one(&db)
            .await
            .map_err(|e| match e.as_database_error().and_then(|d| d.code()) {
                Some(c) if c == "23505" => "kode ini sudah dipakai orang lain, buat yang baru".to_string(),
                _ => format!("gagal menyimpan: {e}"),
            })?;
            println!("dibuat id={id} nama={}", nama.trim());
        }
        Some("daftar") => {
            for b in sqlx::query!("select id, nama, aktif, kedaluwarsa, terakhir_masuk from bank.kode order by id")
                .fetch_all(&db)
                .await
                .map_err(|e| e.to_string())?
            {
                println!(
                    "{}\t{}\taktif={}\tsampai={:?}\tterakhir={:?}",
                    b.id,
                    b.nama,
                    b.aktif,
                    b.kedaluwarsa.map(|d| d.date()),
                    b.terakhir_masuk
                );
            }
        }
        Some("cabut") => {
            let id: i64 = opsi(args, "--id").and_then(|v| v.parse().ok()).ok_or("--id wajib, angka")?;
            let n = sqlx::query!("update bank.kode set aktif = false where id = $1", id)
                .execute(&db)
                .await
                .map_err(|e| e.to_string())?
                .rows_affected();
            if n == 0 {
                return Err(format!("tidak ada kode dengan id {id}"));
            }
            println!("dicabut id={id}");
        }
        _ => return Err("pakai: kode-bank buat|daftar|cabut".into()),
    }
    Ok(())
}

#[tokio::main]
async fn main() -> ExitCode {
    tracing_subscriber::fmt()
        .json()
        .with_env_filter(EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info,sqlx=warn")))
        .with_current_span(false)
        .init();
    let args: Vec<String> = std::env::args().skip(1).collect();
    let hasil = match args.first().map(String::as_str) {
        None | Some("layani") => layani().await,
        Some("migrasi") => {
            async {
                let url = std::env::var("DATABASE_URL").map_err(|_| "DATABASE_URL belum diisi".to_string())?;
                let db = kolam(&url, 1).await?;
                MIGRASI.run(&db).await.map_err(|e| e.to_string())?;
                println!("migrasi selesai");
                Ok(())
            }
            .await
        }
        Some("kode-bank") => kode_bank(&args[1..]).await,
        Some(lain) => Err(format!("perintah tidak dikenal: {lain}")),
    };
    match hasil {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("galat: {e}");
            ExitCode::FAILURE
        }
    }
}

/// systemd menghentikan dengan SIGTERM; Ctrl+C untuk jalan lokal.
async fn berhenti() {
    #[cfg(unix)]
    {
        let mut term = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()).expect("pasang SIGTERM");
        tokio::select! { _ = term.recv() => {}, _ = tokio::signal::ctrl_c() => {} }
    }
    #[cfg(not(unix))]
    let _ = tokio::signal::ctrl_c().await;
    tracing::info!("berhenti");
}
