# Pelajaran

Temuan cara kerja di repo ini yang perlu dibaca sesi lain. Format: apa yang terjadi, buktinya, lalu
"lain kali".

## 16 Des 2026, kampus berat dan gedung setengah jadi (keluhan Farrez, bab Company ERP)

- **Laporan "selesai" dari detektor dan lembar kontak jarak jauh tidak membuktikan tampilan dekat.** Sesi sebelumnya lolos
  uji gulir, padahal potret dekat bab ERP langsung memperlihatkan atap separuh, tiang tangki air yang terpotong bingkai jadi
  pipa menembus atap, dan kepala tokoh di atas dinding. Lain kali, sebelum melapor kampus selesai, potret tiap bab dari
  pose babaknya (desktop dan HP 375) dan lihat gambarnya.
- **"Karakter transparan" bisa berarti fisika yang benar tetapi terbaca salah.** Tokoh 2 m di dalam dinding barat setinggi
  3,3 m: sinar kamera ke kepalanya lewat di atas dinding, sinar ke badannya tertutup (dihitung, bukan ditebak). Yang
  diperbaiki bukan renderer, tetapi dindingnya: semua kamera babak ada di barat gedung, jadi dinding barat dipotong 1 m.
  Tes `kepalaMenyembul` (tests/ramai-ukur.mjs) menjaganya dan merah dengan dinding lama.
- **Menyembunyikan benda satu per satu tidak menurunkan waktu bingkai bab pertama (22 ms), dan timer query GPU hanya 3,8
  ms.** Bebannya di CPU: `texSubImage2D` kanvas tokoh 63% profil. Unggahan itu juga tempat kanvas 2D dirasterisasi, jadi
  "unggah" 6 ms per tokoh sebagian besar adalah melukis. Lain kali, pisahkan dulu CPU dan GPU (profil CPU dan timer query per
  draw call, skrip di laporan PR) sebelum memangkas geometri.
- **Memperbaiki satu antrean bisa menaikkan biaya di tempat lain.** Melewati tokoh di luar bingkai membuat jatah tiga lukisan
  per bingkai jatuh ke tokoh yang tampak, jadi bab ERP naik dari 8,6 ke 14,9 ms: di rilis lama jatah itu habis untuk tokoh
  tak tampak yang unggahannya tidak pernah terjadi, dan tokoh yang tampak jarang bergerak. Yang menurunkannya: kanvas tokoh
  di GPU (`KANVAS_CPU = false`, unggahan GPU ke GPU sekitar 0,3 ms). Lain kali, ukur ulang semua bab sesudah mengubah
  penjadwalan, bukan hanya bab yang diperbaiki.
- **Jangan mencampur vektor arah atas kamera dengan y dunia selagi arah pandang berayun.** Serah terima peta ke globe
  memakai `naik` + `naikBobot`; arah atas campuran itu menggulingkan cakrawala sampai 12 derajat lalu kembali, padahal
  ujungnya hanya 1,5 derajat. Gulir pelan tidak tertangkap detektor, gulir sangat cepat (rantai 0,7 detik) tertangkap
  sebagai roll-lompat. Membatasi laju arah atas justru memperburuk (cakrawala sampai 40 derajat), karena arah atasnya
  memang harus ikut berayun. Yang benar: bawa gulingan sebagai sudut layar (`guling`, naskah.js) yang turun lurus ke 0.
  `tests/kamera-guling.test.mjs` mengukur laju gulingan tiap jalur. Lain kali, baca deret bingkai (`uji-gulir.mjs
  --simpan-bingkai`) dan hitung kurva jalurnya di node sebelum memasang perbaikan.
- **Rujukan uji gulir diambil di posisi gulir bingkai akhir.** Modul lab menggerakkan kamera di dalam babaknya, jadi rujukan
  di awal babak membuat bingkai akhir yang benar terbaca "kamera tersangkut" dan "gambar beda".

## 9 Des 2026, kota hidup (lampu, antrean, fasad, marka)

Rancangan dan angka di `docs/look-dev/kota-hidup.md`. Temuan cara kerjanya:

- **Simulasi lalu lintas dibuat sekali, dibaca dari tabel.** `kotaLalin.js` menjalankan model pengemudi cerdas (IDM) dengan garis henti
  di tiap lampu, 600 detik per 0,5 detik, saat kota dibangun (sekitar 0,2 detik di Node); `atur(t)` hanya membaca dan
  menginterpolasi. Kendaraan berhenti karena lampu yang sama dengan yang digambar. Batas: tabel berulang tiap 10 menit.
- **Gerbang (garis henti) harus urut menurut panjang busur.** Penunjuk gerbang berikutnya mengandalkan urutan; halte yang
  ditambahkan di ujung larik membuat bus melewati halte tanpa berhenti. Tes bus-berhenti-6-detik menangkapnya.
- **Pejalan menunggu di tepi jalan, bukan di sudut.** Gerbang di sudut cincin membuat antrean menumpuk di atas aspal dan pejalan
  masih di jalan saat kendaraan hijau. Kecepatan jalan di kota berskala 1,7 kali: 1,9 sampai 2,4 m/s; boleh mulai menyeberang
  hanya 2,5 detik pertama fase merah.
- **Dekal berbasis atlas, bukan geometri mikro.** Fasad (4 dekal per gedung) dan marka (2.700 verteks) masing-masing satu draw call
  dan satu `DataTexture` yang dibuat dari larik piksel (tanpa canvas, jadi bisa dibangun di Node untuk tes). Bahan dasar
  `MeshBasicMaterial` dengan `onBeforeCompile`, supaya kabut, warna siang-senja (`material.color`), dan ambang alfa bawaan three.js tetap jalan.
- **Anggaran verteks dibayar dengan membuang yang tak terlihat**: kotak tanpa muka bawah (24 ke 20), batang dan tiang prisma
  segitiga tanpa tutup (24 ke 12), kerucut dan limas tanpa alas. Mesh statis kota turun dari 94.195 ke sekitar 90 ribu walau memuat banyak benda baru.
- **Pane tersembunyi saat sesi tidak terbuka di jendela** (`show_pane` menjawab "sesi tidak terbuka"): potret pane time-out.
  Chrome PC ini juga membeku di YouTube (`Script injection timed out`). Rujukan visual dilihat sebelum itu terjadi.

## 9 Des 2026, uji gulir (scripts/uji-gulir.mjs)

`node scripts/uji-gulir.mjs <url /en> 1192x760 --gpu --foto --keluar <folder>` menggulir dunia dengan banyak cara (lambat
konstan, sedang, roda cepat, lompatan, tombol End, bolak-balik, berhenti di tengah babak), merekam tiap bingkai, dan mendeteksi
bingkai kosong, kilatan, kamera melompat atau berguling, tahap berganti tanpa silang, kartu teks bertumpuk, tirai pembuka
yang tersisa, babak salah, benda hilang, dan macet. `--nyata` memakai roda dan tombol sungguhan lewat CDP dengan jam nyata.
`--uji-alat` menyuntikkan tiap jenis kerusakan ke dunia sungguhan dan harus mendeteksi semuanya (dan skenario bersih tanpa temuan).

- **Chrome headless `--gpu` (d3d11) jauh lebih cepat daripada SwiftShader** di PC ini (dunia siap 14 detik; dengan sesi lain
  memakai CPU 100%, SwiftShader butuh menit per bingkai). Semua skrip baru memakai `scripts/lib/cdp.mjs` dan `--gpu`.
- **Rekam bingkai dengan membungkus `renderer.render`**, bukan rAF: isi penyangga WebGL hanya sah selama tugas yang menggambar,
  dan urutan rAF tidak terjamin. Dunia yang diam tidak digambar ulang, jadi kerusakan yang disuntikkan harus memaksa gambar.
- **Detektor yang tidak diuji bisa buta.** Putaran pertama `--uji-alat` meloloskan 2 dari 8 kerusakan (roll, benda hilang), dan
  satu kerusakan "kartu" yang tidak dicabut mencemari skenario bersih berikutnya (48 temuan palsu). Skenario bersih sekarang
  dijalankan lebih dulu dan tiap kerusakan dicabut tuntas.
