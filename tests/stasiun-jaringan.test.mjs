// Jaringan kota dunia di globe, putaran bumi, dan putaran oleh pengguna (ADR 0030 dan 0031).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  KOTA_DUNIA, BUSUR, CABANG, SIMPUL, JUMLAH_HUB, TINGGI_MAKS, KECEPATAN_PAKET,
  jarakKm, tinggiBusur, kendaliAntara, kendaliBusur, titikBusur, kemajuanPaket, periodeBusur, pilihPaket,
  tingkatJarak, ukuranTitik, alfaGaris, warnaBusur,
  langkahBumi, dtBumi, seretMulai, seretGeser, seretLepas, radPerPiksel,
  OMEGA, PERIODE_PUTAR, TANJAK_PUTAR, TAU_KEMBALI, MIRING_MAKS, V_MAKS, TAU_INERSIA,
} from "../components/stasiun/jaringan.js";
import { KOTA_KECIL } from "../components/stasiun/kotaDunia.js";
import { ORBIT_KLIEN, ORBIT_STASIUN, R_BUMI } from "../components/stasiun/peta.js";

const baca = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const DUA_PI = 2 * Math.PI;
const norm = (v) => Math.hypot(...v);
const hub = Object.values(KOTA_DUNIA);
const ll = (i) => [SIMPUL[i].lon, SIMPUL[i].lat];

// ---- Kota -------------------------------------------------------------------------------------
test("hub: 14 kota besar di enam benua, Jakarta pertama", () => {
  assert.equal(hub.length, 14);
  assert.equal(JUMLAH_HUB, 14);
  assert.equal(Object.keys(KOTA_DUNIA)[0], "jakarta");
  const lons = hub.map(([lon]) => lon);
  assert.ok(Math.min(...lons) < -100 && Math.max(...lons) > 140);
  assert.ok(hub.some(([, lat]) => lat < -20) && hub.some(([, lat]) => lat > 45));
});

test("kota kecil: ratusan titik valid, tidak dobel, tidak menempel hub, negara kecil ikut, tersebar", () => {
  assert.ok(KOTA_KECIL.length % 3 === 0);
  const n = KOTA_KECIL.length / 3;
  assert.ok(n >= 400 && n <= 500, `jumlah ${n}`);
  const titik = [];
  for (let i = 0; i < KOTA_KECIL.length; i += 3) {
    const [lon, lat, rank] = KOTA_KECIL.slice(i, i + 3);
    assert.ok(lon >= -180 && lon <= 180 && lat >= -90 && lat <= 90, `titik ${i / 3}`);
    assert.ok(rank === 2 || rank === 3);
    titik.push([lon, lat]);
  }
  for (let i = 0; i < titik.length; i++) {
    for (const h of hub) assert.ok(jarakKm(titik[i], h) >= 100, `kota ${i} menempel hub`);
    for (let k = i + 1; k < titik.length; k++) assert.ok(jarakKm(titik[i], titik[k]) >= 50, `kota ${i} dan ${k} berdempetan`);
  }
  const kecil = { male: [73.5, 4.2], suva: [178.4, -18.1], valletta: [14.5, 35.9], brunei: [114.9, 4.9], dili: [125.6, -8.6], reykjavik: [-21.9, 64.1], port_louis: [57.5, -20.2], apia: [-171.8, -13.8] };
  for (const [nama, p] of Object.entries(kecil)) assert.ok(titik.some((q) => jarakKm(p, q) < 150), `${nama} tidak ada`);
  for (const [a, b, c, d] of [[-130, -60, 15, 60], [-80, -35, -55, 10], [-10, 40, 35, 65], [-15, 40, -35, 30], [60, 100, 5, 40], [100, 150, -10, 45], [110, 180, -45, -10]]) {
    assert.ok(titik.some(([lon, lat]) => lon >= a && lon <= b && lat >= c && lat <= d), `kotak ${a},${b},${c},${d} kosong`);
  }
});

