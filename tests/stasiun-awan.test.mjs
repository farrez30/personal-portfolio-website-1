// Awan kumulus di atas kota dan tirai awan serah terima kota ke peta (components/stasiun/awan.js,
// adegan.js, ADR 0042). Yang dikunci: kamera serah-peta tidak pernah masuk ke bola awan (dari dalam
// bola layar jadi gelap, temuan previs), awan membingkai jalur naik kamera, dan tirai di pass akhir.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { ANCHOR_V5 } from "../components/stasiun/naskah.js";
import { susunAwan, jarakAwan, jarakLorong, AWAN } from "../components/stasiun/awan.js";
import { buatKota } from "../components/stasiun/kota3d.js";
import { ukurSerah, BINGKAI_UKUR } from "./ukur-skala-alat.mjs";

const iKota = ANCHOR_V5.findIndex((a) => a.id === "ramai");
const bola = susunAwan();

test("awan: puluhan gugus di ketinggian 0,9 sampai 2 km, tidak ada bola di lorong kamera", () => {
  assert.ok(bola.length > 150 && bola.length < 420, `${bola.length} bola`);
  for (const [x, y, z, r] of bola) {
    assert.ok(y - r > 700 && y + r < 2200, `bola di ${y} m`);
    assert.ok(jarakLorong(x, z) >= AWAN.lubang + r - 1e-9, "bola di lorong");
  }
});

test("awan: kamera serah-peta tidak pernah masuk atau menyerempet bola awan, dan benar-benar lewat di ketinggian awan", () => {
  for (const b of BINGKAI_UKUR) {
    const u = ukurSerah(iKota, b);
    let [min, lewat] = [Infinity, false];
    for (const { p } of u.sampel)
      for (const q of p.silang ? [p, p.silang] : [p]) {
        if (q.tahap !== "gedung") continue;
        min = Math.min(min, jarakAwan(q.posisi));
        if (q.posisi[1] > 1100 && q.posisi[1] < 1800) lewat = true;
      }
    assert.ok(min > 150, `${b[0]}: kamera ${min.toFixed(0)} m dari awan`);
    assert.ok(lewat, `${b[0]}: kamera tidak lewat di ketinggian awan`);
  }
  // pemeriksa tidak buta: titik di pusat bola terdekat dinilai di dalam
  const [x, y, z] = bola[0];
  assert.ok(jarakAwan([x, y, z]) < 0);
});

test("awan: satu mesh di kota, puncak lebih terang dari perut", () => {
  const kota = buatKota({ bahanToon: new THREE.MeshBasicMaterial(), hp: false });
  assert.ok(kota.mesh.includes(kota.awan));
  const { normal, color } = kota.awan.geometry.attributes;
  let [atas, bawah] = [null, null];
  for (let i = 0; i < normal.count; i++) {
    if (normal.getY(i) > 0.95) atas ??= color.getX(i) + color.getY(i) + color.getZ(i);
    if (normal.getY(i) < -0.95) bawah ??= color.getX(i) + color.getY(i) + color.getZ(i);
  }
  assert.ok(atas > bawah, "puncak krem lebih terang dari perut lilac");
});

test("tirai awan: cabang kabut pass akhir memakai noise bergumpal dan garis tinta, bukan kabut kertas rata", () => {
  const kode = readFileSync("components/stasiun/adegan.js", "utf8");
  const cabang = kode.slice(kode.indexOf("if (kabut.w > 0.)"), kode.indexOf("if (penanda.w > 0.)"));
  assert.match(cabang, /awanFbm/);
  assert.match(cabang, /tinta/);
  assert.match(kode, /const warnaKabut = new THREE\.Color\(WARNA_AWAN\.puncak\)/);
});
