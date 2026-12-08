// Kontrak perpindahan bertipe cerita v5 (F3, ADR 0023, kampus ADR 0040): tiap jenis mulai dan berakhir
// tepat di pose babaknya, tidak menembus benda, tidak menempel dinding atau menyeret atap, tidak menatap
// ke atas, gulir mundur memutar jalur yang sama, dan tiap jenis benar-benar melakukan geraknya (kartu
// terbang dan diikuti, pejalan menyeberang jembatan dengan kamera di belakangnya, perahu menutup bingkai
// saat kamera pindah tepi, layar memenuhi bingkai di potongan lalu keluar dari radar, crane naik di atas
// kampus tanpa gambar terbalik, drone memimpin dari lapangan uji). Jalur keluar kampus ke kota punya
// tesnya sendiri di bagian akhir.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { readFileSync } from "node:fs";
import { susunLantai, susun, batas, TABLET, RADAR, notaTerbang, GEDUNG, TINGGI, ATAP, DINDING, PODIUM, LEMBAH, LAPANGAN, JEMBATAN, kanalZ, gedungBabak, keSetempat, keDuniaGedung } from "../components/stasiun/lantai.js";
import { ANCHOR_V5, JENIS, naikPose as naikPoseDi, poseAnchor, poseJalur, poseAntara, poseDalam, GESER, TINGGI_CRANE, TERBANG, PUSAT_KAMPUS, gedungDi, titikTerbang } from "../components/stasiun/naskah.js";
import { kulitGedung, batasKota, ATAP_KLIEN } from "../components/stasiun/kota.js";
import { BIDANG_PETA, JAKARTA_PETA, TITIK_PETA, JAKARTA_BOLA, R_BUMI, rangkaStasiun, titikJendela, lajuOrbit, ORBIT_STASIUN, JENDELA_STASIUN } from "../components/stasiun/peta.js";
import { AKHIR_GLOBE, SILANG_LAB } from "../components/stasiun/naskah.js";
import { susunLab, bendaLab } from "../components/stasiun/lab.js";
import { proyek } from "../content/proyek.js";

const BENDA = susunLantai();
const PADAT = BENDA.filter((o) => o.bahan === "toon" || o.bahan === "layar");
// Kota di sekitar kampus (kulit gedung klien lama kosong sejak ADR 0040; tetap dihitung bila diisi lagi).
const KULIT = kulitGedung();
const LUAR = [...KULIT.bawah.map(batas), ...batasKota()];
const LUAR_JENDELA = [...LUAR, ...KULIT.atas.map(batas)];
const dalam = (p, b, sela = 0) => p.every((v, k) => v > b.min[k] - sela && v < b.max[k] + sela);
const potong = (a, b) => [0, 1, 2].every((k) => a.min[k] < b.max[k] && b.min[k] < a.max[k]);
// Layar HP 390x844 dan desktop 1440x900, seperti lembar kontak.
const BINGKAI = [
  ["lebar", { aspek: 1440 / 900, tegak: false }],
  ["tegak", { aspek: 390 / 844, tegak: true }],
];
const N = 80;
const SAMPEL = Array.from({ length: N + 1 }, (_, s) => s / N);

// Semua perpindahan satu langkah antara babak berdunia.
const JALUR = [];
for (let i = 0; i + 1 < ANCHOR_V5.length; i++) for (const [nama, bingkai] of BINGKAI) {
  const a = poseAnchor(i, bingkai.tegak);
  const b = poseAnchor(i + 1, bingkai.tegak);
  if (a && b) JALUR.push({ i, jenis: ANCHOR_V5[i].keluar, nama: `${ANCHOR_V5[i].keluar} ${ANCHOR_V5[i].id} ke ${ANCHOR_V5[i + 1].id} ${nama}`, a, b, bingkai });
}
const satu = (jenis) => JALUR.filter((j) => j.jenis === jenis);
const pada = (j, e) => poseJalur(j.i, j.a, j.b, e, j.bingkai);
const pitch = (p) => Math.asin((p.lihat[1] - p.posisi[1]) / Math.hypot(...p.lihat.map((v, k) => v - p.posisi[k])));
const sudut = (u, v) => Math.acos(Math.min(1, Math.max(-1, u.reduce((s, x, k) => s + x * v[k], 0) / (Math.hypot(...u) * Math.hypot(...v)))));
const arah = (p) => p.lihat.map((v, k) => v - p.posisi[k]);
// Pose utama dan lapisan silangnya (serah terima antartahap).
const lapisan = (q) => (q.silang ? [q, q.silang] : [q]);

