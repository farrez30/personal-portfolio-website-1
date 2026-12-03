-- Data pengunjung (ADR 0046). Interaksi dicatat sebagai peristiwa semantik. IP hanya disimpan
-- sebagai HMAC dengan garam harian yang dibuang setelah dua hari, jadi sidik dari hari berbeda
-- tidak bisa dicocokkan dan IP tidak bisa ditebak balik setelah garamnya hilang.
create schema if not exists pengunjung;

create table pengunjung.garam (
  tanggal date primary key,
  garam   bytea not null check (length(garam) = 32)
);

-- Catatan persetujuan (UU PDP pasal 22): perangkat adalah uuid acak dari browser, bukan identitas.
create table pengunjung.persetujuan (
  id        bigint generated always as identity primary key,
  perangkat uuid not null,
  diberikan boolean not null,
  versi     text not null check (length(versi) between 1 and 40),
  waktu     timestamptz not null default now()
);
create index on pengunjung.persetujuan (perangkat, waktu desc);

create table pengunjung.peristiwa (
  id           bigint generated always as identity primary key,
  waktu        timestamptz not null default now(),
  perangkat    uuid,
  alamat_sidik text,
  jenis        text not null,
  bagian       text,
  objek        text,
  durasi_ms    integer check (durasi_ms between 0 and 86400000),
  bahasa       text,
  negara       text,
  -- tanpa persetujuan, baris tidak boleh membawa apa pun yang bisa dihubungkan ke orang
  check (perangkat is not null or alamat_sidik is null)
);
create index on pengunjung.peristiwa (waktu);
create index on pengunjung.peristiwa (perangkat) where perangkat is not null;
