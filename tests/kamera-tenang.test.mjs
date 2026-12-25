// Kamera kampus tenang (revisi Farrez 8 Des 2026): satu bidikan tiga perempat per gedung yang memuat seluruh
// dioramanya, dan perpindahan antar bidikan tidak lebih cepat dari BATAS_SUDUT, tanpa roll, di bawah 90 derajat.
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { ANCHOR_V5, JENIS, BATAS_SUDUT, BIDIKAN, bidikanGedung, ruangBidikan, sudutGedung, keNdc, poseAnchor, poseAntara, durasiAntara } from "../components/stasiun/naskah.js";
import { GEDUNG, keSetempat, dindingGedung } from "../components/stasiun/lantai.js";
import { ukurSemua, BINGKAI, kuat } from "./ukur-kamera.mjs";

const KAMPUS = new Set(["susur", "ikut", "jalan", "perahu", "layar", "crane", "drone", "kampus"]);
const deg = (r) => (r * 180) / Math.PI;

test("antar gedung kecepatan sudut kamera tidak melewati BATAS_SUDUT, dan tidak ada lompatan orientasi", () => {
  const hasil = ukurSemua(240).filter((r) => KAMPUS.has(r.jenis));
  assert.equal(hasil.length, 16, "delapan perpindahan, lebar dan tegak");
  for (const r of hasil) {
    assert.ok(r.omegaPuncak <= BATAS_SUDUT, `${r.nama}: ${r.omegaPuncak.toFixed(1)} derajat per detik`);
    assert.ok(r.lompatMaksDerajat < 1, `${r.nama}: lompatan ${r.lompatMaksDerajat.toFixed(2)} derajat`);
  }
});

test("tiap perpindahan antar gedung memutar paling banyak 90 derajat, dan kamera tidak berputar pada sumbu pandang", () => {
  for (const [nama, bingkai] of BINGKAI) for (let i = 0; i + 1 < ANCHOR_V5.length; i++) {
    if (!KAMPUS.has(ANCHOR_V5[i].keluar)) continue;
    const [a, b] = [poseAnchor(i, bingkai.tegak), poseAnchor(i + 1, bingkai.tegak)];
    const T = durasiAntara(i, i + 1);
    let total = 0;
    let lalu = kuat(poseAntara(i, i + 1, a, b, 0, bingkai));
    for (let k = 1; k <= 120; k++) {
      const p = poseAntara(i, i + 1, a, b, k / 120, bingkai);
      const q = kuat(p);
      total += deg(lalu.q.angleTo(q.q));
      // roll: sumbu atas kamera tetap di bidang tegak (sumbu x kamera sejajar tanah)
      const kanan = new THREE.Vector3(1, 0, 0).applyQuaternion(q.q);
      assert.ok(Math.abs(kanan.y) < 0.02, `${ANCHOR_V5[i].id} ${nama} e=${k / 120}: roll ${kanan.y.toFixed(3)}`);
      lalu = q;
    }
    assert.ok(total <= 100, `${ANCHOR_V5[i].id} ${nama}: ${total.toFixed(0)} derajat dalam ${T} s`);
  }
});

test("bidikan tiap gedung memuat seluruh kotak gedungnya di ruang layar (sesudah geser kolom teks), lebar dan tegak", () => {
  for (const [nama, bingkai] of BINGKAI) for (const G of GEDUNG) {
    const i = ANCHOR_V5.findIndex((x) => x.id === G.id);
    const p = poseAnchor(i, bingkai.tegak);
    const R = ruangBidikan(bingkai.tegak);
    for (const P of sudutGedung(G, bingkai.tegak)) {
      const [x, y, z] = keNdc(P, p.posisi, p.lihat, p.fov, bingkai.aspek);
      assert.ok(z > 0 && x >= R.x[0] && x <= R.x[1] && y >= R.y[0] && y <= R.y[1], `${G.id} ${nama}: sudut di (${x.toFixed(2)}, ${y.toFixed(2)})`);
    }
  }
});

test("pencocokan proyeksi sendiri sama dengan kamera three.js", () => {
  const p = poseAnchor(3, false);
  const cam = new THREE.PerspectiveCamera(p.fov, 1440 / 900, 0.05, 400);
  cam.position.set(...p.posisi);
  cam.lookAt(...p.lihat);
  cam.updateMatrixWorld();
  for (const P of sudutGedung(GEDUNG[3])) {
    const v = new THREE.Vector3(...P).project(cam);
    const [x, y] = keNdc(P, p.posisi, p.lihat, p.fov, 1440 / 900);
    assert.ok(Math.abs(v.x - x) < 1e-6 && Math.abs(v.y - y) < 1e-6);
  }
});