test("sebelas perpindahan: susur dari hero, enam teknik film di kampus, keluar kampus, serah terima ke peta, globe, dan modul lab", () => {
  assert.deepEqual([...new Set(JALUR.map((j) => j.jenis))], ["susur", "ikut", "jalan", "perahu", "layar", "crane", "drone", "kampus", "serah-peta", "serah-globe", "zoom-satelit"]);
  assert.equal(JALUR.length, 22);
  for (const j of JALUR) assert.ok(JENIS[j.jenis], j.nama);
});

test("tiap jalur mulai dan berakhir tepat di pose kedua babak", () => {
  for (const j of JALUR) for (const [e, p] of [[0, j.a], [1, j.b]]) {
    const q = pada(j, e);
    q.posisi.forEach((v, k) => assert.ok(Math.abs(v - p.posisi[k]) < 1e-6, `${j.nama} e=${e} posisi`));
    q.lihat.forEach((v, k) => assert.ok(Math.abs(v - p.lihat[k]) < 1e-6, `${j.nama} e=${e} lihat`));
    assert.equal(q.fov, p.fov);
  }
});

test("tiap jalur tidak menembus benda, juga kulit gedung dan kota di luarnya", () => {
  for (const j of JALUR) for (const e of SAMPEL) {
    const q = pada(j, e);
    // peta dan globe punya satuan sendiri; tesnya di bagian F5
    if (q.tahap !== "gedung") continue;
    const p = q.posisi;
    const kena = PADAT.find((o) => dalam(p, batas(o), 0.05));
    assert.equal(kena, undefined, `${j.nama} di ${e} menembus ${kena?.bentuk} ${kena?.ukuran}`);
    const luar = (JENIS[j.jenis].makro ? LUAR_JENDELA : LUAR).find((b) => dalam(p, b, 0.05));
    assert.equal(luar, undefined, `${j.nama} di ${e} menembus benda luar di ${luar?.min}`);
  }
});

test("tiap jalur di kampus tetap di atas podium dan di dalam tapaknya; bidikan tiga perempat berdiri di barat gedung, boleh sampai 20 m di barat podium", () => {
  for (const j of JALUR.filter((x) => !JENIS[x.jenis].makro)) for (const e of SAMPEL) {
    const p = pada(j, e).posisi;
    // susur mulai dari hero, yang boleh melayang sampai 10 m di barat podium (di atas jalan kota yang kosong;
    // tidak menembus benda kota dijaga tes tembus di bawah)
    const x0 = PODIUM.x0 - 20;
    assert.ok(p[0] > x0 && p[0] < PODIUM.x1 - 0.3 && p[2] > PODIUM.z0 + 0.3 && p[2] < PODIUM.z1 - 0.3 && p[1] > 0.3, `${j.nama} di ${e}: ${p}`);
  }
});

test("kamera tidak pernah menengadah ke atas dinding (tanpa plafon, di atasnya latar kosong)", () => {
  // zoom-satelit mengejar stasiun di orbit miring, jadi kadang menengadah ke arah stasiun; di luar
  // angkasa dan di dalam modul (berplafon) tidak ada latar kosong. Aturannya dites di bagian F6.
  // Lapis globe juga tidak: di sana "atas" adalah arah keluar dari bumi, bukan sumbu y (aturannya di tes globe).
  for (const j of JALUR.filter((x) => x.jenis !== "zoom-satelit")) for (const e of SAMPEL) for (const q of lapisan(pada(j, e))) if (q.tahap !== "globe") assert.ok(pitch(q) < 0.1, `${j.nama} di ${e}`);
});

test("gulir mundur memutar jalur yang sama dengan waktu dibalik", () => {
  for (const j of JALUR) for (const e of [0, 0.13, 0.5, 0.77, 1]) {
    assert.deepEqual(poseAntara(j.i + 1, j.i, j.b, j.a, e, j.bingkai), pada(j, 1 - e), `${j.nama} e=${e}`);
    assert.deepEqual(poseAntara(j.i, j.i + 1, j.a, j.b, e, j.bingkai), pada(j, e));
  }
  // lompatan jauh dan perpindahan yang disela: blend biasa tanpa nota
  const [a, b] = [poseAnchor(1), poseAnchor(4)];
  const q = poseAntara(1, 4, a, b, 0.5);
  assert.equal(q.nota, null);
  poseAntara(-1, 2, a, b, 1).posisi.forEach((v, k) => assert.ok(Math.abs(v - b.posisi[k]) < 1e-9));
});