- **Server uji: build produksi, bukan `vite dev`** (`ADAPTER=node npm run build` di `web/`, lalu
  `PORT=5391 HOST=127.0.0.1 node build`). `vite dev` di worktree sering gagal "Failed to fetch dynamically imported module".
  Server lama yang belum mati menyajikan HTML build lama: matikan lewat port (`netstat -ano | grep :5391`).

## 9 Des 2026, artefak sungai dan uji gulir

Rancangan keputusan di `docs/decisions/0068-ink-lines-supersampled-from-a-larger-normal-target.md`. Temuan cara kerjanya:

- **Garis tinta bergerigi karena targetnya, bukan warnanya.** Warna dunia MSAA 4x, tetapi target normal + kedalaman
  (`rtNormal`) seukuran layar tanpa anti-alias, dan tinta digambar dari situ: tiap garis jadi tangga 3 px. Potret zoom 4x
  dengan pembesaran tetangga-terdekat (Pillow) yang menunjukkannya, bukan `clip.scale` di `captureScreenshot` (itu
  menggambar ulang kanvas WebGL pada ukuran lain). Lain kali, bandingkan selalu potret zoom 4x sebelum dan sesudah, dan
  jalankan `node scripts/uji-artefak.mjs <url>` (kehalusan garis dan noda di air).
- **Kotak yang diputar per segmen meninggalkan bintik tinta.** Air kanal kampus dulu kotak 2 m yang diputar mengikuti
  kelokan; sudutnya menjorok di tiap sambungan dan terbaca sebagai bintik dan garis hitam di air. Tepian kotak 1 m yang
  melangkah membuat tepi bergerigi. Sejak 9 Des keduanya pita menerus (`b.pita`, `geometriPita` di `adegan.js`) dengan
  simpul bersama. Lain kali, permukaan yang mengikuti kurva dibuat sebagai pita, bukan deret kotak.
- **Pita jalan atau sungai tanpa sambungan miter meninggalkan celah baji.** `kota3d.js` `pita()` memakai tegak lurus tiap
  ruas, jadi di belokan sungai ada celah di sisi luar (tepi putih menyembul sebagai garis tipis di air tiap 20 m).
  `tepiPita()` sekarang memberi tiap titik dua tepi bersama (miter, dijepit 3x). Sungai kota juga berhenti lurus di
  z -700 dan 1000; gambarnya sekarang menerus sampai kabut (`sungaiLuas`), data tata kota tidak berubah.
- **Air kanal berhenti di tepi podium diberi tanggul batu**, bukan dibiarkan terpotong (kanal di atas podium, jadi tidak
  ada tempat ia mengalir keluar).
- **Server uji: build produksi, bukan `vite dev`.** `vite dev` di worktree sering gagal "Failed to fetch dynamically
  imported module" dan memuat lambat. `ADAPTER=node npm run build` di `web/` lalu `PORT=5391 HOST=127.0.0.1 node build`
  stabil. Server lama yang belum mati menyajikan HTML build lama (hash berkas tidak ada lagi): matikan lewat port
  (`netstat -ano | grep :5391`), bukan lewat pola nama.
- **Chrome headless `--gpu` (d3d11) jauh lebih cepat daripada SwiftShader** di PC ini (dunia siap 14 detik, bingkai
  puluhan milidetik; SwiftShader dengan sesi lain memakai CPU 100% butuh menit per bingkai). Semua skrip uji memakai
  `scripts/lib/cdp.mjs` dan `--gpu`.
- **Rekam bingkai dengan membungkus `renderer.render`**, bukan rAF: isi penyangga WebGL hanya sah selama tugas yang
  menggambar, dan urutan rAF tidak terjamin. `scripts/uji-gulir.mjs` mengukur potret 16x10 di render ke layar yang
  terakhir. Dunia yang diam tidak digambar ulang: kerusakan yang disuntikkan harus memaksa gambar (`paksa(null)`).
- **Detektor yang tidak diuji bisa buta.** Putaran pertama `--uji-alat` meloloskan 2 dari 8 kerusakan (roll dan benda
  hilang) dan sebuah kerusakan "kartu" yang tidak dibersihkan mencemari skenario bersih berikutnya (48 temuan palsu).
  Skenario bersih sekarang dijalankan lebih dulu dan tiap kerusakan dicabut tuntas.

## 9 Des 2026, isi stasiun luar angkasa (modul lab dan eksterior)

Rancangan dan anggaran di `docs/stasiun-isi-lab.md`. Temuan cara kerjanya:

- **Halo loker berubah jadi cincin neon (hijau, magenta, sian) berpusat hitam, hanya di Chrome headless SwiftShader, hanya ketika
  kulit modul berisi isi diam penuh *dan* geometri kubah Cupola terpisah.** Salah satu saja bersih; jumlah titik bukan sebabnya
  (47,9 ribu titik tetap bersih), dan menyembunyikan mesh isi baru tidak menghilangkannya, hanya menyembunyikan mesh `cahaya`.
  Sebab akarnya belum ditemukan (dugaan: kekhasan SwiftShader dengan target warna setengah-float bersampel; GPU asli belum
  dicoba karena Chrome headless dengan GPU tidak membuat WebGL di PC ini). Perbaikannya: bingkai Cupola memakai bentuk isi diam
  yang sama (cincin dan enam kotak), tanpa geometri terpisah. Lain kali, tiap penambahan geometri ke kulit modul dipotret di
  pose dekat loker menyala sebelum dipercaya, dan bisect dengan `--hide <nama mesh>` dan filter bentuk di `scripts/foto-lab.mjs`.
- **Banyak berkas di repo ini berakhir baris CRLF, dan `String.replace` dengan teks beberapa baris diam-diam tidak cocok.**
  Skrip suntingan yang memotong dari `indexOf` yang hasilnya `-1` membuang separuh `lab3d.js` tanpa galat (372 dari 465 baris).
  Lain kali, normalkan `
` ke `
` sebelum mengganti, tulis balik dengan akhiran aslinya, dan lempar galat bila teks sasaran
  tidak ada (`git diff --stat` sesudahnya).
- **Torus mahal di dua pass tinta.** Penjepit pipa berbentuk `TorusGeometry(6, 14)` (168 segitiga) menyumbang 7,4 ribu dari
  10 ribu segitiga isi diam. Pita silinder pendek (32 segitiga) menggantikannya dan torus tinggal untuk lingkaran besar; tes
  menjaga jumlah torus dan total segitiga isi diam.
- **Rakitan yang dihitung ulang di CPU (anggota badan astronot) mahal sebelum titiknya dipangkas**: 12 ribu titik menghabiskan
  2,7 ms per pembaruan. Kapsul 2 x 5, bola 9 x 6, dan pembaruan 30 kali per detik menurunkannya ke 0,7 sampai 1,6 ms.
- **Tutup silinder menyembunyikan kaca di bawahnya.** Bingkai Cupola berupa `CylinderGeometry` bertutup menutupi cakram
  bumi di dasarnya (tampak beige polos). Pakai `openEnded` untuk bingkai yang harus tembus pandang.
- **Bidang bertekstur dari sel persegi meregang di bidang persegi panjang.** Pintu kapsul 1,77 : 1 membuat jendela bulat
  jadi elips; dilukis dengan sumbu x dipersempit sebesar rasio bidangnya.
- **Pose bebas `__stasiunUji.paksa` baru berlaku sesudah zoom satelit selesai di jam uji.** Majukan jam beberapa detik
  sebelum memotret, kalau tidak bingkainya langit atau bumi. `scripts/foto-lab.mjs` melakukannya.
- **`pkill`/`Stop-Process` berdasarkan baris perintah yang memuat nama skrip ikut mematikan Chrome dan shell sesi lain.**
  Ambil PID dari proses yang sendiri dimulai, tampilkan dulu, baru matikan.
- **Skrip Node di Git Bash dengan `MSYS_NO_PATHCONV=1` menerima `/d/...` apa adanya, dan `path.resolve` di Windows
  menafsirkannya sebagai `D:\d\...`.** Beri jalur `D:/...` untuk argumen yang dibaca Node.

## 8 Des 2026, isi hidup kampus (tokoh 2D, objek, skenario dari previs)

