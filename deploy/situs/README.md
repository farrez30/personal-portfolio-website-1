# Situs di ayam-pod

Situs Next.js jalan di ayam-pod sebagai `output: "standalone"` (ADR 0063). Build dikerjakan di PC lewat Docker, server hanya menerima hasilnya. Sejak 7 Des 2026 farrez.dev dan www dilayani dari sini lewat named tunnel `portofolio`; proyek Vercel dibiarkan sebagai cadangan untuk rollback DNS.

## Susunan di server

| Jalur | Isi |
| --- | --- |
| `~/portofolio-web/node` | Node v24.23.0 dari nodejs.org, dicek dengan SHASUMS256 |
| `~/portofolio-web/rilis/<tanggal>-<sha>` | tiga rilis terakhir |
| `~/portofolio-web/kini` | symlink ke rilis aktif |
| `~/.config/portofolio-web/env` | env runtime (600) |
| `portofolio-web.service` | unit systemd user, `127.0.0.1:3210`, MemoryMax 900M |

Isi env:
- `DATABASE_URI` dari Neon `farrez-portfolio`;
- `PAYLOAD_SECRET` dibuat di server, berbeda dari Vercel;
- `BANK_API_ASAL` berisi `http://127.0.0.1:8787` (API di mesin yang sama);
- `BANK_API_KUNCI` disalin dari `PROXY_KUNCI` milik API.

`GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` untuk masuk admin lewat Google. Redirect URI terdaftar: `https://farrez.dev/api/google/balik`. Hanya email yang ada di koleksi `users` yang diberi sesi.

## Perintah

Dari Git Bash di akar repo:

```bash
deploy/situs/kirim.sh --env      # kirim DATABASE_URI dari Neon ke server, tanpa dicetak
deploy/situs/kirim.sh            # build origin/master, kirim, pasang, cek /id 200
deploy/situs/kirim.sh HEAD       # build commit yang sedang di-checkout
BANGUN_DI=server TURNSTILE_SITE_KEY=<kunci situs> deploy/situs/kirim.sh HEAD   # build di server saat PC tidak bisa
```

Di server:

```bash
bash ~/portofolio-web/pasang.sh uji mulai      # quick tunnel trycloudflare ke situs, cetak alamatnya
bash ~/portofolio-web/pasang.sh uji berhenti
```

## Pengaman

- **Env build masuk lewat secret mount BuildKit,** jadi tidak tersimpan di layer. Isinya:
  - `NEXT_PUBLIC_*` dari `.env` checkout utama;
  - `DATABASE_URI`, supaya halaman statis dirender dari CMS;
  - `PAYLOAD_SECRET` sekali pakai.
- **`kirim.sh` menolak hasil build** yang memuat berkas `.env*` atau sandi database.
- **`pasang.sh pasang` hanya mengganti symlink.** Kalau `/id` tidak menjawab 200 dalam 40 detik, symlink dikembalikan ke rilis lama.
- **Build tidak menjalankan migrasi.** Migrasi tetap lewat `npm run cms:migrasi`.

## Belum

- Aturan Cloudflare sudah terpasang; isinya di `cloudflare/` (cache, redirect www, WAF, batas laju). Memasang ulang butuh token API (dashboard API ditolak 403 untuk skrip): `PUT /zones/<zone>/rulesets/phases/<fase>/entrypoint` dengan fase `http_request_cache_settings`, `http_request_dynamic_redirect`, `http_request_firewall_custom`, `http_ratelimit`. Paket gratis hanya satu aturan batas laju dengan period 10 detik.
- Setelah mengubah DNS, cek MX Hostinger masih dua (mx1 prioritas 5, mx2 prioritas 10).
- Uji lewat quick tunnel tidak sama dengan produksi: tanpa CDN, tanpa WAF, dan alamatnya berganti.