// Sudut layar yang tampak (termasuk bagian yang digeser dari kolom teks) dalam koordinat NDC kamera
// tanpa offset, lalu sinar dari kamera ke tiap sudut harus kena layar tablet.
function layarPenuh(q, T, bingkai) {
  const cam = new THREE.PerspectiveCamera(q.fov, bingkai.aspek, 0.01, 50);
  cam.position.set(...q.posisi);
  cam.lookAt(...q.lihat);
  cam.updateMatrixWorld();
  const [gx, gy] = bingkai.tegak ? [0, GESER.tegak] : [GESER.lebar, 0];
  const m = new THREE.Matrix4().fromArray(T.m);
  const inv = m.clone().invert();
  const bidang = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(...T.m.slice(8, 11)).normalize(), new THREE.Vector3(...T.c));
  const r = new THREE.Raycaster();
  for (const x of [-1 - 2 * gx, 1 - 2 * gx]) for (const y of [-1 + 2 * gy, 1 + 2 * gy]) {
    r.setFromCamera(new THREE.Vector2(x, y), cam);
    const titik = r.ray.intersectPlane(bidang, new THREE.Vector3());
    if (!titik) return false;
    const lokal = titik.applyMatrix4(inv);
    if (Math.abs(lokal.x) > 0.12 || Math.abs(lokal.y) > 0.08) return false;
  }
  return true;
}

// Ruas p..q memotong kotak batas b (metode slab).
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

// ---- Kampus (ADR 0040): terbang di atas atap, masuk lewat sisi terbuka, tidak menempel dinding ----
// Cangkang gedung (dinding dan atap) dan tapak atapnya (separuh belakang, dengan jorok dan sela).
const CANGKANG = BENDA.filter((o) => o.kel?.startsWith("gedung#") && o.bentuk === "kotak").map(batas);
const tapakAtap = (G, sela = 0) => {
  const p = [[-1, -G.d / 2 - ATAP.jorok - sela], [1, -G.d / 2 - ATAP.jorok - sela], [-1, ATAP.sampai + sela], [1, ATAP.sampai + sela]].map(([sx, z]) => keDuniaGedung(G, [sx * (G.w / 2 + ATAP.jorok + sela), 0, z]));
  return { min: [Math.min(...p.map((q) => q[0])), 0, Math.min(...p.map((q) => q[2]))], max: [Math.max(...p.map((q) => q[0])), 0, Math.max(...p.map((q) => q[2]))] };
};
const diTapak = (p, t) => p[0] > t.min[0] && p[0] < t.max[0] && p[2] > t.min[2] && p[2] < t.max[2];
const jarakKotak = (b, p) => Math.hypot(...[0, 1, 2].map((k) => Math.max(b.min[k] - p[k], 0, p[k] - b.max[k])));
// Jarak aman: kamera tidak lebih dekat dari 0,15 m ke dinding atau atap (bidang dekat 0,05 m dan sela),
// dan bila di atas tapak gedung tetapi di atas puncak dinding, sedikitnya 2 m di atas atap.
const ATAP_AMAN = 2;
// `posisi(e)` = posisi kamera pada e; `nama` untuk pesan.
function periksaCangkang(nama, posisi) {
  const salah = [];
  for (const e of SAMPEL) {
    const p = posisi(e);
    if (!p || p[1] > 60) continue;
    const dekat = CANGKANG.find((b) => jarakKotak(b, p) < 0.15);
    if (dekat) salah.push(`${nama} e=${e}: ${jarakKotak(dekat, p).toFixed(2)} m dari dinding atau atap di ${dekat.min.map((v) => v.toFixed(1))}`);
    // tinggi diukur dari lantai gedung (teras 0 sampai 5,2 m)
    for (const G of GEDUNG) if (diTapak(p, tapakAtap(G, 0.3)) && p[1] - G.h > TINGGI - 0.2 && p[1] - G.h < TINGGI + ATAP.tebal + ATAP_AMAN) salah.push(`${nama} e=${e}: ${(p[1] - G.h - TINGGI - ATAP.tebal).toFixed(2)} m di atas atap ${G.id}`);
  }
  return salah;
}
const posisiJalur = (j) => (e) => {
  const q = pada(j, e);
  return q.tahap === "gedung" ? q.posisi : null;
};

test("kampus: kamera tidak pernah menempel dinding atau atap, dan di atas atap sedikitnya 2 m di atasnya", () => {
  for (const j of JALUR.filter((x) => !["serah-peta", "serah-globe", "zoom-satelit"].includes(x.jenis))) assert.deepEqual(periksaCangkang(j.nama, posisiJalur(j)), [], j.nama);
});

