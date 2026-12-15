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
