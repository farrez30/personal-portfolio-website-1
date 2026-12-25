import { test } from "node:test";
import assert from "node:assert/strict";
import { buatPengaturMutu, tingkatMutu } from "../components/stasiun/mutu.js";

// Jalankan `ms` milidetik bingkai; dt boleh fungsi dari tingkat kini (perangkat yang lega setelah turun).
const simulasi = (tingkat = tingkatMutu(2)) => {
  const ganti = [];
  const m = buatPengaturMutu(tingkat, (x, n) => ganti.push(n));
  let t = 0;
  const jalan = (ms, dt) => {
    for (const akhir = t + ms; t < akhir; ) {
      const d = typeof dt === "function" ? dt(m.kini(), t) : dt;
      t += d;
      m.catat(t, d);
    }
  };
  return { m, ganti, jalan };
};

test("tingkat pertama selalu mutu penuh, tinta tidak pernah lebih besar dari bawaannya", () => {
  for (const ss of [2, 1.5, 1]) {
    const x = tingkatMutu(ss);
    assert.deepEqual(x[0], { skala: 1, tinta: ss });
    for (let i = 1; i < x.length; i++) assert.ok(x[i].tinta < x[i - 1].tinta && x[i].skala <= x[i - 1].skala, `ss ${ss} tingkat ${i}`);
  }
  assert.equal(tingkatMutu(2).length, 4);
});

test("perangkat lancar: mutu penuh tidak pernah diganti", () => {
  const s = simulasi();
  s.jalan(60000, 16.7);
  assert.deepEqual(s.ganti, []);
});

test("satu macet panjang atau tab yang kembali tidak menurunkan mutu", () => {
  const s = simulasi();
  let n = 0;
  s.jalan(20000, () => (++n % 30 === 0 ? 180 : n % 100 === 0 ? 4000 : 16.7));
  assert.deepEqual(s.ganti, []);
});

test("tersendat terus: turun satu per satu sampai tingkat terbawah, lalu berhenti", () => {
  const s = simulasi();
  s.jalan(30000, 50);
  assert.deepEqual(s.ganti, [1, 2, 3]);
});

test("perangkat sangat lambat (400 ms per bingkai) ikut diturunkan", () => {
  const s = simulasi();
  s.jalan(60000, 400);
  assert.deepEqual(s.ganti, [1, 2, 3]);
});

test("turun pertama terjadi dalam 3 detik pada 20 bingkai per detik", () => {
  const s = simulasi();
  s.jalan(3000, 50);
  assert.equal(s.m.kini(), 1);
});

test("beban sesaat: mutu naik lagi sesudah 10 detik lancar", () => {
  const s = simulasi();
  s.jalan(2250, 50); // satu jendela penuh
  s.jalan(8000, 16.7);
  assert.equal(s.m.kini(), 1, "belum boleh naik");
  s.jalan(6000, 16.7);
  assert.equal(s.m.kini(), 0);
});

test("tingkat atas memang terlalu berat: dicoba sekali, lalu menetap tanpa bolak-balik", () => {
  const s = simulasi();
  s.jalan(180000, (n) => (n === 0 ? 40 : 16.7));
  assert.deepEqual(s.ganti, [1, 0, 1]);
});

test("laju tanggung (antara lancar dan sendat) tidak menggeser mutu ke mana pun", () => {
  const s = simulasi();
  s.jalan(2250, 50); // satu jendela penuh
  s.jalan(40000, 21);
  assert.equal(s.m.kini(), 1);
});
