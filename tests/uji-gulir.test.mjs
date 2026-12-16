// Detektor uji gulir (scripts/lib/detektor.mjs): tiap detektor diuji dengan kasus yang sengaja rusak, dan dengan
// rekaman bersih yang tidak boleh menghasilkan temuan. Kasus rusak yang sama dijalankan di dunia sungguhan oleh
// `node scripts/uji-gulir.mjs <url> 1192x760 --uji-alat`.
import test from "node:test";
import assert from "node:assert/strict";
import { deteksi, bandingkanRujukan, selisihSidik, tumpang, ringkas, BATAS } from "../scripts/lib/detektor.mjs";
import { SKENARIO_BEKU, SKENARIO_NYATA, RUSAK } from "../scripts/lib/skenario-gulir.mjs";

const gb = (v) => Array.from({ length: 160 }, (_, i) => (v + (i % 7) * 9) % 256);
// Rekaman bersih: kamera bergeser pelan menjauh dari titik lihat, gambar bervariasi
const bersih = (n = 30, tambah = () => ({})) =>
  Array.from({ length: n }, (_, k) => {
    const dasar = { t: k * 50, y: 1000 + k, a: "dorongan", tahap: "gedung", silang: 0, blend: 0, p: [k * 0.002, 2, 5], l: [0, 1, 0], dir: [0, 0, -1], roll: 0, tri: 75000, kosong: false, op: 1, lum: 150, sd: 40, gb: gb(k), kartu: [], pembuka: false };
    return { ...dasar, ...tambah(k, dasar) };
  });
const jenis = (temuan) => new Set(temuan.map((x) => x.jenis));

test("rekaman bersih tanpa temuan", () => {
  assert.deepEqual(deteksi(bersih()), []);
});

test("bingkai kosong: kanvas satu warna di babak yang punya dunia", () => {
  const f = bersih(30, (k) => (k === 12 ? { sd: 0.1, lum: 0 } : {}));
  assert.ok(jenis(deteksi(f)).has("bingkai-kosong"));
  // babak yang memang tanpa dunia (data-kosong) tidak dianggap kosong
  assert.ok(!jenis(deteksi(bersih(30, (k) => (k === 12 ? { sd: 0.1, kosong: true } : {})))).has("bingkai-kosong"));
});

test("kilatan: luminansi melonjak padahal kamera diam", () => {
  const f = bersih(30, (k) => (k === 10 ? { lum: 250 } : {}));
  const t = deteksi(f);
  assert.ok(jenis(t).has("kilat"));
  // kamera yang sedang bergerak cepat boleh berganti terang: bukan kilatan
  const gerak = bersih(30, (k) => (k >= 10 ? { lum: 250, dir: [0.5, 0, -0.866], p: [3, 2, 5] } : {}));
  assert.ok(!jenis(deteksi(gerak)).has("kilat"));
});

test("kamera melompat tanpa blend, tetapi tidak saat blend", () => {
  const lompat = bersih(30, (k) => (k >= 15 ? { p: [30, 2, 5], dir: [1, 0, 0] } : {}));
  assert.ok(jenis(deteksi(lompat)).has("kamera-lompat"));
  const blend = bersih(30, (k) => (k >= 15 ? { p: [30, 2, 5], dir: [1, 0, 0], blend: 1 } : {}));
  assert.ok(!jenis(deteksi(blend)).has("kamera-lompat"));
});

test("ambang kamera mengikuti panjang langkah (jam nyata atau jam beku)", () => {
  // putaran 8 derajat dalam 50 ms lolos, dalam 10 ms (laju 5 kali lebih tinggi) tidak
  const rad = (8 * Math.PI) / 180;
  const putar = (k) => (k >= 15 ? { dir: [Math.sin(rad), 0, -Math.cos(rad)] } : {});
  assert.ok(!jenis(deteksi(bersih(30, putar), { langkah: 50 })).has("kamera-lompat"));
  const cepat = bersih(30, putar).map((b, k) => ({ ...b, t: k * 10 }));
  assert.ok(jenis(deteksi(cepat, { langkah: 50, nyata: true })).has("kamera-lompat"));
});

