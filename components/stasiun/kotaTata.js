// Tata kota babak luar kantor (F4) sebagai data murni: jalan berhierarki, sungai, blok, lot, gedung,
// pohon, tol, graf jalan, jalur mobil, dan jalur aliran data ke kantor. Tanpa three.js dan tanpa
// Math.random: semua acak lewat hash(a, b) dari kotaGeo.js, jadi seed sama memberi kota sama.
// Koordinat bidang [x, z] sama dengan lantai kantor (kantor di 0,0; fasad jendela di z = 4; jalan
// depan kantor di z = 15). kota.js menerjemahkannya jadi kotak, pita, dan pohon; tes memeriksanya di
// tests/stasiun-kota-tata.test.mjs.
//
// Urutan membangun mengikuti riset layout kota (docs/decisions/0033): sungai dulu, lalu jalan
// berkelas yang memotong atau menyeberanginya (jembatan hanya di kolektor dan arteri), satu arteri
// diagonal memecah kisi, blok = sel di antara jalan, lot = jalur sedalam 14 sampai 26 m di tepi
// blok (jadi tiap lot punya muka jalan, halaman dalamnya taman), tinggi gedung turun eksponensial dari
// pusat kota (Liotta dkk. 2021), dan kantor jadi landmark: gedung rendah di sekitarnya, atap merah.

import { hash, jarakKotakRuas, jarakKotakGaris, jarakTitikRuas, potongRuas, kotakIrisan } from "./kotaGeo.js";

export const TINGGI_LANTAI = 3.6;
// Lebar jalan (m) dan tinggi pitanya (previs; tiap kelas 0,15 di atas yang lebih kecil supaya
// perpotongan tidak berkedip). M = jalur masuk kantor.
export const KELAS = { L: { lebar: 11, y: 0.4 }, K: { lebar: 16, y: 0.55 }, A: { lebar: 28, y: 0.7 }, M: { lebar: 6, y: 0.85 } };
export const SUNGAI = { lebar: 60, sempadan: 5.5, z0: -700, z1: 1000 };
export const sungaiX = (z) => 132 + 12 * Math.sin(z / 220) + 5 * Math.sin(z / 70 + 1);

// Garis jalan kisi: [koordinat, kelas]. Jalan depan kantor (z = 15, kolektor) dipakai naskah.js.
const GZ = [[-440, "K"], [-335, "L"], [-205, "A"], [-125, "L"], [-54.5, "L"], [20, "K"], [100, "L"], [215, "L"], [340, "K"]];
const GX = [[-500, "K"], [-405, "L"], [-205, "K"], [-81.5, "L"], [65, "A"], [199, "A"], [285, "L"], [355, "K"]];
const [X0, X1, Z0, Z1] = [GX[0][0], GX.at(-1)[0], GZ[0][0], GZ.at(-1)[0]];
const DIAG = [[-500, 40], [-42, -440]];
const PINTU = [0, 9];
export const KOTA_RECT = { x0: X0, x1: X1, z0: Z0, z1: Z1 };
// Tapak kampus studio klien (podium lantai.js, ADR 0040) dan tinggi landmark-nya di atas trotoar: 7,8 m
// dari atas podium, trotoar di -2,2.
export const KANTOR_TAPAK = { x0: -26, x1: 51, z0: -48.5, z1: 10 };
export const KANTOR_TINGGI = 2 * TINGGI_LANTAI + 0.6 - (1.4 - TINGGI_LANTAI);
const PUSAT = [-270, -200];
const RADIUS = 450;
const RADIUS_KANTOR = 144;
const BATAS_KANTOR = 8;
// Pelataran kampus: podium sampai tepi blok depan (lot dan pohon halaman di sana dibuang). Plaza kampus
// digambar lantai.js di atas podium.
const RESERVASI = [{ x0: KANTOR_TAPAK.x0, x1: KANTOR_TAPAK.x1, z0: KANTOR_TAPAK.z0, z1: 12 }];
export const PLAZA = { x0: -3, x1: 27, z0: -32, z1: -2 };
const TAMAN = new Set(["3,5", "5,3", "2,3", "1,5"]);