test("pohon jaringan: tiap kota kecil punya induk terdekat yang lebih penting (hub dalam 1,5x menang), akarnya hub, tanpa siklus", () => {
  assert.equal(SIMPUL.length, JUMLAH_HUB + KOTA_KECIL.length / 3);
  assert.equal(CABANG.length, KOTA_KECIL.length / 3);
  const akar = (i) => {
    let langkah = 0;
    while (i >= JUMLAH_HUB) {
      i = CABANG[i - JUMLAH_HUB].dari;
      assert.ok(++langkah < 12, "rantai induk terlalu dalam atau berputar");
    }
    return i;
  };
  const anakHub = new Map();
  CABANG.forEach((c, k) => {
    const anak = JUMLAH_HUB + k;
    assert.equal(c.ke, anak);
    assert.ok(c.dari < anak, "induk harus lebih penting (urutan lebih awal)");
    let terdekat = Infinity;
    for (let j = 0; j < anak; j++) terdekat = Math.min(terdekat, jarakKm(ll(j), ll(anak)));
    const d = jarakKm(ll(c.dari), ll(anak));
    assert.ok(Math.abs(d - terdekat) < 1e-6 || (c.dari < JUMLAH_HUB && d <= terdekat * 1.5 + 1e-6), `induk ${c.dari} bukan yang terdekat (atau hub dalam 1,5x) bagi ${anak}`);
    const a = akar(anak);
    assert.equal(c.hub, a);
    anakHub.set(a, (anakHub.get(a) ?? 0) + 1);
  });
  for (let h = 0; h < JUMLAH_HUB; h++) assert.ok((anakHub.get(h) ?? 0) >= 5, `hub ${h} hanya ${anakHub.get(h) ?? 0} kota di sekitarnya`);
});

test("makin jauh dari hub makin kecil dan makin redup", () => {
  assert.equal(tingkatJarak(0), 1);
  assert.ok(tingkatJarak(500) <= tingkatJarak(2000) && tingkatJarak(2000) <= tingkatJarak(6000));
  let lalu = Infinity, laluAlfa = Infinity;
  for (let d = 0; d <= 9000; d += 150) {
    assert.ok(ukuranTitik(d) <= lalu + 1e-12 && alfaGaris(d) <= laluAlfa + 1e-12, `d=${d}`);
    [lalu, laluAlfa] = [ukuranTitik(d), alfaGaris(d)];
  }
  assert.ok(ukuranTitik(6000) < ukuranTitik(300) && alfaGaris(6000) < alfaGaris(300));
  for (const c of CABANG) assert.equal(c.tingkat, tingkatJarak(c.jarakHub));
  assert.equal(new Set(CABANG.map((c) => c.tingkat)).size, 3, "tiga tingkat terpakai");
});

// ---- Busur ------------------------------------------------------------------------------------
test("busur utama: kota ada, tidak ganda, tiap hub tersambung", () => {
  const pasang = new Set(), terhubung = new Set();
  for (const b of BUSUR) {
    assert.ok(KOTA_DUNIA[b.dari] && KOTA_DUNIA[b.ke]);
    const kunci = [b.dari, b.ke].sort().join("-");
    assert.ok(!pasang.has(kunci), `ganda ${kunci}`);
    pasang.add(kunci);
    terhubung.add(b.dari); terhubung.add(b.ke);
    assert.ok(b.fase >= 0 && b.fase < 1);
  }
  assert.deepEqual([...terhubung].sort(), Object.keys(KOTA_DUNIA).sort());
});

test("tinggi busur: makin jauh makin tinggi, dibatasi, dan jauh di bawah orbit satelit", () => {
  assert.ok(tinggiBusur(10) < tinggiBusur(60) && tinggiBusur(60) < tinggiBusur(150));
  assert.equal(tinggiBusur(400), TINGGI_MAKS);
  assert.ok(tinggiBusur(0.5) > 0);
  const orbitTerendah = Math.min(...ORBIT_KLIEN.map((o) => o.r), ORBIT_STASIUN.r);
  assert.ok(R_BUMI + TINGGI_MAKS <= orbitTerendah - 3, "ada jarak aman antara jaringan dan orbit terendah");
});

function semuaBusur() {
  const k = BUSUR.map((b) => kendaliBusur(b.dari, b.ke));
  for (const c of CABANG) k.push(kendaliAntara(ll(c.dari), ll(c.ke)));
  return k;
}

