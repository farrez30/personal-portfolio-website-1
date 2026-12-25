// Gulir per bab: penyaring gestur roda, bab tujuan, easing (web/src/lib/imersif/lompat.js).
import test from "node:test";
import assert from "node:assert/strict";
import { buatPenyaring, babTujuan, easeKeluar, ukuranRoda, LAMA_MS, DERAU } from "../web/src/lib/imersif/lompat.js";

// Dua bentuk usapan trackpad, 40 event selama ~2,5 s: naik cepat lalu meluruh, dan naik pelan (puncak di tengah).
const usapanCepat = () => Array.from({ length: 40 }, (_, k) => ({ t: k * 62, ukuran: Math.max(2, (k === 0 ? 14 : 90) * Math.exp(-Math.max(0, k - 1) / 12)) }));
const usapanPelan = () => Array.from({ length: 40 }, (_, k) => ({ t: k * 62, ukuran: Math.max(2, 90 * Math.sin((k / 40) * Math.PI) ** 2) }));

// Meniru pengendali: begitu langkah dimulai, kunci selama LAMA_MS.
const jalankan = (events) => {
  const p = buatPenyaring();
  let kunciSampai = -1;
  const langkah = [];
  for (const e of events) {
    if (p.masuk(e.ukuran, e.t, e.t < kunciSampai)) {
      langkah.push(e.t);
      kunciSampai = e.t + LAMA_MS;
    }
  }
  return langkah;
};

test("satu usapan trackpad yang naik cepat memulai tepat satu langkah, sejak event pertama yang berarti", () => {
  assert.deepEqual(jalankan(usapanCepat()), [0]);
});

test("usapan yang naik pelan: ekor inersia sesudah kunci tidak menjadi langkah susulan yang tidak diminta", () => {
  const langkah = jalankan(usapanPelan());
  assert.ok(langkah.length <= 2, `langkah: ${langkah}`);
});

test("notch mouse berjarak 400 ms: tiap notch satu langkah", () => {
  const p = buatPenyaring();
  const hasil = [0, 400, 800, 1200].map((t) => p.masuk(100, t, false));
  assert.deepEqual(hasil, [true, true, true, true]);
});

test("event saat terkunci tidak pernah memulai langkah, dan event di bawah derau diabaikan", () => {
  const p = buatPenyaring();
  assert.equal(p.masuk(100, 0, true), false);
  assert.equal(p.masuk(DERAU - 1, 1000, false), false);
});

test("usapan kedua sesudah jeda memulai langkah baru; usapan yang menguat di tengah (kilat) juga", () => {
  const p = buatPenyaring();
  assert.equal(p.masuk(30, 0, false), true);
  assert.equal(p.masuk(30, 50, false), false);
  assert.equal(p.masuk(30, 100, false), false);
  assert.equal(p.masuk(30, 1500, false), true, "jeda lama = gestur baru");
  assert.equal(p.masuk(20, 1530, false), false);
  assert.equal(p.masuk(80, 1800, false), true, "ukuran naik jauh di atas amplop dan jeda >= 190 ms");
});

test("babTujuan: batas atas, modul lab bebas, kembali dari lab", () => {
  const n = 12;
  const lab = 11;
  assert.equal(babTujuan(0, -1, lab, n), -1);
  assert.equal(babTujuan(0, 1, lab, n), 1);
  assert.equal(babTujuan(10, 1, lab, n), 11, "bab terakhir masuk ke awal modul lab");
  assert.equal(babTujuan(11, 1, lab, n + 2), -1, "di modul lab gulir rel tetap bebas");
  assert.equal(babTujuan(11, -1, lab, n), 10, "dari awal modul lab kembali satu bab");
  assert.equal(babTujuan(-1, 1, lab, n), -1);
});

test("easeKeluar: 0 ke 1, naik terus, cepat di awal (lebih dari 50% jarak di seperempat waktu)", () => {
  assert.equal(easeKeluar(0), 0);
  assert.equal(easeKeluar(1), 1);
  let lalu = 0;
  for (let t = 0.05; t <= 1; t += 0.05) {
    const v = easeKeluar(t);
    assert.ok(v >= lalu);
    lalu = v;
  }
  assert.ok(easeKeluar(0.25) > 0.5);
  assert.equal(easeKeluar(2), 1);
});

test("ukuranRoda memakai deltaMode: piksel, baris, halaman", () => {
  assert.equal(ukuranRoda({ deltaY: -100, deltaMode: 0 }, 800), 100);
  assert.equal(ukuranRoda({ deltaY: 3, deltaMode: 1 }, 800), 48);
  assert.equal(ukuranRoda({ deltaY: 1, deltaMode: 2 }, 800), 800);
});

test("tempo bab: gulir satu langkah 0,8 s, kamera antar gedung 1,3 sampai 1,6 s (ADR 0072)", async () => {
  const { ANCHOR_V5, JENIS, durasiAntara } = await import("../components/stasiun/naskah.js");
  assert.equal(LAMA_MS, 800);
  ANCHOR_V5.forEach((a, i) => {
    if (i + 1 >= ANCHOR_V5.length || JENIS[a.keluar].makro) return;
    const d = durasiAntara(i, i + 1);
    assert.ok(d >= 1.3 && d <= 1.6, `${a.id}: ${d} s`);
  });
});
