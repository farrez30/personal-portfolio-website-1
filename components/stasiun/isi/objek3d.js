// SALINAN dari previs studio-divisi (_referensi/portofolio-arah/studio-divisi/previs/objek3d.js, diubah 2026-12-08_00:47), putaran 16 gaya B.
// Karya sendiri (sesi studio-divisi), dibawa ke situs lewat prosedur ATM: salinan apa adanya dulu, adaptasi di komit berikutnya.
// Objek 3D yang dipakai tokoh 2D saat beraktivitas: meja, kursi, monitor, mesin, rak, troli, forklift, dan lainnya.
// Ukuran mengikuti proporsi tokoh (kepala besar, kaki pendek): dudukan kursi 0,37 m, meja kerja 0,42 m,
// konter dan meja berdiri 0,6 sampai 0,72 m, tangan berdiri sekitar 0,55 sampai 0,7 m.
// Bahan toon dua tingkat seperti ruangan, garis tepi dari OutlineEffect. Layar dan lampu memakai bahan tanpa
// cahaya (terlihat menyala), sebagian disertai PointLight kecil yang menerangi meja di depannya.
//
// Arah: tiap pembuat mengembalikan Group dengan asal di lantai. Sisi pemakai ada di -z (layar, panel, dan muka
// mesin menghadap -z), kecuali kursi: sandaran di -z, dudukan di asal. Katalog menaruh objek dalam bingkai
// tokoh (+z = arah hadap tokoh), jadi tokoh berdiri/duduk di -z objek yang ia pakai.
//
// Animasi: objek boleh punya userData.hidup(waktu, dt, konteks); konteks = { w, o } milik tokoh pemakai.
// perbaruiObjek(akar, waktu, dt) memanggil semuanya sekali per bingkai dan memperbarui isi layar.
import * as THREE from "three";
import { gradien2 } from "./gradien.js";
import { teksturLayar, perbaruiLayar, pantauLayar, ukurPiksel } from "./layar.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buatTokoh2d } from "./tokoh2d.js";

// SITUS: gradient map toon dan lampu titik dipasang situs. Gradient map diganti ramp gedung (adegan.js) sebelum objek
// pertama dibuat; PointLight objek tidak dipasang (tiap lampu titik menambah program shader seluruh dunia dan
// anggaran HP), glow lampu diurus lapisan rasa dunia.js.
let GRADIEN = gradien2, LAMPU_OBJEK = true;
export const aturGradien = (g) => { GRADIEN = g; bahan.clear(); };
export const aturLampuObjek = (nyala) => { LAMPU_OBJEK = nyala; };
const bahan = new Map();
export const B = (warna) => { if (!bahan.has(warna)) bahan.set(warna, new THREE.MeshToonMaterial({ color: warna, gradientMap: GRADIEN })); return bahan.get(warna); };
const nyalaBahan = new Map();
// bahan menyala: tidak terpengaruh cahaya ruangan, tanpa garis tepi
export const N = (warna) => { if (!nyalaBahan.has(warna)) { const m = new THREE.MeshBasicMaterial({ color: warna, toneMapped: false }); m.userData.outlineParameters = { visible: false }; nyalaBahan.set(warna, m); } return nyalaBahan.get(warna); };
const pasang = (g, m, bayang = true) => { m.castShadow = bayang; m.receiveShadow = true; g.add(m); return m; };
// y = alas benda
export const kotak = (g, w, h, d, warna, x, y, z, ry = 0) => { const m = pasang(g, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof warna === "number" ? B(warna) : warna)); m.position.set(x, y + h / 2, z); m.rotation.y = ry; return m; };
export const silinder = (g, r1, r2, h, warna, x, y, z, seg = 16) => { const m = pasang(g, new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), typeof warna === "number" ? B(warna) : warna)); m.position.set(x, y + h / 2, z); return m; };
export const bola = (g, r, warna, x, y, z, seg = 12) => { const m = pasang(g, new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.6)), typeof warna === "number" ? B(warna) : warna)); m.position.set(x, y, z); return m; };
// batang bulat dari titik a ke titik b
const ATAS = new THREE.Vector3(0, 1, 0);
export const pipa = (g, a, b, r, warna, seg = 8) => {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), arah = vb.clone().sub(va), p = arah.length();
  const m = pasang(g, new THREE.Mesh(new THREE.CylinderGeometry(r, r, p, seg), typeof warna === "number" ? B(warna) : warna));
  m.position.copy(va).addScaledVector(arah, 0.5); m.quaternion.setFromUnitVectors(ATAS, arah.normalize()); return m;
};
// layar datar menghadap -z (sisi pemakai); isi bergerak dari layar.js
export const layar = (g, jenis, w, h, x, y, z, varian = 0) => {
  const bhn = new THREE.MeshBasicMaterial({ map: teksturLayar(jenis, varian), toneMapped: false }); bhn.userData.outlineParameters = { visible: false };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bhn); m.position.set(x, y, z); m.rotation.y = Math.PI; pantauLayar(m, h); g.add(m); return m;
};
// cahaya kecil dari layar/lampu ke benda di dekatnya (lantai meja, keyboard). Jarak pendek supaya murah.
export const cahaya = (g, warna, kuat, jarak, x, y, z) => { const l = new THREE.PointLight(warna, kuat, jarak, 2); l.position.set(x, y, z); l.userData.cahayaObjek = true; l.visible = LAMPU_OBJEK; g.add(l); return l; };

// bagian yang bergerak atau hilang-muncul tidak ikut digabung (lihat rapatkan)
const gerak = (...o) => { for (const m of o) if (m) m.userData.gerak = true; return o[0]; };

export const W = { kayu: 0xc9a77e, kayuTua: 0x8a6a4f, putih: 0xf6f3ec, gelap: 0x3a3f55, abu: 0x9aa39a, abuMuda: 0xd9d5cc, krem: 0xefe3cf, merah: 0xc8775a, hijau: 0x8a9a72, biru: 0x3d4f6e, kuning: 0xd6a447, kaca: 0xbfd8ee, hitam: 0x2b2733, logam: 0xb4bcc4, arang: 0x4a4752, oranye: 0xe0893a, karton: 0xc79f6e };

// ---------- komponen ----------
// meja kerja modern: daun meja di atas dua kaki kolom (meja berdiri yang bisa naik-turun), panel kendali menyala
const mejaKolom = (g, w, h, d, daun = W.putih, rangka = W.hitam) => {
  kotak(g, w, 0.035, d, daun, 0, h - 0.035, 0);
  for (const sx of [-1, 1]) {
    kotak(g, 0.07, h - 0.075, 0.05, rangka, sx * (w / 2 - 0.12), 0.035, 0.02); // kolom teleskop
    kotak(g, 0.06, 0.035, d * 0.86, rangka, sx * (w / 2 - 0.12), 0, 0.02); // kaki lantai
    kotak(g, 0.055, 0.03, d * 0.7, rangka, sx * (w / 2 - 0.12), h - 0.07, 0.02); // dudukan daun
  }
  kotak(g, w - 0.3, 0.04, 0.04, rangka, 0, h - 0.11, 0.08); // palang
  kotak(g, 0.09, 0.02, 0.04, W.hitam, w / 2 - 0.2, h - 0.06, -d / 2 + 0.02); // panel naik-turun
  kotak(g, 0.04, 0.012, 0.005, N(0x7dffb2), w / 2 - 0.2, h - 0.056, -d / 2 - 0.0005);
};
const meja4 = (g, w, h, d, warna = W.kayu, kaki = W.hitam) => {
  kotak(g, w, 0.035, d, warna, 0, h - 0.035, 0);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) kotak(g, 0.035, h - 0.035, 0.035, kaki, sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.05));
};
// monitor datar di lengan atau kaki; muka menghadap -z
const monitor = (g, { jenis = "kode", w = 0.5, h = 0.3, x = 0, y = 0.42, z = 0, ry = 0, varian = 0, kaki = true, tinggi = 0.12 } = {}) => {
  const m = new THREE.Group();
  kotak(m, w, h, 0.025, W.hitam, 0, tinggi, 0);
  layar(m, jenis, w - 0.024, h - 0.024, 0, tinggi + h / 2, -0.0135, varian);
  if (kaki) { kotak(m, 0.04, tinggi + h * 0.4, 0.03, W.arang, 0, 0, 0.03); kotak(m, 0.18, 0.012, 0.13, W.arang, 0, 0, 0.01); }
  m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m;
};
// monitor lengkung ultrawide: potongan silinder, sisi dalam menghadap pemakai
const monitorLengkung = (g, { jenis = "split", x = 0, y = 0.42, z = 0, varian = 0, lebar = 0.86, h = 0.3 } = {}) => {
  const m = new THREE.Group(), R = 0.9, sudut = lebar / R;
  const geo = new THREE.CylinderGeometry(R, R, h, 24, 1, true, -sudut / 2, sudut); // busur di +z dari pusat; pusat lengkung di sisi pemakai
  // sisi dalam dilihat dari pusat: balik u supaya tulisan tidak tercermin
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  const bhn = new THREE.MeshBasicMaterial({ map: teksturLayar(jenis, varian), toneMapped: false, side: THREE.BackSide }); bhn.userData.outlineParameters = { visible: false };
  const scr = new THREE.Mesh(geo, bhn); scr.position.set(0, 0.13 + h / 2, -R); pantauLayar(scr, h); m.add(scr);
  const bingkai = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.012, R + 0.012, h + 0.02, 24, 1, true, -sudut / 2 - 0.01, sudut + 0.02), B(W.hitam)); bingkai.position.copy(scr.position); bingkai.material = B(W.hitam); m.add(bingkai);
  kotak(m, 0.05, 0.25, 0.04, W.arang, 0, 0, 0.04); kotak(m, 0.26, 0.012, 0.14, W.arang, 0, 0, 0.02);
  m.position.set(x, y, z); g.add(m); return m;
};
// putar monitor supaya mukanya mengarah ke kepala pemakai: ry dari selisih mendatar, rx sedikit menengadah
const KEPALA_DUDUK = [0, 1.18, -0.55];
const hadapKepala = (m, kepala = KEPALA_DUDUK) => {
  const dx = kepala[0] - m.position.x, dz = kepala[2] - m.position.z, dy = kepala[1] - (m.position.y + 0.25);
  m.rotation.order = "YXZ"; m.rotation.y = Math.atan2(-dx, -dz); m.rotation.x = Math.min(0.3, Math.atan2(dy, Math.hypot(dx, dz)) * 0.5); return m;
};
// kepala tokoh berdiri di depan meja tinggi/mesin (meja di dz 0,5 dari tokoh)
const KEPALA_BERDIRI = [0, 1.42, -0.5];
// putar mendatar saja supaya muka (-z) mengarah ke kepala; dipakai alat yang kemiringannya sudah diatur sendiri.
// Sebelum putaran 15 sudut-sudut ini diketik tangan dan sebagian terbalik tandanya (laptop podcast, osiloskop,
// catu daya, tablet kasir, laptop lab), jadi layar menghadap keluar.
const hadapDatar = (m, kepala = KEPALA_DUDUK) => { m.rotation.y = Math.atan2(-(kepala[0] - m.position.x), -(kepala[2] - m.position.z)); return m; };
const keyboard = (g, x, y, z, w = 0.3, warna = W.abuMuda) => { kotak(g, w, 0.012, 0.1, warna, x, y, z); for (let i = 0; i < 4; i++) kotak(g, w - 0.03, 0.004, 0.012, W.arang, x, y + 0.012, z - 0.03 + i * 0.02); };
const mouse = (g, x, y, z) => { const m = bola(g, 0.024, W.abuMuda, x, y + 0.01, z); m.scale.set(0.9, 0.5, 1.3); kotak(g, 0.12, 0.003, 0.1, W.arang, x, y, z); m.userData.hidup = (t) => { m.position.x = x + Math.sin(t * 0.6 * 1.3) * 0.02; m.position.z = z + Math.sin(t * 0.54 + 1) * 0.012; }; return m; };
// laptop: layar menghadap -z; ke = kepala pemakai (bawaan duduk), laptop diputar mendatar ke sana
const laptop = (g, { x = 0, y = 0.42, z = 0, jenis = "kode", varian = 0, ke = KEPALA_DUDUK, buka = 1.85 } = {}) => {
  const l = new THREE.Group(); kotak(l, 0.32, 0.014, 0.22, W.logam, 0, 0, 0); kotak(l, 0.27, 0.003, 0.1, W.arang, 0, 0.014, -0.02); kotak(l, 0.08, 0.002, 0.05, W.abu, 0, 0.014, -0.08);
  const engsel = new THREE.Group(); engsel.position.set(0, 0.014, 0.11); engsel.rotation.x = buka - Math.PI / 2; l.add(engsel); // buka = sudut layar dari alas, PI/2 = tegak
  kotak(engsel, 0.32, 0.21, 0.01, W.logam, 0, 0, 0); layar(engsel, jenis, 0.29, 0.18, 0, 0.105, -0.006, varian);
  l.position.set(x, y, z); hadapDatar(l, ke); g.add(l); return l;
};
const allInOne = (g, { x = 0, y = 0.42, z = 0, jenis = "sheet", varian = 0 } = {}) => {
  const m = new THREE.Group(); kotak(m, 0.56, 0.36, 0.02, W.logam, 0, 0.14, 0); kotak(m, 0.56, 0.06, 0.021, W.putih, 0, 0.14, 0);
  layar(m, jenis, 0.53, 0.27, 0, 0.14 + 0.06 + 0.15, -0.0115, varian);
  const k = kotak(m, 0.12, 0.2, 0.012, W.logam, 0, 0, 0.06); k.rotation.x = -0.25; kotak(m, 0.16, 0.01, 0.14, W.logam, 0, 0, 0.06);
  m.position.set(x, y, z); g.add(m); return m;
};
const tabletBerdiri = (g, { x = 0, y = 0.42, z = 0, jenis = "kasir", varian = 0, ry = 0, w = 0.24, h = 0.17 } = {}) => {
  const m = new THREE.Group(); const muka = new THREE.Group(); muka.position.set(0, 0.07, 0); muka.rotation.x = 0.35; m.add(muka);
  kotak(muka, w, h, 0.012, W.hitam, 0, 0, 0); layar(muka, jenis, w - 0.02, h - 0.02, 0, h / 2, -0.007, varian);
  pipa(m, [0, 0, 0.03], [0, 0.08, 0.02], 0.012, W.logam); silinder(m, 0.05, 0.05, 0.012, W.logam, 0, 0, 0.03);
  m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m;
};
// CPU tower: panel depan (tombol, kipas RGB) di -z menghadap pengguna dan ruangan, sisi kaca di +x. Ditaruh di lantai
// di kanan pengguna (x negatif meja) tanpa diputar, jadi kaca menghadap pengguna dan port belakang ke dinding.
const pcTower = (g, { x = 0, y = 0, z = 0, ry = 0 } = {}) => {
  const m = new THREE.Group(); kotak(m, 0.18, 0.4, 0.38, W.hitam, 0, 0, 0);
  kotak(m, 0.005, 0.34, 0.32, new THREE.MeshToonMaterial({ color: 0x1b1f2a, gradientMap: GRADIEN }), 0.092, 0.03, 0);
  const kipas = [];
  for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 20), N(0xff4d8d).clone()); c.material.userData.outlineParameters = { visible: false }; c.position.set(0, 0.06 + i * 0.1, -0.192); m.add(c); kipas.push(c); }
  const strip = kotak(m, 0.004, 0.33, 0.01, N(0x7d8bff).clone(), 0.095, 0.035, -0.15); strip.material.userData.outlineParameters = { visible: false };
  kotak(m, 0.03, 0.03, 0.005, N(0xffffff), 0, 0.34, -0.193);
  m.userData.hidup = (t) => { kipas.forEach((c, i) => c.material.color.setHSL((t * 0.12 + i * 0.12) % 1, 0.9, 0.6)); strip.material.color.setHSL((t * 0.12 + 0.4) % 1, 0.9, 0.62); };
  m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m;
};
const lampuMeja = (g, x, y, z, ry = 0) => {
  const m = new THREE.Group(); silinder(m, 0.06, 0.07, 0.015, W.hitam, 0, 0, 0); pipa(m, [0, 0.01, 0], [0, 0.28, 0.06], 0.008, W.hitam); pipa(m, [0, 0.28, 0.06], [0, 0.3, -0.12], 0.008, W.hitam);
  const kap = kotak(m, 0.2, 0.02, 0.05, W.hitam, 0, 0.29, -0.13); kotak(m, 0.18, 0.004, 0.035, N(0xfff3d1), 0, 0.287, -0.13); void kap;
  // kap logam opak: cahaya ke bawah ke meja (dulu PointLight ke segala arah)
  const sorot = new THREE.SpotLight(0xfff0cc, 1.2, 0.9, 0.75, 0.8, 1.5); sorot.visible = LAMPU_OBJEK; sorot.position.set(0, 0.27, -0.13); sorot.target.position.set(0, 0, -0.16); sorot.userData.cahayaObjek = true; m.add(sorot, sorot.target);
  m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m;
};
const tanaman = (g, x, y, z, s = 1, warnaPot = W.putih) => {
  const m = new THREE.Group(); silinder(m, 0.09, 0.07, 0.15, warnaPot, 0, 0, 0);
  for (let i = 0; i < 7; i++) { const d = bola(m, 0.06, i % 2 ? W.hijau : 0x6f8a5c, Math.sin(i * 1.7) * 0.06, 0.2 + (i % 3) * 0.05, Math.cos(i * 1.7) * 0.06, 8); d.scale.set(0.7, 1.5, 0.7); d.rotation.z = Math.sin(i) * 0.5; }
  m.scale.setScalar(s); m.position.set(x, y, z); g.add(m); return m;
};
const cangkir = (g, x, y, z, warna = W.putih) => { silinder(g, 0.03, 0.025, 0.06, warna, x, y, z); const p = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 12), B(warna)); p.position.set(x + 0.032, y + 0.032, z); g.add(p); };

