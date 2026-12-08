# Proxy admin Sveltia: cara kerja dan panduan pemasangan

Kode: `crates/api/src/admin/`. Tes: `crates/api/tests/admin.rs` dan tes unit di modul. Keputusan: ADR 0051.
Skrip pengisi env: `scripts/cms/admin-env.ps1`.

## Cara kerjanya, satu paragraf

Sveltia (halaman `/admin` di situs) mengira ia bicara dengan GitHub Enterprise yang beralamat di proxy ini.
Editor menekan Masuk, popup membuka `GET /auth`, proxy mengalihkan ke Google, Google mengembalikan editor ke
`/auth/google/callback`, proxy memeriksa email dan menyerahkan token sesi buatannya ke Sveltia lewat
`postMessage` (hanya ke asal situs). Setelahnya Sveltia memanggil `/api/v3/*` dan `/api/graphql` dengan token
sesi itu. Proxy menukarnya dengan token instalasi GitHub App yang hanya ada di server, memeriksa kebijakan, lalu
meneruskan ke api.github.com. Token GitHub tidak pernah sampai ke browser.

| Rute | Fungsi |
| --- | --- |
| `GET /auth` | mulai login: state, nonce, dan PKCE dibuat, dititipkan di cookie bertanda tangan (10 menit), pengalihan ke Google |
| `GET /auth/google/callback` | cek cookie dan state, tukar kode, cek id_token, lalu halaman popup yang menyerahkan token sesi |
| `GET /api/v3/user` | profil sintetis (GitHub App tidak bisa memanggil `/user`) |
| `/api/v3/*` | REST, hanya baca, hanya repo ini |
| `POST /api/graphql` | query baca ke repo ini, dan satu mutation: `createCommitOnBranch` |

## Yang dijaga proxy

- Login hanya untuk email di `ADMIN_EMAIL`, dengan `email_verified`, audiens, penerbit, kedaluwarsa, dan nonce yang cocok.
  Daftar email dicek ulang di setiap permintaan, jadi mencabut email berlaku seketika.
- Sesi 12 jam, bertanda tangan HMAC, tanpa penyimpanan. Mengganti `ADMIN_SESI_KUNCI` mencabut semua sesi.
- Satu repo (`ADMIN_REPO`), satu cabang (`ADMIN_CABANG`). Commit hanya boleh menyentuh `ADMIN_JALUR`
  (bawaan `web/content/` dan `public/assets/unggahan/`); `.github/`, kode, dan `package.json` ditolak.
- REST hanya GET dan HEAD, hanya `repos/<pemilik>/<repo>` dan sub-jalur `branches`, `commits`, `compare`,
  `contents`, `git`. Jalur dengan `..`, `%2e`, `%2f`, `%5c`, `\`, atau `//` ditolak sebelum menyentuh GitHub.
- GraphQL dibaca dengan pemindai kecil (komentar dan teks di dalam query tidak bisa menipu): satu operasi,
  tanpa fragmen di tingkat atas. Query hanya boleh `repository(owner, name)` milik repo ini. Mutation hanya
  `createCommitOnBranch` dengan `input` lewat variabel, kolom dikenal saja, cabang dan repo cocok.
- Penulis commit: GitHub mengisi penulis dengan bot app, jadi proxy menambah baris
  `Co-authored-by: Nama <email>` di badan pesan. Baris `Co-authored-by` buatan klien dibuang lebih dulu.
- Header yang diteruskan hanya `Accept` dan `If-None-Match`. Cookie, `Origin`, `Referer`, dan `X-Forwarded-*`
  tidak ikut. Versi API GitHub ditetapkan proxy.
- `GET repos/<o>/<r>`: `permissions` ditetapkan proxy (pull, triage, push true; admin, maintain false). Token instalasi
  mengirim kelimanya `false` (dicek langsung ke GitHub, 8 Des 2026), dan Sveltia memakai `pull` dan `push` untuk
  memutuskan boleh membaca dan menyimpan; tanpa ini editor berhenti di "tidak punya akses repo". Editor sudah lolos
  login dan kebijakan satu repo di proxy.
- CORS hanya untuk `ADMIN_ASAL_SITUS`; cookie hanya dipakai di `/auth` (HttpOnly, SameSite=Lax, Secure).

## Env di server (`~/.config/portofolio-api/env`)

Tanpa satu pun `ADMIN_*`, semua rute admin menjawab 503. Terisi sebagian membuat server menolak naik, dengan
daftar yang belum ada.

| Env | Isi | Rahasia |
| --- | --- | --- |
| `ADMIN_EMAIL` | email Google yang boleh masuk, dipisah koma | tidak |
| `ADMIN_GOOGLE_ID` / `ADMIN_GOOGLE_RAHASIA` | Client ID dan Client secret dari Google | rahasia: yang kedua |
| `ADMIN_SESI_KUNCI` | acak, minimal 32 karakter; dibuat skrip | ya |
| `ADMIN_ASAL_API` | alamat https publik API ini, tanpa jalur (harus sama dengan `ADMIN_API_ASAL` di situs) | tidak |
| `ADMIN_ASAL_SITUS` | alamat https situs, mis. `https://farrez.dev` | tidak |
| `ADMIN_GH_APP_ID` / `ADMIN_GH_INSTALASI_ID` | angka dari GitHub | tidak |
| `ADMIN_GH_KUNCI_BERKAS` | jalur berkas PEM (mode 600). Pakai ini di server. `ADMIN_GH_KUNCI` (isi PEM satu baris) hanya aman bila env dibaca langsung, bukan lewat systemd `EnvironmentFile`, yang memakan `\n` sehingga kunci rusak dan API crash-loop | ya |
| `ADMIN_REPO`, `ADMIN_CABANG`, `ADMIN_JALUR` | opsional; bawaan `farrez30/personal-portfolio-website-1`, `master`, dua folder konten | tidak |

