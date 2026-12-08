import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, statSync, readFileSync } from "node:fs";

const DIR = new URL("../public/assets/dunia/tek/", import.meta.url);

test("tekstur lantai: empat berkas WebP, total di bawah 1 MB (batas ADR 0041)", () => {
  const nama = readdirSync(DIR).sort();
  assert.deepEqual(nama, ["karpet-256.webp", "karpet-512.webp", "papan-256.webp", "papan-512.webp"]);
  const total = nama.reduce((n, f) => n + statSync(new URL(f, DIR)).size, 0);
  assert.ok(total < 1024 * 1024, `total ${total} byte`);
  for (const f of nama) assert.equal(readFileSync(new URL(f, DIR)).subarray(8, 12).toString(), "WEBP", f);
});

test("adegan memuat kedua tekstur lantai per kelas perangkat", () => {
  const src = readFileSync(new URL("../components/stasiun/adegan.js", import.meta.url), "utf8");
  assert.match(src, /ulang\(gambarKarpet, "karpet"\)/);
  assert.match(src, /ulang\(gambarPapan, "papan"\)/);
  assert.match(src, /hp \? 256 : 512/);
});
