// Awan serah terima kota ke peta (awan.js, awan3d.js; ADR 0042 dan masukan Farrez 4 Des 2026): tiga lapis
// gumpal 3D yang ditembus kamera dan kabut tipis di jalurnya, berimpit di kota dan di peta saat ditukar.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { ANCHOR_V5, SERAH_PETA, skemaSerahPeta, poseAnchor } from "../components/stasiun/naskah.js";
import { ATAP_KLIEN } from "../components/stasiun/kota.js";
import { JAKARTA_PETA, KM_PETA } from "../components/stasiun/peta.js";
import { susunAwan, susunKabut, susunPenutup, susunLensa, posisiPenutup, tutupPada, besarLensa, jarakAwan, tahapLebur, kuatKabut, LAPIS_AWAN, AWAN_TAMPAK, KABUT_AWAN, PENUTUP } from "../components/stasiun/awan.js";
import { ukurSerah, BINGKAI_UKUR, kamera } from "./ukur-skala-alat.mjs";

const iKota = ANCHOR_V5.findIndex((a) => a.id === "ramai");
const gumpal = susunAwan();
// posisi kamera kota dalam km relatif ke atap klien
const km = (q) => q.posisi.map((v, i) => (v - ATAP_KLIEN.pusat[i]) / 1000);
const UKUR = BINGKAI_UKUR.map((b) => [b, ukurSerah(iKota, b)]);
const kotaDari = (p) => (p.tahap === "gedung" ? p : p.silang?.tahap === "gedung" ? p.silang : null);

test("awan: jumlah gumpal dan segitiga tetap ringan", () => {
  assert.ok(gumpal.length > 500 && gumpal.length < 1600, `${gumpal.length} gumpal`);
  const dekat = gumpal.filter((g) => Math.hypot(g[0], g[2]) < 3).length;
  const segitiga = dekat * 320 + (gumpal.length - dekat) * 80;
  assert.ok(segitiga < 200000, `${segitiga} segitiga awan`);
  for (const L of LAPIS_AWAN) assert.ok(gumpal.filter((g) => Math.abs(g[1] - L.tinggi) < 0.6).length > 120, `lapis ${L.tinggi} km terlalu jarang`);
});

test("awan: kamera tidak pernah masuk gumpal dan menembus ketiga lapis sebelum kota ditukar", () => {
  for (const [b, u] of UKUR) {
    const S = skemaSerahPeta(poseAnchor(iKota, b[1].tegak), poseAnchor(iKota + 1, b[1].tegak));
    let terdekat = Infinity;
    const lewat = LAPIS_AWAN.map(() => null);
    for (const { e, p } of u.sampel) {
      const q = kotaDari(p);
      if (!q) continue;
      const c = km(q);
      terdekat = Math.min(terdekat, jarakAwan(c));
      LAPIS_AWAN.forEach((L, i) => {
        if (lewat[i] === null && c[1] > L.tinggi + L.tebal) lewat[i] = e;
      });
    }
    // dari dalam gumpal bagian dalamnya tampak sebagai layar gelap (temuan previs)
    assert.ok(terdekat > 0.03, `${b[0]}: kamera ${terdekat} km dari gumpal`);
    const T = u.detik ?? 3.4;
    lewat.forEach((e, i) => assert.ok(e !== null && e < S.e0, `${b[0]}: lapis ${LAPIS_AWAN[i].tinggi} km tidak dilewati sebelum tukar`));
    // tiap lapis dapat momennya sendiri, tidak lewat sekaligus
    for (let i = 1; i < lewat.length; i++) assert.ok((lewat[i] - lewat[i - 1]) * T > 0.12, `${b[0]}: lapis ${i} dan ${i + 1} lewat terlalu rapat`);
  }
});

// segmen a ke b (km) memotong elipsoid gumpal?
function memotong(a, b, [x, y, z, r, pipih]) {
  const s = [r, r * pipih, r];
  const p = [a[0] - x, a[1] - y, a[2] - z].map((v, i) => v / s[i]);
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]].map((v, i) => v / s[i]);
  const dd = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  const t = Math.max(0, Math.min(1, -(p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / dd));
  return Math.hypot(p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t) < 1;
}

