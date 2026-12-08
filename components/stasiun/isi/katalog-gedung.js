// SALINAN dari previs studio-divisi (_referensi/portofolio-arah/studio-divisi/previs/katalog-gedung.js, diubah 2026-12-07_16:45), putaran 16 gaya B.
// Karya sendiri (sesi studio-divisi), dibawa ke situs lewat prosedur ATM: salinan apa adanya dulu, adaptasi di komit berikutnya.
// Katalog per gedung: aktivitas mana yang ada di gedung mana, objek 3D yang dipakai, dan letaknya terhadap tokoh.
// Pose, langkah aktivitas, dan benda 2D di tangan ada di katalog-aktivitas.js (didaftarkan saat modul ini dimuat).
//
// Letak objek dalam bingkai tokoh: [jenis, dx, dz, putar, dy]; +z = arah hadap tokoh, +x = kanan layar saat tokoh
// menghadap kamera. putar "hadap" = objek diputar menghadap tokoh. Aturan jarak (papan tokoh digeser 0,2 m ke
// kamera, lihat pasangKedalaman): tepi meja/konter di depan tokoh minimal 0,22 m dari tokoh, kursi seluruhnya di
// belakang tokoh (dz <= -0,08), papan/rak di samping berada di bidang tokoh atau sedikit di belakangnya.
// arah: arah hadap tokoh di dunia (bawaan Math.PI = menghadap kamera galeri). jalur: tokoh dan objek bergerak.
import "./katalog-aktivitas.js";

