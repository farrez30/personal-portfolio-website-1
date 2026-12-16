// Jalur burung di atas kampus: data murni (components/stasiun/burung.js).
import test from "node:test";
import assert from "node:assert/strict";
import { posisiBurung, KAWANAN, PUSAT } from "../components/stasiun/burung.js";

test("tiap burung tetap di atas atap dan di sekitar kampus, tidak menembus tanah atau menjauh", () => {
  for (let i = 0; i < KAWANAN.length; i++) {
    for (let t = 0; t < 400; t += 0.5) {
      const b = posisiBurung(i, t);
      assert.ok(b.y >= 10.5 && b.y <= 18, `burung ${i} t=${t}: y ${b.y}`);
      assert.ok(Math.abs(b.x - PUSAT.x) <= KAWANAN[i].rx + 1e-6 && Math.abs(b.z - PUSAT.z) <= KAWANAN[i].rz + 1e-6);
      assert.ok(Math.abs(b.kepak) <= 0.62 + 1e-9);
    }
  }
});

test("gerak mulus: lompatan posisi antar 50 ms di bawah 1 m dan hadap berubah di bawah 0,1 rad", () => {
  for (let i = 0; i < KAWANAN.length; i++) {
    let lalu = posisiBurung(i, 0);
    for (let t = 0.05; t < 120; t += 0.05) {
      const b = posisiBurung(i, t);
      assert.ok(Math.hypot(b.x - lalu.x, b.y - lalu.y, b.z - lalu.z) < 1, `burung ${i} t=${t}`);
      let d = Math.abs(b.hadap - lalu.hadap);
      d = Math.min(d, Math.PI * 2 - d);
      assert.ok(d < 0.1, `hadap ${i} t=${t}: ${d}`);
      lalu = b;
    }
  }
});

test("burung menghadap arah geraknya (kecepatan maju searah hadap)", () => {
  for (let i = 0; i < KAWANAN.length; i++) {
    for (const t of [0, 7, 31, 90]) {
      const a = posisiBurung(i, t);
      const b = posisiBurung(i, t + 0.1);
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const maju = dx * Math.sin(a.hadap) + dz * Math.cos(a.hadap);
      assert.ok(maju > 0.8 * Math.hypot(dx, dz), `burung ${i} t=${t}`);
    }
  }
});

test("kawanan beragam: arah putar berlawanan ada, fase dan kecepatan kepak tidak seragam", () => {
  assert.ok(KAWANAN.some((b) => b.w > 0) && KAWANAN.some((b) => b.w < 0));
  assert.ok(new Set(KAWANAN.map((b) => b.kepak)).size === KAWANAN.length);
  assert.ok(new Set(KAWANAN.map((b) => b.fase)).size === KAWANAN.length);
});