test("awan: inti kota tetap terlihat di celah dari kamera sepanjang naik, sampai ditukar ke peta", () => {
  // tepi inti kota (blok 0,82 km) dan pusatnya di tanah
  const titik = [[0, 0, 0], ...Array.from({ length: 8 }, (_, k) => [0.41 * Math.cos((k * Math.PI) / 4), 0, 0.41 * Math.sin((k * Math.PI) / 4)])];
  for (const [b, u] of UKUR) {
    for (const { e, p } of u.sampel) {
      const q = kotaDari(p);
      if (!q) continue;
      const c = km(q);
      if (c[1] < AWAN_TAMPAK) continue;
      for (const t of titik) {
        const g = gumpal.find((x) => memotong(c, t, x));
        assert.ok(!g, `${b[0]} e=${e.toFixed(3)}: gumpal di ${g?.map((v) => v.toFixed(2))} menutup inti kota dari kamera ${c.map((v) => v.toFixed(2))}`);
      }
    }
  }
});

test("awan: awan peta berimpit di layar dengan awan kota selama silang", () => {
  const K = SERAH_PETA.kelipatan / KM_PETA;
  const contoh = gumpal.filter((_, i) => i % 23 === 0);
  for (const [b, u] of UKUR) {
    let maks = 0;
    for (const { p } of u.sampel) {
      if (!p.silang) continue;
      const [qk, qp] = p.tahap === "gedung" ? [p, p.silang] : [p.silang, p];
      const [ck, cp] = [kamera(qk, b), kamera(qp, b)];
      for (const [x, y, z] of contoh) {
        const a = new THREE.Vector3(...ATAP_KLIEN.pusat).add(new THREE.Vector3(x, y, z).multiplyScalar(1000)).project(ck);
        const c = new THREE.Vector3(...JAKARTA_PETA).add(new THREE.Vector3(x, y, z).multiplyScalar(K)).project(cp);
        if (Math.abs(a.x) > 1.2 || Math.abs(a.y) > 1.2) continue;
        maks = Math.max(maks, Math.hypot(a.x - c.x, a.y - c.y));
      }
    }
    assert.ok(maks < 0.01, `${b[0]}: awan kota dan peta bergeser ${maks} NDC selama silang`);
  }
});

test("awan: lebur di peta tidak serentak, kabut tipis hanya tampak dekat di atasnya", () => {
  assert.equal(tahapLebur(0, 0.9), 0);
  assert.equal(tahapLebur(1, 1), 1);
  const tengah = gumpal.map((g) => tahapLebur(0.5, g[5]));
  assert.ok(tengah.some((v) => v === 0) && tengah.some((v) => v === 1), "setengah lebur: sebagian utuh, sebagian habis");
  // penutup celah melebur paling awal, jadi titik Jakarta terbuka lebih dulu
  assert.ok(susunPenutup().every((g) => g[5] <= 0.1));
  assert.equal(kuatKabut(0), 0);
  assert.equal(kuatKabut(KABUT_AWAN.hilang[1] + 0.1), 0);
  assert.ok(kuatKabut(0.6) > 0.9, `kabut ${kuatKabut(0.6)} di 0,6 km`);
  // kabut tipis diurut dari terendah, dekat sumbu, dan sudah buyar sebelum kota ditukar (kamera di atas 8 km)
  const kabut = susunKabut();
  for (let i = 1; i < kabut.length; i++) assert.ok(kabut[i][1] >= kabut[i - 1][1]);
  for (const k of kabut) assert.ok(8 - k[1] > KABUT_AWAN.hilang[1], `kabut di ${k[1]} km masih tampak saat tukar`);
});

