// Kontrak serah terima antarskala (ADR 0037): kota ke peta dan peta ke globe terbaca sebagai satu zoom
// keluar. Diukur per bingkai 60 fps lewat tests/ukur-skala-alat.mjs, per lapis tahap (lapis yang
// tampil dan lapis silangnya), di layar lebar 1440x900 dan HP 375x812.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ANCHOR_V5, poseAnchor, poseAntara, skemaSerahPeta, SERAH_PETA, SILANG_GLOBE, RAMPA_PETA } from "../components/stasiun/naskah.js";
import { ukurSerah, BINGKAI_UKUR, fokusLayar } from "./ukur-skala-alat.mjs";

const iKota = ANCHOR_V5.findIndex((a) => a.id === "ramai");
const iPeta = iKota + 1;
const ukur = (i) => BINGKAI_UKUR.map((b) => [b, ukurSerah(i, b)]);
const KOTA = ukur(iKota);
const PETA = ukur(iPeta);
// Lapis yang tampil di e: pose utama, atau lapis silang bila bobotnya di atas separuh.
// Sama sampai 1e-9 (1 - (1 - e) tidak selalu tepat e di floating point).
function sama(x, y, pesan) {
  if (typeof x === "number") return assert.ok(Math.abs(x - y) < 1e-9, `${pesan}: ${x} lawan ${y}`);
  if (x && typeof x === "object") {
    assert.deepEqual(Object.keys(x).sort(), Object.keys(y).sort(), pesan);
    for (const k of Object.keys(x)) sama(x[k], y[k], `${pesan} ${k}`);
  } else assert.equal(x, y, pesan);
}
const tampak = (p) => (p.silang && p.silang.w > 0.5 ? p.silang : p);

test("kota ke peta: atap klien di titik bidik sepanjang zoom, lalu titik Jakarta sampai kabut mulai menipis", () => {
  for (const [b, u] of KOTA) {
    const a = poseAnchor(iKota, b[1].tegak);
    const z = poseAnchor(iPeta, b[1].tegak);
    const S = skemaSerahPeta(a, z);
    for (const { e, p } of u.sampel) {
      // kamera menegak dan titik lihatnya pindah ke atap di 30% pertama log zoom (e sekitar 0,3)
      if (e < 0.3 || e > S.eGeser) continue;
      for (const q of p.silang ? [p, p.silang] : [p]) {
        const f = fokusLayar(q, b);
        assert.ok(Math.hypot(f.x, f.y) < 0.02, `${b[0]} e=${e.toFixed(3)} ${q.tahap}: fokus di ${f.x.toFixed(3)}, ${f.y.toFixed(3)}`);
      }
    }
  }
});

test("kota ke peta: zoom keluar tidak berhenti dan tidak berbalik, lajunya hampir tetap di tengah jalan", () => {
  for (const [b, u] of KOTA) {
    for (const [t, l] of Object.entries(u.lapis)) {
      assert.equal(l.mengecil, false, `${b[0]} ${t}: jejak bingkai mengecil`);
      assert.ok(l.lonjakan < 0.12, `${b[0]} ${t}: laju melonjak ${l.lonjakan} dekade per detik antarbingkai`);
    }
    // laju lapis yang tampil di tengah jalan (antara bagian mempercepat dan melambat RAMPA_PETA): tidak ada jeda,
    // tidak ada sentakan
    const laju = [];
    for (let k = 1; k < u.sampel.length; k++) {
      const [s0, s1] = [u.sampel[k - 1], u.sampel[k]];
      if (s0.e < RAMPA_PETA[0] + 0.02 || s1.e > 1 - RAMPA_PETA[1] - 0.02) continue;
      const [q0, q1] = [tampak(s0.p), tampak(s1.p)];
      if (q0.tahap !== q1.tahap) continue; // tukar lapis: skala berganti, bukan gerak
      const L = (q) => u.lapis[q.tahap].log.find(([e]) => e === (q === q0 ? s0.e : s1.e))[1];
      laju.push((L(q1) - L(q0)) / ((s1.e - s0.e) * u.detik));
    }
    const urut = [...laju].sort((x, y) => x - y);
    assert.ok(urut[0] > 0.45, `${b[0]}: laju terendah di tengah ${urut[0]} dekade/s`);
    assert.ok(urut.at(-1) / urut[0] < 3, `${b[0]}: laju tertinggi ${urut.at(-1)} lebih dari 3 kali terendah ${urut[0]}`);
  }
});