test("pemeriksa cangkang merah bila jalur melintas setinggi atap di atas gedung, atau menyerempet dinding", () => {
  // garis lurus setinggi 0,8 m di atas puncak dinding, melintang di atas atap gedung ERP
  const G = gedungBabak("kelangsungan");
  const [p, q] = [keDuniaGedung(G, [-G.w, TINGGI + 0.8, -G.d / 4]), keDuniaGedung(G, [G.w, TINGGI + 0.8, -G.d / 4])];
  assert.ok(periksaCangkang("rusak", (e) => p.map((v, k) => v + (q[k] - v) * e)).length > 0, "jalur yang menyeret atap tidak ketahuan");
  // menyusuri dinding samping 10 cm di dalamnya
  const [r, s] = [keDuniaGedung(G, [G.w / 2 - DINDING - 0.1, 1.5, -G.d / 2 + 1]), keDuniaGedung(G, [G.w / 2 - DINDING - 0.1, 1.5, G.d / 2])];
  assert.ok(periksaCangkang("rusak", (e) => r.map((v, k) => v + (s[k] - v) * e)).length > 0, "jalur yang menyerempet dinding tidak ketahuan");
});

// ---- Keluar kampus ke atas kota (serah terima gedung ke kota) --------------------------------------
// Sampel rapat untuk jalur panjang: 3 detik, 1201 titik (sekitar 2,5 ms per titik).
const RAPAT = Array.from({ length: 1201 }, (_, s) => s / 1200);
const SEMUA_PADAT = [...PADAT.map(batas), ...LUAR_JENDELA];
// Kotak yang berdekatan dengan ruas p..q saja (ribuan kotak kota, ribuan ruas).
const dekatDari = (daftar) => (p, q, r) => daftar.filter((b) => [0, 1, 2].every((k) => Math.min(p[k], q[k]) - r < b.max[k] && Math.max(p[k], q[k]) + r > b.min[k]));
const besar = (b, r) => ({ min: b.min.map((v) => v - r), max: b.max.map((v) => v + r) });
const dekat = dekatDari(SEMUA_PADAT);
// Bidang dekat (near) kamera pada pose ini, sama dengan adegan.js pasang().
const near = (q) => Math.min(4, Math.max(0.03, Math.hypot(...arah(q)) * 0.015));
// Ruas pertama sepanjang jalur yang memotong benda (diperbesar setebal bidang dekat).
function tabrakJalur(j, daftar = SEMUA_PADAT) {
  const dekat = dekatDari(daftar);
  for (let s = 0; s + 1 < RAPAT.length; s++) {
    const p = pada(j, RAPAT[s]);
    const q = pada(j, RAPAT[s + 1]);
    const r = Math.max(near(p), 0.05);
    const kena = dekat(p.posisi, q.posisi, r).find((b) => kenaRuas(p.posisi, q.posisi, besar(b, r)));
    if (kena) return `${j.nama} ruas ${RAPAT[s]}: kena kotak di ${kena.min.map((v) => v.toFixed(2))}`;
  }
  return null;
}

test("kampus: raycast sepanjang jalur keluar tidak memotong benda kampus atau kota, dengan jarak aman setebal bidang dekat", () => {
  for (const j of satu("kampus")) assert.equal(tabrakJalur(j), null);
});

test("pemeriksa jalur keluar merah bila ada kotak di tengah jalur naik", () => {
  for (const j of satu("kampus")) {
    const p = pada(j, 0.3).posisi;
    assert.ok(tabrakJalur(j, [...SEMUA_PADAT, { min: p.map((v) => v - 1), max: p.map((v) => v + 1) }]), `${j.nama}: kotak di jalur tidak ketahuan`);
  }
});

test("kampus: kamera tidak lewat lebih dekat dari 0,5 m ke orang, drone, atau rover di plaza", () => {
  const hidup = PADAT.filter((o) => ["drone", "rover"].some((n) => o.kel?.startsWith(`${n}#`))).map(batas);
  // tokoh 2D bekas orang(): kotak 0,6 x 0,6 m setinggi 1,75 m
  for (const t of BENDA.tokoh) hidup.push({ min: [t.x - 0.3, t.y, t.z - 0.3], max: [t.x + 0.3, t.y + 1.75, t.z + 0.3] });
  for (const j of satu("kampus")) for (const e of RAPAT) {
    const p = pada(j, e).posisi;
    if (p[1] > 8) continue;
    const jarak = Math.min(...hidup.map((b) => jarakKotak(b, p)));
    assert.ok(jarak >= 0.5, `${j.nama} e=${e}: ${jarak.toFixed(2)} m dari orang atau drone`);
  }
});

