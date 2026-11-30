// Kontrak kota cerita v5 (F4, babak ramai) dari sisi kamera: gedung klien terlihat dari bidikan kota,
// kota bisa dikenali (jalan, atap, pohon, sungai, tol), jalan depan kantor tetap di z = 15, taman di
// seberang jendela, dan kepadatan lalu lintas naik. Aturan tata kota (sungai, jalan, lot, tinggi,
// graf, mobil, denyut data) ada di stasiun-kota-tata.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { susunKota, kulitGedung, batasKota, POSE_KOTA, JALAN_DEPAN, TANAH, TINGGI_LANTAI, MOBIL, jumlahTampak, PESAN, pesanTampak } from "../components/stasiun/kota.js";
import { batas, LANTAI, CELAH_JENDELA } from "../components/stasiun/lantai.js";

const K = susunKota();
const BATAS = batasKota();
const potong = (a, b) => [0, 1, 2].every((k) => a.min[k] < b.max[k] && b.min[k] < a.max[k]);
function kenaRuas(p, q, b) {
  let t0 = 0;
  let t1 = 1;
  for (let k = 0; k < 3; k++) {
    const d = q[k] - p[k];
    if (Math.abs(d) < 1e-9) {
      if (p[k] < b.min[k] || p[k] > b.max[k]) return false;
      continue;
    }
    let a = (b.min[k] - p[k]) / d;
    let c = (b.max[k] - p[k]) / d;
    if (a > c) [a, c] = [c, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, c);
    if (t0 > t1) return false;
  }
  return true;
}

test("kota bisa dikenali awam: jalan, atap, pohon, gedung, sungai, tol (lembar look-dev aturan 4)", () => {
  assert.ok(K.atap.length > 100, "rumah beratap");
  assert.ok(K.pohon.length > 500, "pohon");
  assert.ok(K.kotak.filter((b) => b[4] > 30).length > 20, "gedung tinggi di pusat");
  assert.ok(K.pita.length >= 30, "jalan berkelas, sungai, tol");
  assert.equal(K.tata.jalan.filter((r) => r.kelas === "A").length, 4, "tiga arteri kisi dan satu diagonal");
});

test("susunan kota tetap sama di tiap muat (acak deterministik)", () => {
  const a = JSON.stringify(susunKota());
  assert.equal(a, JSON.stringify(K));
  assert.equal(susunKota(), K, "dibuat sekali, dipakai ulang");
});

test("gedung klien di tepi depan bloknya, fasad jendela menghadap jalan", () => {
  const blok = K.kotak.filter((b) => b[4] === 1 && b[3] > 100 && Math.abs(b[0]) < 70 && b[2] < 0 && b[2] + b[5] / 2 > 0).at(0);
  assert.ok(blok, "pad blok kantor");
  assert.ok(Math.abs(blok[1] + 0.5 - TANAH) < 1e-9, "atas trotoar di TANAH");
  // fasad di z = 4, tepi blok 3 m di depannya, garis tengah jalan 8 m lagi
  assert.ok(Math.abs(blok[2] + blok[5] / 2 - (4 + 3)) < 1e-9);
  assert.equal(JALAN_DEPAN.z, 4 + 3 + 8);
  const depan = K.tata.jalan.find((r) => r.a[1] === JALAN_DEPAN.z && r.b[1] === JALAN_DEPAN.z && !r.pintu);
  assert.equal(depan.lebar, JALAN_DEPAN.lebar, "jalan depan kolektor yang dipakai naskah");
  // di blok klien tidak ada gedung atau pohon lain yang menabrak gedung klien
  const gedung = { min: [-LANTAI.lebar / 2, -TINGGI_LANTAI, -4], max: [LANTAI.lebar / 2, 2 * TINGGI_LANTAI + 0.6, 4.5] };
  const tabrak = BATAS.filter((b) => b.min[1] > TANAH - 0.01 && potong(gedung, b));
  assert.deepEqual(tabrak, []);
  // celah jendela lantai kantor ada di lantai 2 kulit gedung (lantai 1 dan 3 berpita merah)
  const { bawah, atas } = kulitGedung();
  const sisiDepan = [...bawah, ...atas].filter((o) => o.m[14] === 4).map(batas);
  for (const b of sisiDepan) assert.ok(b.max[1] <= 0 + 1e-9 || b.min[1] >= TINGGI_LANTAI - 0.3 - 1e-9, "tidak ada kulit depan di depan jendela lantai 2");
  assert.ok(CELAH_JENDELA[1] - CELAH_JENDELA[0] > 7);
});