// kursi ergonomis: kaki bintang lima beroda, tabung gas, dudukan, sandaran jaring, sandaran tangan.
// Tanpa sandaran kepala dan sandaran berhenti di 0,84 m: kepala tokoh duduk (bawahnya sekitar 0,85 m) tidak
// terbelah pita hitam saat dilihat dari belakang. Sandaran tangan 0,46 m, di bawah siku yang mengetik.
const kursiErgo = (warnaJaring = 0x4a4f63) => {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3, ux = Math.sin(a) * 0.25, uz = Math.cos(a) * 0.25; pipa(g, [0, 0.07, 0], [ux, 0.04, uz], 0.018, W.hitam); bola(g, 0.025, W.arang, ux, 0.025, uz, 8); }
  silinder(g, 0.025, 0.025, 0.24, W.logam, 0, 0.07, 0); silinder(g, 0.035, 0.035, 0.08, W.hitam, 0, 0.07, 0);
  kotak(g, 0.44, 0.06, 0.42, W.hitam, 0, 0.31, 0); kotak(g, 0.4, 0.015, 0.38, 0x55596b, 0, 0.365, 0);
  // sandaran: rangka dan jaring sedikit miring ke belakang
  const s = new THREE.Group(); s.position.set(0, 0.36, -0.22); s.rotation.x = -0.12; g.add(s);
  kotak(s, 0.42, 0.42, 0.035, W.hitam, 0, 0.06, 0); kotak(s, 0.36, 0.35, 0.01, warnaJaring, 0, 0.095, 0.02);
  pipa(g, [0, 0.33, -0.12], [0, 0.4, -0.22], 0.02, W.hitam);
  for (const sx of [-1, 1]) { pipa(g, [sx * 0.21, 0.33, -0.02], [sx * 0.22, 0.46, -0.02], 0.014, W.hitam); kotak(g, 0.06, 0.025, 0.24, W.arang, sx * 0.22, 0.46, -0.02); }
  g.userData.sandaran = true; return g;
};
// kursi kafe kayu lengkung
const kursiKafe = () => {
  const g = new THREE.Group(); kotak(g, 0.4, 0.04, 0.38, W.kayu, 0, 0.33, 0);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) pipa(g, [sx * 0.15, 0, sz * 0.15], [sx * 0.17, 0.33, sz * 0.15], 0.016, W.kayuTua);
  for (const sx of [-1, 1]) pipa(g, [sx * 0.17, 0.33, -0.17], [sx * 0.18, 0.72, -0.21], 0.016, W.kayuTua);
  kotak(g, 0.4, 0.09, 0.03, W.kayu, 0, 0.6, -0.2); kotak(g, 0.36, 0.03, 0.02, W.kayu, 0, 0.47, -0.19);
  g.userData.sandaran = true; return g;
};

// rak atas meja lab: riser rendah di belakang meja (setinggi dagu tokoh duduk tidak tercapai), berisi kotak
// komponen berwarna. Tanpa papan belakang supaya tokoh tetap terlihat dari depan galeri.
// x0..x1 = rentang riser di sepanjang meja, dipilih supaya tidak menabrak alat di atas meja
const rakAtasLab = (g, x0, x1, hMeja) => {
  const y0 = hMeja + 0.04, w = x1 - x0, cx = (x0 + x1) / 2; // hMeja = tinggi daun meja
  for (const x of [x0 + 0.03, x1 - 0.03]) kotak(g, 0.03, 0.16, 0.18, W.arang, x, hMeja, 0.22);
  kotak(g, w, 0.02, 0.2, 0xd8d2c4, cx, y0 + 0.12, 0.22);
  const warna = [W.merah, W.biru, W.kuning, W.hijau, W.oranye], n = Math.floor((w - 0.04) / 0.15);
  for (let i = 0; i < n; i++) kotak(g, 0.12, 0.07, 0.14, warna[i % 5], cx + (i - (n - 1) / 2) * 0.15, y0 + 0.14, 0.22);
};
// layar HP siaran langsung di ring light: latar studio, kembaran talent yang dicerminkan, lapisan LIVE.
// Kembaran = tokoh kedua dengan watak yang sama, diperbarui dengan kamera palsu di depan talent, jadi HP selalu
// menampilkan wajah (papan talent sendiri menampilkan punggung saat galeri dilihat dari belakang).
const pasangHpSiaran = (g, w, h, pos) => {
  const muka = new THREE.Group(); muka.position.set(...pos); muka.rotation.y = Math.PI; g.add(muka); gerak(muka);
  const latar = new THREE.Mesh(new THREE.PlaneGeometry(w, h), N(0xdccbb2)); muka.add(latar);
  const sosok = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.05, premultipliedAlpha: true, toneMapped: false }));
  sosok.material.userData.outlineParameters = { visible: false }; sosok.position.z = 0.0008; sosok.visible = false; muka.add(sosok);
  const c = document.createElement("canvas"); c.width = 96; c.height = 184; const x = c.getContext("2d", { willReadFrequently: true });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const lapis = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false }));
  lapis.material.userData.outlineParameters = { visible: false }; lapis.position.z = 0.0016; muka.add(lapis);
  const KOMEN = [44, 70, 30, 58, 36, 66, 50, 26];
  const gambarLapis = (t) => {
    x.clearRect(0, 0, 96, 184);
    x.fillStyle = "#ff3355"; x.beginPath(); x.roundRect(5, 6, 30, 13, 3); x.fill(); x.fillStyle = "#fff"; x.font = "bold 9px sans-serif"; x.fillText("LIVE", 9, 16);
    x.fillStyle = "rgba(0,0,0,0.45)"; x.beginPath(); x.roundRect(39, 6, 38, 13, 3); x.fill(); x.fillStyle = "#fff"; x.font = "8px sans-serif"; x.fillText(String(1200 + Math.floor(t * 7.3)), 43, 15.5);
    x.fillStyle = "#fff"; x.font = "8px sans-serif"; x.fillText("♥ " + (3400 + Math.floor(t * 11)), 5, 176); // hitungan suka
    const k = Math.floor(t / 1.1);
    for (let i = 0; i < 3; i++) { const lebar = KOMEN[(k + i) % KOMEN.length], y = 150 - i * 14 - ((t / 1.1) % 1) * 14; x.globalAlpha = i === 2 ? 1 - ((t / 1.1) % 1) : 1; x.fillStyle = "rgba(0,0,0,0.4)"; x.beginPath(); x.roundRect(5, y, lebar, 11, 5); x.fill(); x.fillStyle = ["#ffd75e", "#8ab4f8", "#7dff9b"][(k + i) % 3]; x.beginPath(); x.arc(11, y + 5.5, 3, 0, Math.PI * 2); x.fill(); }
    x.globalAlpha = 1;
    // hati dan stiker melayang digambar efek.js di dunia 3D dari titik "perangkat", bukan di layar ini
    tex.needsUpdate = true;
  };
  let kembar = null, papanK = null, kotakK = null, lalu = -1, kembarLalu = -1;
  // r17 (beban CPU di HP): kembaran adalah tokoh 2D penuh. Dulu diperbarui tiap bingkai walau HP di luar pandangan atau
  // hanya beberapa piksel. Kini hanya saat layar HP ikut dirender bingkai sebelumnya: 15 Hz bila tingginya >= 40 px, 4 Hz
  // bila lebih kecil. Lapisan LIVE tetap 4 Hz, juga hanya saat terlihat.
  const lihat = { tanda: false, px: 0 };
  latar.onBeforeRender = (r, s, kam) => { if (r.getRenderTarget() !== null || !kam.isPerspectiveCamera) return; lihat.tanda = true; lihat.px = ukurPiksel(latar, r, kam, h); };
  const kamPalsu = { position: new THREE.Vector3() }, v = new THREE.Vector3(), uv = sosok.geometry.attributes.uv;
  return (t, dt, ctx) => {
    const tampak = lihat.tanda; lihat.tanda = false;
    if (!tampak && lalu >= 0) return;
    if (t - lalu >= 0.25) { gambarLapis(t); lalu = t; }
    if (!ctx?.w || !ctx.o) return;
    if (kembar && t - kembarLalu < 1 / (lihat.px >= 40 ? 15 : 4)) return;
    const dtK = kembarLalu < 0 ? dt : Math.min(0.1, t - kembarLalu); kembarLalu = t;
    if (!kembar) { kembar = buatTokoh2d(ctx.w.t, 4242); papanK = kembar.g.children.find((m) => m.isMesh && m.material?.map); papanK.geometry.computeBoundingBox(); kotakK = papanK.geometry.boundingBox; sosok.material.map = papanK.material.map; sosok.material.needsUpdate = true; }
    const o = ctx.o, fx = -Math.sin(o.arah ?? Math.PI), fz = -Math.cos(o.arah ?? Math.PI);
    kamPalsu.position.set(o.pos[0] + fx * 2.5, 1.4, o.pos[1] + fz * 2.5);
    if (globalThis.__profilObjek) globalThis.__profilObjek.nKembar = (globalThis.__profilObjek.nKembar ?? 0) + 1; // pembaruan kembaran (alat/ukur-objek.mjs)
    kembar.perbarui(o, t, kamPalsu, dtK); kembar.g.updateMatrixWorld(true);
    const ti = kembar.titik(); if (!ti?.kepala || !ti.atasKepala) return;
    // potong kepala sampai dada, dicerminkan; tekstur tanpa flipY, jadi v = jarak dari tepi atas papan
    const lebarB = kotakK.max.x - kotakK.min.x, tinggiB = kotakK.max.y - kotakK.min.y;
    papanK.worldToLocal(v.copy(ti.atasKepala)); const atas = v.y + 0.05, cx = v.x;
    papanK.worldToLocal(v.copy(ti.kepala)); const bawah = v.y - 0.62, lebar = (atas - bawah) * (w / h);
    const uKi = (cx - lebar / 2 - kotakK.min.x) / lebarB, uKa = (cx + lebar / 2 - kotakK.min.x) / lebarB;
    const vAt = (kotakK.max.y - atas) / tinggiB, vBw = (kotakK.max.y - bawah) / tinggiB;
    uv.setXY(0, uKa, vAt); uv.setXY(1, uKi, vAt); uv.setXY(2, uKa, vBw); uv.setXY(3, uKi, vBw); uv.needsUpdate = true;
    sosok.visible = true;
  };
};
// layar kecil yang menampilkan pandangan kamera: render ke tekstur 128x80, 7 kali per detik. Renderer dan
// adegan diambil dari onBeforeRender layar itu sendiri; layarnya disembunyikan saat merender supaya tidak
// membaca teksturnya sendiri.
const pasangLayarRtt = (g, layarMesh, induk, posLensa, hz = 6) => {
  const rt = new THREE.WebGLRenderTarget(128, 80); rt.texture.colorSpace = THREE.SRGBColorSpace;
  const kam = new THREE.PerspectiveCamera(42, 128 / 80, 0.05, 20); kam.position.set(...posLensa); kam.rotation.y = Math.PI; induk.add(kam);
  const bhn = new THREE.MeshBasicMaterial({ map: rt.texture, toneMapped: false }); bhn.userData.outlineParameters = { visible: false };
  layarMesh.material = bhn; gerak(layarMesh);
  const ref = { r: null, s: null, lalu: -1, ms: [], dekat: false }, vk = new THREE.Vector3(), vl = new THREE.Vector3();
  // layar hanya dirender ulang saat terlihat dan kamera galeri cukup dekat untuk membacanya (< 5 m);
  // satu render ke tekstur memakan sekitar 15 ms CPU, jadi dari jauh layar menahan gambar terakhir
  layarMesh.onBeforeRender = (r, s, kamUtama) => { if (r.getRenderTarget() !== null) return; ref.r = r; ref.s = s; kamUtama.getWorldPosition(vk); layarMesh.getWorldPosition(vl); ref.dekat = vk.distanceTo(vl) < 5; ref.terlihat = true; };
  const hidupLama = g.userData.hidup;
  g.userData.rtt = ref;
  g.userData.hidup = (t, dt, ctx) => {
    hidupLama?.(t, dt, ctx);
    const boleh = ref.terlihat && ref.dekat; ref.terlihat = false;
    if (!ref.r || !boleh || (t - ref.lalu < 1 / hz && ref.lalu >= 0)) return;
    ref.lalu = t; const a = performance.now();
    const asal = ref.r.getRenderTarget(); layarMesh.visible = false;
    ref.r.setRenderTarget(rt); ref.r.render(ref.s, kam); ref.r.setRenderTarget(asal); layarMesh.visible = true;
    ref.ms.push(performance.now() - a); if (ref.ms.length > 60) ref.ms.shift();
  };
};
// blitz: fotografer dengan pose "potret" memotret tiap 1,6 detik, kilat 0,09 detik. Dipakai softbox dan kamera di tangan.
export const blitz = (t, ctx) => ctx?.w?.keadaan().pose === "potret" && t % 1.6 < 0.06; // kilat sungguhan sekitar 1/1000 s; 0,06 s = 3-4 bingkai, cukup terbaca