test("setiap busur (utama dan cabang) melengkung di atas permukaan dan tidak menyentuh orbit", () => {
  const orbitTerendah = Math.min(...ORBIT_KLIEN.map((o) => o.r), ORBIT_STASIUN.r);
  const semua = semuaBusur();
  assert.equal(semua.length, BUSUR.length + CABANG.length);
  for (const [n, k] of semua.entries()) {
    for (let u = 0; u <= 1.0001; u += 0.05) {
      const r = norm(titikBusur(k, u));
      assert.ok(r >= R_BUMI - 1e-6, `busur ${n} u=${u.toFixed(2)} menembus bumi: ${r}`);
      assert.ok(r <= R_BUMI + TINGGI_MAKS + 1e-6 && r < orbitTerendah - 3, `busur ${n} terlalu tinggi: ${r}`);
    }
    assert.ok(Math.abs(norm(titikBusur(k, 0)) - R_BUMI) < 1e-6 && Math.abs(norm(titikBusur(k, 1)) - R_BUMI) < 1e-6);
  }
});

test("kendaliAntara: puncak persis setinggi tinggiBusur dan simetris", () => {
  const k = kendaliAntara([106.8, -6.2], [-0.1, 51.5]);
  assert.ok(Math.abs(norm(titikBusur(k, 0.5)) - (R_BUMI + k.tinggi)) < 1e-6);
  assert.ok(Math.abs(k.tinggi - tinggiBusur(k.jarak)) < 1e-9);
  const t = kendaliAntara([-0.1, 51.5], [106.8, -6.2]);
  assert.ok(Math.abs(t.jarak - k.jarak) < 1e-6);
});

// ---- Paket cahaya -----------------------------------------------------------------------------
test("periode paket mengikuti panjang busur dengan batas, jadi kecepatannya seragam dan cepat", () => {
  assert.equal(periodeBusur(1), 0.55);
  assert.equal(periodeBusur(1e6), 2.2);
  let lalu = 0;
  for (let p = 5; p < 400; p += 5) {
    const t = periodeBusur(p);
    assert.ok(t >= lalu && t >= 0.55 && t <= 2.2);
    lalu = t;
  }
  const p = 100;
  assert.ok(Math.abs(p / periodeBusur(p) - KECEPATAN_PAKET) < 1e-9);
  assert.ok(KECEPATAN_PAKET >= 100, "jauh di atas 44 satuan per detik versi 1.0");
  for (const b of BUSUR) assert.ok(b.periode >= 0.55 && b.periode <= 2.2);
  assert.ok(new Set(BUSUR.map((b) => b.periode)).size >= 8);
});

test("paket: berulang tiap periode, tidak bergantung laju bingkai, arah balik berlawanan", () => {
  const b = BUSUR[0];
  for (const t of [0, 0.37, 1.9, 10.2, 99.9]) {
    const u = kemajuanPaket(b, t);
    assert.ok(u >= 0 && u < 1);
    assert.ok(Math.abs(kemajuanPaket(b, t + b.periode) - u) < 1e-9);
    assert.ok(kemajuanPaket(b, t, true) >= 0 && kemajuanPaket(b, t, true) <= 1);
  }
  const jalan = (fps) => { let t = 0, u = 0; for (let i = 0; i < fps * 7; i++) { t += 1 / fps; u = kemajuanPaket(b, t); } return [t, u]; };
  const [t30, u30] = jalan(30), [t144, u144] = jalan(144);
  assert.ok(Math.abs(t30 - 7) < 1e-9 && Math.abs(t144 - 7) < 1e-9);
  assert.ok(Math.abs(u30 - u144) < 1e-6);
  const a1 = kemajuanPaket(b, 0.1), a2 = kemajuanPaket(b, 0.2);
  assert.ok(a2 > a1 || a1 > 0.9);
  assert.ok(kemajuanPaket(b, 0.2, true) < kemajuanPaket(b, 0.1, true) || kemajuanPaket(b, 0.1, true) < 0.1);
});