const O = (jenis, dx = 0, dz = 0, ry = 0, dy = 0) => [jenis, dx, dz, ry, dy];
const duduk = (meja, kursi = "kursiErgo") => [O(meja, 0, 0.59), O(kursi, 0, -0.1)]; // r16: 0,59 (dulu 0,53): tepi meja dalam 0,66 m menyentuh pangkuan; jarak bebas 6 cm
const SAMPING = -Math.PI / 2; // menghadap +x: dari kamera galeri terlihat dari samping
export const KATALOG = {
  kafe: { judul: "Kafe", isi: [
    { a: "seduh", label: "Menyeduh pour-over", objek: [O("konterBar", 0.55, 0.5)] },
    { a: "giling", label: "Menggiling kopi", objek: [O("konterBar", 0.15, 0.5)] },
    { a: "nampan", label: "Membawa nampan" },
    { a: "lapMeja", label: "Mengelap meja", objek: [O("mejaKafe", 0.05, 0.56), O("kursi", -0.55, 0.45, 1.2)] }, // r16: tepi meja 0,22 m dari tokoh (dulu 0,08 m: meja masuk ke kaki, alat/periksa-tembus.mjs),
    { a: "pel", label: "Mengepel lantai" },
    { a: "fotoMakanan", label: "Memotret makanan", objek: [O("mejaKafe", 0, 0.5)] },
    { a: "nongkrong", label: "Nongkrong", objek: [O("mejaKafe", 0.08, 0.56), O("kursi", 0, -0.1)] },
    { a: "ngopi", label: "Ngopi berdiri" },
    { a: "menunggu", label: "Menunggu pesanan", objek: [O("konterAmbil", -0.15, 0.5)] },
  ] },
  situs: { judul: "Studio situs", isi: [
    { a: "koding", label: "Koding dua monitor", objek: duduk("mejaMonitor") },
    { a: "pairProgramming", label: "Monitor lengkung, layar terbagi", objek: duduk("mejaLengkung") },
    { a: "videoCall", label: "Video call", objek: duduk("mejaKerja", "kursiErgoTerang") },
    { a: "kanban", label: "Menempel kartu kanban", arah: 0, objek: [O("papanKanban", 0.3, 0.5, 0)] }, // r16f: 0,4 -> 0,5, rambut tergambar di atas papan dari samping (pemeriksa piksel: 28 tampilan di 0,4, 12 di 0,45, 0 di 0,5). r16: 0,4 m, dulu 0,3 m: tiang papan menembus kepala. r15: orang berdiri 30-50 cm dari papan, papan 0,3 m ke sisi tangan penulis (jarak tangan di papan tokoh tetap di layar, lebar papan 3D menyempit saat serong; dihitung untuk 8 sudut). Dulu 0,45 m di tengah: dari serong tangan tampak di luar tepi papan
    { a: "whiteboard", label: "Menggambar di papan", arah: 0, objek: [O("papanTulis", 0.3, 0.6, 0)] }, // r16f: 0,35 -> 0,6. Rambut coily (bola sekitar 0,43 m) melintasi bidang papan dari sudut belakang miring dan tergambar di atas sudut papan (foto Farrez 5 Des); pemeriksa piksel (previs/periksa-piksel.js) 44 tampilan di 0,35 m, 6 di 0,55, 0 di 0,6. Dari samping tangan kini menunjuk, tidak menempel. r16b: 0,3 -> 0,35. Kepala chibi (jari-jari 0,3 m) setinggi tepi atas papan masuk 3-5 cm ke rangka saat menjelaskan (alat/ukur-tembus.mjs, kamera diputar di gedung penuh). Tangan tokoh 2D ada di bidang papan tokoh, jadi kontak spidol hanya di layar dan tidak berubah.
    { a: "standup", label: "Rapat berdiri", objek: [O("tvDasbor", -0.85, -0.1, -2.62)] },
    { a: "tepukTangan", label: "Tepuk tangan, rilis sukses", objek: [O("tvRilis", 0.9, -0.05, 2.62)] },
    { a: "frustrasi", label: "Bug tak ketemu", objek: [O("mejaBerdiri", 0, 0.52)] },
  ] },
  konten: { judul: "Studio konten", isi: [
    { a: "operatorKamera", label: "Operator kamera", objek: [O("tripod", 0.08, 0.56)] }, // r16: ujung gagang pan 0,22 m dari badan (dulu 0,12 m: masuk ke dada),
    { a: "talent", label: "Bicara ke kamera", objek: [O("ringLight", 0.5, 0.95, "hadap")] },
    { a: "reflektor", label: "Memegang reflektor", objek: [O("softbox", 0.9, 0.55, "hadap")] },
    { a: "podcast", label: "Siaran podcast", objek: [O("mejaPodcast", 0, 0.67), O("kursiErgo", 0, -0.1)] }, // r16h: meja 8 cm lebih jauh dari duduk(); dari belakang-atas ujung dudukan kursi (23 cm di balik punggung) dan tepi meja (19 cm) tidak bisa dipisah satu bidang
    { a: "editVideo", label: "Mengedit video", objek: duduk("mejaTiga") },
    { a: "fotoProduk", label: "Memotret produk", arah: SAMPING, objek: [O("mejaFoto", 0, 0.62), O("softbox", 0.98, 0.36, Math.atan2(1.04, -0.2))] }, // softbox di sisi meja, 45 derajat ke produk (-0,06, 0,56); sisi +x supaya dari kamera galeri tidak menutup wajah
    { a: "clapper", label: "Clapperboard" },
    { a: "sutradara", label: "Mengarahkan syuting", objek: [O("monitorStand", 0.6, 0.4, "hadap")] },
  ] },
  erp: { judul: "Kantor ERP", isi: [
    { a: "periksaDokumen", label: "Memeriksa dokumen" },
    { a: "stempel", label: "Menstempel", objek: duduk("mejaDokumen") },
    { a: "hitung", label: "Menghitung", objek: duduk("mejaAio") },
    { a: "ketik", label: "Mengetik laporan", objek: duduk("mejaKerja") },
    { a: "fotokopi", label: "Fotokopi", objek: [O("printer", 0.1, 0.68)] }, // r16: baki kertas 0,2 m dari kaki (dulu 0,04 m),
    { a: "arsip", label: "Mengarsip", objek: [O("rak", 0.78, -0.06, Math.PI)] },
    { a: "rapat", label: "Rapat", objek: [O("mejaRapat", 0, 0.68), O("kursiErgo", 0, -0.1)] }, // r16c: 0,62 -> 0,68. Paha tokoh yang duduk masuk ke tepi meja rapat di detik 4,5 sampai 7,5 (sapuan gedung penuh; sapuan sel hanya detik 0,6/2,4/5)
    { a: "telepon", label: "Menelepon klien" },
  ] },
  ops: { judul: "Gudang ops", isi: [
    { a: "angkatKotak", label: "Mengangkat kotak", objek: [O("tumpukanAmbil", 0.05, 0.4)] },
    { a: "dorongTroli", label: "Mendorong troli", jalur: { jenis: "putar", r: 0.45, laju: 0.38, ikut: 0, depan: 0.6 }, objek: [O("troli")] },
    { a: "scanBarcode", label: "Memindai barcode", arah: SAMPING, objek: [O("rakGudang", 0, 0.78)] },
    { a: "checklist", label: "Mengecek stok", arah: SAMPING, objek: [O("rakGudang", 0, 0.8)] }, // r15: menghadap rak (dulu rak di belakang punggung)
    { a: "tataRak", label: "Menata rak", arah: SAMPING, objek: [O("rakTata", 0, 0.72), O("tumpukanAmbil", -0.72, 0.12, 0.3)] },
    { a: "sapu", label: "Menyapu" },
    { a: "operasi", label: "Mengoperasikan mesin", objek: [O("panel", 0, 0.42)] },
    { a: "rapat", label: "Mengemudikan forklift", arah: SAMPING, jalur: { jenis: "maju", jarak: 0.55, laju: 0.3, ikut: 0, depan: 0.12 }, objek: [O("forklift", 0, 0.12)] },
  ] },
  iot: { judul: "Lab IoT", isi: [
    { a: "solder", label: "Menyolder", objek: duduk("mejaLab") },
    { a: "rakitRobot", label: "Merakit lengan robot", objek: duduk("mejaRobot") },
    { a: "obeng", label: "Menguji papan sirkuit", objek: duduk("mejaUji", "kursiErgoTerang") },
    { a: "ukurMultimeter", label: "Mengukur tegangan", objek: [O("mejaTinggi", 0, 0.52)] },
    { a: "terbangkanDrone", label: "Menerbangkan drone", objek: [O("drone", 0.25, 0.75, 0, 1.4)] },
    { a: "amati", label: "Mengamati printer 3D", objek: [O("printer3d", 0, 0.5)] },
  ] },
  personal: { judul: "Ruang personal", isi: [
    { a: "sketsa", label: "Membuat sketsa", objek: [O("sofa", 0, -0.1), O("lampuLantai", -0.62, -0.15)] },
    { a: "gitar", label: "Bermain gitar", objek: [O("kursi", 0, -0.1), O("pot", 0.6, -0.15)] },
    { a: "baca", label: "Membaca", objek: [O("lampuLantai", 0.55, -0.1)] },
    { a: "siramTanaman", label: "Menyiram tanaman", objek: [O("pot", 0.55, 0.35)] },
    { a: "merenung", label: "Merenung" },
    { a: "duduk", label: "Duduk santai main gim", objek: [O("sofa", 0, -0.1), O("tvGame", 0.85, 1.0, "hadap")] },
  ] },
  umum: { judul: "Area umum", isi: [
    { a: "sapa", label: "Menyapa" },
    { a: "selfie", label: "Swafoto" },
    { a: "makan", label: "Makan roti" },
    { a: "ikatTali", label: "Mengikat tali sepatu" },
    { a: "bersandar", label: "Bersandar di dinding", objek: [O("dinding", 0, -0.42)] },
    { a: "duduk", label: "Duduk di bangku", objek: [O("bangku", 0, -0.1)] },
    { jalan: "hp", label: "Jalan sambil main HP" },
    { jalan: "bawaNampan", label: "Jalan membawa nampan" },
    { jalan: "kotak", label: "Jalan membawa kotak" },
    { lari: true, label: "Berlari" },
  ] },
  interaksi: { judul: "Interaksi berdua", isi: [
    { a: "salamanA", b: "salamanA", label: "Salaman" },
    { a: "tosA", b: "tosA", label: "Tos" },
    { a: "tunjukkanHp", b: "lihatHp", label: "Menunjukkan HP" },
    { a: "serahKotak", b: "terimaKotak", label: "Menyerahkan barang" },
    { a: "fotoBerdua", b: "gayaFoto", label: "Foto berdua", rapat: true },
    { a: "tertawaBersama", b: "tertawaBersama", label: "Tertawa bersama" },
    { a: "ngobrol", b: "ngobrol", label: "Mengobrol" },
  ] },
};
