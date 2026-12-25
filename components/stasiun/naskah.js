// Naskah kamera cerita v5 arah G (ADR 0019, 0023, 0024, 0037, 0040): kampus studio tujuh gedung, keluar ke kota, peta,
// globe malam, lalu masuk ke modul lab satelit. Satu anchor satu seksi halaman, seperti naskah toko
// kaset (components/dunia/naskah.js); bedanya tiap anchor menyebut jenis perpindahan keluarnya.
// Pose kamera lantai kantor datang dari components/stasiun/lantai.js (F2). Dipisah dari three.js
// supaya aturan urutan dan variasi bisa dites di Node. Peta babak: desain/cerita-v5/storyboard-build.md §2.

import { pemicuAnchor as pemicuDasar, easeInOut } from "../dunia/naskah.js";
import { BABAK_V5 } from "../../content/cerita-v5.js";
import { POSE, TABLET, RADAR, notaTerbang, GEDUNG, TINGGI, keSetempat, keDuniaGedung, gedungBabak, kanalZ, tinggiDi, AIR, JEMBATAN, LEMBAH, LAPANGAN, keAlun, BALE, SABUK, LAYAR_TV } from "./lantai.js";
import { POSE_KOTA, ATAP_KLIEN } from "./kota.js";
import { POSE_PETA, POSE_GLOBE, JAKARTA_PETA, JAKARTA_BOLA, R_BUMI, rangkaStasiun, titikJendela, JENDELA_STASIUN, SKALA_STASIUN, PUSAT_PETA, SKALA_PETA, KM_PETA, KM_GLOBE, keBola, bidangSinggung } from "./peta.js";
import { susunLab, buatRel, poseRel, poseMasuk, JENDELA_LAB } from "./lab.js";
import { proyek as PROYEK } from "../../content/proyek.js";

// Jenis perpindahan. `makro` = serah terima antarskala (gedung ke kota ke peta ke globe ke modul),
// boleh lebih lama dari batas perpindahan di dalam gedung.
export const JENIS = {
  blend: { makro: false },
  // kampus v2 (ADR 0040): satu jenis per pasang gedung, semua dari teknik film, tidak ada whip pan
  // atau putaran 360 derajat (pemicu mabuk gerak menurut WebKit dan Google Daydream). Antargedung, jadi
  // boleh sampai BATAS_KAMPUS.
  jendela: { makro: false, kampus: true }, // terbang menembus jendela bale di tepi alun-alun
  pesawat: { makro: false, kampus: true }, // pesawat kertas diterbangkan ke gedung sebelah
  tv: { makro: false, kampus: true }, // masuk ke layar TV, keluar di gedung berikutnya
  kurir: { makro: false, kampus: true }, // membuntuti kurir bersepeda di jalan lingkar
  derek: { makro: false, kampus: true }, // ikut peti yang diayun derek
  ban: { makro: false, kampus: true }, // ikut paket di ban berjalan, di bawah gerbang-gerbang lorong
  drone: { makro: false, kampus: true }, // ikut drone dari ops ke lab IoT
  terbang: { makro: false, kampus: true }, // lompatan antargedung (bukan jenis anchor)
  kampus: { makro: true }, // naik bersama drone sampai awan menutup, kampus tinggal satu blok kota
  "serah-peta": { makro: true },
  "serah-globe": { makro: true },
  "zoom-satelit": { makro: true },
  rel: { makro: false }, // gulir di rel lorong modul lab
};


// Batas perpindahan di dalam gedung (riset-modul-lab.md, pelajaran lift Mass Effect), dan antargedung
// kampus: jaraknya 15 sampai 30 m, jadi di bawah 3 s kamera melaju di atas 10 m/s.
export const BATAS_DALAM = 1.8;
export const BATAS_KAMPUS = 1.6; // ADR 0072: jalur disutradarai butuh 1,3 sampai 1,6 s supaya geraknya terbaca
const batasJenis = (k) => (JENIS[k]?.kampus ? BATAS_KAMPUS : BATAS_DALAM);

const KELUAR = {
  dorongan: ["pesawat", 1.6, "pesawat kertas diterbangkan dari rumah ke gedung situs, kamera membuntuti"],
  "harga-diam": ["tv", 1.6, "masuk ke TV di dinding, keluar di kafe"],
  tarikan: ["kurir", 1.6, "membuntuti kurir bersepeda ke studio konten"],
  biaya: ["derek", 1.6, "ikut peti yang diayun derek ke ERP"],
  kelangsungan: ["ban", 1.6, "ikut paket di ban berjalan ke ruang ops"],
  data: ["drone", 1.6, "mengejar drone pengantar paket ke lab IoT"],
  kebiasaan: ["kampus", 3, "naik bersama drone sampai awan menutup dan kampus tinggal satu blok kota"],
  ramai: ["serah-peta", 4, "kamera naik dari atap klien menembus tiga lapis awan sampai kota jadi titik merah, lalu peta Nusantara"],
  "langkah-kecil": ["serah-globe", 3, "peta terus menjauh dan melengkung jadi bumi, malam turun di atas Indonesia"],
  penutup: ["zoom-satelit", 5.5, "satelit melayang masuk dari atas"],
};

// `pose` diisi untuk anchor di lantai kantor (F2, components/stasiun/lantai.js), babak ramai di
// atas kota (F4, kota.js), peta Nusantara dan globe malam (F5, peta.js), dan modul lab (F6, lab.js).
// Anchor tanpa pose: dunia memudar dan seksinya tampil sebagai halaman biasa. Pose bertanda
// `tahap` ("peta", "globe", "lab") ada di satuan lokal tahapnya; tanpa tanda = gedung dan kota (meter,
// koordinat lantai kantor).
export const GESER = { lebar: 0.17, tegak: 0.14 };
const satuan = (v) => {
  const j = Math.hypot(...v) || 1;
  return v.map((x) => x / j);
};

