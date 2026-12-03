// Tarikan globe oleh penunjuk (seret.js) dan tambalan shader warna satelit (ADR 0031).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pasangSeret } from "../components/stasiun/seret.js";
import { ShaderChunk, ShaderLib } from "three";
import { TAMBALAN_WARNA, tambalVertex } from "../components/stasiun/satelit.js";

function zonaPalsu() {
  const h = new Map();
  const attr = new Set();
  return {
    attr,
    addEventListener: (n, f) => h.set(n, f),
    removeEventListener: (n) => h.delete(n),
    setAttribute: (n) => attr.add(n),
    removeAttribute: (n) => attr.delete(n),
    setPointerCapture() {},
    punya: (n) => h.has(n),
    kirim: (n, e) => h.get(n)?.({ pointerId: 1, isPrimary: true, pointerType: "mouse", button: 0, ...e }),
  };
}
function adegan(boleh = true) {
  const log = [];
  return { log, mulai: () => (log.push(["mulai"]), boleh), geser: (dx, dy, dt) => log.push(["geser", dx, dy, +dt.toFixed(3)]), lepas: (d) => log.push(["lepas", +d.toFixed(3)]) };
}
let jam = 0;
const sekarang = () => jam;

test("mouse: tekan memulai, geser meneruskan dx dan dy dengan dt, lepas melaporkan lama diam", () => {
  const z = zonaPalsu(), a = adegan();
  pasangSeret(z, a, { sekarang });
  jam = 1000;
  z.kirim("pointerdown", { clientX: 100, clientY: 100 });
  assert.deepEqual(a.log, [["mulai"]]);
  assert.ok(z.attr.has("data-seret") && z.attr.has("data-putar"));
  jam = 1016; z.kirim("pointermove", { clientX: 110, clientY: 104 });
  jam = 1032; z.kirim("pointermove", { clientX: 130, clientY: 104 });
  assert.deepEqual(a.log.slice(1), [["geser", 10, 4, 0.016], ["geser", 20, 0, 0.016]]);
  jam = 1332; z.kirim("pointerup", {});
  assert.deepEqual(a.log.at(-1), ["lepas", 0.3], "tangan diam 0,3 detik sebelum lepas");
  assert.ok(!z.attr.has("data-seret"));
});

test("mouse: klik kanan dan penunjuk kedua diabaikan; adegan yang menolak (kamera belum di babak penutup) tidak memulai", () => {
  const z = zonaPalsu(), a = adegan();
  pasangSeret(z, a, { sekarang });
  z.kirim("pointerdown", { button: 2, clientX: 0, clientY: 0 });
  z.kirim("pointerdown", { isPrimary: false, clientX: 0, clientY: 0 });
  assert.deepEqual(a.log, []);
  const z2 = zonaPalsu(), a2 = adegan(false);
  pasangSeret(z2, a2, { sekarang });
  z2.kirim("pointerdown", { clientX: 5, clientY: 5 });
  z2.kirim("pointermove", { clientX: 50, clientY: 5 });
  z2.kirim("pointerup", {});
  assert.deepEqual(a2.log, [["mulai"]], "ditolak: tidak ada geser atau lepas");
});