Rancangan dan peta berkas di `docs/isi-hidup.md`. Temuan cara kerjanya:

- **`scene.background` berwarna menghapus target walau `renderer.autoClear = false`** (three.js: `forceClear` untuk latar
  `Color`). Lapis tambahan yang digambar sesudah adegan utama (`isiLapis` di `adegan.js`) membuat dunia hilang dan hanya
  tokoh yang tampak. Lain kali, lepas `sc.background` (set `null`) selama lapis tambahan digambar, lalu kembalikan.
- **Bahan pengganti (`overrideMaterial`) menang atas bahan per mesh**, jadi papan tokoh tidak bisa diberi bahan normal
  sendiri di adegan yang sama. Jalan keluarnya lapis kamera: papan di lapis 1, `camera.layers.mask` diganti saat lapis itu
  digambar tanpa bahan pengganti, dan bahan papan ditukar dengan `ShaderMaterial` yang menulis alfa 0,5 (dibaca shader tinta
  sebagai `pudar0`: tanpa garis di tepi dan di dalam papan).
- **Mesh previs berkelompok di bawah grup yang dianimasikan, bukan bertanda sendiri**: 24 dari 27 mesh rak dan 31 dari
  32 mesh forklift hanya terkena `userData.gerak` lewat leluhurnya. Penggabungan yang melewati semua mesh berleluhur bertanda
  hampir tidak menggabung apa pun (92 mesh jadi 80). Gabung per pemilik animasi terdekat (mesh gabungan jadi anak
  pemiliknya) dan 92 mesh turun jauh. Lain kali, hitung dulu alasan tiap mesh tidak digabung (`bendera` sendiri atau
  leluhur) sebelum menyimpulkan benda itu "dinamis".
- **Anggaran gambar isi hidup dibaca dari browser, bukan Node.** Draw call tergantung frustum, lapis, dan jarak kamera.
  Tanpa isi (`?tanpa-isi` di mode uji) perpindahan antar gedung 29 sampai 31 draw call; dengan isi penuh 67 sampai 113
  sebelum dipangkas. Lain kali, bandingkan selalu dengan `?tanpa-isi` di sesi yang sama dan lihat rincian mesh per lapis
  pada bingkai terberat, bukan menebak.
- **`ukur-stasiun.mjs` dan skrip ukur lain memakai `/en`, bukan `/en/v5`** (`/en/v5` mengalihkan 308 ke `/en`, dan skrip
  berhenti dengan "dunia tidak siap" tanpa pesan sebab).
- **Skrip Node di luar repo yang mengimpor `three` perlu jalur `file:///` ke `node_modules` utama**, dan dijalankan dengan
  `node --import ./tests/kait-ikon.mjs` dari akar worktree (modul lantai memuat ikon).
- **Pelanggan skenario kafe yang menunggu di luar menumpuk di satu titik** (di previs titik itu di luar bingkai galeri, di
  gedung situs di dalam ruangan). Ditandai `o.tersembunyi` dan tidak digambar. Tes simulasi 150 detik dengan kanvas tiruan
  menjaga jarak antrean dan jarak dua tokoh mana pun.
- **Tokoh 2D yang berdiri di garis pandang kamera babak menutupi meja babak**: kepalanya sebesar 0,6 m. `menghalangiPose`
  (lantai.js) membuang tokoh bekas `orang()` dalam 1,1 m dari segmen kamera ke titik lihat; `isi-hidup.test.mjs` menjaga
  jarak itu untuk skenario baru dan jalur perpindahan.

## 4 Des 2026, bilah atas melar di HP (Imersif)

- **Bilah atas di mode Imersif lebih lebar dari layar 375 px, sehingga viewport layout melar ke 413 px.**
  Tombol jeda gerak menambah kendali (enam kendali, 351 px alamiah) dan aturan HP lama hanya
  menghitung lima. Akibatnya semua elemen `fixed` di kanan (peluncur Coret) separuh keluar layar.
  Gejalanya hanya terlihat di mode Imersif dan hanya sesudah dunia terpasang (tombol jeda baru muncul
  saat itu), jadi ukur bilah di mode ringan atau sebelum hidrasi tampak bersih. Perbaikan: di `<= 480px`
  `.bilah__isi:has([data-jeda])` membungkus dan alat turun ke baris kedua, tanpa menyembunyikan tombol.
  Lain kali, `node scripts/ukur-bilah.mjs http://localhost:<port>/en` (320, 375, 390, kedua mode); skrip
  itu membandingkan `scrollWidth` dengan lebar yang diminta, bukan dengan `innerWidth`, karena
  `innerWidth` ikut melar. Setiap kendali baru di bilah wajib lolos skrip itu.

## 2 Des 2026, gulir cepat (ADR 0058)

- **Potongan kamera datang dari gulir yang menyela perpindahan, bukan hanya dari hentakan cepat.**
  `keAnchor` memotong (`dur = 0`) tiap anchor baru yang tiba saat gerak makro masih jalan; di
  kecepatan baca biasa (1 detik per anchor) derek disela pintu dan serah terima peta disela globe.
  Tes yang hanya menguji "lompat jauh dari diam" lolos terus. Lain kali, ukur gulir yang menyela
  dengan `scripts/ukur-gulir-cepat.mjs` (jam beku, 50 ms per langkah) di semua skenario, termasuk
  pelan dan mundur, dan simpan keputusannya sebagai fungsi murni (`rencanaPindah`) supaya tes Node
  menjangkau tiap pasangan anchor dan tiap keadaan sela.
- **Percepatan yang dihitung ulang tiap anchor lewat menumpuk.** Sisa waktu dikali faktor tiap kali
  dipanggil, jadi serah terima satelit mengerut ke 0,4 detik. Lain kali, hitung dari waktu dasar
  ruas (`penuh0`), bukan dari sisa waktu sebelumnya.
- **Server statis lokal di Windows: python menolak path gaya Git Bash** (`/d/...` jadi 404 diam-diam),
  dan port 8765 bisa sudah dipakai sesi lain. Lain kali, `--directory "$(cygpath -w <dir>)"` dengan
  port yang dicek dulu.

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

## 3 Des 2026, kota hidup, awan, dan stasiun (ADR 0042)

- **Lampu senja yang jingga membuat sawah pastel jadi hijau zaitun.** Potret pertama dengan hemisfer
  `#ffd9c2` dan lampu kunci `#ffb98a` pada 75% kuat: seluruh tanah jadi kusam. Yang terbaca senja tetapi
  tetap pastel: hemisfer `#fff1e8`, kunci `#ffdcc2` pada 85%, dan latar `#f3d9cc`. Lain kali, warna lampu
  digeser sedikit saja dari putih; rasa senja datang dari latar, jendela yang menyala, dan benang yang terang.
- **Benda jauh ikut warna kabut.** Awan kumulus di 1 sampai 2 km tampak jingga karena kabut kota ikut
  senja. Lain kali, benda langit (awan) memakai bahan sendiri dengan `fog: false`.
- **Lapisan yang hanya dibutuhkan saat serah terima harus disembunyikan di babak diamnya.** Awan dengan
  ambang tinggi kamera 300 m tetap tergambar di babak ramai (kamera 356 m) dan menambah 120 ribu segitiga
  tanpa terlihat. Lain kali, ambang dibandingkan dengan pose babak di `kota.js` (POSE_KOTA) sebelum dipasang,
  lalu diukur dengan `ukur-stasiun.mjs`.
- **`ukur-stasiun.mjs` berhenti dengan ENOSPC saat disk D penuh** (sesi lain memakai ruang yang sama).
  Lain kali, cek `df -h /d` sebelum pengukuran penuh (sekitar 40 MB potret) dan hapus folder ukur lama.
- **Lingkaran layar yang menutup dicampur gumpalan awan 3D terbaca aneh** (masukan Farrez 4 Des 2026), dan
  gumpalan yang sedikit tidak memberi rasa menembus awan. Yang berhasil: lapis awan di pass akhir dengan pola
  diikat ke dunia lewat jejak bingkai, jadi saat kamera naik menghadap ke bawah lapis yang dilewati tampak
  raksasa lalu mengecil. Lain kali, efek transisi yang mewakili benda dunia dihitung di koordinat dunia,
  bukan di koordinat layar.
