# Paket gaya: kota hidup (9 Des 2026)

Kota di luar kampus dinilai Farrez "polos dan mentah": gedung kotak berwarna rata, pohon bola, jalan tanpa trotoar, zebra, lampu
lalu lintas, dan tanpa kemacetan. Paket ini memuat yang dipelajari dari rujukan, yang ditiru, dan angka yang dikunci tes.
Kode: `components/stasiun/kotaRinci.js` (data statis), `kotaLalin.js` (simulasi), `kotaAtlas.js` (tekstur), `kota3d.js` (gambar).

## Rujukan yang dilihat langsung (label: terbukti, dilihat di pane 9 Des 2026)

| Rujukan | Yang terlihat | Dipakai di sini |
|---|---|---|
| Ricks Clips, short "The Town Built Around a Button" (YouTube) | Rumah berkusen dengan daun jendela, pintu, cerobong bata, atap sirap, tiang lampu, pola paving berlingkar, semak; semua bertekstur lembut dan berukuran berbeda | Jendela berkusen dengan daun jendela dan kotak bunga, cerobong, atap berwarna dan pelana, tiang lampu jalan, paving trotoar |
| Cities: Skylines 2 (short, YouTube) | Deretan bangunan rapat, atap beragam (pelana, mansard, datar berperangkat), jendela menyala, jalan penuh kendaraan, pohon jalan | Atap pelana dan perangkat atap, jendela yang menyala saat senja, kendaraan dan antrean di lampu, pohon jalan |

Belum dilihat: SimCity 4/2013, Townscaper, Mini Metro, Two Point (hanya dari sumber tertulis di bawah).

## Riset tertulis (subagen peneliti, Opus; label V = dibaca di sumber primer, I = dari ringkasan)

- three.js `examples/jsm/generators/city` (MIT): generator kota instanced; angka lampu lalu lintas (kepala sinyal sekitar 4,7 m,
  rumah sinyal 0,36 x 0,95 x 0,32 m), mobil (sedan 4,5 m, SUV 4,6 m, taksi kuning), pejalan 1,75 m. **Hanya angkanya yang dipakai**;
  kodenya memakai material node (TSL), bukan WebGLRenderer klasik, jadi ditulis ulang. Siklus lampu dan antrean tidak ada di sana. (V)
- Cities: Skylines (Game Developer, 2015): lampu merah bekerja dengan melarang kendaraan masuk persimpangan; simulasi gerak 4 kali per
  detik dengan render menginterpolasi. Dipakai: tabel simulasi per 0,5 detik yang diinterpolasi. (V)
- SimCity Glassbox (GDC 2012): asap dan kendaraan adalah akibat keadaan simulasi, bukan hiasan acak. Dipakai: kendaraan berhenti
  karena lampu yang sama dengan yang digambar. (V)
- Townscaper (Game Developer, 2022): jendela dipotong stensil, detail kecil muncul otomatis di sekitar blok. Dipakai: detail lewat dekal, bukan geometri. (I)
- Pixel City (Shamus Young, 2009): satu tekstur jendela dipakai bersama semua gedung, jendela padam tetap diberi cahaya redup, sebagian
  gedung menyalakan satu lantai. Dipakai: satu atlas, hash per petak, redup bukan hitam. (V)
- Model pengemudi cerdas (IDM): Wikipedia dan traffic-simulation.de berbeda soal percepatan (0,73 / 1,67 dan 0,3 / 3,0 m/s2). Dipakai a 2,2 dan b 3,0
  karena kota ini berskala 1,7 kali kota nyata. Kode movsim berlisensi GPL-3.0 **tidak** disalin; rumusnya ditulis sendiri. (V)
- MUTCD 2009 (FHWA, normatif AS): garis putus-putus 3 m dengan celah 9 m; batang zebra 0,3 sampai 0,6 m; garis henti 1,2 m sebelum zebra;
  kuning 3 sampai 6 s; merah semua 1 sampai 2 s; kepala sinyal minimal 4,6 m di atas jalan. Dipakai dengan skala 1,7 kali. (V)