const SUNGAI_TITIK = Array.from({ length: (SUNGAI.z1 - SUNGAI.z0) / 20 + 1 }, (_, i) => [sungaiX(SUNGAI.z0 + i * 20), SUNGAI.z0 + i * 20]);
// Sungai yang digambar menerus sampai kabut: sampai z0/z1 lagi per 20 m (data tata kota), di luarnya per 100 m sampai
// SUNGAI_LUAS. Dulu air berhenti lurus di z0 dan z1 di tengah rumput, "sungai tiba-tiba terputus". Hanya untuk gambar
// dan untuk menjauhkan rumah dan pohon pinggiran dari air; tata kota (jalan, lot) memakai SUNGAI_TITIK.
export const SUNGAI_LUAS = { z0: -3200, z1: 3400 };
const SUNGAI_TITIK_LUAS = (() => {
  const luar = (dari, ke) => {
    const hasil = [];
    for (let z = dari; z < ke - 1e-6; z += 100) hasil.push([sungaiX(z), z]);
    return hasil;
  };
  return [...luar(SUNGAI_LUAS.z0, SUNGAI.z0), ...SUNGAI_TITIK, ...luar(SUNGAI.z1 + 100, SUNGAI_LUAS.z1 + 1)];
})();
// Pinggiran: dalam 70 m dari sungai. Di luar rentang data (z0..z1) sungaiX nyaris lurus, jadi selisih x cukup sebagai jarak.
const diAtasSungai = (x, z) => (z < SUNGAI.z0 || z > SUNGAI.z1 ? Math.abs(x - sungaiX(z)) < 70 : jarakSungai([x, z]) < 70);
const TOL = { lebar: 34, y: 15, titik: [[-1500, 540], [-700, 470], [-300, 415], [100, 405], [350, 440], [800, 560], [1500, 760]] };
const jarakSungai = (p) => {
  let d = Infinity;
  for (let i = 0; i + 1 < SUNGAI_TITIK.length; i++) d = Math.min(d, jarakTitikRuas(p, SUNGAI_TITIK[i], SUNGAI_TITIK[i + 1]));
  return d;
};
export const jarakTol = (p) => {
  let d = Infinity;
  for (let i = 0; i + 1 < TOL.titik.length; i++) d = Math.min(d, jarakTitikRuas(p, TOL.titik[i], TOL.titik[i + 1]));
  return d;
};

// Bagi panjang len jadi jalur selebar sekitar 20 m (bobot acak 0,75 sampai 1,25).
function bagi(len, id) {
  if (len < 10) return [];
  const n = Math.max(1, Math.round(len / 20));
  const w = Array.from({ length: n }, (_, k) => 0.75 + 0.5 * hash(id, k + 11));
  const s = w.reduce((a, b) => a + b, 0);
  let at = 0;
  return w.map((v) => [at, (at += (v / s) * len)]).map(([a, b]) => [a, b]);
}

// Komposisi satu gedung dari tinggi yang diminta. Rumah rendah berlantai 2,8 m (satu atau dua) dengan
// atap limas 2,4 m; yang lebih tinggi berlantai 3,6 m, dan di atas sembilan lantai diberi mahkota.
function komposisi(h, id) {
  if (h <= 8.1) {
    const n = h < 5.4 ? 1 : 2;
    const atap = hash(id, 9) < 0.65 ? 2.4 : 0;
    return { tipe: atap ? "rumah" : "ruko", badan: n * 2.8, atap, mahkota: 0, h: n * 2.8 + atap };
  }
  const lantai = Math.max(3, Math.round(h / TINGGI_LANTAI));
  const mahkota = lantai >= 9 ? Math.max(1, Math.round(lantai * 0.18)) * TINGGI_LANTAI : 0;
  return { tipe: lantai >= 9 ? "menara" : "gedung", badan: lantai * TINGGI_LANTAI, atap: 0, mahkota, h: lantai * TINGGI_LANTAI + mahkota };
}

function tinggiLot(cx, cz, id) {
  const d = Math.hypot(cx - PUSAT[0], cz - PUSAT[1]);
  let h = 4 + 104 * Math.exp(-d / 170) * (0.7 + 0.6 * hash(id, 3));
  const dk = Math.hypot(cx, cz);
  const batas = BATAS_KANTOR + Math.max(0, dk - RADIUS_KANTOR) * 0.35;
  if (h > batas) h = batas * (dk <= RADIUS_KANTOR ? 0.62 + 0.38 * hash(id, 4) : 1);
  return h;
}