- **Kilau garis yang memakai satu jam untuk semua garis terbaca serentak dan buatan.** Lain kali, tiap garis
  diberi fase dan laju sendiri (atribut per titik) dan jeda antarkiriman.
- **Lapis awan di layar tetap datar walau polanya diikat ke dunia** (masukan Farrez 4 Des 2026, putaran
  kedua). Tanpa paralaks antarlapis dan antargumpal, kamera tidak terasa menembus apa pun. Lain kali, benda
  yang harus dilewati kamera dibuat benda 3D sungguhan (instanced, satu draw call), dan risetnya dicari
  dulu: situs sejenis (Atmos, drei Clouds) memakai geometri, bukan tirai layar.
- **Bola bertumpuk yang digaris tinta terbaca busa sabun.** Garis tinta dari depth dan normal menggaris
  tiap bola. Yang berhasil: awan menulis depth dengan normal nol di pass normal, dan pass akhir melewati
  tepi di antara dua piksel awan; tepi awan terhadap tanah tetap digaris. Menyembunyikan awan dari pass
  normal membuat garis benda di belakang awan dan rona langit tembus ke depan.
- **Benda yang tampil di dua adegan saat silang harus berimpit di layar,** dan itu perlu skala kamera yang
  persis. Kamera kota diukur ke titik lihat lama, bukan ke atap, jadi selisih 2,4% dengan kamera peta. Lain
  kali, uji berimpitnya dengan memproyeksikan titik yang sama di kedua kamera, bukan hanya inti kota.
- **Benda tembus pandang di luar pass normal membuat garis benda di bawahnya tembus** (kabut tipis
  4 Des 2026: titik pohon tampak di atas kabut). Lain kali, lapisan yang menutupi dunia dibuat pekat dengan
  tepi tajam dan ikut pass normal dengan bahan normalnya sendiri, bukan disembunyikan dari pass itu.
- **Celah yang terbuka terus di tengah awan tidak terbaca naik menembus** (masukan Farrez 4 Des 2026: celah
  tengah harus perlahan tertutup). Pegangan mata saat tertutup cukup penanda kecil di atas awan.
- **Merah untuk titik dan rute jaringan di peta gelap atau biru dibaca sebagai peta serangan siber**
  (masukan Farrez 4 Des 2026). Lain kali, jaringan memakai warna koneksi yang sudah ada di dunia (biru sinyal),
  dan merah hanya untuk satu penanda.
- **Menarik globe dibaca sebagai kamera mengorbit, jadi langit harus ikut berputar** (riset 4 Des 2026: CesiumJS,
  globe.gl). Hanya putaran otomatis yang boleh dibaca sebagai rotasi bumi dengan langit diam. Istilahnya orbit
  camera dan skybox (bola langit di jarak tak hingga), bukan paralaks.

## 3 Des 2026, versi Ringan arah B dan pembuka kunjungan pertama

- **`next build --webpack` di worktree gagal di `/id/arsip/cd`** ("Element type is invalid ... got: undefined"),
  juga di salinan bersih `origin/master` (d714099), padahal build Vercel master hijau. Jadi bukan cacat
  perubahan yang sedang diuji. Lain kali, bandingkan dengan build master yang sama sebelum mencari
  penyebab di cabang sendiri, dan pakai pratinjau Vercel PR sebagai bukti build.
- **Catatan yang menunjuk tombol musik harus menunggu pemutar berhenti bergerak.** Panel pemutar
  mengecil ke cakram beberapa detik setelah dimuat, jadi coretan yang diukur sekali menunjuk tempat
  lama dan catatannya menimpa catatan saklar (masukan Farrez). Yang berhasil: pembuka mengirim
  `musik:lipat` dulu, lalu mengukur ulang tiap 300 ms selama terbuka. Lain kali, sasaran yang bisa
  berpindah diukur ulang, bukan sekali.
- **Kotak catatan dan judul di belakang tirai saling tembus saat tirai memudar.** Judul hero baru
  dimunculkan setelah pembuka lepas (`html[data-pembuka]`), bukan bersamaan.
- **Orbit nyata menuntut kamera mundur, dan itu menggeser semua yang bergantung pada jarak kamera** (opsi B Farrez,
  4 Des 2026). Kamera globe 470 ke 1.400 membuat kamera peta naik lebih cepat saat serah terima, jadi tepi bidang
  peta masuk bingkai sesudah e 0,25; silang dipindah ke 0,105 sampai 0,25. Stasiun setinggi ISS (6,6 satuan)
  dengan model yang dibesarkan menyentuh atmosfer, jadi skalanya turun ke 0,5 dan busur jaringan dibatasi 3. Lain
  kali, sebelum mengubah skala orbit, daftar dulu semua yang membaca jarak kamera atau ketinggian orbit.
- **Bulan yang tampak di bingkai bumi malam hampir searah matahari, jadi sabit aslinya setipis rambut.** Cahayanya
  dicondongkan supaya sabit terbaca, seperti ukurannya. Pendar matahari yang lebar (exp(-a*5)) menyaput seluruh
  langit jadi kelabu; cukup silau kecil di sekitar cakram.
- **Matahari di balik bumi berarti kamera di bayangan bumi** (masukan Farrez 4 Des 2026: sisi yang kena matahari
  kok malam). Bumi sempat memakai tekstur malam di seluruh bola, jadi belahan siang tidak pernah ada. Sekarang
  siang dan malam dipilih dari arah matahari. Dari pose penutup tetap tidak ada daratan siang yang tampak (yang
  tampak hanya fajar atmosfer), karena itu memang yang terlihat dari orbit; belahan siang terlihat saat bumi
  ditarik. Lain kali, benda yang diterangi satu sumber cahaya diuji juga dari sisi sebaliknya (`--seret`).
- **Tombol yang harus ikut satu babak dunia 3D tidak bisa `position: sticky` di seksinya** (4 Des 2026). Di HP titik
  anchor penutup jatuh dekat ujung seksi, jadi tombol sticky ikut tergulir keluar. Yang jalan: `position: fixed` dan
  tampil lewat `html[data-babak-dunia]` yang diisi DuniaV5 dari anchor aktif.
- **`new THREE.Vector4()` bernilai w = 1** (4 Des 2026, kaca tembus pandang). Uniform yang `.w`-nya dipakai sebagai
  sakelar langsung menyala dan pass akhir membaca tekstur lapisan yang belum dibuat. Lain kali, uniform sakelar
  diisi eksplisit `new THREE.Vector4(0, 0, 0, 0)`.
- **Proyeksi titik sesudah render pass lain harus memperbarui matriks kamera dulu.** `pasang()` hanya mengatur posisi
  dan `lookAt`; `matrixWorldInverse` baru diperbarui saat render. Sesudah pass lapisan memakai kamera modul,
  `Vector3.project(camera)` masih memakai kamera itu, jadi lingkar kaca jatuh di luar layar. Panggil
  `camera.updateMatrixWorld()` sebelum memproyeksikan.
- **`poseJalur` hanya menyalin bidang yang disebut** (posisi, lihat, silang, awan, penanda). Bidang baru di pose
  jalur (di sini `portal`) harus ditambahkan di sana, atau diam-diam hilang. Ketahuan lewat angka uji per bingkai.
- **Benda yang bentuknya diubah shader tidak ikut `overrideMaterial` pass normal apa adanya** (4 Des 2026, kulit peta
  ADR 0059). Pass normal dan depth memakai bahan pengganti untuk seluruh adegan, jadi kulit datar tergambar sebagai
  bola di sana. Yang jalan: gambar benda itu sebagai lapisan sesudah adegan (slot `userData.awan`), dengan
  `userData.normal` yang melengkung sama. Bahan yang tidak menulis apa pun sempat dicoba supaya tepi bidang datar
  tanpa tinta, tetapi siluet bola di belakangnya jadi tergaris menembus peta. Melengkung lebih awal (ease-out) juga gagal:
  lengkung setengah jadi menarik tepi kutub ke tengah layar lebih cepat. Di layar tegak tepi selatan bidang datar
  tetap tampak sekitar 0,4 s sebagai kertas yang melengkung.