test("ambang dinormalkan ke 50 ms: langkah uji 150 ms yang menempuh tiga kali lebih jauh tidak dianggap potongan", () => {
  const putar = (der) => (k) => (k >= 15 ? { dir: [Math.sin((der * Math.PI) / 180), 0, -Math.cos((der * Math.PI) / 180)] } : {});
  // 24 derajat dalam 150 ms = 8 derajat per 50 ms: lolos; 40 derajat dalam 150 ms = 13 per 50 ms: potongan
  assert.ok(!jenis(deteksi(bersih(30, putar(24)), { langkah: 150 })).has("kamera-lompat"));
  assert.ok(jenis(deteksi(bersih(30, putar(40)), { langkah: 150 })).has("kamera-lompat"));
});

test("lorong lab menempel pada gulir (ambang rel lebih longgar); orbit bumi dan peta boleh berguling; dunia yang sengaja disembunyikan tidak dihitung pudar", () => {
  // geser 0,3 jarak pandang per langkah: potongan di gedung, normal di lab
  const geser = (tahap) => bersih(30, (k) => ({ tahap, p: [k * 1.4, 2, 5], l: [k * 1.4, 1, 0] }));
  assert.ok(jenis(deteksi(geser("gedung"))).has("kamera-lompat"));
  assert.ok(!jenis(deteksi(geser("lab"))).has("kamera-lompat"));
  assert.ok(jenis(deteksi(bersih(30, (k) => (k >= 10 ? { roll: 9 } : {})))).has("roll"));
  assert.ok(!jenis(deteksi(bersih(30, (k) => (k >= 10 ? { roll: 9, tahap: "globe" } : { tahap: "globe" })))).has("roll"));
  assert.ok(jenis(deteksi(bersih(30, (k) => (k === 5 ? { op: 0.1 } : {})))).has("dunia-pudar"));
  assert.ok(!jenis(deteksi(bersih(30, (k) => (k === 5 ? { op: 0.1, lewat: true } : {})))).has("dunia-pudar"));
});

test("roll: cakrawala miring atau berguling mendadak", () => {
  assert.ok(jenis(deteksi(bersih(30, (k) => (k >= 10 ? { roll: 9 } : {})))).has("roll"));
  const lompat = bersih(30, (k) => (k >= 10 ? { roll: 3.5 } : {}));
  assert.ok(jenis(deteksi(lompat, { batas: { roll: 8, rollLangkah: 3 } })).has("roll-lompat"));
});

test("tahap berganti tanpa silang dilaporkan, dengan silang tidak", () => {
  const potong = bersih(30, (k) => (k >= 15 ? { tahap: "kota" } : {}));
  assert.ok(jenis(deteksi(potong)).has("tahap-potong"));
  const silang = bersih(30, (k) => (k === 15 ? { tahap: "kota", silang: 0.5 } : k > 15 ? { tahap: "kota" } : k === 14 ? { silang: 0.2 } : {}));
  assert.ok(!jenis(deteksi(silang)).has("tahap-potong"));
});

test("kartu teks yang saling menimpa", () => {
  const dua = [[0, 0.9, 100, 100, 400, 200], [1, 0.9, 150, 150, 400, 200]];
  assert.ok(jenis(deteksi(bersih(30, (k) => (k === 5 ? { kartu: dua } : {})))).has("kartu-tumpang"));
  // saling menimpa tetapi salah satunya hampir pudar (silang kartu): boleh
  const pudar = [[0, 0.9, 100, 100, 400, 200], [1, 0.2, 150, 150, 400, 200]];
  assert.ok(!jenis(deteksi(bersih(30, (k) => (k === 5 ? { kartu: pudar } : {})))).has("kartu-tumpang"));
  // berdampingan tanpa irisan: boleh
  const sisi = [[0, 0.9, 0, 0, 300, 200], [1, 0.9, 400, 0, 300, 200]];
  assert.ok(!jenis(deteksi(bersih(30, (k) => (k === 5 ? { kartu: sisi } : {})))).has("kartu-tumpang"));
});