test("pilihPaket: dibatasi, tersebar di semua hub, mengalir dari kota besar ke kecil", () => {
  for (const maks of [40, 90]) {
    const p = pilihPaket(maks);
    assert.ok(p.length <= maks && p.length >= maks * 0.8, `maks ${maks}: ${p.length}`);
    const dariCabang = p.filter((x) => x.tipe === "cabang");
    assert.equal(new Set(dariCabang.map((x) => CABANG[x.indeks].hub)).size, JUMLAH_HUB, "tiap hub melepas paket ke sekitarnya");
    for (const x of dariCabang) assert.equal(x.balik, false, "paket cabang searah dari induk ke kota kecil");
    assert.equal(new Set(dariCabang.map((x) => x.indeks)).size, dariCabang.length, "satu paket per cabang");
    assert.equal(p.filter((x) => x.tipe === "utama").length, BUSUR.length + BUSUR.filter((b) => b.dua).length);
  }
  assert.ok(pilihPaket(40).length < pilihPaket(90).length);
  assert.deepEqual(pilihPaket(60), pilihPaket(60), "deterministik");
});

// ---- Putaran bumi -----------------------------------------------------------------------------
test("bumi berputar pelan sekitar enam menit per putaran, dimulai halus", () => {
  assert.equal(PERIODE_PUTAR, 360);
  const s = { sudut: 0, kecepatan: 0 };
  langkahBumi(s, 1 / 60, true);
  assert.ok(s.sudut > 0 && s.sudut < OMEGA / 60 * 0.1);
  for (let t = 0; t < 60; t += 1 / 60) langkahBumi(s, 1 / 60, true);
  assert.ok(s.kecepatan === 1);
  assert.ok(Math.abs(s.sudut - OMEGA * (60 - TANJAK_PUTAR / 2)) < 0.02);
  for (let t = 60; t < 360; t += 1 / 60) langkahBumi(s, 1 / 60, true);
  assert.ok(Math.abs(s.sudut - OMEGA * (360 - TANJAK_PUTAR / 2)) < 0.05);
});

test("kamera pergi: bumi kembali ke arah dasar lewat jalur terpendek, juga kemiringannya", () => {
  const maju = { sudut: DUA_PI - 0.3, kecepatan: 1 };
  for (let t = 0; t < 1; t += 1 / 60) langkahBumi(maju, 1 / 60, false);
  assert.ok(Math.abs(maju.sudut - DUA_PI) < 1e-3);
  const mundur = { sudut: 0.4, kecepatan: 1 };
  for (let t = 0; t < 1; t += 1 / 60) langkahBumi(mundur, 1 / 60, false);
  assert.equal(mundur.sudut, 0);
  assert.equal(mundur.kecepatan, 0);
  const s = { sudut: 1, kecepatan: 1 };
  for (let t = 0; t < 3 * TAU_KEMBALI; t += 1 / 60) langkahBumi(s, 1 / 60, false);
  assert.ok(s.sudut < 0.06);
  const miring = { sudut: 0, kecepatan: 0, miring: 0.7, vSudut: 2 };
  for (let t = 0; t < 1; t += 1 / 60) langkahBumi(miring, 1 / 60, false);
  assert.equal(miring.miring, 0);
  assert.equal(miring.vSudut, 0, "sisa inersia dibuang saat kamera pergi");
});

test("tidak berputar: sudut dasar tetap persis nol dan warna busur berulang aman", () => {
  const s = { sudut: 0, kecepatan: 0 };
  for (let i = 0; i < 120; i++) langkahBumi(s, 1 / 60, false);
  assert.equal(s.sudut, 0);
  assert.equal(warnaBusur(0), warnaBusur(5));
});

// ---- Putaran oleh pengguna --------------------------------------------------------------------
const baru = () => ({ sudut: 0, kecepatan: 1, miring: 0, vSudut: 0, seret: false });

test("drag: mulai menarik menghentikan putaran otomatis; menarik menggeser sudut dan kemiringan", () => {
  const s = baru();
  seretMulai(s);
  assert.equal(s.seret, true);
  assert.equal(s.kecepatan, 0);
  seretGeser(s, 0.2, 0.1, 1 / 60);
  assert.ok(Math.abs(s.sudut - 0.2) < 1e-12 && Math.abs(s.miring - 0.1) < 1e-12);
  for (let i = 0; i < 120; i++) langkahBumi(s, 1 / 60, true);
  assert.ok(Math.abs(s.sudut - 0.2) < 1e-12, "selama ditarik, putaran otomatis dan inersia tidak jalan");
  assert.equal(s.kecepatan, 0);
});

