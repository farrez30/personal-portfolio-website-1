// Susunan Ringan arah B dan pembuka kunjungan pertama (dipilih Farrez 3 Des 2026,
// _referensi/portofolio-arah/versi-ringan/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { susunProyek, namaKlien, tahunPendek } from "../components/ringan/susun.js";
import { JENIS_PROYEK, URUTAN_PROYEK, RINGAN } from "../content/ringan.js";
import { proyek } from "../content/proyek.js";
import { KLIEN } from "../content/klien.js";
import { tataPembuka, tumpang, JADWAL } from "../components/pembuka/tata.js";
import { acak, lingkar, panah, kapsul, VARIAN } from "../components/pembuka/coretan.js";
import { pilihModeAwal } from "../components/mode/pilihMode.js";

const baca = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("tiap proyek punya label jenis dua bahasa, dan urutannya memuat semua proyek", () => {
  for (const p of proyek) {
    assert.ok(JENIS_PROYEK[p.slug], `label jenis ${p.slug}`);
    assert.ok(JENIS_PROYEK[p.slug].id && JENIS_PROYEK[p.slug].en, p.slug);
  }
  const urut = susunProyek(proyek).map((p) => p.slug);
  assert.deepEqual(urut, URUTAN_PROYEK.filter((s) => proyek.some((p) => p.slug === s)));
  assert.equal(urut[0], "erp-software-house");
});

test("proyek baru dari CMS tanpa label tetap tampil, di akhir", () => {
  const baru = { slug: "baru", periode: "2027" };
  const urut = susunProyek([baru, ...proyek]);
  assert.equal(urut.at(-1).slug, "baru");
  assert.equal(urut.length, proyek.length + 1);
});

test("nama klien: tanpa kelompok pribadi, nama besar di depan, tanpa ganda", () => {
  const nama = namaKlien(KLIEN);
  assert.deepEqual(nama.slice(0, 3), ["BNI", "Asuransi Jasindo", "Sanden Intercool Indonesia"]);
  const pribadi = KLIEN.filter((k) => k.kelompok === "pribadi").map((k) => k.nama);
  for (const n of pribadi) assert.ok(!nama.includes(n), n);
  assert.equal(new Set(nama).size, nama.length);
});

test("tahun rentang dipendekkan, tahun tunggal tetap", () => {
  assert.equal(tahunPendek("2023 – 2026"), "2023–26");
  assert.equal(tahunPendek("2026"), "2026");
  assert.equal(tahunPendek(undefined), "");
});

test("teks Ringan lengkap dalam dua bahasa", () => {
  for (const [k, v] of Object.entries(RINGAN)) assert.ok(v.id && v.en, k);
});