// ---- Kamera tenang antar gedung (revisi Farrez 8 Des 2026) ----------------------------------------
// Tiap gedung punya satu bidikan tiga perempat yang menampilkan seluruh dioramanya, dari sisi terbukanya dan condong
// ke `sisi` gedung itu. Antar bidikan kamera mengorbit titik lihat yang ikut berpindah: satu sumbu (yaw), pitch hampir
// tetap, ease sinus, tanpa roll. Puncak kecepatan sudutnya (pi/2 kali sudut rata-rata) dijaga di bawah BATAS_SUDUT.
export const BATAS_SUDUT = 180; // derajat per detik (puncak). Dulu 24 untuk gerak tenang; Farrez 16 Des 2026 minta 0,8 s per bab (puncak ~157)
export const BIDIKAN = { serong: 25, pitch: -32, fov: 40, naik: 1.3, ke: 1.2, tegak: { fov: 54 }, aspek: { lebar: 1440 / 900, tegak: 390 / 844 }, sisa: 0.04 };
const rad = (d) => (d * Math.PI) / 180;
// Ruang yang boleh dipakai gedung di layar (NDC), sesudah GESER menggeser dunia dari kolom teks: layar lebar
// membiarkan kolom kiri untuk teks, layar tegak membiarkan bawah.
export function ruangBidikan(tegak) {
  const g = tegak ? GESER.tegak : GESER.lebar;
  return tegak ? { x: [-0.98, 0.98], y: [-0.45 - 2 * g, 0.98 - 2 * g] } : { x: [-0.35 - 2 * g, 0.98 - 2 * g], y: [-0.98, 0.98] };
}
// Sudut ruang isi gedung (lantai sampai setinggi tokoh dan perabot, TINGGI_ISI) di koordinat dunia. Atap dan
// dinding belakang yang menjulang boleh terpotong bingkai: yang harus terbaca adalah isinya.
export const TINGGI_ISI = 2.4;
export function sudutGedung(G, tegak = false) {
  const [c, s] = [Math.cos(G.ry), Math.sin(G.ry)];
  const hasil = [];
  // inti isi: 1,5 m dari dinding samping dan 1 m dari dinding belakang (tokoh dan perabot jarang menempel dinding), supaya
  // kamera tidak menjauh hanya demi cangkangnya dan tokoh tetap sebesar mungkin
  // layar tegak sempit: seluruh isi gedung baru muat dari 30 m dan tokohnya setinggi 4% bingkai (revisi 9 Des 2026), jadi
  // yang dibidik hanya inti aktornya, 4,4 x 3,6 m, dan tokoh di tepi gedung boleh terpotong bingkai
  const [hx, hz] = tegak ? [Math.min(G.w / 2 - 1.5, 2.2), Math.min(G.d / 2 - 1.0, 1.8)] : [G.w / 2 - 1.5, G.d / 2 - 1.0];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [G.h, G.h + TINGGI_ISI]) hasil.push([G.x + sx * hx * c + sz * hz * s, y, G.z - sx * hx * s + sz * hz * c]);
  return hasil;
}
// Titik dunia ke NDC untuk kamera di `posisi` menatap `lihat` (tanpa roll), tanpa three.js.
export function keNdc(P, posisi, lihat, fov, aspek) {
  const f = satuan(lihat.map((v, i) => v - posisi[i]));
  const r = satuan([-f[2], 0, f[0]]);
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const v = P.map((x, i) => x - posisi[i]);
  const z = v[0] * f[0] + v[1] * f[1] + v[2] * f[2];
  const t = Math.tan(rad(fov) / 2);
  return [(v[0] * r[0] + v[1] * r[1] + v[2] * r[2]) / (z * t * aspek), (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / (z * t), z];
}
// Bidikan: yaw dan pitch tetap, titik lihat di tengah isi, jarak sekecil mungkin sampai seluruh kotak gedung
// muat di ruang layarnya (dicari per gedung dan per bentuk layar, jadi bidikannya tidak bergantung angka tangan).
export function bidikanGedung(G, tegak = false) {
  // arah mendatar dari titik lihat ke kamera: sisi terbuka gedung, diserongkan ke `sisi`
  const [lx, lz] = [G.sisi * Math.sin(rad(BIDIKAN.serong)), Math.cos(rad(BIDIKAN.serong))];
  const [cy, sy] = [Math.cos(G.ry), Math.sin(G.ry)];
  const keKamera = [lx * cy + lz * sy, -lx * sy + lz * cy];
  const pitch = rad(BIDIKAN.pitch);
  const fov = tegak ? BIDIKAN.tegak.fov : BIDIKAN.fov;
  const aspek = tegak ? BIDIKAN.aspek.tegak : BIDIKAN.aspek.lebar;
  const lihat = [G.x + sy * BIDIKAN.ke, G.h + BIDIKAN.naik, G.z + cy * BIDIKAN.ke];
  const arah = [-keKamera[0] * Math.cos(pitch), Math.sin(pitch), -keKamera[1] * Math.cos(pitch)];
  const R = ruangBidikan(tegak);
  const sudut = sudutGedung(G, tegak);
  for (let jarak = 8; jarak < 90; jarak += 0.25) {
    const posisi = lihat.map((v, i) => v - arah[i] * jarak);
    const muat = sudut.every((P) => {
      const [x, y, z] = keNdc(P, posisi, lihat, fov, aspek);
      return z > 0.5 && x >= R.x[0] + BIDIKAN.sisa && x <= R.x[1] - BIDIKAN.sisa && y >= R.y[0] + BIDIKAN.sisa && y <= R.y[1] - BIDIKAN.sisa;
    });
    if (muat) return { posisi, lihat, fov };
  }
  throw new Error(`bidikan ${G.id} tidak muat`);
}
const POSE_BIDIKAN = Object.fromEntries(GEDUNG.map((G) => [G.id, { ...bidikanGedung(G), tegak: bidikanGedung(G, true) }]));
const POSE_BABAK = { ...POSE, ...POSE_BIDIKAN, ramai: POSE_KOTA, "langkah-kecil": POSE_PETA, penutup: POSE_GLOBE };
// Pose anchor modul lab = awal rel lorong (rak pertama). Titik awal rel sama untuk jumlah rak
// berapa pun, jadi daftar proyek dari CMS yang berbeda jumlahnya tidak mengubah pose ini.
const RAK_BAWAAN = susunLab(PROYEK).rak.length;
const POSE_LAB = { ...poseRel(buatRel(RAK_BAWAAN, false), 0), tegak: poseRel(buatRel(RAK_BAWAAN, true), 0) };
export const ANCHOR_V5 = [
  { id: "gerbang", seksi: [{ sel: ".gerbang", di: 0 }], tempat: "kampus dari barat daya, kanal ke timur", keluar: "jendela", durasi: 1.6, pose: POSE.gerbang },
  ...BABAK_V5.map((b) => {
    const [keluar, durasi, pemicu] = KELUAR[b.id];
    return { id: b.id, seksi: [{ sel: `.bab--${b.id}`, di: 0 }], keluar, durasi, pemicu, pose: POSE_BABAK[b.id] ?? null };
  }),
  // modul lab: gulir menggerakkan kamera di rel lorong, bukan perpindahan berwaktu
  { id: "modul-lab", seksi: [{ sel: "#modul-lab", di: 0 }], tempat: "modul lab, lorong rak", keluar: "rel", durasi: 0, pose: POSE_LAB, rel: true },
];

// Pose kamera anchor ke-i untuk layar lebar atau tegak (lebar/tinggi di bawah 0,8), atau null.
export function poseAnchor(i, tegak = false) {
  const p = ANCHOR_V5[i]?.pose;
  if (!p) return null;
  const t = tegak && p.tegak ? p.tegak : p;
  return { posisi: [...t.posisi], lihat: [...t.lihat], fov: t.fov, tahap: p.tahap ?? "gedung", ...(ANCHOR_V5[i].rel ? { rel: true } : {}) };
}

// Perpindahan antara anchor `dari` dan `ke` melewati serah terima antarskala (gedung ke kota dan
// seterusnya): ada anchor di antaranya yang keluar dengan jenis makro.
export function lintasTahap(dari, ke) {
  for (let k = Math.min(dari, ke); k < Math.max(dari, ke); k++) if (JENIS[ANCHOR_V5[k]?.keluar]?.makro) return true;
  return false;
}

// Lama perpindahan dari anchor `dari` ke `ke` dalam detik. Maju satu langkah memakai durasi
// keluar anchor asalnya; mundur satu langkah memakai durasi yang sama (jalur yang sama dibalik);
// di dalam gedung paling lama BATAS_DALAM, serah terima makro boleh lebih lama. Lompatan jauh
// (tautan, muat ulang di tengah) dibatasi supaya kamera tidak terbang lama; lompatan yang
// melewati serah terima antarskala bernilai 0 di sini karena blend lurus dari dalam gedung ke atas kota
// menembus dinding; pemanggil merantainya (rencanaPindah). Gerak dikurangi: potongan. Ke anchor tanpa pose juga potongan.
export function durasiAntara(dari, ke, kurangiGerak = false) {
  if (kurangiGerak || dari === ke || dari < 0 || !ANCHOR_V5[ke]?.pose || !ANCHOR_V5[dari]?.pose) return 0;
  if (Math.abs(ke - dari) === 1) {
    const a = ANCHOR_V5[Math.min(dari, ke)];
    return JENIS[a.keluar].makro ? a.durasi : Math.min(a.durasi, batasJenis(a.keluar));
  }
  return lintasTahap(dari, ke) ? 0 : BATAS_KAMPUS;
}

// Gulir cepat tidak pernah memotong kamera (masukan Farrez 1 dan 2 Des 2026, ADR 0058). Kamera menjalani tiap
// anchor di antaranya satu per satu, dipadatkan, dan gulir yang menyela perpindahan yang sedang jalan hanya
// menambah anchor di ujung antrean: ruas yang berjalan diselesaikan dulu (dipercepat), tidak dibuang.
// Potongan hanya untuk gerak dikurangi dan untuk anchor tanpa pose.
export const FAKTOR_RANTAI = 0.45;
export const RUAS_MIN = 0.3;
export const RUAS_MAKS = 1.2;
// Makin banyak ruas yang menunggu (gulir lebih cepat dari kamera), makin pendek tiap ruas. Satu ruas: tanpa tekanan.
export const TEKANAN_LANTAI = 0.35;
export const TEKANAN_LAJU = 0.5;

// Pengali durasi untuk `sisa` ruas yang belum selesai (termasuk yang sedang jalan): 1 bila hanya satu.
export function skalaTekanan(sisa) {
  return Math.max(TEKANAN_LANTAI, 1 / (1 + TEKANAN_LAJU * Math.max(0, sisa - 1)));
}

// Lompatan dari anchor `dari` ke `ke` perlu dirantai: lebih dari satu langkah dan melewati serah terima.
export function perluRantai(dari, ke) {
  return dari >= 0 && ke >= 0 && Math.abs(ke - dari) > 1 && lintasTahap(dari, ke) && !!ANCHOR_V5[dari]?.pose && !!ANCHOR_V5[ke]?.pose;
}

// Anchor yang dilewati dari `dari` (tidak termasuk) sampai `ke` (termasuk), hanya yang punya pose.
export function jalurAnchor(dari, ke, tegak = false) {
  if (dari < 0 || ke < 0 || dari === ke) return [];
  const arah = Math.sign(ke - dari);
  const hasil = [];
  for (let k = dari + arah; ; k += arah) {
    if (poseAnchor(k, tegak)) hasil.push(k);
    if (k === ke) break;
  }
  return hasil;
}

// Lama satu ruas rantai (detik): durasi perpindahan biasa dipadatkan, tetap terbaca sebagai gerak, dan makin
// pendek bila masih banyak ruas menunggu di belakangnya (`sisa` termasuk ruas ini).
export function durasiRuas(dari, ke, sisa = 1) {
  const d = durasiAntara(dari, ke, false);
  return Math.min(RUAS_MAKS, Math.max(RUAS_MIN, d * FAKTOR_RANTAI * skalaTekanan(sisa)));
}

// Keputusan saat anchor tujuan berganti (satu-satunya tempat potongan diputuskan). `sedang` = perpindahan
// yang sedang berjalan { lalu, ke, rantai, makro } atau null.
//   potong: gerak dikurangi atau anchor tanpa pose;
//   balik : disela lalu digulir kembali ke asal satu langkah, putar jalur yang sama mundur dari titik sekarang;
//   rantai: jalani anchor satu per satu dari `dari`; ruas yang sedang jalan diselesaikan dulu;
//   lurus : disela di dalam gedung, blend dari pose sekarang ke tujuan;
//   blend : dari diam, satu perpindahan biasa.
export function rencanaPindah({ lalu, ke, sedang = null, kurangiGerak = false }) {
  if (kurangiGerak || !ANCHOR_V5[ke]?.pose) return { mode: "potong" };
  if (sedang) {
    if (sedang.lalu >= 0 && sedang.lalu === ke && Math.abs(sedang.ke - ke) === 1) return { mode: "balik" };
    if (sedang.rantai || sedang.makro || lintasTahap(lalu, ke) || perluRantai(sedang.ke, ke)) return { mode: "rantai", dari: sedang.ke };
    return { mode: "lurus" };
  }
  if (perluRantai(lalu, ke)) return { mode: "rantai", dari: lalu };
  return { mode: lalu >= 0 && ANCHOR_V5[lalu]?.pose ? "blend" : "potong" };
}

// Dorongan pelan selama satu babak dibaca: kamera mulai 5% lebih jauh dan mendekat ke posenya
// sejalan progres gulir k (0..1), supaya bingkai tidak diam tapi benda tetap di tempat.
export const DORONG = 0.05;
export function poseDalam(pose, k) {
  const x = Math.min(1, Math.max(0, k));
  const f = 1 + DORONG * (1 - x * x * (3 - 2 * x));
  return { ...pose, posisi: pose.posisi.map((v, i) => pose.lihat[i] + (v - pose.lihat[i]) * f) };
}

// Pose di u (0..1, sudah di-ease) antara dua pose. Yang diinterpolasi arah pandangnya (yaw dan
// pitch) dan jarak ke sasaran, bukan titik lihatnya: meja berselang menghadap berlawanan, dan titik
// lihat yang digeser lurus dari meja belakang ke meja depan lewat tepat di bawah kamera, jadi
// kamera sempat menatap lantai kosong (lembar kontak F2). Putaran hampir 180 derajat dipilih ke
// sisi arah perjalanan, sehingga di tengah perpindahan kamera memandang sepanjang lorong. Jalurnya
// sedikit naik di tengah seperti kamera yang diangkat.
const arahPandang = (p) => {
  const d = p.lihat.map((v, i) => v - p.posisi[i]);
  const j = Math.hypot(...d);
  return { yaw: Math.atan2(d[0], d[2]), pitch: Math.asin(d[1] / j), jarak: j };
};
const arahDari = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
// Selisih yaw dari yA ke yB untuk kamera yang berjalan dari a ke b. Putaran hampir 180 derajat
// dipilih ke sisi arah perjalanan, bukan sisi terpendek, supaya di tengah putaran kamera memandang
// ke tempat yang dituju, bukan ke dinding samping.
function selisihYaw(yA, yB, a, b) {
  let dy = Math.atan2(Math.sin(yB - yA), Math.cos(yB - yA));
  if (Math.abs(dy) > (150 * Math.PI) / 180) {
    const jalan = [b.posisi[0] - a.posisi[0], b.posisi[2] - a.posisi[2]];
    const tengah = (d) => Math.sin(yA + d / 2) * jalan[0] + Math.cos(yA + d / 2) * jalan[1];
    const lain = dy - Math.sign(dy) * 2 * Math.PI;
    if (tengah(lain) > tengah(dy)) dy = lain;
  }
  return dy;
}
export function poseBlend(a, b, u) {
  const A = arahPandang(a);
  const B = arahPandang(b);
  const yaw = A.yaw + selisihYaw(A.yaw, B.yaw, a, b) * u;
  // Pitch di tengah perpindahan setinggi ujung yang lebih datar: ke dan dari meja biaya (tampak
  // atas) kamera baru menunduk di akhir, tidak menatap lantai sepanjang jalan.
  const lurus = A.pitch + (B.pitch - A.pitch) * u;
  const pitch = lurus + (Math.max(A.pitch, B.pitch) - lurus) * Math.sin(Math.PI * u);
  const jarak = A.jarak + (B.jarak - A.jarak) * u;
  const pindah = Math.hypot(...a.posisi.map((v, i) => v - b.posisi[i]));
  const naik = Math.sin(Math.PI * u) * Math.min(0.45, 0.08 + pindah * 0.06);
  const posisi = a.posisi.map((v, i) => v + (b.posisi[i] - v) * u + (i === 1 ? naik : 0));
  const arah = arahDari(yaw, pitch);
  return { posisi, lihat: posisi.map((v, i) => v + arah[i] * jarak), fov: a.fov + (b.fov - a.fov) * u };
}

// ---- Perpindahan bertipe (F3, ADR 0023) --------------------------------------------------------
// Rumus dari previs (desain/cerita-v5/previs/previs.html, pindah()), diubah ke data lantai.js.
// Satu jalur didefinisikan dari anchor ke-i ke ke-(i+1); gulir mundur memutar jalur yang sama
// dengan e dibalik, jadi bingkainya persis sama dalam urutan terbalik.

// Bingkai digeser dari kolom teks: ke kanan 17% lebar di layar lebar, ke atas 14% tinggi di layar
// tegak (adegan.js memakai angka yang sama untuk setViewOffset).
// Tinggi crane di atas lantai: denah utuh masuk bingkai, plafon tidak ada (rumah boneka).
export const TINGGI_CRANE = 15;
// Pitch dan jarak pandang kamera di puncak crane (menunduk sekitar 55 derajat ke tengah kampus).
const CRANE_PITCH = -0.96;
const CRANE_JARAK = 20;

const klamp = (x) => Math.min(1, Math.max(0, x));
const lerpS = (x, y, u) => x + (y - x) * u;
const halus = (x) => x * x * (3 - 2 * x);
const seg = (e, a, b) => halus(klamp((e - a) / (b - a)));
const lerp = (p, q, u) => p.map((v, i) => v + (q[i] - v) * u);
const bezier = (p, c, q, t) => p.map((v, i) => (1 - t) * (1 - t) * v + 2 * (1 - t) * t * c[i] + t * t * q[i]);

// Posisi kamera di depan layar tablet sehingga layarnya memenuhi seluruh bingkai, termasuk bagian
// yang digeser dari kolom teks; sedikit ke arah bawah gambar supaya arah atas kamera sama dengan
// arah atas gambar di kedua tablet (potongan di tengah tersembunyi).
const LAYAR = [0.24, 0.16];
function depanLayar(T, fov, { aspek = 16 / 9, tegak = false } = {}) {
  const n = satuan(T.m.slice(8, 11));
  const atas = satuan(T.m.slice(4, 7));
  const tanH = Math.tan((fov * Math.PI) / 360);
  const [gx, gy] = tegak ? [0, GESER.tegak] : [GESER.lebar, 0];
  const d = 0.9 * Math.min(LAYAR[0] / 2 / (tanH * aspek * (1 + 2 * gx)), LAYAR[1] / 2 / (tanH * (1 + 2 * gy)));
  return T.c.map((v, i) => v + n[i] * d - atas[i] * 0.02 * d);
}

// Catmull-Rom centripetal, rumus yang sama dengan THREE.CatmullRomCurve3 (getPoint, tidak tertutup),
// supaya naskah tetap tanpa three.js. u 0..1 dibagi rata per ruas, bukan per panjang busur: ruas
// pendek di dalam gedung berjalan pelan, ruas panjang di atas kota cepat.
function catmullRom(titik, u) {
  const n = titik.length;
  const p = (n - 1) * u;
  let i = Math.floor(p);
  let w = p - i;
  if (i >= n - 1) [i, w] = [n - 2, 1];
  const ambil = (k) => (k < 0 ? titik[0].map((v, j) => 2 * v - titik[1][j]) : k > n - 1 ? titik[n - 1].map((v, j) => 2 * v - titik[n - 2][j]) : titik[k]);
  const [p0, p1, p2, p3] = [ambil(i - 1), ambil(i), ambil(i + 1), ambil(i + 2)];
  const jarak = (a, b) => Math.pow(a.reduce((s, v, j) => s + (v - b[j]) ** 2, 0), 0.25);
  let [d0, d1, d2] = [jarak(p0, p1), jarak(p1, p2), jarak(p2, p3)];
  if (d1 < 1e-4) d1 = 1;
  if (d0 < 1e-4) d0 = d1;
  if (d2 < 1e-4) d2 = d1;
  return p1.map((x1, j) => {
    const [x0, x2, x3] = [p0[j], p2[j], p3[j]];
    const t1 = ((x1 - x0) / d0 - (x2 - x0) / (d0 + d1) + (x2 - x1) / d1) * d1;
    const t2 = ((x2 - x1) / d1 - (x3 - x1) / (d1 + d2) + (x3 - x2) / d2) * d1;
    return x1 + t1 * w + (-3 * x1 + 3 * x2 - 2 * t1 - t2) * w * w + (2 * x1 - 2 * x2 + t1 + t2) * w * w * w;
  });
}

// ---- Terbang antargedung kampus (ADR 0040) -----------------------------------------------------
// Kamera mundur keluar lewat sisi terbuka gedung asal, naik di atas plaza setinggi TERBANG.y (jauh di
// atas atap), melayang ke depan gedung tujuan, turun, lalu masuk lewat sisi terbukanya. Titik jalur
// dibuat dari data gedung (lantai.js), jadi berlaku untuk pasangan gedung mana pun, juga lompatan
// lebih dari satu babak di dalam kampus.
export const TERBANG = { y: 16, keluar: 1.4, naik: 4.6, sela: 1.1 }; // setinggi ini seluruh kampung terlihat saat lompat lewat menu
// Gedung yang lantainya memuat titik p (sedikit lewat sisi terbuka), atau null di plaza dan di udara.
export function gedungDi(p) {
  return GEDUNG.find((G) => {
    const [x, y, z] = keSetempat(G, p); // y diukur dari lantai gedung (teras)
    return y <= TINGGI + 0.5 && y > -0.5 && Math.abs(x) < G.w / 2 && z > -G.d / 2 && z < G.d / 2 + 0.6;
  }) ?? null;
}
// Titik keluar dan titik naik di depan gedung G, segaris dengan x setempat titik p (dijepit supaya
// menjauhi dinding samping).
function ambangGedung(G, p) {
  const [x] = keSetempat(G, p);
  const xs = Math.min(G.w / 2 - TERBANG.sela - 0.4, Math.max(-G.w / 2 + TERBANG.sela + 0.4, x));
  return {
    keluar: keDuniaGedung(G, [xs, 2.1, G.d / 2 + TERBANG.keluar]),
    naik: keDuniaGedung(G, [xs * 0.7, TERBANG.y, G.d / 2 + TERBANG.naik]),
  };
}
// Titik kendali jalur terbang dari posisi a ke posisi b.
export function titikTerbang(pa, pb) {
  const [GA, GB] = [gedungDi(pa), gedungDi(pb)];
  const titik = [pa];
  if (GA) {
    const t = ambangGedung(GA, pa);
    titik.push(t.keluar, t.naik);
  } else titik.push([pa[0], Math.max(pa[1], TERBANG.y), pa[2]]);
  if (GB) {
    const t = ambangGedung(GB, pb);
    titik.push(t.naik, t.keluar);
  } else titik.push([pb[0], Math.max(pb[1], TERBANG.y), pb[2]]);
  titik.push(pb);
  return titik;
}
// Titik di jalur Catmull-Rom pada bagian panjang busur s (0..1): laju tetap sepanjang jalur, tidak
// lambat di ruas pendek dalam gedung lalu melesat di atas plaza.
function sepanjang(titik, s) {
  const N = 96;
  const p = Array.from({ length: N + 1 }, (_, k) => catmullRom(titik, k / N));
  const kum = [0];
  for (let k = 1; k <= N; k++) kum.push(kum[k - 1] + Math.hypot(...p[k].map((v, j) => v - p[k - 1][j])));
  const L = kum[N] * klamp(s);
  let k = 1;
  while (k < N && kum[k] < L) k++;
  const u = (k - 1 + (L - kum[k - 1]) / (kum[k] - kum[k - 1] || 1)) / N;
  return catmullRom(titik, Math.min(1, u));
}
// Arah pandang dari pose a yang diputar ke arah titik `ke` dilihat dari posisi `pos` (bobot w), jarak
// ikut berubah; w = 1 menatap tepat ke `ke`. Arah putar dikunci ke arah putar di posisi `acuan`:
// tanpa itu putaran "terpendek" berbalik arah begitu kedua arah pandang hampir berlawanan (orbit konten
// ke ERP melompat 73 derajat dalam satu bingkai, tests/stasiun-kamera.test.mjs).
const selisihSudut = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
function tatapKe(a, pos, ke, w, acuan = null) {
  const A = arahPandang(a);
  const d = ke.map((v, i) => v - pos[i]);
  const j = Math.hypot(...d);
  const T = { yaw: Math.atan2(d[0], d[2]), pitch: Math.asin(d[1] / j), jarak: j };
  let dy = selisihSudut(A.yaw, T.yaw);
  if (acuan) {
    const yA = arahPandang({ posisi: acuan, lihat: a.lihat }).yaw;
    const dk = ke.map((v, i) => v - acuan[i]);
    const ref = selisihSudut(yA, Math.atan2(dk[0], dk[2]));
    dy = ref + selisihSudut(ref, dy);
  }
  const arah = arahDari(A.yaw + dy * w, A.pitch + (T.pitch - A.pitch) * w);
  const jarak = A.jarak + (T.jarak - A.jarak) * w;
  // w = 0 mempertahankan arah dan jarak pandang awal dari posisi sekarang (di posisi a.posisi tepat a.lihat)
  return w >= 1 ? [...ke] : pos.map((v, i) => v + arah[i] * jarak);
}
// Satu penerbangan utuh dari pose a ke pose b: mundur keluar, naik, melayang, turun, masuk.
// Titik tatap ke depan selama terbang: 8 m mendatar ke arah jalur seperempat panjang di depan, 2,5 m di
// bawah kamera. Menatap meja tujuan sejak awal terbang berarti menatap dinding samping gedung asal (meja
// tujuan ada di baliknya); titik di jalur itu sendiri bisa tepat di atas kamera saat naik tegak.
function depanJalur(jalur, s, ke) {
  const p = sepanjang(jalur, s);
  const q = sepanjang(jalur, Math.min(1, s + 0.25));
  let [dx, dz] = [q[0] - p[0], q[2] - p[2]];
  if (Math.hypot(dx, dz) < 1) [dx, dz] = [ke[0] - p[0], ke[2] - p[2]];
  const h = Math.hypot(dx, dz) || 1;
  return [p[0] + (dx / h) * 8, p[1] - 2.5, p[2] + (dz / h) * 8];
}
function terbang(a, b, e, mulai = 0.08, sampai = 0.62) {
  const posisi = sepanjang(titikTerbang(a.posisi, b.posisi), halus(e));
  // di puncak penerbangan kamera menatap alun-alun, jadi lompatan lewat menu memperlihatkan seluruh kampung
  const lihat = tatapKe(a, posisi, b.lihat, seg(e, mulai, sampai));
  const w = 0.9 * seg(e, 0.1, 0.45) * (1 - seg(e, 0.55, 0.9));
  return { posisi, lihat: lerp(lihat, PUSAT_KAMPUS, w) };
}

// Keluar kampus ke bidikan kota (serah terima gedung ke kota): mundur dari meja IoT lewat sisi
// terbuka ke lapangan drone, naik hampir tegak di atas plaza sambil menunduk ke tengah kampus,
// jadi kampus mengecil sampai tinggal satu blok kota, lalu menjauh ke bidikan kota. Arah pandang
// sebagai yaw, pitch, dan jarak (seperti poseBlend), jarak dalam skala log.
export const PUSAT_KAMPUS = [12, 0, -16];
export function titikKampus(pa) {
  const G = gedungDi(pa);
  const t = G ? ambangGedung(G, pa) : { keluar: pa, naik: pa };
  const [x, y, z] = t.keluar;
  return [pa, t.keluar, [x, y + 2.2, z - 1.2], [x, y + 9, z - 1.6], [x + 1.2, 40, z + 1.2], [x + 4, 92, z + 9], [x + 40, 210, z + 100], [185, 300, 300]];
}

const sinus = (e) => (1 - Math.cos(Math.PI * e)) / 2;
function geser(a, b, e, log = false) {
  const [A, B] = [arahPandang(a), arahPandang(b)];
  const x = sinus(klamp(e));
  const dyaw = Math.atan2(Math.sin(B.yaw - A.yaw), Math.cos(B.yaw - A.yaw));
  const yaw = A.yaw + dyaw * x;
  const pitch = A.pitch + (B.pitch - A.pitch) * x;
  // naik ke kota jaraknya berlipat ratusan kali: ditempuh dalam skala log supaya terasa rata
  const jarak = log ? Math.exp(Math.log(A.jarak) + (Math.log(B.jarak) - Math.log(A.jarak)) * x) : A.jarak + (B.jarak - A.jarak) * x;
  const lihat = lerp(a.lihat, b.lihat, x);
  const arah = arahDari(yaw, pitch);
  // angkat 3 m di tengah jalan: gedung kota di barat podium setinggi 13,6 m, sedangkan bidikan dorongan hanya 13 m
  const angkat = log ? 0 : 3 * Math.sin(Math.PI * x);
  return { posisi: lihat.map((v, i) => v - arah[i] * jarak + (i === 1 ? angkat : 0)), lihat, fov: a.fov + (b.fov - a.fov) * x };
}

// ---- Jalur disutradarai kampus (ADR 0073) -----------------------------------------------------
// Tiap perpindahan punya pembawanya sendiri. Semua kurvanya simetris (f(1 - e) = 1 - f(e)), jadi gulir mundur
// memutar gerak yang sama; arah hadap bendanya dibalik di adegan.js.
const kubik = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (2 - 2 * x) ** 3 / 2); // laju benda yang dikejar
const bezier3 = (p, c, d, q, t) => p.map((v, i) => (1 - t) ** 3 * v + 3 * (1 - t) ** 2 * t * c[i] + 3 * (1 - t) * t * t * d[i] + t ** 3 * q[i]);
const busur = (p, q, t, naik) => bezier3(p, [p[0], p[1] + naik, p[2]], [q[0], q[1] + naik, q[2]], q, t);
const diAtas = (P, naik = 0.9) => [P.lihat[0], P.lihat[1] + naik, P.lihat[2]];
// Titik di jalan lingkar (atau jari-jari r) dari gedung A ke gedung B, tingginya naik halus dari teras ke teras.
export function lingkar(A, B, t, r = 20.6, naik = 0) {
  const beda = ((B.sudut - A.sudut + 540) % 360) - 180;
  const [x, z] = keAlun(A.sudut + beda * t, r);
  return [x, lerpS(A.h, B.h, halus(t)) + naik, z];
}
const hadap = (kurva, t) => {
  const [p, q] = [kurva(Math.max(0, t - 0.01)), kurva(Math.min(1, t + 0.01))];
  return Math.atan2(q[0] - p[0], q[2] - p[2]);
};
// Pose dari titik tatap, yaw, pitch, dan jarak yang diinterpolasi.
function ayun(a, b, u) {
  const [A, B] = [arahPandang(a), arahPandang(b)];
  const yaw = A.yaw + selisihSudut(A.yaw, B.yaw) * u;
  const lihat = lerp(a.lihat, b.lihat, u);
  const arah = arahDari(yaw, lerpS(A.pitch, B.pitch, u));
  const jarak = lerpS(A.jarak, B.jarak, u);
  return { posisi: lihat.map((v, i) => v - arah[i] * jarak), lihat, fov: lerpS(a.fov, b.fov, u) };
}
// Kamera membuntuti benda di `kurva`: lintasan dasarnya tetap (yaw, pitch, jarak antara kedua bidikan), lalu di
// tengah jalan menempel `jauh` m di belakang dan `tinggi` m di atas benda, tanpa putaran tambahan.
function kejar(a, b, e, kurva, { jauh = 3.6, tinggi = 0, bobot = 1 } = {}) {
  const t = kubik(klamp((e - 0.06) / 0.88));
  const k = kurva(t);
  const w = bobot * seg(e, 0.2, 0.5) * (1 - seg(e, 0.5, 0.8));
  const dasar = geser(a, b, e);
  const d = dasar.lihat.map((v, i) => v - dasar.posisi[i]);
  const h = Math.hypot(...d);
  const buntut = k.map((v, i) => v - (d[i] / h) * jauh + (i === 1 ? tinggi : 0));
  return {
    k,
    t,
    pose: { posisi: lerp(dasar.posisi, buntut, w), lihat: lerp(dasar.lihat, k, w), fov: dasar.fov + 8 * w },
  };
}
const tampak = (e) => e > 0.05 && e < 0.95;
const LAJUR_KURIR = 16; // kurir bersepeda di pelataran alun-alun, di dalam lingkar lampu
const depanRuang = (P) => {
  const G = gedungDi(P.lihat) ?? gedungDi(P.posisi);
  return G ? keDuniaGedung(G, [0, 2.2, G.d / 2 + 1.4]) : diAtas(P);
};
// Jalur yang membawa kamera lewat titik-titik, laju rata sepanjang jalur.
const lintas = (titik, e) => sepanjang(titik, halus(e));

