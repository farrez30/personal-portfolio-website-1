// Kehidupan kota babak ramai (components/stasiun/kotaHidup.js, ADR 0042): distrik sektor di pinggir
// kota, antena atap dan benang sinyal, jendela per lantai, dan kurva senja. Pemeriksa tabrakan diuji
// juga dengan data yang sengaja dirusak, supaya pemeriksa yang buta ketahuan.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { susunKota, TANAH } from "../components/stasiun/kota.js";
import { buatKota } from "../components/stasiun/kota3d.js";
import { susunSektor, diTapakSektor, susunHub, sumberDiam, hubTerdekat, titikBenang, susunJendela, nilaiSenja, SUAR_KLIEN, TURBIN, pusatRotor, SENJA } from "../components/stasiun/kotaHidup.js";
import { sungaiX, SUNGAI, jarakTol } from "../components/stasiun/kotaTata.js";

const K = susunKota();
const T = K.tata;
const S = susunSektor();
const kotakXZ = ([x, , z, sx, , sz]) => [x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2];
const iris = (a, b, sela = 0) => a[0] < b[1] + sela && b[0] < a[1] + sela && a[2] < b[3] + sela && b[2] < a[3] + sela;
const bangunanXZ = T.bangunan.map((b) => [b.x0, b.x1, b.z0, b.z1]);
// benda sektor yang menabrak gedung kota, rumah pinggiran, atau tol (kapal boleh di sungai)
const tabrakan = (kotak) =>
  kotak.filter((k) => {
    const a = kotakXZ(k);
    if (bangunanXZ.some((b) => iris(a, b, 5))) return true;
    if (T.rumahPinggir.some(([x, z, sx, , sz]) => !diTapakSektor(S.tapak, x, z) && iris(a, [x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2], 5))) return true;
    return jarakTol([(a[0] + a[1]) / 2, (a[2] + a[3]) / 2]) < 40;
  });

test("sektor: tidak menabrak gedung kota, rumah pinggiran, atau tol; pemeriksa menangkap sektor di tengah kota", () => {
  assert.deepEqual(tabrakan(S.kotak), []);
  const salah = [[(T.bangunan[0].x0 + T.bangunan[0].x1) / 2, 0, (T.bangunan[0].z0 + T.bangunan[0].z1) / 2, 20, 10, 20, 0]];
  assert.equal(tabrakan(salah).length, 1);
});

test("sektor: semua di luar kota; di atas sungai hanya kapal dan lengan derek", () => {
  const { x0, x1, z0, z1 } = T.rect;
  for (const k of S.kotak) {
    const a = kotakXZ(k);
    assert.ok(!iris(a, [x0, x1, z0, z1]), `benda sektor di dalam kota: ${k}`);
    const cz = (a[2] + a[3]) / 2;
    const diAir = Math.abs((a[0] + a[1]) / 2 - sungaiX(cz)) < SUNGAI.lebar / 2;
    // lengan derek (jauh di atas air) satu-satunya benda darat di atas sungai
    if (diAir) assert.ok(k[1] > TANAH + 30, `benda darat di sungai: ${k}`);
  }
  for (const k of S.kapal) assert.ok(Math.abs(k[0] - sungaiX(k[2])) + k[3] / 2 < SUNGAI.lebar / 2, `kapal keluar sungai: ${k}`);
});

test("sektor: rumah pinggiran dan pohon di tapak sektor dibuang dari kota", () => {
  for (const [x, , z, sx, , sz] of K.kotak) if (sx === 12 && sz === 10) assert.ok(!diTapakSektor(S.tapak, x, z), `rumah pinggiran di tapak sektor ${x},${z}`);
  for (const [x, , z] of K.pohon) assert.ok(!diTapakSektor(S.tapak, x, z, 0), `pohon di tapak sektor ${x},${z}`);
});

test("turbin: rotor di puncak menara, bilah tidak menyentuh tanah", () => {
  for (let i = 0; i < TURBIN.jumlah; i++) {
    const [, y] = pusatRotor(i);
    assert.ok(y - (TURBIN.bilah + 1.2) > TANAH + 20, "ujung bilah jauh di atas tanah");
  }
});

test("antena: di atas atap gedung tertinggi per sel, tersebar di kedua sisi sungai, jauh dari gedung klien", () => {
  const hub = susunHub(T);
  assert.ok(hub.length >= 10, `${hub.length} antena`);
  for (const h of hub) {
    const b = T.bangunan.find((x) => Math.abs((x.x0 + x.x1) / 2 - h.atap[0]) < 1e-9 && Math.abs((x.z0 + x.z1) / 2 - h.atap[2]) < 1e-9);
    assert.ok(b, "antena berdiri di gedung");
    assert.ok(Math.abs(TANAH + b.badan + (b.mahkota || 0) - h.atap[1]) < 1e-9, "kaki antena di atap");
    assert.ok(h.ujung[1] > h.atap[1]);
    assert.ok(Math.hypot(h.atap[0], h.atap[2]) >= 80);
  }
  assert.ok(hub.some((h) => h.atap[0] > sungaiX(h.atap[2])), "ada antena di timur sungai");
  assert.ok(hub.some((h) => h.atap[0] < sungaiX(h.atap[2])), "ada antena di barat sungai");
});

