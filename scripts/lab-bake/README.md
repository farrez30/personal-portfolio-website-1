# Modul lab: bake cahaya (ADR 0071)

Keluarannya `public/assets/dunia/lab.bin` (format GDG1, sama dengan gedung: `scripts/gedung-bake/README.md`), dipasang
`pasangBakeLab` di `components/stasiun/gedungBake.js`. Jalankan ulang setiap kali badan lab berubah (`lab3d.js`,
`labIsi.js`), kalau tidak bake lama menimpa perubahan itu.

1. Lingkungan bpy: langkah 1 di `scripts/gedung-bake/README.md`.
2. Sajikan situs yang memuat perubahan, lalu ambil geometrinya:
   ```powershell
   node scripts/lab-bake/ambil.mjs http://localhost:5397/en D:\Temp\bake\lab
   ```
3. Bake (sekitar 2 menit di RX 6700 XT):
   ```powershell
   D:\Temp\bake\venv\Scripts\python.exe -I scripts/lab-bake/bangun.py D:\Temp\bake\lab public/assets/dunia 320 1536
   ```
4. `node --test tests/lab-bake.test.mjs`, lalu potret bab modul lab.

## Jebakan yang sudah kena

- Penyaring derau (OIDN) kehabisan memori pada atlas 2048, di GPU maupun CPU. Gejalanya tidak gagal: bake selesai
  tetapi berbintik, dan tekstur jadi 500 KB ke atas (wajar sekitar 150 KB). Periksa log untuk "out of memory".
- Ruangannya tertutup, jadi cahaya dunia tidak masuk. Semua cahaya dari panel plafon, jendela, dan lampu isian.
