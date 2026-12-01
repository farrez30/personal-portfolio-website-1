// Kota di luar gedung kantor cerita v5 (F4, babak ramai) sebagai data: pad blok, gedung, rumah beratap,
// pohon, jalan berkelas, sungai berjembatan, tol layang, lalu lintas, dan aliran data ke kantor.
// Tanpa three.js supaya jalur keluar jendela dan bidikan kota bisa dites di Node
// (tests/stasiun-kota.test.mjs, stasiun-kota-tata.test.mjs); kota3d.js mengubahnya jadi satu mesh
// gabungan plus dua InstancedMesh (mobil dan denyut data).
//
// Tata letaknya dibuat kotaTata.js (sungai, jalan berhierarki, blok, lot, tinggi gedung, jalur mobil
// dan jalur data); berkas ini menerjemahkannya ke benda berwarna dan memegang API yang dipakai
// lantai.js, naskah.js, adegan.js, dan tes jalur kamera (JALAN_DEPAN, ATAP_KLIEN, POSE_KOTA,
// kulitGedung, batasKota). Keputusan dan alasannya: docs/decisions/0033.
//
// Koordinat sama dengan lantai.js: lantai kantor di y = 0 (lantai 2 gedung), pusat gedung di x = 0,
// z = 0, fasad jendela di z = 4. Tanah di y = -3,6; aspal di -3,2 sampai -2,9; atas trotoar blok di -2,2.

import { W } from "./lantai.js";
import { buatTata, KELAS, KANTOR_TAPAK, PLAZA, SUNGAI, sungaiX, jarakTol, TINGGI_LANTAI } from "./kotaTata.js";
import { hash } from "./kotaGeo.js";

export { TINGGI_LANTAI };
// Garis tengah jalan di depan fasad (kolektor 16 m) dan tinggi pitanya; naskah.js menaikkan kamera
// di atasnya (TITIK_JENDELA, z = 15).
export const JALAN_DEPAN = { z: 15, lebar: KELAS.K.lebar, y: 0.4 - TINGGI_LANTAI };
// Tinggi atas trotoar blok (pad setebal 1 m di atas tanah).
export const TANAH = 1.4 - TINGGI_LANTAI;

// Palet terang (PALET previs): warna clay ke warna look-dev.
const P = {
  biru: 0xa9c4ec,
  hijau: 0xb9dcb0,
  ungu: 0xcdb8e8,
  putih: 0xfffaf0,
  kayu: 0xf2d49b,
  kulit: 0xe6cfae,
  pasir: 0xd8cdbb,
  sawah: 0xcfe3b0,
  trotoar: 0xe8dcc4,
  batang: 0xb08f72, // kayu pucat: batang ungu terbaca sebagai tiang, bukan pohon
};
const WARNA_GEDUNG = [P.biru, P.hijau, P.hijau, P.ungu, P.putih, P.kayu];
// Merah hanya untuk kantor (aksen persisten); mobil memakai pastel lain.
export const WARNA_MOBIL = [0xf6c76b, 0xa9c4ec, 0xf2d49b, 0xfffaf0, 0xb9dcb0, 0xcdb8e8];
// Jalan berona hangat: biru hanya untuk air (OSM dan semua peta yang diperiksa), jadi aspal abu hangat
// dan tol salmon bertepi terang.
export const WARNA_JALAN = { L: 0x8a7f7a, K: 0x756a66, A: 0x5f5552, M: 0xf6e3b8, tol: 0xe2a08c, tolTepi: 0xfff1dc, kabel: 0xf7d9a0 };
export const WARNA_AIR = P.biru;

