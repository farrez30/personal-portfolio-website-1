// Kehidupan kota babak ramai (ADR 0042) sebagai data tanpa three.js, supaya bisa dites di Node
// (tests/stasiun-kota-hidup.test.mjs): distrik sektor di pinggir kota (turbin angin, ladang surya,
// pelabuhan sungai, rumah sakit, pabrik), antena atap dan benang sinyal ala film Lucy (tiap mobil,
// gedung, dan sektor punya benang sendiri ke antena terdekat; antena tersambung ke suar atap gedung
// klien), jendela per lantai yang menyala saat senja, dan kurva senja selama kamera mundur.
// kota.js memasukkan benda diamnya ke mesh gabungan kota; kota3d.js menggambar yang bergerak.
//
// Koordinat sama dengan kota.js: meter, lantai kantor di y = 0, atas trotoar di TANAH.
import { sungaiX, TINGGI_LANTAI } from "./kotaTata.js";

const TANAH = 1.4 - TINGGI_LANTAI;
const WARNA = { putih: 0xfffaf0, pasir: 0xd8cdbb, kuning: 0xf6c76b, biru: 0xa9c4ec, hijau: 0xb9dcb0, ungu: 0xcdb8e8, kayu: 0xf2d49b, kulit: 0xe6cfae, panel: 0x4b5f9e, logam: 0xa8a39a };
export const WARNA_SEKTOR = WARNA;

// ---- Distrik sektor ----------------------------------------------------------------------------
// Tiap sektor: tapak [x0, x1, z0, z1] (rumah pinggiran dan pohon di dalamnya dibuang), kotak diam
// [x, y, z, sx, sy, sz, warna] seperti kota.js, limas atap, dan titik jangkar benang sinyal.
const SX = sungaiX(-610);
export const TURBIN = { jumlah: 5, x0: -820, jarak: 75, z: -640, tinggi: 72, bilah: 34, lebarBilah: 3.2 };
export const pusatRotor = (i) => [TURBIN.x0 + i * TURBIN.jarak, TANAH + TURBIN.tinggi, TURBIN.z + 5.5];

export function susunSektor() {
  const kotak = [];
  const atap = [];
  const jangkar = [];
  const k = (x, y, z, sx, sy, sz, w) => kotak.push([x, y, z, sx, sy, sz, w]);
  const y0 = TANAH;

  // turbin angin: menara, nasel menghadap kota (+z); bilahnya diputar di kota3d.js
  for (let i = 0; i < TURBIN.jumlah; i++) {
    const [x, y, z] = pusatRotor(i);
    k(x, y0 + TURBIN.tinggi / 2, TURBIN.z, 3.2, TURBIN.tinggi, 3.2, WARNA.putih);
    k(x, y, TURBIN.z + 1, 4.4, 4.4, 10, WARNA.putih);
    k(x, y, z, 2.6, 2.6, 2.4, WARNA.logam);
    jangkar.push([x, y + 3, TURBIN.z]);
  }
  // ladang surya: deret panel rendah, lorong servis di antara deret
  for (let c = 0; c < 10; c++) for (let r = 0; r < 6; r++) k(-820 + c * 18, y0 + 2.6, -140 + r * 14, 16, 1.2, 9, WARNA.panel);
  for (let r = 0; r < 6; r++) k(-739, y0 + 1, -140 + r * 14, 180, 2, 1.2, WARNA.logam);
  jangkar.push([-739, y0 + 6, -105]);
  // pelabuhan di tepi timur sungai: dermaga, tiga derek, tumpukan peti kemas, dua kapal di sungai
  k(SX + 62, y0 - 0.5, -610, 56, 1, 150, WARNA.pasir);
  for (const z of [-665, -610, -555]) {
    for (const dx of [-5, 5]) k(SX + 44 + dx, y0 + 21, z, 2.4, 42, 2.4, WARNA.kuning);
    k(SX + 30, y0 + 43, z, 56, 3, 3, WARNA.kuning);
    k(SX + 44, y0 + 46, z, 6, 4, 6, WARNA.kuning);
    jangkar.push([SX + 44, y0 + 48, z]);
  }
  const peti = [WARNA.biru, WARNA.hijau, WARNA.ungu, WARNA.kayu, WARNA.putih];
  for (let i = 0; i < 18; i++) {
    const [kol, tum] = [i % 6, Math.floor(i / 6)];
    k(SX + 68 + (kol % 2) * 13, y0 + 2.6 + tum * 5.2, -660 + Math.floor(kol / 2) * 40 + (i % 3) * 6, 12, 5, 5, peti[i % 5]);
  }
  // kapal di sungai: lambung di bawah muka air, anjungan di buritan
  const kapal = [];
  for (const [z, w] of [[-640, WARNA.putih], [-575, WARNA.biru]]) {
    kapal.push([SX - 2, -2.6, z, 14, 5, 42, w]);
    kapal.push([SX - 2, 1.4, z + 12, 10, 5, 9, WARNA.putih]);
  }
  // rumah sakit: gedung putih bersayap, landasan heli lilac di atap
  k(-660, y0 + 13, 222, 70, 26, 34, WARNA.putih);
  k(-622, y0 + 8, 238, 26, 16, 26, WARNA.putih);
  k(-668, y0 + 26.4, 222, 16, 0.8, 16, WARNA.ungu);
  jangkar.push([-660, y0 + 30, 210]);
  // pabrik: aula, atap gergaji (limas berderet), cerobong, gudang muat
  k(525, y0 + 10, -180, 90, 20, 46, WARNA.pasir);
  for (let i = 0; i < 4; i++) atap.push([492 + i * 22, y0 + 24, -180, 20, 8, 48, WARNA.biru]);
  k(578, y0 + 22, -162, 6, 44, 6, WARNA.putih);
  k(470, y0 + 5, -160, 20, 10, 16, WARNA.kayu);
  jangkar.push([525, y0 + 29, -180]);

  const tapak = [
    [TURBIN.x0 - 25, TURBIN.x0 + (TURBIN.jumlah - 1) * TURBIN.jarak + 25, TURBIN.z - 25, TURBIN.z + 25],
    [-835, -640, -160, -50],
    [SX + 30, SX + 95, -695, -525],
    [-705, -600, 195, 260],
    [460, 590, -215, -145],
  ];
  return { kotak, kapal, atap, jangkar, tapak };
}
export const diTapakSektor = (tapak, x, z, sela = 10) => tapak.some(([x0, x1, z0, z1]) => x > x0 - sela && x < x1 + sela && z > z0 - sela && z < z1 + sela);

