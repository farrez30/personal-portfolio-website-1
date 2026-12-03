// Kontrak data peta Nusantara dan globe malam cerita v5 (F5, components/stasiun/peta.js): koordinat
// bola cocok dengan UV SphereGeometry (tekstur equirectangular), rute satu cabang, satelit dari
// data klien tanpa pengisi, orbit tidak menembus bumi atau saling bertabrakan, dan tekstur WebP
// hasil panggang berukuran pangkat dua sesuai lembar look-dev.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { KLIEN } from "../content/klien.js";
import {
  KOTAK_PETA,
  BIDANG_PETA,
  keLokal,
  kurvaRute,
  KOTA_PETA,
  RUTE_PETA,
  SUSUNAN_RUTE,
  susunRute,
  TITIK_PETA,
  R_BUMI,
  keBola,
  ORBIT_KLIEN,
  ORBIT_STASIUN,
  posisiSatelit,
  posisiStasiun,
  lajuOrbit,
} from "../components/stasiun/peta.js";
import { SATELIT_JARI } from "../components/stasiun/satelit.js";
import { TINGGI_MAKS } from "../components/stasiun/jaringan.js";

const jarak = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test("titik bujur dan lintang di bola sama dengan titik SphereGeometry di UV teksturnya", () => {
  const g = new THREE.SphereGeometry(R_BUMI, 72, 36);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i += 37) {
    const [u, v] = [uv.getX(i), uv.getY(i)];
    // baris kutub memakai u bergeser setengah segmen; atribut uv float32
    if (v > 0.98 || v < 0.02) continue;
    // tekstur: bujur -180 di kiri (u 0), lintang 90 di atas (v 1)
    const q = keBola(u * 360 - 180, v * 180 - 90);
    assert.ok(jarak(q, [p.getX(i), p.getY(i), p.getZ(i)]) < 1e-3, `uv ${u}, ${v}`);
  }
});

test("bidang peta mencakup kotaknya, Indonesia di tengah, utara ke -z", () => {
  const [b0, b1, s0, s1] = KOTAK_PETA;
  const pojok = [keLokal(b0, s1), keLokal(b1, s0)];
  assert.ok(Math.abs(pojok[0][0] - (BIDANG_PETA.pusat[0] - BIDANG_PETA.lebar / 2)) < 1e-9);
  assert.ok(Math.abs(pojok[1][2] - (BIDANG_PETA.pusat[2] + BIDANG_PETA.dalam / 2)) < 1e-9);
  assert.ok(keLokal(106.8, 10)[2] < keLokal(106.8, -10)[2], "utara di -z");
  for (const [n, [lon, lat]] of Object.entries(KOTA_PETA)) assert.ok(lon > 95 && lon < 141 && lat > -11 && lat < 6, n);
});

test("rute satu cabang: dari Jakarta ke Surabaya, melengkung di atas bidang peta", () => {
  assert.deepEqual(RUTE_PETA, ["jakarta", "surabaya"]);
  const { a, c, b } = kurvaRute();
  assert.deepEqual(a, keLokal(...KOTA_PETA.jakarta, TITIK_PETA.y));
  assert.deepEqual(b, keLokal(...KOTA_PETA.surabaya, TITIK_PETA.y));
  assert.ok(c[1] > TITIK_PETA.y + 10);
});

test("peta: dua puluh satu kota besar Indonesia dari Sabang sampai Papua, tanpa dobel", () => {
  const nama = Object.keys(KOTA_PETA);
  assert.ok(nama.length >= 21, "hanya " + nama.length);
  for (const n of ["jakarta", "surabaya", "medan", "palembang", "bandung", "semarang", "yogyakarta", "denpasar", "pontianak", "banjarmasin", "makassar", "manado", "ambon", "jayapura", "kupang", "mataram"]) assert.ok(KOTA_PETA[n], n);
  for (let i = 0; i < nama.length; i++) for (let j = i + 1; j < nama.length; j++) {
    const [a, b] = [KOTA_PETA[nama[i]], KOTA_PETA[nama[j]]];
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.4, nama[i] + " dan " + nama[j] + " berhimpit");
  }
  const lons = nama.map((n) => KOTA_PETA[n][0]);
  assert.ok(Math.min(...lons) < 99 && Math.max(...lons) > 140, "dari Sumatra utara sampai Papua");
});

