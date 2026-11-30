// Model satelit low-poly dan skala orbit (ADR 0031).
import { test } from "node:test";
import assert from "node:assert/strict";
import { VARIAN, BAGIAN, kotakBagian, SATELIT_JARI, ukuranVarian } from "../components/stasiun/satelit.js";
import {
  R_BUMI, R_BUMI_KM, radiusDariKm, ketinggianDariRadius, LAPISAN, ORBIT_KLIEN, ORBIT_STASIUN, rangkaSatelit, posisiSatelit, varianSatelit,
} from "../components/stasiun/peta.js";

const rata = (x) => x.reduce((a, b) => a + b, 0) / x.length;
const bersentuhan = (a, b, celah = 0.06) => [0, 1, 2].every((i) => a.min[i] <= b.max[i] + celah && b.min[i] <= a.max[i] + celah);

test("varian: komunikasi, cuaca, stasiun; tiap varian punya badan, panel bersendi, dan perangkat khasnya", () => {
  assert.deepEqual(VARIAN, ["komunikasi", "cuaca", "stasiun"]);
  const nama = (v) => BAGIAN[v].map((b) => b.nama);
  for (const v of VARIAN) {
    assert.ok(nama(v).some((n) => n.startsWith("badan") || n.startsWith("modul")), `${v}: tanpa badan`);
    const panel = BAGIAN[v].filter((b) => b.nama.startsWith("panel"));
    assert.ok(panel.length >= 2, `${v}: panel surya kurang`);
    // dua sayap berlawanan (kecuali cuaca yang asimetris: satu sayap panjang) dan tiap sayap bersegmen
    const sendi = BAGIAN[v].filter((b) => b.nama.startsWith("sendi"));
    assert.ok(sendi.length >= 1, `${v}: tanpa sendi`);
    assert.ok(BAGIAN[v].some((b) => b.marka), `${v}: tanpa bagian berwarna kelompok`);
  }
  assert.ok(nama("komunikasi").includes("piring") && nama("komunikasi").includes("antena-batang"));
  assert.ok(nama("cuaca").includes("laras-sensor") && nama("cuaca").includes("antena-batang"));
  assert.ok(nama("stasiun").filter((n) => n.startsWith("modul")).length >= 2);
  // model utama: dua panel bersendi di dua sisi (y positif dan negatif), tiap sayap dua segmen atau lebih
  const k = BAGIAN.komunikasi.filter((b) => b.nama.startsWith("panel"));
  assert.ok(k.some((b) => b.pos[1] > 0) && k.some((b) => b.pos[1] < 0));
  assert.equal(k.filter((b) => b.pos[1] > 0).length, k.filter((b) => b.pos[1] < 0).length);
  assert.ok(k.filter((b) => b.pos[1] > 0).length >= 2);
  assert.ok(BAGIAN.komunikasi.filter((b) => b.nama.startsWith("sendi")).length >= 4, "sendi di tiap segmen kedua sayap");
  const batang = BAGIAN.komunikasi.find((b) => b.nama === "antena-batang");
  assert.ok(batang.ukuran[1] / (batang.ukuran[0] * 2) >= 10, "antena batang ramping");
});

test("varian: semua bagian tersambung jadi satu benda, tidak ada yang melayang", () => {
  for (const v of VARIAN) {
    const kotak = BAGIAN[v].map(kotakBagian);
    const lihat = new Set([0]);
    const antre = [0];
    while (antre.length) {
      const i = antre.pop();
      kotak.forEach((k, j) => { if (!lihat.has(j) && bersentuhan(kotak[i], k)) { lihat.add(j); antre.push(j); } });
    }
    assert.equal(lihat.size, kotak.length, `${v}: bagian ${[...kotak.keys()].filter((j) => !lihat.has(j)).map((j) => BAGIAN[v][j].nama).join(", ")} melayang`);
  }
});

test("varian: ukuran terkendali (jangkauan sama dengan jari-jari tabrakan) dan rentang sayap beda-beda", () => {
  for (const v of VARIAN) {
    const u = ukuranVarian(v);
    const jangkau = Math.max(...u.min.map(Math.abs), ...u.max.map(Math.abs));
    assert.ok(jangkau <= SATELIT_JARI + 1e-9, `${v}: jangkauan ${jangkau} > ${SATELIT_JARI}`);
    assert.ok(jangkau >= 4, `${v}: terlalu kecil untuk terbaca`);
  }
  const lebar = (v) => { const u = ukuranVarian(v); return u.max[1] - u.min[1]; };
  assert.ok(lebar("komunikasi") > lebar("cuaca") * 0.7, "komunikasi punya rentang sayap lebar");
  assert.ok(new Set(VARIAN.map((v) => lebar(v).toFixed(1))).size === 3, "tiga siluet berbeda");
});

