// Kota di luar gedung kantor cerita v5 (F4, babak ramai) sebagai data: pad blok, gedung, rumah beratap,
// pohon, jalan berkelas, sungai berjembatan, tol layang, lalu lintas, distrik sektor dan antena atap
// (kotaHidup.js, ADR 0042).
// Tanpa three.js supaya jalur keluar jendela dan bidikan kota bisa dites di Node
// (tests/stasiun-kota.test.mjs, stasiun-kota-tata.test.mjs); kota3d.js mengubahnya jadi satu mesh
// gabungan plus mesh yang bergerak (mobil, bilah turbin, drone, benang sinyal, jendela).
//
// Tata letaknya dibuat kotaTata.js (sungai, jalan berhierarki, blok, lot, tinggi gedung, jalur mobil
// dan jalur data); berkas ini menerjemahkannya ke benda berwarna dan memegang API yang dipakai
// lantai.js, naskah.js, adegan.js, dan tes jalur kamera (JALAN_DEPAN, ATAP_KLIEN, POSE_KOTA,
// kulitGedung, batasKota). Keputusan dan alasannya: docs/decisions/0033.
//
// Koordinat sama dengan lantai.js: lantai kantor di y = 0 (lantai 2 gedung), pusat gedung di x = 0,
// z = 0, fasad jendela di z = 4. Tanah di y = -3,6; aspal di -3,2 sampai -2,9; atas trotoar blok di -2,2.

import { W } from "./lantai.js";
import { buatTata, KELAS, KANTOR_TAPAK, SUNGAI, sungaiX, jarakTol, TINGGI_LANTAI } from "./kotaTata.js";
import { hash } from "./kotaGeo.js";
import { susunSektor, diTapakSektor, susunHub, BENANG } from "./kotaHidup.js";
import { susunRinci, susunMahkota, warnaPohon, jenisPohon, JENIS_POHON, ukuranPohon, variasiWarna } from "./kotaRinci.js";
import { susunLalin, posisiKendaraan, JENIS, JUMLAH, WARNA_BUS } from "./kotaLalin.js";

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

