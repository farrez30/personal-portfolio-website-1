// Jaringan kota dunia di globe dan putaran bumi (masukan Farrez 1 Des 2026, ADR 0030).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  KOTA_DUNIA, BUSUR, kendaliBusur, titikBusur, kemajuanPaket, langkahBumi, warnaBusur,
  OMEGA, PERIODE_PUTAR, TANJAK_PUTAR, TAU_KEMBALI,
} from "../components/stasiun/jaringan.js";
import { ORBIT_KLIEN, R_BUMI } from "../components/stasiun/peta.js";

const baca = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const DUA_PI = 2 * Math.PI;

test("kota dunia tersebar di enam benua, bukan hanya Indonesia", () => {
  const k = Object.values(KOTA_DUNIA);
  assert.ok(k.length >= 12, `hanya ${k.length} kota`);
  for (const [lon, lat] of k) {
    assert.ok(lon >= -180 && lon <= 180 && lat >= -90 && lat <= 90);
  }
  assert.equal(Object.keys(KOTA_DUNIA)[0], "jakarta", "Jakarta pertama: titik merahnya sudah ada di globe");
  const lons = k.map(([lon]) => lon);
  assert.ok(Math.min(...lons) < -100 && Math.max(...lons) > 140, "dari Amerika sampai Australia dan Jepang");
  assert.ok(k.some(([, lat]) => lat < -20) && k.some(([, lat]) => lat > 45), "belahan selatan dan utara");
  const luarAsia = k.filter(([lon]) => lon < 40 || lon > 150).length;
  assert.ok(luarAsia >= 6, "kota di luar Asia Tenggara dan Asia Timur cukup banyak");
});

test("busur: kota ada, tidak ganda, tiap kota tersambung, periode beragam dan cepat", () => {
  const pasang = new Set();
  const terhubung = new Set();
  for (const b of BUSUR) {
    assert.ok(KOTA_DUNIA[b.dari] && KOTA_DUNIA[b.ke], `${b.dari}-${b.ke}`);
    assert.notEqual(b.dari, b.ke);
    const kunci = [b.dari, b.ke].sort().join("-");
    assert.ok(!pasang.has(kunci), `busur ganda ${kunci}`);
    pasang.add(kunci);
    terhubung.add(b.dari);
    terhubung.add(b.ke);
    assert.ok(b.periode >= 1.2 && b.periode <= 3.8, `${kunci}: periode ${b.periode}`);
    assert.ok(b.fase >= 0 && b.fase < 1);
  }
  assert.deepEqual([...terhubung].sort(), Object.keys(KOTA_DUNIA).sort(), "tiap kota punya busur");
  const periode = new Set(BUSUR.map((b) => b.periode));
  assert.ok(periode.size >= 12, "kecepatan paket beda-beda");
  assert.ok(Math.min(...BUSUR.map((b) => b.periode)) < 1.5, "ada yang cepat");
});

test("busur melengkung di atas permukaan dan di bawah orbit satelit terdekat", () => {
  const orbitTerendah = Math.min(...ORBIT_KLIEN.map((o) => o.r));
  for (const b of BUSUR) {
    const k = kendaliBusur(b.dari, b.ke);
    for (let u = 0; u <= 1.0001; u += 0.05) {
      const r = Math.hypot(...titikBusur(k, u));
      assert.ok(r >= R_BUMI - 1e-6, `${b.dari}-${b.ke} u=${u.toFixed(2)} menembus bumi: ${r}`);
      assert.ok(r < orbitTerendah - 3, `${b.dari}-${b.ke} menabrak orbit: ${r}`);
    }
    // Ujung busur tepat di kota.
    assert.ok(Math.abs(Math.hypot(...titikBusur(k, 0)) - R_BUMI) < 1e-6);
    assert.ok(Math.abs(Math.hypot(...titikBusur(k, 1)) - R_BUMI) < 1e-6);
    assert.ok(k.tinggi > 0 && k.tinggi <= 45 + 1e-9);
  }
  // Makin jauh makin tinggi (sampai batas).
  const dekat = kendaliBusur("london", "frankfurt").tinggi;
  const jauh = kendaliBusur("jakarta", "london").tinggi;
  assert.ok(jauh > dekat);
});

