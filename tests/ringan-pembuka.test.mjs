// Susunan Ringan arah B dan pembuka kunjungan pertama (dipilih Farrez 3 Des 2026,
// _referensi/portofolio-arah/versi-ringan/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { susunProyek, namaKlien, tahunPendek } from "../components/ringan/susun.js";
import { JENIS_PROYEK, URUTAN_PROYEK, RINGAN } from "../content/ringan.js";
import { proyek } from "../content/proyek.js";
import { KLIEN } from "../content/klien.js";
import { tataCatatan, tumpang, jadwalSasaran, tinggiCatatan } from "../components/pembuka/tata.js";
import { SKENARIO, skenarioHalaman, tujuanHalaman } from "../components/pembuka/skenario.js";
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

const LAYAR = [
  { vw: 1440, vh: 900, saklar: { x: 826, y: 12, w: 166, h: 36 }, musik: { x: 20, y: 120, w: 50, h: 50 } },
  { vw: 1440, vh: 900, saklar: { x: 826, y: 12, w: 166, h: 36 }, musik: { x: 1370, y: 120, w: 50, h: 50 } },
  { vw: 870, vh: 900, saklar: { x: 470, y: 12, w: 160, h: 36 }, musik: { x: 800, y: 104, w: 50, h: 50 } },
  { vw: 390, vh: 844, saklar: { x: 160, y: 14, w: 130, h: 36 }, musik: { x: 328, y: 104, w: 50, h: 50 } },
  { vw: 320, vh: 640, saklar: { x: 120, y: 14, w: 120, h: 34 }, musik: { x: 262, y: 100, w: 46, h: 46 } },
];

const TEKS_SAKLAR = "Mode Ringan isinya sama, tanpa 3D. Bisa ganti lagi kapan saja, di sini.";
const TEKS_MUSIK = "Musiknya di sini. Putar atau jeda kapan saja.";
const tataBeranda = (l, lain = {}) =>
  tataCatatan({
    ...l,
    batasAtas: 60,
    sasaran: [
      { id: "saklar", kotak: l.saklar, judul: "Buru-buru?", teks: TEKS_SAKLAR },
      { id: "musik", kotak: l.musik, teks: TEKS_MUSIK },
    ],
    ...lain,
  });

// Semua kotak yang tidak boleh saling timpa: sasaran, blok tengah, dan semua catatan.
function periksaTata(t, l, sasaran, tengah, label) {
  const catatan = Object.entries(t.catatan).map(([id, c]) => ({ id, x: c.x, y: c.y, w: c.lebar, h: c.tinggi }));
  for (const [i, a] of catatan.entries()) {
    assert.ok(a.x >= 0 && a.x + a.w <= l.vw, `${a.id} keluar layar mendatar ${label}`);
    assert.ok(a.y >= 60 && a.y + a.h <= l.vh, `${a.id} keluar layar tegak ${label}`);
    for (const b of catatan.slice(i + 1)) assert.ok(!tumpang(a, b, 0), `${a.id} menimpa ${b.id} ${label}`);
    for (const s of sasaran) assert.ok(!tumpang(a, s, 0), `${a.id} menimpa sasaran ${label}`);
    if (tengah) assert.ok(!tumpang(a, tengah, 0), `${a.id} menimpa blok tengah ${label}`);
  }
}

test("catatan beranda Imersif tidak saling menimpa, tidak menimpa sasaran atau blok tengah, dan tetap di layar", () => {
  for (const l of LAYAR) {
    // Sesuai pembuka.css: di tengah (54%) pada layar lebar, menempel ke bawah pada layar sempit;
    // tanpa subjudul (lebih pendek) pada layar di bawah 672 px.
    const tinggi = l.vh < 672 ? 244 : 300;
    const tengah = { x: l.vw / 2 - 150, y: l.vw < 720 ? l.vh - 20 - tinggi : l.vh * 0.54 - tinggi / 2, w: 300, h: tinggi };
    const t = tataBeranda(l, { tengah, tetikus: { x: l.vw / 2 - 12, y: tengah.y + 200, w: 24, h: 38 } });
    assert.deepEqual(Object.keys(t.catatan), ["saklar", "musik"]);
    periksaTata(t, l, [l.saklar, l.musik], tengah, `${l.vw}x${l.vh} musik ${l.musik.x}`);
  }
});