Di situs SvelteKit: `ADMIN_API_ASAL` = nilai `ADMIN_ASAL_API`.

## Prasyarat yang menentukan

**Alamat API yang stabil.** Google hanya mau mengembalikan editor ke alamat yang didaftarkan, dan alamat quick
tunnel berubah tiap layanannya restart (ADR 0060). Sebelum login bisa dipakai, API perlu hostname tetap, mis.
`api.farrez.dev` lewat tunnel bernama yang menunjuk ke `127.0.0.1:8787`. Itu bagian pemindahan farrez.dev dan
bukan bagian proxy ini.

## Bagian yang butuh tangan Farrez

Belum diverifikasi di layar asli (butuh login Farrez); disusun dari dokumentasi Google dan GitHub. Bila nama
tombol berbeda, geser mengikuti maknanya.

### 1. Klien OAuth Google (project berstatus Testing)

Buka console.cloud.google.com, pilih project *Test Login*, menu **Google Auth Platform** (atau APIs & Services,
OAuth consent screen).

| Layar | Field | Isi | Catatan |
| --- | --- | --- | --- |
| Audience | Publishing status | **Testing** | jangan klik "Publish app" |
| Audience | Test users | email Google Farrez | satu-satunya yang bisa login; daftar email proxy menjadi lapis kedua |
| Clients, **Create client** | Application type | **Web application** | |
| | Name | `Portofolio admin` | bebas |
| | Authorized JavaScript origins | kosongkan | alur ini di sisi server |
| | Authorized redirect URIs | `https://api.farrez.dev/auth/google/callback` | persis, ganti host bila alamat API berbeda |
| | **Create** | | muncul Client ID dan Client secret |

Client ID boleh dicatat. Client secret: tekan tombol salin di dialog (atau di halaman klien, kolom Client
secret), jangan ditempel ke chat. Skrip di bawah membacanya dari clipboard dan mengosongkannya. Simpan juga
di Bitwarden (folder `Pribadi/Portofolio`, item `Admin portofolio: Google OAuth`).

### 2. GitHub App

github.com/settings/apps, **New GitHub App**.

| Field | Isi | Catatan |
| --- | --- | --- |
| GitHub App name | `farrez-portofolio-cms` | harus unik di GitHub |
| Homepage URL | `https://farrez.dev` | |
| Callback URL, Expire user authorization tokens, Request user authorization | kosongkan | app ini tidak memakai login pengguna GitHub |
| Webhook, **Active** | **hapus centang** | tidak perlu webhook |
| Repository permissions, **Contents** | **Read and write** | satu-satunya izin tambahan; Metadata read-only otomatis |
| Semua izin lain | biarkan No access | jangan beri Workflows |
| Where can this GitHub App be installed? | **Only on this account** | |
| **Create GitHub App** | | halaman app terbuka, catat **App ID** |
| Private keys, **Generate a private key** | | mengunduh berkas `.pem`; simpan di Bitwarden dan jangan dibagikan |
| Install App, **Install** | | pilih **Only select repositories**, lalu `personal-portfolio-website-1`, **Install** |

Installation ID ada di alamat halaman sesudah memasang: `github.com/settings/installations/<angka itu>`.

Bila cabang `master` punya aturan perlindungan, app perlu masuk daftar bypass; di repo privat akun Free
perlindungan cabang tidak tersedia, jadi biasanya tidak ada kendala.

### 3. Isi env di server

Salin Client secret Google (clipboard), lalu dari folder repo:

```powershell
powershell -File scripts\cms\admin-env.ps1 -GoogleId <Client ID> -AppId <App ID> -InstalasiId <Installation ID> -PemBerkas <jalur berkas .pem> -Email <email Google Farrez> -AsalApi https://api.farrez.dev -Kering
```

`-Kering` hanya menampilkan nama dan panjang. Bila cocok, ulangi tanpa `-Kering`. Skrip mengisi env lewat
`pasang.sh env`, memulai ulang layanan, dan memastikan `/auth` menjawab 302 ke Google. Binary API harus yang
memuat proxy ini (`pasang.sh pasang` setelah build).

### 4. Coba

Buka `https://farrez.dev/admin`, **Login with GitHub** (label bawaan Sveltia; yang terbuka login Google), pilih
akun, lalu ubah satu nilai di *Tautan pribadi* dan simpan. Cek commit baru di `master` dengan baris
`Co-authored-by`, dan nilai baru tampil setelah situs dibangun ulang.

## Terbukti 8 Des 2026 dengan kredensial nyata

- Login Google sampai callback, Sveltia membuka koleksi, Save membuat commit di `master` atas nama bot GitHub App dengan
  `Co-authored-by: Farrez` (`0c29c06`, `623b061`).
- Popup dan `window.opener` bekerja. Klik dari skrip diblokir peramban; klik `computer` sungguhan lolos.

## Belum terbukti

- Popup tetap memegang `window.opener` setelah menyeberang ke halaman Google. Bila peramban memutusnya
  (kebijakan COOP halaman Google), Sveltia tidak menerima token; gejalanya popup berkata jendela pembuka hilang.
  Cadangan: login lewat alih-halaman penuh, perlu perubahan di sisi situs.
- Jalur REST dan GraphQL yang dipakai Sveltia di luar yang terlihat di kodenya (5.3.0, dibaca 8 Des 2026).
  Penolakan kebijakan tercatat di log (`REST ditolak kebijakan`, `GraphQL ditolak kebijakan`) beserta alasan dan
  jalurnya, jadi bila ada yang terlalu ketat langsung terlihat.