test("drag: kemiringan dibatasi di kedua arah", () => {
  const s = baru();
  seretMulai(s);
  for (let i = 0; i < 50; i++) seretGeser(s, 0, 0.2, 1 / 60);
  assert.equal(s.miring, MIRING_MAKS);
  for (let i = 0; i < 100; i++) seretGeser(s, 0, -0.2, 1 / 60);
  assert.equal(s.miring, -MIRING_MAKS);
  assert.ok(MIRING_MAKS > 0.5 && MIRING_MAKS < Math.PI / 2);
});

test("drag: dilepas dengan kecepatan mendapat inersia yang meluruh; putaran otomatis kembali pelan", () => {
  const s = baru();
  seretMulai(s);
  for (let i = 0; i < 12; i++) seretGeser(s, 0.02, 0, 1 / 60); // 1,2 rad/s
  assert.ok(s.vSudut > 0.9 && s.vSudut < 1.5, `kecepatan lepas ${s.vSudut}`);
  const sebelum = s.sudut;
  seretLepas(s);
  assert.equal(s.seret, false);
  langkahBumi(s, 1 / 60, true);
  assert.ok(s.sudut - sebelum > OMEGA / 60 * 10, "inersia jauh di atas laju putaran otomatis");
  for (let i = 0; i < 60 * 6; i++) langkahBumi(s, 1 / 60, true);
  assert.ok(Math.abs(s.vSudut) < 0.01, "inersia habis dalam beberapa detik");
  const b = baru();
  seretMulai(b); seretLepas(b);
  const p = b.sudut;
  langkahBumi(b, 1 / 60, true);
  assert.ok(b.sudut - p < OMEGA / 60 * 0.1, "putaran otomatis naik halus dari nol, bukan loncat");
  for (let i = 0; i < 60 * 4; i++) langkahBumi(b, 1 / 60, true);
  assert.equal(b.kecepatan, 1);
});

test("drag: satu lompatan besar dengan selang waktu nyaris nol tidak jadi lontaran liar", () => {
  const s = baru();
  seretMulai(s);
  seretGeser(s, 1.5, 0, 0.0005);
  assert.ok(Math.abs(s.vSudut) <= V_MAKS);
  const awal = s.sudut;
  seretLepas(s);
  for (let i = 0; i < 60 * 8; i++) langkahBumi(s, 1 / 60, false, true);
  assert.ok(s.sudut - awal <= V_MAKS * TAU_INERSIA * 1.05, `lontaran ${s.sudut - awal} rad`);
});

test("drag: berhenti sejenak sebelum lepas tidak memberi inersia", () => {
  const s = baru();
  seretMulai(s);
  seretGeser(s, 0.3, 0, 1 / 60);
  for (let i = 0; i < 20; i++) seretGeser(s, 0, 0, 1 / 60);
  assert.ok(Math.abs(s.vSudut) < 0.05, `${s.vSudut}`);
});

test("drag: saat dijeda (tetap, tanpa putar) bumi diam di tempat; saat kamera pergi kembali ke dasar", () => {
  const s = baru();
  seretMulai(s); seretGeser(s, 0.5, 0.3, 1 / 60); seretLepas(s);
  s.vSudut = 0;
  for (let i = 0; i < 120; i++) langkahBumi(s, 1 / 60, false, true);
  assert.ok(Math.abs(s.sudut - 0.5) < 1e-9 && Math.abs(s.miring - 0.3) < 1e-9);
  for (let i = 0; i < 120; i++) langkahBumi(s, 1 / 60, false, false);
  assert.equal(s.sudut, 0);
  assert.equal(s.miring, 0);
});

