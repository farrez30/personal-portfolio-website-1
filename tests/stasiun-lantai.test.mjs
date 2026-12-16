// Kontrak kampus cerita v5 (ADR 0040): tiap meja babak di gedung divisinya menghadap sisi terbuka, pose
// kamera di dalam gedungnya dan tidak di dalam benda, hero di atas kampus menatap kanal, menara di
// titik temu benang sinyal kota, perpindahan sela tidak menembus gedung, dan matematika matriks sama
// dengan three.js (dunia.js memakai matriksnya apa adanya).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { susunLantai, susun, batas, TEMPAT, POSE, TABLET, LABEL, LANTAI, GEDUNG, TINGGI, MENARA, PODIUM, LEMBAH, gedungBabak, keSetempat } from "../components/stasiun/lantai.js";
import { ANCHOR_V5, JENIS, poseAnchor, poseAntara, durasiAntara, poseDalam, poseBlend, lintasTahap, gedungDi, DORONG, BATAS_DALAM, BATAS_KAMPUS } from "../components/stasiun/naskah.js";
import { POSE_KOTA, batasKota } from "../components/stasiun/kota.js";
import { SUAR_KLIEN } from "../components/stasiun/kotaHidup.js";

const BENDA = susunLantai();
const PADAT = BENDA.filter((o) => o.bahan === "toon" || o.bahan === "layar");
const dalam = (p, b, sela = 0) => p.every((v, k) => v > b.min[k] - sela && v < b.max[k] + sela);
const potong = (a, b) => [0, 1, 2].every((k) => a.min[k] < b.max[k] && b.min[k] < a.max[k]);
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
const SEMUA_POSE = Object.entries(POSE).flatMap(([id, p]) => [
  [`${id} lebar`, p],
  [`${id} tegak`, p.tegak],
]);

test("matriks susun sama dengan Matrix4.compose three.js", () => {
  for (const [p, r, s] of [
    [[1, 2, 3], [0.3, -1.1, 0.7], [2, 0.5, 1.5]],
    [[0, 0, 0], [Math.PI / 2, 0, 0.04], [1, 1, 1]],
    [[-17, 0.74, 1.7], [0, Math.PI, 0], [1, 1, 1]],
  ]) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s));
    const a = susun(p, r, s);
    m.elements.forEach((v, i) => assert.ok(Math.abs(v - a[i]) < 1e-9, `elemen ${i}`));
  }
});

test("tablet tarikan berdiri menghadap kamera babaknya, tablet biaya tergeletak menghadap atas", () => {
  const t = TABLET.tarikan;
  const o = new THREE.Object3D();
  o.position.set(...t.c);
  o.lookAt(new THREE.Vector3(POSE.tarikan.posisi[0], t.c[1], POSE.tarikan.posisi[2]));
  o.updateMatrix();
  o.matrix.elements.forEach((v, i) => assert.ok(Math.abs(v - t.m[i]) < 1e-9, `tarikan elemen ${i}`));
  const m = TABLET.biaya.m;
  assert.ok(Math.abs(m[9] - 1) < 1e-9, "layar tablet biaya menghadap ke atas");
  // tidak menutupi rencana kampanye dan HP iklan di meja yang sama (naskah v3, ADR 0039)
  const tablet = batas(BENDA.find((x) => x.isi === "tablet" && Math.abs(x.m[13] - TABLET.biaya.c[1]) < 0.01));
  for (const isi of ["kampanye", "iklanHp"]) {
    const b = batas(BENDA.find((x) => x.isi === isi));
    assert.ok(!potong({ min: [b.min[0], -9, b.min[2]], max: [b.max[0], 9, b.max[2]] }, tablet), `tablet menutupi ${isi}`);
  }
});

test("tiap meja babak di gedung divisinya, menghadap sisi terbukanya; gedung berurutan berbeda", () => {
  for (const [id, x, z, putar] of TEMPAT) {
    const G = gedungBabak(id);
    assert.equal(gedungDi([x, G.h + 0.5, z]), G, `${id} di gedungnya`);
    assert.equal(putar, G.ry, `${id} menghadap sisi terbuka`);
  }
  assert.equal(new Set(GEDUNG.map((g) => g.divisi)).size, 7, "tujuh divisi, satu gedung masing-masing");
  // tapak gedung tidak saling bertumpuk (sela 1 m)
  const tapak = GEDUNG.map((G) => {
    const p = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => keSetempat({ ...G, x: 0, z: 0, ry: -G.ry }, [sx * G.w / 2, 0, sz * G.d / 2]));
    return { min: [Math.min(...p.map((q) => q[0])) + G.x, 0, Math.min(...p.map((q) => q[2])) + G.z], max: [Math.max(...p.map((q) => q[0])) + G.x, 1, Math.max(...p.map((q) => q[2])) + G.z] };
  });
  for (let i = 0; i < tapak.length; i++) for (let j = i + 1; j < tapak.length; j++) {
    const a = tapak[i];
    const b = { min: tapak[j].min.map((v) => v - 1), max: tapak[j].max.map((v) => v + 1) };
    assert.ok(!potong(a, b), `${GEDUNG[i].id} dan ${GEDUNG[j].id} bertumpuk`);
  }
});

