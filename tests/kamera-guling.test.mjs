// Cakrawala tidak terguling bolak-balik di jalur mana pun (16 Des 2026). Serah terima peta ke globe dulu mencampur arah
// atas peta dengan y dunia selagi arah pandang berayun, jadi layar terguling sampai 12 derajat lalu kembali; saat gulir
// sangat cepat jalur itu dipadatkan ke rantai 0,7 detik dan uji gulir --nyata mencatat roll-lompat di desktop dan HP.
// Diukur seperti adegan.js memasang kamera: lookAt dengan arah atas naikPose.
import test from "node:test";
import assert from "node:assert/strict";
import { ANCHOR_V5, poseAnchor, poseJalur, naikPose, durasiRuas, RUAS_MIN } from "../components/stasiun/naskah.js";

const sub = (a, b) => a.map((v, i) => v - b[i]);
const silang = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const satuan = (v) => v.map((x) => x / Math.hypot(...v));
const guling = (p) => {
  const kanan = satuan(silang(naikPose(p), satuan(sub(p.posisi, p.lihat))));
  return (Math.asin(Math.max(-1, Math.min(1, kanan[1]))) * 180) / Math.PI;
};
// Ambang detektor uji gulir: 3 derajat per 50 ms. Ruas rantai paling pendek RUAS_MIN detik, jadi per satuan e jalur
// paling banyak 3 / 0,05 * RUAS_MIN derajat.
const BATAS_PER_E = (3 / 0.05) * RUAS_MIN;

for (const [nama, bingkai] of [["lebar", { aspek: 1440 / 900, tegak: false }], ["tegak", { aspek: 390 / 844, tegak: true }]]) {
  test(`${nama}: laju gulingan tiap jalur di bawah ambang detektor, juga saat dirantai`, () => {
    for (let i = 0; i + 1 < ANCHOR_V5.length; i++) {
      const a = poseAnchor(i, bingkai.tegak), b = poseAnchor(i + 1, bingkai.tegak);
      if (!a || !b) continue;
      const n = 1000;
      let lalu = null, tl = null, maks = 0;
      for (let k = 0; k <= n; k++) {
        const p = poseJalur(i, a, b, k / n, bingkai);
        const r = guling(p);
        if (lalu != null && tl === p.tahap) maks = Math.max(maks, Math.abs(r - lalu) * n);
        [lalu, tl] = [r, p.tahap];
      }
      // durasi rantai paling pendek untuk ruas ini, dalam satuan RUAS_MIN
      const skala = durasiRuas(i, i + 1, 99) / RUAS_MIN;
      assert.ok(maks <= BATAS_PER_E * skala, `${ANCHOR_V5[i].id}: ${maks.toFixed(1)} derajat per e`);
    }
  });
}
