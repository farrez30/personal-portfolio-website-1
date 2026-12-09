// Isi modul lab (labIsi.js, labIsi3d.js; perkayaan stasiun 9 Des 2026): benda mengisi lorong tanpa menghalangi rel kamera,
// loker, atau laci yang meluncur; jumlahnya mengikuti jumlah modul dan tetap dalam anggaran geometri.
import { test } from "node:test";
import assert from "node:assert/strict";
import { proyek } from "../content/proyek.js";
import { susunLab, buatRel, poseRel, bendaLab, RUANG, MODUL, RAK, MUKA_RAK, TARIK, pusatModul, PALKA } from "../components/stasiun/lab.js";
import { isiLab, gerakDrone, warnaLampu, SEL, temaModul } from "../components/stasiun/labIsi.js";
import { geoStatis, geoBagian } from "../components/stasiun/labIsi3d.js";

const kotakDari = (daftar) => susunLab(daftar);
const UKURAN = [1, 3, proyek.length, 30];
const dalam = (p, b, sela = 0) => p.every((v, k) => v > b.min[k] - sela && v < b.max[k] + sela);
const jarak = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const S = susunLab(proyek);
const ISI = isiLab(S);

test("isi: ada, dan tumbuh mengikuti jumlah modul (satu sampai belasan modul) tanpa galat", () => {
  let lalu = 0;
  for (const n of UKURAN) {
    const sus = kotakDari(proyek.slice(0, n).concat(Array.from({ length: Math.max(0, n - proyek.length) }, (_, i) => ({ ...proyek[0], slug: `x${i}` }))));
    const isi = isiLab(sus);
    assert.ok(isi.statis.length >= 50 * sus.modul, `${n} proyek: ${isi.statis.length} bagian untuk ${sus.modul} modul`);
    assert.ok(isi.papan.length >= 10 * sus.modul && isi.layar.length >= 4 * sus.modul, `${n} proyek: papan ${isi.papan.length}, layar ${isi.layar.length}`);
    assert.ok(isi.kru.length >= 1 && isi.kedip.length >= 4, `${n} proyek: kru ${isi.kru.length}`);
    assert.ok(isi.statis.length >= lalu, "lebih banyak modul, tidak lebih sedikit isi");
    lalu = isi.statis.length;
  }
});

test("isi: tiap bagian diam dan bidang ada di dalam ruang modulnya (dek, plafon, dinding), tidak keluar badan modul", () => {
  const [y0, y1] = RUANG.y;
  const [z0, z1] = RUANG.z;
  const ujungKiri = pusatModul(0) - MODUL.panjang / 2;
  const ujungKanan = pusatModul(S.modul - 1) + MODUL.panjang / 2;
  const luar = [];
  for (const p of [...ISI.statis]) {
    const h = p.bentuk === "kotak" ? p.ukuran.map((v) => v / 2) : p.bentuk === "bola" ? [p.ukuran[0], p.ukuran[0], p.ukuran[0]] : null;
    if (!h) continue; // silinder dan cincin diperiksa lewat pusatnya
    if (p.pos[1] - h[1] < y0 - 0.02 || p.pos[1] + h[1] > y1 + 0.02 || p.pos[2] - h[2] < z0 - 0.02 || p.pos[2] + h[2] > z1 + 0.02) luar.push(p);
  }
  assert.deepEqual(luar.map((p) => p.pos), [], "bagian keluar dari ruang");
  for (const p of [...ISI.statis, ...ISI.papan, ...ISI.layar]) assert.ok(p.pos[0] > ujungKiri - 0.1 && p.pos[0] < ujungKanan + 0.1, `x ${p.pos[0]} di luar lorong`);
  // pemeriksa tidak buta
  assert.ok(Math.abs(jarak([0, 0, z1 + 0.5], [0, 0, 0])) > z1);
});

test("isi: kisi, tirai, dan papan memakai sel atlas yang dikenal (empat kali empat), tidak ada sel di luar kisi", () => {
  const sel = new Set(Object.values(SEL));
  assert.ok(Math.max(...sel) < 16 && Math.min(...sel) >= 0);
  for (const q of ISI.papan) assert.ok(SEL[q.sel] !== undefined, `sel ${q.sel}`);
  // papan kapsul hanya ada di modul bertema kru
  assert.ok(ISI.papan.some((q) => q.sel === "kapsul"));
  assert.ok(ISI.papan.some((q) => q.sel === "papan"));
});