test("setiap babak di lantai kantor punya pose lebar dan tegak di ANCHOR_V5", () => {
  const diLantai = ["gerbang", ...TEMPAT.map((t) => t[0])];
  for (const id of diLantai) {
    const i = ANCHOR_V5.findIndex((a) => a.id === id);
    assert.ok(i >= 0, id);
    for (const tegak of [false, true]) {
      const p = poseAnchor(i, tegak);
      assert.ok(p && p.posisi.length === 3 && p.lihat.length === 3 && p.fov > 20, `${id} tegak=${tegak}`);
    }
  }
  // babak ramai di atas kota (F4), peta dan globe (F5) dan modul lab (F6) di satuan tahapnya
  const id = (x) => ANCHOR_V5.findIndex((a) => a.id === x);
  assert.deepEqual(poseAnchor(id("ramai")).posisi, POSE_KOTA.posisi);
  assert.equal(poseAnchor(id("ramai")).tahap, "gedung");
  assert.equal(poseAnchor(id("langkah-kecil")).tahap, "peta");
  assert.equal(poseAnchor(id("penutup"), true).tahap, "globe");
  assert.equal(poseAnchor(id("modul-lab")).tahap, "lab");
  assert.equal(poseAnchor(id("modul-lab"), true).tahap, "lab");
});

test("kamera babak di dalam gedungnya, di bawah atap, dan tidak di dalam benda apa pun", () => {
  for (const [id, p] of Object.entries(POSE)) for (const q of [p, p.tegak]) {
    if (id === "gerbang") continue;
    assert.equal(gedungDi(q.posisi), gedungBabak(id), `${id} di luar gedungnya: ${q.posisi}`);
    const tinggi = q.posisi[1] - gedungBabak(id).h; // diukur dari lantai teras gedungnya
    assert.ok(tinggi > 0.3 && tinggi < TINGGI - 0.3, `${id} tinggi ${tinggi}`);
    const kena = PADAT.find((o) => dalam(q.posisi, batas(o), 0.05));
    assert.equal(kena, undefined, `${id} di dalam ${kena?.kel ?? kena?.bentuk}`);
  }
});

test("menara gerbang: suar amber di titik temu benang sinyal kota, tidak menabrak benda lain", () => {
  const suar = BENDA.find((o) => o.kel?.startsWith("menara") && o.bahan === "lampu");
  const b = batas(suar);
  assert.ok(Math.abs(b.max[1] - SUAR_KLIEN[1]) < 1e-6 && Math.abs(suar.m[12] - SUAR_KLIEN[0]) < 1e-6 && Math.abs(suar.m[14] - SUAR_KLIEN[2]) < 1e-6, `suar di ${suar.m.slice(12, 15)}`);
  // menara berdiri di teras belakang studio konten (penanda tinggi babak 4), di luar dinding belakangnya
  assert.equal(gedungDi([MENARA.x, MENARA.tiang, MENARA.z]), null, "puncak menara di udara di atas atap");
  assert.equal(gedungDi([MENARA.x, gedungBabak("biaya").h + 1, MENARA.z]), null, "kaki menara di teras belakang studio konten, di luar ruangan");
});

test("hero di atas kampus (5 sampai 16 m), di dalam tapak podium, menatap kanal di antara gedung pertama dan kedua", () => {
  for (const p of [POSE.gerbang, POSE.gerbang.tegak]) {
    assert.ok(p.lihat[2] > LEMBAH.utara - 3 && p.lihat[2] < LEMBAH.selatan + 3, `titik lihat hero di kanal: z ${p.lihat[2]}`);
    assert.equal(gedungDi(p.posisi), null, "hero di luar gedung");
    assert.ok(p.posisi[1] > 5 && p.posisi[1] < 16, `tinggi hero ${p.posisi[1]}`);
    // di atas podium, atau paling jauh 10 m di barat tepinya (jalan kota kosong); tidak di dalam benda kota mana pun
    assert.ok(p.posisi[0] > PODIUM.x0 - 10 && p.posisi[0] < PODIUM.x1 && p.posisi[2] > PODIUM.z0 && p.posisi[2] < PODIUM.z1, "hero di atas podium atau jalan kota di baratnya");
    assert.equal(batasKota().find((b) => dalam(p.posisi, b)), undefined, "hero di dalam benda kota");
    // tidak ada dinding, atap, atau benda lain di antara hero dan titik lihatnya
    const kena = PADAT.map(batas).find((b) => kenaRuas(p.posisi, p.lihat, b) && Math.hypot(...[0, 1, 2].map((k) => Math.max(b.min[k] - p.lihat[k], 0, p.lihat[k] - b.max[k]))) > 0.6);
    assert.equal(kena, undefined, `hero terhalang benda di ${kena?.min}`);
  }
});

