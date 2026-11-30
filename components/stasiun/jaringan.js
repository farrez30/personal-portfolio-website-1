// Jaringan kota dunia di globe babak penutup dan putaran bumi (keputusan Farrez 1 Des 2026, ADR 0030).
// Data dan hitungannya tanpa three.js supaya bisa dites di Node; peta3d.js menggambarnya.
// Bahasa visualnya sama dengan diagram arsitektur (components/arsitektur): garis putus yang mengalir
// dan paket cahaya dengan kecepatan berbeda-beda.
import { keBola, R_BUMI } from "./peta.js";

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

// Satu busur satu paket cahaya (dua bila `dua`, saling berlawanan arah). `periode` = detik satu perjalanan:
// pendek = cepat. Beda-beda supaya jaringannya terlihat hidup, seperti paket di diagram arsitektur.
export const BUSUR = [
  { dari: "jakarta", ke: "singapore", periode: 1.4, fase: 0.0, dua: true },
  { dari: "jakarta", ke: "tokyo", periode: 2.6, fase: 0.35 },
  { dari: "jakarta", ke: "sydney", periode: 2.2, fase: 0.7 },
  { dari: "jakarta", ke: "mumbai", periode: 3.0, fase: 0.15 },
  { dari: "jakarta", ke: "dubai", periode: 3.4, fase: 0.55 },
  { dari: "jakarta", ke: "london", periode: 3.6, fase: 0.9 },
  { dari: "jakarta", ke: "sanfrancisco", periode: 3.8, fase: 0.25 },
  { dari: "singapore", ke: "hongkong", periode: 1.2, fase: 0.5, dua: true },
  { dari: "hongkong", ke: "tokyo", periode: 1.8, fase: 0.8 },
  { dari: "tokyo", ke: "sanfrancisco", periode: 3.2, fase: 0.05 },
  { dari: "sanfrancisco", ke: "newyork", periode: 2.4, fase: 0.6, dua: true },
  { dari: "newyork", ke: "london", periode: 3.0, fase: 0.4 },
  { dari: "london", ke: "frankfurt", periode: 1.3, fase: 0.2, dua: true },
  { dari: "frankfurt", ke: "dubai", periode: 2.8, fase: 0.75 },
  { dari: "dubai", ke: "mumbai", periode: 1.9, fase: 0.45 },
  { dari: "london", ke: "lagos", periode: 2.7, fase: 0.95 },
  { dari: "lagos", ke: "johannesburg", periode: 2.5, fase: 0.3 },
  { dari: "newyork", ke: "saopaulo", periode: 3.1, fase: 0.65 },
  { dari: "frankfurt", ke: "singapore", periode: 3.5, fase: 0.1 },
];

export const WARNA_PAKET = [0xfff1d6, 0xb9dcb0, 0xa9c4ec, 0xf2d27a, 0xf2897f];
export const warnaBusur = (i) => WARNA_PAKET[i % WARNA_PAKET.length];

const norm = (v) => Math.hypot(...v);
const kali = (v, k) => v.map((x) => x * k);

/** Titik kendali busur: tengah dua kota ditarik ke luar, makin jauh makin tinggi tetapi dibatasi supaya di bawah orbit satelit. */
export function kendaliBusur(dari, ke, r = R_BUMI) {
  const a = keBola(...KOTA_DUNIA[dari], r);
  const b = keBola(...KOTA_DUNIA[ke], r);
  const jarak = norm(a.map((v, i) => v - b[i]));
  const tengah = a.map((v, i) => (v + b[i]) / 2);
  const tinggi = Math.min(jarak * 0.3, 45);
  // Busur Bezier kuadrat melewati sekitar setengah jalan antara tengah tali busur dan titik kendali: titik kendali ditarik
  // cukup jauh supaya puncak busur tepat `tinggi` di atas permukaan, juga untuk kota yang berjauhan (tali busur menembus bumi).
  const radialKendali = 2 * (r + tinggi) - norm(tengah);
  return { a, c: kali(tengah, radialKendali / norm(tengah)), b, jarak, tinggi };
}

/** Titik di busur (Bezier kuadrat), u 0..1. */
export function titikBusur(k, u) {
  const w = 1 - u;
  return k.a.map((v, i) => w * w * v + 2 * w * u * k.c[i] + u * u * k.b[i]);
}

/** Posisi paket sepanjang busur (0..1) pada waktu t detik. `balik` untuk paket yang berlawanan arah. */
export function kemajuanPaket(busur, t, balik = false) {
  const u = (((t / busur.periode + busur.fase + (balik ? 0.5 : 0)) % 1) + 1) % 1;
  return balik ? 1 - u : u;
}

// ---- Putaran bumi ------------------------------------------------------------------------------------
export const PERIODE_PUTAR = 360; // detik per putaran penuh
export const OMEGA = (2 * Math.PI) / PERIODE_PUTAR;
export const TANJAK_PUTAR = 2.5; // detik: putaran mulai halus, bukan langsung penuh
export const TAU_KEMBALI = 0.12; // detik: waktu bumi kembali ke arah dasarnya saat kamera pergi
const DUA_PI = 2 * Math.PI;

/**
 * Satu langkah sudut bumi. `s` = { sudut, kecepatan } (kecepatan 0..1 naik halus). `putar`: bumi sedang berputar
 * (kamera diam di babak penutup). Bila tidak, bumi kembali ke kelipatan 2*pi terdekat, yaitu arah dasar yang dipakai
 * serah terima peta ke globe, lewat jalur terpendek.
 */
export function langkahBumi(s, dt, putar) {
  if (putar) {
    const naik = Math.min(1, dt / TANJAK_PUTAR);
    s.kecepatan = Math.min(1, s.kecepatan + naik);
    s.sudut += OMEGA * s.kecepatan * dt;
  } else {
    s.kecepatan = 0;
    const dasar = Math.round(s.sudut / DUA_PI) * DUA_PI;
    s.sudut = dasar + (s.sudut - dasar) * Math.exp(-dt / TAU_KEMBALI);
    if (Math.abs(s.sudut - dasar) < 1e-4) s.sudut = dasar;
  }
  return s.sudut;
}
