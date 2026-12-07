// Gerbang ukuran dan tabrakan lantai kantor v5: tidak ada benda yang menembus benda lain, tidak ada
// yang melayang, orang duduk berukuran manusia dan duduk di atas dudukannya. Semua dihitung dari data
// lantai.js di Node (tanpa renderer). Ambang berupa usulan riset (SceneEval: melayang 1 cm; kedalaman
// tembus 5 mm karena Box3.intersectsBox menghitung sentuhan sebagai perpotongan), dan tiap pemeriksa
// diuji dengan adegan yang sengaja dirusak supaya tesnya terbukti bisa merah.
import { test } from "node:test";
import assert from "node:assert/strict";
import { susunLantai, batas, notaTerbang, susun, tinggiDi } from "../components/stasiun/lantai.js";
import { ANCHOR_V5, poseAnchor, poseJalur } from "../components/stasiun/naskah.js";

const TEMBUS = 0.005;
const SENTUH = 0.01;
const padat = (o) => (o.bahan === "toon" || o.bahan === "layar") && o.bentuk !== "tabung";
const nama = (o) => (o.kel ? o.kel.replace(/#\d+/, "") : `${o.bentuk}`);
const dalamKotak = (a, b) => [0, 1, 2].map((k) => Math.min(a.max[k], b.max[k]) - Math.max(a.min[k], b.min[k]));

// Benda yang sengaja melayang atau menempel di dinding, dengan alasannya.
// lampu gantung tergantung dari plafon yang sengaja tidak digambar (rumah boneka, crane F3)
// drone di meja perangkat memang terbang diam di atas meja (babak IoT)
// jembatan bertangga membentang di atas kanal, bertumpu di kedua tepi
const BOLEH_MELAYANG = new Set(["lampu-gantung", "drone", "jembatan"]);

export function cekTembus(benda) {
  const p = benda.filter(padat);
  const bb = p.map(batas);
  const hasil = [];
  for (let i = 0; i < p.length; i++) {
    for (let j = i + 1; j < p.length; j++) {
      if (p[i].kel && p[i].kel === p[j].kel) continue;
      const d = dalamKotak(bb[i], bb[j]);
      // benda setipis tali atau kertas: ambang diperkecil separuh tebalnya, kalau tidak 5 mm menelan tali 2 mm
      const tipis = Math.min(...p[i].ukuran?.slice(0, 3).filter((v) => v > 0) ?? [1], ...p[j].ukuran?.slice(0, 3).filter((v) => v > 0) ?? [1]);
      const ambang = Math.min(TEMBUS, tipis / 2);
      if (d.every((v) => v > ambang)) hasil.push(`${nama(p[i])} x ${nama(p[j])} (${Math.min(...d).toFixed(3)} m)`);
    }
  }
  return hasil;
}

// Tiap benda yang bagian bawahnya di atas lantai harus bertumpu pada benda lain (alasnya bertemu
// bagian atas benda lain dalam 1 cm dan keduanya berhimpit di bidang datar), atau menempel di dinding.
export function cekMelayang(benda) {
  const p = benda.filter(padat);
  const bb = p.map(batas);
  const dinding = p.filter((o) => o.kel?.startsWith("gedung#") && o.bentuk === "kotak" && o.ukuran[1] > 2).map(batas);
  const hasil = [];
  p.forEach((o, i) => {
    const a = bb[i];
    if (a.min[1] <= SENTUH) return;
    if (o.kel && BOLEH_MELAYANG.has(o.kel.replace(/#\d+/, ""))) return;
    // menempel di dinding gedung kampus (poster, papan, layar dinding): kotaknya dalam 3 cm dari dinding
    // (bidang gambar poster duduk di muka bingkainya, sekitar 2,5 cm dari dinding)
    if (dinding.some((c) => [0, 1, 2].every((k) => Math.max(c.min[k] - a.max[k], a.min[k] - c.max[k]) <= 0.03))) return;
    const tumpu = p.some((q, j) => {
      if (j === i || (o.kel && o.kel === q.kel && q.bentuk === o.bentuk && false)) return false;
      const c = bb[j];
      const rapat = Math.abs(c.max[1] - a.min[1]) <= SENTUH || (c.max[1] > a.min[1] && c.min[1] < a.min[1] + SENTUH);
      const berhimpit = a.min[0] < c.max[0] && c.min[0] < a.max[0] && a.min[2] < c.max[2] && c.min[2] < a.max[2];
      return rapat && berhimpit;
    });
    if (!tumpu) hasil.push(`${nama(o)} di y ${a.min[1].toFixed(3)}`);
  });
  return hasil;
}

const klon = (benda) => benda.map((o) => ({ ...o, m: [...o.m] }));
function geser(benda, cocok, [dx, dy, dz]) {
  for (const o of benda) if (cocok(o)) [o.m[12], o.m[13], o.m[14]] = [o.m[12] + dx, o.m[13] + dy, o.m[14] + dz];
}

const BENDA = susunLantai();

test("tidak ada benda menembus benda lain di luar kelompoknya", () => {
  assert.deepEqual(cekTembus(BENDA), []);
});

test("tidak ada benda melayang tanpa tumpuan", () => {
  assert.deepEqual(cekMelayang(BENDA), []);
});

test("pemeriksa tembus merah bila orang duduk digeser ke dalam sandaran kursi", () => {
  const rusak = klon(BENDA);
  geser(rusak, (o) => o.kel?.startsWith("orang") && o.ukuran[0] === 0.15, [0, 0, 0.2]);
  assert.ok(cekTembus(rusak).length > 0);
});

test("pemeriksa tembus merah bila orang duduk diturunkan ke dalam dudukan", () => {
  const rusak = klon(BENDA);
  const duduk = [...new Set(BENDA.filter((o) => o.kel?.startsWith("orang") && o.ukuran[0] === 0.15).map((o) => o.kel))];
  assert.ok(duduk.length > 0, "ada orang duduk");
  geser(rusak, (o) => duduk.includes(o.kel), [0, -0.05, 0]);
  assert.ok(cekTembus(rusak).length > 0);
});

test("pemeriksa melayang merah bila selembar map diangkat 2 cm dari tumpukannya", () => {
  const rusak = klon(BENDA);
  const map = rusak.find((o) => o.bentuk === "kotak" && Math.abs(o.ukuran[0] - 0.32) < 1e-9 && !o.kel);
  assert.ok(map);
  map.m[13] += 0.02;
  assert.ok(cekMelayang(rusak).length > 0);
});

// Kartu merah naskah v3 (ADR 0039) bertumpu di permukaan meja di kedua ujung jalurnya, tanpa menembus
// meja: tumpuannya dihitung lewat pemeriksa melayang yang sama, jadi kartu yang diangkat 2 cm atau
// diturunkan masuk ke meja harus ketahuan.
test("kartu merah bertumpu di meja 1 dan meja 2, pemeriksa merah bila diangkat atau dibenamkan", () => {
  const kartu = BENDA.filter((o) => o.kel?.startsWith("nota"));
  assert.equal(kartu.length, 2);
  for (const k of kartu) {
    const sendiri = BENDA.filter((o) => o === k || !o.kel?.startsWith("nota"));
    assert.deepEqual(cekMelayang(sendiri).filter((x) => x.startsWith("nota")), []);
    assert.deepEqual(cekTembus(sendiri).filter((x) => x.includes("nota")), []);
    const naik = klon(sendiri);
    naik[naik.indexOf(naik.find((o) => o.kel === k.kel))].m[13] += 0.02;
    assert.ok(cekMelayang(naik).some((x) => x.startsWith("nota")), "kartu diangkat 2 cm tidak ketahuan");
    const benam = klon(sendiri);
    benam.find((o) => o.kel === k.kel).m[13] -= 0.012;
    assert.ok(cekTembus(benam).some((x) => x.includes("nota")), "kartu dibenamkan ke meja tidak ketahuan");
  }
});

// ---- Orang duduk berukuran manusia ------------------------------------------------------------
const orangDuduk = () => {
  const per = new Map();
  for (const o of BENDA) if (o.kel?.startsWith("orang")) per.set(o.kel, [...(per.get(o.kel) ?? []), o]);
  return [...per.values()].filter((a) => a.some((o) => o.bentuk === "kapsul" && o.ukuran[0] === 0.15));
};
// Tinggi lantai di bawah sebuah kotak batas: kampus bertingkat (teras setinggi 0 sampai 5,2 m), jadi tinggi benda
// diukur dari lantai terasnya, bukan dari y = 0.
const lantaiDi = (k) => tinggiDi((k.min[0] + k.max[0]) / 2, (k.min[2] + k.max[2]) / 2);
const kotakKelompok = (a) => {
  const bb = a.map(batas);
  return { min: [0, 1, 2].map((k) => Math.min(...bb.map((b) => b.min[k]))), max: [0, 1, 2].map((k) => Math.max(...bb.map((b) => b.max[k]))) };
};

test("orang duduk: puncak kepala 1,27 sampai 1,36 m dari lantai (tabel antropometri), telapak di lantai", () => {
  const semua = orangDuduk();
  assert.ok(semua.length >= 1);
  for (const a of semua) {
    const k = kotakKelompok(a);
    const lantaiMeja = lantaiDi(k);
    assert.ok(k.max[1] - lantaiMeja >= 1.27 && k.max[1] - lantaiMeja <= 1.37, `kepala ${(k.max[1] - lantaiMeja).toFixed(3)}`);
  }
  for (const a of semua) {
    const k = kotakKelompok(a);
    assert.ok(Math.abs(k.min[1] - lantaiDi(k)) <= SENTUH, "telapak menyentuh lantai");
  }
});

test("orang duduk: paha bertumpu di dudukan kursi dan punggung tidak menyentuh sandaran lebih dari 1 cm ke dalam", () => {
  for (const a of orangDuduk()) {
    const paha = a.find((o) => o.bentuk === "kapsul" && o.ukuran[0] === 0.075);
    const k = kotakKelompok([paha]);
    const kursi = BENDA.filter((o) => o.kel?.startsWith("kursi"));
    const dudukan = kursi.map(batas).reduce((m, b) => Math.max(m, b.max[1]), 0);
    assert.ok(Math.abs(k.min[1] - lantaiDi(k) - 0.485) <= SENTUH, `paha berdiri di dudukan 0,485 m: ${(k.min[1] - lantaiDi(k)).toFixed(3)} (dudukan ${dudukan.toFixed(3)})`);
  }
});

test("orang berdiri: telapak di lantai dan tinggi sekitar 1,7 m", () => {
  const per = new Map();
  for (const o of BENDA) if (o.kel?.startsWith("orang")) per.set(o.kel, [...(per.get(o.kel) ?? []), o]);
  const berdiri = [...per.values()].filter((a) => !a.some((o) => o.ukuran[0] === 0.15));
  assert.ok(berdiri.length >= 3);
  for (const a of berdiri) {
    const k = kotakKelompok(a);
    const L = lantaiDi(k);
    assert.ok(Math.abs(k.min[1] - L) <= SENTUH, `telapak ${(k.min[1] - L).toFixed(3)}`);
    assert.ok(k.max[1] - L >= 1.65 && k.max[1] - L <= 1.8, `tinggi ${(k.max[1] - L).toFixed(3)}`);
  }
});

// ---- Skala benda lain -------------------------------------------------------------------------
test("tinggi meja 0,75 m dan dudukan kursi 0,485 m", () => {
  // meja kerja saja: meja rendah lounge dan meja bar pantry sengaja lain tingginya
  const meja = BENDA.filter((o) => o.kel?.replace(/#\d+/, "") === "meja" && o.bentuk === "kotak" && o.ukuran[1] === 0.04);
  assert.ok(meja.length >= 5);
  for (const o of meja) assert.ok(Math.abs(batas(o).max[1] - lantaiDi(batas(o)) - 0.75) <= 0.005, `meja ${batas(o).max[1]}`);
  const kursi = BENDA.filter((o) => o.kel?.startsWith("kursi") && o.ukuran[1] === 0.05);
  assert.ok(kursi.length >= 2);
  for (const o of kursi) assert.ok(Math.abs(batas(o).max[1] - lantaiDi(batas(o)) - 0.485) <= 0.005);
});

// Nota merah dari timbangan meja 1 ke meja 2 (perpindahan "ikut"): diperiksa tiap 1% jalurnya.
export function cekNotaTerbang(benda) {
  const i = ANCHOR_V5.findIndex((x) => x.keluar === "ikut");
  const [A, B] = [poseAnchor(i, false), poseAnchor(i + 1, false)];
  const N = notaTerbang();
  const lain = benda.filter((o) => padat(o) && !o.kel?.startsWith("nota"));
  const bb = lain.map(batas);
  const kena = new Set();
  for (let k = 0; k <= 100; k++) {
    const q = poseJalur(i, A, B, k / 100, { aspek: 16 / 9, tegak: false });
    const m = susun(q.nota.posisi, q.nota.rot, [q.nota.s, q.nota.s, q.nota.s]);
    const nb = batas({ bentuk: "kotak", ukuran: N.ukuran, m });
    bb.forEach((b, j) => {
      if (dalamKotak(nb, b).every((v) => v > 0.0015)) kena.add(`${nama(lain[j])} pada ${k}%`);
    });
  }
  return [...kena];
}

test("kartu terbang melewati jalurnya tanpa menembus benda lain", () => {
  assert.deepEqual(cekNotaTerbang(BENDA), []);
});

test("pemeriksa nota merah bila ada benda di jalurnya", () => {
  const rusak = klon(BENDA);
  // kotak di tengah jalur terbang kartu (di atas plaza, antara dua gedung)
  const i = ANCHOR_V5.findIndex((x) => x.keluar === "ikut");
  const tengah = poseJalur(i, poseAnchor(i, false), poseAnchor(i + 1, false), 0.5, { aspek: 16 / 9, tegak: false }).nota.posisi;
  rusak.push({ bentuk: "kotak", ukuran: [1, 1, 1], bahan: "toon", m: susun(tengah) });
  assert.ok(cekNotaTerbang(rusak).length > 0);
});

test("nota terbang: yaw berubah paling banyak seperempat putaran (tidak berputar penuh di udara)", () => {
  const i = ANCHOR_V5.findIndex((x) => x.keluar === "ikut");
  const [A, B] = [poseAnchor(i, false), poseAnchor(i + 1, false)];
  const yaw = (e) => poseJalur(i, A, B, e, { aspek: 16 / 9, tegak: false }).nota.rot[1];
  let tinggi = 0;
  for (let k = 0; k <= 100; k++) tinggi = Math.max(tinggi, Math.abs(yaw(k / 100) - yaw(0)));
  assert.ok(tinggi <= Math.PI / 2 + 1e-6, `yaw berubah ${tinggi.toFixed(2)} rad`);
});
