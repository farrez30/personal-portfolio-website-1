// Jaringan kota dunia di globe babak penutup, putaran bumi, dan putaran oleh pengguna
// (ADR 0030 dan 0031). Data dan hitungannya tanpa three.js supaya bisa dites di Node; peta3d.js menggambarnya.
// Bahasa visualnya sama dengan diagram arsitektur (components/arsitektur): garis putus yang mengalir
// dan paket cahaya.
//
// Dua lapis: 14 hub besar dengan busur utama, dan ratusan kota kecil (kotaDunia.js) yang masing-masing
// tersambung ke simpul terdekat yang lebih penting, jadi pohonnya menyebar dari hub ke kota besar sekitarnya
// lalu ke kota kecil. Makin jauh dari hub, titik makin kecil dan garis makin redup.
import { keBola, R_BUMI } from "./peta.js";
import { KOTA_KECIL } from "./kotaDunia.js";

const RAD = Math.PI / 180;
const R_BUMI_KM = 6371;

/** Jarak lingkaran besar dalam km antara dua titik [bujur, lintang] (haversine). */
export function jarakKm([lon1, lat1], [lon2, lat2]) {
  const a = Math.sin(((lat2 - lat1) * RAD) / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(((lon2 - lon1) * RAD) / 2) ** 2;
  return 2 * R_BUMI_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

// Kota besar di seluruh dunia (bujur, lintang). Jakarta paling pertama: titik merahnya sudah ada di globe.
export const KOTA_DUNIA = {
  jakarta: [106.8, -6.2],
  singapore: [103.8, 1.35],
  hongkong: [114.2, 22.3],
  tokyo: [139.7, 35.7],
  sydney: [151.2, -33.9],
  mumbai: [72.9, 19.1],
  dubai: [55.3, 25.2],
  london: [-0.1, 51.5],
  frankfurt: [8.7, 50.1],
  lagos: [3.4, 6.5],
  johannesburg: [28.0, -26.2],
  newyork: [-74.0, 40.7],
  sanfrancisco: [-122.4, 37.8],
  saopaulo: [-46.6, -23.5],
};
export const JUMLAH_HUB = Object.keys(KOTA_DUNIA).length;

// ---- Busur: tinggi, kendali, dan paket cahaya --------------------------------------------------
// Garis jaringan tidak boleh menyentuh garis orbit satelit: busur setinggi-tingginya TINGGI_MAKS di atas
// permukaan, orbit terendah (stasiun setinggi ISS, 6,6 satuan) di atasnya (peta.js ORBIT_STASIUN).
export const TINGGI_MAKS = 3;
/** Tinggi puncak busur menurut panjang talinya (satuan globe): makin jauh makin tinggi, dibatasi. */
export const tinggiBusur = (jarak) => Math.min(TINGGI_MAKS, Math.max(0.8, jarak * 0.02));

const norm = (v) => Math.hypot(...v);

/**
 * Busur antara dua titik [bujur, lintang] di permukaan: lingkaran besar yang naik setinggi `tinggi` di tengah
 * (r + tinggi * sin(pi * u)). Bezier kuadrat versi 1.0 menembus bumi untuk busur panjang bila tingginya dibatasi
 * serendah ini; lingkaran besar tidak pernah turun di bawah permukaan.
 */
export function kendaliAntara(dari, ke, r = R_BUMI) {
  const a = keBola(...dari, r);
  const b = keBola(...ke, r);
  const jarak = norm(a.map((v, i) => v - b[i]));
  const omega = 2 * Math.asin(Math.min(1, jarak / (2 * r)));
  return { a, b, r, omega, jarak, tinggi: tinggiBusur(jarak) };
}
export const kendaliBusur = (dari, ke, r = R_BUMI) => kendaliAntara(KOTA_DUNIA[dari], KOTA_DUNIA[ke], r);

/** Titik di busur, u 0..1. */
export function titikBusur(k, u) {
  const { omega } = k;
  const [wa, wb] = omega < 1e-6 ? [1 - u, u] : [Math.sin((1 - u) * omega) / Math.sin(omega), Math.sin(u * omega) / Math.sin(omega)];
  const naik = (k.r + k.tinggi * Math.sin(Math.PI * u)) / k.r;
  return k.a.map((v, i) => (wa * v + wb * k.b[i]) * naik);
}

// Paket cahaya berjalan dengan kecepatan hampir seragam (satuan globe per detik) supaya terbaca sebagai "data
// yang mengalir", dengan batas bawah dan atas periode agar busur yang sangat pendek tidak berkedip dan yang
// sangat panjang tidak merayap. Versi 1.0 (ADR 0030) sekitar 44 satuan per detik.
export const KECEPATAN_PAKET = 120;
export const periodeBusur = (panjang) => Math.min(2.2, Math.max(0.55, panjang / KECEPATAN_PAKET));
const bulat3 = (x) => Math.round(x * 1000) / 1000;

// Busur utama antar hub. `dua`: dua paket berlawanan arah. Periode dihitung dari panjang busur.
const BUSUR_DASAR = [
  { dari: "jakarta", ke: "singapore", fase: 0.0, dua: true },
  { dari: "jakarta", ke: "tokyo", fase: 0.35 },
  { dari: "jakarta", ke: "sydney", fase: 0.7 },
  { dari: "jakarta", ke: "mumbai", fase: 0.15 },
  { dari: "jakarta", ke: "dubai", fase: 0.55 },
  { dari: "jakarta", ke: "london", fase: 0.9 },
  { dari: "jakarta", ke: "sanfrancisco", fase: 0.25 },
  { dari: "singapore", ke: "hongkong", fase: 0.5, dua: true },
  { dari: "hongkong", ke: "tokyo", fase: 0.8 },
  { dari: "tokyo", ke: "sanfrancisco", fase: 0.05 },
  { dari: "sanfrancisco", ke: "newyork", fase: 0.6, dua: true },
  { dari: "newyork", ke: "london", fase: 0.4 },
  { dari: "london", ke: "frankfurt", fase: 0.2, dua: true },
  { dari: "frankfurt", ke: "dubai", fase: 0.75 },
  { dari: "dubai", ke: "mumbai", fase: 0.45 },
  { dari: "london", ke: "lagos", fase: 0.95 },
  { dari: "lagos", ke: "johannesburg", fase: 0.3 },
  { dari: "newyork", ke: "saopaulo", fase: 0.65 },
  { dari: "frankfurt", ke: "singapore", fase: 0.1 },
];
export const BUSUR = BUSUR_DASAR.map((b) => ({ ...b, periode: bulat3(periodeBusur(kendaliBusur(b.dari, b.ke).jarak)) }));

// tanpa merah (masukan Farrez 4 Des 2026); kelima lilac
export const WARNA_PAKET = [0xfff1d6, 0xb9dcb0, 0xa9c4ec, 0xf2d27a, 0xc9b8ec];
export const warnaBusur = (i) => WARNA_PAKET[i % WARNA_PAKET.length];

/** Posisi paket sepanjang busur (0..1) pada waktu t detik. `balik` untuk paket yang berlawanan arah. */
export function kemajuanPaket(busur, t, balik = false) {
  const u = (((t / busur.periode + busur.fase + (balik ? 0.5 : 0)) % 1) + 1) % 1;
  return balik ? 1 - u : u;
}

// ---- Kota kecil dan pohon jaringan -------------------------------------------------------------
// Tiga tingkat menurut jarak ke hub akarnya: dekat, sedang, jauh. Ukuran titik (satuan globe) dan keburaman
// garis turun bersama jarak, supaya tepi jaringan terbaca sebagai "makin jauh makin kecil".
export const BATAS_TINGKAT_KM = [1200, 2800];
export const tingkatJarak = (km) => (km < BATAS_TINGKAT_KM[0] ? 1 : km < BATAS_TINGKAT_KM[1] ? 2 : 3);
export const ukuranTitik = (km) => [0.75, 0.55, 0.4][tingkatJarak(km) - 1];
export const alfaGaris = (km) => [0.42, 0.3, 0.2][tingkatJarak(km) - 1];

// Simpul: hub dulu (urutan KOTA_DUNIA), lalu kota kecil sesuai urutan kotaDunia.js (ibu kota negara dulu,
// lalu kota terbesar), jadi urutan = kepentingan.
export const SIMPUL = [
  ...Object.values(KOTA_DUNIA).map(([lon, lat]) => ({ lon, lat, peringkat: 1 })),
  ...Array.from({ length: KOTA_KECIL.length / 3 }, (_, i) => ({ lon: KOTA_KECIL[i * 3], lat: KOTA_KECIL[i * 3 + 1], peringkat: KOTA_KECIL[i * 3 + 2] })),
];
const ll = (s) => [s.lon, s.lat];

// Tiap kota kecil tersambung ke simpul terdekat di antara yang lebih penting, kecuali hub yang tidak lebih dari
// BOBOT_HUB kali lebih jauh: hub menang supaya tiap hub benar-benar dikelilingi dan pohonnya tidak menjalar
// panjang dari satu kota ke kota berikutnya. `hub` = akar pohonnya, `jarakHub` = jarak lurus ke hub itu (km),
// dasar tingkat dan ukuran.
const BOBOT_HUB = 1.5;
export const CABANG = [];
for (let anak = JUMLAH_HUB; anak < SIMPUL.length; anak++) {
  let dari = 0;
  let terdekat = Infinity;
  let hubTerdekat = 0;
  let jarakHubTerdekat = Infinity;
  for (let j = 0; j < anak; j++) {
    const d = jarakKm(ll(SIMPUL[j]), ll(SIMPUL[anak]));
    if (d < terdekat) [terdekat, dari] = [d, j];
    if (j < JUMLAH_HUB && d < jarakHubTerdekat) [jarakHubTerdekat, hubTerdekat] = [d, j];
  }
  if (jarakHubTerdekat <= terdekat * BOBOT_HUB) [terdekat, dari] = [jarakHubTerdekat, hubTerdekat];
  const hub = dari < JUMLAH_HUB ? dari : CABANG[dari - JUMLAH_HUB].hub;
  const jarakHub = jarakKm(ll(SIMPUL[hub]), ll(SIMPUL[anak]));
  const k = kendaliAntara(ll(SIMPUL[dari]), ll(SIMPUL[anak]));
  CABANG.push({
    dari,
    ke: anak,
    hub,
    km: terdekat,
    jarakHub,
    tingkat: tingkatJarak(jarakHub),
    periode: bulat3(periodeBusur(k.jarak)),
    fase: bulat3(((anak - JUMLAH_HUB) * 0.618034) % 1),
  });
}

/**
 * Paket yang digambar, dibatasi `maks` supaya ringan: semua paket busur utama, sisanya satu paket per cabang
 * bergiliran antar hub (cabang terpenting tiap hub dulu), searah dari induk ke kota kecil.
 */
export function pilihPaket(maks) {
  const paket = [];
  BUSUR.forEach((b, indeks) => {
    paket.push({ tipe: "utama", indeks, balik: false });
    if (b.dua) paket.push({ tipe: "utama", indeks, balik: true });
  });
  const antrean = Array.from({ length: JUMLAH_HUB }, () => []);
  CABANG.forEach((c, indeks) => antrean[c.hub].push(indeks));
  for (let giliran = 0; paket.length < maks; giliran++) {
    let ada = false;
    for (const a of antrean) {
      if (giliran < a.length && paket.length < maks) {
        paket.push({ tipe: "cabang", indeks: a[giliran], balik: false });
        ada = true;
      }
    }
    if (!ada) break;
  }
  return paket;
}

// ---- Putaran bumi ------------------------------------------------------------------------------
export const PERIODE_PUTAR = 360; // detik per putaran penuh
export const OMEGA = (2 * Math.PI) / PERIODE_PUTAR;
export const TANJAK_PUTAR = 2.5; // detik: putaran mulai halus, bukan langsung penuh
export const TAU_KEMBALI = 0.12; // detik: waktu bumi kembali ke arah dasarnya saat kamera pergi
export const TAU_INERSIA = 0.55; // detik: sisa putaran sesudah dilepas meluruh
export const V_MAKS = 3; // rad/detik: lontaran sesudah dilepas, jarak total paling jauh V_MAKS * TAU_INERSIA (sekitar 120 derajat)
const DT_MIN = 0.008;
export const MIRING_MAKS = 0.9; // radian (sekitar 52 derajat): batas kemiringan bumi oleh pengguna
const DUA_PI = 2 * Math.PI;
const jepit = (x, a, b) => Math.min(b, Math.max(a, x));

/**
 * Satu langkah keadaan bumi `s` = { sudut, kecepatan, miring, vSudut, seret }. `kecepatan` (0..1) adalah
 * tanjakan putaran otomatis, `vSudut` kecepatan sudut sisa dari tarikan pengguna (rad/detik).
 *  - `putar`: kamera diam di babak penutup dan gerak berjalan: putaran otomatis dan inersia.
 *  - `tetap`: di babak penutup tetapi gerak dijeda: bumi menahan arahnya, tanpa putar.
 *  - selain itu (kamera pergi): kembali ke kelipatan 2*pi terdekat dan kemiringan nol, arah dasar yang dipakai
 *    serah terima peta ke globe, lewat jalur terpendek.
 * Selama ditarik (`seret`) tidak ada yang bergerak selain tangan pengguna.
 */
export function langkahBumi(s, dt, putar, tetap = false) {
  s.miring ??= 0;
  s.vSudut ??= 0;
  if (s.seret) {
    s.kecepatan = 0;
    return s.sudut;
  }
  if (putar || tetap) {
    s.sudut += s.vSudut * dt;
    s.langit = (s.langit ?? 0) + s.vSudut * dt;
    s.vSudut *= Math.exp(-dt / TAU_INERSIA);
    if (Math.abs(s.vSudut) < 1e-3) s.vSudut = 0;
    if (putar) {
      s.kecepatan = Math.min(1, s.kecepatan + Math.min(1, dt / TANJAK_PUTAR));
      s.sudut += OMEGA * s.kecepatan * dt;
    } else s.kecepatan = 0;
  } else {
    s.kecepatan = 0;
    s.vSudut = 0;
    const dasar = Math.round(s.sudut / DUA_PI) * DUA_PI;
    const susut = Math.exp(-dt / TAU_KEMBALI);
    s.sudut = dasar + (s.sudut - dasar) * susut;
    if (Math.abs(s.sudut - dasar) < 1e-4) s.sudut = dasar;
    s.miring *= susut;
    if (Math.abs(s.miring) < 1e-3) s.miring = 0;
    const dasarLangit = Math.round((s.langit ?? 0) / DUA_PI) * DUA_PI;
    s.langit = dasarLangit + ((s.langit ?? 0) - dasarLangit) * susut;
    if (Math.abs(s.langit - dasarLangit) < 1e-4) s.langit = dasarLangit;
  }
  return s.sudut;
}

/**
 * Selang waktu untuk langkahBumi. Putaran otomatis dan inersia mengikuti jam globe (beku saat dijeda atau di modul
 * lab), tetapi kembali ke arah dasar saat kamera pergi memakai waktu nyata: jam yang beku tidak boleh menahan
 * bumi miring atau berputar saat peta menyerahkan Jakarta ke globe.
 */
export const dtBumi = (dtJam, dtNyata, aktif) => (aktif ? dtJam : Math.max(dtJam, dtNyata));

// ---- Putaran oleh pengguna ---------------------------------------------------------------------
/** Pengguna mulai menarik bumi: putaran otomatis dan sisa inersia berhenti. */
export function seretMulai(s) {
  s.seret = true;
  s.kecepatan = 0;
  s.vSudut = 0;
  s.miring ??= 0;
}

/**
 * Tarikan sebesar `dSudut` (putar mengelilingi sumbu bumi) dan `dMiring` (radian) dalam `dt` detik. Kecepatan
 * dihaluskan supaya satu gerakan kasar tidak jadi lontaran, dan dibatasi supaya tidak berputar liar.
 */
export function seretGeser(s, dSudut, dMiring, dt) {
  s.sudut += dSudut;
  // langit: bagian putaran dari tangan pengguna (tarikan dan lontarannya), tanpa putaran otomatis. Menarik bumi
  // sama dengan kamera mengorbit, jadi langit ikut berputar; putaran otomatis adalah rotasi bumi, langit diam.
  s.langit = (s.langit ?? 0) + dSudut;
  s.miring = jepit((s.miring ?? 0) + dMiring, -MIRING_MAKS, MIRING_MAKS);
  // dt dilantai 8 ms (satu bingkai 120 Hz): dua kejadian penunjuk yang berdekatan tidak boleh jadi lontaran tak terbatas.
  s.vSudut = jepit(s.vSudut * 0.6 + (dSudut / Math.max(dt, DT_MIN)) * 0.4, -V_MAKS, V_MAKS);
}

/** Dilepas. `diam` = detik sejak gerakan terakhir: tangan yang berhenti dulu sebelum lepas tidak melontarkan bumi. */
export function seretLepas(s, diam = 0) {
  s.seret = false;
  if (diam > 0.08) s.vSudut = 0;
}

/** Radian per piksel layar supaya bumi mengikuti jari: 1 / jari-jari bumi di layar (piksel), dari kamera. */
export function radPerPiksel(tinggiLayar, jarakKamera, fovDeg) {
  return (jarakKamera * Math.tan((fovDeg * RAD) / 2)) / ((tinggiLayar / 2) * R_BUMI);
}
