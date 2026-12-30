// Lapisan rasa dunia v5 (ADR 0034): gradient map per adegan, garis tinta yang memudar menurut jarak,
// langit bergradasi, vignette dan butir tipis, bayangan kontak di bawah perabot, glow lampu dan layar,
// sinar jendela dan debu. Semuanya murah dan terukur: tidak ada pass render baru (tinta, langit,
// vignette, dan butir digabung ke shader garis tinta yang sudah ada di adegan.js), bayangan kontak,
// glow, dan sinar tiap satu draw call, dan setiap lapisan mati lewat satu tombol `kualitas`.
// Bagian murni (tanpa DOM, tanpa GPU) dites di Node: tests/dunia-polish.test.mjs.
import * as THREE from "three";
import { batas, terapkan, LANTAI, CELAH_SINAR, gedungBabak, tinggiDi, kerangkaDi, luruskan, luruskanTitik } from "./lantai.js";
import { KOTA_PETA, TITIK_PETA, JARINGAN, keLokal } from "./peta.js";
import { SORE } from "./senja.js";

// ---- Kualitas: satu tombol untuk semua lapisan ------------------------------------------------
// "penuh" desktop dan HP biasa, "hemat" HP kelas bawah (hanya yang tidak menambah draw call,
// ditambah bayangan kontak), "mati" untuk membandingkan dengan dunia sebelum lapisan ini.
export const MATI = Object.freeze({ gradasi: false, tinta: false, langit: false, vignette: false, butir: false, kabut: false, kontak: false, glow: false, sinar: false, debu: 0, nada: false, ao: false, buram: false, bake: false });
export function tentukanKualitas({ hp = false, hpLemah = false, kurangiGerak = false, paksa = null } = {}) {
  const pilih = paksa === "mati" || paksa === "hemat" || paksa === "penuh" ? paksa : hpLemah ? "hemat" : "penuh";
  if (pilih === "mati") return { nama: "mati", ...MATI };
  const hemat = pilih === "hemat";
  return {
    nama: pilih,
    gradasi: true,
    tinta: true,
    langit: true,
    vignette: true,
    butir: !hemat,
    kabut: true,
    kontak: true,
    // ADR 0069: tone mapping ada di shader layar (murah); AO dan buram menambah lintasan, jadi tidak di HP lemah
    nada: true,
    ao: !hemat,
    buram: !hemat,
    // ADR 0070: gedung bake diunduh per gedung (beberapa MB), jadi tidak di HP lemah
    bake: !hemat,
    glow: !hemat,
    sinar: !hemat,
    // gerak dikurangi: debu melayang adalah gerak, jadi tidak ada; sinar dan glow diam tetap tampil
    debu: hemat || kurangiGerak ? 0 : hp ? 120 : 220,
  };
}

