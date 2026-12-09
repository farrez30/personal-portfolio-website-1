// Bagian luar stasiun lab (components/stasiun/stasiunLuar.js, ADR 0042): blok server bersirip
// radiator, lengan robot dengan modul baru setengah jadi, astronaut, dan robot servis. Yang dikunci:
// tidak ada yang menghalangi jendela modul A (zoom-satelit masuk lewat sana), kamera zoom tidak
// menembus bagian mana pun, dan yang bergerak tetap di tempatnya.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { susunLuar, kotakLuar, gerakLuar, ASTRONAUT, ROBOT_SERVIS, SERVER, MODUL_BARU, KULIT, perkayaan } from "../components/stasiun/stasiunLuar.js";
import { JENDELA_STASIUN, SKALA_STASIUN, rangkaStasiun, lajuOrbit, ORBIT_STASIUN, R_BUMI } from "../components/stasiun/peta.js";
import { ANCHOR_V5, poseJalur } from "../components/stasiun/naskah.js";

const luar = susunLuar();
const kotak = luar.map(kotakLuar);
const di = (p, k, sela = 0) => p.every((v, i) => v > k.min[i] - sela && v < k.max[i] + sela);
// kotak bagian lama stasiun (peta3d.js): dua modul, simpul, rangka di z -2,6
const LAMA = [
  { min: [-8.7, -2.15, -2.15], max: [-1.7, 2.15, 2.15] },
  { min: [1.7, -2.15, -2.15], max: [8.7, 2.15, 2.15] },
  { min: [-2.4, -2.4, -2.4], max: [2.4, 2.4, 2.4] },
];

test("luar: tidak ada bagian di depan jendela modul A (kolom selebar 1,5 m sampai 40 m ke atas)", () => {
  const [jx, jy, jz] = JENDELA_STASIUN.lokal;
  const kolom = { min: [jx - 1.5, jy - 1.5, jz], max: [jx + 1.5, jy + 1.5, jz + 40] };
  const iris = (a, b) => a.min.every((v, i) => v < b.max[i] && b.min[i] < a.max[i]);
  assert.deepEqual(kotak.filter((x) => iris(x, kolom)), []);
  // pemeriksa tidak buta
  assert.ok(iris(kotakLuar({ bentuk: "bola", ukuran: [0.5], pos: [jx, jy, jz + 3] }), kolom));
});

// Jarak terdekat kotak [min, max] ke sumbu x (silinder modul) dan ke pusat (simpul bola).
const jarakKeSumbuX = (x) => Math.hypot(Math.max(0, x.min[1], -x.max[1]), Math.max(0, x.min[2], -x.max[2]));
const jarakKePusat = (x) => Math.hypot(...x.min.map((v, n) => Math.max(0, v, -x.max[n])));

test("luar: bagian baru tidak menembus modul dan simpul lama; server di ujung rangka", () => {
  // Kulit lama dibaca sebagai silinder dan bola sungguhan (bukan kotak pembatasnya), supaya hiasan kulit bisa diperiksa:
  // bagian biasa tidak boleh masuk lebih dari 5 cm; bagian `menempel` (cincin, jendela, foil) boleh duduk di kulit tetapi
  // tidak terbenam lebih dari 12 cm.
  for (const [i, x] of kotak.entries()) {
    const p = luar[i];
    for (const xm of KULIT.modul) {
      if (!(x.min[0] < xm + KULIT.panjang / 2 && xm - KULIT.panjang / 2 < x.max[0])) continue;
      // cincin membungkus kulit: jarak dihitung dari jari-jari dalamnya, bukan dari kotak pembatas yang memuat sumbu
      const d = p.bentuk === "cincin" ? p.ukuran[0] - p.ukuran[1] : jarakKeSumbuX(x);
      if (p.menempel) assert.ok(d >= KULIT.r - 0.12, `bagian ${i} (${p.bentuk}) terbenam di kulit modul: ${d.toFixed(2)}`);
      else if (p.bentuk === "silinder" && p.sumbu === "z" && x.min[2] >= 2.1) continue; // pangkal lengan di atas modul B
      else assert.ok(d >= KULIT.r - 0.05 || x.min[0] >= xm + KULIT.panjang / 2 - 1e-9 || x.max[0] <= xm - KULIT.panjang / 2 + 1e-9, `bagian ${i} (${p.bentuk}) menembus modul: ${d.toFixed(2)}`);
    }
    const dn = jarakKePusat(x);
    if (!p.menempel) assert.ok(dn >= KULIT.simpul - 0.35 || Math.abs(x.min[0]) > 2.4, `bagian ${i} menembus simpul: ${dn.toFixed(2)}`);
  }
  // pemeriksa tidak buta: bola kecil di dalam modul harus ketahuan
  assert.ok(jarakKeSumbuX(kotakLuar({ bentuk: "bola", ukuran: [0.3], pos: [5.2, 0, 0.5] })) < KULIT.r - 0.05);
  assert.ok(luar.some((p) => p.bentuk === "kotak" && Math.abs(Math.abs(p.pos[0]) - SERVER.x) < 1e-9 && p.ukuran[0] === 3.2));
});

