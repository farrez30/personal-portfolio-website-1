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

test("tiap jalur di kampus tetap di atas podium dan di dalam tapaknya; hanya susur, ikut, perahu, crane, dan drone yang naik di atas dinding", () => {
  for (const j of JALUR.filter((x) => !JENIS[x.jenis].makro)) for (const e of SAMPEL) {
    const p = pada(j, e).posisi;
    // susur mulai dari hero, yang boleh melayang sampai 10 m di barat podium (di atas jalan kota yang kosong;
    // tidak menembus benda kota dijaga tes tembus di bawah)
    const x0 = j.jenis === "susur" ? PODIUM.x0 - 10 : PODIUM.x0 + 0.3;
    assert.ok(p[0] > x0 && p[0] < PODIUM.x1 - 0.3 && p[2] > PODIUM.z0 + 0.3 && p[2] < PODIUM.z1 - 0.3 && p[1] > 0.3, `${j.nama} di ${e}: ${p}`);
    if (j.jenis === "layar") assert.ok(p[1] < gedungBabak("kelangsungan").h + TINGGI, `${j.nama} di ${e} di atas dinding`);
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

test("ikut: kartu lepas dari meja 1, terbang keluar gedung, kamera mengikutinya, kartu mendarat di meja 2", () => {
  const nota = notaTerbang();
  for (const j of satu("ikut")) {
    const n0 = pada(j, 0).nota;
    const n1 = pada(j, 1).nota;
    assert.deepEqual(n0.posisi, nota.dari.posisi);
    n1.posisi.forEach((v, k) => assert.ok(Math.abs(v - nota.ke.posisi[k]) < 1e-9));
    // putaran akhir sama dengan pose diam nota meja 2, modulo setengah putaran (kertas persegi
    // panjang polos tampak sama setelah diputar 180 derajat; jalurnya tidak perlu berputar penuh)
    const beda = n1.rot[1] - nota.ke.ry;
    assert.ok(Math.abs(Math.sin(beda)) < 1e-9 && Math.abs(n1.rot[0]) < 1e-9);
    assert.ok(Math.abs(n1.s - nota.ke.s) < 1e-9 && n0.s === nota.dari.s);
    // kartu naik di atas atap di tengah jalan dan kamera menatapnya (di tengah bingkai) selama terbang
    assert.ok(pada(j, 0.5).nota.posisi[1] > TINGGI + ATAP.tebal + 1, `kartu hanya ${pada(j, 0.5).nota.posisi[1].toFixed(2)} m`);
    for (const e of [0.25, 0.4, 0.55, 0.7]) {
      const q = pada(j, e);
      assert.ok(sudut(arah(q), q.nota.posisi.map((v, k) => v - q.posisi[k])) < 0.12, `${j.nama} e=${e} nota keluar bingkai`);
    }
  }
  // selama terbang badan nota tidak menembus benda (koin, piring, timbangan); tali timbangan
  // setipis 2 mm yang lewat di tengah piring tidak dihitung
  const lain = PADAT.filter((o) => !o.terbang && Math.min(...o.ukuran.slice(0, 2)) > 0.005);
  for (const j of satu("ikut")) for (const e of SAMPEL) {
    const n = pada(j, e).nota;
    const kotak = batas({ bentuk: "kotak", ukuran: nota.ukuran, m: susun(n.posisi, n.rot, [n.s, n.s, n.s]) });
    const kena = lain.find((o) => potong(kotak, batas(o)));
    assert.equal(kena, undefined, `nota di ${e} menembus ${kena?.bentuk} ${kena?.ukuran}`);
  }
  // perpindahan lain tidak membawa nota
  for (const j of JALUR.filter((x) => x.jenis !== "ikut")) assert.equal(pada(j, 0.5).nota, null);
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

test("layar: tepat sebelum potongan layar tablet studio konten memenuhi bingkai; sesudahnya kamera di atas radar maket ERP", () => {
  for (const j of satu("layar")) {
    const ida = ANCHOR_V5[j.i].id;
    assert.ok(layarPenuh(pada(j, 0.4999), TABLET[ida], j.bingkai), `${j.nama} sebelum potongan`);
    // arah atas gambar kamera sama dengan atas layar tablet: gambar tidak terbalik di potongan
    const cam = new THREE.PerspectiveCamera();
    const q = pada(j, 0.4999);
    cam.position.set(...q.posisi);
    cam.up.set(...naikPoseDi(q));
    cam.lookAt(...q.lihat);
    const kam = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    assert.ok(kam.dot(new THREE.Vector3(...TABLET[ida].m.slice(4, 7)).normalize()) > 0.95, `${j.nama} gambar terbalik di potongan`);
    // sesudah potongan: piringan radar bundar di puncak menara bandara menutup bingkai, lalu kamera membuka ke meja ERP
    const r = pada(j, 0.5);
    assert.ok(Math.hypot(r.posisi[0] - RADAR.c[0], r.posisi[2] - RADAR.c[2]) < 0.1 && r.posisi[1] - RADAR.c[1] < 0.2, `${j.nama}: kamera ${r.posisi} jauh dari radar ${RADAR.c}`);
    const jauh = (e) => Math.hypot(...pada(j, e).posisi.map((v, k) => v - RADAR.c[k]));
    assert.ok(jauh(0.6) > jauh(0.5) && jauh(0.8) > jauh(0.6), `${j.nama}: kamera tidak menjauh dari radar`);
  }
});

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

test("terbang: naik setinggi jalur terbang di atas plaza, lalu masuk lewat sisi terbuka gedung tujuan", () => {
  for (const jenis of ["susur", "ikut"]) for (const j of satu(jenis)) {
    const titik = SAMPEL.map((e) => pada(j, e).posisi);
    const tinggi = Math.max(...titik.map((p) => p[1]));
    // ikut menemani kartu yang terbang lebih rendah (1,2 m di bawah jalur terbang)
    // diukur dari lantai teras gedung tujuan
    const lantai = gedungBabak(ANCHOR_V5[j.i + 1].id).h;
    assert.ok(tinggi - lantai > TERBANG.y - (jenis === "ikut" ? 1.4 : 0.3), `${j.nama}: hanya naik ${(tinggi - lantai).toFixed(2)} m`);
    // masuk lewat sisi terbuka: tiap kali melintasi bidang sisi terbuka gedung tujuan, titiknya di dalam bukaan
    const G = gedungBabak(ANCHOR_V5[j.i + 1].id);
    let lintas = 0;
    for (let k = 1; k < titik.length; k++) {
      const [a, b] = [keSetempat(G, titik[k - 1]), keSetempat(G, titik[k])];
      if ((a[2] - G.d / 2) * (b[2] - G.d / 2) > 0 || Math.abs(b[0]) > G.w / 2 + 1) continue;
      lintas++;
      assert.ok(Math.abs(b[0]) < G.w / 2 - DINDING - 0.4 && b[1] > 0.4 && b[1] < TINGGI - 0.3, `${j.nama}: lewat bidang muka di x ${b[0].toFixed(2)}, y ${b[1].toFixed(2)}`);
    }
    assert.ok(lintas >= 1, `${j.nama}: tidak masuk lewat sisi terbuka`);
  }
});

test("crane: naik tinggi di atas kampus, menunduk ke kampus, gambar tidak terbalik mendadak", () => {
  for (const j of satu("crane")) {
    const puncak = pada(j, 0.5);
    // kurva Catmull-Rom melewati titik atas dan boleh sedikit melambung di atasnya
    assert.ok(puncak.posisi[1] >= TINGGI_CRANE - 1e-9 && puncak.posisi[1] < TINGGI_CRANE + 3, `${j.nama}: tinggi di tengah ${puncak.posisi[1].toFixed(1)}`);
    // di atas posisi kamera babak asal, menunduk ke kampus dengan sudut tetap (sekitar 55 derajat): tegak lurus
    // memutar yaw puluhan derajat per bingkai, jadi sengaja tidak
    assert.ok(pitch(puncak) < -0.85 && pitch(puncak) > -1.25, `di atas menatap kampus (${pitch(puncak).toFixed(2)} rad)`);
    // arah atas gambar kamera (Object3D.lookAt) berubah halus: antarsampel paling banyak 25 derajat
    let lalu = null;
    for (const e of SAMPEL) {
      const q = pada(j, e);
      const cam = new THREE.PerspectiveCamera();
      cam.position.set(...q.posisi);
      cam.lookAt(...q.lihat);
      const atas = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
      if (lalu) assert.ok(atas.angleTo(lalu) < (25 * Math.PI) / 180, `${j.nama} e=${e} gambar berputar ${atas.angleTo(lalu)}`);
      lalu = atas;
    }
  }
});

test("jalan: pejalan menyeberang jembatan, kamera beberapa langkah di belakangnya setinggi mata dan menatap jalurnya", () => {
  for (const j of satu("jalan")) {
    const wo = (e) => pada(j, e).pemandu?.pejalan;
    assert.ok(wo(0.5)?.tampak, `${j.nama}: pejalan tidak tampak di tengah`);
    // di tengah jalan ia ada di atas lembah kanal (di jembatan), di ujung tepat di depan kafe
    const tengah = wo(0.45).posisi;
    assert.ok(tengah[2] < LEMBAH.selatan + 1.5 && tengah[2] > LEMBAH.utara - 1.5 && Math.abs(tengah[0] - JEMBATAN[0].x) < 1.6, `${j.nama}: pejalan di ${tengah}, bukan di jembatan`);
    for (const e of [0.3, 0.45, 0.6]) {
      const q = pada(j, e);
      const w = wo(e).posisi;
      const ke = w.map((v, k) => v + (k === 1 ? 0.9 : 0) - q.posisi[k]);
      // kamera di belakangnya (2 sampai 12 m), orang tampak di bingkai (di bawah titik tengah)
      const jarak = Math.hypot(...ke);
      assert.ok(jarak > 1.2 && jarak < 12, `${j.nama} e=${e}: jarak ke pejalan ${jarak.toFixed(1)} m`);
      assert.ok(sudut(arah(q), ke) < 0.5, `${j.nama} e=${e}: pejalan di luar bingkai (${sudut(arah(q), ke).toFixed(2)} rad)`);
    }
    // jembatan dilalui: tinggi pejalan naik dari teras selatan ke teras utara tanpa melompat
    let lalu = wo(0.02).posisi;
    for (let e = 0.04; e <= 0.9; e += 0.02) {
      const w = wo(e).posisi;
      assert.ok(Math.hypot(...w.map((v, k) => v - lalu[k])) < 2.5, `${j.nama} e=${e.toFixed(2)}: pejalan melompat`);
      lalu = w;
    }
    assert.ok(!wo(0.95)?.tampak, "pejalan pamit sebelum kamera tiba di pose meja kafe");
  }
});

test("perahu: lewat tepat di depan kamera dan menutup bingkai; kamera pindah ke tepi seberang di balik lambungnya", () => {
  for (const j of satu("perahu")) {
    const sebelum = pada(j, 0.4999);
    const sesudah = pada(j, 0.5);
    // potongan: loncat dari tepi utara kanal ke tepi selatan, hanya selagi perahu menutup bingkai
    assert.ok(sebelum.posisi[2] < kanalZ(sebelum.posisi[0]) - 2 && sesudah.posisi[2] > kanalZ(sesudah.posisi[0]) + 1.8, `${j.nama}: potongan tidak menyeberangi kanal`);
    for (const q of [sebelum, sesudah]) {
      const cam = kamera(q, j.bingkai);
      const pb = q.pemandu.perahu;
      const v = layar(cam, [pb.posisi[0], pb.posisi[1] + 1.3, pb.posisi[2]]);
      assert.ok(Math.abs(v.x) < 0.45 && Math.abs(v.y) < 0.6 && v.z < 1, `${j.nama}: perahu tidak di tengah bingkai saat potongan (${v.x.toFixed(2)}, ${v.y.toFixed(2)})`);
      // lambung dan ruang kemudi menutup bingkai: lebar perahu di layar lebih dari bingkai itu sendiri
      const lebar = besarLayar(cam, pb.posisi, 5.6 * pb.skala);
      assert.ok(lebar > 0.9, `${j.nama}: perahu hanya ${lebar.toFixed(2)} tinggi bingkai`);
    }
    // perahu berlayar searah sumbu x, mengikuti kelokan kanal, dan tetap di dalam air
    for (const e of [0, 0.25, 0.5, 0.75, 1]) {
      const pb = pada(j, e).pemandu.perahu;
      assert.ok(Math.abs(pb.posisi[2] - kanalZ(pb.posisi[0])) < 1e-9, `${j.nama} e=${e}: perahu di luar air`);
    }
    assert.ok(pada(j, 0.9).pemandu.perahu.posisi[0] > pada(j, 0.1).pemandu.perahu.posisi[0], "perahu maju ke timur");
  }
});

test("drone: kamera ke lapangan uji, drone memimpin di depan dan terlihat, lalu keduanya menyeberang kanal ke lab IoT", () => {
  for (const j of satu("drone")) {
    // melewati lapangan uji di teras paling timur
    const titik = SAMPEL.map((e) => pada(j, e).posisi);
    const dekatLap = Math.min(...titik.map((p) => Math.hypot(p[0] - LAPANGAN.x, p[2] - LAPANGAN.z)));
    assert.ok(dekatLap < 3, `${j.nama}: lewat ${dekatLap.toFixed(1)} m dari lapangan`);
    for (const e of [0.3, 0.4, 0.5, 0.6, 0.8]) {
      const q = pada(j, e);
      const d = q.pemandu.drone;
      assert.ok(d.tampak, `${j.nama} e=${e}: drone tidak tampak`);
      const ke = d.posisi.map((v, k) => v - q.posisi[k]);
      assert.ok(Math.hypot(...ke) > 1.5 && Math.hypot(...ke) < 14, `${j.nama} e=${e}: drone ${Math.hypot(...ke).toFixed(1)} m dari kamera`);
      if (e <= 0.6) assert.ok(sudut(arah(q), ke) < 0.7, `${j.nama} e=${e}: drone di luar bingkai`);
    }
    // menyeberangi kanal: sempat berada di atas lembah, di antara teras selatan dan utara
    const diLembah = titik.some((p) => p[2] > LEMBAH.utara && p[2] < LEMBAH.selatan && p[1] > 6);
    assert.ok(diLembah, `${j.nama}: tidak menyeberang kanal`);
    assert.ok(!pada(j, 0.97).pemandu.drone.tampak, "drone pamit sebelum kamera tiba di meja IoT");
  }
});

test("pemandu hanya tampak di perpindahannya sendiri", () => {
  const punya = { jalan: "pejalan", perahu: "perahu", drone: "drone" };
  for (const j of JALUR) for (const e of [0.3, 0.5, 0.7]) {
    const q = pada(j, e);
    for (const nama of ["pejalan", "perahu", "drone"]) assert.equal(!!q.pemandu?.[nama]?.tampak, punya[j.jenis] === nama, `${j.nama} e=${e}: ${nama}`);
  }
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

test("kampus: naik hampir tegak di atas plaza, lalu menjauh ke bidikan kota tanpa pernah turun", () => {
  for (const j of satu("kampus")) {
    const titik = RAPAT.map((e) => pada(j, e).posisi);
    const naik = titik.filter((p) => p[1] > 6 && p[1] < 60);
    assert.ok(naik.length > 20);
    for (const p of naik) assert.ok(p[2] > PODIUM.z0 && p[2] < PODIUM.z1 && p[0] > PODIUM.x0 && p[0] < PODIUM.x1, `${j.nama}: naik di luar kampus di ${p.map((v) => v.toFixed(1))}`);
    const geser = Math.hypot(naik.at(-1)[0] - naik[0][0], naik.at(-1)[2] - naik[0][2]);
    assert.ok(geser < 0.15 * (naik.at(-1)[1] - naik[0][1]), `${j.nama}: bergeser ${geser} m selama naik`);
    // tinggi tidak pernah turun sesudah keluar gedung
    const luar = titik.findIndex((p) => gedungDi(p) === null);
    for (let s = luar + 1; s < titik.length; s++) assert.ok(titik[s][1] >= titik[s - 1][1] - 0.25, `${j.nama}: turun di sampel ${s}`);
  }
});

test("kampus mengecil jadi satu blok kota: sejak naik, tengah kampus di bingkai dan ukurannya di layar terus menyusut", () => {
  for (const j of satu("kampus")) {
    let lalu = Infinity;
    for (const e of RAPAT.filter((x) => x > 0.3)) {
      const q = pada(j, e);
      const cam = kamera(q, j.bingkai);
      const v = layar(cam, PUSAT_KAMPUS);
      assert.ok(diBingkai(v, 0.05), `${j.nama} e=${e.toFixed(3)}: tengah kampus di luar bingkai (${v.x.toFixed(2)}, ${v.y.toFixed(2)})`);
      const ukuran = besarLayar(cam, PUSAT_KAMPUS, PODIUM.x1 - PODIUM.x0);
      assert.ok(ukuran <= lalu + 1e-9, `${j.nama} e=${e.toFixed(3)}: kampus membesar lagi`);
      lalu = ukuran;
    }
    // di bidikan kota kampus tinggal satu blok: selebar paling banyak sepertiga tinggi bingkai
    assert.ok(lalu < 0.35, `${j.nama}: kampus masih ${lalu.toFixed(2)} tinggi bingkai`);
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