test("tiap label dunia ditulis di id dan en", () => {
  const dipakai = new Set(BENDA.filter((o) => o.bahan === "label").map((o) => o.isi.slice(6)));
  // tiap label yang ditulis dipakai di lantai, dan sebaliknya (naskah v3 hanya memakai SEGERA)
  assert.deepEqual([...dipakai].sort(), Object.keys(LABEL).sort());
  for (const k of dipakai) for (const l of ["id", "en"]) assert.ok(LABEL[k]?.[l]?.length > 1, `${k}.${l}`);
});

test("durasi perpindahan: satu langkah memakai durasi keluar, lompatan dibatasi, gerak dikurangi jadi potongan", () => {
  const i = ANCHOR_V5.findIndex((a) => a.id === "dorongan");
  assert.equal(durasiAntara(i, i + 1), ANCHOR_V5[i].durasi);
  assert.equal(durasiAntara(i + 1, i), ANCHOR_V5[i].durasi);
  assert.equal(durasiAntara(0, 5), BATAS_KAMPUS);
  assert.equal(durasiAntara(i, i + 1, true), 0);
  assert.equal(durasiAntara(-1, 0), 0);
  // serah terima ke peta dan ke globe memakai durasinya; keluar ke anchor tanpa dunia: potongan
  const rm = ANCHOR_V5.findIndex((a) => a.id === "ramai");
  assert.equal(durasiAntara(rm, rm + 1), 4);
  assert.equal(durasiAntara(rm + 2, rm + 1), 3);
  // zoom dari globe ke modul lab: serah terima makro 5,5 s, dua arah
  assert.equal(durasiAntara(rm + 2, rm + 3), 5.5);
  assert.equal(durasiAntara(rm + 3, rm + 2), 5.5);
  // lompatan melewati serah terima peta atau globe: potongan
  assert.equal(durasiAntara(rm, rm + 2), 0);
  // kebiasaan ke ramai (kampus, 3 s): serah terima makro memakai durasinya sendiri, melewati batas di dalam gedung
  assert.equal(durasiAntara(rm - 1, rm), 3);
  assert.equal(durasiAntara(rm, rm - 1), 3);
  // lompatan yang melewati serah terima antarskala: potongan, bukan blend lurus menembus dinding
  assert.equal(durasiAntara(rm - 3, rm), 0);
  assert.equal(durasiAntara(rm, 2), 0);
  assert.equal(durasiAntara(rm - 3, rm - 1), BATAS_KAMPUS);
  for (let a = 0; a < ANCHOR_V5.length; a++) for (let b = 0; b < ANCHOR_V5.length; b++) {
    const makro = Math.abs(a - b) === 1 && JENIS[ANCHOR_V5[Math.min(a, b)].keluar].makro;
    const batas = JENIS[ANCHOR_V5[Math.min(a, b)].keluar].kampus ? BATAS_KAMPUS : BATAS_DALAM;
    if (!makro) assert.ok(durasiAntara(a, b) <= batas, `${a} ke ${b}`);
  }
});

test("dorongan dalam babak: mulai 5% lebih jauh, berakhir tepat di pose, titik lihat tetap", () => {
  const p = POSE.dorongan;
  const jarak = (q) => Math.hypot(...q.posisi.map((v, k) => v - q.lihat[k]));
  const awal = poseDalam(p, 0);
  const akhir = poseDalam(p, 1);
  assert.ok(Math.abs(jarak(awal) / jarak(p) - (1 + DORONG)) < 1e-9);
  assert.deepEqual(akhir.posisi, p.posisi.map((v, k) => p.lihat[k] + (v - p.lihat[k]) * 1));
  assert.deepEqual(awal.lihat, p.lihat);
  assert.ok(jarak(poseDalam(p, 0.5)) < jarak(awal) && jarak(poseDalam(p, 0.5)) > jarak(akhir));
  assert.deepEqual(poseDalam(p, -3).posisi, awal.posisi);
});