test("sentuh: geseran mendatar memulai tarikan hanya sumbu mendatar; geseran tegak (gulir halaman) tidak menyentuh globe", () => {
  const z = zonaPalsu(), a = adegan();
  pasangSeret(z, a, { sekarang });
  jam = 0;
  z.kirim("pointerdown", { pointerType: "touch", clientX: 200, clientY: 300 });
  assert.deepEqual(a.log, [], "sentuh menunggu niat");
  jam = 16; z.kirim("pointermove", { pointerType: "touch", clientX: 204, clientY: 301 });
  assert.deepEqual(a.log, [], "di bawah ambang");
  jam = 32; z.kirim("pointermove", { pointerType: "touch", clientX: 212, clientY: 306 });
  assert.equal(a.log[0][0], "mulai");
  assert.deepEqual(a.log[1].slice(0, 3), ["geser", 12, 0], "dy dibuang pada sentuh, dx dihitung sejak titik awal");
  z.kirim("pointerup", {});
  assert.equal(a.log.at(-1)[0], "lepas");

  const z2 = zonaPalsu(), a2 = adegan();
  pasangSeret(z2, a2, { sekarang });
  z2.kirim("pointerdown", { pointerType: "touch", clientX: 200, clientY: 300 });
  z2.kirim("pointermove", { pointerType: "touch", clientX: 202, clientY: 330 });
  z2.kirim("pointermove", { pointerType: "touch", clientX: 260, clientY: 340 });
  z2.kirim("pointercancel", { pointerType: "touch" });
  assert.deepEqual(a2.log, [], "gulir vertikal: globe tidak pernah disentuh, walau kemudian bergeser mendatar");
});

test("pointercancel dan lostpointercapture melepas tarikan; pembersihan melepas pendengar dan tarikan yang berjalan", () => {
  const z = zonaPalsu(), a = adegan();
  const lepas = pasangSeret(z, a, { sekarang });
  z.kirim("pointerdown", { clientX: 0, clientY: 0 });
  z.kirim("lostpointercapture", {});
  assert.equal(a.log.at(-1)[0], "lepas");
  z.kirim("pointerdown", { clientX: 0, clientY: 0 });
  lepas();
  assert.equal(a.log.at(-1)[0], "lepas", "dibersihkan saat tarikan berjalan");
  assert.ok(!z.punya("pointerdown") && !z.punya("pointermove"));
  assert.ok(!z.attr.has("data-putar"));
});

test("zona di HTML dan CSS: zona di bawah teks, gulir vertikal milik peramban, teks tetap bisa dipilih", () => {
  const cerita = readFileSync(new URL("../components/stasiun/CeritaV5.jsx", import.meta.url), "utf8");
  assert.match(cerita, /b\.id === "penutup" && <div className="bab__seret" \/>/);
  assert.ok(cerita.indexOf("bab__seret") < cerita.indexOf('className="wadah bab__isi"'), "zona lebih dulu di DOM, jadi tergambar di bawah teks");
  const css = readFileSync(new URL("../components/stasiun/stasiun.css", import.meta.url), "utf8");
  assert.match(css, /\.bab__seret\s*\{[^}]*touch-action:\s*pan-y/);
  assert.match(css, /\.bab--penutup \.bab__isi\s*\{[^}]*pointer-events:\s*none/);
  assert.match(css, /\.bab--penutup \.bab__teks\s*\{[^}]*pointer-events:\s*auto/);
  assert.match(css, /\[data-putar\]\s*\{[^}]*cursor:\s*grab/);
  assert.doesNotMatch(css, /prefers-reduced-motion[^}]*bab__seret/, "gerak dikurangi tidak mematikan tarikan");
});

test("tambalan shader: pada ShaderLib toon three asli, warna instance hanya dikalikan pada bagian bertanda", () => {
  const asli = ShaderLib.toon.vertexShader;
  assert.ok(asli.includes("#include <color_vertex>") && asli.includes("#include <common>"), "versi three berubah: sesuaikan tambalVertex");
  assert.ok(ShaderChunk.color_vertex.includes(TAMBALAN_WARNA[0]));
  const baru = tambalVertex(asli, ShaderChunk.color_vertex);
  assert.notEqual(baru, asli);
  assert.ok(baru.includes("attribute float aMarka;"));
  assert.ok(baru.includes(TAMBALAN_WARNA[1]) && !baru.includes(TAMBALAN_WARNA[0]), "baris pengali instanceColor diganti, bukan ditambah");
  assert.ok(!baru.includes("#include <color_vertex>"));
});