export function buatTata() {
  // ---- Jalan ----------------------------------------------------------------------------------
  const jalan = [];
  const tambah = (a, b, kelas, lain = {}) => jalan.push({ a, b, kelas, lebar: KELAS[kelas].lebar, ...lain });
  const [XW, XE] = [GX[4][0], GX[5][0]];
  for (const [z, k] of GZ) {
    if (k === "L") {
      tambah([X0, z], [XW, z], "L");
      tambah([XE, z], [X1, z], "L");
    } else tambah([X0, z], [X1, z], k, { jembatan: { x0: sungaiX(z) - SUNGAI.lebar / 2 - 6, x1: sungaiX(z) + SUNGAI.lebar / 2 + 6 } });
  }
  for (const [x, k] of GX) tambah([x, Z0], [x, Z1], k);
  tambah(DIAG[0], DIAG[1], "A", { diagonal: true });
  tambah([PINTU[0], GZ[5][0]], PINTU, "M", { pintu: true });

  // ---- Sel kisi menjadi blok -----------------------------------------------------------------
  const blok = [];
  const sel = {};
  for (let i = 0; i + 1 < GX.length; i++) for (let j = 0; j + 1 < GZ.length; j++) {
    const [xa, ca] = GX[i];
    const [xb, cb] = GX[i + 1];
    const [za, da] = GZ[j];
    const [zb, db] = GZ[j + 1];
    const r = { x0: xa + KELAS[ca].lebar / 2, x1: xb - KELAS[cb].lebar / 2, z0: za + KELAS[da].lebar / 2, z1: zb - KELAS[db].lebar / 2, i, j };
    r.jenis = i === 4 ? "sungai" : TAMAN.has(`${i},${j}`) ? "taman" : jarakKotakRuas(r, DIAG[0], DIAG[1]) < KELAS.A.lebar / 2 ? "diagonal" : "blok";
    sel[`${i},${j}`] = blok.length;
    blok.push(r);
  }
  const blokKantor = blok.findIndex((b) => b.x0 < 0 && b.x1 > 0 && b.z0 < 0 && b.z1 > 0);

  // ---- Lot dan gedung ------------------------------------------------------------------------
  const lot = [];
  const bangunan = [];
  const taman = [];
  const halaman = [];
  const pad = [];
  const pohon = [];
  const tanam = (r, langkah, id, mulaiZ = -Infinity) => {
    for (let x = r.x0 + 4; x < r.x1 - 3; x += langkah) for (let z = r.z0 + 4; z < r.z1 - 3; z += langkah) {
      const k = Math.round(x * 7 + z * 13);
      const [px, pz] = [x + (hash(id, k) - 0.5) * langkah * 0.8, z + (hash(id, k + 1) - 0.5) * langkah * 0.8];
      if (pz < mulaiZ || hash(id, k + 2) < 0.15) continue;
      pohon.push([px, pz, 8 + 4 * hash(id, k + 3)]);
    }
  };
  blok.forEach((b, bi) => {
    if (b.jenis === "sungai") return;
    const id = b.i * 16 + b.j;
    const [w, h] = [b.x1 - b.x0, b.z1 - b.z0];
    if (b.jenis === "taman") {
      pad.push({ ...b, warna: "hijau" });
      taman.push(b);
      // Taman di seberang jendela kantor: separuh depannya lapang supaya kamera yang keluar jendela
      // memandang jalan dan mobil, bukan tajuk pohon (lembar kontak F4).
      tanam(b, b.z0 < 40 && b.z1 > 40 ? 10 : 12, id, b.z0 < 40 && b.z1 > 40 ? b.z0 + 27 : -Infinity); // 27 m: tajuk terlebar 6 m, jadi 21 m depan tetap lapang
      return;
    }
    if (b.jenis === "blok") pad.push({ ...b, warna: "putih" });
    const d = Math.min(26, Math.max(14, 0.36 * Math.min(w, h)));
    const sisi = [
      ["U", { x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z0 + d }],
      ["S", { x0: b.x0, x1: b.x1, z0: b.z1 - d, z1: b.z1 }],
    ];
    if (h >= 2 * d + 10) sisi.push(["B", { x0: b.x0, x1: b.x0 + d, z0: b.z0 + d, z1: b.z1 - d }], ["T", { x0: b.x1 - d, x1: b.x1, z0: b.z0 + d, z1: b.z1 - d }]);
    for (const [s, kotak] of sisi) {
      const mendatar = s === "U" || s === "S";
      bagi(mendatar ? kotak.x1 - kotak.x0 : kotak.z1 - kotak.z0, id * 8 + "USBT".indexOf(s)).forEach(([a, c], n) => {
        const l = mendatar ? { x0: kotak.x0 + a, x1: kotak.x0 + c, z0: kotak.z0, z1: kotak.z1 } : { x0: kotak.x0, x1: kotak.x1, z0: kotak.z0 + a, z1: kotak.z0 + c };
        const lid = (id * 4 + "USBT".indexOf(s)) * 64 + n;
        if (b.jenis === "diagonal" && jarakKotakRuas(l, DIAG[0], DIAG[1]) < KELAS.A.lebar / 2 + 1) return;
        if (RESERVASI.some((r) => kotakIrisan(l, r))) return;
        if (jarakKotakGaris(l, SUNGAI_TITIK) < SUNGAI.lebar / 2 + SUNGAI.sempadan + 2) return;
        const pusat = [(l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2];
        l.blok = bi;
        l.sisi = s;
        if (b.jenis === "diagonal") pad.push({ ...l, warna: "putih" });
        if (hash(lid, 1) < 0.08 && Math.hypot(...pusat) > RADIUS_KANTOR) {
          l.jenis = "taman";
          taman.push(l);
          pad.push({ ...l, warna: "hijau" });
          lot.push(l);
          for (let n = 0; n < 2; n++) pohon.push([l.x0 + (l.x1 - l.x0) * (0.3 + 0.4 * n), pusat[1], 9 + 3 * hash(lid, 20 + n)]);
          return;
        }
        l.jenis = "bangunan";
        const [sam1, sam2, dep, bel] = [1.6 + 0.8 * hash(lid, 5), 1.6 + 0.8 * hash(lid, 6), 1.8, 2 + 3 * hash(lid, 7)];
        const tp = {
          U: { x0: l.x0 + sam1, x1: l.x1 - sam2, z0: l.z0 + dep, z1: l.z1 - bel },
          S: { x0: l.x0 + sam1, x1: l.x1 - sam2, z0: l.z0 + bel, z1: l.z1 - dep },
          B: { x0: l.x0 + dep, x1: l.x1 - bel, z0: l.z0 + sam1, z1: l.z1 - sam2 },
          T: { x0: l.x0 + bel, x1: l.x1 - dep, z0: l.z0 + sam1, z1: l.z1 - sam2 },
        }[s];
        const komp = komposisi(tinggiLot(pusat[0], pusat[1], lid), lid);
        bangunan.push({ ...tp, lot: lot.length, blok: bi, w: Math.floor(hash(lid, 2) * 6), ...komp });
        lot.push(l);
      });
    }
    const dalam = { x0: b.x0 + d, x1: b.x1 - d, z0: b.z0 + d, z1: b.z1 - d };
    if (dalam.x1 - dalam.x0 >= 12 && dalam.z1 - dalam.z0 >= 12) {
      halaman.push(dalam);
      tanam(dalam, 15, id + 500);
      // pohon halaman yang tajuknya masuk pelataran kampus dibuang
      for (let k = pohon.length - 1; k >= 0; k--) {
        const [px, pz, d] = pohon[k];
        if (RESERVASI.some((r) => px > r.x0 - d / 2 && px < r.x1 + d / 2 && pz > r.z0 - d / 2 && pz < r.z1 + d / 2)) pohon.splice(k, 1);
      }
    }
  });

  // ---- Graf jalan -----------------------------------------------------------------------------
  const simpul = [];
  const kunci = new Map();
  const nomor = (p) => {
    const k = `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)}`;
    if (!kunci.has(k)) {
      kunci.set(k, simpul.length);
      simpul.push([Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
    }
    return kunci.get(k);
  };
  const sisiGraf = [];
  jalan.forEach((r, ri) => {
    const ts = [0, 1];
    jalan.forEach((s, si) => {
      if (si === ri) return;
      const h = potongRuas(r.a, r.b, s.a, s.b);
      if (h) ts.push(h.t);
    });
    ts.sort((p, q) => p - q);
    for (let k = 0; k + 1 < ts.length; k++) {
      if (ts[k + 1] - ts[k] < 1e-6) continue;
      const [p, q] = [ts[k], ts[k + 1]].map((t) => [r.a[0] + (r.b[0] - r.a[0]) * t, r.a[1] + (r.b[1] - r.a[1]) * t]);
      const [u, v] = [nomor(p), nomor(q)];
      if (u !== v) sisiGraf.push([u, v, Math.hypot(q[0] - p[0], q[1] - p[1]), ri]);
    }
  });
  const graf = { simpul, sisi: sisiGraf };

  // Jalur aliran data: Dijkstra dari pintu kantor ke simpul terjauh di tiap sektor sudut.
  const tetangga = simpul.map(() => []);
  for (const [u, v, l] of sisiGraf) {
    tetangga[u].push([v, l]);
    tetangga[v].push([u, l]);
  }
  const awal = nomor(PINTU);
  const jarak = simpul.map(() => Infinity);
  const induk = simpul.map(() => -1);
  const selesai = simpul.map(() => false);
  jarak[awal] = 0;
  for (;;) {
    let u = -1;
    simpul.forEach((_, i) => { if (!selesai[i] && jarak[i] < Infinity && (u < 0 || jarak[i] < jarak[u])) u = i; });
    if (u < 0) break;
    selesai[u] = true;
    for (const [v, l] of tetangga[u]) if (jarak[u] + l < jarak[v]) [jarak[v], induk[v]] = [jarak[u] + l, u];
  }
  const rute = [];
  const SEKTOR = 16;
  for (let s = 0; s < SEKTOR; s++) {
    let terbaik = -1;
    simpul.forEach((p, i) => {
      const sdt = Math.atan2(p[1] - PINTU[1], p[0] - PINTU[0]);
      const idx = Math.floor((((sdt + Math.PI) / (2 * Math.PI)) * SEKTOR) % SEKTOR);
      const d = Math.hypot(p[0] - PINTU[0], p[1] - PINTU[1]);
      if (idx === s && d > 250 && d < 640 && jarak[i] < Infinity && (terbaik < 0 || d > Math.hypot(simpul[terbaik][0] - PINTU[0], simpul[terbaik][1] - PINTU[1]))) terbaik = i;
    });
    if (terbaik < 0) continue;
    const titik = [];
    for (let n = terbaik; n >= 0; n = induk[n]) titik.push(simpul[n]);
    let panjang = 0;
    for (let k = 0; k + 1 < titik.length; k++) panjang += Math.hypot(titik[k + 1][0] - titik[k][0], titik[k + 1][1] - titik[k][1]);
    rute.push({ titik, panjang });
  }

  // ---- Jalur mobil: lingkaran keliling satu sampai empat blok yang semua tepinya jalan ------
  const sahLoop = (i, j) => ["blok", "taman"].includes(blok[sel[`${i},${j}`]]?.jenis);
  const calon = [];
  for (let i = 0; i + 1 < GX.length; i++) for (let j = 0; j + 1 < GZ.length; j++) for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const [i2, j2] = [i + di, j + dj];
    let sah = true;
    for (let a = i; a <= i2; a++) for (let c = j; c <= j2; c++) if (!sahLoop(a, c)) sah = false;
    if (sah) calon.push([i, i2, j, j2]);
  }
  const loopTerpilih = calon.map((c) => [hash(c[0] * 131 + c[2] * 17 + c[1] * 5 + c[3], 77), c]).sort((p, q) => p[0] - q[0]).slice(0, 18).map(([, c]) => c);
  const loop = loopTerpilih.map(([i, i2, j, j2], n) => buatLoop(GX[i][0], GX[i2 + 1][0], GZ[j][0], GZ[j2 + 1][0], n));

  // ---- Persimpangan berlampu ---------------------------------------------------------------------
  // Tiap titik temu garis kisi: lebar jalan sumbu x (wx, jalan di garis z) dan sumbu z (wz), fase lampu sendiri
  // (offset detik), dan lengan yang benar-benar ada (jalan kolektor dan arteri menyeberangi sungai, jalan lokal berhenti di tepinya).
  const simpangan = [];
  GX.forEach(([x, kx], i) => GZ.forEach(([z, kz], j) => {
    const lokal = kz === "L";
    simpangan.push({
      i, j, x, z, wx: KELAS[kz].lebar, wz: KELAS[kx].lebar, offset: hash(i * 31 + j, 55) * 36,
      diag: jarakTitikRuas([x, z], DIAG[0], DIAG[1]) < KELAS.A.lebar / 2 + 12,
      lengan: { barat: x > X0 && (!lokal || x <= XW || x > XE), timur: x < X1 && (!lokal || x < XW || x >= XE), utara: z > Z0, selatan: z < Z1 },
    });
  }));

  // ---- Pinggiran dan tol -----------------------------------------------------------------------
  const rumahPinggir = [];
  const dalamKota = (x, z) => x > X0 - 30 && x < X1 + 30 && z > Z0 - 30 && z < Z1 + 30;
  for (let i = 0; i < 520; i++) {
    const a = hash(i, 100) * Math.PI * 2;
    const r = 330 + Math.pow(hash(i, 101), 1.5) * 1250;
    const [x, z] = [-72 + Math.cos(a) * r * 1.15, -50 + Math.sin(a) * r];
    if (dalamKota(x, z) || diAtasSungai(x, z) || jarakTol([x, z]) < 55) continue;
    if (hash(i, 102) < 0.4) rumahPinggir.push([x, z, 12, 6, 10, i % 6]);
    else {
      const n = 3 + Math.floor(hash(i, 103) * 5);
      for (let k = 0; k < n; k++) pohon.push([x + (hash(i, 104 + k) - 0.5) * 40, z + (hash(i, 120 + k) - 0.5) * 40, 12]);
    }
  }
  const tiang = [];
  for (let s = 0; s + 1 < TOL.titik.length; s++) {
    const [a, b] = [TOL.titik[s], TOL.titik[s + 1]];
    const n = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 40);
    for (let k = 0; k < n; k++) {
      const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      if (Math.abs(p[0]) < 1200 && jarakSungai(p) > SUNGAI.lebar / 2 + 12) tiang.push(p);
    }
  }

  return {
    rect: KOTA_RECT, pusat: PUSAT, radius: RADIUS, radiusKantor: RADIUS_KANTOR, jalan, sungai: { titik: SUNGAI_TITIK, ...SUNGAI }, sungaiLuas: SUNGAI_TITIK_LUAS, blok, lot, bangunan, taman, halaman, pad, pohon,
    graf, rute, loop, simpangan, rumahPinggir, tol: { ...TOL, tiang },
    kantor: { tapak: KANTOR_TAPAK, tinggi: KANTOR_TINGGI, blok: blokKantor, pintu: PINTU, plaza: PLAZA },
  };
}

// Lingkaran mobil di sekeliling persegi garis tengah jalan [xa, xb] x [za, zb], masuk 3 m ke dalam,
// sudutnya dibulatkan jari-jari 5 m, searah jarum jam dari atas (lajur kanan). Tabel waktu
// memperlambat mobil di tikungan (45 persen di tengah busur, kembali penuh 20 m sesudahnya).
function buatLoop(xa, xb, za, zb, id) {
  // dua lajur menurut nomor lingkaran: lingkaran yang berbagi ruas jalan tidak menumpuk di lajur yang sama
  const [l, rc] = [id % 2 ? 4 : 2.6, 5];
  const [x0, x1, z0, z1] = [xa + l, xb - l, za + l, zb - l];
  const titik = [];
  const tengahBusur = [];
  const busur = (cx, cz, a0) => {
    for (let k = 0; k <= 8; k++) titik.push([cx + rc * Math.cos(a0 + (k / 8) * (Math.PI / 2)), cz + rc * Math.sin(a0 + (k / 8) * (Math.PI / 2))]);
    tengahBusur.push(titik.length - 5);
  };
  busur(x1 - rc, z0 + rc, -Math.PI / 2);
  busur(x1 - rc, z1 - rc, 0);
  busur(x0 + rc, z1 - rc, Math.PI / 2);
  busur(x0 + rc, z0 + rc, Math.PI);
  titik.push(titik[0]);
  const kum = [0];
  for (let k = 0; k + 1 < titik.length; k++) kum.push(kum[k] + Math.hypot(titik[k + 1][0] - titik[k][0], titik[k + 1][1] - titik[k][1]));
  const panjang = kum.at(-1);
  const sTikung = tengahBusur.map((k) => kum[k]);
  const N = 240;
  const waktu = new Float64Array(N + 1);
  for (let k = 0; k < N; k++) {
    const s = ((k + 0.5) * panjang) / N;
    const lambat = Math.max(...sTikung.map((c) => Math.max(0, 1 - Math.min(Math.abs(s - c), panjang - Math.abs(s - c)) / 20)));
    waktu[k + 1] = waktu[k] + panjang / N / (1 - 0.55 * lambat);
  }
  return { id, titik, kum, panjang, waktu, kecepatan: 22 + 10 * hash(id, 41), rect: { xa, xb, za, zb, l, rc }, sTikung };
}
