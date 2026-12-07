# portofolio-api

API Rust di ayam-pod (ADR 0052, 0060): kode tamu bank gerak, peristiwa pengunjung, dan obrolan Izubot.
Mendengar di localhost saja, di belakang Cloudflare Tunnel. Pasang dan isi env lewat `deploy/pasang.sh`.

## Env

Wajib: `DATABASE_URL`, `BANK_KUNCI` (base64, minimal 32 byte). Sisanya opsional.

| Env | Bawaan | Keterangan |
| --- | --- | --- |
| `PROXY_KUNCI` | kosong | rahasia bersama dengan server situs; hanya permintaan yang membawanya boleh menyebut `x-klien-ip` |
| `ASAL_DIIZINKAN` | kosong | origin untuk CORS `/pengunjung/*` dan cek asal `/bank/*` |
| `ALAMAT_DENGAR` | `127.0.0.1:8787` | |
| `COOKIE_AMAN`, `BANK_BATAS_GAGAL`, `BANK_JENDELA_DETIK`, `DB_MAKS_KONEKSI` | `true`, 10, 900, 5 | |

### Izubot (`/izubot/*`)

| Env | Bawaan | Keterangan |
| --- | --- | --- |
| `TURNSTILE_RAHASIA` | kosong | secret key Cloudflare Turnstile. Kosong berarti semua sesi baru ditolak (503) |
| `IZUBOT_TANPA_TURNSTILE` | kosong | `1` = sesi dibuat tanpa Turnstile. Hanya dev dan uji; server mencatat peringatan saat mulai |
| `TURNSTILE_URL` | `https://challenges.cloudflare.com` | diganti hanya untuk uji |
| `IZUBOT_LLM_URL` | `http://127.0.0.1:4000` | gateway LiteLLM (OpenAI-compatible) |
| `IZUBOT_LLM_KUNCI` | kosong | kunci bot di LiteLLM. Kosong berarti hanya jawaban FAQ (tingkat 0 dan 1) |
| `IZUBOT_MODEL_MURAH` / `IZUBOT_MODEL_KUAT` | `cepat` / `gemini` | nama model di LiteLLM untuk tingkat 2 dan 3 |
| `IZUBOT_MAX_TOKEN` | 400 | `max_tokens` per panggilan |
| `IZUBOT_KNN_AMBANG` | 0.62 | kemiripan minimum tingkat 1 (0 sampai 1) |
| `IZUBOT_PLAFON_HARIAN_USD` | 0.16 | plafon biaya LLM per hari UTC, gagal tertutup |
| `IZUBOT_ANGGARAN_BULAN_USD` | 5 | hanya ditampilkan di `/izubot/pemakaian` |
| `IZUBOT_HARGA` | `cepat=0.15:0.60,gemini=0.50:3.00` | USD per juta token masuk:keluar; model tak dikenal dihitung termahal |
| `IZUBOT_SERENTAK` | 4 | panggilan LLM bersamaan; lebih dari itu langsung dijawab "sibuk" |
| `IZUBOT_HOST_TAMBAHAN` | kosong | host tambahan (koma) yang boleh muncul di tautan jawaban, selain farrez.vercel.app, github.com, linkedin.com, wa.me |
| `PEMAKAIAN_KUNCI` | kosong | Bearer untuk `GET /izubot/pemakaian` (minimal 32 karakter). Kosong berarti 404 |

### Proxy admin Sveltia (`/auth`, `/api/v3/*`, `/api/graphql`)

Login Google dan token GitHub App untuk `/admin` di situs (ADR 0051). Semua opsional; tanpa satu pun `ADMIN_*`
rute-rutenya menjawab 503, terisi sebagian membuat server menolak naik. Cara kerja, kebijakan, dan panduan
membuat klien Google dan GitHub App: `docs/admin-proxy.md`. Mengisi env: `scripts/cms/admin-env.ps1`.

| Env | Keterangan |
| --- | --- |
| `ADMIN_EMAIL` | email Google yang boleh masuk, dipisah koma |
| `ADMIN_GOOGLE_ID`, `ADMIN_GOOGLE_RAHASIA` | klien OAuth Google (project berstatus Testing) |
| `ADMIN_SESI_KUNCI` | minimal 32 karakter; mengganti nilainya mencabut semua sesi |
| `ADMIN_ASAL_API` | alamat https publik API ini, tanpa jalur; Google mengembalikan editor ke `<ini>/auth/google/callback` |
| `ADMIN_ASAL_SITUS` | alamat https situs; satu-satunya asal CORS dan tujuan `postMessage` token |
| `ADMIN_GH_APP_ID`, `ADMIN_GH_INSTALASI_ID` | angka |
| `ADMIN_GH_KUNCI` / `ADMIN_GH_KUNCI_BERKAS` | PEM kunci privat app (satu baris dengan `\n`) atau jalur berkasnya |
| `ADMIN_REPO`, `ADMIN_CABANG`, `ADMIN_JALUR` | bawaan `farrez30/personal-portfolio-website-1`, `master`, `web/content/,public/assets/unggahan/` |

Uji proxy tidak butuh database: `cargo test -p portofolio-api --lib --test admin`.

Data FAQ dan fakta publik untuk prompt ada di `izubot/faq.json` dan `izubot/fakta.md`, dibaca saat kompilasi.

## Uji

```sh
docker run -d --name api-uji -e POSTGRES_USER=uji -e POSTGRES_PASSWORD=uji -e POSTGRES_DB=api_dev -p 127.0.0.1:55442:5432 postgres:17
for f in api/migrations/*.sql; do psql postgres://uji:uji@127.0.0.1:55442/api_dev -q -f "$f"; done
DATABASE_URL=postgres://uji:uji@127.0.0.1:55442/api_dev cargo test --workspace
DATABASE_URL=... cargo sqlx prepare --workspace -- --all-targets   # sesudah mengubah query
```

## Red-team live

`bash scripts/izubot-merah.sh` dari PC: instance sementara di ayam-pod (`deploy/uji-merah.sh`, port 8788, kunci uji
Turnstile, env dan plafon produksi), terowongan SSH, lalu promptfoo dengan `tests/promptfoo/live.yaml` (serangan
sungguhan ke model asli). Tidak jalan di CI karena memakai kunci LLM dan biaya sungguhan.

