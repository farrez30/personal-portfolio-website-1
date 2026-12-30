// Gedung bake (ADR 0070): format berkas, batas gedung, saklar, dan aset yang benar-benar dikirim.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { urai, diGedung, sisaSegitiga, bolehMuat, BAHAN_BAKE } from "../components/stasiun/gedungBake.js";
import { GEDUNG } from "../components/stasiun/lantai.js";
import { tentukanKualitas, MATI } from "../components/stasiun/dunia.js";

const DIR = new URL("../public/assets/dunia/gedung/", import.meta.url);
const baca = (id) => {
  const b = readFileSync(new URL(`${id}.bin`, DIR));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};

// Satu segitiga buatan, dengan nilai yang bisa dihitung tangan.
function berkas({ v = 1, potong = 0 } = {}) {
  const pos = new Uint16Array([0, 0, 0, 65535, 0, 0, 0, 65535, 65535]), nor = new Int8Array([0, 127, 0, 0, 127, 0, 0, 0, -127]);
  const uv = new Uint16Array([0, 0, 65535, 0, 0, 65535]), idx = new Uint32Array([0, 1, 2]);
  const geo = gzipSync(Buffer.concat([pos, nor, uv, idx].map((a) => Buffer.from(a.buffer))).subarray(0, 3 * 13 + 12 - potong));
  const tex = Buffer.from("webp");
  const kepala = Buffer.from(JSON.stringify({ v, nv: 3, ni: 3, min: [-1, 0, 2], max: [1, 4, 6], geo: geo.length, tex: tex.length }));
  const n = Buffer.alloc(4);
  n.writeUInt32LE(kepala.length);
  const semua = Buffer.concat([Buffer.from("GDG1"), n, kepala, geo, tex]);
  return semua.buffer.slice(semua.byteOffset, semua.byteOffset + semua.byteLength);
}

test("urai membaca posisi, normal, uv, indeks, dan tekstur", async () => {
  const d = await urai(berkas());
  assert.deepEqual([...d.pos], [-1, 0, 2, 1, 0, 2, -1, 4, 6]);
  assert.deepEqual([...d.nor], [0, 1, 0, 0, 1, 0, 0, 0, -1]);
  assert.deepEqual([...d.uv], [0, 0, 1, 0, 0, 1]);
  assert.deepEqual([...d.indeks], [0, 1, 2]);
  assert.equal(d.tekstur.type, "image/webp");
  assert.equal(await d.tekstur.text(), "webp");
});

test("urai menolak berkas asing, versi lain, dan geometri terpotong", async () => {
  await assert.rejects(urai(new ArrayBuffer(16)), /bukan berkas gedung/);
  await assert.rejects(urai(berkas({ v: 2 })), /versi/);
  await assert.rejects(urai(berkas({ potong: 4 })), /terpotong/);
});

test("diGedung mengikuti tinggi teras dan tidak mencaplok gedung tetangga", () => {
  // titik diuji di kerangka gedungnya, karena gedung berputar miring mengelilingi alun-alun
  const di = (G, x, y, z) => { const [c, s] = [Math.cos(G.ry), Math.sin(G.ry)]; return diGedung(G, G.x + x * c + z * s, G.h + y, G.z - x * s + z * c); };
  for (const G of GEDUNG) {
    assert.ok(di(G, 0, 1, 0), G.id);
    assert.ok(di(G, G.w / 2, 3.4, -G.d / 2), `${G.id} sudut`);
    assert.ok(!di(G, 0, -0.5, 0), `${G.id} di bawah lantai`);
    for (const lain of GEDUNG) if (lain !== G) assert.ok(!diGedung(G, lain.x, lain.h + 1, lain.z), `${G.id} mencaplok ${lain.id}`);
  }
});

test("sisaSegitiga menyisakan hanya segitiga di luar gedung", () => {
  const G = { x: 10, z: 0, h: 1, ry: Math.PI, w: 4, d: 4 };
  const di = [10, 2, 0, 10.1, 2, 0, 10, 2.1, 0], luar = [20, 2, 0, 20.1, 2, 0, 20, 2.1, 0];
  assert.deepEqual(sisaSegitiga(G, new Float32Array([...di, ...luar, ...di])), [1]);
});

test("hemat data dan jaringan lambat tidak mengunduh gedung", () => {
  for (const j of [{ saveData: true }, { effectiveType: "slow-2g" }, { effectiveType: "2g" }, { effectiveType: "3g" }]) assert.equal(bolehMuat(j), false, JSON.stringify(j));
  for (const j of [undefined, {}, { effectiveType: "4g" }]) assert.equal(bolehMuat(j), true, JSON.stringify(j));
});

test("gedung bake hanya di kualitas penuh", () => {
  assert.equal(tentukanKualitas({}).bake, true);
  assert.equal(tentukanKualitas({ hp: true }).bake, true);
  assert.equal(tentukanKualitas({ hp: true, hpLemah: true }).bake, false);
  assert.equal(MATI.bake, false);
});

test("tujuh berkas gedung ada, sah, di dalam kotak gedungnya, dan totalnya di bawah 4,5 MB", async () => {
  assert.deepEqual(readdirSync(DIR).sort(), GEDUNG.map((G) => `${G.id}.bin`).sort());
  let total = 0;
  for (const G of GEDUNG) {
    total += statSync(new URL(`${G.id}.bin`, DIR)).size;
    const d = await urai(baca(G.id));
    assert.ok(d.indeks.length / 3 < 40000, `${G.id} segitiga ${d.indeks.length / 3}`);
    assert.ok(d.indeks.every((i) => i < d.pos.length / 3), `${G.id} indeks`);
    // koordinat setempat: tidak keluar jauh dari gedungnya (salah kerangka akan ketahuan di sini)
    for (let i = 0; i < d.pos.length; i += 3) {
      assert.ok(Math.abs(d.pos[i]) <= G.w / 2 + 1.2 && Math.abs(d.pos[i + 2]) <= G.d / 2 + 1.6 && d.pos[i + 1] > -0.5 && d.pos[i + 1] < 6, `${G.id} titik ${i / 3}`);
    }
  }
  assert.ok(total < 4.5 * 1024 * 1024, `total ${total}`);
});

test("layar, lampu, kertas, label, dan kaca tidak ikut digantikan", () => {
  assert.deepEqual([...BAHAN_BAKE], ["toon", "lukis", "papan", "karpet"]);
});

test("tanda bahan maket (tanpa garis tinta) ikut dari berkas, dan hanya contoh dorongan yang memakainya", async () => {
  assert.equal((await urai(berkas())).halus, false);
  for (const G of GEDUNG) assert.equal((await urai(baca(G.id))).halus, G.id === "dorongan", G.id);
});