test("kampus: tidak ada jeda mati, kamera terus bergerak atau berputar sampai bidikan kota", () => {
  for (const j of satu("kampus")) {
    const dur = ANCHOR_V5[j.i].durasi;
    // jendela waktu 0,2 s: posisi bergeser atau arah pandang berputar
    for (let e = 0.05; e + 0.0714 <= 0.95; e += 0.05) {
      const [p, q] = [pada(j, e), pada(j, e + 0.2 / dur)];
      const pindah = Math.hypot(...p.posisi.map((v, k) => v - q.posisi[k]));
      const putar = sudut(arah(p), arah(q));
      assert.ok(pindah > 0.05 || putar > 0.02, `${j.nama} di ${e.toFixed(2)}: diam`);
    }
  }
});

// ---- F5: serah terima kota ke peta dan peta ke globe ----------------------------------------------
// Kamera seperti adegan.js: bingkai digeser dari kolom teks lewat setViewOffset, jadi NDC -1..1
// adalah bagian layar yang tampak.
const UKURAN = { lebar: [1440, 900], tegak: [390, 844] };
function kamera(q, bingkai) {
  const [w, h] = UKURAN[bingkai.tegak ? "tegak" : "lebar"];
  const cam = new THREE.PerspectiveCamera(q.fov, w / h, 0.1, 1e5);
  if (bingkai.tegak) cam.setViewOffset(w, h, 0, h * GESER.tegak, w, h);
  else cam.setViewOffset(w, h, -w * GESER.lebar, 0, w, h);
  cam.position.set(...q.posisi);
  cam.lookAt(...q.lihat);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  return cam;
}
const layar = (cam, p) => new THREE.Vector3(...p).project(cam);
const diBingkai = (v, sela = 0) => Math.abs(v.x) < 1 - sela && Math.abs(v.y) < 1 - sela && v.z < 1;
// Lebar benda selebar `ukuran` di titik p, sebagai bagian dari tinggi bingkai.
const besarLayar = (cam, p, ukuran) => {
  const j = cam.position.distanceTo(new THREE.Vector3(...p));
  return ukuran / (2 * j * Math.tan((cam.fov * Math.PI) / 360));
};
const RAPAT_SERAH = Array.from({ length: 601 }, (_, s) => s / 600);

test("serah-peta: bagian kota tidak memotong benda apa pun, dengan jarak aman setebal bidang dekat", () => {
  for (const j of satu("serah-peta")) for (let s = 0; s + 1 < RAPAT_SERAH.length; s++) {
    const [p, q] = [pada(j, RAPAT_SERAH[s]), pada(j, RAPAT_SERAH[s + 1])];
    if (p.tahap !== "gedung" || q.tahap !== "gedung") continue;
    const r = Math.max(near(p), 0.05);
    const kena = dekat(p.posisi, q.posisi, r).find((b) => kenaRuas(p.posisi, q.posisi, besar(b, r)));
    assert.equal(kena, undefined, `${j.nama} ruas ${RAPAT_SERAH[s]}: kena kotak di ${kena?.min}`);
  }
});

// Kontrak zoom serah terima kota ke peta dan peta ke globe (laju log, fokus di tengah, tukar
// seukuran, silang pendek) ada di tests/stasiun-skala.test.mjs (ADR 0037).

// Sudut bingkai yang tampak harus jatuh di bidang peta: tidak ada tepi kertas kosong.
function bingkaiDiPeta(q, bingkai) {
  const cam = kamera(q, bingkai);
  const r = new THREE.Raycaster();
  const bidang = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    r.setFromCamera(new THREE.Vector2(x, y), cam);
    const t = r.ray.intersectPlane(bidang, new THREE.Vector3());
    if (!t) return `sudut ${x},${y} menatap langit`;
    if (Math.abs(t.x - BIDANG_PETA.pusat[0]) > BIDANG_PETA.lebar / 2 || Math.abs(t.z - BIDANG_PETA.pusat[2]) > BIDANG_PETA.dalam / 2) return `sudut ${x},${y} di luar peta (${t.x.toFixed(0)}, ${t.z.toFixed(0)})`;
  }
  return null;
}

test("peta: bingkai selalu penuh peta, di babak langkah-kecil (dengan dorongan) dan selama kedua serah terima", () => {
  const iL = ANCHOR_V5.findIndex((a) => a.id === "langkah-kecil");
  for (const [nama, bingkai] of BINGKAI) for (const k of [0, 0.5, 1]) {
    const p = poseDalam(poseAnchor(iL, bingkai.tegak), k);
    assert.equal(bingkaiDiPeta(p, bingkai), null, `${nama} k=${k}`);
  }
  for (const j of [...satu("serah-peta"), ...satu("serah-globe")]) for (const e of RAPAT_SERAH) for (const q of lapisan(pada(j, e))) {
    if (q.tahap !== "peta") continue;
    assert.equal(bingkaiDiPeta(q, j.bingkai), null, `${j.nama} di ${e}`);
    assert.ok(q.posisi[1] > TITIK_PETA.y + 50, `${j.nama} di ${e}: kamera terlalu rendah`);
  }
});