// Masukan Farrez 4 Des 2026: bumi bisa di-zoom. Cubit dua jari di zona putar memanggil zoom(faktor): jari merenggang
// mendekat (faktor < 1), merapat menjauh; jari kedua menghentikan tarikan satu jari.
test("sentuh: cubit dua jari memanggil zoom dengan rasio jarak jari, dan melepas tarikan yang sedang jalan", () => {
  const z = zonaPalsu(), a = adegan();
  const f = [];
  pasangSeret(z, a, { sekarang, zoom: (x) => (f.push(+x.toFixed(3)), true) });
  const sentuh = (n, id, x, y) => z.kirim(n, { pointerId: id, pointerType: "touch", isPrimary: id === 1, clientX: x, clientY: y });
  jam = 0;
  sentuh("pointerdown", 1, 100, 300);
  sentuh("pointermove", 1, 120, 300); // tarikan mendatar dimulai
  assert.deepEqual(a.log[0], ["mulai"]);
  sentuh("pointerdown", 2, 200, 300); // jari kedua: jarak 80
  assert.equal(a.log.at(-1)[0], "lepas", "tarikan dilepas saat cubit mulai");
  sentuh("pointermove", 2, 280, 300); // jarak 160: merenggang, mendekat
  sentuh("pointermove", 1, 200, 300); // jarak 80: merapat, menjauh
  assert.deepEqual(f, [0.5, 2]);
  const geser = a.log.filter((x) => x[0] === "geser").length;
  sentuh("pointerup", 2, 280, 300);
  sentuh("pointermove", 1, 260, 300);
  assert.equal(a.log.filter((x) => x[0] === "geser").length, geser, "jari yang tersisa tidak menarik lagi");
  assert.equal(f.length, 2, "cubit selesai saat satu jari terangkat");
});

test("adegan.js dan DuniaV5: zoom hanya di babak penutup, Ctrl atau Cmd + gulir, tombol lewat peristiwa globe-zoom", () => {
  const adegan = readFileSync("components/stasiun/adegan.js", "utf8");
  assert.match(adegan, /zoom\(faktor\) \{\s*if \(!\(indeks === iPenutup && !blend && tahap\.globe\)\) return false;/);
  assert.match(adegan, /if \(indeks !== iPenutup && !blend\) zoomTujuan = 1;/);
  assert.match(adegan, /if \(!tj\.rel\) return zoomPose\(poseDalam\(tj, geser\)\);/);
  const dunia = readFileSync("components/stasiun/DuniaV5.jsx", "utf8");
  assert.match(dunia, /\(e\.ctrlKey \|\| e\.metaKey\) && zoom\(/);
  assert.match(dunia, /addEventListener\("wheel", rodaZoom, \{ passive: false \}\)/);
  assert.match(dunia, /addEventListener\("globe-zoom", tombolZoom\)/);
  const tombol = readFileSync("components/stasiun/ZoomGlobe.jsx", "utf8");
  assert.match(tombol, /new CustomEvent\("globe-zoom"/);
  assert.match(tombol, /aria-label=\{t\.dekat\}/);
});

test("satelit seukuran di layar: skala dari jarak kamera globe, tidak pernah lebih besar dari pose babak", () => {
  const peta3d = readFileSync("components/stasiun/peta3d.js", "utf8");
  // selama serah terima peta ke globe satelit juga tumbuh bersama langit (ADR 0057)
  assert.match(peta3d, /const k = \(jar\.skalaSatelit \?\? 1\) \* Math\.max\(1e-3, S\.langit\);/);
  assert.match(peta3d, /vx\.set\(\.\.\.R\.x\)\.multiplyScalar\(k\)/);
  const adegan = readFileSync("components/stasiun/adegan.js", "utf8");
  assert.match(adegan, /const skalaSatelit = poseGlobe \? Math\.min\(1, Math\.hypot\(\.\.\.poseGlobe\.posisi\) \/ jarakPenutup\(\)\) : 1;/);
});
