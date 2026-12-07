// Gerbang gerak kamera cerita v5 (analisis 1 Des 2026): tiap perpindahan antar-babak diukur per
// bingkai (240 sampel), per tahap bila ada dua lapis silang. Ambang berupa usulan riset, bukan hukum:
// tidak ada ambang kecepatan sudut berbukti untuk layar datar (satu-satunya angka berbukti, 15 sampai
// 18 derajat per detik, dari VR). Dikalibrasi ke hasil ukur sesudah perbaikan supaya regresi ketahuan;
// naikkan hanya bila gerak yang lebih cepat sengaja dipilih. Pengukurnya diuji dengan jalur rusak.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { ukurSemua, lompatDeret, kuat } from "./ukur-kamera.mjs";
import { ANCHOR_V5, poseAnchor, poseJalur } from "../components/stasiun/naskah.js";
import { TABLET, RADAR, susunLantai, batas } from "../components/stasiun/lantai.js";

const HASIL = ukurSemua(240);

test("tidak ada perpindahan yang memutar pandangan lebih dari 1100 derajat per detik", () => {
  for (const r of HASIL) assert.ok(r.omegaPuncak <= 1100, `${r.nama}: ${r.omegaPuncak.toFixed(0)} derajat per detik`);
});

test("tidak ada lompatan orientasi lebih dari 6 derajat antar dua bingkai (240 per perpindahan)", () => {
  for (const r of HASIL) assert.ok(r.lompatMaksDerajat <= 6, `${r.nama}: ${r.lompatMaksDerajat.toFixed(1)} derajat di e = ${r.eLompat.toFixed(2)}`);
});

test("tiap perpindahan terukur (22 jalur: sebelas perpindahan, lebar dan tegak)", () => {
  assert.equal(HASIL.length, 22);
});

test("pengukur merah pada jalur rusak: pandangan melompat 90 derajat di tengah", () => {
  const i = ANCHOR_V5.findIndex((a) => a.keluar === "jalan");
  const [a, b] = [poseAnchor(i, false), poseAnchor(i + 1, false)];
  const baik = Array.from({ length: 61 }, (_, k) => poseJalur(i, a, b, k / 60, { aspek: 16 / 9, tegak: false }));
  const rusak = baik.map((p, k) => (k < 30 ? p : { ...p, lihat: [p.posisi[0] + (p.lihat[2] - p.posisi[2]), p.lihat[1], p.posisi[2] - (p.lihat[0] - p.posisi[0])] }));
  assert.ok(lompatDeret(rusak) > 60, "lompatan 90 derajat harus ketahuan");
  assert.ok(lompatDeret(baik) < 30);
});

test("potongan antartablet ke radar: sisi tablet tegak lurus layar dengan atas gambar = atas layar, sisi radar mulai tepat di atas piringan radar", () => {
  const i = ANCHOR_V5.findIndex((a) => a.keluar === "layar");
  const bingkai = { aspek: 16 / 9, tegak: false };
  const [a, b] = [poseAnchor(i, false), poseAnchor(i + 1, false)];
  const T = TABLET[ANCHOR_V5[i].id];
  const p = poseJalur(i, a, b, 0.499, bingkai);
  const { q } = kuat(p);
  const atas = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
  const tAtas = new THREE.Vector3(T.m[4], T.m[5], T.m[6]).normalize();
  const maju = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
  const tN = new THREE.Vector3(T.m[8], T.m[9], T.m[10]).normalize();
  assert.ok(atas.angleTo(tAtas) < 0.05, `atas gambar ${(atas.angleTo(tAtas) * 57.3).toFixed(1)} derajat dari atas layar`);
  assert.ok(maju.angleTo(tN.clone().negate()) < 0.05, "arah pandang tegak lurus layar");
  // sisi radar: kamera 8 cm di atas piringan radar (puncak menara bandara maket ERP) dan menunduk
  const r = poseJalur(i, a, b, 0.501, bingkai);
  assert.ok(Math.hypot(r.posisi[0] - RADAR.c[0], r.posisi[2] - RADAR.c[2]) < 0.1 && r.posisi[1] - RADAR.c[1] > 0.05 && r.posisi[1] - RADAR.c[1] < 0.2, `kamera ${r.posisi} dari radar ${RADAR.c}`);
  assert.ok(r.lihat[1] < r.posisi[1], "menunduk ke piringan");
  assert.equal(r.naik, undefined, "sisi radar memakai atas y dunia");
});

test("tanpa naik eksplisit, jalur layar memutar pandangan puluhan derajat per bingkai (bukti kenapa naikPose perlu)", () => {
  const i = ANCHOR_V5.findIndex((a) => a.keluar === "layar");
  const bingkai = { aspek: 16 / 9, tegak: false };
  const [a, b] = [poseAnchor(i, false), poseAnchor(i + 1, false)];
  // di luar bingkai potong (e = 0,5), yang memang lompat antartablet
  const bagian = (dari, sampai) => Array.from({ length: 121 }, (_, k) => {
    const { naik, naikBobot, ...tanpa } = poseJalur(i, a, b, dari + ((sampai - dari) * k) / 120, bingkai);
    return tanpa;
  });
  const maks = Math.max(lompatDeret(bagian(0, 0.499)), lompatDeret(bagian(0.501, 1)));
  assert.ok(maks > 12, `lompatan tanpa naik ${maks.toFixed(1)} derajat`);
  const dengan = (dari, sampai) => Array.from({ length: 121 }, (_, k) => poseJalur(i, a, b, dari + ((sampai - dari) * k) / 120, bingkai));
  assert.ok(Math.max(lompatDeret(dengan(0, 0.499)), lompatDeret(dengan(0.501, 1))) < maks / 2);
});

test("jalur kampus: kamera tidak lewat lebih dekat dari 0,6 m ke tokoh mana pun (kepala tokoh di lorong memenuhi layar)", () => {
  // tokoh 2D bekas orang(): kotak 0,6 x 0,6 m selebar kepala dan lengan, setinggi 1,75 m (benda.tokoh, isi/isiHidup.js)
  const orang = susunLantai().tokoh.map((t) => ({ min: [t.x - 0.3, t.y, t.z - 0.3], max: [t.x + 0.3, t.y + 1.75, t.z + 0.3] }));
  assert.ok(orang.length >= 20, "tokoh ada");
  const dekat = (p) => Math.min(...orang.map((b) => {
    const d = [0, 1, 2].map((k) => Math.max(b.min[k] - p[k], 0, p[k] - b.max[k]));
    return Math.hypot(...d);
  }));
  for (const jenis of ["susur", "ikut", "jalan", "perahu", "layar", "crane", "drone", "kampus"]) {
    const i = ANCHOR_V5.findIndex((a) => a.keluar === jenis);
    for (const bingkai of [{ aspek: 16 / 9, tegak: false }, { aspek: 390 / 844, tegak: true }]) {
      const [a, b] = [poseAnchor(i, bingkai.tegak), poseAnchor(i + 1, bingkai.tegak)];
      for (let k = 0; k <= 120; k++) {
        const p = poseJalur(i, a, b, k / 120, bingkai);
        assert.ok(dekat(p.posisi) >= 0.6, `${jenis} e=${(k / 120).toFixed(2)}: ${dekat(p.posisi).toFixed(2)} m dari orang`);
      }
    }
  }
});