// ---- Kampus klien ------------------------------------------------------------------------------
// Gedung kantor tiga lantai sudah diganti kampus studio di atas podium (lantai.js, ADR 0040): podium,
// tujuh gedung, dan menara bersuar digambar bersama lantai, jadi kulit kota untuk klien kosong. API
// tetap (kota3d.js menggabungnya; `atas` dulu pelat dan atap yang tampak sesudah kamera keluar).
export function kulitGedung() {
  return { bawah: [], atas: [] };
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
  const k = { parkir: [], kotak: [], batang: [], atap: [], pohon: [], petak: [], pita: [], tata };
  const kot = (x, y, z, sx, sy, sz, w) => k.kotak.push([x, y, z, sx, sy, sz, w]);
  const y0 = TANAH;
  // jenis dan warna pohon dari posisinya (kotaRinci.js): bola, kerucut, tinggi, atau semak tanpa batang
  const pohon = (x, z, d, warna = warnaPohon(hash(Math.round(x * 5), Math.round(z * 5) + 3)), jenis = jenisPohon(x, z)) => {
    const sy = ukuranPohon(jenis, d)[1];
    const batang = jenis === JENIS_POHON.semak ? 0 : 5 + 0.25 * d;
    if (batang) k.batang.push([x, y0 + batang / 2, z, 2, batang, 2, P.batang]);
    k.pohon.push([x, y0 + batang + sy / 2 - 0.3 * d, z, d, warna, jenis]);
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

  // gedung: badan, atap limas untuk rumah, mahkota untuk menara
  const sektor = susunSektor();
  const rinci = susunRinci(tata, { sektor, diTapakSektor });
  tata.bangunan.forEach((b, bi) => {
    const [cx, cz, sx, sz] = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, b.x1 - b.x0, b.z1 - b.z0];
    // sebagian gedung bata terakota pucat seperti blok apartemen di rujukan (Ricks Clips, The Spike Effect)
    const warna = hash(bi, 29) < 0.16 && !b.mahkota ? variasiWarna(0xe0a38c, hash(bi, 30)) : variasiWarna(WARNA_GEDUNG[b.w], hash(bi, 30));
    kot(cx, y0 + b.badan / 2, cz, sx, b.badan, sz, warna);
    // atap limas atau pelana digambar kotaRinci.js (rinci.atap, rinci.prisma)
    if (b.mahkota) {
      const m = susunMahkota(b, bi, warna);
      k.kotak.push(...m.kotak);
      k.batang.push(...m.batang);
    }
  });
  k.kotak.push(...rinci.kotak);
  k.batang.push(...rinci.batang);
  k.parkir = rinci.parkir;
  k.atap.push(...rinci.atap);
  Object.assign(k, { prisma: rinci.prisma, datar: rinci.datar, marka: rinci.marka, fasad: rinci.fasad, kepala: rinci.kepala });
  const diJalur = (x, z) => rinci.jalurTaman.some(([a, b, c, d]) => x > a - 3 && x < c + 3 && z > b - 3 && z < d + 3);
  for (const [x, z, d] of tata.pohon) if (!diTapakSektor(sektor.tapak, x, z) && !diJalur(x, z)) pohon(x, z, d);
  for (const [x, z, d, w, jenis] of rinci.pohon) pohon(x, z, d, w, jenis);
  for (const [x, z, sx, sy, sz, w] of tata.rumahPinggir) {
    if (diTapakSektor(sektor.tapak, x, z)) continue;
    kot(x, y0 + sy / 2, z, sx, sy, sz, WARNA_GEDUNG[w]);
    k.atap.push([x, y0 + sy + 3.5, z, sx * 1.5, 7, sz * 1.5, P.kulit]);
  }

  // distrik sektor (turbin, surya, pelabuhan, rumah sakit, pabrik) dan tiang antena di atap gedung
  k.kotak.push(...sektor.kotak, ...sektor.kapal);
  k.atap.push(...sektor.atap);
  k.jangkar = sektor.jangkar;
  k.hub = susunHub(tata);
  for (const h of k.hub) {
    kot(h.atap[0], h.atap[1] + BENANG.tiang / 2, h.atap[2], 1.2, BENANG.tiang, 1.2, P.putih);
    kot(h.ujung[0], h.ujung[1], h.ujung[2], 2.6, 2.6, 2.6, P.biru);
  }

  // jalan, sungai, jembatan
  const pita = (titik, lebar, y, warna) => k.pita.push({ titik, lebar, y: y - TINGGI_LANTAI, warna });
  pita(tata.sungaiLuas, SUNGAI.lebar + 8, 0.12, P.putih);
  pita(tata.sungaiLuas, SUNGAI.lebar, 0.25, WARNA_AIR);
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
// Kendaraan berkeliling lingkaran blok dengan lampu lalu lintas, antrean, dan halte (kotaLalin.js, hasil simulasi
// yang dibaca dari tabel). Jumlah yang tampak naik dengan `padat` (0..1), seperti previs. Ukuran dasar MOBIL.ukuran
// adalah hatchback; JENIS (kotaLalin.js) mengalikan panjang, tinggi, dan lebarnya.
export const MOBIL = { jumlah: JUMLAH.mobil, ukuran: [7.5, 3, 3.4], lajur: 3, y: 2.25 - TINGGI_LANTAI };
const lalin = () => susunLalin(susunKota().tata);
export function dataMobil(j) {
  const kd = lalin().kendaraan[j];
  return { ...kd, j, warna: kd.bus ? WARNA_BUS[j % 2] : JENIS[kd.jenis].warna ?? WARNA_MOBIL[j % 6], skala: JENIS[kd.jenis].s };
}
export function posisiMobil(m, t) {
  const { x, z, ry } = posisiKendaraan(lalin(), m.j, t);
  return { posisi: [x, MOBIL.y, z], ry };
}
export const jumlahTampak = (n, padat) => Math.round(n * (0.35 + 0.65 * Math.min(1, Math.max(0, padat))));

// Kotak batas dunia semua benda padat kota (untuk tes: jalur kamera tidak menembus gedung kota).
export function batasKota() {
  const k = susunKota();
  const kotakBatas = ([x, y, z, sx, sy, sz]) => ({ min: [x - sx / 2, y - sy / 2, z - sz / 2], max: [x + sx / 2, y + sy / 2, z + sz / 2] });
  // limas: alas sx x sz (setengah sisi = 0,509 dari kerucut empat sisi jari-jari 0,72 diputar 45 derajat)
  const atap = ([x, y, z, sx, sy, sz]) => ({ min: [x - sx * 0.51, y - sy / 2, z - sz * 0.51], max: [x + sx * 0.51, y + sy / 2, z + sz * 0.51] });
  const bola = ([x, y, z, d, , jenis = 0]) => {
    const [a, b, c] = ukuranPohon(jenis, d);
    return { min: [x - a / 2, y - b / 2, z - c / 2], max: [x + a / 2, y + b / 2, z + c / 2] };
  };
  return [...k.kotak.map(kotakBatas), ...k.batang.map(kotakBatas), ...k.atap.map(atap), ...k.pohon.map(bola)];
}

export { KANTOR_TAPAK };
