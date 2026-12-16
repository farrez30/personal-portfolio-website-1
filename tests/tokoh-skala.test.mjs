// Resolusi kanvas tokoh mengikuti tinggi papan di layar (tokoh2d.js skalaKanvas, 16 Des 2026): unggahan kanvas penuh
// 420 x 640 sekitar 6 ms CPU di Chrome, jadi papan yang kecil di layar memakai kanvas setengah ukuran.
import test from "node:test";
import assert from "node:assert/strict";
import { skalaKanvas, SKALA_KECIL, SKALA_PENUH } from "../components/stasiun/isi/tokoh2d.js";

test("papan kecil di layar memakai kanvas setengah, papan besar kanvas penuh", () => {
  assert.equal(skalaKanvas(120, 1), 0.5);
  assert.equal(skalaKanvas(SKALA_KECIL - 1, 1), 0.5);
  assert.equal(skalaKanvas(SKALA_PENUH + 1, 0.5), 1);
  assert.equal(skalaKanvas(600, 0.5), 1);
});

test("di antara dua ambang skala tidak berganti (tidak berkedip saat kamera bergerak pelan)", () => {
  for (const px of [SKALA_KECIL, (SKALA_KECIL + SKALA_PENUH) / 2, SKALA_PENUH]) {
    assert.equal(skalaKanvas(px, 1), 1);
    assert.equal(skalaKanvas(px, 0.5), 0.5);
  }
  // gerak bolak-balik kecil di sekitar satu ambang hanya berganti sekali
  let s = 1, ganti = 0;
  for (const px of [250, 238, 245, 239, 260, 250, 241, 280, 299, 290]) { const b = skalaKanvas(px, s); if (b !== s) ganti++; s = b; }
  assert.equal(ganti, 1);
});

test("setengah kanvas masih cukup tajam: kanvas 320 px untuk papan setinggi paling banyak SKALA_PENUH px", () => {
  assert.ok(SKALA_PENUH <= 640 * 0.5, "papan di layar lebih tinggi dari kanvas setengah: tokoh buram");
  assert.ok(SKALA_KECIL < SKALA_PENUH);
});

test("tokoh di luar bingkai kamera tidak dilukis ulang, tokoh di tepi bingkai tetap dilukis", async () => {
  const THREE = await import("three");
  const { diBingkai } = await import("../components/stasiun/isi/tokoh2d.js");
  const kam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 500);
  kam.position.set(0, 10, 20); kam.lookAt(0, 0, 0);
  const benda = (x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); o.updateMatrixWorld(); return o; };
  assert.equal(diBingkai(kam, benda(0, 0, 0), 1), true, "tengah bingkai");
  assert.equal(diBingkai(kam, benda(0, 0, 40), 1), false, "di belakang kamera");
  assert.equal(diBingkai(kam, benda(80, 0, 0), 1), false, "jauh di samping");
  // tepi kanan bingkai pada jarak sekitar 22 m: setengah lebar bingkai sekitar 14 m; bola 1,6 m masih menyentuh
  assert.equal(diBingkai(kam, benda(15, 0, 0), 1), true, "tepi bingkai");
  // frustum dihitung ulang saat kamera berpindah
  kam.position.set(80, 10, 20); kam.lookAt(80, 0, 0);
  assert.equal(diBingkai(kam, benda(80, 0, 0), 2), true, "kamera pindah, waktu baru");
});
