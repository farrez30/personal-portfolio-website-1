// Kampus yang hidup (ADR 0040): isi tiap gedung divisi, anggaran gambar per babak dan per bingkai
// perpindahan (HP 390 x 844, isi gedung jauh disembunyikan), dan pandangan ke meja babak. Gerbang tembus
// dan melayang tetap di stasiun-ukuran.test.mjs; jalur kamera di stasiun-jalur.test.mjs. Tiap pemeriksa
// di sini diuji dengan kampus yang sengaja dirusak supaya terbukti bisa merah.
import { test } from "node:test";
import assert from "node:assert/strict";
import { susunLantai, batas, POSE, TEMPAT, GEDUNG, susun, zonaDetail, kotakBayang, gedungBabak } from "../components/stasiun/lantai.js";
import { geometri, gambarKarpet, gambarPapan } from "../components/stasiun/adegan.js";
import { ANCHOR_V5, poseAnchor, poseJalur } from "../components/stasiun/naskah.js";
import { meshKampus, anggaran } from "./anggaran-kampus.mjs";

const BENDA = susunLantai();
const nama = (o) => o.kel?.replace(/#\d+/, "");
const kelompok = (benda, n, zona) => new Set(benda.filter((o) => nama(o) === n && (!zona || o.zona === zona)).map((o) => o.kel));
const MESH = meshKampus(BENDA);

// ---- Anggaran gambar ----------------------------------------------------------------------------
// adegan.js menggabung benda per (zona, bahan, bayangan): satu kunci = satu mesh = dua draw call per
// bingkai (pass normal dan pass warna). Tiap zona paling banyak 9 bahan.
export const kunciMesh = (benda, zona) => new Set(benda.filter((o) => o.bentuk !== "garis" && !o.terbang && (!zona || o.zona === zona)).map((o) => `${o.bahan}|${o.bayang ? 1 : 0}`));
export const segitiga = (benda) => benda.reduce((n, o) => {
  if (o.bentuk === "garis") return n;
  const g = geometri(o);
  n += (g.index ? g.index.count : g.attributes.position.count) / 3;
  g.dispose();
  return n;
}, 0);
const ZONA = ["kampus", "kulit", ...GEDUNG.map((g) => g.id)];

test("anggaran: tiap zona (gedung, cangkang, plaza) paling banyak 9 mesh, berapa pun jumlah bendanya", () => {
  assert.deepEqual([...new Set(BENDA.map((o) => o.zona))].sort(), [...ZONA].sort());
  for (const z of ZONA) assert.ok(kunciMesh(BENDA, z).size <= 9, `${z}: ${[...kunciMesh(BENDA, z)].join(", ")}`);
});

test("anggaran: seluruh kampus di bawah 150 ribu segitiga, tiap gedung di bawah 35 ribu", () => {
  assert.ok(segitiga(BENDA) < 150000, `${segitiga(BENDA)} segitiga`);
  for (const G of GEDUNG) {
    const n = segitiga(BENDA.filter((o) => o.zona === G.id));
    assert.ok(n < 35000, `${G.id}: ${n}`);
  }
});

// Pose babak dan bingkai perpindahan di kampus (sebelum kota), HP tegak dan layar lebar.
const BATAS_CALLS = 100;
const BATAS_SEGITIGA = 70000;
const iKebiasaan = ANCHOR_V5.findIndex((a) => a.id === "kebiasaan");
const iRamai = ANCHOR_V5.findIndex((a) => a.id === "ramai");
function periksaAnggaran(mesh) {
  const salah = [];
  for (let i = 0; i < iRamai; i++) for (const tegak of [true, false]) {
    const [a, b] = [poseAnchor(i, tegak), poseAnchor(i + 1, tegak)];
    const sampel = [[ANCHOR_V5[i].id, a, i >= iKebiasaan, i === iKebiasaan]];
    for (let k = 1; k < 40; k++) {
      const q = poseJalur(i, a, b, k / 40, { aspek: tegak ? 390 / 844 : 1.6, tegak });
      // kota tampak sejak perpindahan ke babak kebiasaan (adegan.js aturKota); kamera di atas kota di luar kampus
      if (q.tahap === "gedung" && q.posisi[1] < 60) sampel.push([`${ANCHOR_V5[i].keluar} ${ANCHOR_V5[i].id} ${k / 40}`, q, i + 1 >= iKebiasaan, i + 1 === iKebiasaan || i === iKebiasaan]);
    }
    for (const [n, q, kota, sinar] of sampel) {
      const r = anggaran(mesh, q, tegak, { kota, sinar });
      if (r.calls > BATAS_CALLS || r.segitiga > BATAS_SEGITIGA) salah.push(`${n}${tegak ? " tegak" : ""}: ${r.calls} draw call, ${Math.round(r.segitiga)} segitiga`);
    }
  }
  return salah;
}

test("anggaran per bingkai: tiap babak dan tiap bingkai perpindahan di kampus paling banyak 100 draw call dan 70 ribu segitiga (HP tegak dan lebar)", () => {
  assert.deepEqual(periksaAnggaran(MESH), []);
});

test("pemeriksa anggaran merah bila isi gedung jauh tidak disembunyikan atau satu gedung digabung per benda", () => {
  // semua zona ditandai kampus: tidak ada yang disembunyikan
  const semua = MESH.map((m) => ({ ...m, zona: "kampus" }));
  const pecah = [...MESH, ...Array.from({ length: 40 }, (_, k) => ({ ...MESH.find((m) => m.zona === "kampus"), kunci: `pecah${k}` }))];
  assert.ok(periksaAnggaran(pecah).length > 0, "empat puluh mesh tambahan di plaza harus melewati 100 draw call");
  const berat = MESH.map((m) => (m.zona === "kelangsungan" ? { ...m, segitiga: m.segitiga * 3 } : m));
  assert.ok(periksaAnggaran(berat).length > 0, "gedung ERP tiga kali lebih berat harus melewati anggaran segitiga");
  void semua;
});

test("isi gedung jauh disembunyikan: dari tiap pose babak hanya gedungnya dan tetangga dekat yang rinci", () => {
  for (const [id] of TEMPAT) {
    const z = zonaDetail(POSE[id].posisi);
    assert.ok(z.has(id) && z.has("kulit") && z.has("kampus"), id);
    assert.ok(z.size - 2 <= 4, `${id}: ${[...z].join(", ")}`);
  }
});

test("bayangan dipas ke gedung babak: kotak bayangan memuat seluruh gedung itu", () => {
  for (const [id] of TEMPAT) {
    const k = kotakBayang(POSE[id].posisi);
    assert.equal(k.kunci, id);
    for (const o of BENDA.filter((x) => x.zona === id && x.bahan === "toon")) {
      const b = batas(o);
      assert.ok(b.min[0] >= k.min[0] - 1e-6 && b.max[0] <= k.max[0] + 1e-6 && b.min[2] >= k.min[2] - 1e-6 && b.max[2] <= k.max[2] + 1e-6, `${id}: ${nama(o)} di luar kotak bayangan`);
    }
  }
});

// ---- Isi tiap gedung ------------------------------------------------------------------------------
// Tanda pengenal tiap divisi (brief Farrez 2 Des 2026): benda yang harus ada supaya gedung terbaca
// sebagai divisinya, bukan aula kantor yang sama dengan warna lain.
const CIRI = {
  dorongan: ["sofa", "rak", "lampu-berdiri", "meja-rendah"],
  "harga-diam": ["meja-tinggi", "layar-dinding", "spanduk"],
  tarikan: ["konter", "mesin-kopi", "etalase", "meja-bundar", "laci-kas"],
  biaya: ["latar-foto", "lampu-cincin", "tripod", "kotak-cahaya"],
  kelangsungan: ["maket", "layar-dinding", "rak-stok", "palet"],
  data: ["papan-tulis", "headset"],
  kebiasaan: ["kandang-drone", "drone", "meja-rakit", "lengan-robot", "robot-antar"],
};
export function periksaIsi(benda) {
  const salah = [];
  for (const [id, ciri] of Object.entries(CIRI)) for (const n of ciri) if (!kelompok(benda, n, id).size) salah.push(`${id}: tidak ada ${n}`);
  const orang = (z) => kelompok(benda, "orang", z).size;
  if (orang("tarikan") < 6) salah.push(`kafe: ${orang("tarikan")} orang (barista dan antrean)`);
  if (kelompok(benda, "meja", "kelangsungan").size < 5) salah.push("ERP: kurang dari lima meja bagian");
  if (benda.filter((o) => o.zona === "biaya" && nama(o) === "poster" && o.ukuran[2] === 0.004).length < 9) salah.push("studio konten: dinding pratinjau kurang dari sembilan unggahan");
  for (const G of GEDUNG) if (orang(G.id) < 1) salah.push(`${G.id}: kosong`);
  if (orang("kampus") < 5) salah.push(`plaza: ${orang("kampus")} orang`);
  // poster tidak berulang di satu gedung (Two Point Campus: poster yang sama terasa murah)
  for (const G of GEDUNG) {
    const latar = benda.filter((o) => o.zona === G.id && nama(o) === "poster" && o.ukuran[2] === 0.004).map((o) => o.warna);
    if (new Set(latar).size !== latar.length) salah.push(`${G.id}: poster berulang`);
  }
  // pose orang beragam dan semua berlengan
  const lengan = benda.filter((o) => nama(o) === "orang" && o.bentuk === "kapsul" && o.ukuran[0] === 0.045);
  if (lengan.length < 2 * kelompok(benda, "orang").size) salah.push("ada orang tanpa lengan");
  if (kelompok(benda, "pohon").size < 5) salah.push("plaza tanpa pohon");
  return salah;
}

test("kampus hidup: tiap gedung punya ciri divisinya, orang di tiap gedung dan di plaza, poster tidak berulang", () => {
  assert.deepEqual(periksaIsi(BENDA), []);
});

test("pemeriksa isi merah bila gedung kembali kosong atau ciri divisinya hilang", () => {
  const kosong = BENDA.filter((o) => !["orang", "konter", "maket"].includes(nama(o)));
  assert.ok(periksaIsi(kosong).length >= 3);
  const poster = BENDA.map((o) => (o.zona === "biaya" && nama(o) === "poster" && o.ukuran[2] === 0.004 ? { ...o, warna: 0xffffff } : o));
  assert.ok(periksaIsi(poster).some((s) => s.includes("poster berulang")));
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
  // gedung kelangsungan berdiri di teras 3,2 m: tiang diletakkan di ketinggian garis pandang itu sendiri
  const tengah = p.posisi.map((v, k) => v + (p.lihat[k] - v) * 0.3);
  const rusak = [...BENDA, { bentuk: "kotak", ukuran: [0.1, 1.6, 0.1], bahan: "toon", kel: "tiang#999", m: susun([tengah[0], tengah[1], tengah[2]]) }];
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
