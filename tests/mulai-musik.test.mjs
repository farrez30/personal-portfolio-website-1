import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buatPemutar, mulaiSaatGestur, GESTUR } from "../components/musik/mulai.js";

const tolak = (name) => ({ play: () => Promise.reject(Object.assign(new Error(name), { name })) });
const napas = () => new Promise((r) => setTimeout(r, 0));

test("lagu diganti saat play() belum selesai (AbortError) tidak mematikan niat memutar", async () => {
  let ditolak = 0;
  const putar = buatPemutar(() => ditolak++);
  assert.equal(await putar(tolak("AbortError")), false);
  assert.equal(await putar(tolak("NotSupportedError")), false);
  assert.equal(ditolak, 0);
  assert.equal(await putar({ play: () => Promise.resolve() }), true);
});

test("autoplay yang dilarang dilaporkan sekali", async () => {
  let ditolak = 0;
  await buatPemutar(() => ditolak++)(tolak("NotAllowedError"));
  assert.equal(ditolak, 1);
});

test("penolakan yang datang terlambat tidak membatalkan percobaan sesudahnya", async () => {
  let ditolak = 0, gagal;
  const putar = buatPemutar(() => ditolak++);
  const lama = putar({ play: () => new Promise((_, g) => (gagal = g)) });
  assert.equal(await putar({ play: () => Promise.resolve() }), true);
  gagal(Object.assign(new Error(), { name: "NotAllowedError" }));
  assert.equal(await lama, false);
  assert.equal(ditolak, 0);
});

test("layar sentuh: pointerdown ditolak, touchend dari ketukan yang sama memutar, lalu pendengar lepas", async () => {
  const s = new EventTarget();
  let boleh = false, n = 0;
  mulaiSaatGestur(s, async () => (n++, boleh));
  s.dispatchEvent(new Event("pointerdown"));
  await napas();
  boleh = true;
  s.dispatchEvent(new Event("touchend"));
  await napas();
  assert.equal(n, 2);
  for (const j of GESTUR) s.dispatchEvent(new Event(j));
  await napas();
  assert.equal(n, 2, "sesudah jalan tidak memutar lagi, walau pengunjung menjeda");
});

test("menyentuh pemutar sendiri melepas pendengar tanpa memutar", async () => {
  const s = new EventTarget();
  let n = 0;
  mulaiSaatGestur(s, async () => (n++, false), (e) => e.type === "pointerdown");
  s.dispatchEvent(new Event("pointerdown"));
  // klik berikutnya di luar pemutar: pengunjung baru saja memilih sendiri, jangan dipaksa
  s.dispatchEvent(new Event("click"));
  await napas();
  assert.equal(n, 0);
});

test("kedua pemutar memakai modul ini, bukan play() mentah", () => {
  for (const f of ["components/musik/PemutarMusik.jsx", "web/src/lib/imersif/PemutarMusik.svelte"]) {
    const kode = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
    assert.doesNotMatch(kode, /\.play\(\)/, f);
    assert.match(kode, /mulaiSaatGestur\(/, f);
  }
});
