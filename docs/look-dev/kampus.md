# Look-dev kampus: bangunan dan interior, tokoh transparan, tokoh menembus (9 Des 2026)

## Gedung bake (25 Des 2026, ADR 0070)

Di kualitas penuh, ketujuh gedung diganti model Blender dengan cahaya yang di-bake (`scripts/gedung-bake/`). Atap tiap
gedung berbeda (genteng terakota, biru, hijau, plum, kuning, panel surya, seng). Layar, kertas, lampu, label, dan kaca
tetap digambar langsung.

> **Senja (25 Des 2026, ADR 0069).** Kampus dan kota kini sore: matahari rendah jingga, langit ungu ke mawar, lampu
> ruangan hangat, AO, buram miniatur, dan tone mapping. Angkanya di `components/stasiun/senja.js` (`SORE`), bukan di
> tabel bawah. Garis tinta di tahap gedung 0,5 (dulu 0,92) supaya cahaya yang memisahkan benda, bukan garis.
> Tokoh 2D diwarnai `SORE.tokoh` karena bahannya tidak menerima lampu.

Putaran 3 revisi Farrez: "bangunan dan interior polos, tidak ada jendela atau pintu", "karakter masih banyak yang
transparan", "banyak karakter tiba-tiba menembus dinding, objek, dan lainnya". Lembar ini melengkapi ADR 0040 (kampus)
dan ADR 0041 (tekstur lukis).

> **Revisi 16 Des 2026 (keluhan Farrez: "bangunannya betul-betul setengah jadi").** Gedung kini maket tanpa atap. Atap
> separuh terbaca belum selesai, dan dinding sisi kamera (barat dunia, semua kamera babak di sana) menutup badan tokoh
> sementara kepalanya menyembul di atasnya. Yang berubah dari tabel di bawah:
>
> - Tanpa atap. Dinding sisi kamera dipotong `POTONG` = 1,0 m, dinding lain setinggi penuh, semua ditutup pelat putih
>   8 cm (`TUTUP`) seperti potongan maket (`lantai.js dindingGedung`).
> - Lis atas, AC atap, benda atap, dan lampu gantung dibuang (tidak ada atap untuk digantungi). Tenda tarikan tetap.
> - Jendela hanya di dinding samping penuh, pintu di sisi penuh; poster dan papan tulis yang menempel di dinding
>   terpotong pindah ke dinding penuh atau dibuang (`susunLantai`).
> - Menara kaki gedung klien pindah ke teras belakang studio konten (`MENARA`).
> - Tekstur lukis, rumput, dan batu tanpa bercak frekuensi rendah (`scripts/tekstur-lukis.py`): bercak itu terbaca kotor
>   dari jarak bidikan.

## Paket gaya yang dipilih: kampus modern hangat

Satu paket, bukan campuran: kotak toon berbevel, dinding bertekstur lukis (ADR 0041), kusen putih, kaca langit pucat,
pintu kayu, lis dan tapak yang menebalkan siluet dari kamera atas, lampu gantung hangat, satu benda kecil di atap.
Tiga nada per material, tanpa gradasi baru dan tanpa efek layar tambahan.

| Elemen | Nilai | Kenapa |
|---|---|---|
| Jendela | 1,2 x 1,25 m, kusen putih 7 cm, sekat silang 6 cm, ambang menonjol, kaca `#c5dcef` | skala konsisten dengan tokoh 1,75 m, terbaca dari bidikan tiga perempat dan HP tegak |
| Pintu | 1,0 x 2,2 m, daun kayu `#b98a5c`, kaca kecil, gagang kuning | satu pintu per gedung di dinding timur, dekat sisi terbuka |
| Jam | 0,48 m di dinding belakang | titik fokus kecil, menyebut "tempat kerja nyata" |
| Lis dan tapak | lis putih 20 cm di bawah atap, tapak 32 cm di kaki dinding, menonjol 4 cm | menebalkan siluet, dinding datar tidak lagi sebidang |
| Lampu gantung | dua per gedung, y 2,45 m | sumber cahaya yang terlihat di bawah atap |
| AC atap | kotak 0,9 x 0,5 x 0,6 dan kipas | siluet atap tidak lagi polos dari kamera atas |

