# Kerja kecepatan dunia 3D (berkas kerja, dihapus sebelum PR)

Rilis pembanding: 12218a58. Semua angka di sini dihitung dari kode dan berkas aset pada 25 Des 2026, bukan diukur di peramban.
Tampilan baru (sesi local_66b483d7: senja, AO, buram) belum terhitung.

## Beban per bingkai

Geometri lantai kampus, dari `tests/anggaran-kampus.mjs` (tanpa tokoh, isi gedung, burung, dan kota):

| Ukuran | Draw call per babak | Segitiga per pass |
|---|---|---|
| HP 390x844 | 32 sampai 38 | 20 sampai 45 ribu |
| Desktop 1440x900 | 34 sampai 44 | 20 sampai 45 ribu |

44 mesh gabungan, 79.680 segitiga, 69.602 di antaranya berbayang. Babak `ramai` (kota) tidak terhitung di sini.

Piksel target per bingkai. Memori = perkiraan (RGBA8 + kedalaman 32 bit; warna half float dengan MSAA):

| Layar | Target warna | Target garis (normal) | Memori target |
|---|---|---|---|
| HP biasa 390x844, rasio 1,25 | 0,51 Mpx, MSAA 2 | 1,16 Mpx | sekitar 26 MB |
| HP lemah, rasio 1 | 0,33 Mpx, MSAA 2 | 0,33 Mpx | sekitar 13 MB |
| Desktop 1440x900, DPR 1 | 1,30 Mpx, MSAA 4 | 5,18 Mpx | sekitar 114 MB |
| Desktop 1440x900, DPR 1,5 | 2,92 Mpx, MSAA 4 | 11,66 Mpx | sekitar 257 MB |
| Desktop 1920x1080, DPR 1,5 | 4,67 Mpx, MSAA 4 | 18,66 Mpx | sekitar 411 MB |

Selama perpindahan silang atau portal, kedua target digambar dua kali.

Tekstur GPU dengan mipmap (dihitung dari ukuran gambar):

| Berkas | HP | Desktop |
|---|---|---|
| peta, bumi, bumi-siang | 3 x 11,2 MB | 3 x 44,7 MB |
| lima tekstur lukis | 5 x 0,3 MB | 5 x 1,4 MB |

Tokoh: kanvas 420x640 (setengahnya bila kecil di layar), paling banyak 3 dilukis per bingkai. Layar monitor: paling banyak 2 per bingkai.

Cahaya: satu lampu berbayang (peta 4096x2048 desktop, 2048x1024 HP), tidak diperbarui tiap bingkai. Lampu objek mati.
Tidak ada GLB yang dimuat dunia stasiun.

## Kesimpulan

- **Bukan** masalah segitiga, draw call, GLB, atau lampu. Bagian itu sudah hemat.
- Desktop: target garis 4 kali piksel layar adalah beban GPU terbesar yang terlihat dari kode.
- HP: pikselnya kecil, jadi tersangka utamanya CPU (kanvas tokoh, penelusuran adegan). Ini dugaan sampai diukur.
- Dunia digambar terus karena tokoh, burung, dan jendela memang bergerak. Menghentikannya saat diam mengurangi gerak, jadi tidak dipakai.

## Urutan percepatan

| # | Perubahan | Berkas | Tes |
|---|---|---|---|
| 1 | Pasang `mutu.js`: rasio piksel dan target garis turun hanya saat tersendat, naik lagi saat lancar | adegan.js: `rasio` dan `SS_TINTA` jadi nilai yang bisa berubah, dipanggil dari `bingkai()` | `tests/mutu-dunia.test.mjs` (9 tes, sudah ada); tes `ukur()` memakai tingkat kini; uniform `aa` ikut mati di tinta 1 |
| 2 | Batas atas piksel target garis (misalnya 8 Mpx), supaya layar besar tidak mulai dari 18,66 Mpx | mutu.js | fungsi murni: tidak pernah lewat batas, tidak mengubah HP |
| 3 | Matriks adegan dihitung sekali per bingkai, bukan di tiap `renderer.render` | adegan.js `gambarTahap` | jumlah `updateMatrixWorld` per bingkai; bingkai sebelum dan sesudah sama persis |
| 4 | `getObjectByName` dan `traverse` per bingkai di isiHidup.js jadi rujukan tetap | isi/isiHidup.js (dipakai sesi tampilan, tunggu merge) | efek baru tetap masuk lapis 2, glow tetap tanpa garis |
| 5 | Pemanasan shader tidak menyela saat pengunjung menggulir | adegan.js | Sudah pernah dicoba dan dibuang (`docs/pelajaran.md`, 16 Des): macetnya pindah ke lab. Hanya diulang bila pengukuran menunjukkannya |

Setiap langkah diukur sendiri. Langkah yang tidak menurunkan p95 tidak dipakai.

## Pemeriksaan tampilan

`uji-gulir.mjs` (dengan `--uji-alat`), `uji-artefak.mjs`, tes tembus, dan cek transisi Izubot. Potret tiap babak dibandingkan pada mutu penuh:
harus sama. Tingkat mutu yang lebih rendah dilihat terpisah.

## Syarat mulai mengukur (dari sesi induk)

1. PR tampilan sudah di-merge.
2. Sesi web-3d (local_4ed7e23a) selesai mengukur.
3. Selama 1 menit commit di bawah 90 GB dan CPU di bawah 50%.

Rilis 12218a58 dan versi baru diukur selang-seling, satu Chrome pada satu waktu.
