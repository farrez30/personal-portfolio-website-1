# Pelajaran

Temuan cara kerja di repo ini yang perlu dibaca sesi lain. Format: apa yang terjadi, buktinya, lalu
"lain kali".

## 2 Des 2026, naskah v3 (PR #172)

- **`next dev` (Turbopack) gagal di worktree yang `node_modules`-nya junction ke checkout utama.**
  Galatnya "Could not find the Next.js package (next/package.json)", lalu halaman menjawab 500:
  Turbopack tidak mau membaca berkas di luar akar worktree. `next dev --webpack -p <port>` jalan.
  Lain kali, di worktree pakai `npx next dev --webpack`.
- **Dunia 3D tidak pernah siap kalau halaman dibuka lewat `127.0.0.1`.** Next 16 memblokir sumber
  dev lintas asal dari `127.0.0.1` (log: "Blocked cross-origin request to Next.js dev resource"),
  sehingga potongan kode three.js tidak termuat dan `scripts/ukur-stasiun.mjs` berhenti dengan
  "dunia tidak siap []". Lewat `http://localhost:<port>` semuanya jalan. Lain kali, dev server
  selalu dibuka dan diukur lewat `localhost`.
- **`next dev` menulis `AGENTS.md` di akar worktree** ("Generated AGENTS.md for AI agents"). Berkas
  itu tidak dilacak repo. Lain kali, hapus sebelum `git add`, jangan ikut di-commit.
- **Potret `halaman-*` dari `ukur-stasiun.mjs` diambil saat teks babak baru masuk layar,** sebelum
  menempel, jadi teks tampak terpotong di tepi bawah di semua babak. Itu bukan cacat tata letak.
  Lain kali, posisi teks yang sudah menempel diukur dengan menggulir ke tengah babak lalu membaca
  `getBoundingClientRect()` kotak `.bab__teks`.
- **Panel browser Claude Desktop yang tersembunyi menahan `requestAnimationFrame`,** jadi dunia 3D di
  panel tidak menggambar apa pun. Lain kali, potret dunia lewat `ukur-stasiun.mjs` (Chrome headless);
  panel cukup untuk mengukur tata letak HTML.