test("catatan Ringan (empat sasaran, tanpa blok tengah) tidak saling menimpa di desktop dan HP", () => {
  for (const l of [LAYAR[0], LAYAR[3]]) {
    const kerja = { x: 128, y: l.vh * 0.62, w: 140, h: 44 };
    const surel = { x: l.vw < 720 ? 190 : 300, y: l.vh * 0.62, w: 180, h: 44 };
    const sasaran = [
      { id: "kerja", kotak: kerja, teks: "Semua proyek, satu baris per proyek. Arahkan kursor untuk melihat gambarnya." },
      { id: "surel", kotak: surel, teks: "Klik untuk menyalin email saya." },
      { id: "saklar", kotak: l.saklar, judul: "Mau versi 3D?", teks: "Pindah ke Imersif di sini, kapan saja." },
      { id: "musik", kotak: { x: 20, y: l.vh - 80, w: 50, h: 50 }, teks: TEKS_MUSIK },
    ];
    const t = tataCatatan({ vw: l.vw, vh: l.vh, batasAtas: 60, sasaran });
    assert.equal(Object.keys(t.catatan).length, 4);
    periksaTata(t, l, sasaran.map((x) => x.kotak), null, `ringan ${l.vw}`);
  }
});

test("sasaran yang tidak ada di layar dilewati, bukan digambar di tempat kosong", () => {
  const t = tataCatatan({ vw: 1440, vh: 900, sasaran: [] });
  assert.deepEqual(t.coret, []);
  assert.deepEqual(t.catatan, {});
});

