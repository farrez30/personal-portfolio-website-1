//! API portofolio (ADR 0052, 0053): kode tamu bank gerak dan peristiwa pengunjung, di ayam-pod di
//! belakang Cloudflare Tunnel.

pub mod app;
pub mod bank;
pub mod batas;
pub mod config;
pub mod klien;
pub mod kode;
pub mod kunci;
pub mod pengunjung;

pub static MIGRASI: sqlx::migrate::Migrator = sqlx::migrate!("./migrations");