// ---- Gedung klien ------------------------------------------------------------------------------
// Kulit luar gedung tiga lantai (40 x 8 m, previs): lantai 2 berisi lantai kantor dari lantai.js
// (dinding samping, ambang, kusen, dan kaca jendelanya sudah di sana). `bawah` selalu ada; `atas`
// (pelat di atas kantor, lantai 3, atap) hanya tampak setelah kamera keluar jendela, karena crane
// F3 membuka lantai kantor dari atas seperti rumah boneka. Format benda sama dengan lantai.js.
const kotak = (w, h, d, warna, x, y, z) => ({ bentuk: "kotak", ukuran: [w, h, d], warna, bevel: 0, bayang: false, bahan: "toon", m: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1] });
export function kulitGedung() {
  const [GW, GD, L] = [40, 8, TINGGI_LANTAI];
  const bawah = [
    kotak(GW, 0.3, GD, P.putih, 0, -0.15, 0),
    kotak(GW, L, 0.3, W.merah, 0, -L / 2, GD / 2),
    kotak(GW, L, 0.3, P.putih, 0, -L / 2, -GD / 2),
    kotak(0.3, L, GD, P.putih, -GW / 2, -L / 2, 0),
    kotak(0.3, L, GD, P.putih, GW / 2, -L / 2, 0),
  ];
  const atas = [
    kotak(GW, 0.3, GD, P.putih, 0, L - 0.15, 0),
    kotak(GW, L, 0.3, W.merah, 0, L * 1.5, GD / 2),
    kotak(GW, L + 0.3, 0.3, P.putih, 0, L * 1.5 - 0.15, -GD / 2),
    kotak(0.3, L + 0.3, GD, P.putih, -GW / 2, L * 1.5 - 0.15, 0),
    kotak(0.3, L + 0.3, GD, P.putih, GW / 2, L * 1.5 - 0.15, 0),
    // atap merah: dari bidikan kota gedung klien terbaca di antara gedung pastel, lalu jadi titik
    // merah saat serah terima ke peta (F5)
    kotak(GW + 1, 0.6, GD + 1, W.merah, 0, L * 2 + 0.3, 0),
    // siluet khas di atap (landmark): rumah mesin pastel dan tiang suar beramber, di sisi samping
    // supaya titik merah di tengah atap tetap bersih saat kamera tegak di atasnya
    kotak(9, 2.4, 3.6, P.putih, -12, L * 2 + 0.6 + 1.2, -1),
    kotak(0.8, 6, 0.8, W.merah, 14, L * 2 + 0.6 + 3, -1),
    kotak(1.8, 1.8, 1.8, W.amber, 14, L * 2 + 0.6 + 6.9, -1),
  ];
  return { bawah, atas };
}

// Pusat atas atap merah gedung klien: dari atas kota inilah titik merah yang jadi Jakarta di peta.
export const ATAP_KLIEN = { pusat: [0, TINGGI_LANTAI * 2 + 0.6, 0], lebar: 41, dalam: 9 };

// ---- Pose kamera babak ramai ----------------------------------------------------------------
// Bidikan kota previs (ADEGAN.kota, kamera: true) relatif ke gedung klien.
export const POSE_KOTA = {
  posisi: [330, 360 - TINGGI_LANTAI, 470],
  lihat: [-40, 20 - TINGGI_LANTAI, 0],
  fov: 38,
  tegak: { posisi: [300, 520 - TINGGI_LANTAI, 460], lihat: [-40, 20 - TINGGI_LANTAI, 0], fov: 52 },
};

