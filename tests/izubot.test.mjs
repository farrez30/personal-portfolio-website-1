// Izubot, maskot robot kapur (ADR 0057, 0061): kapan ia keluar, pustaka aktivitasnya, dan janji aksesibilitasnya.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buatStatus, JEDA_SAPA, LAMA_SAPA } from "../components/izubot/status.js";
import { buatGerak } from "../components/izubot/pegas.js";
import { AKTIVITAS, KELUARGA } from "../components/izubot/aktivitas.js";
import { tokoh, TINTA, KRIM, KAPUR, DAFTAR_EKSPRESI } from "../components/izubot/gambar.js";
import { urai, buatPenjatah } from "../components/izubot/tempel.js";

const baca = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const jalankan = (s, sampai) => {
  const kejadian = [];
  for (let t = 1; t <= sampai; t++) {
    const k = s.detik(t);
    if (k) kejadian.push([t, k]);
  }
  return kejadian;
};

test("status: satu sapaan per kunjungan, lalu pulang sendiri kalau tidak disentuh", () => {
  const s = buatStatus();
  assert.equal(s.keadaan, "peluncur");
  assert.deepEqual(jalankan(s, 300), [[JEDA_SAPA, "sapa"], [JEDA_SAPA + LAMA_SAPA, "pulang"]]);
  assert.equal(s.keadaan, "peluncur");
});

test("status: disentuh saat menyapa, Izubot tetap di luar", () => {
  const s = buatStatus();
  s.detik(JEDA_SAPA);
  s.sentuh();
  assert.deepEqual(jalankan(s, 300), []);
  assert.equal(s.keadaan, "keluar");
});

test("status: sudah pernah ditutup atau sudah menyapa di kunjungan ini, tidak menyapa lagi", () => {
  assert.deepEqual(jalankan(buatStatus({ ditutup: true }), 600), []);
  assert.deepEqual(jalankan(buatStatus({ sudahDisapa: true }), 600), []);
});

test("status: dipanggil keluar dan tetap di luar; tutup kembali ke peluncur dan diingat", () => {
  const s = buatStatus();
  s.panggil();
  assert.equal(s.keadaan, "keluar");
  assert.deepEqual(jalankan(s, 60), [], "saat dipanggil tidak ada sapaan atau pulang otomatis");
  s.tutup();
  assert.equal(s.keadaan, "peluncur");
  assert.equal(s.ditutup, true);
  assert.deepEqual(jalankan(s, 600), []);
});

test("pustaka: banyak variasi tidur dan keluarga, tiap aktivitas punya label dan pose", () => {
  assert.ok(KELUARGA.tidur.length >= 10, `variasi tidur ${KELUARGA.tidur.length}`);
  assert.ok(Object.keys(AKTIVITAS).length >= 60);
  for (const kel of ["baca", "ketik", "hp", "regang"]) assert.ok(KELUARGA[kel].length >= 3, `keluarga ${kel}`);
  for (const [k, a] of Object.entries(AKTIVITAS)) {
    assert.equal(typeof a.label, "string", k);
    assert.equal(typeof a.pose, "function", k);
    if (a.ekspresi) assert.ok(DAFTAR_EKSPRESI.includes(a.ekspresi), `${k}: ekspresi ${a.ekspresi}`);
  }
});

test("pustaka: tiap aktivitas tergambar utuh sepanjang durasinya (tanpa NaN atau undefined)", () => {
  for (const k of Object.keys(AKTIVITAS)) {
    const g = buatGerak({ acak: false });
    g.ke(k);
    const durasi = AKTIVITAS[k].durasi ?? 6;
    for (let f = 0; f < durasi * 60; f++) {
      for (let i = 0; i < 4; i++) g.maju(1 / 240);
      if (f % 6) continue;
      const p = g.pose();
      for (const e of DAFTAR_EKSPRESI.includes(p.ekspresi) ? [] : [p.ekspresi]) assert.fail(`${k}: ekspresi tak dikenal ${e}`);
      const s = tokoh("izubot1930", { ...p, t: g.waktu });
      assert.ok(!/NaN|undefined/.test(s), `${k} pada ${g.waktu.toFixed(2)} s: ${s.match(/.{40}(NaN|undefined).{10}/)?.[0]}`);
    }
  }
});