test("kota ke peta: ditukar saat inti kota dan titik Jakarta seukuran, silang 0,25 sampai 0,5 detik di tengah gerak", () => {
  for (const [b, u] of KOTA) {
    assert.ok(u.rasioSilang[0] > 0.8 && u.rasioSilang[1] < 1.25, `${b[0]}: inti kota ${u.rasioSilang} kali titik Jakarta`);
    assert.ok(u.silangDetik > 0.25 && u.silangDetik < 0.5, `${b[0]}: silang ${u.silangDetik} s`);
    let lalu = 0;
    for (const { e, p } of u.sampel) {
      const w = p.tahap === "peta" ? 1 : (p.silang?.w ?? 0);
      assert.ok(w >= lalu - 1e-12, `${b[0]} e=${e}: silang mundur`);
      lalu = w;
    }
    // kedua lapis sama-sama menjauh dengan laju yang mirip saat tukar (tidak ada lapis yang diam)
    const a = poseAnchor(iKota, b[1].tegak);
    const S = skemaSerahPeta(a, poseAnchor(iPeta, b[1].tegak));
    const laju = (t, e) => {
      const L = u.lapis[t].log;
      const k = L.findIndex(([x]) => x >= e);
      return (L[k + 1][1] - L[k][1]) / ((L[k + 1][0] - L[k][0]) * u.detik);
    };
    const [lk, lp] = [laju("gedung", S.e0), laju("peta", S.e0)];
    assert.ok(lk > 0.5 && lp > 0.5 && Math.max(lk, lp) / Math.min(lk, lp) < 1.3, `${b[0]}: laju kota ${lk}, peta ${lp} di awal silang`);
  }
});

test("kota ke peta: awan peta utuh saat tukar lalu melebur dan habis, penanda merah menjembatani", () => {
  for (const [b, u] of KOTA) {
    const a = poseAnchor(iKota, b[1].tegak);
    const S = skemaSerahPeta(a, poseAnchor(iPeta, b[1].tegak));
    const di = (e) => u.sampel.reduce((x, s) => (Math.abs(s.e - e) < Math.abs(x.e - e) ? s : x)).p;
    assert.equal(di(0).penanda ?? 0, 0, `${b[0]}: penanda di awal`);
    for (const e of [S.e0, (S.e0 + S.e1) / 2, S.e1]) {
      // awan peta harus sama persis dengan awan kota selama silang, jadi belum melebur sedikit pun
      assert.equal(di(e).awanLebur, 0, `${b[0]} e=${e}: awan melebur ${di(e).awanLebur} saat silang`);
      assert.ok(di(e).penanda > 0.99, `${b[0]} e=${e}: penanda ${di(e).penanda}`);
    }
    // sesudah silang awan hanya melebur, dan habis sebelum peta selesai bergeser ke pose babak
    let lalu = -Infinity;
    for (const { e, p } of u.sampel) if (e >= S.e1) {
      const l = p.awanLebur ?? 1;
      assert.ok(l >= lalu - 1e-12, `${b[0]} e=${e}: awan menebal lagi`);
      lalu = l;
      if (e > 0.95) assert.ok(l === 1 && !p.penanda, `${b[0]} e=${e}: awan atau penanda belum habis`);
    }
  }
});

