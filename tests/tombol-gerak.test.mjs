// Mikro-interaksi tombol (katalog gerak-ui di ai-farrez, konteks portofolio): tekan, label bergulir, ikon menunjuk.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const baca = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const bersih = (p) => baca(p).replace(/\/\*[\s\S]*?\*\//g, "");

/** [selektor, isi, kondisi @media] untuk setiap aturan, termasuk @media bersarang. */
function aturan(s, media = "") {
  const hasil = [];
  for (let i = 0; ; ) {
    const buka = s.indexOf("{", i);
    if (buka < 0) return hasil;
    let j = buka + 1;
    for (let dalam = 1; dalam; j++) dalam += s[j] === "{" ? 1 : s[j] === "}" ? -1 : 0;
    const kepala = s.slice(i, buka).trim(), isi = s.slice(buka + 1, j - 1);
    if (kepala.startsWith("@media")) hasil.push(...aturan(isi, `${media} ${kepala}`));
    else if (!kepala.startsWith("@")) hasil.push([kepala, isi, media]);
    i = j;
  }
}
const semua = [...aturan(bersih("app/globals.css")), ...aturan(bersih("components/contact/contact.css"))];

test("hover tombol dan chip hanya untuk penunjuk yang bisa melayang", () => {
  const h = semua.filter(([k]) => /(\.tombol|kontak__chip)[^,]*:hover/.test(k));
  assert.equal(h.length, 5);
  for (const [k, , m] of h) assert.match(m, /hover: hover/, k);
});

test("gulir dan geser hanya saat gerak tidak dikurangi, dan papan ketik mendapat yang sama dengan hover", () => {
  const g = semua.filter(([k, i]) => /tombol/.test(k) && /translate:/.test(i));
  for (const [k, , m] of g) assert.match(m, /reduced-motion: no-preference/, k);
  for (const sasaran of [".gulir-kata > span", "> svg:last-child"]) {
    const k = g.map(([x]) => x).filter((x) => x.endsWith(sasaran));
    assert.ok(k.some((x) => x.includes(":hover")) && k.some((x) => x.includes(":focus-visible")), sasaran);
  }
});

test("tekan satu kali saja: tidak ada komponen yang mengecilkan .tombol lagi", () => {
  assert.ok(semua.some(([k, i]) => k === ".tombol:active:not(:disabled)" && /scale: 0\.97/.test(i)));
  assert.doesNotMatch(bersih("components/ringan/ringan.css"), /\.tombol[^{]*:active/);
});

test("label bergulir: kembarannya sama persis dan tidak dibacakan dua kali", () => {
  const isi = aturan(bersih("app/globals.css")).find(([k]) => k === ".gulir-kata > span::after")[1];
  assert.match(isi, /content: attr\(data-kata\) \/ ""/);
  for (const [f, n] of [["web/src/lib/imersif/Gerbang.svelte", 2], ["web/src/lib/komponen/Ringan.svelte", 2]]) {
    const m = [...baca(f).matchAll(/class="gulir-kata"><span data-kata=\{(.+?)\}>\{(.+?)\}<\/span><\/span>/g)];
    assert.equal(m.length, n, f);
    for (const [, a, b] of m) assert.equal(a, b, f);
  }
});

test("menunggu kirim: amplop bergerak lewat aria-busy formulir, bukan kelas yang bisa tertinggal", () => {
  const [k, , m] = semua.find(([, i]) => i.includes("kontak-amplop"));
  assert.match(k, /\.kontak__form\[aria-busy="true"\]/);
  assert.match(m, /reduced-motion: no-preference/);
  assert.match(baca("web/src/lib/komponen/Kontak.svelte"), /aria-busy=\{kabar\?\.jenis === 'memuat'\}/);
});

test("gagal kirim tidak menuduh isian kosong: galatJudul hanya untuk isian yang kurang", () => {
  for (const p of ["web/src/lib/komponen/Kontak.svelte", "components/contact/Contact.jsx"]) {
    const s = baca(p), baris = s.split("\n").filter((b) => b.includes("galatJudul"));
    assert.equal(baris.length, 2, p);
    for (const b of baris) assert.match(b, /if \(kurang\(/, p);
    assert.match(s, /catch[^]*?galatKirim/, p);
  }
});