// Posisi kamera di depan layar TV: tinggi layar persis setinggi bingkai, jadi isi layar (bidikan gedung
// berikutnya, dirender adegan.js) menyambung tanpa potongan yang terlihat.
export const TV = { fov: 56 };
export const jarakTV = (tinggi, fov = TV.fov) => tinggi / 2 / Math.tan((fov * Math.PI) / 360);
function depanTV(G) {
  const lihat = keDuniaGedung(G, [LAYAR_TV.x, LAYAR_TV.y, -G.d / 2 + LAYAR_TV.z]);
  const posisi = keDuniaGedung(G, [LAYAR_TV.x, LAYAR_TV.y, -G.d / 2 + LAYAR_TV.z + jarakTV(LAYAR_TV.tinggi)]);
  return { posisi, lihat, fov: TV.fov };
}
// Bidikan di gedung tujuan yang tampil di layar TV: di tengah ruangan, menghadap arah yang sama dengan arah
// masuk ke TV, jadi sambungannya tidak memutar kamera sama sekali.
export function intipTV(A, B) {
  const yaw = A.ry + Math.PI;
  const lihat = keDuniaGedung(B, [0, LAYAR_TV.y, -0.4]);
  const posisi = [lihat[0] - Math.sin(yaw) * 2.6, B.h + LAYAR_TV.y, lihat[2] - Math.cos(yaw) * 2.6];
  return { posisi, lihat, fov: TV.fov };
}