test("peta ke globe: kulit peta berimpit dengan peta datar saat ditukar, lalu melengkung, langit masuk, dan malam turun berurutan", () => {
  for (const [b, u] of PETA) {
    // ADR 0059: peta datar ditukar ke kulit peta di adegan globe yang berimpit persis (bidang singgung yang sama), jadi
    // silang sekejap tidak menggeser kota mana pun. Dulu bola globe langsung dipudarkan di atas peta datar dan Medan
    // bergeser 0,12 NDC.
    assert.ok(u.geserSilang < 0.01, `${b[0]}: kota di peta dan di kulit globe terpisah ${u.geserSilang} NDC`);
    assert.ok(u.silangDetik > 0 && u.silangDetik < 0.3, `${b[0]}: silang ${u.silangDetik} s`);
    assert.equal(u.lapis.peta.mengecil, false, `${b[0]}: peta mendekat`);
    let [r, lalu] = [0, null];
    for (const { e, p } of u.sampel) {
      const g = p.tahap === "globe" ? p : p.silang;
      if (!g) continue;
      const rg = Math.hypot(...g.posisi);
      assert.ok(rg >= r - 1e-9, `${b[0]} e=${e}: kamera globe mendekat ke bumi`);
      r = rg;
      // tiap besaran hanya bergerak satu arah: kulit melengkung, langit masuk, kulit memudar, malam turun
      const S = g.serahGlobe;
      if (lalu) for (const k of ["lengkung", "langit", "malam"]) assert.ok(S[k] >= lalu[k] - 1e-12, `${b[0]} e=${e}: ${k} mundur`);
      if (lalu) assert.ok(S.kulit <= lalu.kulit + 1e-12, `${b[0]} e=${e}: kulit menebal lagi`);
      // kulit baru memudar sesudah melengkung penuh (kalau masih datar, peta tampak menembus bumi)
      if (S.kulit < 1) assert.ok(S.lengkung > 0.99, `${b[0]} e=${e}: kulit memudar saat masih datar`);
      lalu = S;
    }
    assert.ok(lalu.lengkung === 1 && lalu.langit === 1 && lalu.kulit === 0 && lalu.malam === 1, `${b[0]}: belum sampai keadaan babak penutup`);
    for (const [t, l] of Object.entries(u.lapis)) assert.ok(l.lonjakan < 0.05, `${b[0]} ${t}: laju melonjak ${l.lonjakan}`);
  }
  assert.ok(SILANG_GLOBE[1] < 0.1);
});

test("mundur memutar bingkai yang sama di kedua serah terima, termasuk kabut dan penanda", () => {
  for (const i of [iKota, iPeta]) for (const [, bingkai] of BINGKAI_UKUR) {
    const [a, z] = [poseAnchor(i, bingkai.tegak), poseAnchor(i + 1, bingkai.tegak)];
    for (const e of [0.1, 0.37, 0.5, 0.63, 0.9]) {
      const maju = poseAntara(i, i + 1, a, z, e, bingkai);
      const mundur = poseAntara(i + 1, i, z, a, 1 - e, bingkai);
      sama(mundur, maju, `e=${e}`);
    }
  }
});

test("adegan.js: penanda digambar di pass akhir sesudah silang, tanpa komposit kabur dan target tambahan", () => {
  const kode = readFileSync(new URL("../components/stasiun/adegan.js", import.meta.url), "utf8");
  const frag = kode.slice(kode.indexOf("fragmentShader: `"), kode.indexOf("depthTest: false", kode.indexOf("fragmentShader: `")));
  const [silang, penanda, vignette] = ["if (lapis > 0.)", "if (penanda.w > 0.)", "if (vignette > 0.)"].map((x) => frag.indexOf(x));
  assert.ok(silang > 0 && silang < penanda && penanda < vignette, "urutan: silang, penanda, vignette");
  // awan sekarang benda 3D (awan3d.js), bukan lapisan layar
  assert.doesNotMatch(frag, /kabut|awanFbm/);
  assert.doesNotMatch(kode, /ZOOM_SILANG|KABUR_SILANG|rtMasuk|adeganKomposit/);
  assert.equal(SERAH_PETA.kelipatan, 135);
});
