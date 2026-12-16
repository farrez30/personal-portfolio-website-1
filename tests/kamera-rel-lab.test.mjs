// Rel kamera modul lab memakai jumlah rak yang sama sebelum dan sesudah lab selesai dibangun (16 Des 2026). Dulu rel
// memakai 7 rak sampai lab siap lalu pindah ke jumlah sebenarnya, dan kamera di ujung lorong melompat 1,2 m saat gulir
// sangat cepat tiba di modul lab sebelum lab selesai dibangun (uji gulir --nyata roda-cepat, kamera-lompat).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buatRel, poseRel, susunLab } from "../components/stasiun/lab.js";
import { proyek } from "../content/proyek.js";

test("jumlah rak sementara di adegan.js dihitung dari daftar proyek, bukan angka tetap", () => {
  const src = readFileSync(new URL("../components/stasiun/adegan.js", import.meta.url), "utf8");
  const baris = src.split(/\r?\n/).find((b) => b.includes("const relLab ="));
  assert.ok(baris, "relLab tidak ditemukan");
  assert.doesNotMatch(baris, /\?\?\s*\d/, "rel lab memakai angka rak tetap sebelum lab dibangun");
  assert.match(src, /const jumlahRak = susunLab\(daftar\)\.rak\.length/);
});

test("rel dengan jumlah rak yang salah menggeser kamera di ujung lorong (alasan tes di atas)", () => {
  const n = susunLab(proyek).rak.length;
  const [a, b] = [poseRel(buatRel(n, false), 1, { henti: true }), poseRel(buatRel(n - 1, false), 1, { henti: true })];
  assert.ok(Math.hypot(...a.posisi.map((v, i) => v - b.posisi[i])) > 0.5);
});
