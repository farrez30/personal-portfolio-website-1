// Gerbang ukuran dan tabrakan lantai kantor v5: tidak ada benda yang menembus benda lain, tidak ada
// yang melayang, orang duduk berukuran manusia dan duduk di atas dudukannya. Semua dihitung dari data
// lantai.js di Node (tanpa renderer). Ambang berupa usulan riset (SceneEval: melayang 1 cm; kedalaman
// tembus 5 mm karena Box3.intersectsBox menghitung sentuhan sebagai perpotongan), dan tiap pemeriksa
// diuji dengan adegan yang sengaja dirusak supaya tesnya terbukti bisa merah.
import { test } from "node:test";
import assert from "node:assert/strict";
import { susunLantai, susunPemandu, batas, kali, susun, tinggiDi } from "../components/stasiun/lantai.js";
import { ANCHOR_V5, poseAnchor, poseJalur } from "../components/stasiun/naskah.js";
import { pasangan, kotakSendiri, titikDi } from "./kerangka.mjs";

const TEMBUS = 0.005;
const SENTUH = 0.01;
const padat = (o) => (o.bahan === "toon" || o.bahan === "layar" || o.bahan === "lukis") && o.bentuk !== "tabung" && o.bentuk !== "pita"; // pita (air dan tepian kanal) = permukaan menerus, bukan benda padat berkotak; "lukis" = dinding, atap, lempeng, dan tepian berbahan tekstur lukis (padat, sama dengan toon)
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
      if (dalamKotak(bb[i], bb[j]).some((v) => v <= 0)) continue; // saringan kasar di sumbu dunia
      const d = dalamKotak(...pasangan(p[i], p[j]));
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
  const dinding = p.filter((o) => o.kel?.startsWith("gedung#") && o.bentuk === "kotak" && o.ukuran[1] > 2);
  const hasil = [];
  p.forEach((o, i) => {
    const a = bb[i];
    if (a.min[1] <= SENTUH) return;
    if (o.kel && BOLEH_MELAYANG.has(o.kel.replace(/#\d+/, ""))) return;
    // permukaan teras, alun-alun, dan jalan digambar sebagai pita (bukan benda padat): lantainya tinggiDi
    if (Math.abs(a.min[1] - tinggiDi(o.m[12], o.m[14])) <= SENTUH) return;
    // menempel di dinding gedung kampus (poster, papan, layar dinding): kotaknya dalam 3 cm dari dinding
    // (bidang gambar poster duduk di muka bingkainya, sekitar 2,5 cm dari dinding)
    if (dinding.some((d) => { const [x, c] = pasangan(o, d); return [0, 1, 2].every((k) => Math.max(c.min[k] - x.max[k], x.min[k] - c.max[k]) <= 0.03); })) return;
    const tumpu = p.some((q, j) => {
      if (j === i || (o.kel && o.kel === q.kel && q.bentuk === o.bentuk && false)) return false;
      const [x, c] = pasangan(o, q);
      const rapat = Math.abs(c.max[1] - x.min[1]) <= SENTUH || (c.max[1] > x.min[1] && c.min[1] < x.min[1] + SENTUH);
      const berhimpit = x.min[0] < c.max[0] && c.min[0] < x.max[0] && x.min[2] < c.max[2] && c.min[2] < x.max[2];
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

// ---- Tokoh berukuran manusia dan bertumpu ----------------------------------------------------------
// orang() lantai.js tidak lagi menggambar kapsul: ia mencatat letak (benda.tokoh) dan isi/isiHidup.js menaruh tokoh 2D
// setinggi 1,7 m di sana (tinggi tokoh dijaga tokoh2d.js). Yang bisa dijaga dari data: tokoh bertumpu di lantai
// terasnya, tokoh duduk berada di atas dudukan kursi, dan tokoh berdiri tidak berada di dalam perabot.
const lantaiDi = (k) => tinggiDi((k.min[0] + k.max[0]) / 2, (k.min[2] + k.max[2]) / 2);
const PERABOT_TOKOH = new Set(["meja", "meja-tinggi", "meja-rendah", "meja-bundar", "meja-rakit", "konter", "rak", "rak-stok", "sofa", "etalase", "mesin-kopi", "papan-tulis", "kandang-drone", "maket", "palet", "lengan-robot"]);
export function cekTokoh(benda) {
  const hasil = [];
  const kursi = benda.filter((o) => o.kel?.startsWith("kursi") && o.ukuran?.[1] === 0.05).map(batas);
  const sofa = benda.filter((o) => o.kel?.startsWith("sofa")).map(batas);
  const perabot = benda.filter((o) => PERABOT_TOKOH.has(nama(o)) && o.bentuk === "kotak");
  for (const t of benda.tokoh ?? []) {
    const tag = `${t.zona} (${t.x}, ${t.z})`;
    if (Math.abs(t.y - tinggiDi(t.x, t.z)) > 0.02) hasil.push(`${tag}: y ${t.y} bukan lantai terasnya ${tinggiDi(t.x, t.z)}`);
    if (t.duduk) {
      // tokoh duduk berpusat di dudukan: kursi (dudukan 0,485 m) atau sofa dalam 0,5 m mendatar
      const dekat = [...kursi, ...sofa].some((b) => Math.hypot((b.min[0] + b.max[0]) / 2 - t.x, (b.min[2] + b.max[2]) / 2 - t.z) <= 0.5 || (t.x >= b.min[0] && t.x <= b.max[0] && t.z >= b.min[2] && t.z <= b.max[2]));
      if (!dekat) hasil.push(`${tag}: duduk tanpa kursi atau sofa dalam 0,5 m`);
    } else {
      for (const o of perabot) { const b = kotakSendiri(o), [x, , z] = titikDi(o, [t.x, t.y, t.z]); if (x > b.min[0] + 0.05 && x < b.max[0] - 0.05 && z > b.min[2] + 0.05 && z < b.max[2] - 0.05 && b.max[1] - t.y > 0.3 && b.min[1] - t.y < 1.2) hasil.push(`${tag}: berdiri di dalam perabot`); }
    }
  }
  return hasil;
}

test("tokoh: bertumpu di lantai terasnya, yang duduk dekat kursi atau sofa, yang berdiri tidak di dalam perabot", () => {
  assert.ok((BENDA.tokoh ?? []).length >= 20, `hanya ${(BENDA.tokoh ?? []).length} tokoh`);
  assert.deepEqual(cekTokoh(BENDA), []);
});

test("pemeriksa tokoh merah bila tokoh duduk digeser jauh dari kursinya (3 m) atau tokoh berdiri dimasukkan ke meja", () => {
  const duduk = BENDA.tokoh.findIndex((t) => t.duduk);
  assert.ok(duduk >= 0, "ada tokoh duduk");
  const jauh = Object.assign([...BENDA], { tokoh: BENDA.tokoh.map((t, i) => (i === duduk ? { ...t, x: t.x + 2.2, z: t.z + 2.2 } : t)) });
  assert.ok(cekTokoh(jauh).some((s) => s.includes("duduk tanpa")), "tokoh duduk 3 m dari kursinya tidak ketahuan");
  const melayang = Object.assign([...BENDA], { tokoh: BENDA.tokoh.map((t, i) => (i === duduk ? { ...t, y: t.y + 0.3 } : t)) });
  assert.ok(cekTokoh(melayang).some((s) => s.includes("bukan lantai")), "tokoh terangkat 30 cm tidak ketahuan");
  const meja = BENDA.filter((o) => nama(o) === "meja" && o.bentuk === "kotak").map(batas)[0];
  const masuk = Object.assign([...BENDA], { tokoh: [{ zona: "harga-diam", x: (meja.min[0] + meja.max[0]) / 2, y: tinggiDi((meja.min[0] + meja.max[0]) / 2, (meja.min[2] + meja.max[2]) / 2), z: (meja.min[2] + meja.max[2]) / 2, arah: 0, duduk: false, warna: 0, pose: "diam" }] });
  assert.ok(cekTokoh(masuk).some((s) => s.includes("di dalam perabot")), "tokoh berdiri di dalam meja tidak ketahuan");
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

// Pembawa perpindahan (pesawat kertas, kurir, peti derek, paket, drone): kotak tiap bagiannya di sepanjang jalur
// tidak masuk ke benda padat dunia. Di ujung jalur benda masih atau sudah di dalam ruangan dan tidak digambar.
export function cekPembawa(benda, jenis) {
  const i = ANCHOR_V5.findIndex((x) => x.keluar === jenis);
  const [A, B] = [poseAnchor(i, false), poseAnchor(i + 1, false)];
  const bagian = susunPemandu();
  const lain = benda.filter(padat);
  const bb = lain.map(batas);
  const kena = new Set();
  let tampil = 0;
  for (let k = 0; k <= 100; k++) {
    for (const [nm, d] of Object.entries(poseJalur(i, A, B, k / 100, { aspek: 16 / 9, tegak: false }).pemandu ?? {})) {
      // 1,5 m pertama dari bidikan tiap ujung masih di dalam ruangan asal atau tujuan
      if (!d.tampak || k < 25 || k > 75) continue;
      tampil++;
      const k3 = d.skala ?? 1;
      const induk = susun(d.posisi, [d.rx ?? 0, d.ry ?? 0, d.rz ?? 0], [k3, k3, k3]);
      // tali dan lengan derek menjulur ke atas sampai di luar bingkai: yang diperiksa badannya
      for (const o of bagian[nm].filter((q) => q.ukuran[1] < 2 && (q.ukuran[2] ?? 0) < 2)) {
        const nb = batas({ ...o, m: kali(induk, o.m) });
        bb.forEach((b, n) => {
          if (dalamKotak(nb, b).every((v) => v > 0.01)) kena.add(`${nm} menembus ${nama(lain[n])} pada ${k}%`);
        });
      }
    }
  }
  return { kena: [...kena].slice(0, 8), tampil };
}

const PEMBAWA = ["pesawat", "kurir", "derek", "ban", "drone"];
for (const jenis of PEMBAWA) {
  test(`pembawa ${jenis}: terlihat di tengah jalan dan tidak menembus benda`, () => {
    const r = cekPembawa(BENDA, jenis);
    assert.ok(r.tampil > 20, "pembawa tidak pernah tampil");
    assert.deepEqual(r.kena, []);
  });
}

test("pemeriksa pembawa merah bila ada benda di jalurnya", () => {
  const i = ANCHOR_V5.findIndex((x) => x.keluar === "drone");
  const tengah = poseJalur(i, poseAnchor(i, false), poseAnchor(i + 1, false), 0.5, { aspek: 16 / 9, tegak: false }).pemandu.drone.posisi;
  const rusak = [...klon(BENDA), { bentuk: "kotak", ukuran: [1, 1, 1], bahan: "toon", m: susun(tengah) }];
  assert.ok(cekPembawa(rusak, "drone").kena.length > 0);
});