// rak gudang (pallet racking) dengan slot kotak; userData.slot = posisi lokal tiap slot
const rakGudang = ({ lebar = 1.1, tinggi = 1.55, dalam = 0.42, isi = 0.7, tingkat = 4 } = {}) => {
  const g = new THREE.Group(), jarak = tinggi / tingkat;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kotak(g, 0.04, tinggi, 0.04, W.biru, sx * (lebar / 2 - 0.02), 0, sz * (dalam / 2 - 0.02));
  for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) pipa(g, [sx * (lebar / 2 - 0.02), 0.1 + i * 0.25, -dalam / 2 + 0.02], [sx * (lebar / 2 - 0.02), 0.22 + i * 0.25, dalam / 2 - 0.02], 0.006, W.biru);
  const slot = [];
  for (let i = 0; i < tingkat; i++) {
    const y = 0.06 + i * jarak; kotak(g, lebar, 0.03, 0.05, W.oranye, 0, y, -dalam / 2 + 0.03); kotak(g, lebar, 0.03, 0.05, W.oranye, 0, y, dalam / 2 - 0.03); kotak(g, lebar - 0.06, 0.012, dalam - 0.06, W.abuMuda, 0, y + 0.02, 0);
    for (let j = 0; j < 3; j++) slot.push([-lebar / 3 + j * (lebar / 3), y + 0.032, 0]);
  }
  g.userData.slot = slot;
  const r = mulberry(11), kotakIsi = [];
  slot.forEach((s, k) => { if (r() < isi) kotakIsi.push(kotakKarton(g, s[0], s[1], s[2], 0.26 + r() * 0.05, 0.2 + r() * 0.06, 0.28, r() * 0.2 - 0.1, k)); else kotakIsi.push(null); });
  g.userData.kotak = kotakIsi;
  return g;
};
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// kotak karton dengan lakban dan label; dikembalikan sebagai Group supaya bisa dipindah utuh
export const kotakKarton = (g, x, y, z, w = 0.3, h = 0.22, d = 0.28, ry = 0, benih = 0) => {
  const k = new THREE.Group(); kotak(k, w, h, d, [W.karton, 0xb99a72, 0xd2ad7c][benih % 3], 0, 0, 0); kotak(k, w + 0.002, 0.004, 0.06, 0xe8d8b8, 0, h - 0.002, 0); kotak(k, 0.09, 0.06, 0.002, W.putih, w * 0.2, h * 0.4, -d / 2 - 0.001);
  for (let i = 0; i < 5; i++) kotak(k, 0.006, 0.04, 0.001, W.hitam, w * 0.2 - 0.03 + i * 0.014, h * 0.45, -d / 2 - 0.002);
  rapatkan(k); // delapan mesh kecil jadi empat; kotak tetap satu Group yang bisa dipindah
  k.position.set(x, y, z); k.rotation.y = ry; k.userData.kotak = { w, h, d }; g.add(k); return k;
};
const palet = (g, x, y, z, ry = 0) => { const p = new THREE.Group(); for (let i = 0; i < 3; i++) kotak(p, 0.8, 0.03, 0.08, 0xb48a5a, 0, 0.1, -0.32 + i * 0.32); for (let i = 0; i < 3; i++) kotak(p, 0.08, 0.07, 0.8, 0x9c7449, -0.36 + i * 0.36, 0.03, 0); for (let i = 0; i < 5; i++) kotak(p, 0.8, 0.025, 0.12, 0xc69c6a, 0, 0.13, -0.34 + i * 0.17); kotak(p, 0.8, 0.03, 0.8, 0x9c7449, 0, 0, 0).scale.set(1, 1, 0.15); p.position.set(x, y, z); p.rotation.y = ry; g.add(p); return p; };