test("Auto: tidak mengulang aktivitas yang sama berturut-turut dan memakai banyak keluarga", () => {
  const g = buatGerak({ acak: true, benih: 11 });
  const urut = [];
  let lalu = "";
  for (let f = 0; f < 60 * 60 * 15; f++) {
    for (let i = 0; i < 4; i++) g.maju(1 / 240);
    const a = g.aksi === "idle" ? g.aktivitas : g.aksi;
    if (a !== lalu) urut.push((lalu = a));
  }
  const akt = urut.filter((a) => AKTIVITAS[a]);
  for (let i = 1; i < akt.length; i++) assert.notEqual(akt[i], akt[i - 1], `berulang: ${akt[i]}`);
  // keluarga yang sama tidak muncul lagi dalam empat pilihan berikutnya
  const kel = akt.map((a) => AKTIVITAS[a].keluarga ?? a);
  for (let i = 0; i < kel.length; i++) for (let j = i + 1; j < Math.min(kel.length, i + 4); j++) assert.notEqual(kel[i], kel[j], `keluarga ${kel[i]} terlalu cepat kembali`);
  assert.ok(new Set(kel).size >= 20, `keluarga terpakai ${new Set(kel).size}`);
});

test("versi tinta di latar krem: garis tinta, kepala terisi krem; versi kapur kepala terisi gelap", () => {
  const tinta = tokoh("izubot1930", { tKi: { x: 21, y: 80 }, tKa: { x: 79, y: 80 }, warna: TINTA });
  assert.ok(tinta.includes(`stroke="${TINTA}"`) && tinta.includes(`fill="${KRIM}"`));
  const kapur = tokoh("izubot1930", { tKi: { x: 21, y: 80 }, tKa: { x: 79, y: 80 } });
  assert.ok(kapur.includes(`stroke="${KAPUR}"`) && !kapur.includes(`fill="${KRIM}"`));
});

test("biaya gerak dan gambar per bingkai jauh di bawah 1 ms (Node, sebagai pagar)", () => {
  const g = buatGerak({ acak: true, benih: 3 });
  const n = 3600;
  const t0 = performance.now();
  for (let f = 0; f < n; f++) {
    for (let i = 0; i < 4; i++) g.maju(1 / 240);
    tokoh("izubot1930", { ...g.pose(), t: g.waktu, tBoil: g.waktu });
  }
  const ms = (performance.now() - t0) / n;
  assert.ok(ms < 0.5, `${ms.toFixed(3)} ms per bingkai`);
});

test("tempel: susunan memuat tag, nama atribut, dan letak teks; nilai berurutan dengan entitas dilepas", () => {
  const a = urai('<g opacity="1"><path d="M0 0" fill="none"/><text x="2">z &amp; Z</text></g>');
  assert.equal(a.tanda, "<g opacity><path d fill/><text x>#</text></g>");
  assert.deepEqual(a.nilai, ["1", "M0 0", "none", "2", "z & Z"]);
  // nilai berubah, susunan sama: cukup ganti atribut
  assert.equal(urai('<g opacity="0.5"><path d="M1 1" fill="red"/><text x="3">Z</text></g>').tanda, a.tanda);
  // atribut baru atau elemen baru: susunan berbeda, diurai ulang
  assert.notEqual(urai('<g opacity="1"><path d="M0 0" fill="none" stroke="red"/><text x="2">z</text></g>').tanda, a.tanda);
  assert.notEqual(urai('<g opacity="1"><path d="M0 0" fill="none"/></g>').tanda, a.tanda);
});