test("tiap coretan punya tiga varian berbeda (getar kapur) yang sama tiap kali dihitung", () => {
  const l = LAYAR[0];
  const a = tataBeranda(l, { tetikus: { x: 708, y: 600, w: 24, h: 38 } });
  const b = tataBeranda(l, { tetikus: { x: 708, y: 600, w: 24, h: 38 } });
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
    const t = tataBeranda(LAYAR[3], { tetikus: { x: 183, y: 560, w: 24, h: 38 }, sentuh });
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

test("jadwal: tiap sasaran berurutan, panah setelah lingkarannya, catatan setelah panah mulai, getar setelah garis terakhir", () => {
  for (let i = 0; i < 4; i++) {
    const j = jadwalSasaran(i);
    assert.ok(j.panah.t >= j.lingkar.t + j.lingkar.d);
    assert.ok(j.kepala.t >= j.panah.t + j.panah.d);
    assert.ok(j.catatan > j.lingkar.t);
    if (i) assert.ok(j.lingkar.t > jadwalSasaran(i - 1).lingkar.t);
  }
  assert.ok(tataBeranda(LAYAR[0]).getar >= jadwalSasaran(1).kepala.t + jadwalSasaran(1).kepala.d);
});

test("perkiraan tinggi catatan naik dengan panjang teks dan judul", () => {
  assert.ok(tinggiCatatan("a b c", 240) < tinggiCatatan(TEKS_SAKLAR, 240));
  assert.ok(tinggiCatatan(TEKS_SAKLAR, 240, "Judul") > tinggiCatatan(TEKS_SAKLAR, 240));
});

test("skenario per bagian: sasaran dan label dua bahasa, id unik, otomatis hanya pembuka beranda dan rak arsip", () => {
  assert.equal(new Set(SKENARIO.map((x) => x.id)).size, SKENARIO.length);
  for (const sk of SKENARIO) {
    assert.ok(sk.sasaran.length > 0 && sk.seksi && sk.label.id && sk.label.en, sk.id);
    for (const x of sk.sasaran) assert.ok(x.teks.id && x.teks.en && x.cari, `${sk.id}/${x.id}`);
  }
  assert.deepEqual(SKENARIO.filter((x) => x.otomatis).map((x) => x.id), ["beranda-imersif", "arsip-rak-imersif", "arsip-rak-ringan"]);
  const id = (j, m) => skenarioHalaman(j, m).map((x) => x.id);
  assert.deepEqual(id("/", "imersif"), ["beranda-imersif", "imersif-kontak"]);
  assert.deepEqual(id("/", "ringan"), ["ringan-atas", "ringan-kerja", "ringan-kontak"]);
  assert.deepEqual(id("/arsip/cd", "imersif"), ["imersif-kontak", "arsip-rak-imersif"]);
  assert.deepEqual(id("/proyek/jeda", "ringan"), []);
  assert.deepEqual(tujuanHalaman("/", "ringan"), { proyek: "#kerja", kontak: "#kontak-ringan" });
  assert.equal(tujuanHalaman("/proyek/jeda", "ringan"), null);
});

test("tombol ?: bagian berpetunjuk berdenyut dan memutar petunjuknya di tempat; bagian lain membuka pilihan tujuan", () => {
  assert.match(baca("app/[locale]/layout.jsx"), /<Pembuka \/>/);
  assert.doesNotMatch(baca("app/[locale]/page.jsx"), /Pembuka/);
  const pb = baca("components/pembuka/Pembuka.jsx");
  assert.match(pb, /const x = daftar\.find\(\(c\) => c\.id === e\.detail\?\.id\);\s*if \(x\) tampilkan\(x\);/);
  assert.doesNotMatch(pb, /scrollIntoView/, "petunjuk tidak boleh menggulir sendiri");
  const tb = baca("components/pembuka/TombolBantuan.jsx");
  assert.match(tb, /if \(aktif\) return window\.dispatchEvent\(new CustomEvent\("petunjuk:buka", \{ detail: \{ id: aktif \} \}\)\);\s*setMenu\(\(m\) => !m\);/);
  assert.match(tb, /data-ada=\{aktif \? "" : undefined\}/);
  assert.match(tb, /Bingung\? Petunjuknya di sini\./);
  // Colekan tiap kali kembali ke puncak, bukan sekali saja.
  assert.doesNotMatch(tb, /KUNCI_COLEK/);
  assert.match(tb, /turun = false;/);
  const css = baca("components/pembuka/pembuka.css");
  assert.match(css, /\.tombol-bantuan\[data-ada\]::after \{[^}]*animation: bantuan-denyut 2\.6s/s);
  assert.match(baca("components/bilah/Bilah.jsx"), /<TombolBantuan \/>/);
});

test("ajakan kontak berkapur ada di penutup Ringan dan di kontak Imersif", () => {
  const r = baca("components/ringan/Ringan.jsx");
  assert.match(r, /<Senyum /);
  assert.match(r, /<PanahCoret /);
  assert.match(r, /<LingkarCoret /);
  assert.ok(RINGAN.ajak.id && RINGAN.ajak.en);
  const c = baca("components/contact/Contact.jsx");
  assert.match(c, /<Senyum /);
  assert.match(c, /<LingkarCoret benih=\{i \+ 1\}/);
});

test("musik: mulai di interaksi pertama, kecuali pengunjung pernah menjeda lewat tombol", () => {
  const src = baca("components/musik/PemutarMusik.jsx");
  assert.match(src, /if \(pilihan === "jeda"\) return;/);
  assert.match(src, /return mulaiSaatGestur\(window, coba, /);
  assert.match(baca("components/musik/mulai.js"), /GESTUR = \["pointerdown", "touchend", "click", "keydown"\];/);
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