const JALUR = {
  // Dari bidikan pembuka turun ke jendela bale, menembusnya, lalu naik ke depan gedung pertama.
  jendela(a, b, e) {
    const f = BALE.arah;
    const sisi = (k) => [BALE.x + f[0] * k, BALE.y, BALE.z + f[1] * k];
    const posisi = lintas([a.posisi, sisi(-6), sisi(0), sisi(6), b.posisi], e);
    // arah pandang: dari bidikan pembuka ke lurus menembus jendela, lalu memutar ke gedung tujuan
    const [A, B] = [arahPandang(a), arahPandang(b)];
    const F = { yaw: Math.atan2(f[0], f[1]), pitch: -0.34 };
    const [u, v] = [seg(e, 0, 0.45), seg(e, 0.46, 1)];
    const yaw = A.yaw + selisihSudut(A.yaw, F.yaw) * u + selisihSudut(F.yaw, B.yaw) * v;
    const arah = arahDari(yaw, A.pitch + (F.pitch - A.pitch) * u + (B.pitch - F.pitch) * v);
    const jarak = lerpS(A.jarak, B.jarak, halus(e));
    const lihat = posisi.map((x, i) => x + arah[i] * jarak);
    return { posisi, lihat, fov: a.fov + (b.fov - a.fov) * e + 6 * Math.sin(Math.PI * e) };
  },
  pesawat(a, b, e) {
    const kurva = (t) => busur(diAtas(a), diAtas(b), t, 7);
    const { t, k, pose } = kejar(a, b, e, kurva);
    return { ...pose, pemandu: { kertas: { posisi: k, ry: hadap(kurva, t), rz: 0.35 * Math.sin(5 * t), skala: 1.2, tampak: tampak(e) } } };
  },
  tv(a, b, e, _bingkai, dari, ke) {
    const [A, B] = [gedungBabak(dari), gedungBabak(ke)];
    const layar = depanTV(A), intip = intipTV(A, B);
    if (e < 0.5) {
      const q = ayun(a, layar, lerpS(2 * e, halus(2 * e), 0.85));
      // naik dan menepi sedikit di tengah jalan supaya lewat di atas dan di samping orang di ruangan
      const s = Math.sin(Math.PI * halus(2 * e));
      q.posisi[0] += 0.45 * s * Math.cos(A.ry);
      q.posisi[1] += 2.1 * s;
      q.posisi[2] -= 0.45 * s * Math.sin(A.ry);
      return { ...q, layar: { gedung: dari, pose: intip, lebar: seg(2 * e, 0.55, 0.95) } };
    }
    return ayun(intip, b, lerpS(2 * e - 1, halus(2 * e - 1), 0.85));
  },
  kurir(a, b, e, _bingkai, dari, ke) {
    const [A, B] = [gedungBabak(dari), gedungBabak(ke)];
    const kurva = (t) => lingkar(A, B, t, LAJUR_KURIR, -lerpS(A.h, B.h, halus(t)));
    const { t, k, pose } = kejar(a, b, e, kurva, { jauh: 4.5, tinggi: 3.2, bobot: 0.85 });
    return { ...pose, pemandu: { kurir: { posisi: k, ry: hadap(kurva, t), skala: 1.6, tampak: tampak(e) } } };
  },
  derek(a, b, e) {
    const kurva = (t) => busur(depanRuang(a), depanRuang(b), t, 7);
    const { t, k, pose } = kejar(a, b, e, kurva, { jauh: 6, tinggi: 1 });
    return { ...pose, pemandu: { peti: { posisi: k, ry: hadap(kurva, t), rz: 0.12 * Math.sin(3 * Math.PI * t), tampak: tampak(e) } } };
  },
  ban(a, b, e, _bingkai, dari, ke) {
    const [A, B] = [gedungBabak(dari), gedungBabak(ke)];
    const kurva = (t) => lingkar(A, B, t, SABUK.r, SABUK.tinggi + 0.2);
    const { t, k, pose } = kejar(a, b, e, kurva, { jauh: 4.5, tinggi: 3, bobot: 0.6 });
    return { ...pose, pemandu: { paket: { posisi: k, ry: hadap(kurva, t), skala: 1.2, tampak: tampak(e) } } };
  },
  drone(a, b, e) {
    const kurva = (t) => busur(diAtas(a), diAtas(b), t, 7);
    const { t, k, pose } = kejar(a, b, e, kurva);
    return { ...pose, pemandu: { drone: { posisi: k, ry: hadap(kurva, t), tampak: tampak(e) } } };
  },
  // Terbang lurus dari gedung ke gedung di atas plaza, menatap gedung tujuan sejak naik.
  terbang(a, b, e) {
    return terbang(a, b, e);
  },
  // Keluar kampus ke atas kota (serah terima gedung ke kota, makro).
  kampus: (a, b, e) => geser(a, b, e, true),
  // Serah terima kota ke peta (ADR 0037). Satu zoom keluar dengan laju tetap dalam skala log: kamera
  // menegak di atas atap klien lalu naik sampai inti kota tinggal seukuran titik Jakarta di peta, baru
  // ditukar ke peta di tengah gerak (silang 0,36 s), lalu peta terus menjauh ke pose babak. Sebelum tukar
  // kamera menembus tiga lapis awan 3D (awan.js) yang menutup sekeliling kota; awan yang sama ada di
  // peta dan melebur sesudah tukar. Penanda merah selebar tetap di layar jadi pegangan mata dari atap
  // merah sampai titik Jakarta.
  "serah-peta"(a, b, e) {
    const S = skemaSerahPeta(a, b);
    const l = rampaPeta(e);
    const V = S.v0 * Math.pow(S.v1 / S.v0, l); // jejak bingkai setara kota (km)
    // jarak tiap lapis tumbuh dengan rasio yang sama dengan jejak bingkai; begitu titik lihat sampai di
    // atap, jarak kota diukur ke atap (sama dengan jejak bingkai per kmJarak), jadi skala kota dan peta
    // saat tukar persis kelipatan (awan di kedua adegan berimpit, awan.js)
    const uLihat = seg(l, 0, 0.3);
    const jarakKota = arahPandang(a).jarak + (Math.hypot(...a.posisi.map((v, i) => v - ATAP_KLIEN.pusat[i])) - arahPandang(a).jarak) * uLihat;
    const kota = poseFokus(a, ATAP_KLIEN.pusat, (jarakKota * V) / S.v0, seg(l, 0, 0.45), uLihat);
    const atas = poseFokus(b, JAKARTA_PETA, (arahPandang(b).jarak * V) / S.v1, 1, 1);
    // begitu awan mulai melebur peta pelan-pelan bergeser dan miring ke pose babak, sepanjang sisa jalan
    const peta = poseAntaraArah(atas, b, seg(e, S.eGeser, 1));
    const efek = efekSerahPeta(V, S);
    if (e >= 1) return { ...b, tahap: "peta" };
    const w = seg(e, S.e0, S.e1);
    if (w <= 0) return { ...kota, fov: a.fov, tahap: "gedung", ...efek, fokus: [...ATAP_KLIEN.pusat] };
    const lapis = { ...peta, tahap: "peta", fov: b.fov, fokus: [...JAKARTA_PETA] };
    if (w >= 1) return { ...lapis, ...efek };
    return { ...kota, fov: a.fov, tahap: "gedung", ...efek, fokus: [...ATAP_KLIEN.pusat], silang: { ...lapis, w } };
  },
  // Serah terima peta ke globe (ADR 0037, dirombak ADR 0059). Seperti Mapbox, MapLibre, dan Cesium: satu lembar peta
  // yang melengkung jadi bola, bukan dua gambar yang dipudarkan. Begitu perpindahan mulai, peta datar ditukar ke
  // kulit peta di adegan globe yang berimpit persis (bidang singgung di titik lihat peta), lalu kamera naik dengan
  // laju zoom tetap pada log ketinggian (van Wijk dan Nuij untuk zoom murni) sambil kulitnya melengkung, langit
  // berganti dari siang ke angkasa, dan malam turun di atas Indonesia (serahGlobe, peta3d.js).
  "serah-globe"(a, b, e) {
    const G = kePola(a);
    const S = skemaSerahGlobe(G, b);
    const l = rampa(e, SERAH_GLOBE.rampa);
    const h = S.h0 * Math.pow(S.h1 / S.h0, l);
    const uArah = seg(l, ...SERAH_GLOBE.arah);
    const arah = slerp(S.d0, S.d1, uArah);
    const globe = {
      posisi: arah.map((v) => v * (R_BUMI + h)),
      lihat: lerp(G.lihat, b.lihat, uArah),
      fov: a.fov + (b.fov - a.fov) * uArah,
      tahap: "globe",
      serahGlobe: { ...serahGlobePada(l), lihat: [...a.lihat] },
      // arah atas kamera peta adalah normal bidang peta; di globe padanannya arah atas bidang singgung, yang berbeda
      // dari sumbu kutub bumi (y). Tanpa ini gambar berputar 1 sampai 2 derajat saat ditukar. Gulingan itu dibawa
      // sebagai sudut layar yang turun lurus ke 0, bukan arah atas yang dicampur dengan y: campuran itu menggulingkan
      // cakrawala sampai 12 derajat lalu kembali selagi arah pandang berayun (uji gulir --nyata, 16 Des 2026).
      guling: S.guling * (1 - uArah),
    };
    // tukar peta ke kulit peta: kedua gambar sama kecuali jaringan rute, jadi cukup pudar sekejap
    return silang({ ...a, posisi: [...a.posisi], lihat: [...a.lihat] }, globe, seg(e, ...SILANG_GLOBE), a.fov, "peta");
  },
  "zoom-satelit"(a, b, e, bingkai) {
    return poseZoom(a, b, e, bingkai);
  },
};

