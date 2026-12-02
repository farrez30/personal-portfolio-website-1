// Bagian luar stasiun lab di orbit (ADR 0042, gabungan modul ala ISS dan pusat data, tanpa laser ke
// kota) sebagai data tanpa three.js, supaya bisa dites di Node (tests/stasiun-luar.test.mjs).
// Kerangka lokal sama dengan stasiun di peta3d.js sebelum skala SKALA_STASIUN: modul di sumbu x
// (modul lab A berjendela di x -5,2), +z menjauhi bumi (sisi jendela), rangka di z -2,6.
//
// Yang ditambahkan ke stasiun lama: rangka diperpanjang ke dua blok server bersirip radiator dengan
// lampu status, lengan robot di atas modul B yang memegang modul baru setengah jadi (rangka merah),
// astronaut yang melayang di dekat modul baru, dan robot servis yang menyusuri rangka.
// Bentuk: kotak [sx, sy, sz], silinder [r, panjang] dan cincin [r, tebal] sepanjang `sumbu`, bola [r].
export const WARNA_LUAR = { logam: 0x8a8578, putih: 0xeae6dc, radiator: 0xf4f1ea, lampu: 0x8fe39c, merah: 0xe0574b, kuning: 0xf6c76b, kaca: 0x4b4a5c, baju: 0xfffaf0 };
const W = WARNA_LUAR;
const k = (ukuran, pos, warna) => ({ bentuk: "kotak", ukuran, pos, warna });
const s = (ukuran, pos, sumbu, warna) => ({ bentuk: "silinder", ukuran, pos, sumbu, warna });
const c = (ukuran, pos, sumbu, warna) => ({ bentuk: "cincin", ukuran, pos, sumbu, warna });
const b = (r, pos, warna) => ({ bentuk: "bola", ukuran: [r], pos, warna });

export const SERVER = { x: 16.2, z: -2.6 };
export const MODUL_BARU = { pusat: [12.2, 0, 6.1], r: 1.6, panjang: 4 };

export function susunLuar() {
  const bagian = [];
  // rangka diperpanjang dari ujung lama (x 13) ke blok server
  for (const sx of [-1, 1]) bagian.push(s([0.14, 2.4], [sx * 14.2, 0, SERVER.z], "x", W.logam));
  // blok server, sirip radiator di kedua sisi orbit, tiga lampu status di muka yang menjauhi bumi
  for (const sx of [-1, 1]) {
    const x = sx * SERVER.x;
    bagian.push(k([3.2, 2.2, 2.2], [x, 0, SERVER.z], W.putih));
    for (const sy of [-1, 1]) for (const d of [-0.8, 0.8]) bagian.push(k([0.08, 3.4, 2.0], [x + d, sy * 2.9, SERVER.z], W.radiator));
    for (let i = 0; i < 3; i++) bagian.push(k([0.5, 0.16, 0.06], [x - 0.9 + i * 0.9, 0.55, SERVER.z + 1.13], W.lampu));
  }
  // lengan robot dari atas modul B (x 5,2) ke modul baru
  const [mx, , mz] = MODUL_BARU.pusat;
  bagian.push(s([0.38, 0.6], [5.2, 0, 2.45], "z", W.logam));
  bagian.push(k([0.36, 0.36, 3.4], [5.2, 0, 4.4], W.putih));
  bagian.push(b(0.42, [5.2, 0, mz], W.logam));
  bagian.push(k([mx - MODUL_BARU.panjang / 2 - 5.2 - 0.4, 0.36, 0.36], [(5.2 + mx - MODUL_BARU.panjang / 2) / 2, 0, mz], W.putih));
  // modul baru setengah jadi: empat batang memanjang dan tiga cincin, merah
  const { r, panjang } = MODUL_BARU;
  for (const [dy, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) bagian.push(k([panjang, 0.14, 0.14], [mx, dy, mz + dz], W.merah));
  for (const dx of [-panjang / 2, 0, panjang / 2]) bagian.push(c([r, 0.08], [mx + dx, 0, mz], "x", W.merah));
  return bagian;
}

// Benda yang bergerak (peta3d.js memperbaruinya tiap bingkai): astronaut dan robot servis.
export const ASTRONAUT = [k([0.7, 0.62, 1.0], [0, 0, 0], W.baju), b(0.4, [0, 0, 0.78], W.baju), k([0.5, 0.36, 0.42], [0, 0, 0.83], W.kaca), k([0.62, 0.3, 0.8], [0, -0.45, 0.05], W.putih)];
export const ROBOT_SERVIS = [k([0.8, 0.6, 0.6], [0, 0, 0], W.kuning), k([0.2, 0.2, 0.5], [0.25, 0, 0.5], W.logam)];
/** Posisi astronaut (melayang pelan di sisi modul baru) dan robot servis (bolak-balik di rangka) pada t detik. */
export function gerakLuar(t) {
  const [mx, , mz] = MODUL_BARU.pusat;
  const u = (Math.sin(t * 0.25) + 1) / 2;
  return {
    astronaut: { pos: [mx - 0.8 + 0.5 * Math.sin(t * 0.4), MODUL_BARU.r + 1.0 + 0.25 * Math.sin(t * 0.9), mz + 0.8], putar: 0.35 * Math.sin(t * 0.3) },
    robot: { pos: [-15 + 30 * u, 0.55, SERVER.z], putar: 0 },
  };
}

/** Kotak pembatas sejajar sumbu [min, max] satu bagian (cincin dihitung sebagai cakram). */
export function kotakLuar(p) {
  const h = [0, 0, 0];
  const i = { x: 0, y: 1, z: 2 }[p.sumbu];
  if (p.bentuk === "kotak") p.ukuran.forEach((v, n) => (h[n] = v / 2));
  else if (p.bentuk === "bola") h.fill(p.ukuran[0]);
  else {
    h.fill(p.ukuran[0] + (p.bentuk === "cincin" ? p.ukuran[1] : 0));
    h[i] = p.bentuk === "cincin" ? p.ukuran[1] : p.ukuran[1] / 2;
  }
  return { min: p.pos.map((v, n) => v - h[n]), max: p.pos.map((v, n) => v + h[n]) };
}
