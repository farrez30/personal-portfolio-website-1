// Panel teks bab harus cukup gelap agar kontras lolos di bingkai terburuk (diukur di pane lewat
// scripts/ukur-kontras.mjs; tes ini menjaga angka CSS-nya, ukuran sungguhan tetap dari skrip itu).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../components/cerita/cerita.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

test("panel di belakang teks bab: alfa minimal 0,8 dan tanpa backdrop-filter", () => {
  const blok = css.match(/\.cerita-kerja--dunia \.bab__teks::before\s*\{([^}]*)\}/)?.[1] ?? "";
  const alfa = Number(blok.match(/background:\s*rgb\([^/]*\/\s*([\d.]+)\)/)?.[1]);
  assert.ok(alfa >= 0.8, `alfa panel ${alfa}`);
  assert.doesNotMatch(blok, /backdrop-filter/);
  assert.doesNotMatch(blok, /mask-image/, "tepi panel tegas, bukan kabut yang memudar di bawah teks");
});

test("nomor bab terang: lolos 4,5 di atas panel terburuk (latar putih di bawah panel beralfa 0,84)", () => {
  const warna = css.match(/\.bab__nomor\s*\{[^}]*color:\s*(#[0-9a-f]{6})/i)?.[1];
  assert.ok(warna, "warna nomor ditemukan");
  const latar = 0.84 * (14 / 255) + 0.16; // luminans kasar panel di atas putih, dalam ruang linear dibulatkan ke atas
  const L = latar ** 2.2;
  assert.ok((lum(warna) + 0.05) / (L + 0.05) >= 4.5, `${warna}`);
});
