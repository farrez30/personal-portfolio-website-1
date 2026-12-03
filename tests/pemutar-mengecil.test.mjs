// Pemutar musik mengecil sendiri jadi cakram (bukan hilang): setelah beberapa detik tanpa
// interaksi, atau saat pengunjung mengklik atau memfokuskan tempat lain. Pointer atau fokus
// di dalam pemutar menahannya.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buatPengecil, TUNDA_KECIL_MS } from "../components/musik/pengecil.js";

const baca = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// Penjadwal palsu: waktu maju hanya saat dipanggil.
function dunia(tunda = 1000) {
  let now = 0;
  let id = 0;
  const antri = new Map();
  const jadwal = { kecil: 0 };
  const p = buatPengecil({
    tunda,
    kecilkan: () => jadwal.kecil++,
    setTimer: (fn, ms) => (antri.set(++id, { fn, at: now + ms }), id),
    hapusTimer: (i) => antri.delete(i),
  });
  const maju = (ms) => {
    now += ms;
    for (const [i, t] of [...antri]) if (t.at <= now) (antri.delete(i), t.fn());
  };
  return { p, jadwal, maju };
}

test("mengecil setelah tunda tanpa interaksi", () => {
  const { p, jadwal, maju } = dunia();
  p.mulai();
  maju(999);
  assert.equal(jadwal.kecil, 0);
  maju(1);
  assert.equal(jadwal.kecil, 1);
});

test("interaksi di dalam pemutar mengulang hitungan dari awal", () => {
  const { p, jadwal, maju } = dunia();
  p.mulai();
  maju(800);
  p.sentuh();
  maju(800);
  assert.equal(jadwal.kecil, 0);
  maju(200);
  assert.equal(jadwal.kecil, 1);
});

test("klik atau fokus di luar langsung mengecilkan", () => {
  const { p, jadwal, maju } = dunia();
  p.mulai();
  p.luar();
  assert.equal(jadwal.kecil, 1);
  maju(5000); // timer lama tidak boleh menembak lagi
  assert.equal(jadwal.kecil, 1);
});

test("pointer di dalam menahan timer, hitungan lanjut saat pointer keluar", () => {
  const { p, jadwal, maju } = dunia();
  p.mulai();
  p.tahan("pointer", true);
  maju(10000);
  assert.equal(jadwal.kecil, 0);
  p.tahan("pointer", false);
  maju(999);
  assert.equal(jadwal.kecil, 0);
  maju(1);
  assert.equal(jadwal.kecil, 1);
});

test("fokus keyboard di dalam menahan timer dan juga klik luar", () => {
  const { p, jadwal, maju } = dunia();
  p.mulai();
  p.tahan("fokus", true);
  maju(10000);
  p.luar();
  assert.equal(jadwal.kecil, 0);
  p.tahan("fokus", false);
  maju(1000);
  assert.equal(jadwal.kecil, 1);
});

test("setelah berhenti (sudah mengecil) tidak ada yang menembak, dan mulai lagi menghitung ulang", () => {
  const { p, jadwal, maju } = dunia();
  p.mulai();
  p.berhenti();
  maju(5000);
  p.luar();
  assert.equal(jadwal.kecil, 0);
  p.mulai();
  maju(1000);
  assert.equal(jadwal.kecil, 1);
});

test("tunda bawaan beberapa detik", () => {
  assert.ok(TUNDA_KECIL_MS >= 5000 && TUNDA_KECIL_MS <= 15000);
});

test("komponen memasang pengecil: klik dan fokus luar, hover dan fokus dalam, X mengecilkan", () => {
  const src = baca("components/musik/PemutarMusik.jsx");
  assert.match(src, /import \{ buatPengecil \} from "\.\/pengecil\.js"/);
  assert.match(src, /document\.addEventListener\("pointerdown", luar, true\)/);
  assert.match(src, /document\.addEventListener\("focusin", luar, true\)/);
  assert.match(src, /onPointerEnter=/);
  assert.match(src, /onPointerLeave=/);
  assert.match(src, /onFocus=/);
  assert.match(src, /onBlur=/);
  // X tetap mengecilkan lewat jalur yang sama, tidak menghapus pemutar.
  assert.match(src, /onClick=\{kecilkan\}/);
  // Tombol cakram membawa aria-expanded, dan fokus dipindah saat membuka atau mengecil.
  assert.match(src, /aria-expanded=\{!sembunyi\}/);
  assert.match(src, /tombolBuka\.current\?\.focus\(\)/);
  assert.match(src, /tombolPutar\.current\?\.focus\(\)/);
});

test("css: transisi dua arah halus (pegas saat membesar), hanya memudar saat gerak dikurangi", () => {
  const css = baca("components/musik/pemutar.css");
  assert.match(css, /\.vinyl-player \{[^}]*transition:\s*transform var\(--pegas-durasi\) var\(--pegas\)[^}]*opacity[^}]*visibility/s);
  assert.match(css, /prefers-reduced-motion: reduce\) \{[^}]*transition: opacity 200ms ease, visibility 0s linear 200ms/s);
});
