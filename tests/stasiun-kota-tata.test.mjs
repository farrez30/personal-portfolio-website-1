// Kontrak tata kota babak luar kantor (kotaTata.js, kota.js): aturan terukur dari riset layout kota
// (docs/decisions/0033). Tiap pemeriksa di kota-aturan.mjs diuji dua kali: lolos pada kota nyata, dan
// menangkap kota yang sengaja dirusak, supaya pemeriksa yang buta ketahuan.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buatTata } from "../components/stasiun/kotaTata.js";
import { susunKota, WARNA_JALAN, WARNA_AIR, MOBIL, PESAN, dataMobil, posisiMobil, posisiPesan, skalaPesan } from "../components/stasiun/kota.js";
import { buatKota } from "../components/stasiun/kota3d.js";
import { selisihRona } from "../components/stasiun/kotaGeo.js";
import { W } from "../components/stasiun/lantai.js";
import * as A from "./kota-aturan.mjs";

const K = susunKota();
const T = K.tata;
const rusak = (ubah) => {
  const t = structuredClone(T);
  ubah(t);
  return t;
};

test("kota dibangun deterministik: seed sama, data sama", () => {
  assert.equal(JSON.stringify(buatTata()), JSON.stringify(T));
  assert.equal(susunKota(), K, "dibuat sekali, dipakai ulang");
});

test("tapak gedung tidak menyentuh sungai plus sempadan 0,5 lebar jalan lokal", () => {
  assert.deepEqual(A.tapakDiSungai(T), []);
  assert.ok(T.sungai.sempadan >= 0.5 * 11);
  const di = T.sungai.titik.find((p) => p[1] === 0);
  const salah = rusak((t) => Object.assign(t.bangunan[0], { x0: di[0] - 5, x1: di[0] + 5, z0: -5, z1: 5 }));
  assert.equal(A.tapakDiSungai(salah).length, 1);
  // gedung di tepi sempadan (kurang dari 5,5 m dari tepi air) juga ditolak
  const sempit = rusak((t) => Object.assign(t.bangunan[0], { x0: di[0] - 30 - 3 - 10, x1: di[0] - 30 - 3, z0: -5, z1: 5 }));
  assert.equal(A.tapakDiSungai(sempit).length, 1);
});

test("tapak gedung tidak menyentuh pita jalan mana pun", () => {
  assert.deepEqual(A.tapakDiJalan(T), []);
  const salah = rusak((t) => {
    const r = t.jalan.find((x) => x.kelas === "L");
    Object.assign(t.bangunan[3], { x0: r.a[0] + 10, x1: r.a[0] + 30, z0: r.a[1] - 3, z1: r.a[1] + 3 });
  });
  assert.ok(A.tapakDiJalan(salah).length >= 1);
});

test("semua lot punya tepi ke jalan", () => {
  assert.deepEqual(A.lotTanpaJalan(T), []);
  assert.ok(T.lot.length > 300);
  const salah = rusak((t) => t.lot.push({ x0: -60, x1: -40, z0: -30, z1: -20, jenis: "bangunan" }));
  assert.equal(A.lotTanpaJalan(salah).length, 1);
});

test("tiap perpotongan jalan dan sungai punya jembatan lurus (60..120 derajat), hanya di arteri dan kolektor", () => {
  assert.deepEqual(A.jembatan(T), []);
  assert.ok(T.jalan.filter((r) => r.jembatan).length >= 2);
  assert.ok(A.jembatan(rusak((t) => t.jalan.forEach((r) => delete r.jembatan))).length >= 3);
  assert.ok(A.jembatan(rusak((t) => (t.jalan.find((r) => r.jembatan && r.kelas === "K").kelas = "L"))).length >= 1);
  const miring = rusak((t) => {
    const r = t.jalan.find((x) => x.jembatan);
    r.b = [r.b[0], r.b[1] + 800];
  });
  assert.ok(A.jembatan(miring).some((s) => /derajat/.test(s)), "silang miring");
});

test("hierarki lebar: arteri minimal 2x lokal, sungai minimal 2x arteri", () => {
  assert.deepEqual(A.hierarki(T), []);
  assert.ok(A.hierarki(rusak((t) => t.jalan.filter((r) => r.kelas === "A").forEach((r) => (r.lebar = 15)))).length >= 1);
  assert.ok(A.hierarki(rusak((t) => (t.sungai.lebar = 40))).length >= 1);
});

test("tinggi gedung turun dari pusat: median 20% radius pusat minimal 4x median di luar 70% radius", () => {
  assert.deepEqual(A.gradienTinggi(T), []);
  assert.equal(A.gradienTinggi(rusak((t) => t.bangunan.forEach((b) => (b.h = 12)))).length, 1);
});

test("luas blok bervariasi (koefisien variasi minimal 0,25)", () => {
  assert.deepEqual(A.variasiBlok(T), []);
  assert.equal(A.variasiBlok(rusak((t) => t.blok.forEach((b) => Object.assign(b, { x1: b.x0 + 80, z1: b.z0 + 60 })))).length, 1);
});

