// Peta Nusantara (babak langkah-kecil) dan globe malam (babak penutup) cerita v5, fase F5, sebagai
// data tanpa three.js supaya pose, jalur serah terima, dan orbit satelit bisa dites di Node
// (tests/stasiun-peta.test.mjs). peta3d.js mengubahnya jadi dua adegan three.js.
//
// Tiap tahap punya satuan lokalnya sendiri (storyboard-build.md §3): bilangan float32 dan depth
// buffer tidak cukup untuk meja 1 m sampai bumi dalam satu koordinat, dan logarithmicDepthBuffer
// tidak dipakai. Tahap gedung dan kota memakai meter di koordinat lantai kantor (lantai.js, kota.js).
// Peta: 6 satuan per derajat, pusat 118 BT 2 LS di titik asal, utara ke -z, bidang di y = 0
// (previs ADEGAN["langkah-kecil"]). Globe: jari-jari bumi 100 di titik asal (previs ADEGAN.penutup).
// Tekstur keduanya dipanggang jadi WebP oleh scripts/panggang-peta.mjs.

import { KLIEN } from "../../content/klien.js";
import { VARIAN } from "./satelit.js";

// ---- Peta Nusantara ----------------------------------------------------------------------------
// Kotak bujur dan lintang bidang peta [bujur barat, bujur timur, lintang selatan, lintang utara]:
// cukup lebar supaya tepinya tidak masuk bingkai saat kamera menjauh (di HP tepi bawah bingkai
// sampai sekitar 69 LS, dan saat mundur ke globe sampai 85 LS).
export const KOTAK_PETA = [20, 220, -90, 75];
export const SKALA_PETA = 6;
export const PUSAT_PETA = [118, -2];
export const keLokal = (lon, lat, y = 0) => [(lon - PUSAT_PETA[0]) * SKALA_PETA, y, -(lat - PUSAT_PETA[1]) * SKALA_PETA];
const [b0, b1, s0, s1] = KOTAK_PETA;
export const BIDANG_PETA = {
  lebar: (b1 - b0) * SKALA_PETA,
  dalam: (s1 - s0) * SKALA_PETA,
  pusat: keLokal((b0 + b1) / 2, (s0 + s1) / 2),
};
// Kota besar di peta: ibu kota provinsi dan kota terbesar dari Sabang sampai Papua. Jakarta titik merah, rute pertama
// satu cabang ke Surabaya, lalu jaringannya melebar ke semua kota lain sejalan gulir (susunRute). Koordinat dari
// Natural Earth populated places 10m (domain publik), dibulatkan 0,1 derajat.
export const KOTA_PETA = {
  jakarta: [106.8, -6.2],
  surabaya: [112.7, -7.3],
  medan: [98.7, 3.6],
  makassar: [119.4, -5.1],
  balikpapan: [116.8, -1.2],
  denpasar: [115.2, -8.6],
  jayapura: [140.7, -2.5],
  pontianak: [109.3, 0],
  palembang: [104.8, -3.0],
  pekanbaru: [101.4, 0.6],
  padang: [100.4, -1.0],
  bandarlampung: [105.3, -5.4],
  bandung: [107.6, -6.9],
  semarang: [110.4, -7.0],
  yogyakarta: [110.4, -7.8],
  mataram: [116.1, -8.6],
  kupang: [123.6, -10.2],
  banjarmasin: [114.6, -3.3],
  samarinda: [117.2, -0.5],
  manado: [124.8, 1.5],
  ambon: [128.2, -3.7],
};
export const RUTE_PETA = ["jakarta", "surabaya"];
// Penanda di atas bidang: titik Jakarta (jari-jari 3) dan cincinnya (5 sampai 6), cabang (2,4),
// kota lain abu-abu (2). Pusat titik di y = 2.
// Jaringan cabang di peta dan globe: bukan merah (masukan Farrez 4 Des 2026: titik dan garis merah terasa
// seperti peta serangan siber). titik dan rute di peta siang, malam di globe, glow di sekitar Jakarta.
// Biru sinyal, satu bahasa dengan benang sinyal di kota (dipilih Farrez dari papan
// _referensi/portofolio-arah/kota-stasiun/titik/, 4 Des 2026).
export const JARINGAN = { titik: 0x2f7fa6, rute: 0x2f7fa6, malam: 0x9fe0f5, glow: 0x5fb3d9 };
export const TITIK_PETA = { y: 2, jakarta: 3, cincin: [4.2, 4.7], cabang: 1.3, kota: 2 };
export const JAKARTA_PETA = keLokal(...KOTA_PETA.jakarta, TITIK_PETA.y);