test("dari bidikan kota (lebar dan tegak) atap dan fasad gedung klien tidak tertutup gedung lain", () => {
  const sasaran = [[0, 2 * TINGGI_LANTAI + 0.6, 0], [0, 0, 4], [-18, 2 * TINGGI_LANTAI, 4], [18, 2 * TINGGI_LANTAI, 4]];
  // benda di sekitar gedung klien sendiri (trotoar bloknya) tidak dihitung
  const lain = BATAS.filter((b) => b.max[1] > TANAH + 0.01);
  for (const kam of [POSE_KOTA.posisi, POSE_KOTA.tegak.posisi]) for (const t of sasaran) {
    // ujung ruas berhenti 0,5 m sebelum sasaran (sasaran ada di permukaan gedung)
    const d = Math.hypot(...t.map((v, k) => v - kam[k]));
    const ujung = t.map((v, k) => v + ((kam[k] - v) / d) * 0.5);
    const kena = lain.find((b) => kenaRuas(kam, ujung, b));
    assert.equal(kena, undefined, `${kam} ke ${t} tertutup benda di ${kena?.min}`);
  }
  // gedung klien ada di dalam bingkai: dekat titik lihat, sudutnya dari sumbu pandang kecil
  for (const p of [POSE_KOTA, POSE_KOTA.tegak]) {
    const a = p.lihat.map((v, k) => v - p.posisi[k]);
    const b = [0, 4, 0].map((v, k) => v - p.posisi[k]);
    const sdt = Math.acos(a.reduce((s, v, k) => s + v * b[k], 0) / (Math.hypot(...a) * Math.hypot(...b)));
    assert.ok(sdt < ((p.fov / 2) * Math.PI) / 180 / 2, `gedung klien ${sdt} rad dari tengah`);
  }
});

test("lalu lintas memadat: jumlah mobil dan denyut data yang tampak naik dengan kepadatan", () => {
  assert.equal(jumlahTampak(MOBIL.jumlah, 0), Math.round(MOBIL.jumlah * 0.35));
  assert.equal(jumlahTampak(MOBIL.jumlah, 1), MOBIL.jumlah);
  assert.equal(jumlahTampak(MOBIL.jumlah, 7), MOBIL.jumlah);
  assert.equal(pesanTampak(PESAN.jumlah, -1), 0);
  let lalu = -1;
  for (let k = 0; k <= 20; k++) {
    const n = jumlahTampak(MOBIL.jumlah, k / 20) + pesanTampak(PESAN.jumlah, k / 20);
    assert.ok(n >= lalu);
    lalu = n;
  }
});

test("seberang jendela gedung klien: taman tanpa gedung, pohonnya di separuh belakang", () => {
  // blok seberang jalan depan: z dari tepi jalan (JALAN_DEPAN.z + 8) sampai 56 m sesudahnya
  const z0 = JALAN_DEPAN.z + JALAN_DEPAN.lebar / 2;
  const diBlok = (b) => Math.abs(b[0]) < 28 && b[2] > z0 && b[2] < z0 + 56;
  assert.equal(K.kotak.filter((b) => diBlok(b) && b[4] > 1 && b[3] > 2).length, 0, "tidak ada gedung atau rumah");
  const pohon = K.pohon.filter(diBlok);
  assert.ok(pohon.length >= 5, "taman berpohon");
  for (const p of pohon) assert.ok(p[2] - p[3] / 2 > z0 + 20, `pohon di z ${p[2]} terlalu dekat jalan`);
});
