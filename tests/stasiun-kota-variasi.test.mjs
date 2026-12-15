// Variasi bangunan kota hidup (docs/look-dev/kota-hidup.md, putaran 15 Des 2026): empat kolom fasad baru di atlas dan
// empat bentuk mahkota menara. Aturannya: variasi tidak menggeser titik tengah atap (hub sinyal dan drone membacanya),
// tidak keluar dari jejak gedung, muncul dalam proporsi yang terukur, dan tidak menambah draw call.
import { test } from "node:test";
import assert from "node:assert/strict";
import { susunKota, TANAH } from "../components/stasiun/kota.js";
import { SEL } from "../components/stasiun/kotaRinci.js";
import { gambarAtlasFasad, LEBAR_ATLAS, TINGGI_ATLAS } from "../components/stasiun/kotaAtlas.js";

const K = susunKota();
const T = K.tata;
const T64 = 64;

const semuaSel = [SEL.kantor, SEL.apartemen, SEL.rumah, SEL.menara, ...SEL.toko, SEL.kantorPita, SEL.apartemenBalkon, SEL.menaraKisi, SEL.rumahPintu];

test("atlas: setiap kolom unik, ada di dalam atlas, dan punya lapisan kaca dan cat yang terisi", () => {
  assert.ok([SEL.kantorPita, SEL.apartemenBalkon, SEL.menaraKisi, SEL.rumahPintu].every((s) => Number.isInteger(s)), "kolom baru terdefinisi");
  assert.equal(new Set(semuaSel).size, semuaSel.length, "nomor kolom tidak boleh kembar");
  assert.equal(semuaSel.length, SEL.jumlah);
  assert.ok(semuaSel.every((s) => s >= 0 && s < SEL.jumlah));
  assert.equal(LEBAR_ATLAS, T64 * SEL.jumlah);
  const d = gambarAtlasFasad();
  const sidik = new Set();
  for (const kol of semuaSel) {
    let kaca = 0;
    let cat = 0;
    const baris = [];
    for (let lapis = 0; lapis < 2; lapis++) for (let y = 0; y < T64; y++) for (let x = 0; x < T64; x++) {
      const i = ((lapis * T64 + y) * LEBAR_ATLAS + kol * T64 + x) * 4;
      if (d[i + 3] > 0) lapis === 0 ? kaca++ : cat++;
      baris.push(d[i], d[i + 1], d[i + 2], d[i + 3]);
    }
    assert.ok(kaca > 150 && kaca < T64 * T64, `kolom ${kol}: kaca ${kaca} piksel`);
    assert.ok(cat > 400, `kolom ${kol}: cat ${cat} piksel`);
    sidik.add(baris.join(","));
  }
  assert.equal(sidik.size, SEL.jumlah, "tidak ada dua kolom yang sama persis");
  assert.equal(d.length, LEBAR_ATLAS * TINGGI_ATLAS * 4);
});

const gedungDariDekal = (f) => {
  const [x, , z, , , sumbu, arah] = f;
  return T.bangunan.findIndex((g) => (sumbu === "x" ? Math.abs((g.x0 + g.x1) / 2 - x) < 1e-6 && Math.abs(z - (arah > 0 ? g.z1 : g.z0)) < 0.3 : Math.abs((g.z0 + g.z1) / 2 - z) < 1e-6 && Math.abs(x - (arah > 0 ? g.x1 : g.x0)) < 0.3));
};

test("fasad: tiap jenis gedung memakai dua rupa dengan proporsi yang terukur, dan satu gedung tidak mencampur rupa", () => {
  const sel = new Map();
  for (const f of K.fasad) {
    const bi = gedungDariDekal(f);
    assert.ok(bi >= 0);
    if (!sel.has(bi)) sel.set(bi, new Set());
    sel.get(bi).add(f[9]);
  }
  for (const [bi, s] of sel) assert.ok(s.size <= 2, `gedung ${bi} memakai ${s.size} kolom: ${[...s]}`);
  const hitung = (dasar, varian) => {
    let [a, b] = [0, 0];
    for (const f of K.fasad) {
      if (f[9] === dasar) a++;
      if (f[9] === varian) b++;
    }
    return [a, b];
  };
  for (const [nama, dasar, varian] of [["kantor", SEL.kantor, SEL.kantorPita], ["apartemen", SEL.apartemen, SEL.apartemenBalkon], ["menara", SEL.menara, SEL.menaraKisi], ["rumah", SEL.rumah, SEL.rumahPintu]]) {
    const [a, b] = hitung(dasar, varian);
    assert.ok(b >= 30, `${nama}: rupa baru hanya ${b} dekal`);
    const bagian = b / (a + b);
    assert.ok(bagian > 0.2 && bagian < 0.6, `${nama}: rupa baru ${(bagian * 100).toFixed(0)}% dari ${a + b}`);
  }
});