test("tempel: setiap gambar Izubot terurai utuh (tiap tag tertangkap, jumlah nilai sama dengan jumlah atribut dan teks)", () => {
  for (const k of Object.keys(AKTIVITAS)) {
    const g = buatGerak({ acak: false });
    g.ke(k);
    for (let f = 0; f < 120; f += 1) {
      for (let i = 0; i < 4; i++) g.maju(1 / 240);
      const s = tokoh("izubot1930", { ...g.pose(), t: g.waktu });
      const { tanda, nilai } = urai(s);
      assert.equal((tanda.match(/</g) ?? []).length, (s.match(/</g) ?? []).length, `${k}: tag terlewat`);
      assert.equal(nilai.length, (s.match(/="/g) ?? []).length + (tanda.match(/#/g) ?? []).length, k);
    }
  }
});

test("penjatah: perangkat cepat digambar tiap bingkai, HP lambat tiap bingkai kedua, lalu pulih", () => {
  const j = buatPenjatah();
  const putar = (ms, n) => {
    let digambar = 0;
    for (let i = 0; i < n; i++) if (j.boleh()) (digambar++, j.catat(ms));
    return digambar;
  };
  assert.equal(putar(0.3, 100), 100);
  assert.equal(j.hemat, false);
  // satu lonjakan (diurai ulang saat aktivitas berganti) tidak langsung memindah ke mode hemat
  j.catat(4);
  assert.equal(j.hemat, false);
  putar(0.3, 60);
  assert.equal(putar(2, 200) < 110, true, "biaya 2 ms: sekitar separuh bingkai");
  assert.equal(j.hemat, true);
  putar(0.3, 200);
  assert.equal(j.hemat, false);
  assert.equal(putar(0.3, 50), 50);
});

test("komponen: jeda gerak situs, gerak dikurangi, tombol 44 px, label dua bahasa, mesin dimuat belakangan", () => {
  const jsx = baca("components/izubot/Izubot.jsx");
  const css = baca("components/izubot/izubot.css");
  assert.match(jsx, /kendaliLab\.get\(\)\.jeda/, "berlangganan tombol jeda situs");
  assert.match(jsx, /if \(kurang \|\| jeda\)/, "gerak dikurangi atau jeda: satu pose diam, tanpa putaran");
  assert.match(jsx, /acak: !kurang/, "gerak dikurangi: tanpa aktivitas acak");
  assert.match(jsx, /import\("\.\/pegas\.js"\)/, "mesin pegas dimuat saat Izubot keluar, bukan di muatan awal");
  assert.doesNotMatch(jsx, /^import .*pegas/m);
  assert.match(jsx, /m\.tempel\(svg\.current, /, "gambar ditempel per atribut, bukan innerHTML tiap bingkai");
  assert.doesNotMatch(jsx, /innerHTML/);
  assert.match(jsx, /if \(sibuk \|\| jatah\.boleh\(\)\)/, "HP lambat: gambar dijatah, fisika tetap tiap bingkai");
  assert.match(jsx, /const sibuk = tr\.current \|\| pulang\.current \|\| sr\.fase !== "darat"/, "transisi, seret, dan pulang digambar tiap bingkai");
  assert.match(jsx, /localStorage, KUNCI_TUTUP/);
  assert.match(jsx, /sessionStorage, KUNCI_SAPA/);
  for (const kata of ["Panggil Izubot", "Call Izubot", "Sembunyikan Izubot", "Hide Izubot"]) assert.ok(jsx.includes(kata), kata);
  assert.equal((jsx.match(/<button/g) ?? []).length, (jsx.match(/type="button"/g) ?? []).length);
  assert.match(css, /\.maskot__peluncur \{[^}]*width: 2\.75rem/);
  assert.match(css, /\.maskot__tutup \{[^}]*width: 2\.75rem/);
  assert.match(css, /prefers-reduced-motion: reduce[\s\S]*maskot-muncul[\s\S]*from \{\s*opacity: 0;\s*\}/, "gerak dikurangi: hanya pudar");
  assert.match(css, /html\[data-pembuka\] \.maskot/, "tersembunyi selama layar pembuka");
  assert.match(jsx, /e\.key !== "Escape"[\s\S]*if \(obrolan\)[\s\S]*else tutup\(\)/, "Escape menutup obrolan dulu, lalu menyembunyikan Izubot");
  assert.match(jsx, /\.focus\(\)/, "fokus pindah ke tombol pengganti saat keadaan berganti");
  assert.match(jsx, /aria-expanded=\{obrolan\}/, "Izubot membuka dan menutup panel obrolan");
  assert.match(css, /min-width: 768px\)\s*\{\s*html\[data-babak-dunia="penutup"\] \.maskot/, "naik di babak penutup hanya di layar lebar");
  assert.match(baca("app/[locale]/layout.jsx"), /<Izubot \/>/);
});