// Zoom ke modul lab (5,5 s, makro). Stasiun mengorbit, jadi jam globe dibekukan saat zoom mulai
// (adegan.js) dan rangka stasiun beku itu masuk lewat `bingkai.stasiun`; gulir mundur memakai
// rangka yang sama, jadi bingkainya persis sama dalam urutan terbalik. Di situs, bumi lebih dulu
// diputar membawa stasiun ke arah kamera (peta3d.js arahkanStasiun), jadi kamera menukik hampir
// lurus; jalur ini tetap aman untuk stasiun di mana pun (jari-jari tidak pernah di bawah orbit
// stasiun, jadi tidak menembus bumi walau stasiun di balik bumi). Kamera menoleh ke jendela modul A,
// lalu turun tegak lurus ke kaca sampai kaca gelap memenuhi layar (0,6). Selama 0,6 sampai 0,68
// (0,44 s) bingkai globe disilang ke dalam modul, tanpa jeda gelap di kaca,
// yang kameranya mulai tepat di balik kaca, lalu kamera dalam menoleh ke awal rel lorong.
export const AKHIR_GLOBE = 0.6;
export const SILANG_LAB = [0.6, 0.68];
export const MULAI_DALAM = 0.64;
// Jarak kamera dari kaca supaya kaca (8% lebih kecil dari jari-jarinya) menutup seluruh bingkai
// yang tampak, termasuk bagian yang digeser dari kolom teks.
export function jarakKaca(fov, { aspek = 16 / 9, tegak = false } = {}) {
  const tanH = Math.tan((fov * Math.PI) / 360);
  const [gx, gy] = tegak ? [0, GESER.tegak] : [GESER.lebar, 0];
  return (JENDELA_STASIUN.r * SKALA_STASIUN * 0.92) / (tanH * Math.hypot(aspek * (1 + 2 * gx), 1 + 2 * gy));
}
function slerp(a, b, u) {
  const c = Math.min(1, Math.max(-1, a.reduce((s, v, i) => s + v * b[i], 0)));
  const om = Math.acos(c);
  if (om < 1e-6) return lerp(a, b, u);
  // hampir berlawanan: lewat sumbu yang tegak lurus a (arah utara bila bisa)
  if (Math.PI - om < 1e-3) {
    const t = satuan([0, 1, 0].map((v, i) => v - a[1] * a[i]));
    return u < 0.5 ? slerp(a, t, u * 2) : slerp(t, b, (u - 0.5) * 2);
  }
  const [p, q] = [Math.sin((1 - u) * om) / Math.sin(om), Math.sin(u * om) / Math.sin(om)];
  return a.map((v, i) => v * p + b[i] * q);
}
export function poseZoom(a, b, e, bingkai = {}) {
  const R = bingkai.stasiun ?? rangkaStasiun(0);
  const W = titikJendela(R);
  const K = W.map((v, i) => v + R.z[i] * jarakKaca(a.fov, bingkai));
  const s = halus(klamp(e / AKHIR_GLOBE));
  const [r0, r1] = [Math.hypot(...a.posisi), Math.hypot(...K)];
  const arah = slerp(a.posisi.map((v) => v / r0), K.map((v) => v / r1), halus(klamp(s / 0.78)));
  const r = r1 + (r0 - r1) * Math.pow(1 - s, 1.6);
  const globe = { posisi: arah.map((v) => v * r), lihat: lerp(a.lihat, W, seg(e, 0, 0.3)), fov: a.fov };
  if (e >= 1) return { ...b, tahap: "lab" };
  const v = halus(klamp((e - MULAI_DALAM) / (1 - MULAI_DALAM)));
  const L0 = poseMasuk(!!bingkai.tegak);
  const dalam = { ...poseAntaraArah(L0, b, v), fov: L0.fov + (b.fov - L0.fov) * v, tahap: "lab" };
  const hasil = silang(globe, dalam, seg(e, ...SILANG_LAB), a.fov, "globe");
  // Kaca jendela tembus pandang (masukan Farrez 4 Des 2026): sejak 0,3 isi modul tampak samar di dalam lingkar kaca,
  // berwarna kaca, makin jelas sampai kaca memenuhi layar, lalu silang ke dalam modul. Kamera modul untuk kaca itu
  // adalah L0 yang dimundurkan sejauh kamera luar dari kaca (dalam satuan modul, dikurangi jaraknya di ujung jalur
  // supaya tepat L0 saat silang mulai), dengan bidang dekat di belakang kaca supaya dinding modul tidak menutupi.
  if (hasil.tahap !== "globe" || e < PORTAL[0]) return hasil;
  const skala = JENDELA_LAB.r / (JENDELA_STASIUN.r * SKALA_STASIUN);
  const mundur = Math.min(PORTAL_MUNDUR, Math.max(0, (Math.hypot(...W.map((x, i) => x - hasil.posisi[i])) - jarakKaca(a.fov, bingkai)) * skala));
  const balik = satuan(L0.posisi.map((x, i) => x - L0.lihat[i]));
  const kaca = hasil.silang ? hasil.silang : { ...L0, posisi: L0.posisi.map((x, i) => x + balik[i] * mundur), near: mundur + 0.16 };
  return { ...hasil, portal: { pose: kaca, w: PORTAL_KUAT * seg(e, PORTAL[0], AKHIR_GLOBE), pusat: W, jari: JENDELA_STASIUN.r * SKALA_STASIUN, sumbu: R.x } };
}
// Kaca tembus pandang: mulai tampak di 0,3 jalur; sekuat 0,55 (sisanya warna kaca) saat kaca memenuhi layar.
export const PORTAL = [0.3, AKHIR_GLOBE];
const PORTAL_KUAT = 0.55;
// Kamera modul paling jauh 3 m di belakang L0: dari jarak itu jendela sudah terlalu kecil untuk memperlihatkan paralaks.
const PORTAL_MUNDUR = 3;

