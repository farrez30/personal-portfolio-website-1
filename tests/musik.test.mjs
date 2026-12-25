// Musik latar dari rekaman berlisensi bebas (ADR 0022): setiap berkas ada, tercatat asalnya,
// berlisensi yang mengizinkan disimpan dan diputar ulang di situs, dan dikredit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { LAGU, albumMusik } from "../content/musik.js";

const akar = new URL("../", import.meta.url);
const baca = (p) => readFileSync(new URL(p, akar), "utf8");
const berkas = (l) => new URL(`public${l.berkas}`, akar);

// Lisensi yang boleh: tanpa NC (situs ini juga mempromosikan jasa) dan tanpa ND.
const BOLEH = new Set(["CC0", "Public domain", "CC BY 4.0", "CC BY-SA 2.0", "CC BY-SA 3.0", "CC BY-SA 4.0"]);

test("setiap lagu punya berkas MP3 sungguhan, dan tidak ada berkas yatim", () => {
  assert.ok(LAGU.length >= 10);
  const nama = new Set();
  for (const l of LAGU) {
    assert.match(l.berkas, /^\/musik\/[a-z0-9-]+\.mp3$/, l.berkas);
    assert.ok(!nama.has(l.berkas), `ganda: ${l.berkas}`);
    nama.add(l.berkas);
    const isi = readFileSync(berkas(l));
    assert.ok(isi.length > 500_000, `${l.berkas} terlalu kecil`);
    // Awal MP3: tag ID3 atau sinkron bingkai MPEG (11 bit menyala).
    const mp3 = isi.subarray(0, 3).toString("latin1") === "ID3" || (isi[0] === 0xff && (isi[1] & 0xe0) === 0xe0);
    assert.ok(mp3, `${l.berkas} bukan MP3`);
    assert.ok(Number.isInteger(l.durasi) && l.durasi > 60_000 && l.durasi < 15 * 60_000, `${l.berkas}: durasi ${l.durasi}`);
  }
  const ada = readdirSync(new URL("public/musik/", akar)).filter((f) => f.endsWith(".mp3"));
  assert.deepEqual(ada.sort(), [...nama].map((b) => b.split("/").pop()).sort());
});