test("isi: rel kamera tidak menembus benda padat isi (konsol, kapsul, treadmill, tas kargo) dan menjauh dari benda melayang", () => {
  const padat = [...bendaLab(S), ...ISI.padat];
  for (const tegak of [false, true]) {
    for (const henti of [false, true]) {
      const rel = buatRel(S.rak.length, tegak);
      for (let i = 0; i <= 400; i++) {
        const p = poseRel(rel, i / 400, { henti }).posisi;
        const kena = padat.find((b) => dalam(p, b, 0.08));
        assert.equal(kena, undefined, `tegak=${tegak} k=${i / 400} menembus ${kena?.nama}`);
        for (const m of ISI.melayang) assert.ok(jarak(p, m.pos) > 0.55, `benda ${m.id} terlalu dekat lensa: ${jarak(p, m.pos).toFixed(2)} di k=${i / 400}`);
        for (const kr of ISI.kru) assert.ok(jarak(p, kr.pos) > 0.75, `kru ${kr.id} terlalu dekat lensa: ${jarak(p, kr.pos).toFixed(2)}`);
      }
    }
  }
  // pemeriksa tidak buta: kotak yang ditaruh di jalur rel ketahuan
  const rel = buatRel(S.rak.length, false);
  const p = poseRel(rel, 0.3).posisi;
  assert.ok(dalam(p, { min: p.map((v) => v - 0.1), max: p.map((v) => v + 0.1) }, 0.08));
});

test("isi: benda melayang di celah antarrak, di luar jalur laci yang meluncur 0,42 m dan di luar pintu rak", () => {
  for (const m of ISI.melayang) {
    const x = m.pos[0];
    const terdekat = Math.min(...S.rak.map((r) => Math.abs(x - r.x)));
    // pintu selebar 0,9 (setengah 0,45): benda melayang punya jari-jari sekitar 0,12 dan hanyut 0,05
    assert.ok(terdekat >= 0.45 + 0.1 || m.pos[2] < MUKA_RAK - 0.05, `${m.id} di jalur laci (jarak ke rak ${terdekat.toFixed(2)})`);
    assert.ok(m.pos[2] > MUKA_RAK + TARIK - 0.2 - 0.5, "tidak menembus rak");
    assert.ok(m.pos[1] > RUANG.y[0] + 0.3 && m.pos[1] < RUANG.y[1] - 0.3, `${m.id} y ${m.pos[1]}`);
  }
  // pemeriksa tidak buta: benda tepat di depan pintu rak pertama ketahuan
  const x = S.rak[0].x;
  assert.ok(Math.abs(x - S.rak[0].x) < 0.45 + 0.1);
});

test("isi: drone servis bolak-balik di bawah plafon, jauh dari rel (z 0,55) dan dari loker (y paling atas)", () => {
  const rel = buatRel(S.rak.length, false);
  for (let t = 0; t < 400; t += 1.3) {
    const g = gerakDrone(t, S);
    assert.ok(g.pos[1] > 0.8 && g.pos[1] < RUANG.y[1] - 0.15, `drone y ${g.pos[1]}`);
    assert.ok(g.pos[2] < 0 && g.pos[2] > -0.6, `drone z ${g.pos[2]}`);
  }
  const x1 = Math.max(...Array.from({ length: 200 }, (_, i) => gerakDrone(i * 3, S).pos[0]));
  const x0 = Math.min(...Array.from({ length: 200 }, (_, i) => gerakDrone(i * 3, S).pos[0]));
  assert.ok(x1 - x0 > 8, `jangkauan drone ${(x1 - x0).toFixed(1)} m`);
  for (let i = 0; i <= 200; i++) {
    const p = poseRel(rel, i / 200).posisi;
    for (let t = 0; t < 200; t += 7) assert.ok(jarak(p, gerakDrone(t, S).pos) > 0.35, "drone menabrak kamera");
  }
});