// Rute melengkung naik di tengah, seperti previs: kurva kuadrat setinggi 10 + 12% panjangnya.
export function kurvaRute(dari = RUTE_PETA[0], ke = RUTE_PETA[1]) {
  const a = keLokal(...KOTA_PETA[dari], TITIK_PETA.y);
  const b = keLokal(...KOTA_PETA[ke], TITIK_PETA.y);
  const j = Math.hypot(...a.map((v, i) => v - b[i]));
  // rute pendek (Jakarta ke Bandung) tidak boleh jadi paku: tinggi dasarnya ikut panjang sampai 10
  const c = [(a[0] + b[0]) / 2, Math.min(10, j * 0.35) + j * 0.12, (a[2] + b[2]) / 2];
  return { a, c, b };
}

// Urutan jaringan melebar di babak langkah-kecil. Rute pertama (Jakarta ke Surabaya, "satu cabang dulu") tumbuh di k 0
// sampai 0,3; sesudah itu kota lain tersambung berurutan dari yang terdekat ke Jawa ke yang terjauh, tiap kota ke kota
// terdekat yang sudah tersambung, jadi Sumatra, Kalimantan, Sulawesi, Nusa Tenggara, dan Papua terisi seperti
// jaringan yang menyebar, bukan semua keluar dari Jakarta. Rute ke-j mulai di k 0,3 + 0,5 j / (n - 1) dan tumbuh
// selama 0,2, jadi yang terakhir selesai tepat di k = 1.
const gradasi = (x, y) => Math.hypot(KOTA_PETA[x][0] - KOTA_PETA[y][0], KOTA_PETA[x][1] - KOTA_PETA[y][1]);
export function susunRute() {
  const [awal, tujuan] = RUTE_PETA;
  const sisa = Object.keys(KOTA_PETA)
    .filter((n) => n !== awal && n !== tujuan)
    .sort((x, y) => Math.min(gradasi(x, awal), gradasi(x, tujuan)) - Math.min(gradasi(y, awal), gradasi(y, tujuan)));
  const rute = [{ dari: awal, ke: tujuan, mulai: 0, akhir: 0.3 }];
  const tersambung = [awal, tujuan];
  sisa.forEach((ke, j) => {
    const dari = tersambung.reduce((t, n) => (gradasi(n, ke) < gradasi(t, ke) ? n : t));
    const mulai = 0.3 + (0.5 * j) / Math.max(1, sisa.length - 1);
    rute.push({ dari, ke, mulai, akhir: mulai + 0.2 });
    tersambung.push(ke);
  });
  return rute;
}
export const SUSUNAN_RUTE = susunRute();

// Pose babak langkah-kecil (previs, fov sama dengan babak lain): Nusantara utuh, utara di atas.
export const POSE_PETA = {
  tahap: "peta",
  // titik bidik 3 derajat di timur previs supaya Papua tidak terpotong di tepi kanan
  posisi: [25, 370, 200],
  lihat: [20, 0, 5],
  fov: 38,
  tegak: { posisi: [0, 640, 90], lihat: [0, 0, 10], fov: 52 },
};

// ---- Globe malam -------------------------------------------------------------------------------
export const R_BUMI = 100;
// Bujur dan lintang ke titik di bola, sama dengan UV SphereGeometry three.js (tekstur equirectangular,
// bujur -180 di u = 0).
export function keBola(lon, lat, r = R_BUMI) {
  const fi = ((90 - lat) * Math.PI) / 180;
  const th = ((lon + 180) * Math.PI) / 180;
  return [-r * Math.sin(fi) * Math.cos(th), r * Math.cos(fi), r * Math.sin(fi) * Math.sin(th)];
}
export const JAKARTA_BOLA = keBola(...KOTA_PETA.jakarta);
export const TITIK_BOLA = { jakarta: 1.2, cabang: 0.8 };