test("hanya lisensi yang mengizinkan disimpan di situs, dengan tautan lisensinya", () => {
  for (const l of LAGU) {
    assert.ok(BOLEH.has(l.lisensi), `${l.judul}: lisensi ${l.lisensi}`);
    assert.match(l.urlLisensi, /^https:\/\//, l.judul);
    assert.match(l.sumber, /^https:\/\/(commons\.wikimedia\.org\/wiki\/File:|incompetech\.com\/)/, l.judul);
    assert.ok(l.judul.trim() && l.artis.trim(), l.berkas);
    // Rekaman domain publik selain rilis Musopen harus terbit sebelum 1926 (domain publik di AS).
    if (l.lisensi === "Public domain" && !l.artis.includes("Musopen")) assert.ok(Number(l.tahun) < 1926, `${l.judul}: ${l.tahun}`);
  }
});

test("asal setiap berkas tercatat di PROVENANCE.md, dengan hash yang cocok", () => {
  const prov = baca("public/musik/PROVENANCE.md");
  for (const l of LAGU) {
    const nama = l.berkas.split("/").pop();
    const baris = prov.split(/\r?\n/).find((b) => b.startsWith(`| ${nama} |`));
    assert.ok(baris, `${nama} tanpa baris asal`);
    assert.ok(baris.includes(`| ${l.lisensi} |`), `${nama}: lisensi di PROVENANCE beda`);
    const hash = createHash("sha256").update(readFileSync(berkas(l))).digest("hex").slice(0, 16);
    assert.ok(baris.endsWith(`| ${hash} |`), `${nama}: berkas berubah tanpa catatan baru`);
  }
});

test("setiap lagu dikredit di credits.txt dan di buklet CD", () => {
  const kredit = baca("public/credits.txt");
  for (const l of LAGU) {
    assert.ok(kredit.includes(`"${l.judul}", ${l.artis}`), `${l.judul} tidak dikredit`);
    assert.ok(kredit.includes(`${l.lisensi} (${l.urlLisensi})`), `${l.judul}: lisensi tidak dikredit`);
  }
  assert.doesNotMatch(kredit, /spotify/i);
  assert.equal(albumMusik.daftarLagu.length, LAGU.length);
  albumMusik.daftarLagu.forEach((d, i) => {
    assert.equal(d.judul, LAGU[i].judul);
    assert.ok(d.artis.endsWith(`, ${LAGU[i].lisensi}`), `${d.judul}: lisensi tidak tampil di buklet`);
  });
});

test("pemutar memuat berkas hanya setelah ditekan, lalu lanjut ke lagu berikutnya", () => {
  const src = baca("components/musik/PemutarMusik.jsx");
  assert.match(src, /a\.preload = "none";/);
  // Elemen audio dibuat di dalam putar, bukan saat halaman dimuat.
  assert.match(src, /const putar = useCallback\(\(\) => \{\s*mauPutar\.current = true;\s*const a = elemen\(\);/);
  // Ganti lagu hanya memutar bila pengunjung memang sedang memutar.
  assert.match(src, /if \(mauPutar\.current\) mainkan\.current\(a\)/);
  assert.match(src, /a\.addEventListener\("ended", \(\) => berikutnyaRef\.current\(\)\);/);
  assert.match(src, /setIndeks\(\(i\) => laguBerikutnya\(i, antrian\)\)/);
  // Berkas rusak dilewati, tapi tidak berputar tanpa akhir saat semuanya gagal.
  assert.match(src, /if \(mauPutar\.current && gagalBeruntun\.current < LAGU\.length\) berikutnyaRef\.current\(\);/);
  // Atribusi terlihat selama lagu diputar.
  assert.match(src, /<span className="vinyl-meta__artist" title=\{lagu\.artis\}>\{lagu\.artis\}<\/span>/);
  assert.match(src, /<a className="vinyl-meta__lisensi" href=\{lagu\.urlLisensi\}[^>]*>\s*\{lagu\.lisensi === "Public domain" \? t\("domainPublik"\) : lagu\.lisensi\}\s*<\/a>/);
  assert.match(src, /"mediaSession" in navigator/);
});

test("tidak ada lagi kode atau kunci Spotify", () => {
  const telusuri = (dir) =>
    readdirSync(new URL(dir, akar)).flatMap((f) => {
      const p = `${dir}${f}`;
      return statSync(new URL(p, akar)).isDirectory() ? telusuri(`${p}/`) : [p];
    });
  for (const p of [...telusuri("components/"), ...telusuri("app/"), ...telusuri("content/")]) {
    if (!/\.(jsx?|mjs|css)$/.test(p)) continue;
    assert.doesNotMatch(baca(p), /spotify/i, p);
  }
  assert.doesNotMatch(baca(".env.example"), /SPOTIFY/);
  for (const lang of ["id", "en"]) {
    const m = JSON.parse(baca(`messages/${lang}.json`)).pemutar;
    assert.ok(m.berikutnya?.trim(), `${lang}: label lagu berikutnya`);
    assert.ok(m.domainPublik?.trim(), `${lang}: label domain publik`);
    assert.doesNotMatch(JSON.stringify(m), /spotify/i, lang);
  }
});

test("daftar lagu: tiap lagu punya suasana yang dikenal, tiap suasana punya lagu dan teks dua bahasa", async () => {
  const { SUASANA, SUASANA_LAGU, SEMUA_SUASANA } = await import("../content/musik.js");
  const ids = new Set(SUASANA.map((s) => s.id));
  for (const l of LAGU) assert.ok(ids.has(SUASANA_LAGU[l.berkas]), `${l.judul} tanpa suasana`);
  assert.equal(Object.keys(SUASANA_LAGU).length, LAGU.length, "suasana untuk berkas yang tidak ada");
  for (const s of [...SUASANA, SEMUA_SUASANA]) {
    assert.ok(s.label.id && s.label.en && s.vibe.id && s.vibe.en);
  }
  for (const s of SUASANA) assert.ok(LAGU.filter((l) => SUASANA_LAGU[l.berkas] === s.id).length >= 3, `${s.id} kurang dari 3 lagu`);
});

test("antrean suasana: berikutnya tetap di suasana itu, berputar, dan lagu di luar suasana pindah ke awalnya", async () => {
  const { antrianSuasana, laguBerikutnya } = await import("../components/musik/daftarLagu.js");
  const { SUASANA_LAGU } = await import("../content/musik.js");
  const semua = antrianSuasana(LAGU, SUASANA_LAGU, null);
  assert.equal(semua.length, LAGU.length);
  assert.equal(laguBerikutnya(LAGU.length - 1, semua), 0);
  assert.equal(laguBerikutnya(0, semua, -1), LAGU.length - 1);
  const fokus = antrianSuasana(LAGU, SUASANA_LAGU, "fokus");
  for (const i of fokus) assert.equal(SUASANA_LAGU[LAGU[i].berkas], "fokus");
  assert.equal(laguBerikutnya(fokus.at(-1), fokus), fokus[0]);
  const luar = semua.find((i) => !fokus.includes(i));
  assert.equal(laguBerikutnya(luar, fokus), fokus[0]);
  assert.deepEqual(antrianSuasana(LAGU, SUASANA_LAGU, "tidak-ada"), semua);
});

test("pemutar mengecil ke cakram dengan alur ease-in-out dan membesar dengan pegas", () => {
  const css = readFileSync(new URL("../components/musik/pemutar.css", import.meta.url), "utf8");
  assert.match(css, /--pegas: linear\(0,/);
  assert.match(css, /\.vinyl-player\.is-hidden \{[^}]*transform: scale\(0\.14\);[^}]*border-radius: 50%;/s);
  assert.match(css, /\.vinyl-reopen\.is-shown \{[^}]*transition: transform var\(--pegas-durasi\) var\(--pegas\) 300ms/s);
  assert.match(css, /\.vinyl-daftar\[data-buka\] \{\s*grid-template-rows: 1fr;/);
});

test("suasana otomatis menurut hari dan jam", async () => {
  const { suasanaOtomatis } = await import("../components/musik/daftarLagu.js");
  const pada = (hari, jam) => suasanaOtomatis(new Date(2026, 11, 6 + hari, jam, 30)); // 6 Des 2026 = Minggu
  assert.equal(pada(4, 10).suasana, "fokus"); // Kamis pagi kerja
  assert.equal(pada(4, 12).suasana, "santai"); // makan siang
  assert.equal(pada(4, 15).suasana, "semangat"); // lepas makan siang
  assert.equal(pada(4, 22).suasana, "melamun");
  assert.equal(pada(4, 7).suasana, "santai");
  assert.equal(pada(6, 10).suasana, "santai"); // Sabtu pagi
  assert.equal(pada(0, 14).suasana, "semangat"); // Minggu siang
  assert.equal(pada(4, 14).bagian, "siang");
  assert.equal(pada(4, 16).bagian, "sore");
  for (let h = 0; h < 7; h++) for (let j = 0; j < 24; j++) assert.ok(["fokus", "santai", "semangat", "melamun"].includes(pada(h, j).suasana));
});

test("roda tetikus di daftar lagu menggulir daftarnya, bukan halaman (Lenis)", () => {
  const src = readFileSync(new URL("../components/musik/PemutarMusik.jsx", import.meta.url), "utf8");
  assert.match(src, /<ol className="vinyl-lagu" data-lenis-prevent="">/);
});

test("cakram saat lagu jalan: piringan berputar, melambat saat dijeda, not terbang saat lagu baru", () => {
  const src = readFileSync(new URL("../components/musik/PemutarMusik.jsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../components/musik/pemutar.css", import.meta.url), "utf8");
  assert.match(src, /\$\{jalan \? "vinyl-reopen--putar" : ""\}/);
  assert.match(src, /p\.animate\(\[\{ rotate: `\$\{sudut\}deg` \}, \{ rotate: `\$\{sudut \+ 160\}deg` \}\]/);
  assert.match(src, /if \(!jalan \|\| laguTerakhir\.current === indeks\) return;/);
  assert.match(css, /\.vinyl-reopen--putar \.vinyl-reopen__piringan \{\s*animation: vinyl-piringan-putar 1\.8s linear infinite;/);
  assert.match(css, /@keyframes vinyl-not-terbang/);
});