// Kotak mahkota sebuah menara: kotak di atas badan yang pusatnya di dalam jejak gedung.
const mahkotaDari = (b) => {
  const [cx, cz] = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
  const dasar = TANAH + b.badan;
  const dalam = (x, z) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;
  const kotak = K.kotak.filter(([x, y, z, , sy]) => dalam(x, z) && y - sy / 2 >= dasar - 1e-6 && y - sy / 2 < dasar + b.mahkota);
  const batang = K.batang.filter(([x, y, z, , sy]) => dalam(x, z) && y - sy / 2 >= dasar + b.mahkota - 1e-6);
  return { cx, cz, dasar, kotak, batang };
};

test("mahkota menara: empat bentuk, selalu di dalam jejak, dan titik tengah atap tetap setinggi semula", () => {
  const menara = T.bangunan.filter((b) => b.tipe === "menara");
  assert.ok(menara.length > 100);
  const bentuk = new Map();
  for (const b of menara) {
    const m = mahkotaDari(b);
    assert.ok(m.kotak.length >= 1 && m.kotak.length <= 2, `mahkota ${m.kotak.length} kotak`);
    let puncak = -Infinity;
    for (const [x, y, z, sx, sy, sz] of m.kotak) {
      assert.ok(x - sx / 2 >= b.x0 - 1e-6 && x + sx / 2 <= b.x1 + 1e-6 && z - sz / 2 >= b.z0 - 1e-6 && z + sz / 2 <= b.z1 + 1e-6, "mahkota menjorok keluar jejak");
      assert.ok(sx > 2 && sz > 2, "mahkota terlalu kecil untuk terbaca");
      if (Math.abs(x - m.cx) < sx / 2 && Math.abs(z - m.cz) < sz / 2) puncak = Math.max(puncak, y + sy / 2);
    }
    assert.ok(Math.abs(puncak - (m.dasar + b.mahkota)) < 1e-6, `puncak di tengah ${puncak} bukan ${m.dasar + b.mahkota}`);
    // kotak mahkota paling bawah menumpu badan: tidak melayang
    assert.ok(m.kotak.some(([, y, , , sy]) => Math.abs(y - sy / 2 - m.dasar) < 1e-6), "mahkota melayang");
    for (const [x, y, z, sx, sy, sz] of m.batang) {
      assert.ok(Math.abs(x - m.cx) < 1e-6 && Math.abs(z - m.cz) < 1e-6, "antena tidak di tengah");
      assert.ok(Math.abs(y - sy / 2 - (m.dasar + b.mahkota)) < 1e-6, "antena tidak menumpu puncak mahkota");
      assert.ok(sy >= 3 && sy <= 12 && sx < 0.6 && sz < 0.6, `antena ${sx}x${sy}x${sz}`);
    }
    const lebar = Math.max(...m.kotak.map(([, , , sx]) => sx)) / (b.x1 - b.x0);
    const tanda = `${m.kotak.length}|${Math.round(lebar * 20) / 20}|${m.batang.length}`;
    bentuk.set(tanda, (bentuk.get(tanda) ?? 0) + 1);
  }
  assert.ok(bentuk.size >= 4, `hanya ${bentuk.size} bentuk: ${[...bentuk.keys()]}`);
  for (const [tanda, n] of bentuk) assert.ok(n / menara.length > 0.08, `bentuk ${tanda} hanya ${n} dari ${menara.length}`);
  assert.ok([...bentuk.keys()].some((t) => t.startsWith("2|")), "tidak ada mahkota bertingkat");
  assert.ok([...bentuk.keys()].some((t) => t.endsWith("|1")), "tidak ada menara berantena");
});