// Blend biasa di dalam satu gedung: dari pose layar lebar ke pose layar tegak babak yang sama (kampus v2 tidak
// punya perpindahan jenis blend antarbabak; jalurnya masing-masing diuji di stasiun-jalur.test.mjs, dan lompatan
// antargedung terbang, lihat sela di bawah).
const PASANGAN = [];
for (const id of Object.keys(POSE)) {
  const i = ANCHOR_V5.findIndex((x) => x.id === id);
  const [a, b] = [poseAnchor(i, false), poseAnchor(i, true)];
  if (a && b && id !== "gerbang") PASANGAN.push([`${id} lebar ke tegak`, a, b]);
}
// Perpindahan sela di dalam kampus (gulir menyela, tautan lompat): dari pose babak mana pun ke pose babak
// lain mana pun, tanpa serah terima.
const KAMPUS = ANCHOR_V5.map((a, i) => i).filter((i) => ANCHOR_V5[i].id === "gerbang" || POSE[ANCHOR_V5[i].id]);
const SELA = [];
for (const i of KAMPUS) for (const j of KAMPUS) if (i !== j && Math.abs(i - j) > 1) for (const tegak of [false, true]) SELA.push([`${ANCHOR_V5[i].id} ke ${ANCHOR_V5[j].id}${tegak ? " tegak" : ""}`, i, j, poseAnchor(i, tegak), poseAnchor(j, tegak)]);
const pitch = (p) => Math.asin((p.lihat[1] - p.posisi[1]) / Math.hypot(...p.lihat.map((v, k) => v - p.posisi[k])));

test("perpindahan sela antara dua gedung kampus: mulai dan berakhir tepat di pose, tidak menembus benda, tidak menengadah", () => {
  assert.ok(SELA.length >= 40);
  for (const [nama, i, j, a, b] of SELA) {
    for (const [e, p] of [[0, a], [1, b]]) {
      const q = poseAntara(i, j, a, b, e);
      q.posisi.forEach((v, k) => assert.ok(Math.abs(v - p.posisi[k]) < 1e-6, `${nama} e=${e} posisi`));
    }
    for (let s = 0; s <= 60; s++) {
      const q = poseAntara(i, j, a, b, s / 60);
      const kena = PADAT.find((o) => dalam(q.posisi, batas(o), 0.05));
      assert.equal(kena, undefined, `${nama} di ${s / 60} menembus ${kena?.kel ?? kena?.bentuk}`);
      assert.ok(pitch(q) < 0.1, `${nama} di ${s / 60} menengadah`);
    }
  }
});

test("blend antarbabak mulai dan berakhir tepat di pose kedua babak", () => {
  assert.ok(PASANGAN.length >= 7);
  for (const [nama, a, b] of PASANGAN) {
    for (const [u, p] of [[0, a], [1, b]]) {
      const q = poseBlend(a, b, u);
      q.posisi.forEach((v, k) => assert.ok(Math.abs(v - p.posisi[k]) < 1e-6, `${nama} u=${u} posisi`));
      q.lihat.forEach((v, k) => assert.ok(Math.abs(v - p.lihat[k]) < 1e-6, `${nama} u=${u} lihat`));
    }
  }
});

test("blend tidak pernah menunduk lebih dalam dari kedua ujungnya (layar lantai kosong)", () => {
  for (const [nama, a, b] of PASANGAN) {
    const bawah = Math.min(pitch(a), pitch(b));
    for (let s = 0; s <= 40; s++) assert.ok(pitch(poseBlend(a, b, s / 40)) >= bawah - 1e-9, `${nama} di ${s / 40}`);
  }
});

test("blend tidak menembus benda", () => {
  for (const [nama, a, b] of PASANGAN) for (let s = 0; s <= 40; s++) {
    const p = poseBlend(a, b, s / 40).posisi;
    const kena = PADAT.find((o) => dalam(p, batas(o), 0.05));
    assert.equal(kena, undefined, `${nama} di ${s / 40} menembus ${kena?.bentuk} ${kena?.ukuran}`);
  }
});

test("putaran hampir 180 derajat memilih sisi arah perjalanan walau sisi lain lebih pendek", () => {
  // jalan ke +x; putaran terpendek dari arah ini lewat -x (menghadap dinding samping kiri)
  const a = { posisi: [0, 1, 0], lihat: [-0.2, 1, -1], fov: 38 };
  const b = { posisi: [3, 1, 0], lihat: [2.7, 1, 1], fov: 38 };
  for (const u of [0.3, 0.5, 0.7]) {
    const m = poseBlend(a, b, u);
    assert.ok(m.lihat[0] - m.posisi[0] > 0, `u=${u} menghadap arah perjalanan`);
  }
});

test("di tengah perpindahan kamera setinggi ujung yang lebih datar, menunduk ke meja tampak atas di akhir", () => {
  for (const [nama, a, b] of PASANGAN) {
    const datar = Math.max(pitch(a), pitch(b));
    assert.ok(Math.abs(pitch(poseBlend(a, b, 0.5)) - datar) < 1e-6, nama);
  }
});