// ---------- katalog objek ----------
export const OBJEK = {
  kursi: () => kursiKafe(),
  kursiErgo: () => kursiErgo(),
  kursiErgoTerang: () => kursiErgo(0x8ea7c0),
  bangku: () => { const g = new THREE.Group(); kotak(g, 1.2, 0.05, 0.38, W.kayu, 0, 0.3, 0); for (let i = 0; i < 6; i++) kotak(g, 0.18, 0.012, 0.36, W.kayuTua, -0.5 + i * 0.2, 0.35, 0); for (const sx of [-1, 1]) { pipa(g, [sx * 0.5, 0, -0.15], [sx * 0.5, 0.3, -0.15], 0.02, W.hitam); pipa(g, [sx * 0.5, 0, 0.15], [sx * 0.5, 0.3, 0.15], 0.02, W.hitam); pipa(g, [sx * 0.5, 0.3, -0.17], [sx * 0.5, 0.62, -0.2], 0.02, W.hitam); } kotak(g, 1.2, 0.14, 0.03, W.kayu, 0, 0.48, -0.2); g.userData.sandaran = true; return g; },

  // meja kerja: laptop di dudukan, monitor tambahan, keyboard, mouse, cangkir, tanaman kecil
  mejaKerja: () => { const g = new THREE.Group(); mejaKolom(g, 1.1, 0.42, 0.6, W.putih); const dud = kotak(g, 0.26, 0.05, 0.2, W.logam, -0.28, 0.42, 0.06); const lap = laptop(g, { x: -0.28, y: 0.47, z: 0.05, jenis: "call", varian: 1, buka: 1.95 }); dud.rotation.y = lap.rotation.y; hadapKepala(monitor(g, { jenis: "chart", w: 0.42, h: 0.26, x: 0.2, z: 0.12, varian: 2 })); keyboard(g, 0.18, 0.42, -0.15, 0.28); mouse(g, 0.4, 0.42, -0.14); cangkir(g, -0.45, 0.42, -0.12, W.merah); tanaman(g, 0.46, 0.42, 0.16, 0.6); cahaya(g, 0xbfd8ff, 0.25, 0.8, 0, 0.7, -0.05); return g; },
  // dua monitor di lengan monitor + PC tower di samping meja
  mejaMonitor: () => { const g = new THREE.Group(); mejaKolom(g, 1.3, 0.42, 0.62, W.kayu); silinder(g, 0.02, 0.02, 0.32, W.hitam, 0, 0.42, 0.24); for (const sx of [-1, 1]) { pipa(g, [0, 0.72, 0.24], [sx * 0.26, 0.7, 0.18], 0.012, W.hitam); hadapKepala(monitor(g, { jenis: sx < 0 ? "kode" : "terminal", x: sx * 0.27, y: 0.42, z: 0.15, varian: sx < 0 ? 0 : 1, kaki: false, tinggi: 0.16 })); } keyboard(g, 0, 0.42, -0.16, 0.34, W.arang); mouse(g, 0.27, 0.42, -0.15); cangkir(g, -0.5, 0.42, -0.1); pcTower(g, { x: -0.82, y: 0, z: 0.06 }); cahaya(g, 0xa8c0ff, 0.3, 0.9, 0, 0.66, 0.0); return g; },
  // monitor lengkung ultrawide dengan layar terbagi (kode + pratinjau)
  mejaLengkung: () => { const g = new THREE.Group(); mejaKolom(g, 1.3, 0.42, 0.62, W.putih, W.arang); monitorLengkung(g, { jenis: "split", x: 0, y: 0.42, z: 0.14 }); keyboard(g, -0.04, 0.42, -0.16, 0.34); mouse(g, 0.28, 0.42, -0.15); tanaman(g, -0.52, 0.42, 0.14, 0.7); pcTower(g, { x: -0.82, y: 0, z: 0.06 }); cahaya(g, 0xc8b8ff, 0.3, 0.9, 0, 0.66, 0.0); return g; },
  // tiga monitor untuk penyunting video: linimasa, pratinjau, dan musik
  mejaTiga: () => { const g = new THREE.Group(); mejaKolom(g, 1.5, 0.42, 0.66, W.hitam, W.hitam); const isi = ["kamera", "edit", "musik"]; for (let i = 0; i < 3; i++) hadapKepala(monitor(g, { jenis: isi[i], w: 0.4, h: 0.25, x: (i - 1) * 0.4, z: 0.16 - Math.abs(i - 1) * 0.1, varian: i })); keyboard(g, -0.06, 0.42, -0.18, 0.32, W.arang); kotak(g, 0.16, 0.03, 0.1, W.arang, 0.28, 0.42, -0.18); silinder(g, 0.03, 0.03, 0.012, W.merah, 0.28, 0.45, -0.18); for (const sx of [-1, 1]) { const sp = new THREE.Group(); sp.position.set(sx * 0.68, 0.42, 0.12); hadapDatar(sp); g.add(sp); kotak(sp, 0.1, 0.18, 0.12, W.hitam, 0, 0, 0); silinder(sp, 0.035, 0.035, 0.01, W.arang, 0, 0.08, -0.062).rotation.x = Math.PI / 2; } pcTower(g, { x: -0.98, y: 0, z: 0.08 }); cahaya(g, 0xffd0a8, 0.3, 1.0, 0, 0.7, 0.0); return g; },
  // all-in-one di meja dokumen: spreadsheet, dokumen bertumpuk, stempel, kalkulator
  mejaDokumen: () => { const g = new THREE.Group(); mejaKolom(g, 1.1, 0.42, 0.6, W.kayu); allInOne(g, { x: 0.18, z: 0.12, jenis: "sheet" }); for (let i = 0; i < 4; i++) kotak(g, 0.21, 0.006, 0.29, W.putih, -0.28 + i * 0.006, 0.42 + i * 0.006, -0.06, 0.08 * i); kotak(g, 0.12, 0.02, 0.17, W.gelap, -0.02, 0.42, -0.16); kotak(g, 0.09, 0.015, 0.13, W.arang, 0.34, 0.42, -0.14); kotak(g, 0.06, 0.003, 0.025, N(0xc8f0c8), 0.34, 0.435, -0.18); keyboard(g, 0.14, 0.42, -0.14, 0.26, W.putih); cahaya(g, 0xd8f0ff, 0.25, 0.8, 0.18, 0.66, -0.05); return g; },
  mejaAio: () => { const g = new THREE.Group(); mejaKolom(g, 1.0, 0.42, 0.58, W.putih); allInOne(g, { x: 0, z: 0.1, jenis: "sheet", varian: 1 }); keyboard(g, 0, 0.42, -0.15, 0.3, W.putih); mouse(g, 0.25, 0.42, -0.14); lampuMeja(g, 0.4, 0.42, 0.12, 0.5); tanaman(g, -0.4, 0.42, 0.16, 0.6); cahaya(g, 0xd8f0ff, 0.25, 0.8, 0, 0.66, -0.05); return g; },
  mejaRapat: () => { const g = new THREE.Group(); kotak(g, 1.8, 0.035, 0.8, W.kayu, 0, 0.385, 0); for (const sx of [-1, 1]) { kotak(g, 0.06, 0.385, 0.6, W.hitam, sx * 0.7, 0, 0); } laptop(g, { x: -0.22, y: 0.42, z: -0.12, jenis: "slide", ke: [0, 1.18, -0.64] }); silinder(g, 0.07, 0.08, 0.025, W.hitam, 0.05, 0.42, 0.05); silinder(g, 0.05, 0.05, 0.004, N(0x7dd3ff), 0.05, 0.445, 0.05); for (let i = 0; i < 2; i++) kotak(g, 0.21, 0.006, 0.29, W.putih, 0.1 + i * 0.3, 0.42, -0.18, 0.2); cangkir(g, -0.15, 0.42, -0.2); return g; },
  // layar TV besar di troli (dasbor rapat berdiri, rilis)
  tvDasbor: () => { const g = new THREE.Group(); for (const sx of [-1, 1]) { pipa(g, [sx * 0.25, 0.05, 0.09], [sx * 0.25, 1.25, 0.09], 0.02, W.hitam); kotak(g, 0.06, 0.04, 0.5, W.hitam, sx * 0.25, 0, 0.09); } kotak(g, 0.6, 0.12, 0.05, W.arang, 0, 0.97, 0.055); kotak(g, 1.02, 0.6, 0.04, W.hitam, 0, 0.75, 0.01); layar(g, "chart", 0.98, 0.56, 0, 1.05, -0.012, 3); cahaya(g, 0xcfe0ff, 0.5, 1.4, 0, 1.0, -0.4); return g; },
  tvGame: () => { const g = new THREE.Group(); kotak(g, 1.0, 0.42, 0.36, W.kayu, 0, 0, 0); kotak(g, 0.96, 0.02, 0.32, W.kayuTua, 0, 0.21, 0); kotak(g, 0.94, 0.54, 0.035, W.hitam, 0, 0.5, 0.05); layar(g, "game", 0.9, 0.5, 0, 0.77, 0.03, 1); kotak(g, 0.12, 0.2, 0.2, W.putih, 0.36, 0.42, -0.02); kotak(g, 0.004, 0.14, 0.003, N(0x40a0ff), 0.36, 0.45, -0.122); const st = new THREE.Group(); st.position.set(-0.3, 0.42, -0.06); g.add(st); kotak(st, 0.14, 0.03, 0.08, W.hitam, 0, 0, 0); cahaya(g, 0x80c0ff, 0.45, 1.4, 0, 0.8, -0.35); return g; },
  tvRilis: () => { const g = OBJEK.tvDasbor(); g.traverse((m) => { if (m.material?.map && m.geometry?.type === "PlaneGeometry") m.material = Object.assign(new THREE.MeshBasicMaterial({ map: teksturLayar("rilis", 0), toneMapped: false }), { userData: { outlineParameters: { visible: false } } }); }); return g; },
  // meja berdiri dengan satu monitor yang menampilkan galat
  mejaBerdiri: () => { const g = new THREE.Group(); mejaKolom(g, 1.0, 0.64, 0.56, W.kayu); hadapKepala(monitor(g, { jenis: "galat", w: 0.46, h: 0.28, y: 0.64, z: 0.1, varian: 1 }), KEPALA_BERDIRI); laptop(g, { x: -0.3, y: 0.64, z: -0.04, ke: KEPALA_BERDIRI, jenis: "terminal", varian: 3 }); cangkir(g, 0.36, 0.64, -0.12); cahaya(g, 0xffc0c0, 0.3, 0.8, 0, 0.9, -0.05); return g; },

  // papan tulis kaca beroda dan papan kanban berdiri; tokoh menulis di sisi kanannya
  papanTulis: () => { const g = new THREE.Group(); kotak(g, 1.0, 0.68, 0.02, W.putih, 0, 0.77, 0); kotak(g, 1.04, 0.025, 0.07, W.logam, 0, 0.75, -0.02); for (const sx of [-1, 1]) { kotak(g, 0.035, 1.47, 0.035, W.logam, sx * 0.52, 0.04, 0); kotak(g, 0.05, 0.03, 0.4, W.logam, sx * 0.52, 0.03, 0); bola(g, 0.025, W.hitam, sx * 0.52, 0.025, 0.17, 8); bola(g, 0.025, W.hitam, sx * 0.52, 0.025, -0.17, 8); } const garis = [[-0.28, 1.27, 0.36], [-0.2, 1.18, 0.46], [0.05, 1.05, 0.5]]; for (const [x, y, w] of garis) kotak(g, w, 0.014, 0.003, W.biru, x, y, -0.012); for (let i = 0; i < 4; i++) kotak(g, 0.05, 0.06 + i * 0.05, 0.003, [W.merah, W.hijau, W.kuning, W.biru][i], 0.2 + i * 0.07, 0.83, -0.012); return g; },
  papanKanban: () => { const g = new THREE.Group(); kotak(g, 1.0, 0.72, 0.025, W.krem, 0, 0.75, 0); for (const sx of [-1, 1]) { kotak(g, 0.035, 1.47, 0.035, W.kayuTua, sx * 0.52, 0, 0); kotak(g, 0.05, 0.03, 0.4, W.kayuTua, sx * 0.52, 0, 0); } for (let k = 0; k < 3; k++) { kotak(g, 0.005, 0.66, 0.004, W.abu, -0.17 + k * 0.33, 0.78, -0.014); kotak(g, 0.24, 0.035, 0.004, [W.merah, W.kuning, W.hijau][k], -0.33 + k * 0.33, 1.4, -0.014); } const warna = [W.kuning, 0xe5c7b2, 0xa9b9a2, 0x8ea7c0]; for (let k = 0; k < 3; k++) for (let i = 0; i < 3 - (k === 2 ? 1 : 0); i++) kotak(g, 0.12, 0.1, 0.004, warna[(k + i) % 4], -0.33 + k * 0.33, 1.23 - i * 0.15, -0.016, 0.05 * Math.sin(k + i)); return g; },

  // tripod tiga kaki: kaki melebar ke bawah dari kepala; kamera sinema menghadap +z (lensa menjauhi operator),
  // monitor kecil di atas menghadap operator
  tripod: () => {
    const g = new THREE.Group(), puncak = [0, 1.22, 0]; // r15: kepala kamera setinggi mata operator (dulu 0,86: setinggi dada)
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + Math.PI / 3; const kaki = [Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3]; pipa(g, puncak, kaki, 0.012, W.hitam); pipa(g, [kaki[0] * 0.45, 0.48, kaki[2] * 0.45], [0, 0.42, 0], 0.006, W.arang); bola(g, 0.018, W.hitam, kaki[0], 0.012, kaki[2], 8); }
    silinder(g, 0.012, 0.012, 0.8, W.logam, 0, 0.42, 0); silinder(g, 0.045, 0.05, 0.05, W.hitam, 0, 1.22, 0);
    const k = new THREE.Group(); k.position.set(0, 1.27, 0); g.add(k);
    kotak(k, 0.12, 0.13, 0.22, W.hitam, 0, 0, 0); const lensa = silinder(k, 0.045, 0.05, 0.14, W.arang, 0, 0.065, 0.11); lensa.rotation.x = Math.PI / 2; lensa.position.set(0, 0.065, 0.17);
    silinder(k, 0.05, 0.05, 0.01, N(0x6f8fc0), 0, 0.065, 0.24).rotation.x = Math.PI / 2;
    const rec = gerak(bola(k, 0.014, N(0xff2a20), 0.045, 0.135, 0.06, 8)); // lampu tally REC di atas badan kamera
    pipa(k, [-0.04, 0.02, -0.1], [-0.08, -0.42, -0.34], 0.01, W.hitam); // tangkai pan, miring ke belakang-bawah sampai tangan kanan (MediaCollege)
    const mon = monitor(k, { jenis: "kamera", w: 0.18, h: 0.11, x: 0, y: 0.13, z: -0.05, varian: 0, kaki: false, tinggi: 0.02 });
    const layarMon = mon.children.find((m) => m.material?.map);
    /* lampu tally menyala tetap selama merekam */
    pasangLayarRtt(g, layarMon, k, [0, 0.065, 0.26]);
    return g;
  },
  // ring light: tiga kaki, tiang, cincin menyala dengan HP di tengah; memancarkan cahaya ke arah -z (talent)
  ringLight: () => {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; pipa(g, [0, 0.28, 0], [Math.sin(a) * 0.24, 0, Math.cos(a) * 0.24], 0.01, W.hitam); }
    silinder(g, 0.012, 0.012, 1.05, W.hitam, 0, 0.28, 0);
    // kepala cincin di puncak tiang: cincin, HP, pendar, dan lampu satu grup yang diarahkan ke wajah talent tiap
    // bingkai (muka cincin = -z kepala). Tanpa berkas cahaya di udara: ring light LED terdifusi dan menyebar sekitar
    // 120 derajat (spek ikan Oryon 18", Adorama), dan berkas hanya tampak bila ada asap/debu (efek Tyndall). Yang
    // terlihat: cincin terang, wajah terang rata, kolam cahaya lebar dan lembut di lantai depan talent.
    const kep = gerak(new THREE.Group()); kep.position.set(0, 1.35, 0); g.add(kep);
    const c = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.028, 10, 36), N(0xfffbe8)); kep.add(c);
    const luar = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.034, 6, 36), B(W.hitam)); luar.position.z = 0.012; kep.add(luar);
    // HP di penjepit tengah cincin: latar studio, kembaran talent dicerminkan, lapisan LIVE di atasnya
    kotak(kep, 0.084, 0.156, 0.012, W.hitam, 0, -0.078, -0.01); kotak(kep, 0.02, 0.03, 0.02, W.hitam, 0, -0.1, 0.0);
    const hp = pasangHpSiaran(kep, 0.074, 0.142, [0, 0, -0.0165]);
    const efekHp = { jenis: "perangkat", lokal: [0, 1.35, -0.03], arah: [0, 0, -1] }; g.userData.efek = [efekHp];
    const pendar = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.34, 36), new THREE.MeshBasicMaterial({ map: halo(), color: 0xfff4c8, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })); pendar.material.userData.outlineParameters = { visible: false }; pendar.position.z = -0.02; kep.add(pendar);
    const l = new THREE.SpotLight(0xfff2d6, 6, 3.2, 1.05, 1, 1.4); l.visible = LAMPU_OBJEK; /* sebar 120 derajat, tepi selembut mungkin */ l.position.set(0, 0, -0.05); l.target.position.set(0, 0, -1.1); l.userData.cahayaObjek = true; kep.add(l, l.target);
    // kolam cahaya lebar dan lembut di lantai, dari kaki ring light sampai di bawah talent
    const kolam = new THREE.Mesh(new THREE.CircleGeometry(0.75, 32), new THREE.MeshBasicMaterial({ map: halo(), color: 0xffe9a8, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending })); kolam.material.userData.outlineParameters = { visible: false }; kolam.rotation.x = -Math.PI / 2; kolam.position.set(0, 0.008, -1.0); g.add(gerak(kolam));
    const vk = new THREE.Vector3();
    const bidik = (ctx) => {
      const ti = ctx?.w?.titik(); if (!ti?.kepala) return;
      g.updateWorldMatrix(true, false); g.worldToLocal(vk.copy(ti.kepala));
      const dx = vk.x - kep.position.x, dy = vk.y - kep.position.y, dz = vk.z - kep.position.z, datar = Math.hypot(dx, dz);
      kep.rotation.order = "YXZ"; kep.rotation.y = Math.atan2(-dx, -dz); kep.rotation.x = Math.atan2(dy, datar);
      const jarak = Math.hypot(datar, dy); l.target.position.z = -jarak;
      kolam.position.set(vk.x * 0.6, 0.008, vk.z * 0.6); efekHp.arah = [-dx / jarak, dy / jarak, -dz / jarak];
    };
    g.userData.bidik = bidik;
    g.userData.hidup = (t, dt, ctx) => { pendar.material.opacity = 0.78 + Math.sin(t * 7) * 0.04; bidik(ctx); hp(t, dt, ctx); };
    return g;
  },
  // softbox di stand lampu untuk memotret produk dan pengisi cahaya reflektor
  softbox: () => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; pipa(g, [0, 0.3, 0], [Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25], 0.01, W.hitam); } silinder(g, 0.012, 0.012, 0.95, W.hitam, 0, 0.3, 0); const kep = new THREE.Group(); kep.position.set(0, 1.25, 0); kep.rotation.x = -0.6; /* muka (-z) menunduk ke titik bidik lampu */ g.add(kep); const kot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.07, 0.3, 4, 1, true), B(W.hitam)); kot.material = new THREE.MeshToonMaterial({ color: W.hitam, gradientMap: GRADIEN, side: THREE.DoubleSide }); kot.rotation.x = -Math.PI / 2; kot.rotation.y = Math.PI / 4; kot.position.z = -0.15; kep.add(kot); const muka = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.38), N(0xfffaf0)); muka.position.z = -0.3; muka.rotation.y = Math.PI; kep.add(muka); const l = new THREE.SpotLight(0xfff6e6, 5, 2.8, 0.8, 0.7, 1.4); l.visible = LAMPU_OBJEK; l.position.set(0, 1.25, -0.2); l.target.position.set(0, 0.7, -0.95); l.userData.cahayaObjek = true; g.add(l, l.target);
    const mukaBhn = muka.material = muka.material.clone(); mukaBhn.userData.outlineParameters = { visible: false }; gerak(muka);
    // pemegang reflektor: softbox membidik reflektor di depan dada (kepala - 0,45 m), muka dan lampu searah.
    // Pemotret produk: arah tetap dari katalog (muka ke produk), titik bidik bawaan 0,7 m di depan 0,95 m.
    const vk = new THREE.Vector3(); gerak(kep);
    const bidik = (ctx) => {
      if (ctx?.o?.peran !== "reflektor") return; const ti = ctx.w.titik(); if (!ti?.kepala) return;
      g.updateWorldMatrix(true, false); g.worldToLocal(vk.copy(ti.kepala)); vk.y -= 0.45;
      const dx = vk.x - kep.position.x, dy = vk.y - kep.position.y, dz = vk.z - kep.position.z;
      kep.rotation.order = "YXZ"; kep.rotation.y = Math.atan2(-dx, -dz); kep.rotation.x = Math.atan2(dy, Math.hypot(dx, dz));
      l.target.position.copy(vk);
    };
    g.userData.hidup = (t, dt, ctx) => { bidik(ctx); const kilat = blitz(t, ctx); l.intensity = kilat ? 40 : 5; mukaBhn.color.setHex(kilat ? 0xffffff : 0xf0e8d8); };
    return g; },

  // meja podcast: dua mikrofon dinamis di lengan boom, headphone, mixer dengan meter VU, papan ON AIR menyala
  mejaPodcast: () => {
    const g = new THREE.Group(); mejaKolom(g, 1.1, 0.42, 0.6, W.hitam, W.hitam);
    const lengan = (x, arah) => { silinder(g, 0.02, 0.02, 0.06, W.hitam, x, 0.42, 0.2); pipa(g, [x, 0.48, 0.2], [x + arah * 0.06, 0.95, 0.04], 0.01, W.hitam); pipa(g, [x + arah * 0.06, 0.95, 0.04], [x * 0.3, 1.03, -0.16], 0.01, W.hitam); const mik = silinder(g, 0.034, 0.03, 0.16, W.arang, 0, 0, 0); mik.rotation.x = 0.5; mik.position.set(x * 0.3, 0.98, -0.21); kotak(g, 0.075, 0.03, 0.04, W.hitam, x * 0.3, 1.02, -0.17); };
    lengan(-0.45, 1);
    // mixer di tengah (x -0,11..0,21), laptop di kanan (x >= 0,21), papan ON AIR di belakang mixer
    kotak(g, 0.32, 0.04, 0.18, W.arang, 0.05, 0.42, 0.0); for (let i = 0; i < 6; i++) kotak(g, 0.012, 0.012, 0.06, W.putih, -0.07 + i * 0.045, 0.46, -0.02);
    const vu = []; for (let i = 0; i < 2; i++) { const b = gerak(kotak(g, 0.02, 0.06, 0.004, N(0x3fff8a).clone(), 0.17 + i * 0.03, 0.46, 0.08)); b.material.userData.outlineParameters = { visible: false }; vu.push(b); }
    const hp = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 16, Math.PI), B(W.hitam)); hp.position.set(-0.3, 0.45, -0.12); hp.rotation.x = -Math.PI / 2; g.add(hp);
    laptop(g, { x: 0.4, y: 0.42, z: 0.12, jenis: "musik", varian: 0 });
    const tanda = new THREE.Group(); tanda.position.set(0.0, 0.42, 0.25); g.add(tanda); kotak(tanda, 0.34, 0.12, 0.04, W.hitam, 0, 0.04, 0); const onAir = kotak(tanda, 0.3, 0.09, 0.005, N(0xff4040).clone(), 0, 0.055, -0.022); onAir.material.userData.outlineParameters = { visible: false }; kotak(tanda, 0.03, 0.04, 0.03, W.hitam, 0, 0, 0);
    cahaya(g, 0xff6060, 0.25, 0.7, 0.0, 0.6, 0.15);
    g.userData.hidup = (t) => { vu.forEach((b, i) => { const s = 0.25 + Math.abs(Math.sin(t * (7 + i) + i)) * 0.75; b.scale.y = s; b.position.y = 0.46 + 0.03 * s; b.material.color.setHex(s > 0.85 ? 0xff5050 : 0x3fff8a); }); /* ON AIR menyala tetap selama siaran */ };
    return g;
  },
  // meja foto produk: kertas latar melengkung, produk, lampu kecil
  mejaFoto: () => { const g = new THREE.Group(); mejaKolom(g, 0.9, 0.5, 0.6, W.putih); const lat = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.8, 16, 1, true, 0, Math.PI / 2), new THREE.MeshToonMaterial({ color: 0xf4e3d0, gradientMap: GRADIEN, side: THREE.DoubleSide })); lat.rotation.z = Math.PI / 2; lat.position.set(0, 0.75, 0.05); g.add(lat); kotak(g, 0.8, 0.005, 0.3, 0xf4e3d0, 0, 0.5, -0.1); kotak(g, 0.8, 0.45, 0.005, 0xf4e3d0, 0, 0.75, 0.3); silinder(g, 0.04, 0.045, 0.16, W.merah, -0.06, 0.505, -0.06); silinder(g, 0.016, 0.016, 0.04, W.hitam, -0.06, 0.665, -0.06); kotak(g, 0.1, 0.07, 0.07, W.kuning, 0.12, 0.505, -0.05, 0.4); cangkir(g, 0.06, 0.505, -0.18); return g; },
  // kursi sutradara dan monitor di stand C (video village)
  monitorStand: () => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; pipa(g, [0, 0.25, 0], [Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25], 0.01, W.logam); } silinder(g, 0.012, 0.012, 0.85, W.logam, 0, 0.25, 0); monitor(g, { jenis: "kamera", w: 0.34, h: 0.21, y: 1.0, z: 0, varian: 2, kaki: false, tinggi: 0 }); return g; },

  // ---- kafe ----
  // konter bar: muka bilah kayu, daun putih, mesin espresso, penggiling, stasiun pour-over dengan timbangan menyala, tablet kasir
  konterBar: () => {
    const g = new THREE.Group(); kotak(g, 1.6, 0.6, 0.5, W.kayuTua, 0, 0, 0); for (let i = 0; i < 16; i++) kotak(g, 0.06, 0.56, 0.01, W.kayu, -0.75 + i * 0.1, 0.02, 0.252);
    kotak(g, 1.7, 0.035, 0.58, W.putih, 0, 0.6, 0);
    // mesin espresso
    const e = new THREE.Group(); e.position.set(0.38, 0.635, 0.08); g.add(e);
    kotak(e, 0.46, 0.26, 0.3, W.logam, 0, 0, 0); kotak(e, 0.46, 0.04, 0.3, W.hitam, 0, 0.26, 0); kotak(e, 0.4, 0.015, 0.1, W.arang, 0, 0.02, -0.18);
    for (const sx of [-1, 1]) { silinder(e, 0.035, 0.035, 0.05, W.hitam, sx * 0.1, 0.13, -0.16); pipa(e, [sx * 0.1, 0.12, -0.17], [sx * 0.1, 0.1, -0.3], 0.012, W.hitam); cangkir(e, sx * 0.1, 0.035, -0.18, W.putih); }
    pipa(e, [0.2, 0.2, -0.15], [0.23, 0.05, -0.2], 0.006, W.logam);
    silinder(e, 0.035, 0.035, 0.005, N(0xfff6dc), -0.15, 0.2, -0.151).rotation.x = Math.PI / 2; kotak(e, 0.05, 0.015, 0.005, N(0x7dffb2), 0.0, 0.21, -0.152);
    for (let i = 0; i < 4; i++) cangkir(e, -0.15 + i * 0.1, 0.3, 0.02);
    // penggiling: corong biji
    const p = new THREE.Group(); p.position.set(-0.05, 0.635, 0.12); g.add(p); kotak(p, 0.12, 0.22, 0.16, W.hitam, 0, 0, 0); const corong = silinder(p, 0.07, 0.035, 0.13, new THREE.MeshToonMaterial({ color: 0xa8865a, gradientMap: GRADIEN, transparent: true, opacity: 0.8 }), 0, 0.22, 0); const bij = silinder(p, 0.06, 0.03, 0.07, 0x4a2e1e, 0, 0.23, 0);
    p.userData.hidup = (t, dt, ctx) => { const giling = ctx?.w?.keadaan().pose?.startsWith("giling"); corong.rotation.y = giling ? t * 9 : 0; bij.rotation.y = corong.rotation.y; p.position.x = -0.05 + (giling ? Math.sin(t * 60) * 0.002 : 0); };
    // stasiun pour-over: dudukan, dripper, server kaca, timbangan menyala
    // r15: stasiun di tepi konter sisi barista (dulu di tengah kedalaman konter, 0,48 m dari badan): tangan 2D tidak bisa
    // menjulur ke depan, jadi dari sudut serong ketel di tangan tampak 20 cm di samping dripper
    const s = new THREE.Group(); s.position.set(-0.45, 0.635, -0.15); g.add(s);
    kotak(s, 0.16, 0.02, 0.16, W.hitam, 0, 0, 0); layar(s, "timbang", 0.07, 0.03, 0, 0.012, -0.081, 0);
    silinder(s, 0.05, 0.04, 0.1, new THREE.MeshToonMaterial({ color: 0xcfe3ee, gradientMap: GRADIEN, transparent: true, opacity: 0.7 }), 0, 0.02, 0); silinder(s, 0.03, 0.03, 0.03, 0x5a341f, 0, 0.022, 0);
    pipa(s, [0.06, 0.02, 0.06], [0.06, 0.2, 0.06], 0.008, W.kayuTua); kotak(s, 0.14, 0.012, 0.03, W.kayuTua, 0, 0.18, 0.06); silinder(s, 0.055, 0.025, 0.06, W.putih, 0, 0.14, 0);
    // tablet kasir di dudukan, menghadap barista
    hadapDatar(tabletBerdiri(g, { x: -0.72, y: 0.635, z: 0.02, jenis: "kasir" }), [-0.55, 1.42, -0.5]);
    cahaya(g, 0xfff0d0, 0.25, 0.9, 0, 0.95, -0.2);
    // titik uap untuk efek.js, hanya gelas yang sedang diisi: saat menyeduh pour-over, mulut dripper di atas server
    // kaca (y 0,835); saat menggiling/espresso, mulut cangkir kiri di bawah kepala grup (y 0,73). efek.js memindai
    // ulang titik tiap detik, jadi titik diganti mengikuti pose barista.
    const UAP_SEDUH = [{ jenis: "uap", lokal: [-0.45, 0.835, -0.15] }], UAP_ESPRESSO = [{ jenis: "uap", lokal: [0.28, 0.73, -0.1] }];
    g.userData.efek = UAP_SEDUH;
    const hidupKonter = g.userData.hidup;
    g.userData.hidup = (t, dt, ctx) => { hidupKonter?.(t, dt, ctx); const p = ctx?.w?.keadaan().pose ?? ""; if (p.startsWith("seduh")) g.userData.efek = UAP_SEDUH; else if (p.startsWith("giling")) g.userData.efek = UAP_ESPRESSO; };
    return g;
  },
  // meja ambil pesanan dengan layar nomor antrean
  konterAmbil: () => { const g = new THREE.Group(); kotak(g, 1.0, 0.62, 0.45, W.putih, 0, 0, 0); kotak(g, 1.06, 0.03, 0.5, W.kayu, 0, 0.62, 0); for (let i = 0; i < 3; i++) { silinder(g, 0.04, 0.032, 0.11, W.putih, -0.3 + i * 0.12, 0.65, 0.05); silinder(g, 0.042, 0.042, 0.015, W.kayuTua, -0.3 + i * 0.12, 0.76, 0.05); } const t = new THREE.Group(); t.position.set(0.22, 0.65, 0.1); g.add(t); kotak(t, 0.5, 0.32, 0.03, W.hitam, 0, 0.32, 0); layar(t, "antrean", 0.47, 0.29, 0, 0.48, -0.016, 0); pipa(t, [0, 0, 0.02], [0, 0.33, 0.02], 0.015, W.hitam); cahaya(g, 0xffe6a0, 0.35, 1.0, 0.2, 1.0, 0.4); return g; },
  // konter kasir: tablet kasir menghadap kasir (-z), stand QRIS akrilik menghadap pelanggan (+z), printer struk.
  // userData.qris(status): "siap" (kode QR), "pindai" (garis pindai bergerak), "lunas" (centang hijau) ; userData.struk()
  // mengeluarkan satu struk dari printer.
  konterKasir: () => {
    const g = new THREE.Group(); kotak(g, 1.1, 0.62, 0.45, W.kayuTua, 0, 0, 0); for (let i = 0; i < 11; i++) kotak(g, 0.06, 0.58, 0.01, W.kayu, -0.5 + i * 0.1, 0.02, 0.227);
    kotak(g, 1.16, 0.03, 0.5, W.putih, 0, 0.62, 0);
    hadapDatar(tabletBerdiri(g, { x: -0.18, y: 0.65, z: -0.06, jenis: "kasir" }), [-0.18, 1.42, -0.55]);
    // stand QRIS: papan akrilik di kaki miring, muka ke pelanggan
    const st = new THREE.Group(); st.position.set(0.26, 0.65, 0.12); st.rotation.y = Math.PI; g.add(st);
    kotak(st, 0.14, 0.012, 0.08, W.hitam, 0, 0, 0.01); const papan = new THREE.Group(); papan.position.set(0, 0.012, 0); papan.rotation.x = 0.2; st.add(papan);
    kotak(papan, 0.15, 0.21, 0.008, W.putih, 0, 0, 0);
    const c = document.createElement("canvas"); c.width = 96; c.height = 132; const x = c.getContext("2d");
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const muka = new THREE.Mesh(new THREE.PlaneGeometry(0.135, 0.186), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); muka.material.userData.outlineParameters = { visible: false };
    muka.position.set(0, 0.105, -0.0045); muka.rotation.y = Math.PI; papan.add(gerak(muka));
    const kode = []; { let a = 7; for (let i = 0; i < 21 * 21; i++) { a = (a * 1103515245 + 12345) & 0x7fffffff; kode.push(a % 100 < 46); } }
    const pojok = (px, py) => { x.fillStyle = "#111"; x.fillRect(px, py, 21, 21); x.fillStyle = "#fff"; x.fillRect(px + 3, py + 3, 15, 15); x.fillStyle = "#111"; x.fillRect(px + 6, py + 6, 9, 9); };
    let status = "", t0 = 0;
    const gambar = (st2, t) => {
      x.fillStyle = "#fff"; x.fillRect(0, 0, 96, 132); x.fillStyle = "#d4202a"; x.fillRect(0, 0, 96, 18); x.fillStyle = "#fff"; x.font = "bold 12px sans-serif"; x.fillText("QRIS", 33, 13);
      if (st2 === "lunas") { x.fillStyle = "#2fa45a"; x.beginPath(); x.arc(48, 66, 26, 0, Math.PI * 2); x.fill(); x.strokeStyle = "#fff"; x.lineWidth = 6; x.beginPath(); x.moveTo(35, 66); x.lineTo(45, 76); x.lineTo(62, 56); x.stroke(); x.fillStyle = "#2fa45a"; x.font = "bold 11px sans-serif"; x.fillText("Berhasil", 26, 112); x.fillStyle = "#555"; x.font = "9px sans-serif"; x.fillText("Rp28.000", 28, 124); }
      else { const ox = 6, oy = 26, k = 4; x.fillStyle = "#111"; for (let i = 0; i < 21; i++) for (let j = 0; j < 21; j++) if (kode[i * 21 + j]) x.fillRect(ox + j * k, oy + i * k, k, k); pojok(ox, oy); pojok(ox + 56, oy); pojok(ox, oy + 56);
        x.fillStyle = "#444"; x.font = "9px sans-serif"; x.fillText("Kopi Studio", 22, 124);
        if (st2 === "pindai") { const y = oy + ((t * 1.6) % 1) * 84; x.fillStyle = "rgba(255,40,40,0.8)"; x.fillRect(ox - 2, y, 88, 2); } }
      tex.needsUpdate = true;
    };
    gambar("siap", 0);
    g.userData.qris = (s2, t) => { status = s2; t0 = t ?? 0; gambar(s2, 0); };
    // printer struk kecil di sisi kasir, struk keluar ke arah kasir
    kotak(g, 0.14, 0.09, 0.14, W.arang, 0.42, 0.65, -0.08); kotak(g, 0.1, 0.004, 0.01, W.hitam, 0.42, 0.738, -0.12);
    const struk = gerak(kotak(g, 0.08, 0.004, 0.12, W.putih, 0.42, 0.742, -0.2)); struk.visible = false; let strukT = -9;
    g.userData.struk = (t) => { strukT = t; };
    g.userData.hidup = (t) => {
      if (status === "pindai") gambar("pindai", t);
      const f = (t - strukT) / 0.9; struk.visible = f >= 0 && f < 4; struk.scale.z = Math.min(1, Math.max(0.05, f)); struk.position.z = -0.14 - 0.06 * Math.min(1, f);
    };
    // titik pemindai QRIS di dunia (untuk efek transaksi)
    g.userData.titikQris = [0.26, 0.76, 0.12];
    cahaya(g, 0xfff0d0, 0.2, 0.8, 0, 0.95, -0.2);
    return g;
  },
  // meja saji: konter ambil pesanan tanpa gelas tetap; gelas diletakkan dan diambil oleh skenario
  konterSaji: () => { const g = OBJEK.konterAmbil(); const buang = []; g.traverse((m) => { if (m.isMesh && m.geometry.type === "CylinderGeometry" && m.position.y > 0.64 && m.position.y < 0.78) buang.push(m); }); buang.forEach((m) => m.parent.remove(m)); return g; },
  // gelas kopi bawa pulang (tutup, sabuk kertas), asal di alas gelas
  gelasKopi: () => { const g = new THREE.Group(); silinder(g, 0.04, 0.032, 0.11, W.putih, 0, 0, 0); silinder(g, 0.041, 0.036, 0.04, 0xc8775a, 0, 0.03, 0); silinder(g, 0.043, 0.043, 0.015, W.kayuTua, 0, 0.11, 0); return g; },
  mejaKafe: () => { const g = new THREE.Group(); silinder(g, 0.34, 0.34, 0.035, W.putih, 0, 0.52, 0, 28); silinder(g, 0.025, 0.025, 0.52, W.hitam, 0, 0, 0); silinder(g, 0.2, 0.22, 0.02, W.hitam, 0, 0, 0); cangkir(g, 0.12, 0.555, 0.06); const piring = silinder(g, 0.11, 0.1, 0.012, W.putih, -0.1, 0.555, -0.02); void piring; const kue = silinder(g, 0.05, 0.05, 0.05, 0xd8a86a, -0.1, 0.567, -0.02, 3); kue.rotation.y = 0.4; silinder(g, 0.05, 0.05, 0.012, 0xf4e1d0, -0.1, 0.617, -0.02, 3).rotation.y = 0.4; kotak(g, 0.07, 0.1, 0.005, W.kayuTua, 0.14, 0.555, -0.14, 0.5); g.userData.efek = [{ jenis: "uap", lokal: [0.12, 0.62, 0.06] }]; return g; },

  // ---- kantor ----
  // mesin fotokopi multifungsi: panel sentuh menyala, kertas keluar saat tombol ditekan
  printer: () => {
    const g = new THREE.Group(); kotak(g, 0.62, 0.45, 0.52, W.putih, 0, 0, 0); for (let i = 0; i < 3; i++) kotak(g, 0.56, 0.01, 0.005, W.abu, 0, 0.1 + i * 0.1, -0.262);
    kotak(g, 0.62, 0.12, 0.52, W.abuMuda, 0, 0.45, 0); kotak(g, 0.6, 0.05, 0.5, W.arang, 0, 0.57, 0);
    const panel = new THREE.Group(); panel.position.set(0.18, 0.6, -0.22); panel.rotation.order = "YXZ"; hadapDatar(panel, [-0.1, 1.42, -0.52]); panel.rotation.x = 0.5; g.add(panel); kotak(panel, 0.22, 0.15, 0.02, W.hitam, 0, 0, 0); layar(panel, "hmi", 0.2, 0.13, 0, 0.075, -0.011, 3);
    kotak(g, 0.34, 0.01, 0.24, W.abuMuda, -0.1, 0.45, -0.36);
    const kertas = []; for (let i = 0; i < 4; i++) { const k = gerak(kotak(g, 0.21, 0.004, 0.29, W.putih, -0.1, 0.47 + i * 0.005, -0.36)); k.visible = false; kertas.push(k); }
    const terbang = gerak(kotak(g, 0.21, 0.004, 0.29, W.putih, -0.1, 0.5, -0.2)); terbang.visible = false;
    let n = 0, mulai = -9, lalu = "";
    // tumpukan salinan di nampan keluaran diambil tokoh (skenario kantor): nampan kosong, hitungan mulai lagi
    g.userData.ambilKertas = () => { n = 0; kertas.forEach((k) => (k.visible = false)); };
    g.userData.hidup = (t, dt, ctx) => { const p = ctx?.w?.keadaan().pose; if (p === "tekanPrinter" && lalu !== p) mulai = t; lalu = p; const f = (t - mulai) / 1.4; if (f >= 0 && f < 1) { terbang.visible = true; terbang.position.z = -0.2 - f * 0.16; terbang.position.y = 0.5 - f * 0.02; } else if (terbang.visible) { terbang.visible = false; n = (n + 1) % 5; kertas.forEach((k, i) => (k.visible = i < n)); } };
    cahaya(g, 0xcfe7ff, 0.2, 0.6, 0.18, 0.7, -0.35);
    return g;
  },
  // lemari arsip terbuka dengan ordner berwarna; slot paling atas di sisi tokoh
  rak: () => { const g = new THREE.Group(); for (const sx of [-1, 1]) kotak(g, 0.025, 1.6, 0.36, W.putih, sx * 0.31, 0, 0); kotak(g, 0.64, 1.6, 0.02, W.putih, 0, 0, 0.17); for (let i = 0; i < 5; i++) kotak(g, 0.6, 0.02, 0.34, W.putih, 0, 0.02 + i * 0.39, 0); const warna = [W.biru, W.merah, W.hijau, W.kuning, 0x7b6a8f]; for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) if ((i * 7 + j) % 5 !== 3) { const o = kotak(g, 0.06, 0.3, 0.26, warna[(i + j) % 5], -0.24 + j * 0.08, 0.04 + i * 0.39, 0.0); o.rotation.z = j === 6 ? 0.15 : 0; kotak(g, 0.04, 0.07, 0.002, W.putih, -0.24 + j * 0.08, 0.2 + i * 0.39, -0.131); } return g; },

  // ---- gudang ----
  rakGudang: () => rakGudang(),
  tumpukanKotak: () => { const g = new THREE.Group(); palet(g, 0, 0, 0); const k = []; k.push(kotakKarton(g, -0.18, 0.155, -0.15, 0.34, 0.26, 0.3, 0.05, 0)); k.push(kotakKarton(g, 0.18, 0.155, -0.15, 0.32, 0.26, 0.3, -0.06, 1)); k.push(kotakKarton(g, 0.0, 0.155, 0.2, 0.36, 0.24, 0.3, 0.02, 2)); k.push(kotakKarton(g, -0.12, 0.415, -0.14, 0.3, 0.22, 0.28, 0.12, 1)); g.userData.kotak = k; return g; },
  // kotak di lantai untuk diangkat sambil jongkok; kotak teratas hilang saat sedang dibawa tokoh
  tumpukanAmbil: () => { const g = new THREE.Group(); kotakKarton(g, -0.2, 0, 0.08, 0.32, 0.24, 0.28, 0.25, 0); kotakKarton(g, 0.3, 0, 0.12, 0.3, 0.22, 0.26, -0.2, 2); const atas = gerak(kotakKarton(g, 0.02, 0, -0.04, 0.32, 0.24, 0.28, 0.04, 1));
    g.userData.hidup = (t, dt, ctx) => { const p = ctx?.w?.keadaan().pose; atas.visible = !["bawaKotak", "taruhRak"].includes(p); }; return g; },
  // rak yang diisi bertahap: setiap kali tokoh selesai menaruh kotak, satu slot yang terjangkau terisi
  rakTata: () => { const g = rakGudang({ isi: 0.35 }); const sasaran = g.userData.slot.map((s, i) => [s, i]).filter(([s]) => s[1] > 0.3 && s[1] < 1.2).map(([, i]) => i);
    const ditaruh = []; for (const i of sasaran) { if (!g.userData.kotak[i]) g.userData.kotak[i] = kotakKarton(g, ...g.userData.slot[i], 0.28, 0.22, 0.28, 0, i); g.userData.kotak[i].visible = false; ditaruh.push(gerak(g.userData.kotak[i])); }
    g.userData.ditaruh = ditaruh; // skenario menaruh kotak sendiri (ctx null), slot yang sama
    let lalu = "", n = 0; g.userData.hidup = (t, dt, ctx) => { const p = ctx?.w?.keadaan().pose ?? ""; if (lalu === "taruhRak" && p !== "taruhRak") { if (n >= ditaruh.length) { ditaruh.forEach((k) => (k.visible = false)); n = 0; } ditaruh[n++].visible = true; } lalu = p; }; return g; },
  // troli dorong (platform truck): pegangan di -z setinggi tangan 0,64 m, roda berputar sesuai jarak tempuh
  troli: () => {
    const g = new THREE.Group(); kotak(g, 0.46, 0.035, 0.72, W.biru, 0, 0.1, 0.04); kotak(g, 0.44, 0.006, 0.7, W.arang, 0, 0.135, 0.04);
    const roda = []; for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const r = silinder(g, 0.05, 0.05, 0.03, W.hitam, sx * 0.19, 0.0, 0.04 + sz * 0.28); r.rotation.z = Math.PI / 2; r.position.y = 0.05; kotak(g, 0.04, 0.05, 0.04, W.logam, sx * 0.19, 0.06, 0.04 + sz * 0.28); roda.push(gerak(r)); }
    for (const sx of [-1, 1]) pipa(g, [sx * 0.2, 0.13, -0.31], [sx * 0.2, 0.64, -0.36], 0.014, W.logam); pipa(g, [-0.21, 0.64, -0.36], [0.21, 0.64, -0.36], 0.016, W.hitam);
    pipa(g, [-0.2, 0.4, -0.335], [0.2, 0.4, -0.335], 0.01, W.logam);
    kotakKarton(g, -0.02, 0.138, 0.0, 0.34, 0.26, 0.3, 0.03, 0); kotakKarton(g, 0.0, 0.138, 0.32, 0.3, 0.22, 0.26, -0.05, 1); kotakKarton(g, 0.0, 0.398, 0.02, 0.28, 0.2, 0.26, 0.1, 2);
    g.userData.roda = roda; return g;
  },
  // forklift: kabin dengan atap pelindung, setir, kursi pengemudi, tiang angkat dan garpu yang naik-turun membawa palet
  forklift: () => {
    const g = new THREE.Group();
    kotak(g, 0.62, 0.2, 0.95, W.kuning, 0, 0.1, -0.05); kotak(g, 0.62, 0.22, 0.22, W.kuning, 0, 0.3, 0.3); kotak(g, 0.64, 0.32, 0.22, W.arang, 0, 0.2, -0.43); // badan, dasbor depan, pemberat
    for (const [sx, sz, r] of [[-1, 0.3, 0.13], [1, 0.3, 0.13], [-1, -0.38, 0.11], [1, -0.38, 0.11]]) { const w = silinder(g, r, r, 0.12, W.hitam, sx * 0.33, 0, sz); w.rotation.z = Math.PI / 2; w.position.y = r; silinder(g, r * 0.5, r * 0.5, 0.125, W.logam, sx * 0.33, 0, sz).rotation.z = Math.PI / 2; g.children[g.children.length - 1].position.y = r; }
    // atap pelindung pengemudi
    for (const [sx, sz] of [[-1, 0.22], [1, 0.22], [-1, -0.32], [1, -0.32]]) pipa(g, [sx * 0.28, 0.4, sz], [sx * 0.28, 1.6, sz + (sz > 0 ? -0.04 : 0)], 0.02, W.hitam);
    kotak(g, 0.62, 0.035, 0.6, W.hitam, 0, 1.6, -0.06); for (let i = 0; i < 4; i++) kotak(g, 0.02, 0.02, 0.56, W.arang, -0.2 + i * 0.13, 1.585, -0.06);
    // kursi pengemudi (dudukan 0,37 m dari lantai mengikuti proporsi tokoh) dan setir di depan dada
    kotak(g, 0.36, 0.07, 0.32, W.hitam, 0, 0.3, -0.12); kotak(g, 0.36, 0.36, 0.06, W.hitam, 0, 0.37, -0.29);
    pipa(g, [0, 0.4, 0.2], [0, 0.66, 0.12], 0.02, W.hitam); const setir = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.015, 6, 20), B(W.hitam)); setir.position.set(0, 0.68, 0.11); setir.rotation.x = -1.0; g.add(setir);
    silinder(g, 0.025, 0.025, 0.01, N(0xffa040), 0.26, 1.55, 0.2).rotation.x = Math.PI / 2; // lampu peringatan
    // tiang dan garpu
    for (const sx of [-1, 1]) kotak(g, 0.05, 1.5, 0.06, W.arang, sx * 0.24, 0.05, 0.46);
    const angkat = gerak(new THREE.Group()); angkat.position.set(0, 0.05, 0.5); g.add(angkat);
    kotak(angkat, 0.56, 0.32, 0.03, W.arang, 0, 0, 0); for (const sx of [-1, 1]) kotak(angkat, 0.08, 0.03, 0.62, W.logam, sx * 0.16, 0, 0.32);
    const pal = palet(angkat, 0, 0.03, 0.36); pal.scale.set(0.7, 1, 0.7); kotakKarton(angkat, -0.12, 0.13, 0.36, 0.26, 0.24, 0.26, 0, 0); kotakKarton(angkat, 0.13, 0.13, 0.36, 0.26, 0.24, 0.26, 0, 2); kotakKarton(angkat, 0.0, 0.37, 0.36, 0.28, 0.2, 0.26, 0.1, 1);
    const lampu = gerak(g.children.find((m) => m.material === N(0xffa040)));
    g.userData.angkat = angkat; g.userData.hidup = (t) => { if (lampu) lampu.visible = Math.floor(t * 2.5) % 2 === 0; };
    return g;
  },
  // panel kendali HMI layar sentuh + ban berjalan dengan kotak yang lewat
  panel: () => {
    const g = new THREE.Group(); kotak(g, 0.5, 0.78, 0.3, W.abuMuda, 0, 0, 0); const muka = new THREE.Group(); muka.position.set(0, 0.62, -0.13); muka.rotation.x = 0.45; g.add(muka); kotak(muka, 0.44, 0.3, 0.03, W.gelap, 0, 0, 0); layar(muka, "hmi", 0.4, 0.26, 0, 0.15, -0.016, 0);
    for (let i = 0; i < 3; i++) { const b = silinder(g, 0.025, 0.025, 0.02, N([0x40ff70, 0xffc040, 0xff4040][i]), -0.14 + i * 0.14, 0.4, -0.152); b.rotation.x = Math.PI / 2; }
    pipa(g, [0.2, 0.78, 0.0], [0.2, 1.0, 0.0], 0.012, W.arang); const menara = []; for (let i = 0; i < 3; i++) { const m = silinder(g, 0.03, 0.03, 0.05, N([0xff4040, 0xffc040, 0x40ff70][i]).clone(), 0.2, 1.0 + i * 0.05, 0); m.material.userData.outlineParameters = { visible: false }; menara.push(gerak(m)); }
    // ban berjalan di sebelah kanan tokoh
    const ban = new THREE.Group(); ban.position.set(0.95, 0, 0.1); g.add(ban); kotak(ban, 0.5, 0.06, 1.6, W.arang, 0, 0.46, 0); for (const sx of [-1, 1]) for (const sz of [-0.7, 0, 0.7]) kotak(ban, 0.04, 0.46, 0.04, W.abu, sx * 0.22, 0, sz); for (const sx of [-1, 1]) kotak(ban, 0.03, 0.06, 1.6, W.kuning, sx * 0.26, 0.5, 0);
    const brg = []; for (let i = 0; i < 4; i++) brg.push(gerak(kotakKarton(ban, 0, 0.52, 0, 0.26, 0.2, 0.24, 0, i)));
    cahaya(g, 0xa0ffc0, 0.2, 0.6, 0, 0.8, -0.35);
    g.userData.hidup = (t) => { brg.forEach((k, i) => { k.position.z = (((t * 0.25 + i * 0.4) % 1.6) + 1.6) % 1.6 - 0.8; k.visible = Math.abs(k.position.z) < 0.78; }); menara.forEach((m, i) => (m.visible = i === 2 ? Math.floor(t) % 4 !== 0 : i === 1 ? Math.floor(t) % 4 === 0 : false)); };
    return g;
  },

  // ---- lab IoT ----
  // meja lab panjang: rak atas berisi kotak komponen dan papan peg, stasiun solder, osiloskop, kaca pembesar menyala
  mejaLab: () => { const g = new THREE.Group(); mejaKolom(g, 1.6, 0.42, 0.66, 0xe8e6df, W.arang); rakAtasLab(g, -0.1, 0.55, 0.42);
    kotak(g, 0.42, 0.01, 0.3, 0x2f6e4a, 0, 0.42, -0.08); for (let i = 0; i < 7; i++) kotak(g, 0.045, 0.018, 0.03, W.hitam, -0.15 + i * 0.05, 0.43, -0.1); kotak(g, 0.09, 0.03, 0.07, W.hitam, 0.1, 0.43, -0.02); kotak(g, 0.06, 0.03, 0.06, W.biru, -0.12, 0.43, 0.0);
    // stasiun solder dengan layar suhu dan dudukan solder
    const sol = new THREE.Group(); sol.position.set(0.5, 0.42, -0.04); hadapDatar(sol); g.add(sol); kotak(sol, 0.2, 0.12, 0.17, W.biru, 0, 0, 0); layar(sol, "timbang", 0.12, 0.06, 0, 0.07, -0.086, 1); pipa(g, [0.62, 0.42, -0.1], [0.66, 0.56, -0.02], 0.012, W.logam);
    const os = new THREE.Group(); os.position.set(-0.42, 0.42, 0.14); hadapDatar(os); g.add(os); kotak(os, 0.46, 0.28, 0.24, W.abuMuda, 0, 0, 0); layar(os, "osilo", 0.28, 0.2, -0.07, 0.14, -0.121, 0); for (let i = 0; i < 4; i++) silinder(os, 0.016, 0.016, 0.012, W.hitam, 0.15, 0.07 + i * 0.05, -0.12).rotation.x = Math.PI / 2;
    pipa(g, [0.7, 0.42, 0.24], [0.6, 0.8, 0.06], 0.012, W.putih); pipa(g, [0.6, 0.8, 0.06], [0.3, 0.74, -0.1], 0.012, W.putih); const kac = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 22), B(W.putih)); kac.position.set(0.3, 0.73, -0.1); kac.rotation.x = Math.PI / 2 - 0.4; g.add(kac); const lin = new THREE.Mesh(new THREE.CircleGeometry(0.085, 22), N(0xfffbe0)); lin.position.copy(kac.position); lin.rotation.x = -Math.PI / 2 + 0.4; lin.position.y -= 0.005; g.add(lin);
    cahaya(g, 0xfff4d8, 0.4, 0.8, 0.3, 0.66, -0.1); return g; },
  // meja uji: papan sirkuit dijepit catok, catu daya dengan angka menyala, kabel ke papan; rak atas
  mejaUji: () => { const g = new THREE.Group(); mejaKolom(g, 1.4, 0.42, 0.64, 0xdcd8cf, W.arang); rakAtasLab(g, -0.25, 0.2, 0.42);
    kotak(g, 0.16, 0.06, 0.12, W.arang, -0.02, 0.42, -0.04); kotak(g, 0.04, 0.12, 0.1, W.arang, -0.09, 0.48, -0.04); kotak(g, 0.04, 0.12, 0.1, W.arang, 0.05, 0.48, -0.04); kotak(g, 0.18, 0.12, 0.012, 0x2f6e4a, -0.02, 0.52, -0.04); for (let i = 0; i < 5; i++) kotak(g, 0.025, 0.02, 0.008, W.hitam, -0.08 + i * 0.03, 0.56, -0.05);
    const cd = new THREE.Group(); cd.position.set(0.42, 0.42, 0.08); hadapDatar(cd); g.add(cd); kotak(cd, 0.3, 0.16, 0.24, W.abuMuda, 0, 0, 0); layar(cd, "timbang", 0.18, 0.07, -0.04, 0.11, -0.121, 2); for (const [x, c] of [[0.09, 0xd04040], [0.12, W.hitam]]) silinder(cd, 0.014, 0.014, 0.012, c, x, 0.04, -0.12).rotation.x = Math.PI / 2;
    pipa(g, [0.3, 0.46, -0.02], [0.05, 0.56, -0.05], 0.005, 0xd04040); pipa(g, [0.32, 0.46, -0.03], [-0.05, 0.56, -0.05], 0.005, W.hitam);
    laptop(g, { x: -0.45, y: 0.42, z: 0.06, jenis: "terminal", varian: 1 }); cahaya(g, 0xd0ffd8, 0.3, 0.8, 0, 0.7, -0.08); return g; },
  // meja kerja tinggi untuk berdiri (0,64 m): papan uji, multimeter meja, kotak komponen
  mejaTinggi: () => { const g = new THREE.Group(); mejaKolom(g, 1.2, 0.64, 0.6, 0xe8e6df, W.arang); rakAtasLab(g, -0.55, 0.15, 0.64);
    kotak(g, 0.3, 0.012, 0.22, 0x2f6e4a, -0.1, 0.64, -0.06); const mm = new THREE.Group(); mm.position.set(0.32, 0.64, 0.04); hadapDatar(mm, KEPALA_BERDIRI); g.add(mm); kotak(mm, 0.22, 0.12, 0.18, W.kuning, 0, 0, 0); layar(mm, "osilo", 0.14, 0.07, 0, 0.08, -0.091, 1); cahaya(g, 0xfff4d8, 0.3, 0.8, 0, 0.9, -0.05); return g; },
  // lengan robot di meja: sendi bahu, siku, pergelangan bergerak menjemput komponen
  mejaRobot: () => {
    const g = new THREE.Group(); mejaKolom(g, 1.6, 0.42, 0.66, 0xe8e6df, W.arang); kotak(g, 0.3, 0.14, 0.22, W.abuMuda, -0.55, 0.42, 0.08); laptop(g, { x: -0.5, y: 0.56, z: 0.08, jenis: "terminal", varian: 2 });
    // rover kecil sedang dirakit
    const rv = new THREE.Group(); rv.position.set(-0.05, 0.42, -0.08); rv.scale.setScalar(1.6); g.add(rv); kotak(rv, 0.16, 0.05, 0.12, W.kuning, 0, 0.025, 0); for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const r = silinder(rv, 0.03, 0.03, 0.02, W.hitam, sx * 0.09, 0, sz * 0.05); r.rotation.z = Math.PI / 2; r.position.y = 0.03; } kotak(rv, 0.06, 0.04, 0.04, W.abu, 0, 0.075, 0.02); const led = gerak(bola(rv, 0.012, N(0x40c0ff), 0.0, 0.125, 0.02, 8));
    // lengan robot
    // lengan robot 1,8 kali, di kanan meja; menyapu antara rover dan baki komponen, tidak sampai ke depan wajah
    const dasar = gerak(new THREE.Group()); dasar.position.set(0.45, 0.42, 0.16); dasar.scale.setScalar(1.8); g.add(dasar); kotak(g, 0.2, 0.03, 0.14, W.biru, 0.4, 0.42, -0.14); silinder(dasar, 0.06, 0.07, 0.05, W.arang, 0, 0, 0);
    const bahu = new THREE.Group(); bahu.position.y = 0.06; dasar.add(bahu); kotak(bahu, 0.06, 0.06, 0.06, W.oranye, 0, -0.03, 0);
    const lenA = new THREE.Group(); bahu.add(lenA); kotak(lenA, 0.04, 0.2, 0.04, W.oranye, 0, 0, 0);
    const siku = new THREE.Group(); siku.position.y = 0.2; lenA.add(siku); bola(siku, 0.03, W.arang, 0, 0, 0, 8); kotak(siku, 0.035, 0.16, 0.035, W.oranye, 0, 0, 0);
    const jepit = new THREE.Group(); jepit.position.y = 0.16; siku.add(jepit); for (const sx of [-1, 1]) kotak(jepit, 0.01, 0.04, 0.025, W.logam, sx * 0.015, 0, 0);
    g.userData.hidup = (t) => { const f = t * 0.9; bahu.rotation.y = Math.sin(f) * 0.7 + 1.9; lenA.rotation.x = -0.6 + Math.sin(f * 1.3) * 0.25; siku.rotation.x = -1.2 + Math.cos(f * 1.3) * 0.35; led.material = Math.floor(t * 3) % 2 ? N(0x40c0ff) : N(0x1a3050); };
    cahaya(g, 0xd0e8ff, 0.2, 0.6, 0, 0.7, -0.05); return g;
  },
  // printer 3D: kepala bergerak, benda tumbuh lapis demi lapis, layar kecil
  printer3d: () => {
    const g = new THREE.Group(); mejaKolom(g, 1.1, 0.64, 0.6, W.putih, W.arang);
    const p = new THREE.Group(); p.position.set(0, 0.64, 0.06); p.scale.setScalar(1.35); g.add(p);
    kotak(p, 0.4, 0.04, 0.36, W.hitam, 0, 0, 0); for (const sx of [-1, 1]) kotak(p, 0.03, 0.48, 0.03, W.hitam, sx * 0.19, 0.04, 0.12); kotak(p, 0.41, 0.03, 0.03, W.hitam, 0, 0.5, 0.12);
    const ranjang = kotak(p, 0.3, 0.012, 0.3, 0x2a2a3a, 0, 0.06, 0); void ranjang;
    const benda = gerak(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.16, 6), B(W.oranye))); benda.position.set(0, 0.072, 0); p.add(benda);
    const gantry = gerak(new THREE.Group()); gantry.position.set(0, 0.2, 0.12); p.add(gantry); kotak(gantry, 0.38, 0.025, 0.03, W.arang, 0, 0, 0); const kepala = new THREE.Group(); gantry.add(kepala); kotak(kepala, 0.06, 0.07, 0.07, W.oranye, 0, -0.02, -0.04); silinder(kepala, 0.008, 0.002, 0.02, W.logam, 0, -0.04, -0.07); bola(kepala, 0.008, N(0xff6020), 0, -0.042, -0.07, 6);
    const lc = new THREE.Group(); lc.position.set(0.12, 0.03, -0.185); hadapDatar(lc, [0, 0, (KEPALA_BERDIRI[2] - 0.06) / 1.35]); lc.rotation.order = "YXZ"; lc.rotation.x = 0.55; p.add(lc); /* menengadah: layar di 0,68 m, kepala 1,5 m */ kotak(lc, 0.12, 0.08, 0.012, W.hitam, 0, -0.04, 0.004); layar(lc, "cetak", 0.1, 0.06, 0, 0, -0.003, 0);
    const kotakSpul = gerak(silinder(p, 0.06, 0.06, 0.04, W.oranye, 0, 0.52, 0.16)); kotakSpul.rotation.x = Math.PI / 2;
    g.userData.hidup = (t) => { const siklus = (t % 20) / 20; benda.scale.y = Math.max(0.02, siklus); benda.position.y = 0.072 + 0.08 * siklus; gantry.position.y = 0.072 + 0.16 * siklus + 0.06; kepala.position.x = Math.sin(t * 3.1) * 0.07; gantry.position.z = 0.12 + Math.cos(t * 2.3) * 0.03; kotakSpul.rotation.y = t; };
    cahaya(g, 0xffd0a0, 0.25, 0.8, 0, 1.0, -0.1); return g;
  },
  drone: () => { const g = new THREE.Group(); kotak(g, 0.18, 0.05, 0.18, W.gelap, 0, 0, 0); const baling = []; for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { kotak(g, 0.12, 0.02, 0.02, W.abu, sx * 0.1, 0.02, sz * 0.1, sx * sz * Math.PI / 4); const b = gerak(new THREE.Group()); b.position.set(sx * 0.15, 0.06, sz * 0.15); g.add(b); kotak(b, 0.14, 0.004, 0.018, W.abuMuda, 0, 0, 0); baling.push(b); } bola(g, 0.018, N(0x40ff70), 0, 0.01, 0.09, 8); silinder(g, 0.022, 0.022, 0.03, W.hitam, 0, -0.03, 0.06); g.userData.melayang = true; g.userData.hidup = (t) => baling.forEach((b, i) => (b.rotation.y = t * 40 * (i % 2 ? 1 : -1))); return g; },
  pot: () => { const g = new THREE.Group(); tanaman(g, 0, 0, 0, 1.6, W.merah); return g; },
  // ruang personal: kursi santai dan lampu lantai menyala
  lampuLantai: () => { const g = new THREE.Group(); silinder(g, 0.12, 0.14, 0.02, W.hitam, 0, 0, 0); pipa(g, [0, 0.02, 0], [0, 1.3, 0], 0.012, W.hitam); const kap = silinder(g, 0.13, 0.17, 0.2, new THREE.MeshToonMaterial({ color: 0xf3dcb0, gradientMap: GRADIEN, side: THREE.DoubleSide }), 0, 1.2, 0); kap.material.userData = {}; const bohlam = bola(g, 0.05, N(0xfff1c8), 0, 1.25, 0, 10); void bohlam; const l = cahaya(g, 0xffe2a8, 0.9, 2.2, 0, 1.15, 0); const kolam = new THREE.Mesh(new THREE.CircleGeometry(0.6, 32), new THREE.MeshBasicMaterial({ map: halo(), color: 0xffd890, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })); kolam.material.userData.outlineParameters = { visible: false }; kolam.rotation.x = -Math.PI / 2; kolam.position.y = 0.007; g.add(kolam); void l; return g; },
  sofa: () => { const g = new THREE.Group(); kotak(g, 0.7, 0.2, 0.55, 0x8a9a72, 0, 0.12, 0); kotak(g, 0.6, 0.08, 0.48, 0xa3b38a, 0, 0.3, 0.02); kotak(g, 0.7, 0.34, 0.12, 0x8a9a72, 0, 0.3, -0.22); for (const sx of [-1, 1]) kotak(g, 0.08, 0.2, 0.55, 0x7a8a64, sx * 0.35, 0.3, 0); for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) pipa(g, [sx * 0.3, 0, sz * 0.22], [sx * 0.3, 0.12, sz * 0.22], 0.015, W.kayuTua); g.userData.sandaran = true; return g; },
  dinding: () => { const g = new THREE.Group(); kotak(g, 1.4, 1.6, 0.1, W.krem, 0, 0, 0); kotak(g, 1.4, 0.08, 0.12, W.putih, 0, 0, 0); kotak(g, 0.34, 0.24, 0.02, W.biru, 0.35, 1.0, -0.06); kotak(g, 0.3, 0.2, 0.005, 0xd6a447, 0.35, 1.02, -0.072); kotak(g, 0.1, 0.1, 0.01, W.putih, -0.4, 1.15, -0.055); return g; },
};

