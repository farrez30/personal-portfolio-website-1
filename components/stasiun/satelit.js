// Tiga model satelit low-poly untuk globe babak penutup (ADR 0031), sebagai daftar bentuk dasar tanpa three.js
// supaya bentuk, ukuran, dan sambungan bagiannya bisa dites di Node. peta3d.js menggabungkannya jadi satu
// geometri per varian.
//
// Kerangka lokal satelit (peta.js rangkaSatelit): +z menjauhi bumi (piring dan laras sensor menunjuk -z, ke bumi),
// sumbu y searah normal bidang orbit (sayap panel surya terbentang di y, seperti satelit asli yang menjaga panelnya
// tegak lurus bidang orbit), sumbu x searah gerak. Satuan globe: 1 satuan = 63,7 km, jadi satelit ini jauh
// dilebih-lebihkan supaya terbaca (satelit nyata 2 sampai 100 m); lihat ADR 0031.
//
// Bentuk: kotak [sx, sy, sz], silinder [r, tinggi] sepanjang `sumbu`, kerucut [rAtas, rBawah, tinggi] (rAtas di ujung
// sumbu), bola [r]. `marka`: bagian putih yang dikalikan warna kelompok klien, sisanya warna tetap.
export const VARIAN = ["komunikasi", "cuaca", "stasiun"];
// Jari-jari tabrakan: setiap bagian berada dalam bola sebesar ini dari pusat satelit.
export const SATELIT_JARI = 7;

const EMAS = 0xd8a640;
const EMAS_PUCAT = 0xcdb36b;
const PANEL = 0x2f4a9a;
const LOGAM = 0x8a8578;
const GELAP = 0x3a3f52;
const PUTIH = 0xffffff;
const k = (nama, ukuran, pos, warna, ekstra = {}) => ({ nama, bentuk: "kotak", ukuran, pos, warna, ...ekstra });
const s = (nama, ukuran, pos, sumbu, warna, ekstra = {}) => ({ nama, bentuk: "silinder", ukuran, pos, sumbu, warna, ...ekstra });

// Sayap panel surya bersendi di sisi `sisi` (+1 atau -1): lengan, sendi, segmen pertama, sendi lipatan, segmen kedua.
function sayap(sisi, y0, lebar, segmen) {
  const bagian = [];
  let y = y0;
  segmen.forEach((panjang, i) => {
    bagian.push(s(`sendi-${sisi > 0 ? "a" : "b"}${i + 1}`, [i === 0 ? 0.2 : 0.15, i === 0 ? 0.3 : 0.2], [0, sisi * (y + (i === 0 ? 0.15 : 0.1)), 0], "y", LOGAM));
    y += i === 0 ? 0.3 : 0.2;
    bagian.push(k(`panel-${sisi > 0 ? "a" : "b"}${i + 1}`, [lebar, panjang, 0.1], [0, sisi * (y + panjang / 2), 0], PANEL));
    y += panjang;
  });
  return bagian;
}

