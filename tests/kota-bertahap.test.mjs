// Kota dibangun bertahap (kota3d.js buatKotaBertahap, 16 Des 2026): satu callback senggang yang membangun seluruh kota
// menahan bingkai 321 ms di tengah gulir (uji gulir --nyata), jadi pembangunan dipecah di titik henti antar tahap.
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buatKota, buatKotaBertahap } from "../components/stasiun/kota3d.js";

const bahan = () => new THREE.MeshBasicMaterial();
const nama = (k) => k.mesh.map((m) => m.name).join(",");

test("kota dibangun dalam beberapa tahap dan hasil akhirnya sama dengan buatKota", () => {
  const tahap = buatKotaBertahap({ bahanToon: bahan(), hp: false });
  let jeda = 0;
  let r = tahap.next();
  while (!r.done) {
    jeda++;
    r = tahap.next();
  }
  assert.ok(jeda >= 6, `hanya ${jeda} titik henti`);
  const utuh = buatKota({ bahanToon: bahan(), hp: false });
  assert.equal(nama(r.value), nama(utuh));
  assert.equal(r.value.diam.geometry.attributes.position.count, utuh.diam.geometry.attributes.position.count);
});

test("tahap yang belum selesai tidak menghasilkan kota (hasil hanya di tahap terakhir)", () => {
  const tahap = buatKotaBertahap({ bahanToon: bahan(), hp: true });
  const pertama = tahap.next();
  assert.equal(pertama.done, false);
  assert.equal(pertama.value, undefined);
});