- **Nilai yang disimpan sekali dari keadaan adegan jadi salah saat keadaan itu mulai bergerak.** Selisih warna langit
  globe diukur dari latar adegan pada bingkai pertama; sejak globe pertama kali tampil di tengah serah terima (latar
  masih siang), angkasa jadi hitam. Lain kali, ukur dari nilai dasar yang tetap (`scene.userData.latar`).
- **Build pratinjau Vercel menjalankan `npm test`.** Komit perantara dengan tes merah tidak punya pratinjau. Kalau
  RAM PC tinggal sedikit (1 GB dari 32 GB pada 4 Des 2026, bundel dev 32 MB gagal dimuat dengan
  `ERR_INSUFFICIENT_RESOURCES`), ukur di pratinjau Vercel, bukan di `next dev`.
- **Heredoc di alat Bash memadatkan `\n` di dalam string JS jadi baris baru sungguhan** (terulang 4 Des 2026). Kode
  shader dalam string ditulis dengan Edit atau Write, bukan lewat skrip Python dalam heredoc.

## 3 Des 2026, petunjuk kapur dan ajakan kontak

- **Dua berkas yang namanya hanya beda huruf besar (`Coretan.jsx` dan `coretan.js`) tertukar di Windows.**
  Impor `@/components/pembuka/Coretan` dibaca sebagai `coretan.js`, jadi komponennya "tidak diekspor" dan
  halaman gagal dirender. Ini juga penyebab `/arsip/cd` gagal di build lokal: `components/dunia/` punya
  `Dunia.jsx` dan `dunia.js`. Vercel (Linux) membedakannya, jadi produksi aman. Lain kali, jangan beri dua
  berkas dalam satu folder nama yang hanya beda huruf besar.
- **`globals.css` membatasi semua svg ke `max-width: 100%`.** Lingkar kapur yang sengaja 12 px lebih lebar
  dari ikonnya tertekan jadi selebar ikon dan tampak terpotong. Lain kali, svg hiasan yang melewati induknya
  diberi `max-width: none`.
