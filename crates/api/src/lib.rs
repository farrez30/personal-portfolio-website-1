//! API portofolio (ADR 0052, 0053): kode tamu bank gerak, peristiwa pengunjung, dan obrolan Izubot,
//! di ayam-pod di belakang Cloudflare Tunnel.

pub mod admin;
pub mod app;
pub mod bank;
pub mod batas;
pub mod config;
pub mod izubot;
pub mod klien;
pub mod kode;
pub mod kunci;
pub mod pengunjung;

pub static MIGRASI: sqlx::migrate::Migrator = sqlx::migrate!("./migrations");