// Pose babak penutup: kamera di atas Jakarta dan sedikit ke utara. Dengan orbit nyata kamera mundur sampai bumi
// sekitar seperlima tinggi bingkai dan cincin GEO (r 662) terbaca sebagai lingkar besar yang keluar bingkai di
// tepinya; kamera tetap jauh di luar GEO, jadi satelit GEO tidak pernah lewat dekat lensa.
const arahJkt = JAKARTA_BOLA.map((v) => v / R_BUMI);
const pos = (jarak, naik) => arahJkt.map((v, i) => v * jarak + (i === 1 ? naik : 0));
export const POSE_GLOBE = {
  tahap: "globe",
  posisi: pos(1400, 268),
  lihat: [arahJkt[0] * 10 - 40, 10, arahJkt[2] * 10],
  fov: 38,
  // HP: lebih dekat dari desktop supaya bumi tetap terbaca di layar sempit; cincin MEO dan GEO keluar di kiri dan
  // kanan. Titik bidik dinaikkan sebanding jarak, jadi bumi tetap di tengah ruang di atas kartu teks (adegan.js
  // menggeser bingkai HP 14% ke atas)
  tegak: { posisi: pos(1000, 159), lihat: [0, 77, 0], fov: 52 },
};

// ---- Langit globe -------------------------------------------------------------------------------
// Matahari, Bulan, dan Bima Sakti di bola langit (arah satuan, sebelum langit diputar oleh tarikan; masukan Farrez
// 4 Des 2026). Ditata dari kamera babak penutup desktop: bumi malam menghadap kamera, jadi matahari ada di belakang
// bumi, sedikit di dalam tepi kiri atasnya. Yang tampak dari situ adalah fajar di orbit: tepi atmosfer menyala jingga
// dan silau matahari mengintip dari balik tepi bumi. Bulan di atas kiri bumi, di arah yang hampir searah matahari,
// jadi tampak sebagai sabit tipis (sisi terangnya menghadap matahari). Saat bumi ditarik, langit berputar dan
// matahari bisa keluar dari balik bumi, sama seperti kamera yang benar-benar mengorbit.
const tambahV = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const kameraLangit = (() => {
  const d = POSE_GLOBE.posisi.map((v) => -v);
  const maju = ternormalLangit(d);
  const kanan = ternormalLangit([maju[1] * 0 - maju[2] * 1, maju[2] * 0 - maju[0] * 0, maju[0] * 1 - maju[1] * 0]);
  const atas = [kanan[1] * maju[2] - kanan[2] * maju[1], kanan[2] * maju[0] - kanan[0] * maju[2], kanan[0] * maju[1] - kanan[1] * maju[0]];
  return { maju, kanan, atas, jarak: Math.hypot(...d) };
})();
function ternormalLangit(v) {
  const j = Math.hypot(...v) || 1;
  return v.map((x) => x / j);
}
/** Arah di bola langit `sudut` radian dari pusat bumi (dilihat dari kamera desktop), condong ke `kanan` dan `atas`. */
function arahDariPusat(sudut, kanan, atas) {
  const { maju, kanan: K, atas: A } = kameraLangit;
  const j = Math.hypot(kanan, atas);
  const samping = tambahV(K.map((v) => (v * kanan) / j), A.map((v) => (v * atas) / j));
  return ternormalLangit(tambahV(maju.map((v) => v * Math.cos(sudut)), samping, Math.sin(sudut)));
}
// Jari-jari sudut bumi dari kamera desktop (sekitar 4,1 derajat).
export const SUDUT_BUMI = Math.asin(R_BUMI / kameraLangit.jarak);
export const LANGIT = {
  // pusat matahari 3% di dalam tepi bumi: sebagian besar cakramnya (0,27 derajat) tertutup, tepinya mengintip
  matahari: arahDariPusat(SUDUT_BUMI * 0.97, -0.55, 1),
  bulan: arahDariPusat(SUDUT_BUMI * 2.9, -0.7, 1),
  // Bulan dibesarkan sekitar 3,5 kali (aslinya 0,26 derajat, kurang dari 10 piksel di layar)
  jariBulan: 0.016,
  // Bima Sakti: pita miring yang lewat di belakang bumi dari kiri bawah ke kanan atas, pusat galaksi (bagian
  // terpadat) tepat di belakang bumi
  kutubGalaksi: ternormalLangit(tambahV(kameraLangit.kanan, kameraLangit.atas, -1)),
  pusatGalaksi: kameraLangit.maju,
};

