// Sungai dan kanal tanpa artefak (9 Des 2026): kanal kampus sebagai pita menerus dengan tanggul di kedua ujung, pegangan
// jembatan miring menerus, sungai kota berpita miter dan menerus sampai kabut, dan alat ukur piksel yang dipakai
// scripts/uji-artefak.mjs (dites dengan gambar sintetis yang sengaja rusak).
// Sumber masalah: tiap segmen air kanal berupa kotak 2 m yang diputar, sudutnya menjorok di sambungan dan tampil sebagai
// bintik dan garis tinta di air; tepiannya kotak 1 m yang melangkah (bergerigi); air berhenti begitu saja di tepi podium;
// sungai kota memakai satu segi empat per ruas 20 m tanpa sambungan (celah berbentuk baji dan garis tipis di air).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { susunLantai, kanalLajur, KANAL, AIR, PODIUM, kanalZ, LEMBAH, JEMBATAN } from "../components/stasiun/lantai.js";
import { geometriPita } from "../components/stasiun/adegan.js";
import { tepiPita } from "../components/stasiun/kota3d.js";
import { buatTata, SUNGAI, SUNGAI_LUAS, sungaiX } from "../components/stasiun/kotaTata.js";
import { nodaDalamAir, peralihanTinta, bintikDekatAir } from "../scripts/lib/piksel.mjs";

const BENDA = susunLantai();

test("kanal: air satu pita menerus dari tanggul ke tanggul, tanpa kotak air yang diputar", () => {
  const air = BENDA.filter((o) => o.bahan === "lampu" && o.bentuk === "pita");
  assert.equal(air.length, 1, "air = satu pita");
  assert.equal(BENDA.filter((o) => o.bahan === "lampu" && o.bentuk === "kotak" && Math.abs(o.m[13] - AIR.y) < 0.05).length, 0, "tidak ada lagi kotak air per segmen");
  const { titik } = air[0].lajur[0];
  const [x0, x1] = [titik[0][0][0], titik.at(-1)[0][0]];
  assert.ok(Math.abs(x0 - (PODIUM.x0 + KANAL.tanggul.tebal)) < 1e-9 && Math.abs(x1 - (PODIUM.x1 - KANAL.tanggul.tebal)) < 1e-9, "air bertemu tanggul");
  for (let i = 0; i + 1 < titik.length; i++) {
    const dx = titik[i + 1][0][0] - titik[i][0][0];
    assert.ok(dx > 0 && dx <= KANAL.langkah + 1e-9, `celah antar ruas air di ${titik[i][0][0]}: ${dx}`);
  }
  for (const [kiri, kanan] of titik) {
    assert.ok(Math.abs(kanan[2] - kiri[2] - AIR.lebar) < 1e-9, "lebar air tetap");
    assert.ok(Math.abs((kiri[2] + kanan[2]) / 2 - kanalZ(kiri[0])) < 1e-9, "air mengikuti sumbu kanal");
  }
});

test("kanal: tepian menempel pada tepi air dan tanggul menutup kedua ujung selebar kanal", () => {
  const { air, tepi } = kanalLajur();
  assert.equal(tepi.length, 6, "dua sisi x (atas, muka dalam, muka luar)");
  for (let k = 0; k < air[0].titik.length; k++) {
    const [kiri, kanan] = air[0].titik[k];
    // muka dalam tepian dua sisi sejajar tepi air
    const dalam = tepi.filter((l) => l.hadap[2] !== 0 && Math.abs(l.titik[k][0][2] - kiri[2]) < 1e-9 || Math.abs(l.titik[k][0][2] - kanan[2]) < 1e-9);
    assert.ok(dalam.length >= 2, `tepian tidak menempel di x=${kiri[0]}`);
  }
  const tanggul = BENDA.filter((o) => o.kel?.startsWith("tanggul-kanal"));
  assert.equal(tanggul.length, 2);
  for (const o of tanggul) {
    const [x, , z] = [o.m[12], o.m[13], o.m[14]];
    assert.ok(x - o.ukuran[0] / 2 >= PODIUM.x0 - 1e-9 && x + o.ukuran[0] / 2 <= PODIUM.x1 + 1e-9, "tanggul di dalam podium");
    assert.ok(o.ukuran[2] >= AIR.lebar + 2 * KANAL.tepi, "tanggul selebar kanal dan tepiannya");
    assert.ok(Math.abs(z - kanalZ(x)) < 1e-9);
  }
});