// tekstur pendar bundar (putih di tengah, pudar ke tepi) untuk cahaya tambahan
let haloTex = null;
function halo() {
  if (haloTex) return haloTex;
  const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.45, "rgba(255,255,255,0.45)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  haloTex = new THREE.CanvasTexture(c); return haloTex;
}

// animasi objek: drone melayang (untuk kompatibilitas) dan semua userData.hidup di dalam akar
export function hidupkanObjek(g, waktu) {
  g.traverse((o) => { if (o.userData?.melayang) { o.position.y = o.userData.y0 + Math.sin(waktu * 2.3) * 0.05; o.rotation.y = waktu * 0.6; } });
}
// daftar bagian yang hidup dikumpulkan sekali per akar (galeri membangun akar baru tiap ganti gedung)
const daftarHidup = new WeakMap();
export function perbaruiObjek(akar, waktu, dt) {
  { const p = globalThis.__profilObjek, a = p ? performance.now() : 0; perbaruiLayar(waktu); if (p) p.layarKanvas = (p.layarKanvas ?? 0) + performance.now() - a; }
  if (!daftarHidup.has(akar) || daftarHidup.get(akar).n !== akar.children.length) {
    const isi = [];
    akar.traverse((o) => { if (o.userData?.melayang || o.userData?.hidup) { let p = o, ctx = null, jenis = null; while (p && (!ctx || !jenis)) { ctx ??= p.userData?.ctx ?? null; jenis ??= p.userData?.jenis ?? null; p = p.parent; } isi.push([o, ctx, jenis ?? "?"]); } });
    daftarHidup.set(akar, { n: akar.children.length, isi });
  }
  // globalThis.__profilObjek = {} mencatat ms per jenis objek (alat/ukur-objek.mjs); tanpa itu tidak ada biaya tambahan
  const prof = globalThis.__profilObjek;
  for (const [o, ctx, jenis] of daftarHidup.get(akar).isi) {
    if (o.userData.melayang) { o.position.y = o.userData.y0 + Math.sin(waktu * 2.3) * 0.05; o.rotation.y = waktu * 0.6; }
    if (!o.userData.hidup) continue;
    if (!prof) { o.userData.hidup(waktu, dt, ctx); continue; }
    const a = performance.now(); o.userData.hidup(waktu, dt, ctx); prof[jenis] = (prof[jenis] ?? 0) + performance.now() - a;
  }
}
// Satu objek bisa berisi ratusan kotak kecil; tiap mesh = satu panggilan gambar, dua kali lipat karena garis tepi.
// Mesh statis dengan bahan yang sama digabung jadi satu geometri. Bagian bertanda gerak, yang punya hidup
// sendiri, layar, dan lampu tetap utuh supaya animasinya jalan.
function rapatkan(akar) {
  akar.updateMatrixWorld(true);
  const kelompok = new Map(), buang = [];
  const jelajah = (o, bebas) => {
    for (const c of [...o.children]) {
      const tetap = !bebas || c.userData.gerak || c.userData.hidup || c.isLight;
      if (c.isMesh && !tetap && !c.material.map && c.visible) {
        const k = c.material; if (!kelompok.has(k)) kelompok.set(k, { geo: [], bayang: false });
        const geo = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone(); geo.applyMatrix4(c.matrixWorld);
        for (const n of Object.keys(geo.attributes)) if (!["position", "normal"].includes(n)) geo.deleteAttribute(n);
        kelompok.get(k).geo.push(geo); kelompok.get(k).bayang ||= c.castShadow; buang.push(c);
      }
      jelajah(c, !tetap);
    }
  };
  jelajah(akar, true);
  for (const c of buang) { c.parent.remove(c); c.geometry.dispose(); }
  for (const [bhn, { geo, bayang }] of kelompok) { const m = new THREE.Mesh(mergeGeometries(geo), bhn); m.castShadow = bayang; m.receiveShadow = true; akar.add(m); geo.forEach((x) => x.dispose()); }
  // grup yang kini kosong dibuang
  akar.traverse((o) => { for (const c of [...o.children]) if (c.isGroup && c.children.length === 0 && !c.userData.gerak && !c.userData.hidup) o.remove(c); });
}
export function buatObjek(jenis) {
  const g = OBJEK[jenis]?.();
  if (g) { g.userData.jenis = jenis; rapatkan(g); }
  if (g?.userData.sandaran) pekaSandaran(g);
  // r15: papan tulis dan kanban 0,3 m di depan penulis. Dilihat dari sisi papan, geseran papan tokoh 0,2 m membuat tangan
  // dan kartu tembus ke punggung papan, jadi geseran diturunkan saat kamera ada di depan tokoh (kebalikan kursi).
  if (jenis === "papanTulis" || jenis === "papanKanban") pekaSandaran(g, -1);
  if (g) g.traverse((o) => { if (o.userData?.melayang) o.userData.y0 = o.position.y; });
  return g ?? null;
}