test("dua bidikan berurutan berbeda yaw paling banyak 90 derajat, pitch dan jarak hampir sama", () => {
  const sudut = GEDUNG.map((G) => {
    const p = bidikanGedung(G);
    const d = p.lihat.map((v, i) => v - p.posisi[i]);
    return { yaw: Math.atan2(d[0], d[2]), pitch: Math.asin(d[1] / Math.hypot(...d)), jarak: Math.hypot(...d) };
  });
  for (let i = 1; i < sudut.length; i++) {
    const beda = Math.abs(Math.atan2(Math.sin(sudut[i].yaw - sudut[i - 1].yaw), Math.cos(sudut[i].yaw - sudut[i - 1].yaw))) * (180 / Math.PI);
    assert.ok(beda <= 90, `${GEDUNG[i - 1].id} ke ${GEDUNG[i].id}: ${beda.toFixed(0)} derajat`);
    assert.ok(Math.abs(sudut[i].pitch - sudut[i - 1].pitch) < 1e-6, `pitch ${GEDUNG[i].id}`);
    assert.ok(sudut[i].jarak / sudut[i - 1].jarak < 1.5 && sudut[i - 1].jarak / sudut[i].jarak < 1.5, `jarak ${GEDUNG[i].id}`);
  }
});

// Segmen kamera ke titik di dalam gedung, dihitung di koordinat setempat gedung (sisi terbuka di +z), terhadap dinding
// belakang dan dua dinding samping (yang di sisi kamera dipotong; gedung tidak beratap).
function terhalang(G, dari, ke) {
  const kotak = dindingGedung(G).map(({ kotak: [x0, x1, y0, y1, z0, z1] }) => [[x0, y0, z0], [x1, y1, z1]]);
  const a = keSetempat(G, dari);
  const b = keSetempat(G, ke);
  return kotak.some(([lo, hi]) => {
    let [t0, t1] = [0, 1];
    for (let k = 0; k < 3; k++) {
      const dk = b[k] - a[k];
      if (Math.abs(dk) < 1e-9) { if (a[k] < lo[k] || a[k] > hi[k]) return false; continue; }
      const [u, v] = [(lo[k] - a[k]) / dk, (hi[k] - a[k]) / dk];
      t0 = Math.max(t0, Math.min(u, v));
      t1 = Math.min(t1, Math.max(u, v));
      if (t0 > t1) return false;
    }
    return true;
  });
}
// Titik setinggi dada di seluruh lantai isi gedung (bukan hanya tengahnya), diputar ke dunia.
function titikIsi(G) {
  const hasil = [];
  for (let i = 0; i < 7; i++) for (let k = 0; k < 5; k++) {
    const [x, z] = [(-G.w / 2 + 1.2) + ((G.w - 2.4) * i) / 6, (-G.d / 2 + 1.0) + ((G.d - 1.8) * k) / 4];
    const [c, s] = [Math.cos(G.ry), Math.sin(G.ry)];
    hasil.push([G.x + x * c + z * s, G.h + 1.0, G.z - x * s + z * c]);
  }
  return hasil;
}

test("dari tiap bidikan sedikitnya 60% lantai isi terlihat, tidak tertutup dinding", () => {
  const ringkas = [];
  for (const [nama, bingkai] of BINGKAI) for (const G of GEDUNG) {
    const p = poseAnchor(ANCHOR_V5.findIndex((x) => x.id === G.id), bingkai.tegak);
    const titik = titikIsi(G);
    const tampak = titik.filter((q) => !terhalang(G, p.posisi, q)).length / titik.length;
    ringkas.push(`${G.id} ${nama} ${(100 * tampak).toFixed(0)}%`);
    assert.ok(tampak >= 0.6, `${G.id} ${nama}: hanya ${(100 * tampak).toFixed(0)}% lantai isi terlihat`);
  }
  console.log(ringkas.join(" | "));
});

test("tokoh dewasa (1,75 m) di tengah gedung setinggi sedikitnya 9% bingkai lebar dan 8% bingkai tegak", () => {
  for (const [nama, bingkai] of BINGKAI) for (const G of GEDUNG) {
    const p = poseAnchor(ANCHOR_V5.findIndex((x) => x.id === G.id), bingkai.tegak);
    const [kaki, kepala] = [[G.x, G.h, G.z], [G.x, G.h + 1.75, G.z]].map((P) => keNdc(P, p.posisi, p.lihat, p.fov, bingkai.aspek)[1]);
    const persen = (kepala - kaki) / 2; // NDC setinggi 2
    assert.ok(persen >= (bingkai.tegak ? 0.08 : 0.09), `${G.id} ${nama}: ${(100 * persen).toFixed(1)}% tinggi bingkai`);
  }
});
