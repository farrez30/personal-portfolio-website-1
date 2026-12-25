// Senja kampus (ADR 0069, components/stasiun/senja.js). Yang dikunci: AO dan buram habis saat kamera jauh di atas
// kota, lapisan mahal mati di HP lemah, tahap lain tidak tersentuh, dan senja kota lebih gelap dari sore kampus.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { SORE, JARAK_DEKAT, kuatDekat, FRAGMENT_AO } from "../components/stasiun/senja.js";
import { LAYAR, MATI, tentukanKualitas, buatGradientMap } from "../components/stasiun/dunia.js";
import { SENJA } from "../components/stasiun/kotaHidup.js";

const terang = (hex) => {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
};
const baca = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("kuatDekat: penuh di dekat gedung, nol di atas kota, turun tanpa loncat", () => {
  assert.equal(kuatDekat(0), 1);
  assert.equal(kuatDekat(JARAK_DEKAT[0]), 1);
  assert.equal(kuatDekat(JARAK_DEKAT[1]), 0);
  assert.equal(kuatDekat(900), 0);
  let lalu = 1;
  for (let j = JARAK_DEKAT[0]; j <= JARAK_DEKAT[1]; j += 0.5) {
    const v = kuatDekat(j);
    assert.ok(v <= lalu && v >= 0 && lalu - v < 0.03, `jarak ${j}: ${lalu} ke ${v}`);
    lalu = v;
  }
});

test("kualitas: HP lemah tanpa AO dan buram, mode mati tanpa ketiganya", () => {
  assert.deepEqual([tentukanKualitas({}).ao, tentukanKualitas({}).buram, tentukanKualitas({}).nada], [true, true, true]);
  const lemah = tentukanKualitas({ hp: true, hpLemah: true });
  assert.deepEqual([lemah.ao, lemah.buram, lemah.nada], [false, false, true]);
  assert.deepEqual([MATI.ao, MATI.buram, MATI.nada], [false, false, false]);
});

test("senja di gedung, globe, dan lab (ADR 0071); peta tetap rata; globe tanpa AO dan buram", () => {
  for (const nama of ["gedung", "globe", "lab"]) assert.ok(LAYAR[nama].senja, nama);
  assert.equal(LAYAR.peta.senja, undefined);
  assert.deepEqual([LAYAR.globe.senja.ao, LAYAR.globe.senja.buram], [0, 0]);
  assert.ok(LAYAR.lab.senja.ao > 0);
});

test("palet sore: ramp sah, langit atas lebih gelap dari bawah, petang kota lebih gelap dari sore kampus", () => {
  assert.doesNotThrow(() => buatGradientMap(SORE.ramp));
  assert.ok(terang(SORE.langit.atas) < terang(SORE.langit.bawah));
  assert.ok(terang(SENJA.langit) < terang(SORE.latar), "petang lebih gelap");
  assert.ok(SENJA.kunciKuat < 1);
  assert.ok(terang(SORE.tokoh) > 0.6 && terang(SORE.tokoh) < 1, "tokoh diwarnai, tidak digelapkan");
});

test("bahan warna papan tokoh mengikuti rona sore", () => {
  assert.match(baca("components/stasiun/isi/isiHidup.js"), /papan\.material\.color\.set\(rona\)/);
  assert.match(baca("components/stasiun/adegan.js"), /rona: SORE\.tokoh/);
});

test("shader AO: bidang datar tidak menggelapkan dirinya (uji sudut ke normal), tap dari define", () => {
  assert.match(FRAGMENT_AO, /dot\(n, v \/ max\(l, 1e-4\)\) - 0\.12/);
  assert.match(FRAGMENT_AO, /i < TAP;/);
  assert.match(FRAGMENT_AO, /proj\.z/);
});