- Teknik performa: dekal dan tekstur, bukan geometri mikro (GPU memproses piksel per quad 2 x 2); jumlah verteks adalah faktor terbesar di HP. (V, forum modder: U)

**Tidak ditemukan atau tidak terverifikasi:** angka marka dan trotoar menurut peraturan Indonesia (PM 34/2014, PKJI), lebar trotoar NACTO,
jarak tiang PJU, lisensi repo kota prosedural selain three.js dan t-mw/citygen (MIT), tutorial Codrops kota isometrik, drone instancing.
Angka kota ini memakai standar AS yang terbaca dan skala visual, bukan standar Indonesia.

## Skala dan angka yang dikunci

Kota berskala 1,7 kali kota nyata (hatchback 7,5 m, pejalan 3 m); semua angka di bawah sudah dikalikan.

| Hal | Angka | Tempat |
|---|---|---|
| Siklus lampu | 36 s: sumbu x hijau 14 + kuning 2; merah semua 2; sumbu z hijau 14 + kuning 2; merah semua 2; fase tiap persimpangan bergeser | `faseLampu` |
| Pejalan mulai menyeberang | 2,5 s pertama fase merah kendaraan jalan itu (jalan 16 m selesai sebelum hijau) | `bolehSeberang` |
| Garis henti | 1,5 m sebelum tepi jalan yang diseberangi | `gerbangLoop` |
| Marka tengah | putus-putus 5 m dari 12 m; jalan 28 m: dua garis penuh dan dua garis lajur putus-putus | `kotaRinci.js` |
| Zebra | batang 0,6 m, celah 0,6 m, panjang 3,6 m, 1,2 m dari tepi jalan | `kotaRinci.js` |
| Trotoar | 1,7 m, bibir terang 0,35 m, hanya dalam 400 m dari kampus | `kotaRinci.js` |
| Kendaraan | 150 (75 di HP): hatchback 50%, SUV 17%, van 10%, truk 8%, bus 15% (satu per lingkaran, berhenti 6 s di halte) | `JENIS`, `susunLalin` |
| Kecepatan | 13 sampai 18 m/s (bus 11), pejalan 1,9 sampai 2,4 m/s | `susunLalin`, `susunOrang` |
| Pohon | bola 50%, kerucut 22%, tinggi 16%, semak 12%; delapan hijau, sedikit jingga dan merah muda | `jenisPohon`, `warnaPohon` |
| Gedung | warna per gedung kali 0,93 sampai 1,03; atap enam warna; pelana 55% dari rumah; cerobong 70% rumah beratap; perangkat atap 65% | `kotaRinci.js` |

## Fasad dan atlas

Satu atlas 512 x 128 (`kotaAtlas.js`): delapan kolom 64 x 64 (kantor, apartemen, rumah, menara, empat toko berkanopi), separuh atas lapisan
cat (kusen gelap, kanopi, papan nama, kotak bunga), separuh bawah lapisan kaca. Shader (`bahanFasad`, tambalan `MeshBasicMaterial`) mengambil
petak per bay dan lantai; warna kaca = `material.color` (siang biru pucat, senja kuning), tiap jendela menyala atau redup menurut hash bay-nya.
Satu draw call, 14,9 ribu verteks (dulu pita jendela 17,3 ribu).

## Anggaran

| | Sebelum | Sesudah |
|---|---|---|
| Verteks mesh statis kota | 94.195 | lihat laporan PR (ditegakkan tes: tidak lebih dari 94.195) |
| Draw call kota | 7 | 10 (jendela dan marka dekal, lensa lampu, pejalan) |

