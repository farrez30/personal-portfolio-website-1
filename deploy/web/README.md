# Situs SvelteKit di ayam-pod

`web/` jalan di ayam-pod dengan adapter-node, berdampingan dengan Next (`deploy/situs/`). Keputusan dan alasan: ADR 0066.
Rencana dan status irisan: `docs/tulis-ulang.md` (irisan 7).

## Susunan di server

| | Next (lama) | SvelteKit (baru) |
| --- | --- | --- |
| Port | `127.0.0.1:3210` | `127.0.0.1:3211` |
| Unit | `portofolio-web.service` | `portofolio-svelte.service` |
| Rilis | `~/portofolio-web/rilis/<tanggal>-<sha>`, link `kini` | `~/portofolio-svelte/rilis/...`, link `kini` |
| Env | `~/.config/portofolio-web/env` | `~/.config/portofolio-svelte/env` |
| Node | `~/portofolio-web/node` (v24.23.0), dipakai bersama | sama |

Env SvelteKit (600, tidak pernah dicetak): `BANK_API_ASAL` (`http://127.0.0.1:8787`), `BANK_API_KUNCI` (disalin dari env Next),
`ADMIN_API_ASAL` (alamat proxy login CMS, belum ada), dan `INDEKS=1` hanya saat jadi alamat resmi. Tanpa `INDEKS=1`, header
dan meta `noindex` ikut di semua halaman. Alamat publik dibaca dari `Host` dan `X-Forwarded-Proto` yang diteruskan tunnel
(`HOST_HEADER`, `PROTOCOL_HEADER` di unit), jadi hostname uji dan produksi memakai build yang sama.

Build-nya `ADAPTER=node vite build` di PC (sekitar 10 detik). Hasilnya JavaScript murni yang membundel dependensi servernya,
jadi server tidak menjalankan `npm install` dan tidak ada `node_modules` di rilis.

## Perintah

Dari Git Bash di akar repo:

```bash
deploy/web/kirim.sh --skrip            # kirim pasang.sh dan unit
printf 'INDEKS=1\n' | deploy/web/kirim.sh --env    # isi env (tanpa dicetak); BANK_API_* otomatis
deploy/web/kirim.sh HEAD               # build ref, kirim (sekitar 100 MB), pasang di :3211, cek /en dan /id
bash deploy/web/pasang.test.sh         # uji logika pengganti port terhadap config produksi sebenarnya
```

Di server (`~/portofolio-svelte/pasang.sh`):

```bash
pasang.sh status                 # siapa melayani apa, rilis aktif, sehat atau tidak
pasang.sh uji siapkan            # sekali: tunnel portofolio-uji + DNS uji.farrez.dev + unit (tidak menyentuh tunnel produksi)
pasang.sh uji mulai|berhenti
pasang.sh alih svelte uji        # uji.farrez.dev -> SvelteKit
pasang.sh alih next uji          # uji.farrez.dev -> Next (latihan rollback)
IZIN_PROD=ya pasang.sh alih svelte prod   # cut-over: farrez.dev dan www -> SvelteKit. Hanya setelah Farrez bilang ya.
IZIN_PROD=ya pasang.sh alih next prod     # ROLLBACK, satu perintah
```

`alih` memeriksa dulu bahwa tujuan menjawab 200, mengganti hanya port di bawah hostname yang dipilih (api.farrez.dev tidak
tersentuh), memvalidasi config baru, menyalin yang lama ke `config.yml.sebelum`, restart tunnel, lalu membuktikan dari
alamat publik bahwa yang menjawab memang kerangka yang dituju (jejak `_app/immutable` untuk Svelte, `_next/static` untuk
Next). Bila bukti tidak muncul dalam sekitar 20 detik, config lama dikembalikan.

## Siapa melayani apa saat cut-over

- `farrez.dev`, `www`: SvelteKit. `api.farrez.dev`: Rust, tidak berubah.
- `/api/izubot/*`, `/api/bank/*`, `/lab/<zona>`, `/bank`, `/v5`, bahasa lama: route dan hooks SvelteKit.
- `/admin`: Sveltia lewat `ADMIN_API_ASAL`; Payload `/admin` hanya ada di Next dan berhenti menjawab di farrez.dev.
- Next tetap jalan di `:3210` tanpa rute publik. Untuk membuka Payload sesaat: `alih next uji`.

## Rollback bila produksi sudah dipindah

1. `IZIN_PROD=ya bash ~/portofolio-svelte/pasang.sh alih next prod` (sekitar 10 detik, dibuktikan dari alamat publik).
2. Bila skrip tidak bisa dipakai: edit port di `~/.cloudflared/config.yml` (dua baris: `farrez.dev` dan `www.farrez.dev`
   ke `3210`), lalu `systemctl --user restart portofolio-cf`. Cadangan config terakhir: `config.yml.sebelum`.
3. Bila server mati: rollback DNS seperti di ADR 0063 (apex A 64.29.17.1 DNS only, www CNAME ke Vercel).

## Sisa yang disengaja

- Hostname uji meninggalkan satu CNAME proksi `uji.farrez.dev`; menghapusnya lewat dashboard Cloudflare (cloudflared tidak
  bisa menghapus DNS). Setelah tunnel dihapus, alamat itu menjawab galat 1033.
- Aturan Cloudflare (cache, WAF, batas laju) berlaku per zona, jadi hostname uji dan produksi diperlakukan sama.
