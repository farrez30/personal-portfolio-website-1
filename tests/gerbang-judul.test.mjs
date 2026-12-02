// Judul hero satu bagian (naskah v3 tanpa bagian `a`) harus terbaca sejak halaman dimuat. Dulu kata-katanya
// hanya naik antara gulir 0,35 dan 0,8, jadi di posisi teratas hero tidak punya judul (2 Des 2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const jsx = readFileSync(new URL("../components/gerbang/HeadlineGulir.jsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../components/gerbang/gerbang.css", import.meta.url), "utf8");

test("judul tanpa bagian a diberi kelas hg--tunggal", () => {
  assert.match(jsx, /className=\{a \? "hg" : "hg hg--tunggal"\}/);
});

test("kata judul tunggal tidak menunggu gulir: --k dipaku 1, masuk lewat animasi saat dimuat", () => {
  const blok = css.match(/\.hg--tunggal \.hg__kata \{([^}]*)\}/);
  assert.ok(blok, "aturan .hg--tunggal .hg__kata ada");
  assert.match(blok[1], /--k:\s*1;/);
  assert.match(blok[1], /animation:\s*hg-masuk/);
  assert.match(css, /@keyframes hg-masuk/);
});

test("gerak dikurangi: animasi masuk dimatikan", () => {
  assert.match(css, /prefers-reduced-motion: reduce\)\s*\{\s*\.hg--tunggal \.hg__kata \{\s*animation: none;/);
});