Penghematan yang membayar tambahan: kotak tanpa muka bawah (24 ke 20 verteks), batang dan tiang prisma segitiga tanpa tutup (24 ke 12),
kerucut dan limas tanpa alas, trotoar dan bibir hanya dalam 400 m dari kampus.

## Batas yang diketahui

- Tabel simulasi berulang tiap 600 detik dan keadaan akhirnya tidak sama dengan awalnya (diukur 15 Des 2026: 144 dari 150 kendaraan pindah median 126 m dalam satu bingkai). Sambungannya disembunyikan: kendaraan, pejalan, dan benangnya mengecil ke nol 1 detik sebelum dan sesudah sambungan (`skalaBatasTabel`). Ini menyamarkan lompatan, bukan membuat putarannya mulus; satu "napas" kota tiap 10 menit tetap terlihat.
- Kendaraan dari lingkaran berbeda yang berbagi jalan tidak saling menghindar di tikungan; lampu memisahkan arus lurus saja.
- Sumber Indonesia untuk marka dan trotoar tidak terbaca; angkanya standar AS yang diskalakan.
- Kendaraan tidak punya lampu rem dan lampu depan malam; pejalan hanya berayun naik-turun, tanpa animasi kaki.

## Putaran rujukan kedua (9 Des 2026, dilihat di Chrome PC lewat hasil pencarian YouTube)

Yang dilihat: kartu hasil dan miniatur Ricks Clips (kanal @RicksClips3000, 236 rb pelanggan: "The Town Built Around a Button", "They Literally Lifted an Entire City"), hasil pencarian Townscaper (First Look, Tips and Tricks, Shorts), dan hasil pencarian Cities: Skylines (parkir tepi jalan, lajur parkir, interchange). Video penuh tidak diputar, jadi ini pembacaan miniatur dan judul, label: dari melihat gambar, bukan dari gerak.

| Rujukan | Yang terlihat | Dipinjam |
|---|---|---|
| Ricks Clips, kota diangkat | fasad bata dengan kanopi hijau, jendela emas, langit senja ungu, ukuran tokoh kecil terhadap gedung | fasad bata dan kanopi sudah ada (atlas); palet senja |
| Ricks Clips, kota di sekitar tombol | lantai ubin, lentera di tiang, warna jenuh | tiang lampu jalan (ada) |
| Townscaper | rumah warna-warni beda rona per gedung, atap beda warna, ukuran tidak seragam | variasi warna gedung dan atap (ada) |
| Cities: Skylines | mobil parkir di tepi jalan, lajur parkir, armada campuran | armada campuran (dikerjakan sekarang); parkir tepi jalan (belum) |

Dikerjakan: tiga jenis kendaraan baru (taksi kuning, ambulans putih, motor kecil) tetap dalam satu InstancedMesh (draw call tidak naik), drone kurir 8 jadi 14 di desktop dan 4 jadi 6 di HP.

Putaran ketiga (sisa putaran kedua): mobil parkir di lajur tepi (116 buah, satu InstancedMesh statis, dibuang bila dekat lintasan mobil bergerak, gedung, pad blok lain, atau kampus), papan nama toko (kotak tipis berwarna di lantai dasar toko dalam 200 m dari pusat), lampu depan dan lampu rem sebagai bidang 2 segitiga di tiap kendaraan, dan kaki pejalan (dua kaki gelap). Anggaran: verteks statis kota 93.262 (batas 94.195), segitiga render sekitar 225 rb di desktop (master 208 rb, naik sekitar 8%), draw call kota sama (88).

Masih belum, dengan alasan: tekstur lukis (gambar Flow belum ada; bahan `lukis` masih abu-abu polos) 

## Putaran rujukan ketiga (10 Des 2026, Chrome PC; hasil pencarian dan kisi Shorts, bukan video diputar)

