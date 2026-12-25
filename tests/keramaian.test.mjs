// Keramaian kampus (revisi Farrez 9 Des 2026, "sangat sepi"): tiap gedung berisi 8 sampai 14 tokoh aktif, sedikitnya tiga
// interaksi antar tokoh, semuanya di dalam bingkai bidikan tahan, tidak tertutup dinding, atap, atau perabot, dan tidak
// menembus benda. Diukur dari data PANGGUNG + RAMAI (tanpa GPU) oleh tests/ramai-ukur.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { GEDUNG, PANGGUNG, KATALOG, semuaTokoh, masalah, ringkasTegak, kepalaMenyembul, cangkangPenuh } from "./ramai-ukur.mjs";
import { RAMAI } from "../components/stasiun/panggungRamai.js";
import { MAKS_TOKOH_HP } from "../components/stasiun/isi/isiHidup.js";
import { susunLantai } from "../components/stasiun/lantai.js";
const lamaPer = {};
for (const t of susunLantai().tokoh) lamaPer[t.zona] = (lamaPer[t.zona] ?? 0) + 1;

for (const G of GEDUNG) {
  const awal = PANGGUNG[G.id].sel.length - (RAMAI[G.id]?.length ?? 0);
  const R = semuaTokoh(G, PANGGUNG[G.id].sel, awal);
  test(`${G.id}: tidak ada tokoh yang kepalanya menyembul di atas dinding sementara badannya tertutup`, () => {
    assert.deepEqual(kepalaMenyembul(G, R), []);
  });
  test(`${G.id}: 8 sampai 14 tokoh aktif dan sedikitnya tiga interaksi antar tokoh`, () => {
    assert.ok(R.titik.length >= 8 && R.titik.length <= 14, `${G.id}: ${R.titik.length} tokoh`);
    const adeganSkenario = G.id === "tarikan" ? 1 : 0; // antrean kafe: kasir melayani pelanggan, barista menyerahkan gelas
    assert.ok(R.pasangan.length + adeganSkenario >= 3, `${G.id}: ${R.pasangan.length} pasangan`);
  });
  test(`${G.id}: HP memuat keramaian ringan sampai MAKS_TOKOH_HP dan tetap berisi sedikitnya 8 tokoh`, () => {
    const lama = G.id === "kafe" || PANGGUNG[G.id].lama === false ? 0 : lamaPer[G.id] ?? 0;
    const tetap = PANGGUNG[G.id].sel.filter((s) => !s.ramai);
    let jumlah = semuaTokoh(G, tetap, tetap.length).titik.length + lama;
    for (const s of PANGGUNG[G.id].sel.filter((q) => q.ramai)) {
      const e = KATALOG[s.divisi ?? G.divisi].isi[s.i];
      const tambah = e.b ? 2 : 1;
      if (e.objek?.length || jumlah + tambah > MAKS_TOKOH_HP) continue;
      jumlah += tambah;
    }
    assert.ok(jumlah >= 8 && jumlah <= MAKS_TOKOH_HP, `${G.id}: ${jumlah} tokoh di HP`);
  });
  test(`${G.id}: tokoh baru di dalam inti isi dan kedua bingkai bidikan, tidak tertutup, dan tidak menembus benda atau tokoh lain`, () => {
    assert.deepEqual(masalah(G, R).slice(0, 12), []);
  });
  test(`${G.id}: HP tegak melihat sedikitnya 6 tokoh dan 2 interaksi di dalam bingkai, tokohnya setinggi 8% bingkai`, () => {
    const r = ringkasTegak(G, R);
    console.log(`${G.id} tegak: ${r.tokoh} tokoh, ${r.pasangan} pasangan, ${(100 * r.persen).toFixed(1)}% tinggi bingkai`);
    assert.ok(r.tokoh >= 6, `${G.id}: ${r.tokoh} tokoh di bingkai tegak`);
    assert.ok(r.pasangan + (G.id === "tarikan" ? 1 : 0) >= 2, `${G.id}: ${r.pasangan} pasangan di bingkai tegak`);
    assert.ok(r.persen >= 0.08, `${G.id}: ${(100 * r.persen).toFixed(1)}%`);
  });
}

test("RAMAI hanya menyebut entri katalog yang ada", () => {
  for (const [id, daftar] of Object.entries(RAMAI)) for (const s of daftar) assert.ok(KATALOG[s.divisi ?? GEDUNG.find((g) => g.id === id).divisi].isi[s.i], `${id}: ${s.divisi}#${s.i}`);
});

// bidikan datang dari sisi depan yang terbuka (kamera di dalam lebar gedung), jadi yang bisa memotong tokoh hanya
// penghalang di depan: dinding setinggi dada di sana harus ketahuan
test("pemeriksa kepala menyembul merah bila ada dinding setinggi dada di sisi kamera", () => {
  const depan = (G) => [...cangkangPenuh(G), { nama: "dinding depan", x0: -G.w / 2, x1: G.w / 2, y0: 0, y1: 2, z0: G.d / 2 - 0.18, z1: G.d / 2 }];
  const total = GEDUNG.reduce((n, G) => n + kepalaMenyembul(G, semuaTokoh(G, PANGGUNG[G.id].sel), depan).length, 0);
  assert.ok(total > 0, "dinding depan tidak menghasilkan temuan");
});
