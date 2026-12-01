// Kantor yang hidup (ADR 0037): isi, kepadatan, anggaran gambar, dan pandangan ke meja babak. Gerbang
// tembus dan melayang tetap di stasiun-ukuran.test.mjs; jalur pintu di stasiun-jalur.test.mjs. Tiap
// pemeriksa di sini diuji dengan lantai yang sengaja dirusak supaya terbukti bisa merah.
import { test } from "node:test";
import assert from "node:assert/strict";
import { susunLantai, batas, POSE, TEMPAT, LANTAI, susun } from "../components/stasiun/lantai.js";
import { geometri, gambarKarpet, gambarPapan } from "../components/stasiun/adegan.js";

const BENDA = susunLantai();
const nama = (o) => o.kel?.replace(/#\d+/, "");
const kelompok = (benda, n) => new Set(benda.filter((o) => nama(o) === n).map((o) => o.kel));

// ---- Anggaran gambar ----------------------------------------------------------------------------
// adegan.js menggabung benda lantai per (bahan, bayangan): satu kunci = satu mesh = paling banyak dua
// draw call per bingkai (pass normal dan pass warna). Pintu, nota terbang, dan garis putus-putus di luar
// hitungan ini (masing-masing satu mesh sendiri).
export const kunciMesh = (benda) => new Set(benda.filter((o) => o.bentuk !== "garis" && !o.terbang).map((o) => `${o.bahan}|${o.bayang ? 1 : 0}`));
export const segitiga = (benda) => benda.reduce((n, o) => {
  if (o.bentuk === "garis") return n;
  const g = geometri(o);
  n += (g.index ? g.index.count : g.attributes.position.count) / 3;
  g.dispose();
  return n;
}, 0);

test("anggaran: benda lantai digabung jadi paling banyak 9 mesh, berapa pun jumlah bendanya", () => {
  assert.ok(kunciMesh(BENDA).size <= 9, [...kunciMesh(BENDA)].join(", "));
});

test("anggaran: lantai kantor di bawah 110 ribu segitiga (HP kelas menengah, lembar look-dev)", () => {
  const n = segitiga(BENDA);
  assert.ok(n < 110000, `${n} segitiga`);
});

test("pemeriksa anggaran merah bila benda kecil memakai bahan sendiri atau segmen tinggi", () => {
  const rusak = [...BENDA, { ...BENDA.find((o) => o.bahan === "toon"), bahan: "baru" }];
  assert.ok(kunciMesh(rusak).size > 9);
  const berat = BENDA.map((o) => (o.bentuk === "kotak" && o.bevel === 0 ? { ...o, bevel: 0.002 } : o));
  assert.ok(segitiga(berat) >= 110000, "kotak tanpa bevel diganti RoundedBox harus melewati anggaran");
});

// ---- Isi dan kepadatan --------------------------------------------------------------------------
export function periksaIsi(benda) {
  const salah = [];
  const orang = kelompok(benda, "orang").size;
  const luas = LANTAI.lebar * LANTAI.dalam;
  // Arcedior: 12 sampai 19 m2 per orang untuk seluruh lantai; 10 sebagai batas bawah yang masih lega
  if (luas / orang > 19 || luas / orang < 10) salah.push(`${(luas / orang).toFixed(1)} m2 per orang (${orang} orang)`);
  if (kelompok(benda, "meja").size < 14) salah.push(`${kelompok(benda, "meja").size} meja kerja`);
  for (const n of ["rak", "dinding-kaca", "resepsionis", "kulkas", "dispenser", "bilik", "sofa", "lampu-gantung", "papan-tulis", "meja-bar", "teras"]) if (!kelompok(benda, n).size) salah.push(`tidak ada ${n}`);
  // zona karpet: paling sedikit enam warna
  const zona = new Set(benda.filter((o) => o.bahan === "karpet" || o.bahan === "papan").map((o) => o.warna));
  if (zona.size < 6) salah.push(`${zona.size} warna zona lantai`);
  // tanaman di banyak tempat dan bentuk berbeda
  const tanaman = [...kelompok(benda, "tanaman")];
  if (tanaman.length < 10) salah.push(`${tanaman.length} tanaman`);
  // poster tidak berulang (Two Point Campus: poster yang sama terasa murah)
  const latar = benda.filter((o) => nama(o) === "poster" && o.ukuran[2] === 0.004).map((o) => o.warna);
  if (latar.length < 3 || new Set(latar).size !== latar.length) salah.push(`poster berulang: ${latar}`);
  // pose orang beragam: duduk mengetik, berdiri, membawa laptop
  const lengan = benda.filter((o) => nama(o) === "orang" && o.bentuk === "kapsul" && o.ukuran[0] === 0.045);
  if (lengan.length < 2 * orang) salah.push("ada orang tanpa lengan");
  return salah;
}

test("kantor hidup: kepadatan 10 sampai 19 m2 per orang, zona lengkap, tanaman, poster tidak berulang", () => {
  assert.deepEqual(periksaIsi(BENDA), []);
});

test("pemeriksa isi merah bila kantor kembali kosong atau poster berulang", () => {
  const kosong = BENDA.filter((o) => !["orang", "rak", "sofa"].includes(nama(o)));
  assert.ok(periksaIsi(kosong).length >= 3);
  const poster = BENDA.map((o) => (nama(o) === "poster" && o.ukuran[2] === 0.004 ? { ...o, warna: 0xffffff } : o));
  assert.ok(periksaIsi(poster).some((s) => s.startsWith("poster berulang")));
});

// ---- Meja babak tetap terlihat ------------------------------------------------------------------
// Sinar dari kamera ke titik lihat tiap babak tidak boleh memotong benda padat yang jauh dari sasaran:
// benda dalam 0,6 m dari titik lihat adalah isi meja babak itu sendiri.
function kenaRuas(p, q, b) {
  let [t0, t1] = [0, 1];
  for (let k = 0; k < 3; k++) {
    const d = q[k] - p[k];
    if (Math.abs(d) < 1e-9) {
      if (p[k] < b.min[k] || p[k] > b.max[k]) return false;
      continue;
    }
    let [a, c] = [(b.min[k] - p[k]) / d, (b.max[k] - p[k]) / d];
    if (a > c) [a, c] = [c, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, c);
    if (t0 > t1) return false;
  }
  return true;
}
const jarakKotak = (b, p) => Math.hypot(...[0, 1, 2].map((k) => Math.max(b.min[k] - p[k], 0, p[k] - b.max[k])));
export function penghalang(benda) {
  const padat = benda.filter((o) => (o.bahan === "toon" || o.bahan === "layar") && o.bentuk !== "tabung").map((o) => ({ o, b: batas(o) }));
  const hasil = [];
  for (const [id] of TEMPAT)
    for (const p of [POSE[id], POSE[id].tegak]) {
      const kena = padat.find(({ b }) => kenaRuas(p.posisi, p.lihat, b) && jarakKotak(b, p.lihat) > 0.6);
      if (kena) hasil.push(`${id}: ${nama(kena.o) ?? kena.o.bentuk}`);
    }
  return hasil;
}

test("tiap meja babak terlihat jelas: tidak ada benda di antara kamera dan mejanya, lebar dan tegak", () => {
  assert.deepEqual(penghalang(BENDA), []);
});

test("pemeriksa pandangan merah bila sekat diletakkan di antara kamera dan meja babak", () => {
  const p = POSE.kelangsungan;
  const tengah = p.posisi.map((v, k) => v + (p.lihat[k] - v) * 0.3);
  const rusak = [...BENDA, { bentuk: "kotak", ukuran: [0.1, 1.6, 0.1], bahan: "toon", kel: "tiang#999", m: susun([tengah[0], 0.8, tengah[2]]) }];
  assert.ok(penghalang(rusak).some((s) => s.startsWith("kelangsungan")));
});

// ---- Tekstur ubin -------------------------------------------------------------------------------
// Kanvas palsu yang mencatat fillRect: cukup untuk memeriksa pola tanpa DOM.
function kanvasPalsu(n = 256) {
  const isi = [];
  let warna = "";
  return { width: n, height: n, isi, getContext: () => ({ set fillStyle(v) { warna = v; }, fillRect: (x, y, w, h) => isi.push({ x, y, w, h, warna }) }) };
}

test("karpet quarter-turn: serat ubin berselang tegak dan mendatar, nat di tepi tiap ubin 50 cm", () => {
  const c = kanvasPalsu();
  gambarKarpet(c);
  const u = c.width / 2;
  const serat = (i, k) => c.isi.filter((r) => r.warna === "#e2e2e2" && r.x >= i * u && r.x < (i + 1) * u && r.y >= k * u && r.y < (k + 1) * u);
  const tegak = (rs) => rs.every((r) => r.h > r.w);
  assert.ok(tegak(serat(0, 0)) && tegak(serat(1, 1)), "ubin diagonal sama arah");
  assert.ok(!tegak(serat(1, 0)) && !tegak(serat(0, 1)), "ubin bersebelahan diputar 90 derajat");
  assert.equal(c.isi.filter((r) => r.warna === "#d4d4d4").length, 8, "nat atas dan kiri tiap ubin");
});

test("papan kayu: enam bilah dengan sambungan ujung di tempat berbeda", () => {
  const c = kanvasPalsu();
  gambarPapan(c);
  const sambung = c.isi.filter((r) => r.warna === "#cfcfcf" && r.w < 3).map((r) => Math.round(r.x));
  assert.equal(sambung.length, 6);
  assert.ok(new Set(sambung).size >= 5, `sambungan ${sambung}`);
});