test("pita menerus: dua segi empat berurutan berbagi tepi, normal menghadap sisi depan", () => {
  const { air, tepi } = kanalLajur();
  for (const l of [...air, ...tepi]) {
    const g = geometriPita([l]);
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const n = l.titik.length - 1;
    assert.equal(pos.count, n * 6);
    // normal tiap simpul menghadap `hadap`
    for (let i = 0; i < nor.count; i++) assert.ok(nor.getX(i) * l.hadap[0] + nor.getY(i) * l.hadap[1] + nor.getZ(i) * l.hadap[2] > 0.95); // muka tegak ikut kelokan kanal, jadi sedikit miring dari sumbu z
    // segi empat berurutan berbagi tepat dua simpul (satu tepi): tanpa celah dan tanpa tumpang tindih
    const kunci = (i) => [pos.getX(i), pos.getY(i), pos.getZ(i)].map((v) => v.toFixed(6)).join(",");
    const simpul = (q) => new Set([...Array(6).keys()].map((k) => kunci(q * 6 + k)));
    for (let q = 0; q + 1 < n; q++) {
      const [a, b] = [simpul(q), simpul(q + 1)];
      assert.equal([...a].filter((s) => b.has(s)).length, 2, `ruas ${q} dan ${q + 1} tidak berbagi satu tepi`);
    }
  }
});

test("pita kota: sambungan miter, tepi luar dan dalam bertemu tepat di tiap titik belokan", () => {
  const titik = [[0, 0], [20, 0], [40, 10], [50, 30]];
  const lebar = 10;
  const t = tepiPita(titik, lebar);
  const arah = (a, b) => {
    const d = [b[0] - a[0], b[1] - a[1]];
    const j = Math.hypot(...d);
    return [-d[1] / j, d[0] / j];
  };
  // di tiap titik dalam, jarak ke garis tepi kedua ruas yang bertemu = setengah lebar tepat (tidak celah, tidak tumpang tindih)
  for (let i = 1; i + 1 < titik.length; i++)
    for (const n of [arah(titik[i - 1], titik[i]), arah(titik[i], titik[i + 1])]) assert.ok(Math.abs(t[i][0] * n[0] + t[i][1] * n[1] - lebar / 2) < 1e-9, `titik ${i}`);
  // ujung dan ruas lurus tunggal tetap tegak lurus seperti dulu
  assert.deepEqual(tepiPita([[0, 0], [10, 0]], 6).map((v) => v.map((x) => +x.toFixed(9))), [[0, 3], [0, 3]]);
  // belokan sangat tajam dijepit, tidak menusuk
  const tajam = tepiPita([[0, 0], [10, 0], [0.01, 0.2]], 10);
  assert.ok(Math.hypot(...tajam[1]) <= 3 * 5 + 1e-9);
});

test("sungai kota menerus sampai kabut, data tata kota tidak berubah", () => {
  const tata = buatTata();
  assert.equal(tata.sungai.titik.length, (SUNGAI.z1 - SUNGAI.z0) / 20 + 1, "tata kota tetap memakai rentang -700..1000");
  const L = tata.sungaiLuas;
  assert.ok(L[0][1] <= SUNGAI_LUAS.z0 + 1 && L.at(-1)[1] >= SUNGAI_LUAS.z1 - 1);
  assert.ok(L[0][1] < -3000 && L.at(-1)[1] > 3000, "melewati jarak kabut penuh (2800 m)");
  for (let i = 0; i + 1 < L.length; i++) assert.ok(L[i + 1][1] > L[i][1] && L[i + 1][1] - L[i][1] <= 100 + 1e-9, "tanpa celah antar titik");
  for (const [x, z] of L) assert.ok(Math.abs(x - sungaiX(z)) < 1e-9);
  // pohon pinggiran (digeser sampai 20 m dari titik calonnya) tidak berdiri di dalam air perpanjangan sungai
  for (const [x, z] of tata.pohon) if (z < SUNGAI.z0 || z > SUNGAI.z1) assert.ok(Math.abs(x - sungaiX(z)) >= SUNGAI.lebar / 2, `pohon di dalam air (${x}, ${z})`);
});

test("jembatan: satu pegangan miring menerus per sisi menyentuh ujung tiang, bukan balok per undakan", () => {
  for (const J of JEMBATAN) {
    const jemb = BENDA.filter((o) => o.kel?.startsWith("jembatan") && Math.abs(o.m[12] - (J.x - J.lebar / 2 + 0.04)) < 1e-6 || o.kel?.startsWith("jembatan") && Math.abs(o.m[12] - (J.x + J.lebar / 2 - 0.04)) < 1e-6);
    const pegangan = jemb.filter((o) => o.ukuran[0] === 0.06 && o.ukuran[1] === 0.06);
    assert.equal(pegangan.length, 2, `jembatan di x=${J.x}: dua pegangan`);
    const dy = J.yUtara - J.ySelatan;
    for (const o of pegangan) {
      assert.ok(Math.abs(o.ukuran[2] - Math.hypot(LEMBAH.selatan - LEMBAH.utara, dy)) < 1e-9, "sepanjang jembatan");
      // sumbu panjang (kolom z matriks) naik ke utara bila teras utara lebih tinggi
      assert.ok(Math.abs(Math.abs(o.m[9]) - Math.abs(Math.sin(Math.atan2(dy, LEMBAH.selatan - LEMBAH.utara)))) < 1e-9);
    }
  }
});