// ---- Skala orbit ---------------------------------------------------------------------------------
// 1 satuan globe = 63,71 km (R_BUMI = 100 = 6.371 km). Semua ketinggian nyata (masukan Farrez 4 Des 2026, opsi B
// papan _referensi/portofolio-arah/kota-stasiun/skala-orbit, menggantikan pemampatan logaritmik ADR 0031): ISS
// 420 km (6,6 satuan di atas permukaan), LEO 1.000 km, MEO 20.200 km (r 417), GEO 35.786 km (r 662). Kamera babak
// penutup mundur supaya GEO masuk bingkai. Satelitnya sendiri tetap dilebih-lebihkan (satelit nyata 2 sampai
// 100 m); tanpa itu satelit lebih kecil dari satu piksel.
export const R_BUMI_KM = 6371;
// km per satuan: peta (bujur di khatulistiwa, 6 satuan per derajat) dan globe (100 satuan = jari-jari bumi)
export const KM_PETA = 111.32 / SKALA_PETA;
export const KM_GLOBE = R_BUMI_KM / R_BUMI;
export const radiusDariKm = (km) => R_BUMI * (1 + km / R_BUMI_KM);
// Bidang singgung bola di titik peta (x, z satuan peta): titik di bola L, arah timur E, atas U, utara N, dan skala s
// satuan peta ke satuan globe. Titik peta (x', z') ada di L + s((x' - x)E - (z' - z)N). Dipakai kamera serah terima
// peta ke globe (naskah.js kePola) dan kulit peta yang melengkung jadi bola (peta3d.js), jadi keduanya berimpit.
const arahSatuan = (v) => v.map((c) => c / Math.hypot(...v));
export function bidangSinggung(x, z) {
  const [lon, lat] = [x / SKALA_PETA + PUSAT_PETA[0], -z / SKALA_PETA + PUSAT_PETA[1]];
  const L = keBola(lon, lat);
  return {
    L,
    U: arahSatuan(L),
    E: arahSatuan(keBola(lon + 0.01, lat).map((v, i) => v - L[i])),
    N: arahSatuan(keBola(lon, lat + 0.01).map((v, i) => v - L[i])),
    s: KM_PETA / KM_GLOBE,
  };
}
/** Kebalikan radiusDariKm: ketinggian nyata (km di atas permukaan) dari jari-jari orbit di globe. */
export const ketinggianDariRadius = (r) => ((r - R_BUMI) * R_BUMI_KM) / R_BUMI;
export const LAPISAN = {
  // LEO klien di 1.600 km: masih LEO, dan cukup jauh di atas stasiun (420 km) supaya satelit yang dilebih-lebihkan
  // tidak menembus stasiun saat bidang orbitnya bersilangan
  leo: { km: 1600, nama: "LEO" },
  meo: { km: 20200, nama: "MEO" },
  geo: { km: 35786, nama: "GEO" },
};

// Satelit: semua klien (content/klien.js), satu bidang orbit tipis per kelompok seperti previs
// portoStasiun (storyboard-build.md §4a), tiap kelompok di satu lapisan (LEO, MEO, GEO). Jumlahnya dihitung dari
// data, tanpa satelit pengisi. Stasiun (modul lab, babak sesudahnya) mengorbit di bidangnya sendiri setinggi ISS
// (420 km), di bawah LEO klien.
const KELOMPOK_ORBIT = [
  { kelompok: "coderoach", lapisan: "leo", warna: 0xb9dcb0, miring: 0.35 },
  { kelompok: "mitraplus", lapisan: "meo", warna: 0xa9c4ec, miring: -0.25 },
  { kelompok: "pribadi", lapisan: "geo", warna: 0xf2d27a, miring: 0.8 },
];
export const ORBIT_KLIEN = KELOMPOK_ORBIT.map((o) => ({ ...o, r: radiusDariKm(LAPISAN[o.lapisan].km), klien: KLIEN.filter((k) => k.kelompok === o.kelompok).map((k) => k.slug) }));
export const ORBIT_STASIUN = { r: radiusDariKm(420), miring: 0.5, sudut: 0.9 };
const MIRING_Z = 0.25;
// Laju sudut (rad/s) mengikuti hukum Kepler: orbit dalam lebih cepat. Satu putaran orbit LEO sekitar 90 detik,
// GEO sekitar 200 detik, cukup pelan untuk dibaca sambil menggulir.
export const lajuOrbit = (r) => 0.05 * Math.pow(150 / r, 1.5);
// Titik di lingkaran orbit (bidang xz) diputar Rz lalu Rx, sama dengan Euler(miring, 0, z) three.js.
function diOrbit(r, miring, a) {
  const [x0, z0] = [Math.cos(a) * r, Math.sin(a) * r];
  const [cz, sz] = [Math.cos(MIRING_Z), Math.sin(MIRING_Z)];
  const [x, y] = [x0 * cz, x0 * sz];
  const [cx, sx] = [Math.cos(miring), Math.sin(miring)];
  return [x, y * cx - z0 * sx, y * sx + z0 * cx];
}
export function posisiSatelit(o, i, t) {
  const n = o.klien.length;
  return diOrbit(o.r, o.miring, (i / n) * Math.PI * 2 + o.r + lajuOrbit(o.r) * t);
}
export const posisiStasiun = (t) => diOrbit(ORBIT_STASIUN.r, ORBIT_STASIUN.miring, ORBIT_STASIUN.sudut + lajuOrbit(ORBIT_STASIUN.r) * t);