test("awan: dipasang di kota dan peta, kabut tipis di luar pass normal, awan layar lama dibuang", () => {
  const kota3d = readFileSync("components/stasiun/kota3d.js", "utf8");
  const peta3d = readFileSync("components/stasiun/peta3d.js", "utf8");
  const awan3d = readFileSync("components/stasiun/awan3d.js", "utf8");
  const adegan = readFileSync("components/stasiun/adegan.js", "utf8");
  assert.match(kota3d, /buatAwan\(\{ satuan: 1000, pusat: ATAP_KLIEN\.pusat, kabut: true \}\)/);
  assert.match(adegan, /scene\.userData\.awan = kota\.awan\.adegan/);
  assert.match(peta3d, /scene\.userData\.awan = awan\.adegan/);
  // pass normal: awan menulis depth dengan normal nol, pass akhir tidak menggaris antardua piksel awan
  assert.match(adegan, /\[o\.material, o\.userData\.normal\] = \[o\.userData\.normal, o\.material\]/);
  assert.match(adegan, /if \(awan0 && texture2D\(tNormal, vUv \+ arah\[i\]\)\.b < \.1\) continue;/);
  assert.match(peta3d, /buatAwan\(\{ satuan: SERAH_PETA\.kelipatan \/ KM_PETA, pusat: JAKARTA_PETA \}\)/);
  // kabut tipis pekat dan ikut pass normal, jadi garis benda di bawahnya tidak tembus
  assert.match(awan3d, /k\.userData\.normal = new THREE\.ShaderMaterial/);
  assert.doesNotMatch(awan3d, /transparent: true/);
  assert.match(adegan, /tahap\.peta\?\.awan\(\{ tampak: true, lebur: pose\.awanLebur \?\? 1 \}\)/);
  assert.match(adegan, /kota\.awan\.atur\(\{ tampak: tampak && camera\.position\.y - ATAP_KLIEN\.pusat\[1\] > AWAN_TAMPAK \* 1000 \}\)/);
  assert.doesNotMatch(adegan, /awanFbm|kabutJari/);
});

test("awan: kamera tidak menyentuh cincin lensa dan penutup yang bergerak, dan cincin lensa lewat dekat lensa", () => {
  const lensa = susunLensa();
  for (const [b, u] of UKUR) {
    let terdekat = Infinity;
    for (const { p } of u.sampel) {
      const q = kotaDari(p);
      if (!q) continue;
      const c = km(q);
      const hidup = lensa.filter((g) => besarLensa(c[1] - g[1]) > 0).map((g) => {
        const s = besarLensa(c[1] - g[1]);
        return [g[0], g[1], g[2], g[3] * s, g[4]];
      });
      const tutup = susunPenutup().map((g) => posisiPenutup(g, c[1]));
      terdekat = Math.min(terdekat, jarakAwan(c, hidup));
      assert.ok(jarakAwan(c, tutup) > 0.03, `${b[0]}: kamera ${c.map((v) => v.toFixed(2))} masuk penutup`);
    }
    // cukup dekat untuk memenuhi tepi layar, tidak sampai masuk
    assert.ok(terdekat > 0.02 && terdekat < 0.25, `${b[0]}: jarak terdekat ke cincin lensa ${terdekat} km`);
  }
});

test("awan: celah tengah tertutup perlahan dan penuh sebelum kota ditukar, cincin lensa sudah kempis", () => {
  const atas = PENUTUP.lapis.at(-1);
  for (const [b, u] of UKUR) {
    const S = skemaSerahPeta(poseAnchor(iKota, b[1].tegak), poseAnchor(iKota + 1, b[1].tegak));
    const di = u.sampel.reduce((x, s) => (Math.abs(s.e - S.e0) < Math.abs(x.e - S.e0) ? s : x));
    const c = km(kotaDari(di.p));
    assert.ok(tutupPada(c[1], atas.tutupDi + 0.5) > 0.999, `${b[0]}: penutup belum di tempat saat tukar (kamera ${c[1].toFixed(2)} km)`);
    const tutup = susunPenutup().map((g) => posisiPenutup(g, c[1]));
    assert.ok(tutup.some((g) => memotong(c, [0, 0, 0], g)), `${b[0]}: pusat kota masih terbuka saat tukar`);
    for (const g of susunLensa()) assert.equal(besarLensa(c[1] - g[1]), 0, `${b[0]}: cincin lensa ${g[1]} km belum kempis saat tukar`);
    // perlahan: dari mulai hanyut sampai penuh paling sedikit 0,3 detik gulir
    const mulai = u.sampel.find((s) => kotaDari(s.p) && km(kotaDari(s.p))[1] > PENUTUP.lapis[0].tutupDi);
    const penuh = u.sampel.find((s) => kotaDari(s.p) && tutupPada(km(kotaDari(s.p))[1], atas.tutupDi + 0.5) > 0.999);
    assert.ok((penuh.e - mulai.e) * 3.4 > 0.3, `${b[0]}: celah menutup dalam ${((penuh.e - mulai.e) * 3.4).toFixed(2)} s`);
  }
});