test("tirai pembuka masih ada setelah menggulir, dan dunia yang memudar", () => {
  assert.ok(jenis(deteksi(bersih(30, (k) => (k === 5 ? { pembuka: true, y: 3000 } : {})))).has("tirai-pembuka"));
  assert.ok(!jenis(deteksi(bersih(30, (k) => (k === 5 ? { pembuka: true, y: 0 } : {})))).has("tirai-pembuka"));
  assert.ok(jenis(deteksi(bersih(30, (k) => (k === 5 ? { op: 0.1 } : {})))).has("dunia-pudar"));
});

test("macet hanya dihitung di jam nyata", () => {
  const f = bersih(30).map((b, k) => ({ ...b, t: k * 16 + (k > 10 ? 400 : 0) }));
  assert.ok(jenis(deteksi(f, { nyata: true })).has("macet"));
  assert.ok(!jenis(deteksi(f, { nyata: false })).has("macet"));
});

test("jeda render karena dunia diam bukan macet bila peramban tidak melaporkan bingkai animasi panjang", () => {
  const jeda = (loaf) => bersih(30).map((b, k) => ({ ...b, t: k * 16 + (k > 10 ? 400 : 0), loaf: k === 11 ? loaf : 0 }));
  assert.ok(!jenis(deteksi(jeda(0), { nyata: true })).has("macet"), "dunia diam terbaca macet");
  assert.ok(jenis(deteksi(jeda(390), { nyata: true })).has("macet"), "macet sungguhan tidak ketahuan");
  // laporan bingkai panjang yang tiba di bingkai terekam sesudahnya tetap dihitung
  const telat = bersih(30).map((b, k) => ({ ...b, t: k * 16 + (k > 10 ? 400 : 0), loaf: k === 12 ? 390 : 0 }));
  assert.ok(jenis(deteksi(telat, { nyata: true })).has("macet"), "laporan yang telat satu bingkai terlewat");
  // peramban tanpa Long Animation Frame: tetap memakai jeda render saja
  assert.ok(jenis(deteksi(jeda(null), { nyata: true })).has("macet"));
});

test("laporan bingkai panjang dicocokkan dengan jeda lewat waktunya, walau tiba beberapa bingkai sesudahnya", () => {
  // jeda 400 ms antara bingkai 10 (t 160) dan 11 (t 576); laporannya tiba lima bingkai kemudian
  const f = bersih(30).map((b, k) => ({ ...b, t: k * 16 + (k > 10 ? 400 : 0), loaf: k === 16 ? 410 : 0 }));
  assert.ok(jenis(deteksi(f, { nyata: true, loaf: [[170, 405]] })).has("macet"), "macet dengan laporan telat terlewat");
  assert.ok(!jenis(deteksi(f, { nyata: true, loaf: [] })).has("macet"), "dunia diam tanpa laporan terbaca macet");
  // laporan panjang di luar jeda (bingkai lain) tidak membuat jeda dunia diam jadi macet
  assert.ok(!jenis(deteksi(f, { nyata: true, loaf: [[1000, 405]] })).has("macet"), "laporan di luar jeda ikut dihitung");
  // laporan pendek di dalam jeda: render ringan, dunia diam
  assert.ok(!jenis(deteksi(f, { nyata: true, loaf: [[200, 60]] })).has("macet"));
});

test("bandingkan dengan rujukan: babak salah, kamera tersangkut, benda hilang, gambar beda", () => {
  const rj = bersih(1)[0];
  const akhir = (u) => ({ ...rj, ...u });
  assert.deepEqual(bandingkanRujukan(akhir({}), rj, "dorongan"), []);
  assert.ok(jenis(bandingkanRujukan(akhir({}), rj, "tarikan")).has("babak-salah"));
  assert.ok(jenis(bandingkanRujukan(akhir({ tahap: "kota" }), rj, "dorongan")).has("babak-salah"));
  assert.ok(jenis(bandingkanRujukan(akhir({ p: [3, 2, 5] }), rj, "dorongan")).has("kamera-tersangkut"));
  assert.ok(jenis(bandingkanRujukan(akhir({ tri: 20000 }), rj, "dorongan")).has("benda-hilang"));
  assert.ok(jenis(bandingkanRujukan(akhir({ gb: gb(90) }), rj, "dorongan")).has("gambar-beda"));
  // dunia disembunyikan sesudah modul lab: kamera dan gambar tidak dibandingkan, babak tetap diperiksa
  assert.deepEqual(bandingkanRujukan(akhir({ lewat: true, p: [30, 2, 5], tri: 1 }), rj, "dorongan"), []);
  assert.ok(jenis(bandingkanRujukan(akhir({ lewat: true }), rj, "tarikan")).has("babak-salah"));
});

