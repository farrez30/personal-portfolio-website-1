import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { lewatiBilaMati } from "../components/stasiun/isi/isiHidup.js";
import { buatPengaturMutu, tingkatMutu, RASIO_MIN, perluGambarLagi } from "../components/stasiun/mutu.js";

// Jalankan `ms` milidetik bingkai; dt boleh fungsi dari tingkat kini (perangkat yang lega setelah turun).
const simulasi = (tingkat = tingkatMutu(2, 1.5)) => {
  const ganti = [];
  const m = buatPengaturMutu(tingkat, (x, n) => ganti.push(n));
  let t = 0;
  const jalan = (ms, dt, js = 0) => {
    for (const akhir = t + ms; t < akhir; ) {
      const d = typeof dt === "function" ? dt(m.kini(), t) : dt;
      t += d;
      m.catat(t, d, d * js);
    }
  };
  return { m, ganti, jalan };
};

test("tingkat pertama selalu mutu penuh, tiap tingkat lebih ringan, dan tidak ada yang di bawah batas buram", () => {
  for (const [ss, rasio, n] of [[2, 1.5, 3], [2, 1, 2], [1.5, 1.25, 3], [1, 1, 2]]) {
    const x = tingkatMutu(ss, rasio);
    assert.equal(x.length, n, `ss ${ss} rasio ${rasio}`);
    assert.deepEqual(x[0], { skala: 1, tinta: ss });
    for (let i = 1; i < x.length; i++) assert.ok(x[i].skala < x[i - 1].skala && x[i].tinta <= x[i - 1].tinta && x[i].skala * rasio >= RASIO_MIN);
  }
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
  assert.deepEqual(s.ganti, [1, 2]);
});

test("perangkat sangat lambat (400 ms per bingkai) ikut diturunkan", () => {
  const s = simulasi();
  s.jalan(5200, 400);
  assert.equal(s.m.kini(), 1, "dalam 13 bingkai, bukan 45");
  s.jalan(60000, 400);
  assert.deepEqual(s.ganti, [1, 2]);
});

test("turun pertama terjadi dalam 1,5 detik pada 20 bingkai per detik", () => {
  const s = simulasi();
  s.jalan(1500, 50);
  assert.equal(s.m.kini(), 1);
});

test("beban sesaat: mutu naik lagi sesudah 10 detik lancar", () => {
  const s = simulasi();
  s.jalan(1500, 50); // satu jendela penuh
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
  s.jalan(1500, 50); // satu jendela penuh
  s.jalan(40000, 21);
  assert.equal(s.m.kini(), 1);
});

test("prosesor yang kewalahan: resolusi tidak diturunkan, karena tidak menolong", () => {
  const s = simulasi();
  s.jalan(30000, 45, 0.8);
  assert.deepEqual(s.ganti, []);
  s.jalan(1600, 45, 0.2);
  assert.equal(s.m.kini(), 1, "begitu kartu grafis yang menahan, mutu turun");
});

test("cabang tersembunyi tidak ditelusuri, dan posisinya benar begitu tampil lagi", () => {
  const buat = (pasang) => {
    const sc = new THREE.Scene(), g = new THREE.Group(), anak = new THREE.Object3D(), cucu = new THREE.Object3D();
    sc.add(g.add(anak.add(cucu)));
    if (pasang) lewatiBilaMati(g);
    let hitung = 0;
    const asli = cucu.updateMatrixWorld;
    cucu.updateMatrixWorld = function (p) { hitung++; asli.call(this, p); };
    g.position.set(1, 2, 3);
    g.visible = false;
    sc.updateMatrixWorld();
    const mati = hitung;
    anak.position.x = 5; cucu.rotation.y = 0.4; sc.position.z = -7; // berubah selagi tersembunyi, juga leluhurnya
    sc.updateMatrixWorld();
    g.visible = true;
    sc.updateMatrixWorld();
    return { mati, m: cucu.matrixWorld.toArray() };
  };
  const [a, b] = [buat(false), buat(true)];
  assert.equal(a.mati, 1);
  assert.equal(b.mati, 0);
  assert.deepEqual(b.m, a.m);
});

test("leluhur bermatriks tetap yang pindah selagi cabangnya tersembunyi: matriks anak tetap benar", () => {
  const sc = new THREE.Scene(), g = new THREE.Group();
  sc.add(g); lewatiBilaMati(g); g.matrixAutoUpdate = false;
  sc.updateMatrixWorld();
  g.visible = false; sc.position.x = 4; sc.updateMatrixWorld();
  sc.matrixAutoUpdate = false; g.visible = true; sc.updateMatrixWorld();
  assert.equal(g.matrixWorld.elements[12], 4);
});

test("adegan: posisi benda dihitung sekali per tahap, dan ukuran target berganti sebelum bingkai digambar", () => {
  const a = readFileSync(new URL("../components/stasiun/adegan.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const g = a.slice(a.indexOf("const gambarTahap ="), a.indexOf("const dilatih ="));
  const [hitung, mati, normal, hidup] = ["sc.updateMatrixWorld();", "sc.matrixWorldAutoUpdate = false;", "renderer.render(sc, camera);", "sc.matrixWorldAutoUpdate = true;"].map((x) => g.indexOf(x));
  assert.ok(hitung > 0 && hitung < mati && mati < normal && g.lastIndexOf("renderer.render(sc, camera);") < hidup);
  const b = a.slice(a.indexOf("  const bingkai = (ms) => {"));
  assert.ok(b.indexOf("ukur();") < b.indexOf("const digambar = langkah();"));
  assert.match(a, /const dinilai = !uji \|\|/);
});

test("dua loncatan panjang di antara sedikit bingkai lancar bukan laju", () => {
  const s = simulasi();
  let n = 0;
  s.jalan(12000, () => (++n % 14 < 2 ? 900 : 16.7));
  assert.deepEqual(s.ganti, []);
});

test("kamera diam di layar cepat: 60 sampai 90 gambar per detik; layar sampai 90 Hz dan kamera bergerak tidak dibatasi", () => {
  const laju = (hz, tenang) => {
    let lalu = null, n = 0;
    for (let k = 0; k < hz * 2; k++) {
      const ms = (k * 1000) / hz;
      if (perluGambarLagi(ms, lalu, tenang)) { n++; lalu = ms; }
    }
    return n / 2;
  };
  for (const hz of [60, 75, 90]) assert.equal(laju(hz, true), hz, `${hz} Hz`);
  for (const hz of [120, 144, 165, 240]) assert.ok(laju(hz, true) >= 59 && laju(hz, true) <= 90, `${hz} Hz: ${laju(hz, true)}`);
  for (const hz of [60, 120, 165, 240]) assert.equal(laju(hz, false), hz);
});