// ---- Gradient map toon per adegan --------------------------------------------------------------
// Nilai terang tiap anak tangga (0..255), terang penuh di tangga teratas. Tiga tangga lama
// [150, 212, 255] tetap untuk peta (peta adalah gambar datar, ramp hanya memegang titik kotanya).
export const RAMP_LAMA = [150, 212, 255];
export const RAMP = {
  gedung: [140, 190, 226, 255],
  peta: RAMP_LAMA,
  globe: [70, 130, 205, 255],
  lab: [145, 196, 230, 255],
};
export function buatGradientMap(tingkat) {
  if (tingkat.length < 3 || tingkat.length > 5) throw new Error(`gradient map butuh 3 sampai 5 tangga, bukan ${tingkat.length}`);
  tingkat.forEach((v, i) => {
    if (!(v >= 0 && v <= 255)) throw new Error(`tangga ${i} di luar 0..255`);
    if (i > 0 && v <= tingkat[i - 1]) throw new Error("tangga gradient map harus naik");
  });
  const t = new THREE.DataTexture(new Uint8Array(tingkat), tingkat.length, 1, THREE.RedFormat);
  // tanpa NearestFilter anak tangganya menjadi gradasi halus dan toon hilang
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

// ---- Butiran bahan maket ------------------------------------------------------------------------
// Permukaan yang tidak di-bake (tanah, jalan, pohon, kota) diberi belang halus menurut posisi dunia, supaya tidak
// terbaca sebagai satu warna rata. Satu baca tekstur 64 x 64 per piksel, dua ukuran ditumpuk.
let teksturButir = null;
export function butiran(bahan, { skala = 0.09, kuat = 0.34 } = {}) {
  if (!teksturButir) {
    const N = 64, data = new Uint8Array(N * N);
    let s = 7;
    for (let i = 0; i < data.length; i++) data[i] = (s = (s * 16807) % 2147483647) % 256;
    teksturButir = new THREE.DataTexture(data, N, N, THREE.RedFormat);
    teksturButir.wrapS = teksturButir.wrapT = THREE.RepeatWrapping;
    teksturButir.magFilter = THREE.LinearFilter;
    teksturButir.minFilter = THREE.LinearMipmapLinearFilter;
    teksturButir.generateMipmaps = true;
    teksturButir.needsUpdate = true;
  }
  const lama = bahan.onBeforeCompile.bind(bahan), kunci = bahan.customProgramCacheKey.bind(bahan);
  bahan.onBeforeCompile = (s, r) => {
    lama(s, r);
    s.uniforms.tButir = { value: teksturButir };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vButir;")
      .replace("#include <project_vertex>", `#include <project_vertex>
        { vec4 p = vec4(transformed, 1.);
          #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          #endif
          vButir = (modelMatrix * p).xyz; }`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D tButir;\nvarying vec3 vButir;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        { // bidang proyeksi mengikuti arah muka, supaya butirnya tidak tertarik jadi garis miring di dinding
          vec3 g = abs(cross(dFdx(vButir), dFdy(vButir)));
          vec2 u = g.y >= max(g.x, g.z) ? vButir.xz : g.x >= g.z ? vButir.zy : vButir.xy;
          float n = texture2D(tButir, u * ${skala.toFixed(4)}).r * .65 + texture2D(tButir, u * ${(skala * 4.7).toFixed(4)}).r * .35;
          diffuseColor.rgb *= 1. + (n - .5) * ${kuat.toFixed(3)}; }`);
  };
  bahan.customProgramCacheKey = () => `${kunci()}-butir-${skala}-${kuat}`;
  return bahan;
}

// ---- Parameter layar per adegan (tinta, langit, vignette) -------------------------------------
// luntur: jarak (kali jarak kamera ke sasaran, dengan batas bawah mutlak dalam satuan adegan) tempat
// garis tinta mulai dan selesai memudar, dan kuat tinta terjauh (0..1). langit: warna atas dan
// bawah; selisihnya terhadap latar ditambahkan di piksel tanpa benda, jadi bintang tetap utuh.
export const LAYAR = {
  gedung: { luntur: { kali: [2.2, 7], dasar: [16, 50], min: 0.4 }, vignette: 0.16, langit: SORE.langit, senja: { tinta: 0, ao: 1, buram: 1 } },
  peta: { luntur: { kali: [2, 4.5], dasar: [0, 0], min: 0.45 }, vignette: 0.14, langit: null },
  globe: { luntur: null, vignette: 0.3, langit: { atas: 0x131733, bawah: 0x2d3b69 }, senja: { tinta: 0.6, ao: 0, buram: 0 } },
  lab: { luntur: { kali: [0, 0], dasar: [9, 32], min: 0.4 }, vignette: 0.24, langit: null, senja: { tinta: 0.12, ao: 0.9, buram: 0.45 } },
};
export const BUTIR = 0.03;
// Selisih warna `hex` terhadap latar (linear, boleh negatif). THREE.Color.sub memotong hasil negatif ke
// nol, jadi langit yang lebih gelap dari latar di satu kanal tidak pernah jadi lebih gelap (24 Nov
// 2026: atas [0, 0, 0,11] padahal seharusnya [-0,26, -0,03, 0,11]).
export function selisihLangit(hex, dasar) {
  const a = new THREE.Color(hex).toArray();
  const b = dasar.toArray();
  return a.map((v, i) => v - b[i]);
}
export function rentangLuntur(cfg, jarak) {
  if (!cfg) return [1, 2, 1];
  const mulai = Math.max(cfg.dasar[0], cfg.kali[0] * jarak);
  const akhir = Math.max(cfg.dasar[1], cfg.kali[1] * jarak, mulai + 1);
  return [mulai, akhir, cfg.min];
}

// ---- Bayangan kontak ---------------------------------------------------------------------------
// Peta bayangan lantai dihitung sekali dan lembut; di bawah meja, kursi, orang, tanaman, dan pilar
// tetap kurang "menapak". Satu bidang tipis bergradasi di bawah tiap benda yang berdiri di lantai.
const JENIS_PADAT = new Set(["kotak", "silinder", "bola", "ikosa", "kapsul", "torus"]);
export function jejakKontak(benda) {
  const grup = new Map();
  benda.forEach((o, i) => {
    if (!JENIS_PADAT.has(o.bentuk) || o.bahan === "kaca" || o.bahan === "lampu") return;
    // dinding, fasad, pelat teras, dan penanda tinggi di atap bukan benda yang berdiri di lantai
    if (o.kel?.startsWith("gedung") || o.kel?.startsWith("teras") || o.kel?.startsWith("dinding-kaca") || o.kel?.startsWith("penanda-") || o.kel?.startsWith("air-mancur") || o.kel?.startsWith("bale") || o.kel?.startsWith("sabuk")) return;
    const kunci = o.kel ?? `sendiri#${i}`;
    // diukur di kerangka bangunannya (gedung berputar miring), lalu bidangnya diputar balik (geometriKontak)
    const F = kerangkaDi(o.m[12], o.m[14]);
    const b = batas(luruskan(o, F));
    const g = grup.get(kunci);
    if (!g) grup.set(kunci, { nama: kunci.split("#")[0], F, min: [...b.min], max: [...b.max] });
    else for (let k = 0; k < 3; k++) {
      g.min[k] = Math.min(g.min[k], b.min[k]);
      g.max[k] = Math.max(g.max[k], b.max[k]);
    }
  });
  const jejak = [];
  for (const g of grup.values()) {
    const [w, d] = [g.max[0] - g.min[0], g.max[2] - g.min[2]];
    // berdiri di lantai terasnya (kampus bertingkat: bawahnya dekat tinggi teras), cukup tinggi supaya ada yang
    // membayangi, cukup lebar
    // pusat di kerangka bangunan diputar balik ke dunia (kebalikan luruskanTitik)
    const [lx, , lz] = [(g.min[0] + g.max[0]) / 2, 0, (g.min[2] + g.max[2]) / 2];
    const [cx, , cz] = g.F ? luruskanTitik({ ...g.F, ry: -g.F.ry }, [lx, 0, lz]) : [lx, 0, lz];
    const lantai = tinggiDi(cx, cz);
    if (g.min[1] - lantai > 0.06 || g.max[1] - lantai < 0.12 || w < 0.1 || d < 0.1) continue;
    jejak.push({ nama: g.nama, x: cx, z: cz, w, d, y: lantai, ry: g.F?.ry ?? 0 });
  }
  return jejak;
}
// Tepi bayangan melebar sedikit dari jejak dan makin lebar untuk benda besar.
export const lebarKontak = (j) => ({ w: j.w + 2 * (0.07 + 0.16 * Math.min(j.w, j.d)), d: j.d + 2 * (0.07 + 0.16 * Math.min(j.w, j.d)) });

// Tekstur n x n RGBA: elips super (kotak bundar) bergradasi, warna tinta, alfa puncak `puncak`.
export function pikselKontak(n = 64, puncak = 0.5, warna = [0x2a, 0x28, 0x36]) {
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const [u, v] = [((x + 0.5) / n) * 2 - 1, ((y + 0.5) / n) * 2 - 1];
      const r = Math.pow(Math.pow(Math.abs(u), 4) + Math.pow(Math.abs(v), 4), 0.25);
      const s = Math.min(1, Math.max(0, (r - 0.3) / 0.7));
      const a = puncak * (1 - s * s * (3 - 2 * s));
      data.set([...warna, Math.round(a * 255)], (y * n + x) * 4);
    }
  return data;
}
export function geometriKontak(jejak, y = 0.011) {
  const pos = [];
  const uv = [];
  const idx = [];
  jejak.forEach((j, i) => {
    const { w, d } = lebarKontak(j);
    const [x0, x1, z0, z1] = [j.x - w / 2, j.x + w / 2, j.z - d / 2, j.z + d / 2];
    const yy = y + (j.y ?? 0);
    const [c, s] = [Math.cos(j.ry ?? 0), Math.sin(j.ry ?? 0)];
    for (const [px, pz] of [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]) pos.push(j.x + (px - j.x) * c + (pz - j.z) * s, yy, j.z - (px - j.x) * s + (pz - j.z) * c);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    const o = i * 4;
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// ---- Titik cahaya: glow dan debu dalam satu shader ---------------------------------------------
// THREE.Points dengan ukuran dunia (meter), bukan piksel: satu draw call berapa pun jumlah titiknya.
// Gradien radial dihitung di shader, jadi tanpa tekstur. Bukan bagian pass normal (adegan.js
// menyembunyikannya lewat userData.tanpaTepi), jadi garis tinta tidak menggarisi glow.
const VERTEX_TITIK = `
  uniform float uPx, uT, uGerak; attribute float aUkuran, aFase; attribute vec4 aWarna; varying vec4 vW;
  void main(){
    vec3 p = position + uGerak * vec3(sin(uT * .15 + aFase * 6.283) * .12, sin(uT * .1 + aFase * 3.1) * .16, cos(uT * .12 + aFase * 5.1) * .12);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = min(256., aUkuran * uPx / max(.05, -mv.z));
    vW = vec4(aWarna.rgb, aWarna.a * mix(1., .55 + .45 * sin(uT * .8 + aFase * 40.), uGerak));
  }`;
const FRAGMENT_TITIK = `
  uniform float uTajam; varying vec4 vW;
  void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vW.rgb, vW.a * pow(clamp(1. - d, 0., 1.), uTajam)); }`;
export function buatTitikCahaya(daftar, { tajam = 2, gerak = false, depthTest = true } = {}) {
  const n = daftar.length;
  const pos = new Float32Array(n * 3);
  const ukuran = new Float32Array(n);
  const fase = new Float32Array(n);
  const warna = new Float32Array(n * 4);
  daftar.forEach((t, i) => {
    pos.set(t.posisi, i * 3);
    ukuran[i] = t.ukuran;
    fase[i] = t.fase ?? (i * 0.6180339) % 1;
    const c = new THREE.Color(t.warna);
    warna.set([c.r, c.g, c.b, t.alfa], i * 4);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aUkuran", new THREE.BufferAttribute(ukuran, 1));
  g.setAttribute("aFase", new THREE.BufferAttribute(fase, 1));
  g.setAttribute("aWarna", new THREE.BufferAttribute(warna, 4));
  const m = new THREE.ShaderMaterial({
    uniforms: { uPx: { value: 800 }, uT: { value: 0 }, uGerak: { value: gerak ? 1 : 0 }, uTajam: { value: tajam } },
    vertexShader: VERTEX_TITIK,
    fragmentShader: FRAGMENT_TITIK,
    transparent: true,
    depthWrite: false,
    depthTest,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  return p;
}

// Glow lampu server (amber) dan halo tipis di belakang layar menyala. Hari terang, jadi
// pencampuran biasa dengan warna hangat, bukan aditif: aditif di atas krem hampir tak terlihat.
export function titikGlowGedung(benda) {
  const hasil = [];
  for (const o of benda) {
    if (o.bahan === "lampu") hasil.push({ posisi: o.m.slice(12, 15), ukuran: 0.2, warna: o.warna, alfa: 0.55 });
    // layar menghadap +z lokalnya; halo di belakang bidang supaya tidak menutupi gambarnya
    else if (o.bahan === "layar" && o.bentuk === "bidang") hasil.push({ posisi: terapkan(o.m, [0, 0, -0.03]), ukuran: Math.max(...o.ukuran) * 1.9, warna: 0xbfd9ff, alfa: 0.3 });
  }
  return hasil;
}
export function titikGlowPeta() {
  const [x, y, z] = keLokal(...KOTA_PETA.jakarta, TITIK_PETA.y + 0.4);
  return [{ posisi: [x, y, z], ukuran: 40, warna: JARINGAN.glow, alfa: 0.45 }];
}

// ---- Sinar matahari dan debu (hanya babak kebiasaan, di gedung IoT) ------------------------------
// Sinar jatuh dari tepi atap gedung IoT (CELAH_SINAR, dua titik di tepi atap) ke lantai depannya.
// Arah sinar = arah lampu kunci di adegan.js (dari (-500, 900, 400) ke asal).
const ARAH_SINAR = (() => {
  const a = [500, -900, -400];
  const n = Math.hypot(...a);
  return a.map((v) => v / n);
})();
export function pikselSinar(w = 16, h = 64) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [u, v] = [(x + 0.5) / w, (y + 0.5) / h];
      const lebar = Math.pow(Math.sin(Math.PI * u), 2.2);
      const panjang = Math.min(1, v / 0.22) * (1 - Math.min(1, Math.max(0, (v - 0.4) / 0.6)));
      data.set([255, 229, 160, Math.round(255 * 0.22 * lebar * panjang)], (y * w + x) * 4);
    }
  return data;
}
// Tiap sinar dua bidang bersilangan (seperti rumput billboard) supaya tidak hilang dari samping.
// lantai gedung IoT (teras 5,2 m): sinar jatuh dari tepi atap sampai lantainya
const LANTAI_SINAR = gedungBabak("kebiasaan").h;
export function geometriSinar(jumlah = 5) {
  const [P0, P1] = CELAH_SINAR;
  const tinggiAtas = P0[1] - LANTAI_SINAR;
  const t = tinggiAtas / -ARAH_SINAR[1];
  const turun = ARAH_SINAR.map((v) => v * t);
  // sepanjang tepi atap (u) dan mendatar tegak lurus padanya (n)
  const sepanjangTepi = P1.map((v, k) => v - P0[k]);
  const Lt = Math.hypot(sepanjangTepi[0], sepanjangTepi[2]);
  const u = [sepanjangTepi[0] / Lt, 0, sepanjangTepi[2] / Lt];
  const n = [-u[2], 0, u[0]];
  const pos = [];
  const uv = [];
  const idx = [];
  const tambah = (a, b, c, d) => {
    const o = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  for (let i = 0; i < jumlah; i++) {
    const f = (i + 0.5) / jumlah;
    const pusat = P0.map((v, k) => v + sepanjangTepi[k] * f + u[k] * (i % 2 ? 0.12 : -0.12));
    const w = 0.5 + 0.18 * ((i * 7) % 3);
    const a = pusat.map((v, k) => v - (u[k] * w) / 2);
    const b = pusat.map((v, k) => v + (u[k] * w) / 2);
    tambah(a, b, b.map((v, k) => v + turun[k]), a.map((v, k) => v + turun[k]));
    const c = pusat.map((v, k) => v - (n[k] * w) / 2);
    const d = pusat.map((v, k) => v + (n[k] * w) / 2);
    tambah(c, d, d.map((v, k) => v + turun[k]), c.map((v, k) => v + turun[k]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
// Debu: posisi acak deterministik di bawah tepi atap gedung IoT, ke arah sisi terbukanya.
export function titikDebu(jumlah) {
  const acak = (i, k) => {
    const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const [P0, P1] = CELAH_SINAR;
  const ke = [P1[0] - P0[0], P1[2] - P0[2]];
  const L = Math.hypot(...ke);
  // tegak lurus tepi atap, ke arah luar sisi terbuka (menjauhi dinding belakang); gedung IoT menghadap -z
  const n = [-ke[1] / L, ke[0] / L];
  return Array.from({ length: jumlah }, (_, i) => ({
    posisi: [P0[0] + acak(i, 1) * ke[0] + n[0] * (0.2 + acak(i, 3) * 3.0), LANTAI_SINAR + 0.4 + acak(i, 2) * 2.6, P0[2] + acak(i, 1) * ke[1] + n[1] * (0.2 + acak(i, 3) * 3.0)],
    ukuran: 0.012 + acak(i, 4) * 0.012,
    warna: 0xd9a441,
    alfa: 0.35 + acak(i, 5) * 0.35,
    fase: acak(i, 6),
  }));
}

// ---- Efek gedung: dirangkai satu kali, dipakai adegan.js ---------------------------------------
export function buatEfekGedung({ benda, kualitas }) {
  const semua = [];
  let kontak = null;
  let glow = null;
  let sinar = null;
  let debu = null;
  const jejak = kualitas.kontak ? jejakKontak(benda) : [];
  if (jejak.length) {
    const t = new THREE.DataTexture(pikselKontak(), 64, 64, THREE.RGBAFormat);
    t.colorSpace = THREE.SRGBColorSpace;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    kontak = new THREE.Mesh(geometriKontak(jejak), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    kontak.name = "kontak";
    kontak.renderOrder = 1;
    semua.push(kontak);
  }
  if (kualitas.glow) {
    const titik = titikGlowGedung(benda);
    if (titik.length) {
      glow = buatTitikCahaya(titik, { tajam: 2 });
      glow.name = "glow";
      glow.renderOrder = 3;
      semua.push(glow);
    }
  }
  if (kualitas.sinar) {
    const t = new THREE.DataTexture(pikselSinar(), 16, 64, THREE.RGBAFormat);
    t.colorSpace = THREE.SRGBColorSpace;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    sinar = new THREE.Mesh(geometriSinar(), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    sinar.name = "sinar";
    sinar.renderOrder = 3;
    sinar.visible = false;
    semua.push(sinar);
  }
  if (kualitas.debu > 0) {
    debu = buatTitikCahaya(titikDebu(kualitas.debu), { tajam: 0.7, gerak: true });
    debu.name = "debu";
    debu.renderOrder = 3;
    debu.visible = false;
    semua.push(debu);
  }
  return {
    semua,
    kontak,
    glow,
    sinar,
    debu,
    jejak,
    // Titik cahaya (glow dan debu) butuh skala piksel per satuan; adegan.js mengisinya tiap bingkai
    // lewat userData.titikCahaya.
    titikCahaya: [glow, debu].filter(Boolean),
    // Dipanggil tiap bingkai: sinar dan debu hanya di babak yang menghadap jendela. Mengembalikan
    // true bila debu bergerak (adegan perlu digambar ulang).
    atur({ jam, dekatJendela }) {
      if (sinar) sinar.visible = dekatJendela;
      if (debu) {
        debu.visible = dekatJendela;
        debu.material.uniforms.uT.value = jam;
        return dekatJendela;
      }
      return false;
    },
    dispose() {
      for (const m of semua) {
        m.geometry.dispose();
        m.material.map?.dispose();
        m.material.dispose();
      }
    },
  };
}

// Dihias begitu tahap (peta, globe, lab) selesai dibangun: kabut lab sewarna latarnya, glow Jakarta.
export function hiasiTahap(nama, tahap, kualitas) {
  const sc = tahap.scene;
  const tanpaTepi = (sc.userData.tanpaTepi ??= []);
  const tambah = [];
  if (nama === "lab" && kualitas.kabut && !sc.fog && sc.background?.isColor) sc.fog = new THREE.Fog(sc.background, 12, 36);
  if (nama === "peta" && kualitas.glow) {
    // kamera miring di atas peta datar: titik selalu sebidang layar, jadi bidang peta yang lebih dekat memotong
    // sisi bawah glow bila kedalaman dipakai (garis lurus di bawah Jakarta, 1 Des 2026)
    const g = buatTitikCahaya(titikGlowPeta(), { tajam: 1.6, depthTest: false });
    g.name = "glow-peta";
    g.renderOrder = 3;
    sc.add(g);
    tanpaTepi.push(g);
    (sc.userData.titikCahaya ??= []).push(g);
    tambah.push(g);
  }
  return tambah;
}

// Skala piksel per meter pada jarak 1: tinggi target / (2 tan(fov / 2)).
export const pikselPerSatuan = (tinggiPx, fovDerajat) => tinggiPx / (2 * Math.tan((fovDerajat * Math.PI) / 360));

export { LANTAI };