| Rujukan | Yang terlihat | Dipinjam |
|---|---|---|
| Ricks Clips, "The Spike Effect" (890 rb tayang) | jalan dengan taksi kuning besar sebagai aksen warna tunggal, mobil lain beragam di latar | taksi kuning dinaikkan dari 8% ke 12% armada supaya aksen kuning terbaca dari jauh |
| Ricks Clips, kisi Shorts lain (vault, terowongan, tenda) | tiap adegan satu warna dominan hangat dan satu aksen kontras, tokoh kecil di ruang besar | prinsip satu aksen per pandangan; sudah dipakai di palet kota |
| Two Point Hospital | diorama miring, ruang dan tokoh gemuk dengan siluet jelas, warna datar bersih | siluet pejalan dan kendaraan tetap besar dan sederhana, tidak ditambah detail kecil |
| Mini Metro | garis berkode warna di latar polos | kode warna lampu lalu lintas dan marka tetap bersih; tidak ditambah ornamen |
| Islanders | pulau low-poly, laut pastel, bangunan kecil bervariasi | variasi atap dan warna per gedung (sudah ada) |
| SimCity (2013) | hasil pencarian gagal dimuat (layar kosong); tidak dinilai | tidak ada |

Batas: ini pembacaan kartu dan miniatur, bukan gerak.

## Lampu kendaraan senja (10 Des 2026)

Lampu depan dan rem pindah dari geometri mobil ke mesh sendiri `lampu-mobil` (bahan tanpa bayangan, 2 segitiga per kendaraan) yang memakai buffer matriks mobil yang sama, jadi tanpa salinan per bingkai. Terangnya 0,5 siang sampai 1,0 senja lewat `aturSenja`. Ongkos terukur: draw call kota 88 jadi 89, segitiga sama (224 rb), waktu per bingkai desktop 18,1 ms (sebelumnya 16,4 sampai 18,8, di kisaran derau). Belum ada yang menyala seperti lampu sungguhan (tanpa pendar); hanya lebih terang.

## Variasi bangunan (15 Des 2026)

Gedung kota sebelumnya hanya berbeda warna dan tinggi: 122 menara berbentuk sama (badan dan satu mahkota 0,6) dan tiap jenis gedung
memakai satu kolom fasad. Putaran ini tidak memakai rujukan visual baru; rujukan yang dipakai tetap tabel di atas (Townscaper dan Islanders:
bangunan kecil bervariasi; Cities: Skylines 2: atap beragam). Label: terbukti dari baca kode dan pengukuran, bukan dari menonton ulang rujukan.

| Hal | Isi | Tempat |
|---|---|---|
| Mahkota menara | 40% satu kotak 0,6; 25% bertingkat (0,82 setengah bawah, 0,5 setengah atas); 20% lebar 0,88; 15% ramping 0,45 dengan antena 6 m | `susunMahkota` |
| Kolom fasad baru | kantor jendela pita (26% dekal kantor), apartemen balkon (34%), menara dinding kaca berkisi (35%), rumah berpintu (45%); atlas 8 jadi 12 kolom | `SEL`, `gambarAtlasFasad` |
| Dipilih per gedung | satu hash per gedung, jadi lantai atas satu gedung tidak mencampur dua rupa | `susunRinci` |

Aturan yang dikunci tes (`tests/stasiun-kota-variasi.test.mjs`): puncak mahkota di tengah jejak tetap setinggi `badan + mahkota` (hub sinyal
dan drone membaca titik itu), semua kotak mahkota di dalam jejak dan menumpu badan, antena di tengah dan menumpu puncak, tiap bentuk muncul
lebih dari 8% menara, tiap rupa fasad 20 sampai 60% dari pasangannya, dan atlas tidak punya dua kolom yang sama.

Ongkos terukur: verteks statis 93.262 jadi 94.106 (batas 94.195, sisa 89), draw call sama (12 mesh), atlas 512 x 128 jadi 768 x 128.
Kolom baru hanya terlihat dari jarak jauh karena kamera tidak pernah turun ke jalan; yang terbaca dari udara adalah siluet mahkota.