test("porsi jalan 25 sampai 35 persen, taman dan air 10 sampai 20 persen", () => {
  assert.deepEqual(A.porsiJalan(T), []);
  assert.equal(A.porsiJalan(rusak((t) => t.jalan.forEach((r) => (r.lebar *= 2)))).length, 1);
  assert.deepEqual(A.porsiHijauAir(T), []);
  assert.equal(A.porsiHijauAir(rusak((t) => (t.taman = []))).length, 1);
});

test("kantor jadi landmark: blok sendiri berisi gedung lain, 1,2 sampai 1,5x gedung tertinggi dalam 2 blok, aksen miliknya sendiri, dekat air", () => {
  assert.deepEqual(A.landmark(T), []);
  assert.ok(T.bangunan.filter((b) => b.blok === T.kantor.blok).length >= 3);
  assert.ok(A.landmark(rusak((t) => (t.bangunan = t.bangunan.filter((b) => b.blok !== t.kantor.blok)))).length >= 1, "kantor sendirian");
  assert.ok(A.landmark(rusak((t) => (t.kantor.tinggi = 30))).length >= 1, "kantor terlalu menjulang");
  assert.ok(A.landmark(rusak((t) => (t.bangunan.find((b) => b.blok === t.kantor.blok).h = 30))).length >= 1, "tetangga terlalu tinggi");
  // aksen merah hanya milik kantor (kulitGedung), tidak dipakai gedung, jalan, atau mobil
  assert.equal(K.kotak.filter((b) => b[6] === W.merah).length, 0);
  assert.equal(K.pita.filter((p) => p.warna === W.merah).length, 0);
  // tepi air terdekat dari dinding kantor dalam 100 m
  const dekat = Math.min(...T.sungai.titik.filter((p) => Math.abs(p[1]) < 100).map((p) => p[0] - T.sungai.lebar / 2 - 20));
  assert.ok(dekat > 0 && dekat <= 100, `tepi air ${dekat} m dari kantor`);
});

test("graf jalan satu komponen", () => {
  assert.deepEqual(A.grafSatu(T), []);
  const putus = rusak((t) => {
    const k = t.graf.simpul.findIndex((p) => p[0] === 65 && p[1] === -440);
    t.graf.sisi = t.graf.sisi.filter(([a, b]) => a !== k && b !== k);
  });
  assert.equal(A.grafSatu(putus).length, 1);
});

test("tidak ada jalan berona biru: biru hanya untuk air, selisih rona dengan air minimal 60 derajat", () => {
  for (const [nama, w] of Object.entries(WARNA_JALAN)) assert.ok(selisihRona(w, WARNA_AIR) >= 60, `${nama} ${w.toString(16)}`);
  for (const p of K.pita) if (p.warna !== WARNA_AIR) assert.ok(selisihRona(p.warna, WARNA_AIR) >= 60, `pita ${p.warna.toString(16)} mirip air`);
  assert.ok(selisihRona(0x4a5c8c, WARNA_AIR) < 60, "aspal kebiruan terbaca sebagai air (pemeriksa tidak buta)");
});

test("tol layang: jalan terlebar, tiang tidak di sungai, jalan, atau gedung", () => {
  assert.ok(T.tol.lebar > Math.max(...T.jalan.map((r) => r.lebar)));
  for (const [x, z] of T.tol.tiang) {
    assert.ok(T.sungai.titik.every(([sx, sz]) => Math.hypot(sx - x, sz - z) > 30), `tiang ${x},${z} di sungai`);
    assert.ok(!A.diJalan(T, [x, z], 2), `tiang ${x},${z} di jalan`);
    assert.ok(T.bangunan.every((b) => !(x > b.x0 - 2 && x < b.x1 + 2 && z > b.z0 - 2 && z < b.z1 + 2)), `tiang ${x},${z} di gedung`);
  }
  assert.ok(T.tol.tiang.length > 20);
});