// Pose di u antara p dan q: titik lihat lurus, arah pandang sebagai yaw dan pitch, jarak secara log.
function poseAntaraArah(p, q, u) {
  const [A, B] = [arahPandang(p), arahPandang(q)];
  const yaw = A.yaw + Math.atan2(Math.sin(B.yaw - A.yaw), Math.cos(B.yaw - A.yaw)) * u;
  const pitch = A.pitch + (B.pitch - A.pitch) * u;
  const j = Math.exp(Math.log(A.jarak) + (Math.log(B.jarak) - Math.log(A.jarak)) * u);
  const lihat = lerp(p.lihat, q.lihat, u);
  const arah = arahDari(yaw, pitch);
  return { posisi: lihat.map((x, i) => x - arah[i] * j), lihat };
}

// Silang dua tahap: pose utama (tahap asal) plus lapisan tahap tujuan dengan bobot w. Di w = 0
// hanya tahap asal, di w = 1 hanya tahap tujuan, jadi ujung jalur tepat di pose kedua babak.
function silang(utama, lapis, w, fov, tahap) {
  if (w <= 0) return { ...utama, fov, tahap };
  if (w >= 1) return lapis;
  return { ...utama, fov, tahap, silang: { ...lapis, w } };
}
// Posisi 0..1 dengan kecepatan naik lurus sampai `a`, tetap di tengah, lalu turun lurus dari 1 - a.
// Zoom antarskala memakai ini pada log jarak: lajunya tetap (seperti Powers of Ten dan flyTo Mapbox
// tanpa geser), hanya mulai dan berhenti yang halus, tanpa henti di tengah saat tahap berganti.
// `b` = panjang bagian melambat bila berbeda dari bagian mempercepat.
export function rampa(e, a = 0.18, b = a) {
  const x = klamp(e);
  const v = 1 / (1 - a / 2 - b / 2);
  if (x < a) return (v * x * x) / (2 * a);
  if (x > 1 - b) return 1 - (v * (1 - x) ** 2) / (2 * b);
  return v * (x - a / 2);
}
// Kota ke peta melambat panjang di ujung: dengan laju tetap bagian peta (sesudah tukar) hanya kebagian 14% jalan,
// jadi awannya habis dalam setengah detik dan peta langsung diam (masukan Farrez 4 Des 2026).
export const RAMPA_PETA = [0.18, 0.42];
const rampaPeta = (e) => rampa(e, ...RAMPA_PETA);
function balikRampa(l) {
  let [lo, hi] = [0, 1];
  for (let k = 0; k < 40; k++) {
    const m = (lo + hi) / 2;
    if (rampaPeta(m) < l) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

// Kota ke peta. Inti kota (blok 0,82 km) ditukar dengan titik Jakarta di peta (111 km) saat inti
// tinggal 7,5% tinggi bingkai, jadi keduanya tampak seukuran: kamera peta sejauh kamera kota kali 135
// dalam km. Dengan jejak geografis yang sama, peta harus didekati sampai 11 km dan di sana tidak
// ada detail; dengan titik merah yang sama besar (rancangan ADR 0036) lompatannya 5.000 kali.
export const SERAH_PETA = { kelipatan: 135, inti: 0.82, tukar: 0.075, silang: 0.36 };
// Awan peta melebur sepanjang sisa jalan sesudah tukar, sebagai bagian dari log jejak bingkai titik tukar sampai
// pose babak: mulai sesudah silang selesai (saat itu peta mulai bergeser ke pose babak) dan habis di 80% jalan, saat
// lapisan awan global (awanGlobal.js) sudah penuh di tanah peta, jadi awan 3D seolah turun menjadi dek di bawahnya.
// Dulu rentangnya tetap dalam satuan log (0,35 sampai 1,1), jadi di layar lebar awan habis dalam 0,45 s.
export const BUKA_SERAH = [0.25, 0.8];
const skema = new Map();
export function skemaSerahPeta(a, b) {
  const kunci = `${a.posisi}|${b.posisi}|${a.fov}`;
  if (skema.has(kunci)) return skema.get(kunci);
  const kmJarak = 2 * Math.tan((a.fov * Math.PI) / 360); // tinggi bingkai per satuan jarak
  const v0 = (Math.hypot(...a.posisi.map((v, i) => v - ATAP_KLIEN.pusat[i])) / 1000) * kmJarak;
  const v1 = (arahPandang(b).jarak * KM_PETA * kmJarak) / SERAH_PETA.kelipatan;
  const tukar = SERAH_PETA.inti / SERAH_PETA.tukar;
  const tengah = balikRampa(Math.log(tukar / v0) / Math.log(v1 / v0));
  const h = SERAH_PETA.silang / 2 / ANCHOR_V5.find((x) => x.keluar === "serah-peta").durasi;
  const sisa = Math.log(v1 / tukar);
  const S = { kmJarak, v0, v1, tukar, sisa, e0: tengah - h, e1: tengah + h, eGeser: balikRampa((Math.log(tukar / v0) + BUKA_SERAH[0] * sisa) / Math.log(v1 / v0)) };
  skema.set(kunci, S);
  return S;
}
// Leburnya awan peta (0 utuh, 1 habis; awan3d.js), dan penanda merah selebar tetap di layar (0..1).
// Penanda muncul saat atap merah lebih kecil darinya dan pergi saat awan membuka titik Jakarta.
export function efekSerahPeta(V, S) {
  const x = Math.log(V / S.tukar) / S.sisa;
  return {
    awanLebur: seg(x, ...BUKA_SERAH),
    // atap merah (41 m) lebih kecil dari penanda saat jejak bingkai di atas sekitar 4 km
    penanda: seg(Math.log(V), Math.log(2.5), Math.log(4)) * (1 - seg(x, BUKA_SERAH[0] + 0.05, (BUKA_SERAH[0] + BUKA_SERAH[1]) / 2)),
  };
}
// Pose di antara `p` (u = 0) dan kamera tegak di atas titik `c` (u = 1), utara (-z) di atas gambar,
// sejauh `jarak` dari titik lihat. Arah pandang sebagai yaw dan pitch, titik lihat lurus.
const TEGAK = -1.55;
function poseFokus(p, c, jarak, u, uLihat) {
  const A = arahPandang(p);
  const yaw = A.yaw + Math.atan2(Math.sin(Math.PI - A.yaw), Math.cos(Math.PI - A.yaw)) * u;
  const pitch = A.pitch + (TEGAK - A.pitch) * u;
  const lihat = lerp(p.lihat, c, uLihat);
  const arah = arahDari(yaw, pitch);
  return { posisi: lihat.map((x, i) => x - arah[i] * jarak), lihat };
}
// Peta ke globe (ADR 0059). Tukar peta datar ke kulit peta globe di awal sekali (keduanya berimpit).
export const SILANG_GLOBE = [0, 0.05];
// rampa: bagian awal dan akhir yang mempercepat dan memperlambat zoom (pada log ketinggian).
// lengkung: kulit peta melengkung dari datar ke bola selama ketinggian naik dari h0 sampai bagian ini dari jalan log
// (Mapbox: zoom 6 ke 5, ketinggian kira-kira dua kali). langit: latar siang ke angkasa dan bintang masuk.
// kulit: kulit peta memudar ke permukaan bumi sesudah melengkung penuh. malam: matahari bergeser dari atas Jakarta
// ke belakang bumi. arah: kamera berbelok ke pose babak penutup.
export const SERAH_GLOBE = { rampa: 0.2, lengkung: [0, 0.4], langit: [0.08, 0.5], kulit: [0.42, 0.55], malam: [0.45, 0.97], arah: [0.15, 1] };
export function serahGlobePada(l) {
  return {
    lengkung: seg(l, ...SERAH_GLOBE.lengkung),
    langit: seg(l, ...SERAH_GLOBE.langit),
    kulit: 1 - seg(l, ...SERAH_GLOBE.kulit),
    malam: seg(l, ...SERAH_GLOBE.malam),
  };
}
function skemaSerahGlobe(G, b) {
  const [r0, r1] = [Math.hypot(...G.posisi), Math.hypot(...b.posisi)];
  const S = { h0: r0 - R_BUMI, h1: r1 - R_BUMI, d0: G.posisi.map((v) => v / r0), d1: b.posisi.map((v) => v / r1), atas: satuan(G.lihat) };
  return { ...S, guling: gulingDari(G, S.atas) };
}
// Kamera peta ke kamera globe: bidang peta diperlakukan sebagai bidang singgung bola di titik lihatnya
// (timur +x, utara -z, atas +y), lalu kamera dipindah utuh ke bidang singgung yang sama di bola dengan
// skala km (peta.js bidangSinggung). Kulit peta di globe memakai bidang yang sama, jadi di awal serah terima
// gambarnya berimpit.
export function kePola(p) {
  const { L, U, E, N, s } = bidangSinggung(p.lihat[0], p.lihat[2]);
  const d = p.posisi.map((v, i) => v - p.lihat[i]);
  return { posisi: L.map((v, i) => v + s * (d[0] * E[i] + d[1] * U[i] - d[2] * N[i])), lihat: L };
}

// Pose kamera di e (0..1, waktu linear) pada perpindahan dari anchor ke-i ke ke-(i+1), dengan pose
// ujung a dan b. Jenis tanpa rumus khusus (blend dari hero) memakai poseBlend dengan ease. `nota`
// diisi selama nota merah terbang. `bingkai` = { aspek, tegak } untuk jenis yang mengisi layar.
// Vektor "atas" kamera. Biasanya sumbu y dunia. `pose.naik` (+ `naikBobot` 0..1) memaksa arah atas
// tertentu: potongan antartablet memakai atas layar tablet, karena tablet yang tergeletak dipandang
// tegak lurus dari atas dan lookAt dengan atas = y berputar 180 derajat tanpa arah yang jelas di sana
// (diukur 178 derajat dalam satu bingkai, tests/ukur-kamera.mjs). Jalur lain tidak memakainya: crane
// dan serah terima ke peta memang memakai yaw sebagai arah atas gambar.
export function naikPose(pose) {
  if (pose?.guling) return atasBergulingan(pose, pose.guling);
  const w = pose?.naik ? klamp(pose.naikBobot ?? 0) : 0;
  return w > 0 ? satuan(lerp([0, 1, 0], pose.naik, w)) : [0, 1, 0];
}

// Sumbu kanan dan atas layar kamera di `pose` bila arah atasnya y dunia (null bila memandang tegak lurus ke atas atau bawah).
function sumbuLayar(pose) {
  const z = satuan(pose.posisi.map((v, i) => v - pose.lihat[i]));
  const x = [z[2], 0, -z[0]]; // y x z
  const n = Math.hypot(...x);
  if (n < 1e-6) return null;
  const kanan = x.map((v) => v / n);
  return { kanan, atas: [z[1] * kanan[2] - z[2] * kanan[1], z[2] * kanan[0] - z[0] * kanan[2], z[0] * kanan[1] - z[1] * kanan[0]] };
}
// Sudut gulingan layar (radian) yang dihasilkan arah atas `atas` untuk arah pandang `pose`.
function gulingDari(pose, atas) {
  const s = sumbuLayar(pose);
  return s ? Math.atan2(atas.reduce((t, v, i) => t + v * s.kanan[i], 0), atas.reduce((t, v, i) => t + v * s.atas[i], 0)) : 0;
}
// Arah atas yang menggulingkan layar `sudut` radian dari arah atas y dunia, untuk arah pandang `pose`.
function atasBergulingan(pose, sudut) {
  const s = sumbuLayar(pose);
  return s ? s.atas.map((v, i) => Math.cos(sudut) * v + Math.sin(sudut) * s.kanan[i]) : [0, 1, 0];
}

export function poseJalur(i, a, b, e, bingkai) {
  const f = JALUR[ANCHOR_V5[i]?.keluar];
  const x = klamp(e);
  if (!f) return { ...poseBlend(a, b, easeInOut(x)), nota: null, tahap: a.tahap };
  const q = f(a, b, x, bingkai, ANCHOR_V5[i].id, ANCHOR_V5[i + 1].id);
  const hasil = { posisi: q.posisi, lihat: q.lihat, fov: q.fov ?? a.fov + (b.fov - a.fov) * x, nota: q.nota ?? null, tahap: q.tahap ?? a.tahap };
  if (q.silang) hasil.silang = q.silang;
  if (q.pemandu) hasil.pemandu = q.pemandu;
  if (q.layar) hasil.layar = q.layar;
  if (q.naik) Object.assign(hasil, { naik: q.naik, naikBobot: q.naikBobot });
  if (q.guling) hasil.guling = q.guling;
  // awan peta dan penanda merah serah terima kota ke peta (adegan.js)
  if (q.awanLebur !== undefined) Object.assign(hasil, { awanLebur: q.awanLebur, penanda: q.penanda, fokus: q.fokus });
  // kaca jendela stasiun tembus pandang selama zoom ke modul lab (poseZoom)
  if (q.portal) hasil.portal = q.portal;
  // kulit peta, langit, dan malam selama serah terima peta ke globe (peta3d.js)
  if (q.serahGlobe) hasil.serahGlobe = q.serahGlobe;
  return hasil;
}

export const pemicuAnchorV5 = (ukur) => pemicuDasar(ukur, ANCHOR_V5);

// Pose sasaran selama satu babak dibaca: dorongan pelan, atau di modul lab posisi di rel lorong
// (`rel` dari lab.js buatRel, opsi henti dan potong seperti bagianRel).
export function poseBabak(tujuan, k, rel = null, opsi = {}) {
  if (tujuan.rel && rel) return poseRel(rel, k, opsi);
  return poseDalam(tujuan, k);
}

// Lama perpindahan keluar dari anchor ke-i. Gerak dikurangi: semua jadi potongan (0 detik).
export function durasiPindah(i, kurangiGerak = false) {
  const a = ANCHOR_V5[i];
  if (!a || kurangiGerak) return 0;
  return a.durasi;
}

// Pelanggaran aturan naskah, kosong bila sehat. Dipakai tes dan bisa dipanggil saat dev.
export function periksaNaskah(daftar = ANCHOR_V5) {
  const salah = [];
  daftar.forEach((a, i) => {
    if (!JENIS[a.keluar]) salah.push(`${a.id}: jenis "${a.keluar}" tidak dikenal`);
    else if (!JENIS[a.keluar].makro && a.durasi > batasJenis(a.keluar)) salah.push(`${a.id}: ${a.durasi} s melewati ${batasJenis(a.keluar)} s`);
    const lalu = daftar[i - 1];
    if (lalu && lalu.keluar === a.keluar) salah.push(`${lalu.id} dan ${a.id}: jenis sama berturut-turut (${a.keluar})`);
  });
  const id = daftar.map((a) => a.id);
  if (new Set(id).size !== id.length) salah.push("id anchor ganda");
  return salah;
}

// Speed ramp perpindahan besar (ADR 0072): sebagian kurva S simetris dicampurkan ke waktunya, jadi
// kamera lepas landas pelan, ngebut di tengah, lalu mengerem. Ini kurva waktu, bukan geometri: adegan.js
// memberikannya ke poseAntara.
export const RAMP_MAKRO = 0.3;
export function lajuPindah(dari, ke, e) {
  if (Math.abs(ke - dari) !== 1 || !JENIS[ANCHOR_V5[Math.min(dari, ke)]?.keluar]?.makro) return e;
  const x = klamp(e);
  return x + RAMP_MAKRO * (x * x * x * (x * (6 * x - 15) + 10) - x);
}

// Pose kamera selama perpindahan dari anchor `dari` ke `ke`. Satu langkah maju memakai jalur
// bertipe anchor asalnya; satu langkah mundur memutar jalur yang sama dengan waktu dibalik.
// Lompatan jauh, atau perpindahan yang dimulai di tengah perpindahan lain (dari = -1), memakai
// blend arah pandang.
export function poseAntara(dari, ke, a, b, e, bingkai) {
  if (dari >= 0 && ke === dari + 1) return poseJalur(dari, a, b, e, bingkai);
  if (ke >= 0 && ke === dari - 1) return poseJalur(ke, b, a, 1 - e, bingkai);
  // lompatan di dalam kampus antara dua gedung: terbang di atas atap, bukan garis lurus menembus gedung
  const [GA, GB] = [gedungDi(a.posisi), gedungDi(b.posisi)];
  if ((a.tahap ?? "gedung") === "gedung" && (b.tahap ?? "gedung") === "gedung" && (GA || GB) && GA !== GB) return { ...terbang(a, b, klamp(e)), fov: a.fov + (b.fov - a.fov) * klamp(e), nota: null, tahap: b.tahap };
  return { ...poseBlend(a, b, easeInOut(Math.min(1, Math.max(0, e)))), nota: null, tahap: b.tahap };
}
