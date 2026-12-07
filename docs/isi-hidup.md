# Isi hidup kampus: tokoh 2D, objek 3D, efek, skenario

Dibawa dari previs studio-divisi (`_referensi/portofolio-arah/studio-divisi/previs/`, putaran 16, gaya B "minimal rapi")
ke dunia cerita v5 (`components/stasiun`). Salinannya di `components/stasiun/isi/`; perubahan atas salinan ditandai
komentar `SITUS:` di berkasnya. Previs bukan repo git dan masih disunting sesi lain: untuk menarik versi baru, salin
berkasnya lagi (nama sama), lalu terapkan ulang tiga tambalan di bawah.

## Peta berkas

| Berkas | Asal | Fungsi |
| --- | --- | --- |
| `isi/tokoh2d.js` | previs | tokoh 2D (papan kanvas yang dilukis ulang tiap bingkai), pose, aktivitas, ekspresi |
| `isi/katalog-aktivitas.js`, `katalog-gedung.js` | previs | aktivitas dan objeknya per divisi |
| `isi/objek3d.js` | previs | benda 3D (konter, meja, rak, troli, forklift, ...) |
| `isi/skenario.js` | previs | adegan utuh per divisi (kafe, situs, konten, kantor, gudang, IoT) |
| `isi/pegang3d.js`, `efek.js` | previs | benda di tangan tokoh, asap dan ikon emosi |
| `isi/layar.js` | previs | layar menyala di objek (kanvas kecil) |
| `isi/tembus.js` | previs | penyelesai kedalaman papan terhadap benda (belum dipasang, lihat bawah) |
| `isi/gradien.js` | ligne.js previs | gradient map dua tangga, cadangan sebelum situs memasang rampnya |
| `isi/isiHidup.js` | situs | perekat: membangun isi tiap gedung, menggabung mesh, memasang papan di pass tinta |

Tambalan atas salinan previs (cari `SITUS`):
1. `tokoh2d.js` `perbarui`: arah ke kamera dihitung di kerangka induk (gedung di tepi selatan kanal diputar 180 derajat).
2. `objek3d.js`: `aturGradien` (ramp gedung situs), `aturLampuObjek(false)` (PointLight dan SpotLight objek tidak
   dipasang: tiap lampu menambah program shader seluruh dunia).
3. `skenario.js`: pelanggan kafe yang belum masuk memakai `o.tersembunyi` (di previs mereka menumpuk di luar bingkai).

## Bagaimana tokoh digambar

Pass tinta situs (`adegan.js gambarTahap`) menggambar adegan dua kali: pass normal (bahan pengganti) untuk garis tinta,
lalu pass warna. Papan tokoh tidak boleh ikut bahan pengganti: bidang datar itu akan digaris persegi. Jadi:

- papan ada di **lapis kamera 1**, efek di **lapis 2**, mesh gedung di lapis 0;
- `isiLapis()` menggambar lapis 1 sesudah mesh gedung di pass normal, dengan `ShaderMaterial` sendiri
  (`isiHidup.js bahanNormalPapan`): membuang piksel transparan, menulis **alfa 0,5**, dan kedalaman yang sama dengan pass
  warna (papan digeser 0,2 m ke kamera lewat `gl_FragDepth`). Alfa 0,5 dibaca shader tinta sebagai `pudar0`:
  tidak ada garis di tepi papan (tokoh sudah punya garis sendiri di kanvasnya), dan garis dinding di belakang badan
  tidak tembus;
- pass warna menggambar lapis 1 dan 2 bersama (urut jarak, jadi asap kopi tidak tertukar dengan tokoh);
- `scene.background` berwarna menghapus target walau `autoClear` mati, jadi dilepas selama lapis digambar.

Tes yang menjaga kontrak ini: `tests/isi-hidup.test.mjs` (alfa 0,5, ambang `pudar0`, `isiLapis` di kedua pass).

## Anggaran gambar

Batas HP 390 x 844: 100 draw call dan 70 ribu segitiga kampus (`tests/stasiun-kantor.test.mjs`). Tiap mesh = dua draw
call (pass normal dan pass warna). Cara isi hidup menjaganya:

- `rapatkanStatis`: mesh polos (toon atau basic tanpa tekstur) digabung per pemilik animasi dan per bayangan jadi satu
  mesh bervertex-color dengan bahan toon situs. Pemilik = leluhur terdekat bertanda `gerak`, `hidup`, `melayang`,
  `asal`, `ditangan`, `kelola`, atau objek yang berpindah utuh (troli, forklift, drone). Mesh gabungan dipasang di
  bawah pemiliknya, jadi tetap ikut bergerak. Mesh yang dirinya bertanda animasi, bertekstur, transparan, atau
  berhook `onBeforeRender` tidak disentuh.
- bayangan lantai semua tokoh = satu `InstancedMesh`.
- hanya gedung yang dekat kamera (`zonaDetail`) dan masuk frustum diperbarui dan digambar.
- isi dibangun saat senggang sesudah bingkai pertama (modul `isi/isiHidup.js` dimuat dengan `import()`), jadi hero tidak
  menunggu 400 KB kode tokoh dan objek.

Ukur: `node scripts/ukur-stasiun.mjs <url> 390x844 --keluar <folder> [--kontak --langkah 50]`; bandingkan dengan dunia
tanpa isi lewat `?tanpa-isi` (hanya di mode `?uji-stasiun`).

## Hasil ukur (8 Des 2026, HP 390 x 844, DPR 2, Chrome headless SwiftShader)

Draw call terbanyak per perpindahan antar babak (`window.__stasiunUji.waktu`, jam beku per 100 ms). "Tanpa isi" =
`?uji-stasiun&tanpa-isi`.

| perpindahan | tanpa isi | isi penuh, belum dipangkas | isi hidup sekarang |
| --- | --- | --- | --- |
| gerbang ke dorongan | 29 | 113 | 43 |
| dorongan ke harga-diam | 29 | 67 | 48 |
| harga-diam ke tarikan | 29 | 96 | 72 |
| tarikan ke biaya | 31 | 103 | 48 |
| biaya ke kelangsungan | 29 | 35 | 36 |
| kelangsungan ke data | 29 | 64 | 46 |
| data ke kebiasaan | 46 | 79 | 76 |
| kebiasaan ke ramai | 46 | 83 | 63 |
| ramai ke langkah-kecil | 53 | 82 | 71 |
| langkah-kecil ke penutup | 73 | 73 | 73 |
| penutup ke modul-lab | 40 | 40 | 40 |

Tiga pemangkas yang menurunkannya: isi digambar hanya bila kamera dalam 12 m dari tapak gedung (`JARAK_ISI`), bayangan
lantai tokoh satu `InstancedMesh`, dan papan di luar 9 m (`JARAK_TINTA`) hanya digambar di pass warna.

## Letak di gedung (`lantai.js PANGGUNG`)

- tiap gedung: satu skenario (`skenario`, letak setempat gedung `x`, `z`, putar `ry`) dan/atau sel aktivitas katalog (`sel`);
- `buang`: perabot lama yang tumpang tindih dengan skenario (kafe: meja bundar, kursi, gelas di sisi barat);
- `lama: false`: tokoh bekas `orang()` gedung itu tidak dibawa (kafe membawa baristanya sendiri);
- tokoh bekas `orang()` lainnya dipetakan ke peran (`isiHidup.js peranLama`): duduk mengetik, ngobrol, minum, presentasi, ...;
- tokoh yang berdiri atau duduk di garis pandang pose babak (`JARAK_PANDANG` 1,1 m dari segmen kamera ke titik lihat,
  pose lebar dan tegak) tidak dibawa: kepala tokoh 2D besar dan menutupi meja babak.

Ruang personal dan gudang ops memakai sel aktivitas, bukan skenario penuh: skenario gudang selebar 9 m (kurir masuk dari
luar), tidak muat di sela ruang server kaca dan meja staf gedung ops.

## Belum dikerjakan

- `isi/tembus.js` (kedalaman papan per piksel menurut benda di sekitarnya) belum dipasang: papan memakai geseran tetap
  0,2 m. Tanda tembus: kursi atau meja yang menempel menutupi kaki tokoh. Dilihat dari kamera babak tidak terlihat.
- atlas tekstur tokoh (ADR 0041) dan perbaikan bidikan hero.