test("luar: astronaut melayang di dekat modul baru, robot servis tetap di rangka tanpa menabrak modul", () => {
  for (let t = 0; t < 60; t += 0.37) {
    const g = gerakLuar(t);
    const d = g.astronaut.pos.map((v, i) => v - MODUL_BARU.pusat[i]);
    assert.ok(Math.hypot(...d) < 4 && Math.hypot(d[1], d[2]) > MODUL_BARU.r + 0.4, `astronaut ${g.astronaut.pos}`);
    const r = g.robot.pos;
    assert.ok(Math.abs(r[0]) <= 15 + 1e-9 && Math.abs(r[2] - SERVER.z) < 1e-9);
    // muka atas robot (z + 0,3) tetap di bawah kulit modul (jari-jari 2,15) pada lebar robot
    const yTepi = Math.abs(r[1]) - 0.3;
    assert.ok(r[2] + 0.3 < -Math.sqrt(2.15 ** 2 - yTepi ** 2), "robot menyentuh modul");
  }
  assert.ok(ASTRONAUT.length >= 3 && ROBOT_SERVIS.length >= 1);
});

test("luar: kamera zoom-satelit tidak pernah masuk ke bagian luar stasiun, di fase orbit mana pun", () => {
  const iPenutup = ANCHOR_V5.findIndex((a) => a.id === "penutup");
  const PUTARAN = (2 * Math.PI) / lajuOrbit(ORBIT_STASIUN.r);
  let dicek = 0;
  for (const tegak of [false, true]) {
    const bingkai = { aspek: tegak ? 390 / 844 : 1440 / 900, tegak };
    for (let f = 0; f < 12; f++) {
      const R = rangkaStasiun((f / 12) * PUTARAN);
      for (let e = 0; e <= 0.62; e += 0.01) {
        const q = poseJalur(iPenutup, ANCHOR_V5[iPenutup].pose, ANCHOR_V5[iPenutup + 1].pose, e, { ...bingkai, stasiun: R });
        if (q.tahap !== "globe") continue;
        dicek++;
        const d = q.posisi.map((v, i) => v - R.pusat[i]);
        const lokal = [R.x, R.y, R.z].map((a) => a.reduce((s, v, i) => s + v * d[i], 0) / SKALA_STASIUN);
        for (const x of kotak) assert.ok(!di(lokal, x, 0.3), `kamera di dalam bagian luar, e=${e.toFixed(2)} fase ${f}`);
      }
    }
  }
  assert.ok(dicek > 1000, `${dicek} pose globe diperiksa`);
});

// Stasiun setinggi ISS (6,6 satuan di atas permukaan) tetapi modelnya dilebih-lebihkan: panel surya di sisi bumi
// (rangka z -2,6, peta3d.js) dan blok server tidak boleh masuk pendar atmosfer di fase orbit mana pun.
test("luar: stasiun utuh di atas atmosfer selama satu putaran orbit", () => {
  const sudut = (k) => [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [0, 1, 2].map((i) => ((n >> i) & 1 ? k.max[i] : k.min[i])));
  const panel = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const p = [sx * 10.5, 0, -2.6 + sy * 1.4];
    panel.push({ min: [p[0] - 2.1, -0.05, p[2] - 1.2], max: [p[0] + 2.1, 0.05, p[2] + 1.2] });
  }
  const modul = [-5.2, 5.2].map((x) => ({ min: [x - 3.5, -2.15, -2.15], max: [x + 3.5, 2.15, 2.15] }));
  const titik = [...luar.map(kotakLuar), ...panel, ...modul].flatMap(sudut);
  const PUTARAN = (2 * Math.PI) / lajuOrbit(ORBIT_STASIUN.r);
  let terendah = Infinity;
  for (let f = 0; f < 48; f++) {
    const R = rangkaStasiun((f / 48) * PUTARAN);
    for (const l of titik) terendah = Math.min(terendah, Math.hypot(...R.pusat.map((p, i) => p + SKALA_STASIUN * (l[0] * R.x[i] + l[1] * R.y[i] + l[2] * R.z[i]))));
  }
  assert.ok(terendah > R_BUMI * 1.035, `bagian terendah stasiun di jari-jari ${terendah.toFixed(2)}`);
});

test("luar: perkayaan 9 Des 2026 ada (kode warna ujung, jendela berlampu, foil, antena, pelabuhan, Cupola, sel panel surya) dan tidak di sisi bumi", () => {
  const jml = (f) => luar.filter(f).length;
  assert.ok(jml((p) => p.menempel && p.bentuk === "cincin") >= 4, "cincin kode warna ujung");
  assert.ok(jml((p) => p.menempel && p.warna === 0xffe9a8) >= 12, "jendela berlampu");
  assert.ok(jml((p) => p.menempel && p.warna === 0xe2b765) >= 4, "foil emas");
  assert.ok(jml((p) => p.bentuk === "kotak" && p.warna === 0x2f3b6e) >= 24, "garis sel pada empat panel surya");
  assert.ok(luar.length >= 80, `jumlah bagian ${luar.length}`);
  // tidak ada tambahan baru di sisi bumi (-z) di luar rangka dan panel lama (z <= -2,6): stasiun tetap di atas atmosfer
  for (const p of perkayaan().filter((q) => q.bentuk !== "cincin" && (q.menempel || q.pos[1] < -2 || q.pos[1] > 2.5))) assert.ok(kotakLuar(p).min[2] > -1.3, `bagian di sisi bumi: ${p.pos}`);
});
