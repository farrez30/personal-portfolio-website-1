// Awan kumulus di atas kota (ADR 0042) sebagai data tanpa three.js: gugus bola yang membentuk
// kumulus toon, di ketinggian 1 sampai 2 km. Saat serah terima kota ke peta kamera naik miring dari
// arah bidikan kota (POSE_KOTA) ke atas atap klien, jadi lorong sepanjang arah itu dibiarkan kosong:
// kamera naik di celah awan dan awan membingkai kota, lalu tirai awan di layar
// (adegan.js, cabang kabut) menutup sekeliling titik fokus dan membuka lagi di atas peta.
// Tes memastikan kamera serah-peta tidak pernah masuk ke bola awan (tests/stasiun-awan.test.mjs):
// dari dalam bola, garis tinta dan sisi belakangnya tampak sebagai layar gelap (temuan previs).
import { hash } from "./kotaGeo.js";
import { POSE_KOTA } from "./kota.js";

export const AWAN = { gugus: 52, lubang: 380, lorong: 1300, jauh: 2300, alas: 1050, tebal: 650, bolaMin: 3, bolaMaks: 9 };
// Warna bola: puncak krem, perut lilac (dicampur menurut normal di kota3d.js).
export const WARNA_AWAN = { puncak: 0xfffaf0, perut: 0xe2d8f0 };

// Lorong kamera: ruas dari atas atap klien ke arah posisi bidikan kota, sejauh AWAN.lorong (bidang xz).
const ARAH = (() => {
  const [x, , z] = POSE_KOTA.posisi;
  const j = Math.hypot(x, z);
  return [x / j, z / j];
})();
export function jarakLorong(x, z) {
  const u = Math.min(AWAN.lorong, Math.max(0, x * ARAH[0] + z * ARAH[1]));
  return Math.hypot(x - ARAH[0] * u, z - ARAH[1] * u);
}

let cache = null;
/** Bola awan: [x, y, z, jari-jari, pipih] dengan pipih skala y (bola agak gepeng seperti kumulus). */
export function susunAwan() {
  if (cache) return cache;
  const bola = [];
  for (let g = 0; g < AWAN.gugus; g++) {
    const sudut = g * 2.39996 + hash(g, 1) * 0.6;
    const r = 300 + (AWAN.jauh - 300) * Math.sqrt(hash(g, 2));
    const [cx, cz] = [Math.cos(sudut) * r, Math.sin(sudut) * r];
    const cy = AWAN.alas + AWAN.tebal * 0.35 * hash(g, 3);
    const n = AWAN.bolaMin + Math.floor(hash(g, 4) * (AWAN.bolaMaks - AWAN.bolaMin + 1));
    const besar = 90 + 70 * hash(g, 5);
    for (let i = 0; i < n; i++) {
      const a = hash(g * 13 + i, 6) * Math.PI * 2;
      const d = (i === 0 ? 0 : 0.55 + 0.45 * hash(g * 13 + i, 7)) * besar * 1.3;
      const jr = besar * (i === 0 ? 1 : 0.55 + 0.4 * hash(g * 13 + i, 8));
      // bola yang lebih jauh dari pusat gugus sedikit lebih rendah: puncak membulat di tengah
      const y = cy + (i === 0 ? jr * 0.25 : jr * 0.1 - (d / besar) * 25);
      const [x, z] = [cx + Math.cos(a) * d, cz + Math.sin(a) * d];
      if (jarakLorong(x, z) < AWAN.lubang + jr) continue;
      bola.push([x, y, z, jr, 0.78]);
    }
  }
  cache = bola;
  return bola;
}

/** Jarak terdekat titik p ke permukaan awan (negatif berarti di dalam bola). */
export function jarakAwan(p, bola = susunAwan()) {
  let min = Infinity;
  for (const [x, y, z, r, pipih] of bola) {
    // elipsoid: skala y diluruskan dulu, lalu dibandingkan dengan jari-jari (perkiraan konservatif)
    const d = Math.hypot(p[0] - x, (p[1] - y) / pipih, p[2] - z) - r;
    min = Math.min(min, d * pipih);
  }
  return min;
}