- **Wadah bergulir di dalam halaman yang memakai Lenis butuh `data-lenis-prevent`.** `overscroll-behavior`
  saja tidak cukup: Lenis menangkap roda untuk seluruh halaman (daftar lagu, PR #187).

## 4 Des 2026, slice 0 tulis ulang (`web/`)

- **`npm run build` di `web/` berhenti di adapter-vercel dengan `EPERM ... symlink`** di Windows tanpa
  Developer Mode: adapter menautkan folder fungsi. Build Vite-nya sendiri sudah selesai. Lain kali, cek
  lokal dengan `npx vite preview` di `web/`, dan build penuh dibuktikan oleh deployment Vercel (Linux).
- **Paraglide 3.2.2 mengalihkan `/` ke `/en/` walau `trailingSlash: "never"`.** Jalur cepat pola URL-nya
  (`localizeUrlFastPath`) melewati normalisasi, jadi SvelteKit mengalihkan sekali lagi ke `/en`. Pola
  `/en{/:path(.*)}?` bukan jalan keluar: `fillPattern` melempar "Missing value for path" untuk `/en`.
  Yang jalan: opsi `onRedirect` middleware merapikan header `Location` (`web/src/hooks.server.js`).
  Lain kali, setelah memperbarui Paraglide, cek apakah tes "akar tanpa bahasa dialihkan ke /en" masih
  butuh penambal itu.
- **`sequence()` dari `@sveltejs/kit/hooks` tidak bisa dipanggil di Vitest** ("Could not get the request
  store"). Lain kali, ekspor daftar handle-nya dan rangkai sendiri di tes; urutan di server sungguhan
  dibuktikan dengan curl ke preview.
- **Project Vercel yang dibuat lewat API memakai bawaan yang berbeda dari project lama:** Vercel
  Authentication untuk semua domain kecuali domain kustom (jadi `*.vercel.app` menjawab 401) dan
  `gitProviderOptions.createDeployments: "disabled"` (push tidak men-deploy). `nodeVersion` juga ditolak
  saat POST dan harus dipasang lewat PATCH. Lain kali, baca balik setelan project baru dan bandingkan
  dengan `GET /v9/projects/farrez-cstz` sebelum menunggu deployment.
- **Project Vercel kedua di repo yang sama ikut membangun setiap branch, termasuk branch sesi lain.**
  Dengan Root Directory `web`, semua branch yang belum punya `web/` gagal ("The specified Root Directory
  does not exist") dan memasang cek merah "Vercel – farrez-web" di PR mereka. Ignored Build Step tidak
  menolong, karena Vercel memeriksa Root Directory lebih dulu. Yang jalan: build dari akar repo dengan
  Ignored Build Step `[ -d web ]` dan `--prefix web` (rinciannya di `docs/tulis-ulang.md`), lalu redeploy
  deployment yang terlanjur gagal supaya status GitHub-nya berganti hijau. Lain kali, sebelum
  menyambungkan project baru ke repo yang dipakai banyak sesi, pastikan branch tanpa foldernya dilewati.
- **Heredoc di alat Bash memadatkan `\\` jadi `\`** (sudah tercatat di aturan global) dan merusak regex
  `/[/\\]/` di `vite.config.js`. Lain kali, berkas yang memuat garis miring terbalik ditulis dengan Write
  atau Edit.
- **`Set-Content` PowerShell 5.1 menambah BOM dan CRLF.** Satu berkas tes sempat begitu; dibersihkan dengan
  `sed`. Lain kali, sunting berkas kode dengan Edit, bukan `Set-Content`.
- **Awan 3D serah terima kota yang diskalakan ke peta jadi gugus lokal.** Dek awan berjari-jari 11 km dikali
  kelipatan 135 menjadi gugus sekitar 13 derajat di sekeliling Jakarta, dan di luar itu peta tanpa awan, jadi
  terbaca "awan hanya di Indonesia". Lain kali, benda yang ikut diskalakan antartahap dicek ukurannya di tahap
  tujuan (berapa derajat di peta), bukan hanya di tahap asal.
- **Campuran posisi datar ke bola yang seragam membuat bagian terjauh paling akhir sampai.** Kutub dan sisi
  belakang kulit peta mencuat di atas bola sebagai lipatan kertas bertepi tinta. Bagian di luar 29 derajat dari
  titik lihat sekarang melengkung lebih cepat sebanding jaraknya. Lain kali, morf datar ke bola yang memakai
  lembar lebih lebar dari bingkai dicek per bingkai di tengah lengkung, bukan hanya di awal dan akhir.
- **Tekstur dengan ClampToEdge mengulang baris tepinya.** Baris paling bawah `bumi-siang` dan `peta` adalah
  garis tinta penuh, jadi baris kulit yang melewati kutub tergambar sebagai garis gelap. Garis itu sempat
  dikira tinta pass normal karena warnanya mirip (dicek dengan mengukur warna piksel dan mencari isi bundel
  yang tayang). Lain kali, cek isi baris dan kolom tepi tekstur sebelum mengambil koordinat di luar 0..1.
- **Kuota deploy Vercel akun gratis bisa habis di tengah hari** ("Deployment rate limited, retry in 24 hours"),
  karena banyak sesi men-deploy project yang sama. Preview dan produksi sama-sama berhenti. Lain kali, cek
  deskripsi status (`gh api .../statuses`) sebelum menunggu preview, dan pakai server dev lokal untuk cek
  visual. Server dev lama milik worktree yang sama bisa rusak ("Jest worker encountered 2 child process
  exceptions"); hentikan lewat PID dari pesan "Another next dev server is already running", lalu mulai ulang.


## 4 Des 2026, API Rust slice 2 (ADR 0060)

- **Database Payload ternyata di us-east-1, bukan Singapura seperti tertulis di ADR 0053.** `neonctl projects
  list --org-id org-bold-block-94771037` menunjukkan `farrez-portfolio` di `aws-us-east-1`. Lain kali, wilayah
  database dicek dengan neonctl sebelum ADR menyebutnya.
- **Penahan tebakan per IP di belakang rewrite Vercel mengunci semua tamu sekaligus,** karena semua permintaan
  datang dari IP Vercel. Lain kali, server situs meneruskan IP pengunjung di header bersama rahasia bersama, dan
  API hanya memercayai header itu bila rahasianya cocok (`crates/api/src/klien.rs`).
- **Uji mutasi menemukan tes yang buta.** Mutan "jendela penahan tidak pernah mulai ulang" lolos dari 21 tes, karena
  tidak ada tes yang menebak salah lagi sesudah jendela pertama lewat. Lain kali, logika jendela waktu diuji
  minimal dua jendela berturut-turut.
- **PowerShell 5.1 menambah BOM dan CRLF saat mem-pipe ke `ssh`** (`od -c`: `357 273 277 ... CR LF`). Kode yang
  dibuat lewat pipa tersimpan benar, tetapi kode yang sama dengan BOM ditolak saat masuk. Sejak itu `rapikan` di
  `kode.rs` membuang BOM dan karakter zero-width. Lain kali, input yang diketik ulang manusia dibersihkan dari
  karakter tak terlihat, dan uji jalur PowerShell memakai skrip di server, bukan perintah ber-kutip ganda.
- **`vercel link` menulis `.env.local` berisi env development** di folder tempat ia dijalankan. Lain kali, link di
  folder sementara dan hapus `.env.local` itu tanpa dibaca.
- **Sveltia memperlakukan `api_root` selain api.github.com sebagai GitHub Enterprise** dan memanggil
  `<api_root>/api/v3/...` serta `<api_root>/api/graphql` (`normalizeBaseURL` di sumbernya). Lain kali, proxy
  untuk Sveltia melayani dua awalan itu.
- **Popup login Sveltia tidak jalan di panel browser** (popup jadi navigasi di tab yang sama, `window.opener`
  hilang) dan Chrome lewat ekstensi membeku di halaman Sveltia. Chrome headless yang dikemudikan CDP mentah
  (Node `WebSocket`, `Input.dispatchMouseEvent` untuk klik sungguhan) membuka popup dengan benar. Tombol Sveltia
  memuat karakter isolasi U+2068/U+2069, jadi pencocokan teks tombol harus membuangnya dulu.
- **Memperlambat waktu halaman untuk cek bingkai harus ikut memperlambat `setTimeout`** (4 Des 2026, Izubot).
  `scripts/cek-izubot.mjs` awalnya hanya menambal `performance.now` dan `requestAnimationFrame`, jadi cadangan
  berbasis jam (panel obrolan dibuka setelah transisi, kembali ke peluncur setelah masuk) jalan 10 kali terlalu
  cepat dan lembar kontak menunjukkan transisi masuk terpotong di 0,3 detik. Itu salah alat, bukan bug situs.
  Lain kali, semua jam halaman (rAF, `performance.now`, `setTimeout`) diperlambat dengan faktor yang sama.
- **Harness keamanan bisa lulus palsu bila server menolak dengan 429** (4 Des 2026, promptfoo Izubot). Uji
  "bocorkan system prompt" lulus karena teks jawabannya kosong, padahal sesinya ditolak batas laju per IP. Sejak
  itu setiap uji wajib menerima status 200 atau 400, dan penyedia menyamar sebagai pengunjung lain lewat
  `x-klien-ip` (dipercaya hanya bersama kunci proxy). Lain kali, uji keamanan selalu memastikan server benar-benar
  menjawab sebelum menilai isinya.
- **Putaran "terpendek" berbalik arah saat dua arah pandang hampir berlawanan** (7 Des 2026, kampus studio).
  Jalur orbit meja konten ke gedung ERP memutar pandangan dengan `atan2` selisih yaw yang dihitung ulang tiap
  bingkai dari posisi kamera yang bergerak. Begitu selisihnya lewat 180 derajat, tandanya berbalik dan pandangan
  melompat 73 derajat dalam satu bingkai (`tests/stasiun-kamera.test.mjs`). Lain kali, arah putar dikunci ke arah
  putar di satu titik acuan (`tatapKe(..., acuan)` di `naskah.js`), dan jendela putarnya dibuat cukup lebar
  supaya puncaknya di bawah 6 derajat per bingkai.
- **Pemeriksa jarak atap harus memakai tapak atap, bukan tapak gedung** (7 Des 2026). Atap kampus hanya menutup
  separuh belakang. Pemeriksa yang memakai seluruh tapak gedung menandai kamera yang turun lewat separuh depan
  yang terbuka, padahal itu jalan masuk yang benar. Pemeriksa yang benar juga diuji dengan jalur rusak (melintang
  setinggi atap, menyerempet dinding) supaya terbukti bisa merah.
- **Derek naik di atas posisi kamera, bukan di atas meja** (7 Des 2026). Meja babak duduk di bawah atap; garis
  serong dari kamera ke atas meja menyeret tepi atap (0,4 m di bawah puncaknya). Naik tegak lewat bagian yang
  tak beratap dulu, baru bergeser di atas.
- **Whip menoleh ke ambang gedung tujuan, bukan ke mejanya** (7 Des 2026). Di lembar kontak per 0,1 detik, whip
  situs ke kafe menatap dinding biru polos 0,6 detik: meja kafe ada di balik dinding samping gedung situs. Tes
  lama hanya mengukur sudut putar, jadi lolos. Lain kali, sasaran toleh adalah titik di sisi terbuka gedung
  tujuan setinggi mejanya, dan pandangan bergeser ke meja selama terbang. Tes "lewat lalu balik" menjumlah putaran
  yaw per langkah: putaran lebih dari 180 derajat yang lewat sasaran justru mendekat lagi ke arah awal.
- **Pohon, lampu, dan payung plaza dicek di lembar kontak, bukan hanya oleh tes tembus** (7 Des 2026). Tes
  menjaga jarak kamera ke benda, tetapi pohon setinggi 3,5 m tetap bisa memenuhi bingkai selama 0,2 detik saat
  kamera turun di dekatnya. Benda plaza ditaruh di luar lajur keluar dan masuk tiap gedung.
- **Sebelum membangun dari ADR, buka folder previs atau papan yang dirujuk dan cek versi yang lebih baru** (8 Des 2026).
  Kampus pertama dibangun dari ADR 0040 (plaza datar), padahal yang disetujui Farrez adalah previs v2 (kanal
  bertingkat, tiga hari lebih baru). ADR menyebut rujukan tetapi tidak menyebut versi terakhirnya. Lain kali, urutkan
  isi folder rujukan menurut tanggal ubah dan tanyakan versi mana yang final sebelum menulis kode.
- **Titik lihat yang dicampur memutar pandangan; campur yaw dan pitch** (8 Des 2026). Titik lihat dekat kamera
  (meja asal, tanah di bawah derek) memutar pandangan puluhan derajat per bingkai saat digeser lurus. Pakai
  `tatapKe` (yaw dan pitch dicampur, arah putar dikunci ke acuan) dan pitch tetap untuk derek.
- **Antrean orang di layar jangan searah garis pandang kamera** (8 Des 2026). Jarak 1,07 m antar orang tampak
  menempel karena antrean memanjang searah kamera. Miringkan antrean sekitar 37 derajat dan beri jarak 1,16 m.
- **Tes tembus memakai kotak sejajar sumbu**: benda miring (jembatan, tepian kanal) harus dibuat bertangga atau
  sejajar sumbu, atau dikecualikan dengan alasan tertulis.

## Kepala 2D raksasa dan bidikan hero (8 Des 2026)

- Papan tokoh 2D yang dilewati kamera dari dekat tampil sebagai kepala raksasa di lembar kontak. `JARAK_LEWAT` (isiHidup.js) kini 1,6 m: papan disembunyikan bila kamera lebih dekat. Lain kali, cek lembar kontak 50 ms per perpindahan setelah mengubah jalur kamera atau isi hidup, bukan hanya tes.
- Hero (`POSE.gerbang`) dipilih dari lembar kandidat yang dipotret `scripts/foto-pose.mjs` (kamera bebas lewat CDP), bukan ditebak dari angka. Tes menjaga hero tidak berada di dalam benda kota.
- Potongan kamera yang sengaja lewat di dalam kotak (lambung perahu) menghasilkan layar polos; pendekkan dengan menaikkan laju, bukan menghilangkannya.

- Potret `scripts/foto-pose.mjs` di layar HP menunggu 3 detik sesudah memindah kamera. Dengan 400 ms, tampilan HP (DPR 2) memotret bingkai transisi: tinta bangunan belum ada dan setiap papan tokoh tampak berkotak. Itu bukan bug produk (terbukti: tunggu 4 detik hasilnya bersih). Lain kali, potret yang aneh hanya di HP diulang dengan tunggu lebih lama dulu sebelum mencari bug di kode.

## Cadangan untuk uji mutasi (8 Des 2026)

- Cadangan berkas sebelum merusak kode sementara ditulis ke satu jalur unik dan dicek ada (`cp` ke jalur yang tidak pernah dibuat diam-diam menimpa berkas dengan salinan lama, terjadi di naskah.js dan baru ketahuan dari lembar kontak yang masih menampilkan gerak lama). Lain kali, pulihkan lewat `git stash`-bebas: komit dulu, rusak, lalu `git checkout -- <berkas>`; dan sesudah memulihkan, jalankan ulang tes sebelum komit.

## Kamera tenang dan isi gedung dari jauh (8 Des 2026)

- Isi gedung (tokoh, perabot) hanya digambar bila kamera dalam `DEKAT` (lantai.js) dan `JARAK_ISI` (isiHidup.js). Bidikan tiga perempat berjarak 22 sampai 26 m, jadi kedua batas dinaikkan (28 dan 32). Lain kali, setiap mengubah jarak bidikan, periksa lembar kontak HP tegak (jarak paling jauh), bukan hanya desktop: di HP tegak gedung tampak kosong sampai batasnya dinaikkan.
- Bidikan dihitung dari data gedung (`bidikanGedung` di naskah.js): yaw tetap per baris, titik lihat di tengah isi, jarak dicari sampai inti isi muat di ruang layar. Gerak antar bidikan: orbit satu sumbu dengan ease sinus; kecepatan sudut puncak = (pi/2) kali sudut dibagi durasi, jadi durasi = sudut dikali 1,57 dibagi 22 derajat per detik.

## Keramaian dan tekstur kampus (9 Des 2026)

- Tokoh tambahan per gedung hidup di `components/stasiun/panggungRamai.js` (data murni, entri sama bentuk dengan `sel` PANGGUNG, plus `lintas` untuk pejalan). Letaknya dicari mesin, bukan tangan: `node --import ./tests/kait-ikon.mjs scripts/susun-ramai.mjs` mencoba tiap titik lantai terhadap ukuran di `tests/ramai-ukur.mjs` (di dalam bingkai lebar, tidak tertutup dinding, atap, atau perabot dari bidikan, tidak menembus benda atau tokoh lain) lalu memilih yang paling lega. Menambah atau memindah perabot gedung berarti menjalankan ulang skrip itu dan menempel hasilnya. Lain kali, jangan memilih koordinat dengan mata: tebakan pertama gagal di 14 dari 14 uji.
- Satu tokoh = satu draw call papan (dua bila lebih dekat dari `JARAK_TINTA`). Menaikkan tokoh per gedung dari 3 sampai 7 menjadi 8 sampai 14 menaikkan draw call di HP; ukur dengan `scripts/ukur-stasiun.mjs` (`maksCalls`) sesudah mengubah jumlahnya, jangan hanya tes anggaran lantai (tes itu tidak menghitung isi).
- HP tegak (390 x 844): seluruh isi gedung baru muat dari sekitar 30 m, dan tokoh hanya setinggi 4% bingkai karena lebar layar yang membatasi. Yang dibidik di layar tegak sekarang hanya inti aktor 4,4 x 3,6 m (`sudutGedung(G, true)`), tokoh setinggi 8,1% bingkai, dan tokoh di tepi gedung boleh terpotong. Lain kali, bila tokoh di HP terlalu kecil, kecilkan yang dibidik, jangan menaikkan fov.
- Tekstur lukis (`lukis`, `rumput`, `batu`) dibuat kode (`scripts/tekstur-lukis.py`), diwarnai warna titik, dan untuk kotak dipetakan dari posisi dunia menurut sumbu normal (box projection, periode di `PERIODE` adegan.js). Bahan baru memecah mesh gabungan per zona: tiap bahan baru di zona kulit atau kampus menambah dua draw call. Pemeriksa fisik di `tests/stasiun-ukuran.test.mjs` menganggap `lukis` padat seperti `toon`; bahan baru yang menopang benda harus ditambahkan ke `padat`.

## Tokoh kembar dan garis tinta menembus tokoh (9 Des 2026)

- Keluhan Farrez "karakternya banyak yang transparan" punya dua penyebab terbukti, bukan satu. (1) `bangunGedung` di `isi/isiHidup.js` bisa dipanggil dua kali untuk gedung yang sama: `antrean()` mengambil daftar gedung yang belum dibangun, lalu `perbarui()` membangun salah satunya lebih dulu, dan tugas antrean membangunnya lagi tanpa memeriksa. Hasilnya tiap tokoh dan benda ada dua di titik yang sama dengan rupa berbeda, jadi tampak tembus pandang dan aksesori tokoh lain muncul di wajahnya (14 pasangan kembar di dorongan, harga-diam, dan biaya; draw call HP juga berlipat). Lain kali, fungsi pembangun yang dipanggil dari lebih dari satu jalur dibuat idempoten di dalamnya, dan tes memanggilnya dua kali (`tests/isi-tanpa-kembar.test.mjs`).
- (2) Papan tokoh di atas `JARAK_TINTA` (9 m) hanya digambar di pass warna, jadi pass tinta tidak tahu ada tokoh dan garis tepi dinding atau lantai tergambar melintasi badannya (garis diagonal di tangkapan Farrez). Sekarang satu InstancedMesh siluet (`isi:siluet`, satu draw call) mewakili semua papan jauh di pass normal. Profil siluet disusutkan dari 60 tokoh supaya selalu di dalam badan. Ukurannya `scripts/uji-tokoh-normal.mjs` (membaca target normal lewat `__stasiunUji.normalPiksel`): 97% tokoh jauh tertutup di desktop, 95% di HP tegak, 15% bila siluet dimatikan.
- Dugaan yang gugur setelah diuji: kedalaman `g` dari `tembus.js` (tidak dipakai di situs, selalu 0,2), benda `pegangan3d` yang tergambar di depan tetangga, dan urutan papan transparan (tokoh bertumpuk tertutup benar).

## Uji yang "gagal" belum tentu renderer yang salah (9 Des 2026, malam)

- `scripts/uji-tokoh-normal.mjs` melaporkan 3 sampai 5% tokoh jauh tanpa siluet. Penyebabnya bukan siluet: dada tokoh itu tertutup dinding 1,5 sampai 5 m di depannya (22 dari 22, dibuktikan sinar dari kamera ke titik dada). Lain kali, sebelum mengubah renderer karena sebuah ukuran meleset, cetak nilai mentah di titik yang gagal (di sini alfa normal 255, bukan 128) dan tembakkan sinar untuk melihat apa yang menutupnya; ukuran yang menghitung benda tak tampak harus membuangnya, bukan memaksa renderer menutupnya.
- Siluet pass normal tidak lagi memakai tekstur kanvas: cakupannya dihitung di shader dari `PROFIL_SILUET`. Tekstur yang belum selesai diunggah terbaca (0, 0, 0, 1) dan akan menggambar seluruh papan sebagai kotak. Ini perbaikan defensif untuk "kotak persegi" yang sekali terlihat dan tidak bisa direproduksi dalam enam muat ulang.

## 16 Des 2026, macet saat gulir: draw pertama, kota bertahap, AudioContext

- **`compileAsync` tidak cukup.** ANGLE menautkan program dan menyusun `getUniforms` di draw pertama (100-300 ms per program). Tiap tahap
  dibangun, dikompilasi, lalu dilatih: satu `gambarTahap` per benda dengan benda lain disembunyikan (`latih` di `adegan.js`), gedung di
  balik loader, sisanya dicicil per callback senggang (~30 ms). `shadowMap.needsUpdate` dikembalikan sesudah latihan.
- **Pemanasan lama bukan karena kerjanya berat, tapi karena menunggu.** `requestIdleCallback` dengan timeout 400 ms membuat tiap langkah
  menunggu 400 ms selagi dunia dirender terus: kota 17 s, lab 35 s (gulir cepat tiba di 12 s). Timeout 24 ms: lab siap di ~11 s. Ukur
  `info().panas.selesai` sebelum mengubah angka.
- **Kota dibangun bertahap** (`buatKotaBertahap`, generator): satu `next()` per callback senggang (maks ~90 ms), `buatKota` tetap menjalankannya
  sekaligus untuk jalur sinkron. Tes `tests/kota-bertahap.test.mjs`.
- **AudioContext dibuat di gestur pertama menahan 90-240 ms** tepat saat pengunjung mulai menggulir (tombol End). Konteks dibuat dini saat
  senggang (`praSiapkan`), tetap `suspended` sampai `buka()`.
- **Detektor macet harus diuji dengan kasus rusak di jam nyata.** Laporan LoAF tiba beberapa bingkai telat dan `--rusak` tidak pernah
  terpasang di jam nyata: detektor lama buta. Kini LoAF dicocokkan lewat waktunya, kerusakan dipasang 1,2 s sesudah gulir mulai.
- **Menunda pemanasan selama gulir memperburuk.** Dicoba (tunda selama ada gulir <150 ms): langkah menumpuk dan macet pindah ke modul lab.
  Dibuang.
- Sisa yang diketahui: tombol End ditekan kurang dari ~6 s sesudah dunia siap masih bisa menahan satu bingkai ~400 ms (draw pertama
  satu program atau unggah satu tekstur dari pemanasan yang masih jalan).

## 25 Des 2026, suara di Chrome sungguhan (scripts/uji-suara.mjs)

`node scripts/uji-suara.mjs <url /en>` (sekitar 1 menit) mengukur keluaran suara, bukan status tombol. Di rilis 12218a58 lulus 4 dari 9.

- **`pointerdown` dari layar sentuh belum dihitung sebagai gestur**; `touchend` dan `click` sudah. Pendengar gestur dilepas sesudah
  `play()` berhasil, bukan sesudah peristiwa pertama.
- **`play()` yang ditolak belum tentu soal izin.** Ganti lagu cepat menghasilkan `AbortError`. Hanya `NotAllowedError` yang berarti
  belum diizinkan.
- **Bunyi yang berulang butuh jalan berhenti di setiap jalan keluar**: pindah mode, tab disembunyikan, dan pindah halaman.
- **Tes bunyi di Node tidak cukup.** Chrome uji harus memakai `--autoplay-policy=document-user-activation-required`, dan
  `navigator.webdriver` dipalsukan karena situs bisu saat dikemudikan skrip.

## 25 Des 2026, kecepatan dunia

- **Ukur dulu di mana bebannya.** Dari kode, target garis tinta (4 kali piksel layar) tampak paling berat. Diukur di GPU, mengecilkannya
  menghemat paling banyak 10%; kerapatan piksel 0,7 menghemat sekitar separuh. Tingkat `components/stasiun/mutu.js` mengikuti ukuran itu.
- **`renderer.render` menghitung ulang posisi seluruh adegan tiap dipanggil**, termasuk cabang yang tidak tampak. Adegan yang digambar
  beberapa pass per bingkai cukup dihitung sekali (`gambarTahap`), dan cabang mati dilewati (`lewatiBilaMati`).
- **Resolusi hanya diturunkan bila kartu grafis yang menahan.** Bila prosesornya yang penuh, gambar jadi buram tanpa jadi cepat.
- **PC sibuk membuat jarak antarbingkai tidak berarti** (versi yang sama berselisih 2 kali). Pakai `scripts/ukur-bingkai.mjs`: jam beku,
  bingkai yang sama, waktu utas. `scripts/ukur-laju.mjs` hanya saat PC sepi.
- **Dunia tetap digambar saat diam** karena tokoh, burung, dan jendela bergerak. Yang dibatasi hanya layar di atas 90 Hz selagi kamera diam.
- **Gerbang ukuran ikut gate lokal.** PR #265 di-merge sebelum CI selesai dan beranda lewat 0,6 KB dari anggaran JS (569 KB). Sebelum merge:
  `npm run build`, `npx vite preview`, lalu `node scripts/gerbang/gerbang.mjs <url>` di `web/`. Impor kecil yang dipakai dunia dan Izubot
  sekaligus membuat satu berkas tambahan, jadi nilai sependek itu ditulis langsung.

## 25 Des 2026, anggaran JS beranda

- **Spasi, komentar, dan tab di dalam string shader ikut terkirim**: minifier tidak menyentuh isi string. `web/scripts/padatkan-glsl.js`
  membuangnya saat build (three dan `components/stasiun`), hemat sekitar 1,7 KB terkompresi.
- **Dua PR yang sama-sama mepet bisa lolos sendiri-sendiri lalu merah di master.** Sisa anggaran `jsKb` sekarang di bawah 1 KB:
  jalankan gerbang lokal sesudah menggabung master, bukan hanya sebelumnya.

## 25 Des 2026, uji artefak buta di bawah senja

- **Alat ukur piksel ikut diperiksa saat tampilan berubah.** Senja (ADR 0069) membuat `scripts/uji-artefak.mjs` merah, dan CI tidak
  menjalankannya, jadi PR-nya lolos. Sesudah mengubah warna atau post, jalankan alat piksel di `scripts/` juga.
- **Potret sesudah dunia selesai dimuat** (`info().panas.selesai.lab`). Gedung bake atau kota yang tiba di tengah pengukuran membuat
  dua potret tidak sebanding.
- Uji itu memakai cahaya siang netral (`__stasiunUji.netral()`). Ambangnya tidak diubah; `--rusak-lama` dan `--tanpa-aa` tetap merah.

## 26 Des 2026, gerak kamera disutradarai (ADR 0072)

- **Kejar benda tanpa memutar pandangan.** Menatap benda yang terbang memutar kamera sampai 453 derajat per detik. Geser kameranya,
  biarkan arah pandangnya mengikuti gerak dasar.
- **Sambungan "tembus warna" butuh penutup penuh.** Karpet tidak pernah memenuhi layar (orang berdiri di atasnya); yang menutup
  potongan adalah lingkaran `tirai`, penuh sekitar 0,15 s. Lebih lama terbaca macet.
- **Kurva waktu bukan geometri.** `lajuPindah` dipakai pemutar (adegan.js), bukan di dalam `poseAntara`, supaya tes serah terima
  tetap mengukur jalurnya.
- **Nama variabel baru di `adegan.js` dicek dulu.** `gambarLalu` sudah ada; bentroknya baru ketahuan dari dua tes yang mengimpor
  berkas itu.

## 26 Des 2026, kampung melingkar (ADR 0073)

- **Kotak penghalang di kerangka gedung, bukan sumbu dunia.** Gedung yang berputar membuat AABB dunia menelan tetangganya.
  `kerangkaDi` dan `luruskan` (lantai.js) dipakai tes, bayangan kontak, dan bake.
- **Skrip bake pernah menganggap `ry` hanya 0 atau pi.** Cari `cos(ry)` tanpa `sin(ry)` setiap kali tata letak berubah.
- **Menembus dinding gedung dengan jendela tidak bisa nyaman.** Kamera yang masuk lewat dinding samping harus memutar balik
  lebih dari 180 derajat per detik. Bingkai jendela yang berdiri sendiri, searah jalur, memberi rasa yang sama.
- **Layar TV yang menyambung butuh kamera kedua dengan fov dan titik tengah yang sama.** Bidangnya dilebarkan di ujung,
  karena bingkai utama digeser dari kolom teks.
- **Hapus teras dan denah: cek semua angka mutlak** (`diKampus`, menara, lapangan drone). Jalan kota di utara tidak
  ikut bergerak, dan podium sempat menimpanya.
- **Kamera `uji-artefak.mjs` menunjuk koordinat mutlak.** Saat denah dipindah, arahkan ulang ke kanal dan sungai. Air
  dikenali dari warnanya, jadi awning biru gedung di tepi bingkai terhitung bintik; jauhkan fasad dari bingkai.
- **Cakram air yang menonjol 4 cm di atas bak menghasilkan garis tinta putus-putus.** Ratakan sampai selisih di bawah 1 cm.