// Kursi bersandaran tinggi: dilihat dari belakang serong, papan tokoh yang digeser 0,2 m ke kamera tergambar di
// depan sandaran (badan menembus kursi). Sebelum kursi digambar, geseran papan pemakainya diturunkan sampai
// 0,04 m saat kamera ada di belakang tokoh; dari depan tetap 0,2 m supaya meja tidak memotong kaki. Kursi opak
// digambar sebelum papan (transparan) di bingkai yang sama, jadi nilainya sudah benar saat papan digambar.
const vKam = new THREE.Vector3(), vTok = new THREE.Vector3();
function pekaSandaran(g, sisi = 1) { // sisi -1: peka saat kamera di depan tokoh
  const mesh = g.children.find((m) => m.isMesh); if (!mesh) return;
  mesh.onBeforeRender = (r, s, kam) => {
    const ctx = g.userData.ctx; if (!ctx?.w || kam.isOrthographicCamera) return;
    const papan = ctx.w.g.children.find((m) => m.isMesh && m.material?.map), u = papan?.userData.uKedalaman; if (!u) return;
    if (papan.userData.atasi) return; // tembus.js menentukan kedalaman tiap tokoh terhadap semua benda di dekatnya
    kam.getWorldPosition(vKam); ctx.w.g.getWorldPosition(vTok);
    const dx = vKam.x - vTok.x, dz = vKam.z - vTok.z, d = Math.hypot(dx, dz) || 1, arah = ctx.o?.arah ?? Math.PI;
    const belakang = (-sisi * ((-Math.sin(arah)) * dx + (-Math.cos(arah)) * dz)) / d; // 1 = tepat di belakang tokoh (sisi -1: tepat di depan)
    const f = Math.min(1, Math.max(0, (belakang - 0.1) / 0.5)), k = f * f * (3 - 2 * f);
    u.value = papan.userData.kedalaman - (papan.userData.kedalaman - 0.04) * k;
  };
}