test("globe: kamera di luar bumi, Jakarta menghadap kamera, bumi utuh di bingkai babak penutup", () => {
  const iP = ANCHOR_V5.findIndex((a) => a.id === "penutup");
  const pose = BINGKAI.map(([n, b]) => [n, poseDalam(poseAnchor(iP, b.tegak), 0), b]);
  for (const j of satu("serah-globe")) for (const e of RAPAT_SERAH) for (const q of lapisan(pada(j, e))) if (q.tahap === "globe") pose.push([`${j.nama} ${e}`, q, j.bingkai]);
  for (const [nama, q, bingkai] of pose) {
    const c = new THREE.Vector3(...q.posisi);
    // serah terima mulai dari kamera peta yang dipindah ke bola (ADR 0059), sekitar 1,15 jari-jari bumi di atas
    // permukaan; babak penutup jauh lebih tinggi
    assert.ok(c.length() > (nama.startsWith("serah") ? 2 * R_BUMI : 220), `${nama}: kamera ${c.length()} dari pusat bumi`);
    const jkt = new THREE.Vector3(...JAKARTA_BOLA);
    assert.ok(jkt.clone().normalize().dot(c.clone().sub(jkt).normalize()) > 0.3, `${nama}: Jakarta di sisi belakang`);
    const cam = kamera(q, bingkai);
    // babak penutup: pusat bumi di dalam bingkai. Selama serah terima kamera globe mulai sebagai kamera peta
    // yang dipindah ke bola (ADR 0037), jadi cukup titik bidiknya jatuh di bumi.
    if (nama.startsWith("serah")) {
      const sinar = new THREE.Ray(c, new THREE.Vector3(...q.lihat).sub(c).normalize());
      assert.ok(sinar.intersectsSphere(new THREE.Sphere(new THREE.Vector3(), R_BUMI)), `${nama}: titik bidik di luar bumi`);
    } else assert.ok(diBingkai(layar(cam, [0, 0, 0]), 0.2), `${nama}: pusat bumi di tepi bingkai`);
    // di babak penutup bumi utuh di bingkai; selama serah terima kamera boleh mulai dekat Jakarta
    if (!nama.startsWith("serah")) assert.ok(Math.asin(R_BUMI / c.length()) * 2 < (cam.fov * Math.PI) / 180, `${nama}: bumi lebih besar dari bingkai`);
  }
});

// ---- F6: zoom dari globe ke modul lab ----------------------------------------------------------
// Stasiun mengorbit; jam globe dibekukan saat zoom mulai, jadi jalurnya diuji di 24 fase orbit.
const ZOOM = satu("zoom-satelit");
const PUTARAN = (2 * Math.PI) / lajuOrbit(ORBIT_STASIUN.r);
const FASE = Array.from({ length: 24 }, (_, f) => rangkaStasiun((f / 24) * PUTARAN));
const LAYAR_ZOOM = { lebar: [1440, 900], tegak: [390, 844] };
const zoom = (j, R, e) => poseJalur(j.i, j.a, j.b, e, { ...j.bingkai, stasiun: R });
const zNama = (j) => (j.bingkai.tegak ? "tegak" : "lebar");
const kameraZoom = (p, tegak) => {
  const [w, h] = LAYAR_ZOOM[tegak ? "tegak" : "lebar"];
  const c = new THREE.PerspectiveCamera(p.fov, w / h, 0.01, 5000);
  if (tegak) c.setViewOffset(w, h, 0, h * GESER.tegak, w, h);
  else c.setViewOffset(w, h, -w * GESER.lebar, 0, w, h);
  c.position.set(...p.posisi);
  c.lookAt(new THREE.Vector3(...p.lihat));
  c.updateMatrixWorld();
  c.updateProjectionMatrix();
  return c;
};
const ES = Array.from({ length: 111 }, (_, s) => s / 110);

test("zoom-satelit: stasiun bersikap LVLH, jendela selalu menghadap menjauhi bumi", () => {
  for (const R of FASE) {
    const n = Math.hypot(...R.pusat);
    assert.ok(Math.abs(n - ORBIT_STASIUN.r) < 1e-6);
    const radial = R.pusat.map((v) => v / n);
    assert.ok(R.z.reduce((s, v, k) => s + v * radial[k], 0) > 0.999);
    for (const [u, v] of [[R.x, R.y], [R.y, R.z], [R.x, R.z]]) assert.ok(Math.abs(u.reduce((s, x, k) => s + x * v[k], 0)) < 1e-9);
  }
});