Semua hiasan masuk kelompok dinding di zona "kulit", jadi menyatu dengan mesh gedung dan tidak menambah draw call
(diukur di bagian bukti). Letak jendela dihitung dari ukuran gedung, lalu yang bertabrakan dengan poster, rak, papan
tulis, layar dinding, atau konter dibuang lewat `TOLAK` di `lantai.js` (hasil `tests/stasiun-ukuran.test.mjs`).

### Riset acuan (subagen `peneliti`, 9 Des 2026)

Label: I = laporan industri atau wawancara, U = hanya cuplikan hasil pencarian.

| Karya | Teknik | Sumber | Label |
|---|---|---|---|
| Townscaper | jendela dipotong dari dinding sebagai lapisan terpisah, prop kecil (cerobong, semak, bangku) muncul menurut tetangga | Game Developer, "How Townscaper Works", 2022 | I |
| Townscaper | malam menyalakan jendela oranye hangat dari dalam | 80 Level, 2020 | I |
| Two Point Campus | tiap ruangan punya cahaya dan shader sendiri, tetap terbaca saat dinding dan atap disembunyikan | Unity case study (isi artikel tidak terbuka) | U |
| Two Point Hospital | gaya claymation, bevel lebar, prop pas di tangan | MCV/DEVELOP, 2019 | I |
| Two Point Hospital | dinding disembunyikan supaya dekorasi interior jadi pusat bacaan | GameWatcher, wawancara 2018 | I |
| Monument Valley | palet terbatas, tiap poligon punya fungsi | Kill Screen, 2015 | I |
| Monument Valley 3 | kit atap dan ornamen dicapkan di atas blockout kubus | Unity, 2025 | I |
| Panduan bangunan isometrik | skala pintu dan jendela terkunci ke tokoh, versi lampu menyala, satu elemen bergerak per bangunan | Game Developer (blog), 2014 | I |

Tidak ditemukan sumber teknik yang bisa dibaca untuk Kairosoft, Pocket City, dan The Sims build mode. Tidak ada
sumber yang membahas plinth, karpet, kabel, tekstur dinding lukis, atau bayangan kontak untuk karya-karya itu: butir
tersebut di lembar ini adalah keputusan sendiri, bukan temuan riset.

## "Transparan": lima jenis dan statusnya

Tokoh adalah papan datar (PlaneGeometry, `MeshBasicMaterial`, `transparent: true`, `alphaTest: 0,05`, depth ditulis
per piksel lewat `gl_FragDepth`, digeser 0,2 m ke kamera). "Transparan" yang terlihat bisa lima hal berbeda:

| Jenis | Apa yang terlihat | Penyebab | Status |
|---|---|---|---|
| (a) tembus ke tokoh atau benda di belakang | tokoh depan menampakkan yang di belakang | urutan sort dan depth papan | gugur: papan menulis depth, uji di pane (PR #248) menunjukkan tokoh bertumpuk tertutup benar |
| (b) garis tinta dinding atau meja menembus badan | garis diagonal melintasi tubuh | papan jauh (di atas 9 m) hanya tergambar di pass warna, pass normal pembuat garis tinta tidak tahu ada tokoh | diperbaiki PR #248 (satu draw call siluet), uji piksel `scripts/uji-tokoh-normal.mjs`: 97% tokoh jauh tertutup di desktop, 95% di HP tegak, 15% tanpa siluet |
| (c) piksel setengah transparan di tepi | halo tipis | antialias tepi sprite, alfa antara 0,05 dan 1 menulis depth | tidak diukur terpisah; tidak ada bukti keluhan Farrez menyangkut ini |
| (d) tokoh memudar karena fade `tembus.js` | tokoh pucat dekat benda | `atasiTokoh` tidak dipanggil di situs, `g` selalu 0,2 | gugur (dibaca dari kode, bukan dijalankan) |
| (e) tokoh tergambar dobel | dua tokoh di titik yang sama | `bangunGedung` terpanggil dua kali | diperbaiki PR #248, `tests/isi-tanpa-kembar.test.mjs` merah tanpa penjaga |

Sisa yang tadinya belum terjelaskan, putaran 4 (9 Des 2026 malam):

- **3 sampai 5% tokoh jauh "belum tertutup siluet" ternyata bukan kegagalan siluet.** Daftar tokoh yang gagal dicetak
  dengan jarak dan nilai alfa normal di sekitarnya (semua 255, bukan 128), lalu satu sinar dari kamera ke titik dada
  ditembakkan ke tiap tokoh itu. Hasilnya 22 dari 22: ada benda padat (`kulit:lukis`, `kulit:toon`, `kulit:papan`,
  `data:lampu`) 1,5 sampai 5 m di depan tokoh. Dadanya tertutup dinding, jadi tidak tampak di pass warna maupun pass
  normal dan tidak ada yang perlu ditutup. Uji `scripts/uji-tokoh-normal.mjs` sekarang membuang tokoh yang dadanya
  tertutup (sinar) dan mensyaratkan 95%: desktop 72 dari 72, HP tegak 16 dari 16; dengan `--tanpa-siluet` turun ke 11
  dari 72 (15%) dan skrip keluar 1, jadi ukurannya tetap menggigit.
- **Kotak persegi di sekeliling tokoh jauh: tidak berhasil direproduksi.** Enam muat ulang halaman di bidikan
  harga-diam, dibandingkan piksel demi piksel, memberi lima gambar identik dan satu yang beda hanya karena pejalan kota
  yang kebetulan muncul (bukan kotak). Kanvas semua 105 tokoh dicek: tepi 3 piksel tidak ada yang buram, jadi isi papan
  tidak bisa membuat kotak. Mekanisme yang masuk akal dan terbaca di kode (belum terbukti terjadi): siluet pass normal
  membuang piksel dari alfa tekstur kanvas, dan tekstur yang belum selesai diunggah terbaca (0, 0, 0, 1) oleh WebGL,
  sehingga seluruh papan 1,1 x 2,7 m tergambar di pass normal dan garis tinta membingkainya. Cakupan siluet kini
  dihitung di shader dari `PROFIL_SILUET` (tanpa tekstur), jadi kegagalan jenis itu tidak mungkin lagi, dan penutupan
  tetap 100% di pengukuran di atas. Label: dugaan penyebab, perbaikan defensif; kunci "tidak ada kotak lagi" tidak diklaim.

## Tokoh menembus dinding, perabot, dan tokoh lain

Papan setengah lebar 0,3 m, jadi papan yang berdiri kurang dari sekitar 0,4 m dari dinding memotong dinding itu.
`tests/tokoh-tembus.test.mjs` menjalankan skenario tiap gedung 180 detik (dulu 20), sel aktivitas, pejalan bolak-balik,
dan tokoh lama, lalu menghitung pelanggaran: jarak ke dinding di bawah 0,4 m, titik di dalam perabot, dan dua tokoh
lebih dekat dari 0,4 m. Hasil sebelum perbaikan (merah di tujuh gedung):

- kafe: pelanggan keluar berdiri di x 5,0 padahal dinding dalam di 5,35 (11 sampel di dinding);
- enam pejalan lintas berjalan menembus tokoh yang sedang berdiri di jalur yang sama (lajur z yang sama);
- empat tokoh statis berimpit dengan tokoh lama atau jalur pelanggan.

Perbaikan: titik keluar kafe 4,6 menjadi 4,2, tiap pejalan memakai ruas 2,5 m di lajur yang terbukti bebas (dicari
otomatis), empat tokoh digeser ke titik terdekat yang lolos. Pengukurnya diuji: tes merah bila tokoh dimasukkan ke
dinding, perabot, atau di sebelah tokoh lain.

Batas: pelanggan di kafe berpapasan sedekat 0,4 sampai 0,5 m saat berjalan (bahu bersentuhan) dan itu dibiarkan;
teleport antarsel tidak ada di data (pelanggan yang belum masuk tersembunyi di titik masuk, bukan berpindah).

## Dunia satelit (25 Des 2026, ADR 0071)

Resep yang sama dengan kampus. Lab: ambien dingin, lampu plafon hangat, jendela biru bumi, badan di-bake; AO 0,9,
buram 0,45. Stasiun: sisi matahari hangat, sisi teduh biru, tepi berpendar. Globe: tone mapping dan atmosfer lebih lebar.