// ---- Antena dan benang sinyal ------------------------------------------------------------------
// Suar amber di atap gedung klien (kota.js kulitGedung): ujung semua benang antena.
export const SUAR_KLIEN = [14, TINGGI_LANTAI * 2 + 0.6 + 7.8, -1];
export const BENANG = { segmen: 10, tiang: 14, gedungSetiap: 5, gedungMaks: 70, sel: 220 };

/** Antena di atap gedung tertinggi per sel kota (bukan di dekat gedung klien): titik ujung tiang. */
export function susunHub(tata) {
  const terbaik = new Map();
  for (const b of tata.bangunan) {
    const [cx, cz] = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
    const tinggi = b.badan + (b.mahkota || 0);
    if (tinggi < 8 || Math.hypot(cx, cz) < 80) continue;
    const sel = `${Math.floor(cx / BENANG.sel)}|${Math.floor(cz / BENANG.sel)}`;
    if (!terbaik.has(sel) || terbaik.get(sel).tinggi < tinggi) terbaik.set(sel, { cx, cz, tinggi });
  }
  return [...terbaik.values()].map(({ cx, cz, tinggi }) => ({ atap: [cx, TANAH + tinggi, cz], ujung: [cx, TANAH + tinggi + BENANG.tiang, cz] }));
}

/** Pemilik benang yang diam: atap sebagian gedung dan jangkar sektor. */
export function sumberDiam(tata, jangkar) {
  const atap = tata.bangunan
    .filter((_, i) => i % BENANG.gedungSetiap === 0)
    .slice(0, BENANG.gedungMaks)
    .map((b) => [(b.x0 + b.x1) / 2, TANAH + b.badan + (b.mahkota || 0) + 0.5, (b.z0 + b.z1) / 2]);
  return [...atap, ...jangkar];
}

/** Indeks hub terdekat (bidang xz). */
export function hubTerdekat(hub, p) {
  let [terbaik, d0] = [0, Infinity];
  hub.forEach((h, i) => {
    const d = (h.ujung[0] - p[0]) ** 2 + (h.ujung[2] - p[2]) ** 2;
    if (d < d0) [terbaik, d0] = [i, d];
  });
  return terbaik;
}

/** Titik pada benang dari a ke b (lengkung kuadrat yang melendut ke atas), u 0..1. */
export function titikBenang(a, b, u, angkat = 0.25) {
  const d = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const c = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + angkat * d + 6, (a[2] + b[2]) / 2];
  const m = 1 - u;
  return [0, 1, 2].map((i) => m * m * a[i] + 2 * m * u * c[i] + u * u * b[i]);
}

// ---- Jendela per lantai --------------------------------------------------------------------------
// Satu pita jendela setiap dua lantai di keempat sisi gedung setinggi minimal 14 m:
// [x, y, z, lebar, tinggi, sumbu] dengan sumbu "x" (muka menghadap +-z) atau "z" (menghadap +-x)
// dan arah muka (+1 atau -1). Siang biru pucat seperti kaca, senja menyala kuning (kota3d.js).
export function susunJendela(tata) {
  const pita = [];
  for (const b of tata.bangunan) {
    if (b.badan < 14) continue;
    const [cx, cz, sx, sz] = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, b.x1 - b.x0, b.z1 - b.z0];
    for (let y = 4; y + 2 < b.badan; y += TINGGI_LANTAI * 2) {
      const yy = TANAH + y;
      for (const s of [1, -1]) {
        pita.push([cx, yy, cz + s * (sz / 2 + 0.12), sx * 0.8, 1.6, "x", s]);
        pita.push([cx + s * (sx / 2 + 0.12), yy, cz, sz * 0.8, 1.6, "z", s]);
      }
    }
  }
  return pita;
}

// ---- Senja --------------------------------------------------------------------------------------
// Hari bergeser dari siang ke senja selama babak ramai dibaca (geser 0,1 sampai 0,85), lalu tetap
// senja selama serah terima ke peta. Sebelum babak ramai selalu siang.
export const SENJA = {
  // lembut: senja pastel, bukan jingga pekat (potret pertama membuat sawah jadi zaitun)
  langit: 0xf3d9cc,
  hemi: 0xffeadf,
  kunci: 0xffd2b0,
  kunciKuat: 0.85,
  jendelaSiang: 0xc8d6ee,
  jendelaMalam: 0xffc24a,
};
const halus = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Nilai senja 0..1 dari indeks babak relatif ke babak ramai dan geser 0..1 di dalam babak. */
export function nilaiSenja(relatif, geser) {
  if (relatif < 0) return 0;
  if (relatif > 0) return 1;
  return halus(0.1, 0.85, geser);
}