test("rute melebar: cabang pertama Jakarta ke Surabaya, lalu menyebar keluar sampai semua kota tersambung", () => {
  const s = SUSUNAN_RUTE;
  const nama = Object.keys(KOTA_PETA);
  assert.equal(s.length, nama.length - 1, "satu rute per kota selain Jakarta");
  assert.deepEqual([s[0].dari, s[0].ke], ["jakarta", "surabaya"]);
  assert.deepEqual([s[0].mulai, s[0].akhir], [0, 0.3], "satu cabang dulu, hasilnya kelihatan");
  const tersambung = new Set(["jakarta"]);
  let mulaiLalu = 0;
  for (const r of s) {
    assert.ok(tersambung.has(r.dari), r.ke + ": induk " + r.dari + " belum tersambung");
    assert.ok(!tersambung.has(r.ke), r.ke + " ganda");
    // induk = kota terdekat di antara yang sudah tersambung
    const d = (x, y) => Math.hypot(KOTA_PETA[x][0] - KOTA_PETA[y][0], KOTA_PETA[x][1] - KOTA_PETA[y][1]);
    for (const t of tersambung) assert.ok(d(r.dari, r.ke) <= d(t, r.ke) + 1e-9 || r === s[0], r.ke + ": " + t + " lebih dekat dari " + r.dari);
    tersambung.add(r.ke);
    assert.ok(r.mulai >= mulaiLalu && r.akhir > r.mulai && r.akhir <= 1 + 1e-9, r.ke + ": jendela waktu");
    mulaiLalu = r.mulai;
  }
  assert.equal(tersambung.size, nama.length);
  assert.ok(s.at(-1).akhir > 0.95, "rute terakhir selesai di ujung babak");
  assert.ok(s[1].mulai >= 0.3 - 1e-9, "melebar baru sesudah cabang pertama selesai");
  // makin jauh dari Jawa makin akhir: Jayapura sesudah Bandung, Medan sesudah Semarang
  const urut = (n) => s.findIndex((r) => r.ke === n);
  assert.ok(urut("bandung") < urut("makassar") && urut("makassar") < urut("jayapura") && urut("semarang") < urut("medan"));
  assert.deepEqual(susunRute(), s, "deterministik");
});

test("satelit: satu per klien di orbit kelompoknya, tanpa satelit pengisi", () => {
  const semua = ORBIT_KLIEN.flatMap((o) => o.klien);
  assert.equal(semua.length, KLIEN.length);
  assert.deepEqual([...semua].sort(), KLIEN.map((k) => k.slug).sort());
  for (const o of ORBIT_KLIEN) for (const s of o.klien) assert.equal(KLIEN.find((k) => k.slug === s).kelompok, o.kelompok);
});

// Tiap satelit muat dalam bola SATELIT_JARI: dua satelit yang pusatnya lebih dekat dari dua kali itu saling menembus.
const SELA = SATELIT_JARI * 2;

test("orbit di luar bumi dan tidak bertabrakan selama satu putaran stasiun penuh", () => {
  const T = (2 * Math.PI) / lajuOrbit(ORBIT_STASIUN.r);
  let dekat = Infinity;
  for (let t = 0; t <= T; t += 0.5) {
    const titik = [...ORBIT_KLIEN.flatMap((o) => o.klien.map((_, i) => posisiSatelit(o, i, t))), posisiStasiun(t)];
    for (const p of titik) assert.ok(Math.hypot(...p) > R_BUMI + TINGGI_MAKS + 3, `t ${t}: satelit menyentuh lapisan jaringan`);
    for (let i = 0; i < titik.length; i++) for (let k = i + 1; k < titik.length; k++) dekat = Math.min(dekat, jarak(titik[i], titik[k]));
  }
  assert.ok(dekat > SELA, `dua satelit sedekat ${dekat.toFixed(1)}`);
});