test("zoom-satelit: kamera tidak pernah masuk bumi atau atmosfernya, di fase orbit mana pun", () => {
  for (const j of ZOOM) for (const R of FASE) for (const e of ES) {
    const q = zoom(j, R, e);
    if (q.tahap !== "globe") continue;
    assert.ok(Math.hypot(...q.posisi) > R_BUMI * 1.035 + 1, `${zNama(j)} e=${e}`);
  }
});

test("zoom-satelit: sejak 0,4 jendela stasiun di bingkai dan tidak tertutup bumi", () => {
  for (const j of ZOOM) for (const R of FASE) {
    const W = titikJendela(R);
    for (const e of ES.filter((x) => x >= 0.4 && x <= AKHIR_GLOBE)) {
      const q = zoom(j, R, e);
      const p = q.posisi;
      const d = W.map((v, k) => v - p[k]);
      const L = Math.hypot(...d);
      const t = Math.max(0, Math.min(L, -p.reduce((s, v, k) => s + v * d[k], 0) / L));
      assert.ok(Math.hypot(...p.map((v, k) => v + (d[k] / L) * t)) > R_BUMI, `${zNama(j)} e=${e} tertutup bumi`);
      const v = new THREE.Vector3(...W).project(kameraZoom(q, j.bingkai.tegak));
      assert.ok(Math.abs(v.x) < 1 && Math.abs(v.y) < 1, `${zNama(j)} e=${e} jendela di luar bingkai`);
    }
  }
});

test("zoom-satelit: dari ujung jalur globe sampai silang selesai, kaca gelap menutup seluruh bingkai", () => {
  for (const j of ZOOM) for (const R of FASE) {
    const W = titikJendela(R);
    const n = R.z;
    for (const e of [AKHIR_GLOBE, (AKHIR_GLOBE + SILANG_LAB[0]) / 2, SILANG_LAB[0], (SILANG_LAB[0] + SILANG_LAB[1]) / 2, SILANG_LAB[1] - 1e-6]) {
      const q = zoom(j, R, e);
      const g = q.tahap === "globe" ? q : null;
      assert.ok(g, `${zNama(j)} e=${e} lapis globe hilang`);
      const c = kameraZoom(g, j.bingkai.tegak);
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) {
        const ray = new THREE.Vector3(x, y, 0.5).unproject(c).sub(c.position).normalize();
        const denom = ray.dot(new THREE.Vector3(...n));
        const t = new THREE.Vector3(...W).sub(c.position).dot(new THREE.Vector3(...n)) / denom;
        const hit = c.position.clone().addScaledVector(ray, t);
        assert.ok(t > 0 && hit.distanceTo(new THREE.Vector3(...W)) < JENDELA_STASIUN.r * 1.4, `${zNama(j)} e=${e} sudut ${x},${y} di luar kaca`);
      }
    }
  }
});

test("zoom-satelit: silang ke dalam modul sekitar 0,4 detik, bobotnya hanya naik, ujungnya di modul lab", () => {
  const lama = (SILANG_LAB[1] - SILANG_LAB[0]) * ANCHOR_V5.find((a) => a.keluar === "zoom-satelit").durasi;
  assert.ok(lama >= 0.35 && lama <= 0.5, `${lama} s`);
  for (const j of ZOOM) {
    let w = 0;
    for (const e of ES) {
      const q = pada(j, e);
      const x = q.tahap === "lab" ? 1 : q.silang?.w ?? 0;
      assert.ok(x >= w, `${zNama(j)} e=${e}`);
      w = x;
      if (q.silang) assert.equal(q.silang.tahap, "lab");
    }
    assert.equal(pada(j, 1).tahap, "lab");
  }
});

test("zoom-satelit: bagian di dalam modul tidak menembus rak, peralatan, atau dinding", () => {
  const LAB = bendaLab(susunLab(proyek));
  for (const j of ZOOM) for (const e of ES) {
    const q = pada(j, e);
    const d = q.tahap === "lab" ? q : q.silang;
    if (!d) continue;
    const p = d.posisi;
    assert.ok(Math.abs(p[1]) < 0.9 && Math.abs(p[2]) < 1.15, `${zNama(j)} e=${e}: ${p}`);
    assert.equal(LAB.find((b) => dalam(p, b, 0.08)), undefined, `${zNama(j)} e=${e}`);
  }
});