test("beranda: susunan Ringan dan cerita Imersif dipilih lewat html[data-mode]", () => {
  const css = baca("components/ringan/ringan.css");
  assert.match(css, /html\[data-mode="imersif"\] \.ringan,\s*html:not\(\[data-mode="imersif"\]\) \.hanya-imersif \{\s*display: none;/);
  const tirai = baca("components/dunia/TiraiDunia.jsx");
  assert.match(tirai, /document\.documentElement\.setAttribute\("data-mode",m\)/);
  assert.match(baca("components/mode/ModeProvider.jsx"), /document\.documentElement\.dataset\.mode = mode/);
});

test("skrip tirai memilih mode yang sama dengan ModeProvider", () => {
  // Skrip dirakit dari pilihModeAwal.toString(); jalankan versi rakitannya di lingkungan palsu.
  const src = baca("components/dunia/TiraiDunia.jsx");
  assert.match(src, /var m=\(\$\{pilihModeAwal\.toString\(\)\}\)\(s,env\)/);
  assert.equal(pilihModeAwal(null, { webgl2: true }), "imersif");
  assert.equal(pilihModeAwal(null, { webgl2: true, kurangiGerak: true }), "ringan");
});

// Kotak catatan menurut tata (tinggi perkiraan sama dengan yang dipakai tata).
const kotak = (c, h) => ({ x: c.x, y: c.y, w: c.lebar, h });

const LAYAR = [
  // desktop, cakram musik kiri (letak saat ini di Imersif) dan kanan
  { vw: 1440, vh: 900, saklar: { x: 826, y: 12, w: 166, h: 36 }, musik: { x: 20, y: 120, w: 50, h: 50 } },
  { vw: 1440, vh: 900, saklar: { x: 826, y: 12, w: 166, h: 36 }, musik: { x: 1370, y: 120, w: 50, h: 50 } },
  { vw: 870, vh: 900, saklar: { x: 470, y: 12, w: 160, h: 36 }, musik: { x: 800, y: 104, w: 50, h: 50 } },
  // HP
  { vw: 390, vh: 844, saklar: { x: 160, y: 14, w: 130, h: 36 }, musik: { x: 328, y: 104, w: 50, h: 50 } },
  { vw: 320, vh: 640, saklar: { x: 120, y: 14, w: 120, h: 34 }, musik: { x: 262, y: 100, w: 46, h: 46 } },
];

test("catatan pembuka tidak saling menimpa, tidak menimpa tombol musik, dan tetap di layar", () => {
  for (const l of LAYAR) {
    const t = tataPembuka({ ...l, tetikus: { x: l.vw / 2 - 12, y: l.vh * 0.7, w: 24, h: 38 } });
    const s = kotak(t.catatan.saklar, 92);
    const m = kotak(t.catatan.musik, 44);
    const label = `${l.vw}x${l.vh} musik ${l.musik.x}`;
    assert.ok(!tumpang(s, m, 0), `saklar menimpa musik ${label}`);
    assert.ok(!tumpang(s, l.musik, 0), `catatan saklar menimpa cakram ${label}`);
    assert.ok(!tumpang(m, l.musik, 0), `catatan musik menimpa cakram ${label}`);
    for (const c of [s, m]) {
      assert.ok(c.x >= 0 && c.x + c.w <= l.vw, `keluar layar mendatar ${label}`);
      assert.ok(c.y > l.saklar.y + l.saklar.h && c.y + c.h < l.vh, `keluar layar tegak ${label}`);
    }
  }
});

test("tiap coretan punya tiga varian berbeda (getar kapur) yang sama tiap kali dihitung", () => {
  const l = LAYAR[0];
  const a = tataPembuka({ ...l, tetikus: { x: 708, y: 600, w: 24, h: 38 } });
  const b = tataPembuka({ ...l, tetikus: { x: 708, y: 600, w: 24, h: 38 } });
  assert.deepEqual(a.coret, b.coret);
  assert.deepEqual(a.coret.map((c) => c.id), ["tetikus", "gulirPanah", "gulirKepala", "saklarLingkar", "saklarPanah", "saklarKepala", "musikLingkar", "musikPanah", "musikKepala"]);
  for (const c of a.coret) {
    assert.equal(c.varian.length, VARIAN);
    assert.equal(new Set(c.varian).size, VARIAN, `${c.id} variannya kembar`);
    for (const d of c.varian) assert.doesNotMatch(d, /NaN|undefined/, c.id);
  }
});

test("panah turun sendiri di bawah tetikus (atau ponsel di layar sentuh), menunjuk arah gulir", () => {
  for (const sentuh of [false, true]) {
    const t = tataPembuka({ ...LAYAR[3], tetikus: { x: 183, y: 560, w: 24, h: 38 }, sentuh });
    const batang = t.coret.find((c) => c.id === "gulirPanah").varian[0];
    const [, , y0] = batang.match(/^M([\d.]+) ([\d.]+)/).map(Number);
    const ujung = t.coret.find((c) => c.id === "gulirKepala").varian[0].match(/L([\d.]+) ([\d.]+)/).slice(1).map(Number);
    assert.ok(y0 >= 560 + 38, "panah mulai di bawah ikon");
    assert.ok(ujung[1] > y0 + 30, "panah mengarah ke bawah");
    assert.equal(t.sentuh, sentuh);
  }
});

test("coretan: acak berbenih tetap, lingkaran menutup lebih dari satu putaran, panah sampai sasaran", () => {
  const r1 = acak(7);
  const r2 = acak(7);
  assert.equal(r1(), r2());
  const d = lingkar({ x: 0, y: 0, w: 100, h: 40 }, 3);
  assert.match(d, /^M[\d.-]+ [\d.-]+( C[\d. -]+)+$/);
  const p = panah([0, 0], [100, 50], 5);
  assert.match(p.kepala, / L100 50 /);
  assert.ok(kapsul({ x: 0, y: 0, w: 24, h: 38 }, 1).startsWith("M"));
});

test("jadwal: garis panah digambar setelah lingkarannya, getar setelah garis terakhir", () => {
  assert.ok(JADWAL.saklarPanah.t >= JADWAL.saklarLingkar.t + JADWAL.saklarLingkar.d * 0.9);
  assert.ok(JADWAL.musikPanah.t >= JADWAL.musikLingkar.t + JADWAL.musikLingkar.d * 0.9);
  const akhir = Math.max(...Object.values(JADWAL).filter((v) => typeof v === "object").map((v) => v.t + v.d));
  assert.ok(JADWAL.getar >= akhir, "getar mulai sebelum semua garis selesai");
});

test("pembuka: sekali saja, hanya Imersif otomatis, menunggu dunia siap, panel musik dikecilkan dulu", () => {
  const src = baca("components/pembuka/Pembuka.jsx");
  assert.match(src, /if \(simpan\.mode \|\| simpan\.lihat \|\| \/uji-\/\.test\(location\.search\) \|\| scrollY > 40\) return;/);
  assert.match(src, /\.stasiun\[data-siap\]/);
  assert.match(src, /localStorage\.setItem\(KUNCI, "1"\)/);
  assert.match(src, /new CustomEvent\("musik:lipat"\)/);
  assert.match(baca("app/[locale]/page.jsx"), /<Pembuka \/>/);
});

test("musik: mulai di interaksi pertama, kecuali pengunjung pernah menjeda lewat tombol", () => {
  const src = baca("components/musik/PemutarMusik.jsx");
  assert.match(src, /if \(pilihan === "jeda"\) return;/);
  assert.match(src, /const jenis = \["pointerdown", "keydown", "touchend"\];/);
  assert.match(src, /e\.target\?\.closest\?\.\("\.vinyl-player, \.vinyl-reopen"\)/);
  assert.match(src, /onClick=\{jalan \? jedaPengguna : putarPengguna\}/);
  // Peredaman explainer memakai jeda(), bukan jedaPengguna, jadi tidak tersimpan sebagai pilihan.
  assert.match(src, /localStorage\.setItem\("musik", "jeda"\);\s*\} catch \{\}\s*jeda\(\);/);
  assert.match(src, /window\.addEventListener\("musik:lipat", kecilkan\)/);
});

test("gerak: masuk layar pertama tanpa JS, gerak dikurangi tetap memudar, bukan mati", () => {
  const css = baca("components/ringan/ringan.css");
  assert.match(css, /\.ringan-judul \{\s*animation: ringan-singkap 900ms/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*html \.ringan \.ringan-peran,/);
  assert.match(css, /animation-name: ringan-pudar !important;/);
  const pb = baca("components/pembuka/pembuka.css");
  assert.match(pb, /html\[data-pembuka\] \.gerbang__tempel > \.wadah \{\s*opacity: 0;/);
});

test("tirai pembuka: hanya backdrop-filter baku, tanpa pasangan -webkit- yang membuatnya dibuang minifier", () => {
  const css = baca("components/pembuka/pembuka.css");
  const awal = css.indexOf(".pembuka-tirai {");
  const tirai = css.slice(awal, css.indexOf("}", awal));
  assert.match(tirai, /\n  backdrop-filter: blur\(9px\)/);
  assert.doesNotMatch(tirai, /-webkit-backdrop-filter/);
});