test("orbit dalam lebih cepat (Kepler), satelit di satu orbit berjarak rata", () => {
  // stasiun (setinggi ISS) paling cepat, lalu LEO klien, MEO, dan GEO
  const urut = [...ORBIT_KLIEN.map((o) => o.r), ORBIT_STASIUN.r].sort((a, b) => a - b);
  for (let i = 1; i < urut.length; i++) assert.ok(lajuOrbit(urut[i - 1]) > lajuOrbit(urut[i]));
  for (const o of ORBIT_KLIEN) {
    const [a, b] = [posisiSatelit(o, 0, 7), posisiSatelit(o, 1, 7)];
    const tali = 2 * o.r * Math.sin(Math.PI / o.klien.length);
    assert.ok(Math.abs(jarak(a, b) - tali) < 1e-6, o.kelompok);
  }
});

// Lebar dan tinggi WebP (VP8, VP8L, atau VP8X) dari headernya.
function ukuranWebp(buf) {
  const jenis = buf.toString("ascii", 12, 16);
  if (jenis === "VP8 ") return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
  if (jenis === "VP8L") {
    const b = buf.readUInt32LE(21);
    return [(b & 0x3fff) + 1, ((b >> 14) & 0x3fff) + 1];
  }
  return [buf.readUIntLE(24, 3) + 1, buf.readUIntLE(27, 3) + 1];
}

test("tekstur peta dan bumi dipanggang jadi WebP pangkat dua: 4096 desktop, 2048 HP", () => {
  for (const nama of ["peta", "bumi"]) for (const w of [4096, 2048]) {
    const buf = readFileSync(new URL(`../public/assets/stasiun/${nama}-${w}.webp`, import.meta.url));
    assert.equal(buf.toString("ascii", 0, 4), "RIFF");
    assert.deepEqual(ukuranWebp(buf), [w, w / 2], `${nama}-${w}`);
    assert.ok(buf.length < 600_000, `${nama}-${w} ${buf.length} byte`);
  }
});

// Masukan Farrez 4 Des 2026: titik jaringan terlalu besar dan merahnya terasa seperti serangan siber.
test("jaringan peta dan globe: biru sinyal, titik dan rute lebih kecil, tanpa merah", async () => {
  const { JARINGAN, TITIK_PETA, TITIK_BOLA } = await import("../components/stasiun/peta.js");
  const { WARNA_PAKET } = await import("../components/stasiun/jaringan.js");
  const { titikGlowPeta } = await import("../components/stasiun/dunia.js");
  const merah = (w) => ((w >> 16) & 255) > 180 && ((w >> 8) & 255) < 140;
  for (const w of [...Object.values(JARINGAN), ...WARNA_PAKET, titikGlowPeta()[0].warna]) assert.ok(!merah(w), `warna ${w.toString(16)} merah`);
  assert.ok(TITIK_PETA.cabang <= 1.3 && TITIK_BOLA.jakarta <= 1.2 && titikGlowPeta()[0].ukuran <= 40);
});

