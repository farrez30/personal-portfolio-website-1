// Lapisan awan serah terima kota ke peta (adegan.js cabang kabut pass akhir, naskah.js efekSerahPeta,
// ADR 0042 dan masukan Farrez 4 Des 2026). Kamera naik menghadap ke bawah menembus tiga lapis awan di
// 1,9, 2,6, dan 3,4 km; pola dan celah di atas kota diikat ke dunia, bukan lingkaran layar yang menutup.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ANCHOR_V5 } from "../components/stasiun/naskah.js";
import { ukurSerah, BINGKAI_UKUR } from "./ukur-skala-alat.mjs";

const iKota = ANCHOR_V5.findIndex((a) => a.id === "ramai");
const LAPIS = [1.9, 2.6, 3.4];
const kode = readFileSync("components/stasiun/adegan.js", "utf8");
const cabang = kode.slice(kode.indexOf("if (kabut.w > 0.)"), kode.indexOf("if (penanda.w > 0.)"));

test("lapisan awan: kamera menembus ketiga lapis saat awan sudah mulai tampak, sebelum kota ditukar ke peta", () => {
  for (const b of BINGKAI_UKUR) {
    const u = ukurSerah(iKota, b);
    const s = u.sampel.map(({ e, p }) => ({ e, V: p.awanV, K: p.awanK, kabut: p.kabut ?? 0, silang: !!p.silang }));
    for (const a of LAPIS) {
      const lewat = s.find((x) => x.V !== undefined && x.V > a * x.K);
      assert.ok(lewat, `${b[0]}: lapis ${a} km tidak pernah dilewati`);
      assert.ok(lewat.kabut > 0, `${b[0]}: lapis ${a} km dilewati saat awan belum tampak`);
      assert.ok(!lewat.silang, `${b[0]}: lapis ${a} km dilewati sesudah tukar dimulai`);
    }
    // jejak bingkai naik terus sepanjang serah terima (pola awan tidak pernah membesar balik)
    const V = s.filter((x) => x.V !== undefined).map((x) => x.V);
    for (let i = 1; i < V.length; i++) assert.ok(V[i] >= V[i - 1] - 1e-9, `${b[0]}: jejak bingkai turun di sampel ${i}`);
  }
});

test("lapisan awan: tiga lapis diikat ke dunia, celah di atas fokus ikut jejak bingkai, tepi digaris tinta", () => {
  assert.match(cabang, /for \(int i = 0; i < 3; i\+\+\)/);
  assert.match(cabang, /1\.9 \+ \.75 \* fi/, "ketinggian lapis 1,9, 2,6, 3,4 km");
  assert.match(cabang, /vec2 w = q \* min\(F, /, "pola di koordinat dunia, bukan layar");
  assert.match(cabang, /float d = length\(q \* F\)/, "celah di koordinat dunia");
  assert.match(cabang, /kabutJari \* awan\.x/);
  assert.match(cabang, /tinta/);
  assert.doesNotMatch(cabang, /mix\(1\.3, kabutJari/, "lingkaran layar lama yang menutup dari tepi sudah dibuang");
  assert.match(kode, /const warnaKabut = new THREE\.Color\(0xfffaf0\)/);
});