test("zoom-satelit: tidak ada jeda mati lebih dari 0,25 detik", () => {
  const dur = ANCHOR_V5.find((a) => a.keluar === "zoom-satelit").durasi;
  const langkah = 0.05 / dur;
  for (const j of ZOOM) for (const R of FASE.slice(0, 6)) {
    let diam = 0;
    let lalu = null;
    for (let e = 0; e <= 1 + 1e-9; e += langkah) {
      const q = zoom(j, R, Math.min(1, e));
      // bingkai yang paling tampak: lapis lab saat bobot silangnya di atas setengah
      const v = q.silang && q.silang.w > 0.5 ? q.silang : q;
      const now = [...v.posisi, ...satuanArah(v), v.tahap];
      if (lalu && now[6] === lalu[6]) {
        const gerak = Math.hypot(...[0, 1, 2].map((k) => now[k] - lalu[k])) / Math.max(1e-3, Math.hypot(...v.posisi.map((x, k) => x - v.lihat[k])));
        const putar = Math.hypot(...[3, 4, 5].map((k) => now[k] - lalu[k]));
        diam = gerak < 1e-3 && putar < 1e-3 && !(q.silang && q.silang.w > 0 && q.silang.w < 1) ? diam + 0.05 : 0;
        assert.ok(diam <= 0.25 + 1e-9, `${zNama(j)} diam ${diam.toFixed(2)} s di e=${e.toFixed(3)}`);
      }
      lalu = now;
    }
  }
});
const satuanArah = (p) => {
  const d = p.lihat.map((v, k) => v - p.posisi[k]);
  const L = Math.hypot(...d);
  return d.map((v) => v / L);
};

test("zoom-satelit: gulir mundur memakai rangka beku yang sama, bingkainya persis sama", () => {
  for (const j of ZOOM) for (const R of FASE.slice(0, 4)) for (const e of [0.1, 0.37, 0.61, 0.66, 0.9]) {
    const maju = zoom(j, R, e);
    const mundur = poseAntara(j.i + 1, j.i, j.b, j.a, 1 - e, { ...j.bingkai, stasiun: R });
    maju.posisi.forEach((v, k) => assert.ok(Math.abs(v - mundur.posisi[k]) < 1e-9));
    assert.equal(maju.silang?.w ?? 0, mundur.silang?.w ?? 0);
  }
});

// Masukan Farrez 4 Des 2026: kaca jendela stasiun tembus pandang. Sejak 0,3 isi modul tampak di dalam lingkar kaca,
// makin kuat sampai kaca memenuhi layar, dan kamera modul di kaca tepat L0 saat silang mulai (tanpa loncatan).
test("zoom-satelit: kaca tembus pandang menguat sampai silang, kamera modulnya bersambung dengan silang", async () => {
  const { PORTAL } = await import("../components/stasiun/naskah.js");
  const { poseMasuk } = await import("../components/stasiun/lab.js");
  for (const j of ZOOM) for (const R of FASE.slice(0, 6)) {
    let w = 0;
    for (const e of ES) {
      const q = zoom(j, R, e);
      if (e < PORTAL[0]) assert.ok(!q.portal, `${zNama(j)} e=${e} kaca tampak terlalu awal`);
      if (!q.portal) continue;
      assert.ok(q.portal.w >= w - 1e-9 && q.portal.w <= 0.55 + 1e-9, `${zNama(j)} e=${e}`);
      w = q.portal.w;
      if (!q.silang) assert.ok(q.portal.pose.near > 0.15, "bidang dekat di belakang kaca");
    }
    assert.ok(Math.abs(w - 0.55) < 1e-6, "sekuat 0,55 saat kaca memenuhi layar");
    // tepat sebelum silang, kamera modul di kaca sudah di L0
    const L0 = poseMasuk(j.bingkai.tegak);
    const q = zoom(j, R, AKHIR_GLOBE - 1e-4);
    assert.ok(Math.hypot(...q.portal.pose.posisi.map((v, k) => v - L0.posisi[k])) < 0.02, `${zNama(j)} loncatan kamera modul`);
  }
  const peta3d = readFileSync("components/stasiun/peta3d.js", "utf8");
  assert.match(peta3d, /qArah\.setFromUnitVectors\(p, v3\(arahKamera\)\.normalize\(\)\)/);
  const adegan = readFileSync("components/stasiun/adegan.js", "utf8");
  assert.match(adegan, /const lapisPose = p\.silang \?\? p\.portal\?\.pose;/);
  assert.match(adegan, /portal: \{ value: new THREE\.Vector4\(0, 0, 0, 0\) \}/);
});
