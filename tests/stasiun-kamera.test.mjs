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