// ---- Alat ukur piksel: tidak buta ---------------------------------------------------------------------------------
const gambar = (w, h, isi) => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [r, g, b] = isi(x, y);
      data.set([r, g, b, 255], (y * w + x) * 4);
    }
  return { data, width: w, height: h };
};
const AIR_PX = [156, 199, 230];
const TINTA = [42, 40, 54];
const TEPI = [246, 240, 226];

test("alat ukur: air bersih tanpa noda; bintik tinta dan garis terang di air terhitung", () => {
  assert.deepEqual(nodaDalamAir(gambar(80, 60, () => AIR_PX)), { gelap: 0, terang: 0, air: 4800, contoh: [] });
  const bintik = nodaDalamAir(gambar(80, 60, (x, y) => (x === 40 && y === 30 ? TINTA : AIR_PX)));
  assert.equal(bintik.gelap, 1);
  const garis = nodaDalamAir(gambar(80, 60, (x, y) => (y === 30 && x > 20 && x < 60 ? TEPI : AIR_PX)));
  assert.ok(garis.terang >= 30 && garis.gelap === 0, JSON.stringify(garis));
  // tepi air yang sah (garis tinta di perbatasan air dan tepian) tidak dihitung
  const tepian = nodaDalamAir(gambar(80, 60, (x) => (x < 40 ? AIR_PX : x === 40 ? TINTA : TEPI)));
  assert.deepEqual([tepian.gelap, tepian.terang], [0, 0]);
});

test("alat ukur: bintik tinta kecil di tepi air terhitung, garis tepian panjang dan benda jauh dari air tidak", () => {
  // 6 bintik 2x2 di sepanjang tepi air
  const bintik = gambar(120, 60, (x, y) => (y < 20 || (y >= 20 && y < 22 && x % 18 < 2 && x > 10) ? (y < 20 ? AIR_PX : TINTA) : y >= 20 && y < 24 ? TEPI : TEPI));
  assert.ok(bintikDekatAir(bintik).bintik >= 5, JSON.stringify(bintikDekatAir(bintik)));
  // satu garis tinta panjang di tepi air (tepian sah): satu komponen, bukan bintik
  const garis = gambar(120, 60, (x, y) => (y < 20 ? AIR_PX : y === 20 ? TINTA : TEPI));
  assert.equal(bintikDekatAir(garis).bintik, 0);
  // bintik yang jauh dari air bukan urusan alat ini
  const jauh = gambar(120, 60, (x, y) => (y < 20 ? AIR_PX : x > 50 && x < 53 && y > 45 && y < 48 ? TINTA : TEPI));
  assert.equal(bintikDekatAir(jauh).bintik, 0);
});

test("alat ukur: garis tinta bertangga hampir tanpa piksel peralihan, garis halus punya banyak", () => {
  const keras = gambar(100, 60, (x, y) => (Math.abs(y - 30) <= 1 ? TINTA : TEPI));
  const halus = gambar(100, 60, (x, y) => {
    const d = Math.abs(y - 30);
    if (d <= 1) return TINTA;
    return d === 2 ? [140, 135, 140] : TEPI;
  });
  const [a, b] = [peralihanTinta(keras), peralihanTinta(halus)];
  assert.ok(a.nisbah < 0.05 && b.nisbah > 0.5, `${a.nisbah} lawan ${b.nisbah}`);
});

test("sumber: target normal disampel lebih besar dari layar, shader menimbang empat titik sub-piksel dekat garis, uji tersedia", () => {
  const adegan = readFileSync("components/stasiun/adegan.js", "utf8");
  assert.match(adegan, /const SS_TINTA = hpLemah \? 1 : hp \? 1\.5 : 2;/);
  assert.match(adegan, /let mutu = \{ skala: 1, tinta: SS_TINTA \};/);
  assert.match(adegan, /rtNormal\.setSize\(Math\.round\(pw \* mutu\.tinta\), Math\.round\(ph \* mutu\.tinta\)\)/);
  assert.match(adegan, /tebal \+ \.5 \* aa/);
  assert.match(adegan, /\.25 \* \(tepiDi\(vUv \+ vec2\(-o\.x, -o\.y\)/);
  assert.match(adegan, /aa: \{ value: SS_TINTA > 1 \? 1 : 0 \}/);
  // target normal tanpa filter linear: keputusan tepi tajam, kehalusan datang dari rata-rata sub-piksel
  assert.match(adegan, /new THREE\.WebGLRenderTarget\(1, 1, \{ minFilter: THREE\.NearestFilter, magFilter: THREE\.NearestFilter \}\)/);
});