export const BAGIAN = {
  // Satelit komunikasi: badan berlapis foil emas, dua sayap panel bersendi, piring parabola ke bumi, antena batang.
  komunikasi: [
    k("badan", [2.6, 2.6, 3.2], [0, 0, 0], EMAS),
    k("pita-kelompok", [2.7, 2.7, 0.5], [0, 0, -0.9], PUTIH, { marka: true }),
    s("lengan-a", [0.12, 1.0], [0, 1.8, 0], "y", LOGAM),
    s("lengan-b", [0.12, 1.0], [0, -1.8, 0], "y", LOGAM),
    ...sayap(1, 2.25, 3.0, [2.0, 2.0]),
    ...sayap(-1, 2.25, 3.0, [2.0, 2.0]),
    { nama: "piring", bentuk: "kerucut", ukuran: [1.3, 0.15, 0.7], pos: [0, 0, -1.95], sumbu: "-z", warna: 0xe6e1d6 },
    s("antena-batang", [0.05, 3.4], [0.8, 0.6, 3.3], "z", LOGAM),
  ],
  // Satelit cuaca atau observasi: badan silinder, laras sensor ke bumi, satu sayap panjang, boom instrumen di sisi lain.
  cuaca: [
    s("badan", [1.2, 3.6], [0, 0, 0], "x", EMAS_PUCAT),
    s("laras-sensor", [0.85, 1.9], [0, 0, -2.15], "z", GELAP),
    s("cincin-laras", [0.9, 0.35], [0, 0, -3.0], "z", PUTIH, { marka: true }),
    s("lengan-a", [0.1, 1.2], [0, 1.8, 0], "y", LOGAM),
    s("sendi-a1", [0.18, 0.3], [0, 2.55, 0], "y", LOGAM),
    k("panel-a1", [2.2, 2.6, 0.1], [0, 4.0, 0], PANEL),
    s("sendi-a2", [0.14, 0.2], [0, 5.4, 0], "y", LOGAM),
    k("panel-a2", [2.2, 1.5, 0.1], [0, 6.25, 0], PANEL),
    s("boom-instrumen", [0.08, 1.4], [0, -1.9, 0], "y", LOGAM),
    k("sensor-magnet", [0.6, 0.6, 0.6], [0, -2.9, 0], LOGAM),
    s("antena-batang", [0.05, 2.6], [-1.0, 0, 2.5], "z", LOGAM),
  ],
  // Stasiun kecil: rangka melintang, dua modul bertekanan, simpul bola, empat panel pada dua sendi.
  stasiun: [
    k("rangka", [0.5, 7, 0.5], [0, 0, 0], LOGAM),
    { nama: "simpul", bentuk: "bola", ukuran: [1.1], pos: [0, 0, 0], warna: 0xd9d2c6 },
    s("modul-a", [1.0, 3.4], [0, 0, 0], "x", 0xeae6dc),
    s("modul-b", [0.9, 3.0], [0, 0, 2.5], "z", 0xeae6dc),
    s("pita-modul", [1.05, 0.4], [1.5, 0, 0], "x", PUTIH, { marka: true }),
    s("sendi-kiri", [0.2, 0.4], [0, 3.7, 0], "y", LOGAM),
    s("sendi-kanan", [0.2, 0.4], [0, -3.7, 0], "y", LOGAM),
    ...[1, -1].flatMap((sy) => [1, -1].map((sx) => k(`panel-${sy > 0 ? "a" : "b"}${sx > 0 ? 1 : 2}`, [2.4, 2.4, 0.1], [sx * 1.3, sy * 5.1, 0], PANEL))),
  ],
};

const SUMBU = { x: 0, y: 1, z: 2, "-z": 2 };

/** Kotak pembatas sejajar sumbu [min, max] sebuah bagian di kerangka lokal satelit. */
export function kotakBagian(b) {
  const setengah = [0, 0, 0];
  if (b.bentuk === "kotak") b.ukuran.forEach((v, i) => (setengah[i] = v / 2));
  else if (b.bentuk === "bola") setengah.fill(b.ukuran[0]);
  else {
    const jari = b.bentuk === "kerucut" ? Math.max(b.ukuran[0], b.ukuran[1]) : b.ukuran[0];
    const tinggi = b.ukuran[b.bentuk === "kerucut" ? 2 : 1];
    setengah.fill(jari);
    setengah[SUMBU[b.sumbu]] = tinggi / 2;
  }
  return { min: b.pos.map((p, i) => p - setengah[i]), max: b.pos.map((p, i) => p + setengah[i]) };
}

/** Kotak pembatas seluruh varian. */
export function ukuranVarian(v) {
  const semua = BAGIAN[v].map(kotakBagian);
  return {
    min: [0, 1, 2].map((i) => Math.min(...semua.map((x) => x.min[i]))),
    max: [0, 1, 2].map((i) => Math.max(...semua.map((x) => x.max[i]))),
  };
}

// Tambalan shader: warna kelompok (instanceColor) hanya dikalikan pada bagian bertanda `marka` (atribut aMarka),
// bukan pada seluruh model. onBeforeCompile menerima shader sebelum `#include` diurai, jadi yang diganti adalah teks
// chunk color_vertex bawaan three.js, bukan shadernya. Tes memakai ShaderLib three asli.
export const TAMBALAN_WARNA = ["vColor.rgb *= instanceColor.rgb;", "vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, aMarka);"];
export function tambalVertex(vertexShader, chunkWarna) {
  return vertexShader
    .replace("#include <common>", "#include <common>\nattribute float aMarka;")
    .replace("#include <color_vertex>", chunkWarna.replace(TAMBALAN_WARNA[0], TAMBALAN_WARNA[1]));
}
