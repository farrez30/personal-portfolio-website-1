# Penjelas interaktif SDL-01 sampai SDL-07: asal dan atribusi

Halaman di `public/lab/penjelas/` dibangun dari spec di folder ini oleh skill `penjelas-interaktif`
(repo pribadi farrez30/ai-farrez, PR 46). Ulang bangun: `node scripts/bangun.mjs <spec> <keluar.html>` di folder skill itu.

- **Gaya dan mesin adegan isometrik** ditiru dari designed-to-scale.vercel.app (geometri entitas, koordinat dunia, kamera, tween).
  Rujukan itu tidak menyatakan lisensi; salinannya dipakai sebagai boilerplate, dengan atribusi di sini, lalu dimodifikasi
  (mode Lab, dwibahasa, data sendiri). Aset mentah rujukan tidak dipakai.
- **Pola lab** (slider langsung dengan grafik hidup) mengikuti PIDeconstructed dan samwho sebagai gagasan; tidak ada kode dari keduanya.
- **Angka** dari rekaman flash-sale-lab (uji 20 dan 23 Nov 2026). Bacaan berlabel "Rekaman" (angka ukur) atau "Model" (perhitungan).
  SDL-05 memakai grid hasil simulator kursi flash-sale-lab (benih 7); SDL-02, 03, 04, 06, 07 memakai tabel dari rekaman masing-masing; selisihnya terhadap rekaman tertulis di panel "Asumsi dan sumber".
- Tanpa pustaka luar, tanpa permintaan jaringan: satu berkas HTML mandiri per topik.