test("pembantu: selisih sidik, irisan kotak, ringkasan", () => {
  assert.equal(selisihSidik([0, 10], [0, 10]), 0);
  assert.equal(selisihSidik([0, 10], [10, 0]), 10);
  assert.equal(tumpang([0, 0, 10, 10], [20, 0, 10, 10]), 0);
  assert.equal(tumpang([0, 0, 10, 10], [5, 0, 10, 10]), 0.5);
  assert.deepEqual(ringkas([{ jenis: "a" }, { jenis: "a" }, { jenis: "b" }]), { a: 2, b: 1 });
  assert.ok(BATAS.putar > 0);
});

test("skenario: jalur masuk akal dan mencakup lambat, cepat, lompatan, End, bolak-balik, berhenti", () => {
  const ctx = { H: 760, N: 11, yMaks: 12000, yAnchor: (i) => i * 1000 + 100, titik: [] };
  const wajib = ["lambat-maju", "lambat-mundur", "sedang-maju", "roda-cepat", "lompat-akhir", "tombol-end", "bolak-balik", "henti-tengah"];
  for (const n of wajib) assert.ok(SKENARIO_BEKU[n], n);
  for (const [nama, d] of Object.entries(SKENARIO_BEKU)) {
    const r = d.rencana(ctx);
    for (let t = 0; t <= r.akhir; t += d.langkah) {
      const y = r.y(t);
      assert.ok(y >= 0 && y <= ctx.yMaks + 1, `${nama} t=${t} y=${y}`);
    }
  }
  // lompatan: satu langkah menempuh hampir seluruh halaman
  const j = SKENARIO_BEKU["lompat-akhir"].rencana(ctx);
  assert.ok(j.y(150) - j.y(100) > 11000);
  // End dimulai dan diakhiri pelan (ease), pada ujungnya tepat di akhir halaman
  const e = SKENARIO_BEKU["tombol-end"].rencana(ctx);
  assert.ok(e.y(50) < 200 && Math.abs(e.y(e.akhir) - ctx.yMaks) < 1);
  for (const n of ["roda-cepat", "tombol-end", "bolak-balik", "henti-tengah"]) assert.ok(SKENARIO_NYATA[n], n);
  for (const k of ["kosong", "kilat", "lompat", "roll", "kartu", "tirai", "babak", "benda"]) assert.ok(RUSAK[k], k);
});

test("kamera yang melaju cepat dan mulus (tanpa lonjakan) bukan potongan; lonjakan mendadak dari diam tetap potongan", () => {
  const sudut = (d) => [Math.sin((d * Math.PI) / 180), 0, -Math.cos((d * Math.PI) / 180)];
  // putaran per bingkai 50 ms naik pelan 1, 3, 6, 10, 13, 15 derajat (kumulatif), lalu turun: tidak ada lompatan mendadak
  const langkah = [0, 0, 1, 3, 6, 10, 13, 15, 13, 10, 6, 3, 1, 0, 0];
  let d = 0;
  const mulus = bersih(langkah.length, (k) => {
    d += langkah[k];
    return { dir: sudut(d) };
  });
  assert.ok(!jenis(deteksi(mulus, { langkah: 50 })).has("kamera-lompat"), "mulus");
  const lonjak = bersih(30, (k) => (k >= 15 ? { dir: sudut(13) } : {}));
  assert.ok(jenis(deteksi(lonjak, { langkah: 50 })).has("kamera-lompat"), "13 derajat dari diam dalam satu bingkai");
});