// Langit globe (masukan Farrez 4 Des 2026): dari pose babak penutup matahari tepat di belakang tepi bumi (fajar di
// orbit: pusatnya tertutup, tepi cakramnya mengintip), dan Bulan tampak di bingkai desktop dan HP tanpa tertutup bumi.
test("langit: matahari di belakang tepi bumi, Bulan sabit di bingkai desktop dan HP", async () => {
  const { LANGIT, SUDUT_BUMI, POSE_GLOBE: P } = await import("../components/stasiun/peta.js");
  const { GESER } = await import("../components/stasiun/naskah.js");
  const sudut = (a, b) => Math.acos(Math.min(1, a.reduce((s, v, i) => s + v * b[i], 0) / Math.hypot(...a) / Math.hypot(...b)));
  const keBumi = P.posisi.map((v) => -v);
  const m = sudut(LANGIT.matahari, keBumi);
  assert.ok(m < SUDUT_BUMI && m > SUDUT_BUMI * 0.9, `matahari ${m} dari pusat bumi`);
  // Bulan hampir searah matahari (sabit), tidak tertutup bumi
  assert.ok(sudut(LANGIT.bulan, LANGIT.matahari) < 0.3);
  for (const [pose, [w, h], tegak] of [[P, [1440, 900], false], [P.tegak, [390, 844], true]]) {
    assert.ok(sudut(LANGIT.bulan, pose.posisi.map((v) => -v)) > Math.asin(100 / Math.hypot(...pose.posisi)) + LANGIT.jariBulan);
    const cam = new THREE.PerspectiveCamera(pose.fov, w / h, 1, 1e5);
    if (tegak) cam.setViewOffset(w, h, 0, h * GESER.tegak, w, h);
    else cam.setViewOffset(w, h, -w * GESER.lebar, 0, w, h);
    cam.position.set(...pose.posisi);
    cam.lookAt(...pose.lihat);
    cam.updateMatrixWorld();
    const q = new THREE.Vector3(...pose.posisi).addScaledVector(new THREE.Vector3(...LANGIT.bulan), 1e4).project(cam);
    assert.ok(Math.abs(q.x) < 0.9 && Math.abs(q.y) < 0.9 && q.z < 1, `${tegak ? "HP" : "desktop"}: Bulan di ${q.x.toFixed(2)}, ${q.y.toFixed(2)}`);
  }
});

test("langit: pusat Bima Sakti di bidang galaksi dan di belakang bumi dari kamera desktop", async () => {
  const { LANGIT, POSE_GLOBE: P } = await import("../components/stasiun/peta.js");
  const titik = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  assert.ok(Math.abs(titik(LANGIT.pusatGalaksi, LANGIT.kutubGalaksi)) < 1e-9, "pusat di bidang pita");
  const keBumi = P.posisi.map((v) => -v / Math.hypot(...P.posisi));
  assert.ok(titik(LANGIT.pusatGalaksi, keBumi) > 0.999);
});

// Masukan Farrez 4 Des 2026: belahan bumi yang kena matahari harus siang, bukan malam.
// Matahari di pose penutup sedikit di belakang tepi bumi, jadi kamera ada di bayangan bumi: tepi yang tampak ke arah
// matahari tepat di garis fajar (siangnya belum tampak, fajar atmosfernya yang menyala), seperti matahari terbit
// dari orbit. Begitu matahari keluar dari balik bumi (selama mundur atau saat ditarik), sabit siang tampak.
test("bumi: siang di belahan yang menghadap matahari, pose penutup tepat di garis fajar", async () => {
  const { LANGIT, POSE_GLOBE: P, R_BUMI: R } = await import("../components/stasiun/peta.js");
  const titik = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const kamera = P.posisi.map((v) => v / Math.hypot(...P.posisi));
  assert.ok(titik(kamera, LANGIT.matahari) < -0.95, "titik bumi terdekat ke kamera adalah malam");
  // di tepi bumi yang tampak (garis singgung dari kamera), ke arah matahari, ada titik siang
  const d = Math.hypot(...P.posisi);
  const sinTepi = R / d;
  const samping = LANGIT.matahari.map((v, i) => v - titik(LANGIT.matahari, kamera) * kamera[i]);
  const s = samping.map((v) => v / Math.hypot(...samping));
  const tepi = kamera.map((v, i) => v * sinTepi + s[i] * Math.sqrt(1 - sinTepi * sinTepi));
  const f = titik(tepi, LANGIT.matahari);
  assert.ok(f < 0 && f > -0.02, `tepi bumi ke arah matahari di garis fajar: ${f}`);
  const kode = readFileSync(new URL("../components/stasiun/peta3d.js", import.meta.url), "utf8");
  assert.match(kode, /bumi-siang-\$\{hp \? 2048 : 4096\}\.webp/);
  assert.match(kode, /float s = dot\(normalize\(vArahDunia\), matahari\);/);
  for (const n of [2048, 4096]) assert.ok(readFileSync(new URL(`../public/assets/stasiun/bumi-siang-${n}.webp`, import.meta.url)).length > 50000);
});