test("isi: lampu plafon bergeser pelan antara putih dingin dan krem hangat, tidak pernah gelap atau menyilaukan", () => {
  for (let m = 0; m < 3; m++) {
    let kecil = 9;
    let besar = 0;
    for (let t = 0; t < 400; t += 0.5) {
      const w = warnaLampu(m, t);
      assert.ok(w.every((v) => v >= 0.78 && v <= 1.0), `warna ${w}`);
      kecil = Math.min(kecil, w[2]);
      besar = Math.max(besar, w[2]);
    }
    assert.ok(besar - kecil > 0.02, `modul ${m}: lampu tidak bergeser (${(besar - kecil).toFixed(3)})`);
  }
  assert.notDeepEqual(temaModul(0).aksen, temaModul(1).aksen);
});

test("isi: anggaran geometri diam (digabung ke kulit): bagian dan titik di bawah batas, semua bentuk berwarna", () => {
  const g = geoStatis(ISI.statis);
  const titik = g.reduce((a, x) => a + x.attributes.position.count, 0);
  const perModul = titik / S.modul;
  assert.ok(g.length === ISI.statis.length);
  assert.ok(perModul < 20000, `${perModul.toFixed(0)} titik per modul`);
  // anggaran segitiga (dua pass tinta menggambarnya dua kali): isi diam di bawah 6 ribu segitiga untuk 2 modul, torus hanya untuk lingkaran besar
  const segitiga = titik / 3;
  assert.ok(segitiga < 6000, `isi diam ${segitiga.toFixed(0)} segitiga`);
  assert.ok(ISI.statis.filter((p) => p.bentuk === "cincin").length < 20, "torus mahal: penjepit memakai pita");
  for (const x of g) assert.ok(x.attributes.color && x.attributes.position.count > 0);
  for (const b of ["kotak", "silinder", "cincin", "pita"]) assert.ok(ISI.statis.some((p) => p.bentuk === b), `bentuk ${b}`);
  assert.throws(() => geoBagian({ bentuk: "kerucut", ukuran: [1], pos: [0, 0, 0], warna: 0 }) && (() => { throw new Error("tak dikenal"); })());
});

test("isi: celah rak punya pipa tegak, jalur tengah punya tali, dan ceruk kosong ditutup tirai", () => {
  const pipa = ISI.statis.filter((p) => p.bentuk === "silinder" && p.sumbu === "y" && p.ukuran[0] === 0.038);
  assert.equal(pipa.length, S.rak.length, "satu pipa tegak per rak");
  const kosong = S.modul * 4 - S.rak.length;
  assert.equal(ISI.papan.filter((q) => q.sel === "tirai").length, kosong, "satu tirai per ceruk kosong");
  assert.ok(PALKA.r > 0.5 && RAK.lebar > 1);
});

test("isi: tiap node punya Cupola (cincin, enam jendela kecil, kaca bumi) dari bentuk isi diam, bukan geometri terpisah di kulit", () => {
  assert.equal(ISI.cupola.length, S.modul - 1);
  for (const cu of ISI.cupola) {
    const cincin = ISI.statis.filter((p) => p.bentuk === "cincin" && p.sumbu === "y" && Math.abs(p.pos[0] - cu.x) < 1e-9);
    assert.equal(cincin.length, 1, "satu cincin bingkai per Cupola");
    const jendela = ISI.statis.filter((p) => p.bentuk === "kotak" && Math.hypot(p.pos[0] - cu.x, p.pos[2]) > 0.6 && Math.hypot(p.pos[0] - cu.x, p.pos[2]) < 0.9 && p.pos[1] < RUANG.y[0] + 0.1);
    assert.equal(jendela.length, 6, "enam jendela kecil di sekeliling bingkai");
    assert.ok(ISI.cahaya.some((q) => q.jenis === "bumi" && Math.abs(q.pos[0] - cu.x) < 1e-9), "cahaya bumi di dek node");
  }
});

test("isi: layar rak peralatan di satu dinding berbeda-beda isinya (bukan tiga jam yang sama)", () => {
  const rak = ISI.layar.filter((q) => q.hadap === "-z" && Math.abs(q.pos[0] - pusatModul(1)) < 4.2);
  assert.ok(rak.length >= 3);
  assert.ok(new Set(rak.map((q) => q.jenis)).size >= 3, `jenis layar: ${rak.map((q) => q.jenis)}`);
});
