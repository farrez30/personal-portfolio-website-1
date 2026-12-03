-- Kode tamu katalog /bank (ADR 0028, dipindah dari koleksi Payload kode-bank). Kode polos tidak
-- pernah disimpan: hanya sidik HMAC-nya, dengan kunci BANK_KUNCI di env server.
create schema if not exists bank;

create table bank.kode (
  id             bigint generated always as identity primary key,
  nama           text not null check (length(nama) between 1 and 120),
  sidik          text not null unique check (sidik ~ '^[0-9a-f]{64}$'),
  aktif          boolean not null default true,
  kedaluwarsa    timestamptz,
  terakhir_masuk timestamptz,
  catatan        text,
  dibuat         timestamptz not null default now()
);

-- Percobaan salah per alamat (sidik HMAC dari IP, bukan IP polos). Disimpan di database, bukan di
-- memori, supaya restart tidak membuka kunci dan jendelanya sama untuk semua proses.
create table bank.percobaan (
  alamat text primary key,
  mulai  timestamptz not null,
  n      integer not null check (n > 0)
);