test("dtBumi: jam beku menahan putaran saat aktif, tetapi tidak menahan bumi kembali ke dasar saat kamera pergi", () => {
  assert.equal(dtBumi(0, 0.016, true), 0, "dijeda di babak penutup: bumi diam");
  assert.equal(dtBumi(0.016, 0.016, true), 0.016);
  assert.equal(dtBumi(0, 0.016, false), 0.016, "kamera pergi dengan jam beku: tetap kembali ke dasar");
  const s = { sudut: 1.3, kecepatan: 0, miring: 0.5, vSudut: 0 };
  for (let i = 0; i < 120; i++) langkahBumi(s, dtBumi(0, 1 / 60, false), false, false);
  assert.equal(s.sudut, 0);
  assert.equal(s.miring, 0);
  const b = { sudut: 1.3, kecepatan: 0, miring: 0.5, vSudut: 0 };
  for (let i = 0; i < 60; i++) langkahBumi(b, dtBumi(0, 1 / 60, true), false, true);
  assert.equal(b.sudut, 1.3);
});

test("radPerPiksel: satu piksel menggeser sebesar kebalikan jari-jari bumi di layar", () => {
  const rPx = (800 / 2) * 100 / (470 * Math.tan((19 * Math.PI) / 180));
  assert.ok(Math.abs(1 / radPerPiksel(800, 470, 38) - rPx) < 1e-6);
  assert.ok(radPerPiksel(800, 470, 38) < radPerPiksel(800, 940, 38), "kamera lebih jauh, bumi lebih kecil, satu piksel menggeser lebih banyak");
});

test("pasangan di adegan: satu grup dunia berputar (termasuk stasiun dan lintasannya), kamera zoom memakai rangka terputar, jeda menahan sudut", () => {
  const peta3d = baca("components/stasiun/peta3d.js");
  assert.match(peta3d, /dunia\.add\(bumi, kulit, kutub, lingkar, lingkarStasiun, stasiun,/);
  assert.match(peta3d, /dunia\.quaternion\.copy\(/);
  assert.match(peta3d, /scene\.add\(dunia, halo, langit\);/);
  const adegan = baca("components/stasiun/adegan.js");
  assert.match(adegan, /rangkaBeku = tahap\.globe\?\.arahkanStasiun\(jamGlobe\(t\), camera\.position\.toArray\(\)\) \?\? rangkaStasiun\(jamGlobe\(t\)\);/);
  assert.match(adegan, /tahap\.globe\?\.atur\(jamGlobe\(t\), \{ jaringan: indeks === iPenutup && !blend, putar: indeks === iPenutup && !blend && !jeda && !kurangiGerak, tetap: indeks === iPenutup && !blend, dtNyata: dt, skalaSatelit, arah: arahStasiun\(\), serah: poseGlobe\?\.serahGlobe \?\? null \}\);/);
});

// Masukan Farrez 4 Des 2026: saat bumi ditarik, langit di belakangnya harus ikut bergeser. Menarik = kamera
// mengorbit (CesiumJS, globe.gl), jadi bola langit berputar sebesar tarikan; putaran otomatis = rotasi bumi, langit diam.
test("langit ikut tarikan dan lontarannya, tidak ikut putaran otomatis, lalu kembali bersama bumi", () => {
  const s = { sudut: 0, kecepatan: 0, miring: 0, vSudut: 0, seret: false, langit: 0 };
  for (let t = 0; t < 2; t += 1 / 60) langkahBumi(s, 1 / 60, true);
  assert.equal(s.langit, 0, "putaran otomatis menggeser langit");
  seretMulai(s);
  seretGeser(s, 0.4, 0, 1 / 60);
  assert.ok(Math.abs(s.langit - 0.4) < 1e-12);
  seretLepas(s, 0);
  const sebelum = s.langit;
  langkahBumi(s, 1 / 60, true);
  assert.ok(s.langit > sebelum, "lontaran sesudah lepas ikut menggeser langit");
  for (let t = 0; t < 30; t += 1 / 60) langkahBumi(s, 1 / 60, false);
  assert.equal(s.langit % (2 * Math.PI), 0, "langit kembali ke arah dasar saat kamera pergi");
  const kode = readFileSync("components/stasiun/peta3d.js", "utf8");
  assert.match(kode, /langit\.quaternion\.copy\(qMiring\)\.multiply\(qSudut\.setFromAxisAngle\(sumbuY, putaran\.langit\)\)/);
  // matahari ikut langit, jadi fajar di tepi atmosfer ikut berpindah
  assert.match(kode, /seragamHalo\.matahari\.value\.copy\(seragamLangit\.matahari\.value\)\.applyQuaternion\(langit\.quaternion\)/);
});