test("paket: berulang tiap periode, di dalam 0 sampai 1, dan arah balik berlawanan", () => {
  for (const b of BUSUR) {
    for (const t of [0, 0.37, 1.9, 10.2, 99.9]) {
      const u = kemajuanPaket(b, t);
      assert.ok(u >= 0 && u < 1);
      assert.ok(Math.abs(kemajuanPaket(b, t + b.periode) - u) < 1e-9, "berulang tiap periode");
      const v = kemajuanPaket(b, t, true);
      assert.ok(v >= 0 && v <= 1);
    }
  }
  // Maju seiring waktu (sebelum berputar balik ke 0), dan paket balik bergerak sebaliknya.
  const b = BUSUR[0];
  const a1 = kemajuanPaket(b, 0.1), a2 = kemajuanPaket(b, 0.2);
  assert.ok(a2 > a1 || a1 > 0.9, "maju");
  const c1 = kemajuanPaket(b, 0.1, true), c2 = kemajuanPaket(b, 0.2, true);
  assert.ok(c2 < c1 || c1 < 0.1, "balik");
});

test("kecepatan paket berbeda: kota yang dekat lebih cepat daripada yang jauh", () => {
  const jkt = BUSUR.find((b) => b.ke === "singapore");
  const sf = BUSUR.find((b) => b.ke === "sanfrancisco");
  assert.ok(jkt.periode < sf.periode);
});

test("bumi berputar pelan sekitar enam menit per putaran, dimulai halus", () => {
  assert.equal(PERIODE_PUTAR, 360);
  const s = { sudut: 0, kecepatan: 0 };
  langkahBumi(s, 1 / 60, true);
  assert.ok(s.sudut > 0 && s.sudut < OMEGA / 60 * 0.1, "langkah pertama jauh lebih lambat daripada kecepatan penuh");
  for (let t = 0; t < 60; t += 1 / 60) langkahBumi(s, 1 / 60, true);
  assert.ok(s.kecepatan === 1);
  const sudut60 = s.sudut;
  const harap = OMEGA * (60 - TANJAK_PUTAR / 2);
  assert.ok(Math.abs(sudut60 - harap) < 0.02, `60 detik: ${sudut60} lawan ${harap}`);
  for (let t = 60; t < 360; t += 1 / 60) langkahBumi(s, 1 / 60, true);
  // sepenuhnya satu putaran dikurangi keterlambatan awal
  assert.ok(Math.abs(s.sudut - OMEGA * (360 - TANJAK_PUTAR / 2)) < 0.05);
});

test("kamera pergi: bumi kembali ke arah dasar lewat jalur terpendek dan cepat", () => {
  const maju = { sudut: DUA_PI - 0.3, kecepatan: 1 }; // tinggal 0,3 rad sebelum satu putaran
  for (let t = 0; t < 1; t += 1 / 60) langkahBumi(maju, 1 / 60, false);
  assert.ok(Math.abs(maju.sudut - DUA_PI) < 1e-3, `harus maju ke 2*pi, bukan memutar balik: ${maju.sudut}`);
  const mundur = { sudut: 0.4, kecepatan: 1 };
  for (let t = 0; t < 1; t += 1 / 60) langkahBumi(mundur, 1 / 60, false);
  assert.equal(mundur.sudut, 0);
  assert.equal(mundur.kecepatan, 0);
  // 95% selesai dalam sekitar 3 kali konstanta waktu
  const s = { sudut: 1, kecepatan: 1 };
  for (let t = 0; t < 3 * TAU_KEMBALI; t += 1 / 60) langkahBumi(s, 1 / 60, false);
  assert.ok(s.sudut < 0.06, `terlalu lambat kembali: ${s.sudut}`);
});

test("tidak berputar: sudut dasar tetap persis nol dan warna busur berulang aman", () => {
  const s = { sudut: 0, kecepatan: 0 };
  for (let i = 0; i < 120; i++) langkahBumi(s, 1 / 60, false);
  assert.equal(s.sudut, 0);
  assert.equal(warnaBusur(0), warnaBusur(5));
});

test("adegan: jaringan dan putaran hanya saat kamera diam di babak penutup, dan putaran mati bila dijeda atau gerak dikurangi", () => {
  const adegan = baca("components/stasiun/adegan.js");
  assert.match(adegan, /tahap\.globe\?\.atur\(jamGlobe\(t\), \{ jaringan: indeks === iPenutup && !blend, putar: indeks === iPenutup && !blend && !jeda && !kurangiGerak \}\);/);
  const peta3d = baca("components/stasiun/peta3d.js");
  assert.match(peta3d, /bumi\.rotation\.y = sudut;\s*kutub\.rotation\.y = sudut;/);
  assert.match(peta3d, /kutub\.add\(jakarta, cabang, busur\);/);
  assert.match(peta3d, /alfa = dt === 0 \? tujuanAlfa :/);
});
