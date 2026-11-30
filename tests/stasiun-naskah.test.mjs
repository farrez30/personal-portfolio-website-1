// Kontrak naskah kamera cerita v5 (storyboard-build.md §8): urutan babak, variasi perpindahan,
// batas durasi di dalam gedung, gerak dikurangi, teks id dan en.
import { test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { ANCHOR_V5, JENIS, BATAS_DALAM, durasiPindah, periksaNaskah, pemicuAnchorV5, perluRantai, jalurAnchor, durasiRuas, durasiAntara, lintasTahap, RUAS_MIN, RUAS_MAKS } from "../components/stasiun/naskah.js";
import { BABAK_V5 } from "../content/cerita-v5.js";

test("naskah v5 sehat: tanpa jenis sama berturut-turut, durasi dalam gedung di bawah batas", () => {
  assert.deepEqual(periksaNaskah(), []);
});

test("urutan anchor: gerbang, sepuluh babak sesuai urutan konten, lalu modul lab", () => {
  assert.deepEqual(ANCHOR_V5.map((a) => a.id), ["gerbang", ...BABAK_V5.map((b) => b.id), "modul-lab"]);
  assert.equal(BABAK_V5.length, 10);
});

test("tiap babak menunjuk seksinya lewat kelas bab--<id>", () => {
  for (const b of BABAK_V5) assert.equal(ANCHOR_V5.find((a) => a.id === b.id).seksi[0].sel, `.bab--${b.id}`);
});

test("pemeriksa menangkap dua jenis sama berturut-turut", () => {
  const rusak = [{ id: "a", keluar: "whip", durasi: 0.6 }, { id: "b", keluar: "whip", durasi: 0.6 }];
  assert.match(periksaNaskah(rusak).join(), /jenis sama berturut-turut/);
});

test("pemeriksa menangkap perpindahan dalam gedung yang terlalu lama, tapi tidak serah terima makro", () => {
  assert.match(periksaNaskah([{ id: "a", keluar: "orbit", durasi: BATAS_DALAM + 0.1 }]).join(), /melewati/);
  assert.deepEqual(periksaNaskah([{ id: "a", keluar: "zoom-satelit", durasi: 5.5 }]), []);
  assert.equal(JENIS["zoom-satelit"].makro, true);
});

test("gerak dikurangi: semua perpindahan jadi potongan", () => {
  ANCHOR_V5.forEach((_, i) => assert.equal(durasiPindah(i, true), 0));
  assert.equal(durasiPindah(1), 1.4);
  assert.equal(durasiPindah(99), 0);
});

test("pemicu gulir naik berurutan dan seksi yang belum ada tidak memundurkan urutan", () => {
  const ada = new Map(ANCHOR_V5.map((a, i) => [a.seksi[0].sel, { atas: i * 800, tinggi: 800 }]));
  ada.delete(".bab--biaya");
  const t = pemicuAnchorV5((sel) => ada.get(sel) ?? null);
  assert.equal(t.length, ANCHOR_V5.length);
  for (let i = 1; i < t.length; i++) assert.ok(t[i].y > t[i - 1].y || t[i].id === "biaya", `urutan ${t[i].id}`);
});

test("judul dan isi tiap babak ada di id dan en, tanpa pola teks yang dilarang", () => {
  for (const b of BABAK_V5) {
    for (const k of ["judul", "isi"]) for (const l of ["id", "en"]) {
      assert.ok(b[k][l]?.trim().length > 3, `${b.id}.${k}.${l}`);
      assert.doesNotMatch(b[k][l], / · | — | \| |→/, `${b.id}.${k}.${l} memakai penyambung simbol`);
    }
  }
});

// ---- Gulir cepat tidak memotong kamera (masukan Farrez 1 Des 2026) ------------------------------------
const n = ANCHOR_V5.length;

test("setiap anchor punya pose, jadi rantai selalu bersambung tanpa lompatan perantara", () => {
  ANCHOR_V5.forEach((a, i) => assert.ok(a.pose, `anchor ${i} (${a.id}) tanpa pose`));
});

test("lompatan lebih dari satu langkah lewat serah terima dirantai; satu langkah dan satu tahap tidak", () => {
  let ada = 0;
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      const harap = Math.abs(a - b) > 1 && lintasTahap(a, b);
      assert.equal(perluRantai(a, b), harap, `${a} ke ${b}`);
      if (harap) ada++;
    }
  }
  assert.ok(ada > 0, "naskah punya lompatan yang perlu dirantai");
  assert.equal(perluRantai(3, 3), false);
  assert.equal(perluRantai(-1, 5), false);
});

test("jalur rantai: menaik atau menurun satu langkah demi satu langkah, berakhir di tujuan", () => {
  const maju = jalurAnchor(0, n - 1);
  assert.deepEqual(maju, Array.from({ length: n - 1 }, (_, k) => k + 1));
  const mundur = jalurAnchor(n - 1, 2);
  assert.deepEqual(mundur, Array.from({ length: n - 3 }, (_, k) => n - 2 - k));
  assert.deepEqual(jalurAnchor(4, 4), []);
  assert.deepEqual(jalurAnchor(4, 5), [5]);
});

test("tiap ruas rantai memakai gerak serah terimanya sendiri, dipadatkan dan dibatasi", () => {
  for (let a = 0; a + 1 < n; a++) {
    for (const [dari, ke] of [[a, a + 1], [a + 1, a]]) {
      const d = durasiRuas(dari, ke);
      assert.ok(d >= RUAS_MIN - 1e-9 && d <= RUAS_MAKS + 1e-9, `${dari} ke ${ke}: ${d}`);
      assert.ok(d <= durasiAntara(dari, ke, false) + RUAS_MIN, "tidak lebih lama dari gerak biasa");
    }
  }
  // Zoom satelit 5,5 detik dan jendela 2,8 detik dipadatkan ke batas atas.
  const satelit = ANCHOR_V5.findIndex((a) => a.keluar === "zoom-satelit");
  assert.equal(durasiRuas(satelit, satelit + 1), RUAS_MAKS);
});

test("gerak dikurangi tetap memotong: rantai tidak dipakai", () => {
  const sumber = readFileSync(new URL("../components/stasiun/adegan.js", import.meta.url), "utf8");
  assert.match(sumber, /pose && tujuan && !kurangiGerak && \(blend\?\.rantai \|\| perluRantai\(blend \? blend\.ke : lalu, i\)\)/);
  assert.match(sumber, /if \(blend\.rantai && rantai\.length\)/);
  assert.match(sumber, /const tjRuas = blend\.ke !== indeks \? poseAnchor\(blend\.ke, tegak\) : null;/);
});