test("warna: badan komunikasi berlapis foil emas, panel biru, bagian penanda putih agar menyerap warna kelompok", () => {
  const emas = BAGIAN.komunikasi.find((b) => b.nama === "badan").warna;
  const [r, g, b] = [(emas >> 16) & 255, (emas >> 8) & 255, emas & 255];
  assert.ok(r > g && g > b && r > 180, "emas: merah paling kuat, biru paling lemah");
  const panel = BAGIAN.komunikasi.find((p) => p.nama.startsWith("panel")).warna;
  assert.ok((panel & 255) > ((panel >> 16) & 255), "panel surya kebiruan");
  for (const v of VARIAN) for (const p of BAGIAN[v].filter((x) => x.marka)) assert.equal(p.warna, 0xffffff);
});

test("varianSatelit: tiap kelompok memakai ketiga varian bergantian", () => {
  for (const o of ORBIT_KLIEN) {
    const dipakai = new Set(o.klien.map((_, i) => varianSatelit(i)));
    assert.ok(dipakai.size === Math.min(3, o.klien.length));
  }
  assert.equal(varianSatelit(0), "komunikasi");
});

test("rangka satelit: sumbu saling tegak, z menjauhi bumi (piring ke bumi), y searah normal orbit", () => {
  for (const o of ORBIT_KLIEN) for (const t of [0, 13, 99]) {
    const R = rangkaSatelit(o, 0, t);
    const titik = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
    for (const s of [R.x, R.y, R.z]) assert.ok(Math.abs(Math.hypot(...s) - 1) < 1e-9);
    assert.ok(Math.abs(titik(R.x, R.y)) < 1e-9 && Math.abs(titik(R.x, R.z)) < 1e-9 && Math.abs(titik(R.y, R.z)) < 1e-9);
    const p = posisiSatelit(o, 0, t);
    assert.ok(titik(R.z, p) / Math.hypot(...p) > 0.999999, "z menjauhi bumi");
    // y harus sama dengan normal bidang orbit pada semua waktu (panel selalu di sisi yang sama dari bidang)
    const R2 = rangkaSatelit(o, 0, t + 17);
    assert.ok(Math.abs(Math.abs(titik(R.y, R2.y)) - 1) < 1e-6, "normal orbit tetap");
  }
});

test("skala: radius dari ketinggian nyata, LEO tepat, MEO dan GEO dimampatkan tetapi tetap berurutan", () => {
  assert.equal(R_BUMI_KM, 6371);
  assert.ok(Math.abs(radiusDariKm(0) - R_BUMI) < 1e-9);
  assert.ok(Math.abs(radiusDariKm(400) - R_BUMI * (1 + 400 / R_BUMI_KM)) < 1e-9, "400 km tepat 6,28 satuan");
  assert.ok(Math.abs(radiusDariKm(2000) - R_BUMI * (1 + 2000 / R_BUMI_KM)) < 1e-9, "tepat sampai batas atas LEO");
  let lalu = 0;
  for (let km = 0; km <= 40000; km += 250) {
    const r = radiusDariKm(km);
    assert.ok(r > lalu, `monoton di ${km}`);
    lalu = r;
    assert.ok(Math.abs(ketinggianDariRadius(r) - km) < 1e-6, `balik di ${km}`);
  }
  assert.ok(radiusDariKm(20200) < radiusDariKm(35786));
  assert.ok(radiusDariKm(35786) < 215, "GEO tetap di dalam bingkai kamera (jarak 470, fov 38)");
  assert.ok(radiusDariKm(20200) - radiusDariKm(2000) > 30, "MEO jelas di atas LEO");
  assert.ok(radiusDariKm(35786) - radiusDariKm(20200) > 15, "GEO jelas di atas MEO");
});

test("lapisan: kelompok klien menempati LEO, MEO, dan GEO; stasiun di LEO atas; jarak antar lapisan lega", () => {
  assert.deepEqual(Object.keys(LAPISAN), ["leo", "meo", "geo"]);
  const leo = LAPISAN.leo.km, meo = LAPISAN.meo.km, geo = LAPISAN.geo.km;
  assert.ok(leo >= 400 && leo <= 2000, "LEO nyata 400 sampai 2.000 km");
  assert.ok(meo >= 19000 && meo <= 21000, "MEO sekitar 20.200 km (GPS)");
  assert.equal(geo, 35786);
  const r = Object.fromEntries(ORBIT_KLIEN.map((o) => [o.lapisan, o.r]));
  assert.deepEqual(Object.keys(r).sort(), ["geo", "leo", "meo"]);
  for (const o of ORBIT_KLIEN) assert.ok(Math.abs(o.r - radiusDariKm(LAPISAN[o.lapisan].km)) < 1e-9);
  assert.ok(r.leo < ORBIT_STASIUN.r && ORBIT_STASIUN.r < r.meo);
  assert.ok(ketinggianDariRadius(ORBIT_STASIUN.r) < 2100, "stasiun masih di tepi atas LEO");
  assert.ok(r.meo - r.leo >= 40 && r.geo - r.meo >= 15);
  assert.ok(rata(ORBIT_KLIEN.map((o) => o.klien.length)) > 0);
});