// Varian model satelit (satelit.js): ketiganya bergantian di tiap kelompok.
export const varianSatelit = (i) => VARIAN[i % VARIAN.length];

// Sikap satelit klien seperti stasiun (LVLH): z menjauhi bumi (piring dan laras sensor ke bumi), x searah gerak
// orbit, y = normal bidang orbit (sayap panel surya terbentang di sumbu itu).
export function rangkaSatelit(o, i, t) {
  const pusat = posisiSatelit(o, i, t);
  const z = ternormal(pusat);
  const maju = posisiSatelit(o, i, t + 0.05).map((v, j) => v - pusat[j]);
  const lurus = z.reduce((sum, v, j) => sum + v * maju[j], 0);
  const x = ternormal(maju.map((v, j) => v - lurus * z[j]));
  return { pusat, x, y: silangV(z, x), z };
}

// Sikap stasiun seperti ISS (LVLH): sumbu modul searah gerak orbit, sisi jendela (+z lokal)
// menghadap menjauhi bumi, jadi zoom-satelit selalu mendekat dari luar dan bumi malam ada di
// belakang stasiun. Satu putaran sikap per satu putaran orbit. Kembalian: pusat dan tiga sumbu
// lokal di koordinat globe.
const ternormal = (v) => {
  const j = Math.hypot(...v) || 1;
  return v.map((x) => x / j);
};
const silangV = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// Normal bidang orbit stasiun: sumbu y diputar Rz lalu Rx, sama dengan diOrbit.
const NORMAL_ORBIT = (() => {
  const [cz, sz] = [Math.cos(MIRING_Z), Math.sin(MIRING_Z)];
  const [cx, sx] = [Math.cos(ORBIT_STASIUN.miring), Math.sin(ORBIT_STASIUN.miring)];
  const [x, y] = [-sz, cz];
  return [x, y * cx, y * sx];
})();
export function rangkaStasiun(t) {
  const pusat = posisiStasiun(t);
  const z = ternormal(pusat);
  const x = ternormal(silangV(NORMAL_ORBIT, z));
  const y = silangV(z, x);
  return { pusat, x, y, z };
}
// Stasiun di ketinggian ISS (6,6 satuan): pada skala 0,5 panel surya yang menghadap bumi tetap di atas pendar
// atmosfer (R 103,5) di seluruh orbit. Panjangnya masih sekitar 1.100 km (ISS nyata 109 m).
export const SKALA_STASIUN = 0.5;
// Zoom globe di babak penutup (adegan.js): kamera paling dekat 260 satuan dari pusat bumi (10.200 km di atas permukaan,
// bumi hampir memenuhi bingkai; lebih dekat lagi tekstur 4096 px mulai kabur), paling jauh 1,8 kali jarak pose babak.
export const ZOOM_GLOBE = { dekat: 260, jauh: 1.8 };
// Jendela modul lab A (lambung merah di x -5,2) di sisi +z, segaris dengan JENDELA_LAB di dalam.
export const JENDELA_STASIUN = { lokal: [-6.74, 0, 2.17], r: 0.43 };
export const keRangka = (R, lokal) => R.pusat.map((p, i) => p + SKALA_STASIUN * (lokal[0] * R.x[i] + lokal[1] * R.y[i] + lokal[2] * R.z[i]));
export const titikJendela = (R) => keRangka(R, JENDELA_STASIUN.lokal);

// Sumbu kemiringan globe oleh pengguna: sumbu "kanan" kamera babak penutup (mendatar, tegak lurus arah pandang).
// Menarik ke bawah memutar bumi mengelilingi sumbu ini, jadi sisi dekat bergerak turun mengikuti jari.
export const SUMBU_MIRING = ternormal(silangV([0, 1, 0], arahJkt));