// Papan tokoh 2D tidak punya ketebalan, jadi kursi dan meja yang menempel ke badan memotong gambar tokoh.
// Kedalaman papan digeser ke arah kamera sepanjang garis pandang (posisi di layar tidak berubah): benda yang
// lebih dekat ke papan daripada `geser` tergambar di belakang tokoh, benda yang lebih jauh tetap menutupi.
// Katalog menjaga tepi meja di depan tokoh minimal 0,22 m dari papan.
export function pasangKedalaman(w, geser = 0.2) {
  const papan = w.g.children.find((m) => m.isMesh && m.material?.map);
  if (!papan || papan.userData.kedalaman) return;
  papan.userData.kedalaman = geser; papan.userData.uKedalaman = { value: geser };
  // dua kedalaman: kepala dan badan (uKedalaman), paha dan kaki di bawah garis pinggul (uKedalamanBawah, uBatasY = tinggi
  // pinggul di dunia). Satu kedalaman untuk seluruh papan tidak bisa membuat kaki kursi menutupi betis sementara badan
  // tetap di depan dudukan (tembus.js memilih keduanya). Kedalaman ditulis per piksel lewat gl_FragDepth.
  papan.userData.uKedalamanBawah = { value: geser }; papan.userData.uBatasY = { value: -9 };
  const m = papan.material;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.geserKedalaman = papan.userData.uKedalaman; sh.uniforms.geserBawah = papan.userData.uKedalamanBawah; sh.uniforms.batasY = papan.userData.uBatasY;
    sh.vertexShader = "uniform float geserKedalaman;\nvarying vec3 vMvAsli;\nvarying float vDuniaY;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvMvAsli = mvPosition.xyz; vDuniaY = (modelMatrix * vec4(transformed, 1.0)).y;\n{ float jarakKam = length(mvPosition.xyz); mvPosition.xyz *= max(0.05, (jarakKam - geserKedalaman) / jarakKam); gl_Position = projectionMatrix * mvPosition; }");
    sh.fragmentShader = "uniform float geserKedalaman;\nuniform float geserBawah;\nuniform float batasY;\nuniform mat4 projectionMatrix;\nvarying vec3 vMvAsli;\nvarying float vDuniaY;\n" + sh.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\n{ float g = vDuniaY < batasY ? geserBawah : geserKedalaman; float l = length(vMvAsli); vec4 c = projectionMatrix * vec4(vMvAsli * max(0.05, (l - g) / l), 1.0); gl_FragDepth = clamp(c.z / c.w * 0.5 + 0.5, 0.0, 1.0); }");
  };
  m.customProgramCacheKey = () => "papanGeser2" + geser;
  m.needsUpdate = true;
}
