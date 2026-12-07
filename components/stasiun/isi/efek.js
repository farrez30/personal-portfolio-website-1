// SALINAN dari previs studio-divisi (_referensi/portofolio-arah/studio-divisi/previs/efek.js, diubah 2026-12-04_02:22), putaran 16 gaya B.
// Karya sendiri (sesi studio-divisi), dibawa ke situs lewat prosedur ATM: salinan apa adanya dulu, adaptasi di komit berikutnya.
// Efek di dunia 3D untuk tokoh 2D: asap kopi, not musik, simbol matematika, kilau siraman, uang masuk,
// garis kecepatan, simbol kesal ala kartun, dan ikon emosi ala Sims. Gaya datar: warna netral hangat,
// garis tinta yang sama dengan tokoh, papan (sprite) selalu menghadap kamera.
//
// Dibaca dari kontrak tokoh: w.titik() (titik dunia) dan w.keadaan() (aktivitas, pose, ekspresi, mulut, jalan).
// Dua hal yang belum ada di kontrak diambil dengan cara hati-hati kalau halaman menyediakannya lewat window.__isi():
// o.keadaan ("bayar") dan o.arah (arah hadap, untuk garis kecepatan). Tanpa itu efek tetap jalan, hanya tanpa uang
// dan garis kecepatan dibuat searah layar.
//
// Pemakaian: const efek = pasangEfek(scene, () => daftarTokoh); efek.perbarui(waktu, dt, kamera) tiap bingkai.
// Bersih sendiri: partikel milik tokoh yang sudah tidak ada di daftar langsung dibuang.
import * as THREE from "three";

const TINTA = "#25212d", KRIM = "#fffaf1", PI2 = Math.PI * 2;
const GESER_KAMERA = 0.04, MAKS_PARTIKEL = 72, MAKS_IKON = 3, JEDA_IKON_GLOBAL = 0.7;