// ---- Penyusunan ------------------------------------------------------------------------------
// Hasil di koordinat lantai kantor:
//   kotak: [x, y, z, sx, sy, sz, warna] kotak tegak (pusat dan ukuran penuh)
//   atap:  limas empat sisi, sama formatnya (alas sx x sz, tinggi sy)
//   pohon: bola, [x, y, z, diameter, warna]
//   petak: tanah datar [x, z, w, d, warna]; yang pertama seluas cakrawala
//   pita:  jalan, sungai, tol, dan kabel data sebagai pita datar { titik: [[x, z]], lebar, y, warna }
//   tata:  data murni dari kotaTata.js (jalan, blok, lot, gedung, graf, jalur)
let cache = null;
export function susunKota() {
  if (cache) return cache;
  const tata = buatTata();
  const k = { kotak: [], atap: [], pohon: [], petak: [], pita: [], tata };
  const kot = (x, y, z, sx, sy, sz, w) => k.kotak.push([x, y, z, sx, sy, sz, w]);
  const y0 = TANAH;
  const pohon = (x, z, d) => {
    const batang = 5 + 0.25 * d;
    kot(x, y0 + batang / 2, z, 2, batang, 2, P.batang);
    k.pohon.push([x, y0 + batang + 0.2 * d, z, d, P.hijau]);
  };

  // tanah: sawah dan ladang sampai cakrawala, tanah kota beralas trotoar
  const { x0, x1, z0, z1 } = tata.rect;
  k.petak.push([-72, -50, 6000, 6000, P.sawah]);
  k.petak.push([(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 + 30, z1 - z0 + 30, P.trotoar]);
  for (let i = 0; i < 380; i++) {
    const [x, z] = [-72 + (hash(i, 1) - 0.5) * 6000, -50 + (hash(i, 2) - 0.5) * 6000];
    const [w, d] = [40 + hash(i, 3) * 90, 30 + hash(i, 4) * 70];
    if (x + w / 2 > x0 - 40 && x - w / 2 < x1 + 40 && z + d / 2 > z0 - 40 && z - d / 2 < z1 + 40) continue;
    if (Math.abs(x - sungaiX(z)) < 70 + w / 2 || jarakTol([x, z]) < 40 + w / 2) continue;
    k.petak.push([x, z, w, d, [0xbcd99a, 0xd6e8b4, 0xc4dfa4, 0xe3e9b8, 0xb5d394][i % 5]]);
  }

  // pad blok dan taman (setebal 1 m, atasnya di TANAH)
  for (const p of tata.pad) kot((p.x0 + p.x1) / 2, TANAH - 0.5, (p.z0 + p.z1) / 2, p.x1 - p.x0, 1, p.z1 - p.z0, p.warna === "hijau" ? P.hijau : P.putih);
  // plaza kantor di sayap timur: pelataran pasir sedikit lebih tinggi dari trotoar
  kot((PLAZA.x0 + PLAZA.x1) / 2, TANAH + 0.15, (PLAZA.z0 + PLAZA.z1) / 2, PLAZA.x1 - PLAZA.x0, 0.3, PLAZA.z1 - PLAZA.z0, 0xf6e3b8);

  // gedung: badan, atap limas untuk rumah, mahkota untuk menara
  for (const b of tata.bangunan) {
    const [cx, cz, sx, sz] = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, b.x1 - b.x0, b.z1 - b.z0];
    const warna = WARNA_GEDUNG[b.w];
    kot(cx, y0 + b.badan / 2, cz, sx, b.badan, sz, warna);
    if (b.atap) k.atap.push([cx, y0 + b.badan + b.atap / 2, cz, sx * 1.12, b.atap, sz * 1.12, P.kulit]);
    if (b.mahkota) kot(cx, y0 + b.badan + b.mahkota / 2, cz, sx * 0.6, b.mahkota, sz * 0.6, warna);
  }
  for (const [x, z, d] of tata.pohon) pohon(x, z, d);
  for (const [x, z, sx, sy, sz, w] of tata.rumahPinggir) {
    kot(x, y0 + sy / 2, z, sx, sy, sz, WARNA_GEDUNG[w]);
    k.atap.push([x, y0 + sy + 3.5, z, sx * 1.5, 7, sz * 1.5, P.kulit]);
  }

  // jalan, sungai, jembatan
  const pita = (titik, lebar, y, warna) => k.pita.push({ titik, lebar, y: y - TINGGI_LANTAI, warna });
  pita(tata.sungai.titik, SUNGAI.lebar + 8, 0.12, P.putih);
  pita(tata.sungai.titik, SUNGAI.lebar, 0.25, WARNA_AIR);
  for (const r of tata.jalan) {
    pita([r.a, r.b], r.lebar, KELAS[r.kelas].y, WARNA_JALAN[r.kelas]);
    if (!r.jembatan) continue;
    const [cx, w] = [(r.jembatan.x0 + r.jembatan.x1) / 2, r.jembatan.x1 - r.jembatan.x0];
    kot(cx, 0.65 - TINGGI_LANTAI, r.a[1], w, 0.5, r.lebar + 2, P.putih);
    for (const s of [-1, 1]) kot(cx, 1.4 - TINGGI_LANTAI, r.a[1] + s * (r.lebar / 2 + 0.4), w, 1, 0.8, P.putih);
  }

  // tol layang: dek salmon bertepi terang, tiang di luar sungai dan jalan
  const { tol } = tata;
  for (let s = 0; s + 1 < tol.titik.length; s++) {
    const [a, b] = [tol.titik[s], tol.titik[s + 1]];
    pita([a, b], tol.lebar, tol.y, WARNA_JALAN.tol);
    const j = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = [(-(b[1] - a[1]) / j) * (tol.lebar / 2 - 0.8), ((b[0] - a[0]) / j) * (tol.lebar / 2 - 0.8)];
    for (const m of [1, -1]) pita([[a[0] + n[0] * m, a[1] + n[1] * m], [b[0] + n[0] * m, b[1] + n[1] * m]], 1.6, tol.y + 0.1, WARNA_JALAN.tolTepi);
  }
  for (const [x, z] of tol.tiang) kot(x, 7 - TINGGI_LANTAI, z, 4, 14, 4, P.pasir);

  // kabel data: jalur yang dilalui denyut menuju pintu kantor
  for (const r of tata.rute) pita(r.titik, 1.8, KELAS.M.y + 0.1, WARNA_JALAN.kabel);

  cache = k;
  return k;
}

