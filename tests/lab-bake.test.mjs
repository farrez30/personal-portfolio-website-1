// Cahaya bake modul lab (ADR 0071): berkasnya sah dan kecil, geometrinya masih seukuran lab, dan pemasangnya hanya
// mengganti badan diam ("modul"), jadi loker, lampu, layar, dan kru tetap hidup.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { urai, pasangBakeLab } from "../components/stasiun/gedungBake.js";
import { MODUL, RUANG, pusatModul } from "../components/stasiun/lab.js";

const BERKAS = new URL("../public/assets/dunia/lab.bin", import.meta.url);
const buf = () => {
  const b = readFileSync(BERKAS);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};

test("lab.bin sah, di bawah 500 KB, dan geometrinya seukuran lab", async () => {
  assert.ok(statSync(BERKAS).size < 500_000, `${statSync(BERKAS).size}`);
  const d = await urai(buf());
  assert.ok(d.indeks.length / 3 < 20000);
  const [min, max] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  d.pos.forEach((v, i) => {
    min[i % 3] = Math.min(min[i % 3], v);
    max[i % 3] = Math.max(max[i % 3], v);
  });
  assert.ok(min[0] >= pusatModul(0) - MODUL.panjang / 2 - 0.3 && max[0] <= pusatModul(1) + MODUL.panjang / 2 + 0.3, `${min} ${max}`);
  assert.ok(min[1] >= RUANG.y[0] - 0.3 && max[1] <= RUANG.y[1] + 0.3, `${min} ${max}`);
  assert.ok(min[2] >= RUANG.z[0] - 0.4 && max[2] <= RUANG.z[1] + 0.4, `${min} ${max}`);
});

test("pasangBakeLab hanya mengganti geometri dan bahan mesh modul", async () => {
  class Atribut {
    constructor(array, itemSize) {
      Object.assign(this, { array, itemSize });
    }
  }
  const THREE = {
    BufferGeometry: class {
      atribut = {};
      setAttribute(n, a) {
        this.atribut[n] = a;
      }
      setIndex(i) {
        this.indeks = i;
      }
    },
    BufferAttribute: Atribut,
    Texture: class {
      constructor(image) {
        this.image = image;
      }
    },
    MeshBasicMaterial: class {
      constructor(o) {
        Object.assign(this, o);
      }
    },
    SRGBColorSpace: "srgb",
  };
  const lama = { dispose: () => (lama.dibuang = true) };
  const modul = { name: "modul", geometry: lama, material: "toon" };
  const pintu = { name: "pintu", geometry: {}, material: "toon" };
  const scene = { getObjectByName: (n) => [modul, pintu].find((m) => m.name === n) };
  const asli = { fetch: globalThis.fetch, bitmap: globalThis.createImageBitmap };
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => buf() });
  globalThis.createImageBitmap = async () => ({ lebar: 1 });
  try {
    await pasangBakeLab({ THREE, renderer: { initTexture() {} }, scene });
  } finally {
    globalThis.fetch = asli.fetch;
    globalThis.createImageBitmap = asli.bitmap;
  }
  assert.equal(lama.dibuang, true);
  assert.ok(modul.geometry.atribut.position.array.length > 0);
  assert.ok(modul.material.map);
  assert.equal(pintu.material, "toon");
});

test("berkas yang gagal diunduh membiarkan badan lama", async () => {
  const modul = { name: "modul", geometry: {}, material: "toon" };
  const asli = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, status: 404 });
  try {
    await assert.rejects(pasangBakeLab({ THREE: {}, renderer: {}, scene: { getObjectByName: () => modul } }), /404/);
  } finally {
    globalThis.fetch = asli;
  }
  assert.equal(modul.material, "toon");
});