// ---------- gambar glif (sekali, dipakai bersama) ----------
const bikin = (gambar, lebar = 128, tinggi = lebar) => {
  const c = document.createElement("canvas"); c.width = lebar; c.height = tinggi;
  const x = c.getContext("2d"); x.lineJoin = x.lineCap = "round"; x.strokeStyle = TINTA; x.fillStyle = TINTA; x.lineWidth = 7;
  gambar(x); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
// Bentuk gabungan berkontur: semua garis digambar dulu, baru semua isian, supaya garis di dalam gabungan tertutup.
const gabung = (bagian, warna, tebal = 14) => (x) => {
  x.lineWidth = tebal; for (const b of bagian) { x.beginPath(); b(x); x.stroke(); }
  x.fillStyle = warna; for (const b of bagian) { x.beginPath(); b(x); x.fill(); }
};
const lingkaran = (cx, cy, r) => (x) => x.arc(cx, cy, r, 0, PI2);
const awan = (warna) => gabung([lingkaran(42, 78, 24), lingkaran(68, 62, 30), lingkaran(93, 78, 23), lingkaran(66, 88, 22)], warna);
const bintang = (warna) => (x) => {
  x.beginPath(); x.moveTo(64, 8); x.quadraticCurveTo(68, 60, 120, 64); x.quadraticCurveTo(68, 68, 64, 120); x.quadraticCurveTo(60, 68, 8, 64); x.quadraticCurveTo(60, 60, 64, 8); x.closePath();
  x.fillStyle = warna; x.fill(); x.lineWidth = 7; x.stroke();
};
const teks = (huruf, warna, ukuran = 96, y = 68) => (x) => {
  x.font = `900 ${ukuran}px "Trebuchet MS","Segoe UI",system-ui,sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
  x.lineWidth = 14; x.strokeText(huruf, 64, y); x.fillStyle = warna; x.fillText(huruf, 64, y);
};
const tetes = (x) => {
  x.beginPath(); x.moveTo(64, 10); x.bezierCurveTo(64, 34, 24, 58, 24, 84); x.bezierCurveTo(24, 106, 42, 120, 64, 120); x.bezierCurveTo(86, 120, 104, 106, 104, 84); x.bezierCurveTo(104, 58, 64, 34, 64, 10); x.closePath();
  x.fillStyle = "#8cc3e8"; x.fill(); x.lineWidth = 7; x.stroke();
  x.strokeStyle = KRIM; x.lineWidth = 7; x.beginPath(); x.arc(64, 86, 24, Math.PI * 0.62, Math.PI * 0.9); x.stroke();
};
const notTunggal = (x) => {
  x.beginPath(); x.ellipse(44, 98, 20, 14, -0.45, 0, PI2); x.fill();
  x.lineWidth = 9; x.beginPath(); x.moveTo(60, 92); x.lineTo(60, 20); x.stroke();
  x.beginPath(); x.moveTo(60, 20); x.bezierCurveTo(72, 52, 104, 50, 98, 84); x.stroke();
};
const notGanda = (x) => {
  x.beginPath(); x.ellipse(32, 100, 19, 13, -0.45, 0, PI2); x.fill(); x.beginPath(); x.ellipse(84, 90, 19, 13, -0.45, 0, PI2); x.fill();
  x.lineWidth = 9; x.beginPath(); x.moveTo(47, 94); x.lineTo(47, 32); x.moveTo(99, 84); x.lineTo(99, 22); x.stroke();
  x.beginPath(); x.moveTo(44, 28); x.lineTo(102, 16); x.lineTo(102, 40); x.lineTo(44, 52); x.closePath(); x.fill();
};
const tagihan = (x) => {
  x.beginPath(); x.roundRect(8, 30, 112, 68, 10); x.fillStyle = "#a6d49f"; x.fill(); x.lineWidth = 7; x.stroke();
  x.lineWidth = 3.5; x.beginPath(); x.roundRect(18, 40, 92, 48, 6); x.stroke();
  x.beginPath(); x.arc(64, 64, 17, 0, PI2); x.fillStyle = "#d3ecc9"; x.fill(); x.stroke();
  x.fillStyle = TINTA; x.font = '900 26px "Trebuchet MS",system-ui,sans-serif'; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("$", 64, 66);
};
const koin = (x) => {
  x.beginPath(); x.arc(64, 64, 50, 0, PI2); x.fillStyle = "#f2c14e"; x.fill(); x.lineWidth = 7; x.stroke();
  x.lineWidth = 3.5; x.beginPath(); x.arc(64, 64, 36, 0, PI2); x.stroke();
  x.fillStyle = TINTA; x.font = '900 58px "Trebuchet MS",system-ui,sans-serif'; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("$", 64, 68);
};
const kesal = (x) => { // empat siku merah, lengkungnya menghadap ke pusat, celah berbentuk tambah di tengah
  for (const [lebar, warna] of [[24, TINTA], [12, "#e0564a"]]) {
    x.lineWidth = lebar; x.strokeStyle = warna;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { x.beginPath(); x.moveTo(64 + sx * 48, 64 + sy * 14); x.quadraticCurveTo(64 + sx * 14, 64 + sy * 14, 64 + sx * 14, 64 + sy * 48); x.stroke(); }
  }
};
const hati = (x) => {
  x.beginPath(); x.moveTo(64, 112); x.bezierCurveTo(6, 72, 14, 18, 52, 22); x.bezierCurveTo(58, 24, 62, 30, 64, 38); x.bezierCurveTo(66, 30, 70, 24, 76, 22); x.bezierCurveTo(114, 18, 122, 72, 64, 112); x.closePath();
  x.fillStyle = "#e8566a"; x.fill(); x.lineWidth = 7; x.stroke();
  x.strokeStyle = KRIM; x.lineWidth = 6; x.beginPath(); x.arc(42, 48, 14, Math.PI * 1.05, Math.PI * 1.5); x.stroke();
};
const jempol = (x) => { // jempol dan telapak digabung jadi satu siluet berkontur, tanpa garis jari di tengah
  gabung([(c) => c.roundRect(46, 12, 28, 58, 13), (c) => c.roundRect(40, 50, 78, 62, 16)], "#f6d36b", 14)(x);
  x.fillStyle = "#4f8fb5"; x.beginPath(); x.roundRect(8, 54, 30, 60, 7); x.fill(); x.lineWidth = 7; x.stroke();
};
// gelembung komentar dengan panjang berbeda: satu, dua, atau tiga baris, dengan titik avatar di awal tiap baris pertama
const komenBuat = (garis, warna) => (x) => {
  const W = x.canvas.width, H = x.canvas.height, bh = H - 24;
  x.beginPath(); x.roundRect(6, 6, W - 12, bh, 16); x.fillStyle = KRIM; x.fill(); x.lineWidth = 7; x.stroke();
  x.beginPath(); x.moveTo(24, bh); x.lineTo(14, H - 6); x.lineTo(46, bh); x.fillStyle = KRIM; x.fill();
  x.lineWidth = 7; x.beginPath(); x.moveTo(24, bh + 3); x.lineTo(14, H - 6); x.lineTo(46, bh + 3); x.stroke();
  x.fillStyle = KRIM; x.fillRect(26, bh - 4, 20, 9);
  x.fillStyle = warna; x.beginPath(); x.arc(26, 6 + (bh - 6) / (garis.length + 1), 6, 0, PI2); x.fill();
  x.lineWidth = 6; garis.forEach((f, i) => { const y = 6 + ((bh - 6) * (i + 1)) / (garis.length + 1); x.beginPath(); x.moveTo(40, y); x.lineTo(40 + (W - 64) * f, y); x.stroke(); });
};
const kado = (x) => { // stiker hadiah: kotak berpita dengan simpul
  gabung([(c) => c.roundRect(22, 56, 84, 58, 8), (c) => c.roundRect(16, 42, 96, 24, 8)], "#ec6a7c", 14)(x);
  x.fillStyle = "#f6d36b"; x.lineWidth = 6; x.beginPath(); x.roundRect(56, 42, 16, 72, 4); x.fill(); x.stroke();
  for (const [cx, r] of [[44, -0.5], [84, 0.5]]) { x.save(); x.translate(cx, 32); x.rotate(r); x.beginPath(); x.ellipse(0, 0, 20, 11, 0, 0, PI2); x.fill(); x.stroke(); x.restore(); }
};
const mahkota = (x) => {
  x.beginPath(); x.moveTo(16, 98); x.lineTo(16, 44); x.lineTo(44, 70); x.lineTo(64, 30); x.lineTo(84, 70); x.lineTo(112, 44); x.lineTo(112, 98); x.closePath();
  x.fillStyle = "#f6d36b"; x.fill(); x.lineWidth = 7; x.stroke();
  x.beginPath(); x.roundRect(16, 96, 96, 18, 6); x.fillStyle = "#e0a830"; x.fill(); x.stroke();
  x.fillStyle = "#e8566a"; for (const cx of [40, 64, 88]) { x.beginPath(); x.arc(cx, 105, 4.5, 0, PI2); x.fill(); }
};
const tawa = (x) => {
  x.beginPath(); x.arc(64, 64, 50, 0, PI2); x.fillStyle = "#f6d36b"; x.fill(); x.lineWidth = 7; x.stroke();
  x.lineWidth = 6; x.beginPath(); x.arc(44, 54, 9, Math.PI * 1.1, Math.PI * 1.9); x.moveTo(93, 54); x.arc(84, 54, 9, Math.PI * 1.1, Math.PI * 1.9); x.stroke();
  x.beginPath(); x.moveTo(36, 72); x.quadraticCurveTo(64, 112, 92, 72); x.closePath(); x.fillStyle = "#7a2f33"; x.fill(); x.stroke();
};
const centang = (x) => {
  x.beginPath(); x.arc(64, 64, 50, 0, PI2); x.fillStyle = "#6aa26b"; x.fill(); x.lineWidth = 7; x.stroke();
  x.strokeStyle = KRIM; x.lineWidth = 13; x.beginPath(); x.moveTo(38, 66); x.lineTo(57, 85); x.lineTo(92, 46); x.stroke();
};
const garisKecepatan = (x) => {
  const g = x.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, "rgba(110,100,125,0.95)"); g.addColorStop(1, "rgba(110,100,125,0)");
  x.fillStyle = g; x.beginPath(); x.roundRect(2, 3, 124, 10, 5); x.fill();
};
// gelembung emosi: lingkaran krem berkontur dengan ekor kecil di kiri bawah, isinya digambar oleh fungsi `isi`
const gelembung = (isi) => (x) => {
  const bagian = [lingkaran(64, 56, 46), (c) => { c.moveTo(36, 84); c.lineTo(24, 118); c.lineTo(64, 98); c.closePath(); }];
  gabung(bagian, KRIM)(x); x.strokeStyle = TINTA; x.fillStyle = TINTA; x.lineWidth = 6; isi(x);
};
const mata = (x, cx, cy) => { x.beginPath(); x.arc(cx, cy, 8, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); };
const wajah = {
  senang: (x) => {
    mata(x, 46, 54); mata(x, 82, 54);
    x.beginPath(); x.arc(64, 58, 20, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke();
    x.fillStyle = "rgba(236,120,120,0.7)"; for (const cx of [34, 94]) { x.beginPath(); x.arc(cx, 68, 6, 0, PI2); x.fill(); }
  },
  gembira: (x) => {
    x.beginPath(); x.moveTo(64, 84); x.bezierCurveTo(26, 60, 34, 24, 56, 32); x.bezierCurveTo(60, 34, 63, 38, 64, 44); x.bezierCurveTo(65, 38, 68, 34, 72, 32); x.bezierCurveTo(94, 24, 102, 60, 64, 84); x.closePath();
    x.fillStyle = "#e8566a"; x.fill(); x.stroke();
    x.strokeStyle = KRIM; x.lineWidth = 5; x.beginPath(); x.arc(52, 48, 10, Math.PI * 1.05, Math.PI * 1.45); x.stroke();
  },
  sedih: (x) => {
    for (const cx of [46, 82]) { x.beginPath(); x.ellipse(cx, 56, 5, 7, 0, 0, PI2); x.fill(); }
    x.lineWidth = 5; x.beginPath(); x.moveTo(34, 38); x.lineTo(54, 46); x.moveTo(94, 38); x.lineTo(74, 46); x.stroke();
    x.beginPath(); x.arc(64, 90, 17, Math.PI * 1.15, Math.PI * 1.85); x.stroke();
    x.fillStyle = "#8cc3e8"; x.beginPath(); x.moveTo(88, 62); x.quadraticCurveTo(80, 76, 88, 80); x.quadraticCurveTo(98, 76, 88, 62); x.fill(); x.lineWidth = 3.5; x.stroke();
  },
  kaget: teks("!", "#e0564a", 88, 58),
  bosan: (x) => { for (const cx of [38, 64, 90]) { x.beginPath(); x.arc(cx, 58, 7, 0, PI2); x.fill(); } },
};
const PLUS_MATEMATIKA = [["+", "#e07a4f"], ["−", "#4f8fb5"], ["×", "#6aa26b"], ["÷", "#c9a43a"], ["=", "#e07a4f"], ["π", "#4f8fb5"], ["%", "#6aa26b"], ["Σ", "#c9a43a"], ["√", "#e07a4f"]];
const GAMBAR = {
  awan: [awan("#f1e8da")], awanAbu: [awan("#d3cbd8")], not1: [notTunggal], not2: [notGanda], kilau: [bintang("#f6d36b")], tetes: [tetes],
  tagihan: [tagihan], koin: [koin], dolar: [teks("$", "#6aa26b", 104)], kesal: [kesal], tanya: [teks("?", "#f6d36b", 104)],
  garis: [garisKecepatan, 128, 16], centang: [centang], hati: [hati], jempol: [jempol], tawa: [tawa], kado: [kado], mahkota: [mahkota],
  komenA: [komenBuat([0.5], "#4f8fb5"), 128, 62], komenB: [komenBuat([0.9, 0.55], "#6aa26b"), 192, 84], komenC: [komenBuat([0.95, 0.8, 0.4], "#e07a4f"), 224, 104],
};
PLUS_MATEMATIKA.forEach(([h, w], i) => { GAMBAR["m" + i] = [teks(h, w, 92)]; });
for (const [nama, isi] of Object.entries(wajah)) GAMBAR["b-" + nama] = [gelembung(isi)];
const tekstur = {};
const glif = (nama) => (tekstur[nama] ??= bikin(...GAMBAR[nama]));

// ---------- partikel ----------
const DEF = {
  glif: "awan", w: null, ikon: false, t: 0, umur: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, gy: 0, goyang: 0, freq: 4, fase: 0,
  s0: 0.2, s1: 0.2, aspek: 1, muncul: 0.12, hilang: 0.35, pop: 0, alpha: 1, putar0: 0, vputar: 0, ayun: 0, denyut: 0,
  live: false, uap: false, pudar: false, padam: 1, ikut: false, sx: 0, dy: 0, naik: 0,
};
const ease = (u) => 1 - (1 - u) * (1 - u);
const mundur = (u) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); }; // melonjak sedikit lalu menetap

const PAPAN = new THREE.PlaneGeometry(1, 1);

export function pasangEfek(scene, ambilTokoh) {
  const kelompok = new THREE.Group(); kelompok.name = "efek"; scene.add(kelompok);
  const kolam = [];
  for (let i = 0; i < MAKS_PARTIKEL; i++) {
    // Papan tegak yang hanya berputar di sumbu y, sama seperti papan tokoh. Sprite biasa miring mengikuti kamera,
    // jadi separuh bawahnya masuk ke belakang papan pemiliknya dan terpotong; dulu ditambal dengan menggeser efek
    // 25 cm ke kamera, dan akibatnya uap tokoh di belakang tembus ke depan tokoh yang berdiri dekat di depannya.
    const m = new THREE.MeshBasicMaterial({ map: glif("awan"), transparent: true, depthTest: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide });
    m.userData.outlineParameters = { visible: false };
    const sp = new THREE.Mesh(PAPAN, m); sp.rotation.order = "YXZ"; sp.visible = false; sp.renderOrder = 20; kelompok.add(sp);
    kolam.push(Object.assign({ sp, hidup: false }, DEF));
  }
  // acak berbenih: dua kali jalan yang sama menghasilkan efek yang sama, jadi potret per bingkai bisa dibandingkan
  let benih = 20261203; const rnd = () => ((benih = (benih * 1664525 + 1013904223) >>> 0) / 4294967296);
  const antara = (a, b) => a + (b - a) * rnd(), pilih = (d) => d[Math.floor(rnd() * d.length)];
  const kanan = new THREE.Vector3(), atas = new THREE.Vector3(), v = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), posKam = new THREE.Vector3();
  const aktif = new Set(), keadaanTokoh = new WeakMap();
  let ikonBerikut = 0, ikonAktif = 0;

  const lahir = (nama, opsi) => {
    const p = kolam.find((k) => !k.hidup); if (!p) return null; // kolam penuh: lewati, jangan memaksa ramai
    Object.assign(p, DEF, { glif: nama, hidup: true }, opsi);
    p.sp.material.map = glif(nama); p.sp.visible = true; p.sp.material.opacity = 0; return p;
  };
  const mati = (p) => { p.hidup = false; p.sp.visible = false; };
  const posisi = (p, T, vec) => vec.set(p.x + p.vx * p.t, p.y + p.vy * p.t + 0.5 * p.gy * p.t * p.t, p.z + p.vz * p.t);

  // ---- jenis efek ----
  const titikTangan = (T) => (T.tanganKanan && T.tanganKiri ? v2.copy(T.tanganKanan).add(T.tanganKiri).multiplyScalar(0.5) : T.tanganKanan ?? T.kepala);
  const asap = (w, dari, tinggi, abu = false, ukuran = 1, samping = 1, uap = false) => {
    lahir(abu ? "awanAbu" : "awan", { w, x: dari.x + antara(-0.02, 0.02), y: dari.y + tinggi + 0.08, z: dari.z, vy: 0.3, vx: kanan.x * 0.1 * samping, vz: kanan.z * 0.1 * samping, uap, goyang: 0.04, freq: antara(3, 5), fase: rnd() * PI2,
      s0: 0.14 * ukuran, s1: 0.34 * ukuran, umur: abu ? 1.3 : 1.3, alpha: abu ? 0.8 : 0.85, muncul: 0.2, hilang: 0.6 });
  };
  // not lahir di samping kepala (di luar lebar wajah) lalu naik menjauh, supaya tidak pernah lewat di depan wajah
  const not = (w, dari, sisi, kepala) => {
    if (kepala) { const d = (dari.x - kepala.x) * kanan.x + (dari.z - kepala.z) * kanan.z; dari = v2.copy(dari).addScaledVector(kanan, sisi * 0.5 - d); }
    lahir(pilih(["not1", "not2", "not1"]), { w, x: dari.x, y: dari.y + 0.12, z: dari.z, vy: 0.3, goyang: 0.06, freq: antara(2.5, 4), fase: rnd() * PI2, vx: kanan.x * sisi * 0.12, vz: kanan.z * sisi * 0.12,
      s0: 0.28, s1: 0.38, umur: 1.9, putar0: antara(-0.25, 0.25), vputar: sisi * -0.15, ayun: 0.25, pop: 0.15, muncul: 0.1, hilang: 0.45 });
  };
  // uap kopi: begitu cangkir turun atau pindah, uap yang masih tergantung dipudarkan cepat (0,3 detik)
  const pudarkanUap = (w) => { for (const p of kolam) if (p.hidup && p.uap && p.w === w) p.pudar = true; };
  const hitung = (w, dari) => {
    lahir("m" + Math.floor(rnd() * PLUS_MATEMATIKA.length), { w, x: dari.x + antara(-0.2, 0.2), y: dari.y + 0.15, z: dari.z, vy: 0.17, goyang: 0.05, freq: antara(2, 3.5), fase: rnd() * PI2,
      s0: 0.2, s1: 0.26, umur: 1.8, putar0: antara(-0.3, 0.3), ayun: 0.15, pop: 0.18, hilang: 0.4 });
  };
  const siram = (w, dari) => {
    lahir("tetes", { w, x: dari.x + antara(-0.05, 0.05), y: dari.y - 0.05, z: dari.z, vx: 0, vy: -0.2, gy: -1.2, s0: 0.07, s1: 0.06, umur: 0.7, hilang: 0.3, muncul: 0.05, alpha: 0.95 });
    if (rnd() < 0.65) lahir("kilau", { w, x: dari.x + antara(-0.22, 0.22), y: dari.y - antara(0.05, 0.22), z: dari.z, s0: 0, s1: 0.24, umur: 0.6, pop: 0.28, hilang: 0.5, vputar: antara(-1.5, 1.5), muncul: 0.04 });
  };
  const garis = (w, dari, arah, angka) => {
    lahir("garis", { w, x: dari.x, y: dari.y, z: dari.z, vx: arah.x * 0.9, vy: 0, vz: arah.z * 0.9, aspek: 6, s0: 0.08, s1: 0.08, umur: 0.3, muncul: 0.04, hilang: 0.6, putar0: angka, alpha: 0.9 });
  };
  const uang = (w, T) => { // keluar dari sisi bahu, jauh di luar lebar kepala, naik pendek: tidak melewati wajah
    const sisi = rnd() < 0.5 ? -1 : 1, jenis = rnd(), dari = T.leher ?? T.tanganKanan;
    lahir(jenis < 0.45 ? "tagihan" : jenis < 0.75 ? "koin" : "dolar", { w, x: dari.x + kanan.x * sisi * 0.5, y: dari.y - 0.15, z: dari.z + kanan.z * sisi * 0.5, vx: kanan.x * sisi * 0.14, vz: kanan.z * sisi * 0.14, vy: 0.26, goyang: 0.07, freq: antara(3.2, 4.6), fase: rnd() * PI2, s0: 0.22, s1: 0.3, umur: 1.8, pop: 0.18, ayun: 0.5, putar0: antara(-0.2, 0.2), hilang: 0.4, muncul: 0.06 });
  };
  // siaran langsung: hati, jempol, komentar (tiga panjang), emoji, dan sesekali stiker hadiah keluar dari layar perangkat.
  // Ramainya bergelombang, tetapi laju dibatasi (paling cepat tiap 0,35 detik, paling banyak 4 bersamaan) dan tiap reaksi
  // berangkat dengan kecepatan dan arah samping yang berbeda, jadi tidak menumpuk di satu titik.
  const LANGSUNG = new Set(["talent", "podcast"]), MAKS_LANGSUNG = 4;
  const langsung = (w, s, T, waktu, dt) => {
    const gelombang = Math.pow(Math.max(0, Math.sin(waktu * 0.55 + s.fase)), 2); // 0 sampai 1, puncak tiap sekitar 11 detik
    s.langsungTunggu -= dt; if (s.langsungTunggu > 0) return;
    s.langsungTunggu = Math.max(0.35, 1 / (0.5 + 2.5 * gelombang)) * antara(0.8, 1.3);
    let n = 0; for (const p of kolam) if (p.hidup && p.live && p.w === w) n++; if (n >= MAKS_LANGSUNG) return;
    const di = cariTitik("perangkat", w, titikA, 1.6);
    let x, y, z, vx = 0, vz = 0;
    if (di) { // keluar dari muka layar, searah normalnya (kalau objek menyebutkan), lalu naik
      x = di.x + arahA.x * 0.06; y = di.y; z = di.z + arahA.z * 0.06; vx = arahA.x * 0.3; vz = arahA.z * 0.3;
    } else if (T.leher) { x = T.leher.x + kanan.x * 0.55; y = T.leher.y - 0.15; z = T.leher.z + kanan.z * 0.55; }
    else return;
    const sebar = antara(-0.24, 0.24); x += kanan.x * sebar * 0.6; z += kanan.z * sebar * 0.6; vx += kanan.x * sebar; vz += kanan.z * sebar;
    const dasar = { w, live: true, x, y, z, vx, vz, vy: antara(0.3, 0.6), goyang: 0.06, freq: antara(2.5, 4), fase: rnd() * PI2, s0: 0.08, s1: 0.34, umur: antara(1.8, 2.2), pop: 0.2, ayun: 0.2, hilang: 0.45, muncul: 0.08 };
    if (gelombang > 0.5 && waktu >= s.stikerBerikut) { // hadiah: besar, naik pelan, ada kilau
      s.stikerBerikut = waktu + antara(6, 10); s.langsungTunggu = 1.0; // hadiah diberi ruang: tidak ada reaksi lain sebentar
      lahir(rnd() < 0.5 ? "kado" : "mahkota", { ...dasar, vy: 0.3, s0: 0.12, s1: 0.4, umur: 2.4, pop: 0.28, ayun: 0.12 });
      lahir("kilau", { ...dasar, x: x + kanan.x * 0.12, z: z + kanan.z * 0.12, vy: 0.3, s0: 0, s1: 0.2, umur: 1.0, pop: 0.4, vputar: 1.5, ayun: 0 });
      return;
    }
    const r = rnd();
    if (r < 0.34) lahir("hati", dasar);
    else if (r < 0.54) lahir("jempol", dasar);
    else if (r < 0.66) lahir("tawa", dasar);
    else { const [nama, tinggi, aspek] = pilih([["komenA", 0.24, 128 / 62], ["komenB", 0.3, 192 / 84], ["komenC", 0.36, 224 / 104]]); lahir(nama, { ...dasar, s1: tinggi, aspek }); }
  };
  const ikonLahir = (nama, opsi) => { const p = lahir(nama, { ikon: true, ...opsi }); return p; };

  // ---- ikon emosi: sekali per momen, jeda tiap tokoh 5 sampai 8 detik, paling banyak MAKS_IKON bersamaan ----
  const PETA_EMOSI = { senang: ["senang", 0.5], kaget: ["kaget", 0.8], heran: ["kaget", 0.7], sedih: ["sedih", 0.9], bosan: ["bosan", 0.6], bingung: ["tanya", 0.9], kesal: ["kesal", 0.9], lelah: ["keringat", 0.9] };
  const keluarkanIkon = (w, jenis) => {
    const T = w.titik(); if (!T?.atasKepala) return false;
    if (jenis === "keringat" && T.pandang === "belakang") return false; // pelipis tidak terlihat dari belakang: tetes tidak digambar
    const baku = { w, ikut: true, umur: 1.2, pop: 0.2, muncul: 0.08, hilang: 0.38 };
    if (jenis === "keringat") { // dua tetes terlempar dari pelipis lalu jatuh
      const sisi = rnd() < 0.5 ? -1 : 1;
      for (let i = 0; i < 2; i++) ikonLahir("tetes", { w, x: T.kepala.x, y: T.kepala.y + 0.1, z: T.kepala.z, vx: sisi * (0.22 + i * 0.1) * kanan.x, vz: sisi * (0.22 + i * 0.1) * kanan.z, vy: 0.42 + i * 0.08, gy: -2, s0: 0.14, s1: 0.12, umur: 0.95, hilang: 0.35, muncul: 0.04 });
    } else if (jenis === "kesal") ikonLahir("kesal", { ...baku, sx: 0.22, dy: 0.1, naik: 0.05, s0: 0.4, s1: 0.4, denyut: 0.16, umur: 1.3 });
    else if (jenis === "tanya") ikonLahir("tanya", { ...baku, sx: 0.04, dy: 0.2, naik: 0.18, s0: 0.38, s1: 0.38, ayun: 0.3, freq: 5 });
    else ikonLahir("b-" + jenis, { ...baku, sx: 0.12, dy: 0.2, naik: 0.32, s0: 0.52, s1: 0.52 });
    return true;
  };
  const cobaIkon = (w, s, k, waktu) => {
    if (k.ekspresi !== s.ekspresi) { s.ekspresi = k.ekspresi; s.sejak = waktu; s.siap = true; }
    if (!s.siap || waktu - s.sejak < 0.25 || waktu < s.jeda || waktu < ikonBerikut || ikonAktif >= MAKS_IKON) return;
    let jenis = null, peluang = 0;
    if (k.pose === "tertawa" || (k.ekspresi === "senang" && k.mulut === "lebar")) { jenis = "gembira"; peluang = 0.8; }
    else if (PETA_EMOSI[k.ekspresi]) [jenis, peluang] = PETA_EMOSI[k.ekspresi];
    s.siap = false; // satu momen, satu kesempatan; momen berikutnya adalah perubahan ekspresi berikutnya
    if (!jenis || rnd() > peluang) return;
    if (keluarkanIkon(w, jenis)) { s.jeda = waktu + antara(5, 8); ikonBerikut = waktu + JEDA_IKON_GLOBAL; }
  };

  const tokohInfo = (w, waktu) => {
    let s = keadaanTokoh.get(w);
    if (!s) { s = { tm: {}, ekspresi: "", sejak: 0, siap: false, jeda: waktu + antara(0.3, 3), uangBerikut: waktu + 0.8, uangSisa: 0, uangTunda: 0, fase: rnd() * PI2, langsungTunggu: antara(0, 1), stikerBerikut: waktu + antara(3, 6) }; keadaanTokoh.set(w, s); }
    return s;
  };
  const due = (s, kunci, dt, a, b) => { s.tm[kunci] = (s.tm[kunci] ?? antara(0, b)) - dt; if (s.tm[kunci] > 0) return false; s.tm[kunci] = antara(a, b); return true; };
  const dariHalaman = (w) => { const d = globalThis.__isi?.(); return Array.isArray(d) ? d.find((x) => x.w === w)?.o : undefined; };
  // Objek 3D boleh menandai titik efeknya: o.userData.efek = [{ jenis: "uap" | "perangkat", lokal: [x, y, z], arah: [x, y, z] (normal layar, opsional) }].
  // Dipindai tiap 0,25 detik (titik objek bisa berganti mengikuti pose); tokoh memakai titik terdekat (dalam 1,2 m untuk uap, 1,6 m untuk perangkat) sebelum jatuh ke posisi tangan.
  const titikObjek = []; let pindaiBerikut = 0;
  const pindai = (waktu) => {
    if (waktu < pindaiBerikut) return; pindaiBerikut = waktu + 0.25; titikObjek.length = 0;
    scene.traverse((o) => { const d = o.userData?.efek; if (Array.isArray(d)) for (const t of d) titikObjek.push({ jenis: t.jenis, o, lokal: t.lokal, arah: t.arah }); });
  };
  const arahA = new THREE.Vector3(); // normal titik terpilih di dunia (nol bila objek tidak menyebutkan arah)
  const cariTitik = (jenis, w, hasil, maks = 1.2) => {
    w.g.getWorldPosition(v3); let jarak = maks, ada = false; arahA.set(0, 0, 0);
    for (const t of titikObjek) {
      if (t.jenis !== jenis) continue;
      t.o.updateWorldMatrix(true, false); v2.set(t.lokal[0], t.lokal[1], t.lokal[2]); t.o.localToWorld(v2);
      const d = Math.hypot(v2.x - v3.x, v2.z - v3.z); if (d < jarak) { jarak = d; hasil.copy(v2); ada = true; if (t.arah) arahA.set(t.arah[0], t.arah[1], t.arah[2]).transformDirection(t.o.matrixWorld); else arahA.set(0, 0, 0); }
    } return ada ? hasil : null;
  };
  const titikA = new THREE.Vector3();
  const tertunda = []; // { sisa, jalan } kejadian yang menunggu beberapa detik, dipanggil dari perbarui
  // papan pemilik dicari sekali; nilai geseran dibaca tiap bingkai karena pasangKedalaman mengubahnya (0,2 m dari depan,
  // turun sampai 0,04 m saat kamera di belakang tokoh yang duduk): uKedalaman.value aktif, userData.kedalaman nilai dasar
  const papanTokoh = new WeakMap();
  const kedalamanPapan = (w) => {
    if (!w) return 0;
    let m = papanTokoh.get(w); if (m === undefined) { m = w.g?.children.find((c) => c.isMesh && c.material?.map) ?? null; papanTokoh.set(w, m); }
    return m ? (m.userData.uKedalaman?.value ?? m.userData.kedalaman ?? 0) : 0;
  };
  const MENYENANDUNG = new Set(["sapu", "pel", "nampan", "lapMeja", "sketsa"]);

  return {
    // Transaksi sekali jalan (mis. bayar QRIS berhasil): koin, tagihan, dan tanda $ melayang dari HP pelanggan ke stand
    // dalam 0,8 detik, lalu tanda centang dan kilau di stand. dari dan ke adalah THREE.Vector3 di dunia.
    transaksi({ dari, ke, jenis = "qris" } = {}) {
      if (!dari || !ke) return;
      const dur = 0.8, gy = -1.6, a = dari.clone(), b = ke.clone();
      const n = jenis === "qris" ? 6 : 5;
      for (let i = 0; i < n; i++) {
        const tunda = i * 0.07, r = rnd(), nama = r < 0.4 ? "tagihan" : r < 0.7 ? "koin" : "dolar", ln = antara(-0.05, 0.05);
        tertunda.push({ sisa: tunda, jalan: () => {
          lahir(nama, { w: null, x: a.x + ln, y: a.y + 0.05, z: a.z, vx: (b.x - a.x) / dur, vz: (b.z - a.z) / dur, vy: ((b.y - a.y + 0.12) - 0.5 * gy * dur * dur) / dur, gy,
            s0: 0.16, s1: 0.2, umur: dur + 0.15, pop: 0.1, ayun: 0.4, fase: rnd() * PI2, freq: 9, putar0: antara(-0.3, 0.3), hilang: 0.25, muncul: 0.04 });
        } });
      }
      tertunda.push({ sisa: dur, jalan: () => {
        lahir("centang", { w: null, x: b.x, y: b.y + 0.22, z: b.z, vy: 0.12, s0: 0.1, s1: 0.3, umur: 1.0, pop: 0.25, hilang: 0.3, muncul: 0.04 });
        lahir("kilau", { w: null, x: b.x + 0.18, y: b.y + 0.3, z: b.z, s0: 0, s1: 0.24, umur: 0.7, pop: 0.35, vputar: 1.6, hilang: 0.5, muncul: 0.04 });
        lahir("kilau", { w: null, x: b.x - 0.16, y: b.y + 0.12, z: b.z, s0: 0, s1: 0.18, umur: 0.6, pop: 0.3, vputar: -1.4, hilang: 0.5, muncul: 0.04 });
      } });
    },
    perbarui(waktu, dt, kamera) {
      dt = Math.min(dt, 0.1);
      for (let i = tertunda.length - 1; i >= 0; i--) { const k = tertunda[i]; if ((k.sisa -= dt) <= 0) { tertunda.splice(i, 1); k.jalan(); } }
      kamera.updateMatrixWorld(); const e = kamera.matrixWorld.elements;
      kanan.set(e[0], e[1], e[2]); atas.set(e[4], e[5], e[6]); posKam.set(e[12], e[13], e[14]);
      aktif.clear(); pindai(waktu);
      for (const w of ambilTokoh()) {
        aktif.add(w); const k = w.keadaan(); if (!k) continue;
        const s = tokohInfo(w, waktu), akt = k.aktivitas, pose = k.pose ?? "";
        // -- efek kontinu: hanya selama aktivitasnya berjalan --
        if ((akt === "seduh" || akt === "giling") && due(s, "uap", dt, 0.55, 0.85) && (akt === "seduh" || cariTitik("uap", w, titikA))) { const di = cariTitik("uap", w, titikA); if (di) asap(w, di, 0.05); else { const T = w.titik(); if (T?.tanganKanan) asap(w, titikTangan(T), 0.12); } }
        else if (akt === "ngopi" || akt === "nongkrong") {
          // saat cangkir diangkat ke mulut (minumKopi, dudukMinum) atau diletakkan, tidak ada uap baru dan sisanya dipudarkan
          if (/pegangKopi/.test(pose)) { if (due(s, "uap", dt, 0.8, 1.2)) { const T = w.titik(); if (T?.tanganKanan) { const sisi = T.kepala && (T.tanganKanan.x - T.kepala.x) * kanan.x + (T.tanganKanan.z - T.kepala.z) * kanan.z < 0 ? -1 : 1; asap(w, T.tanganKanan, 0.06, false, 0.7, 4.5 * sisi, true); } } }
          else pudarkanUap(w);
        }
        if (akt === "gitar" && due(s, "not", dt, 0.6, 1.0)) { const T = w.titik(); if (T?.tanganKanan) not(w, T.tanganKanan, rnd() < 0.5 ? -1 : 1, T.kepala); }
        else if (MENYENANDUNG.has(akt) && due(s, "not", dt, 2.2, 3.6)) { const T = w.titik(); if (T?.kepala) not(w, T.kepala, 1, T.kepala); }
        if (akt === "hitung" && due(s, "hitung", dt, 0.6, 1.0)) { const T = w.titik(); if (T?.atasKepala) hitung(w, T.atasKepala); }
        if (pose.startsWith("siram") && due(s, "siram", dt, 0.18, 0.32)) { const T = w.titik(); if (T?.tanganKanan) siram(w, T.tanganKanan); }
        if (pose.startsWith("solder") && due(s, "solder", dt, 0.4, 0.65)) { const T = w.titik(); if (T?.tanganKanan) asap(w, T.tanganKanan, 0.08, true, 0.5); }
        if (k.jalan && k.ekspresi === "fokus" && k.mulut === "buka" && due(s, "lari", dt, 0.08, 0.16)) { // pola yang diset tokoh2d saat o.lari
          const T = w.titik(), o = dariHalaman(w);
          if (T?.leher) {
            if (o?.arah != null) v.set(Math.sin(o.arah), 0, Math.cos(o.arah)); else v.copy(kanan).negate(); // di belakang punggung
            let sx = v.dot(kanan), sy = v.dot(atas), geser = 0.56; // 0,3 dari leher ditambah setengah panjang garis, supaya ujungnya tidak menimpa badan
            if (Math.hypot(sx, sy) < 0.5) { const sisi = rnd() < 0.5 ? -1 : 1; v.copy(kanan).multiplyScalar(sisi); sx = sisi; sy = 0; geser = 0.78; } // lari searah garis pandang: garis keluar ke sisi
            garis(w, v2.set(T.leher.x + v.x * geser, T.leher.y - antara(0.15, 1.0), T.leher.z + v.z * geser), v, Math.atan2(sy, sx));
          }
        }
        // -- uang: beberapa lembar tiap 5,5 sampai 8,5 detik selama transaksi --
        const bayar = k.kondisi === "bayar" || akt === "bayar" || akt === "kasir" || dariHalaman(w)?.keadaan === "bayar";
        if (bayar) {
          if (waktu >= s.uangBerikut && s.uangSisa === 0) { s.uangSisa = 2 + Math.floor(rnd() * 2); s.uangTunda = 0; s.uangBerikut = waktu + antara(5.5, 8.5); }
          if (s.uangSisa > 0 && (s.uangTunda -= dt) <= 0) { const T = w.titik(); if (T?.leher || T?.tanganKanan) uang(w, T); s.uangSisa--; s.uangTunda = 0.28; }
        } else s.uangSisa = 0;
        if (LANGSUNG.has(akt)) { const T = w.titik(); if (T) langsung(w, s, T, waktu, dt); }
        cobaIkon(w, s, k, waktu);
      }
      // -- gerakkan partikel --
      ikonAktif = 0;
      for (const p of kolam) {
        if (!p.hidup) continue;
        p.t += dt; const u = p.t / p.umur;
        if (p.pudar) { p.padam -= dt / 0.3; if (p.padam <= 0) { mati(p); continue; } }
        if (u >= 1 || (p.w && !aktif.has(p.w))) { mati(p); continue; }
        if (p.ikut) {
          const T = p.w.titik(); if (!T?.atasKepala) { mati(p); continue; }
          v.copy(T.atasKepala).addScaledVector(kanan, p.sx).addScaledVector(atas, p.dy + p.naik * ease(u)); // sx dan dy di sumbu layar
        } else { posisi(p, null, v); if (p.goyang) v.addScaledVector(kanan, Math.sin(p.fase + p.freq * p.t) * p.goyang * Math.min(1, p.t * 3)); }
        // Ikut geseran papan pemiliknya ke kamera (pasangKedalaman di objek3d.js menggeser papan sepanjang garis pandang
        // lewat shader), lalu 4 cm lagi mendatar: cukup untuk lepas dari papan pemilik yang sejajar, tetapi tokoh atau
        // benda yang berdiri di depan tetap menutupinya (uji kedalaman nyala).
        const kd = kedalamanPapan(p.w); if (kd) { const d = v.distanceTo(posKam); v.lerp(posKam, Math.min(0.5, kd / Math.max(d, 1e-3))); }
        v3.set(posKam.x - v.x, 0, posKam.z - v.z); const jauh = Math.max(v3.length(), 1e-3); v.addScaledVector(v3, GESER_KAMERA / jauh);
        const sp = p.sp; sp.position.copy(v);
        let ukuran = p.s0 + (p.s1 - p.s0) * ease(u);
        if (p.pop && p.t < p.pop) ukuran *= Math.max(0.01, mundur(p.t / p.pop));
        if (p.denyut) ukuran *= 1 + p.denyut * Math.sin(p.t * 16) * Math.max(0, 1 - p.t / 0.8);
        sp.scale.set(ukuran * p.aspek, ukuran, 1);
        sp.rotation.set(0, Math.atan2(v3.x, v3.z), p.putar0 + p.vputar * p.t + (p.ayun ? p.ayun * Math.sin(p.fase + p.freq * p.t) : 0));
        sp.material.opacity = p.padam * p.alpha * Math.min(1, p.t / Math.max(p.muncul, 1e-3)) * (u > 1 - p.hilang ? (1 - u) / p.hilang : 1);
        if (p.ikon) ikonAktif++;
      }
    },
    bersihkan() { tertunda.length = 0; for (const p of kolam) mati(p); },
  };
}
