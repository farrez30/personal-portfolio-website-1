// Bilah atas di HP tidak boleh melebarkan viewport layout (4 Des 2026: scrollWidth 413 di layar 375
// pada mode Imersif, karena tombol jeda gerak menambah kendali). Ukuran sungguhan diperiksa dengan
// `node scripts/ukur-bilah.mjs <url>`; tes ini mengunci kaitan CSS-nya supaya tidak hilang diam-diam.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const baca = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const css = baca("components/bilah/bilah.css");

// Isi blok @media (max-width: 480px) yang memuat selektor `:has([data-jeda])`.
const blokJeda = () => {
  const bagian = css.split("@media").filter((b) => b.trimStart().startsWith("(max-width: 480px)"));
  return bagian.find((b) => b.includes("[data-jeda]"));
};

test("bilah: tombol jeda punya kait data-jeda yang dipakai CSS", () => {
  assert.match(baca("components/bilah/TombolJeda.jsx"), /data-jeda/);
});

test("bilah: di HP dengan tombol jeda, alat turun ke baris kedua, bukan melebar", () => {
  const blok = blokJeda();
  assert.ok(blok, "tidak ada aturan max-width 480px untuk .bilah__isi:has([data-jeda])");
  assert.match(blok, /flex-wrap:\s*wrap/);
  assert.match(blok, /\.bilah__alat\s*\{[^}]*width:\s*100%/);
});

test("bilah: tidak ada tombol yang disembunyikan di HP", () => {
  const hp = css.split("@media").filter((b) => /^\s*\(max-width/.test(b)).join("\n");
  assert.doesNotMatch(hp, /\.tema[^{]*\{[^}]*display:\s*none/);
  assert.doesNotMatch(hp, /\[data-jeda\][^{]*\{[^}]*display:\s*none/);
});