test("mobil: badan tetap di pita jalan, tidak menembus gedung, melambat di tikungan, dan bergerak", () => {
  assert.ok(MOBIL.jumlah >= 40 && MOBIL.jumlah <= 80);
  const [p, , l] = MOBIL.ukuran.map((v) => v / 2);
  for (let j = 0; j < MOBIL.jumlah; j++) for (let t = 0; t < 90; t += 1.3) {
    const q = posisiMobil(dataMobil(j), t);
    assert.ok(A.diJalan(T, [q.posisi[0], q.posisi[2]]), `mobil ${j} t=${t} di luar jalan`);
    for (const [a, b] of [[p, l], [p, -l], [-p, l], [-p, -l]]) {
      const [x, z] = [q.posisi[0] + a * Math.cos(q.ry) + b * Math.sin(q.ry), q.posisi[2] - a * Math.sin(q.ry) + b * Math.cos(q.ry)];
      assert.ok(A.diJalan(T, [x, z], 1.5), `badan mobil ${j} t=${t} keluar jalan di ${x},${z}`);
      assert.ok(T.bangunan.every((g) => !(x > g.x0 && x < g.x1 && z > g.z0 && z < g.z1)), `mobil ${j} menembus gedung`);
    }
    assert.ok(q.posisi[1] - MOBIL.ukuran[1] / 2 >= 0.7 - 3.6 - 1e-9, "roda di atas aspal arteri");
  }
  const m = dataMobil(0);
  const langkah = Array.from({ length: 600 }, (_, i) => {
    const [a, b] = [posisiMobil(m, i * 0.15).posisi, posisiMobil(m, i * 0.15 + 0.2).posisi];
    return Math.hypot(a[0] - b[0], a[2] - b[2]);
  });
  assert.ok(Math.min(...langkah) < 0.7 * Math.max(...langkah), `tidak melambat (${Math.min(...langkah)}..${Math.max(...langkah)})`);
  assert.notDeepEqual(posisiMobil(m, 0).posisi, posisiMobil(m, 1).posisi);
  const sama = Array.from({ length: MOBIL.jumlah }, (_, j) => dataMobil(j)).filter((d) => d.loop === 0);
  for (let t = 0; t < 60; t += 3) for (const a of sama) for (const b of sama) if (a !== b) {
    const [pa, pb] = [posisiMobil(a, t).posisi, posisiMobil(b, t).posisi];
    assert.ok(Math.hypot(pa[0] - pb[0], pa[2] - pb[2]) > 8, "mobil bertumpuk");
  }
});

test("denyut data: tiap denyut di dalam setengah lebar jalan, mengalir ke pintu kantor", () => {
  assert.equal(T.rute.length, 16);
  assert.equal(PESAN.jumlah, 128);
  const pintu = T.kantor.pintu;
  for (const r of T.rute) {
    assert.deepEqual(r.titik.at(-1), pintu, "rute berakhir di pintu kantor");
    assert.ok(r.panjang > 250, "berawal jauh dari kantor");
  }
  for (let j = 0; j < PESAN.jumlah; j++) for (let t = 0; t < 40; t += 0.37) {
    const p = posisiPesan(j, t);
    assert.ok(A.diJalan(T, [p[0], p[2]], 0.01), `denyut ${j} t=${t} di luar jalan: ${p}`);
    const s = skalaPesan(j, t);
    assert.ok(s >= 0 && s <= 1);
  }
  // tiap rute dilewati denyut yang tiba di pintu, dan ukurannya mengecil di sana
  for (let r = 0; r < T.rute.length; r++) {
    let [terdekat, skala] = [Infinity, 1];
    for (let t = 0; t < 40; t += 0.005) {
      const p = posisiPesan(r, t);
      const d = Math.hypot(p[0] - pintu[0], p[2] - pintu[1]);
      if (d < terdekat) [terdekat, skala] = [d, skalaPesan(r, t)];
    }
    assert.ok(terdekat < 1.2, `rute ${r} tidak tiba di pintu (${terdekat} m)`);
    assert.ok(skala < 0.2, `denyut ${r} masih besar di pintu (${skala})`);
  }
  assert.equal(A.diJalan(T, [-40, -25]), false, "tengah blok kantor bukan jalan (pemeriksa tidak buta)");
});

test("anggaran: kota di bawah 30 draw call dan 100 ribu verteks; mobil dan denyut masing-masing satu draw call", () => {
  const bahan = new THREE.MeshBasicMaterial();
  const kota = buatKota({ bahanToon: bahan, bahanPesan: bahan, hp: false });
  assert.ok(kota.mesh.length <= 30, `${kota.mesh.length} draw call`);
  const verteks = kota.diam.geometry.attributes.position.count + kota.kulitAtas.geometry.attributes.position.count;
  assert.ok(verteks < 100000, `${verteks} verteks`);
  assert.equal(kota.mobil.count, MOBIL.jumlah);
  assert.equal(kota.pesan.count, PESAN.jumlah);
  assert.equal(buatKota({ bahanToon: bahan, bahanPesan: bahan, hp: true }).mobil.count, MOBIL.jumlah / 2);
});

test("kepadatan babak: tanpa kepadatan tak ada denyut, dengan kepadatan denyut tampak dan matriks terhingga", () => {
  const bahan = new THREE.MeshBasicMaterial();
  const kota = buatKota({ bahanToon: bahan, bahanPesan: bahan, hp: false });
  const m = new THREE.Matrix4();
  const skala = (mesh, j) => {
    mesh.getMatrixAt(j, m);
    return m.elements[0] ** 2 + m.elements[1] ** 2 + m.elements[2] ** 2;
  };
  kota.atur(0, 0);
  assert.ok([...Array(PESAN.jumlah).keys()].every((j) => skala(kota.pesan, j) === 0));
  kota.atur(1.7, 1);
  assert.ok([...Array(PESAN.jumlah).keys()].some((j) => skala(kota.pesan, j) > 0.5));
  kota.pesan.getMatrixAt(5, m);
  assert.ok(m.elements.every(Number.isFinite));
});
