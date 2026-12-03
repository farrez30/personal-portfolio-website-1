// Pemutar musik itu fixed, dan tempatnya baru diketahui setelah terpasang: mode dari localStorage
// (Imersif di kanan atas) dan, di HP, apakah hero sudah lewat (cakram di kanan atas). Server
// menggambarnya di kiri bawah, jadi tanpa penahan panel tampil lalu melompat: CLS 0,297 di beranda
// Ringan dan 0,714 di Imersif (Lighthouse seluler, produksi b362aef, 3 Des 2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const baca = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("panel dan cakram tidak terlihat sampai tempatnya diketahui", () => {
  const css = baca("components/musik/pemutar.css");
  assert.match(css, /\.vinyl-player:not\(\[data-siap\]\),\s*\.vinyl-reopen:not\(\[data-siap\]\)\s*\{[^}]*visibility: hidden;[^}]*transition: none;/);
});

test("data-siap baru dipasang setelah mode diketahui", () => {
  const src = baca("components/musik/PemutarMusik.jsx");
  assert.match(src, /const \[siap, setSiap\] = useState\(false\);/);
  assert.match(src, /useEffect\(\(\) => \{\s*if \(mode\) setSiap\(true\);\s*\}, \[mode\]\);/);
  // Panel dan cakram sama-sama ditahan.
  assert.equal(src.match(/data-siap=\{siap \|\| undefined\}/g)?.length, 2);
});

test("hero yang sudah lewat atau tersembunyi dibaca langsung, bukan menunggu IntersectionObserver", () => {
  const src = baca("components/musik/PemutarMusik.jsx");
  // Callback IntersectionObserver datang sebingkai kemudian; sebelum itu panel sudah tampil di
  // tempat yang salah. Di mode Ringan .gerbang tidak ditampilkan, jadi rect-nya kosong.
  assert.match(src, /setLewatHero\(hero\.getBoundingClientRect\(\)\.bottom <= 0\);/);
});
