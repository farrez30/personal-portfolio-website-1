// Hero beranda setinggi 230vh dengan headline menempel, tapi hanya bila geraknya jalan. Dulu
// "jalan" dibaca dari [data-gerak] yang dipasang HeadlineGulir setelah hidrasi, jadi server
// menggambar hero pendek lalu memanjang: headline turun sekitar 100 px dan seksi cerita terdorong
// (CLS sekitar 0,54 di desktop Imersif, produksi f1307fe, 4 Des 2026). Sekarang skrip sebelum
// gambar pertama yang memasang data-gerak di <html>.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const baca = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("hero pendek hanya bila <html> tidak punya data-gerak", () => {
  const css = baca("components/gerbang/gerbang.css");
  assert.match(css, /html:not\(\[data-gerak\]\) \.gerbang \{/);
  assert.match(css, /html:not\(\[data-gerak\]\) \.gerbang \.gerbang__tempel \{/);
  // Tidak lagi menunggu atribut dari React.
  assert.doesNotMatch(css, /:has\(\[data-gerak\]\)/);
});

test("skrip sebelum gambar pertama memasang data-gerak kecuali gerak dikurangi", () => {
  const src = baca("components/dunia/TiraiDunia.jsx");
  assert.match(src, /if\(!env\.kurangiGerak\)document\.documentElement\.setAttribute\("data-gerak","1"\)/);
});