test("benang: lengkung dari pemilik ke antena terdekat tidak pernah melendut di bawah ujung yang lebih rendah", () => {
  const hub = susunHub(T);
  const sumber = sumberDiam(T, S.jangkar);
  assert.ok(sumber.length >= 60);
  for (const p of sumber) {
    const i = hubTerdekat(hub, p);
    const d = (h) => Math.hypot(h.ujung[0] - p[0], h.ujung[2] - p[2]);
    assert.ok(hub.every((h) => d(h) >= d(hub[i]) - 1e-9), "antena terdekat");
    const b = hub[i].ujung;
    assert.deepEqual(titikBenang(p, b, 0), p);
    assert.ok(titikBenang(p, b, 1).every((v, k) => Math.abs(v - b[k]) < 1e-9));
    for (let u = 0; u <= 1.0001; u += 0.05) assert.ok(titikBenang(p, b, u)[1] >= Math.min(p[1], b[1]) - 1e-9);
  }
  // antena ke suar klien
  for (const h of hub) assert.ok(titikBenang(h.ujung, SUAR_KLIEN, 1).every((v, k) => Math.abs(v - SUAR_KLIEN[k]) < 1e-9));
});

test("jendela: tiap pita menempel di muka gedungnya, di dalam tinggi badan", () => {
  const pita = susunJendela(T);
  assert.ok(pita.length > 1000);
  for (const [x, y, z, l, t, sumbu, arah] of pita) {
    const b = T.bangunan.find((g) => (sumbu === "x" ? Math.abs((g.x0 + g.x1) / 2 - x) < 1e-6 && Math.abs(z - (arah > 0 ? g.z1 : g.z0)) < 0.2 : Math.abs((g.z0 + g.z1) / 2 - z) < 1e-6 && Math.abs(x - (arah > 0 ? g.x1 : g.x0)) < 0.2));
    assert.ok(b, `pita jendela tanpa gedung di ${x},${z}`);
    assert.ok(y + t / 2 < TANAH + b.badan && y - t / 2 > TANAH, "di dalam tinggi badan");
    assert.ok(l < (sumbu === "x" ? b.x1 - b.x0 : b.z1 - b.z0), "lebih sempit dari mukanya");
  }
});

test("senja: siang sebelum babak ramai, naik monoton selama dibaca, tetap senja sesudahnya", () => {
  assert.equal(nilaiSenja(-1, 0.9), 0);
  assert.equal(nilaiSenja(1, 0), 1);
  assert.equal(nilaiSenja(0, 0), 0);
  assert.equal(nilaiSenja(0, 1), 1);
  let lalu = 0;
  for (let g = 0; g <= 1; g += 0.02) {
    const s = nilaiSenja(0, g);
    assert.ok(s >= lalu - 1e-12);
    lalu = s;
  }
});

test("kota3d: jendela menyala saat senja, bilah turbin berputar, benang tidak ikut garis tinta", () => {
  const kota = buatKota({ bahanToon: new THREE.MeshBasicMaterial(), hp: false });
  kota.aturSenja(0);
  const siang = kota.jendela.material.color.getHex();
  kota.aturSenja(1);
  assert.notEqual(kota.jendela.material.color.getHex(), siang);
  assert.equal(kota.jendela.material.color.getHex(), new THREE.Color(SENJA.jendelaMalam).getHex());
  assert.equal(kota.bilah.count, TURBIN.jumlah * 3);
  const m = new THREE.Matrix4();
  kota.atur(0, 1);
  kota.bilah.getMatrixAt(0, m);
  const a = m.elements.slice();
  kota.atur(1, 1);
  kota.bilah.getMatrixAt(0, m);
  assert.notDeepEqual(m.elements, a, "bilah berputar");
  assert.ok(kota.tanpaTepi.includes(kota.benang) && kota.tanpaTepi.includes(kota.jendela));
});

test("benang: tiap helai punya fase dan laju kiriman sendiri, jadi kilaunya tidak serentak", () => {
  const kota = buatKota({ bahanToon: new THREE.MeshBasicMaterial(), hp: false });
  const k = kota.benang.geometry.attributes.kirim;
  const S = kota.benang.geometry.attributes.position.count / k.count;
  const titikPerHelai = 20; // 10 segmen x 2 titik
  const fase = new Set();
  const laju = new Set();
  for (let i = 0; i < k.count; i += titikPerHelai) {
    fase.add(k.getX(i).toFixed(3));
    laju.add(k.getY(i).toFixed(3));
    // satu helai satu jadwal
    assert.equal(k.getX(i), k.getX(i + titikPerHelai - 1));
  }
  assert.ok(S === 1 && fase.size > 100 && laju.size > 50, `${fase.size} fase, ${laju.size} laju`);
  assert.match(kota.benang.material.fragmentShader, /vk\.y/);
});