// ---- Lalu lintas dan denyut data ----------------------------------------------------------------
// Mobil j berkeliling satu lingkaran blok pada waktu t detik: posisi tengah badan dan arah (sudut y).
// Lingkaran searah jarum jam, 3 m di dalam garis tengah jalan (lajur kanan), melambat di tikungan.
// Jumlah yang tampak naik dengan `padat` (0..1), seperti previs.
export const MOBIL = { jumlah: 64, ukuran: [7.5, 3, 3.4], lajur: 3, y: 2.25 - TINGGI_LANTAI };
export function dataMobil(j) {
  const { loop } = susunKota().tata;
  const l = j % loop.length;
  const k = Math.floor(j / loop.length);
  const n = Math.floor(MOBIL.jumlah / loop.length) + (l < MOBIL.jumlah % loop.length ? 1 : 0);
  return { loop: l, f: (k + 0.5 * hash(j, 5)) / n, warna: WARNA_MOBIL[j % 6] };
}
const cari = (tabel, nilai, awal = 0, akhir = tabel.length - 1) => {
  let [a, b] = [awal, akhir];
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (tabel[m] <= nilai) a = m;
    else b = m;
  }
  return a;
};
export function posisiMobil(m, t) {
  const l = susunKota().tata.loop[m.loop];
  const N = l.waktu.length - 1;
  const w = (((m.f + (t * l.kecepatan) / l.waktu[N]) % 1) + 1) % 1;
  const tau = w * l.waktu[N];
  const kk = cari(l.waktu, tau, 0, N);
  const s = ((kk + (tau - l.waktu[kk]) / (l.waktu[kk + 1] - l.waktu[kk])) * l.panjang) / N;
  const i = cari(l.kum, s, 0, l.kum.length - 1);
  const [a, b] = [l.titik[i], l.titik[i + 1]];
  const u = (s - l.kum[i]) / (l.kum[i + 1] - l.kum[i]);
  return { posisi: [a[0] + (b[0] - a[0]) * u, MOBIL.y, a[1] + (b[1] - a[1]) * u], ry: -Math.atan2(b[1] - a[1], b[0] - a[0]) };
}
export const jumlahTampak = (n, padat) => Math.round(n * (0.35 + 0.65 * Math.min(1, Math.max(0, padat))));

// Denyut data: titik amber berjalan sepanjang jalan dari tepi kota ke pintu kantor (satu rute per
// sektor sudut, delapan denyut per rute, selang rata). Tiap denyut mengecil di awal dan di pintu.
export const PESAN = { jumlah: 128, jari: 3.2, kecepatan: 50, y: 3.9 - TINGGI_LANTAI };
const faseDenyut = (j, t) => {
  const { rute } = susunKota().tata;
  const r = j % rute.length;
  const per = Math.ceil(PESAN.jumlah / rute.length);
  const f = (((Math.floor(j / rute.length) / per + hash(r, 9) * 0.37 + (t * PESAN.kecepatan) / rute[r].panjang) % 1) + 1) % 1;
  return [rute[r], f];
};
export function posisiPesan(j, t) {
  const [r, f] = faseDenyut(j, t);
  let sisa = f * r.panjang;
  for (let i = 0; i + 1 < r.titik.length; i++) {
    const [a, b] = [r.titik[i], r.titik[i + 1]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (sisa <= l || i + 2 === r.titik.length) {
      const u = Math.min(1, sisa / l);
      return [a[0] + (b[0] - a[0]) * u, PESAN.y, a[1] + (b[1] - a[1]) * u];
    }
    sisa -= l;
  }
}
export const skalaPesan = (j, t) => {
  const f = faseDenyut(j, t)[1];
  return Math.min(1, f / 0.05, (1 - f) / 0.04);
};
export const pesanTampak = (n, padat) => Math.floor(n * Math.min(1, Math.max(0, padat)));

// Kotak batas dunia semua benda padat kota (untuk tes: jalur kamera tidak menembus gedung kota).
export function batasKota() {
  const k = susunKota();
  const kotakBatas = ([x, y, z, sx, sy, sz]) => ({ min: [x - sx / 2, y - sy / 2, z - sz / 2], max: [x + sx / 2, y + sy / 2, z + sz / 2] });
  // limas: alas sx x sz (setengah sisi = 0,509 dari kerucut empat sisi jari-jari 0,72 diputar 45 derajat)
  const atap = ([x, y, z, sx, sy, sz]) => ({ min: [x - sx * 0.51, y - sy / 2, z - sz * 0.51], max: [x + sx * 0.51, y + sy / 2, z + sz * 0.51] });
  const bola = ([x, y, z, d]) => ({ min: [x - d / 2, y - d / 2, z - d / 2], max: [x + d / 2, y + d / 2, z + d / 2] });
  return [...k.kotak.map(kotakBatas), ...k.atap.map(atap), ...k.pohon.map(bola)];
}

export { KANTOR_TAPAK };
