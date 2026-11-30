// Set stiker (lapisan yang ditarik lalu pulang sendiri), keputusan Farrez 30 Nov 2026, ADR 0029.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";
import { PengendaliLapisan, susunTumpukan, bukaLapisan, langkahPegas, kekakuanPulang, KECEPATAN_MAKS, JEDA_PULANG, SELANG_PULANG } from "../components/lapisan/lapisan.js";

const akar = new URL("../", import.meta.url);
const baca = (p) => readFileSync(new URL(p, akar), "utf8");
// Lima lapisan contoh dari bawah ke atas, posisi saat terurai (koordinat panggung 664 x 672).
const L = [
  { id: "bawah", x: 94, y: 536, w: 390, h: 120 },
  { id: "patty", x: 88, y: 390, w: 400, h: 140 },
  { id: "selada", x: 68, y: 288, w: 438, h: 94 },
  { id: "tomat", x: 108, y: 194, w: 362, h: 84 },
  { id: "atas", x: 92, y: 18, w: 394, h: 131 },
];
const id = L.map((l) => l.id);

test("tumpukan tertutup: urutan benar, tumpang tindih dipakai, dan dipusatkan di panggung", () => {
  const { tutup, tinggi, geserX } = susunTumpukan(L, 46, 672, 664);
  const kiri = Math.min(...L.map((l) => l.x)) + geserX, kanan = Math.max(...L.map((l) => l.x + l.w)) + geserX;
  assert.ok(Math.abs(kiri - (664 - kanan)) < 1e-9, "kumpulan lapisan di tengah panggung secara mendatar");
  for (let i = 1; i < L.length; i++) assert.ok(tutup[i] < tutup[i - 1], "lapisan atas harus di atas");
  // Jarak antar dua lapisan = tinggi lapisan atasnya dikurangi tumpang tindih.
  for (let i = 1; i < L.length; i++) assert.ok(Math.abs(tutup[i - 1] - tutup[i] - (L[i].h - 46)) < 1e-9);
  const bawah = tutup[0] + L[0].h, atas = tutup[L.length - 1];
  assert.ok(Math.abs(atas - (672 - bawah)) < 1e-6, "ruang kosong atas dan bawah sama besar");
  assert.equal(Math.round(tinggi), Math.round(L[0].y + L[0].h - (L[0].y - (L.slice(1).reduce((s, l) => s + l.h, 0) - 46 * (L.length - 1)))));
});

test("buka: lapisan paling atas bergerak lebih dulu, 0 tertutup dan 1 terbuka penuh", () => {
  const n = L.length;
  for (let i = 0; i < n; i++) {
    assert.equal(bukaLapisan(0, i, n), 0);
    assert.equal(bukaLapisan(1, i, n), 1);
  }
  const awal = L.map((_, i) => bukaLapisan(0.1, i, n));
  assert.ok(awal[n - 1] > awal[0], "atas lebih maju daripada bawah");
  for (let i = 0; i < n; i++) {
    let sebelum = 0;
    for (let b = 0; b <= 1; b += 0.05) {
      const v = bukaLapisan(b, i, n);
      assert.ok(v >= sebelum - 1e-12, "tidak pernah mundur");
      sebelum = v;
    }
  }
});

function simulasi(p, { dtDetik = 1 / 60, sampai = 12, t0 = 0 } = {}) {
  const selesai = {};
  let t = t0;
  const jejak = [];
  while (t < t0 + sampai) {
    const { bergerak } = p.langkah(dtDetik, t);
    t += dtDetik;
    for (const k of id) if (!(k in selesai) && p.o[k].x === 0 && p.o[k].y === 0 && p.o[k].pulangT === Infinity && !p.o[k].dipegang && jejak.length) selesai[k] = t;
    jejak.push(id.map((k) => Math.hypot(p.o[k].x, p.o[k].y)));
    if (!bergerak) break;
  }
  return { selesai, jejak, t };
}
function acak(p, urutan, t = 0) {
  urutan.forEach((k, i) => {
    p.ambil(k, t + i);
    p.geser(k, 200 + i * 30, -150 + i * 40);
    p.lepas(k, t + i + 0.1, { diamDulu: true });
  });
}

test("urutan pulang mengikuti urutan diambil, dan jauh dari instan", () => {
  const p = new PengendaliLapisan(id);
  const urutan = ["patty", "atas", "selada", "tomat"];
  acak(p, urutan, 10);
  const { selesai } = simulasi(p, { t0: 10 });
  const waktu = urutan.map((k) => selesai[k]);
  assert.ok(waktu.every((x) => x > 0), JSON.stringify(selesai));
  for (let i = 1; i < waktu.length; i++) assert.ok(waktu[i] > waktu[i - 1], `${urutan[i]} harus menyusul ${urutan[i - 1]}`);
  // Farrez minta lebih lambat dari awal (2 detik): yang pertama baru sampai sesudah dua detik dari dilepas.
  assert.ok(waktu[0] - 10 > 2, `terlalu cepat: ${waktu[0] - 10}`);
  assert.ok(waktu[3] - 10 < 8, "tetapi tidak berlarut");
});

test("jeda dan selang pulang dijadwalkan dari waktu lepas dan urutan ambil", () => {
  const p = new PengendaliLapisan(id);
  acak(p, ["atas", "tomat"], 0);
  const a = p.o.atas.pulangT, t = p.o.tomat.pulangT;
  assert.equal(JEDA_PULANG, 0.6);
  assert.equal(SELANG_PULANG, 0.55);
  assert.ok(a >= p.o.atas.lepasT + 0.6 - 1e-9);
  assert.ok(t >= a + 0.55 - 1e-9, `selang terlalu pendek: ${t - a}`);
});

test("pegas: memantul sedikit, tidak meledak, dan berhenti tepat di nol", () => {
  const o = { x: 250, y: 0, vx: 0, vy: 0 };
  let kecil = 0, t = 0, lewat = 0;
  while (t < 20) {
    const masih = langkahPegas(o, 1 / 60, true, t);
    t += 1 / 60;
    assert.ok(Number.isFinite(o.x));
    kecil = Math.min(kecil, o.x);
    if (!masih) break;
    lewat = Math.max(lewat, Math.abs(o.x));
  }
  assert.equal(o.x, 0);
  assert.ok(kecil < 0, "harus ada pantulan melewati titik awal");
  assert.ok(kecil > -0.2 * 250, `pantulan terlalu besar: ${kecil}`);
  assert.ok(t < 12, `terlalu lama berhenti: ${t}`);
});

test("tarikan mulai pelan: kekakuan nol di awal dan naik halus", () => {
  assert.equal(kekakuanPulang(0), 0);
  let sebelum = 0;
  for (let t = 0; t <= 1; t += 0.05) {
    const k = kekakuanPulang(t);
    assert.ok(k >= sebelum - 1e-12);
    sebelum = k;
  }
});

test("urutan tumpuk dipulihkan saat mulai pulang, tidak berubah lagi sampai selesai", () => {
  const p = new PengendaliLapisan(id);
  acak(p, ["patty", "tomat"], 0);
  assert.ok(p.z.patty > 5 && p.z.tomat > 5, "dipegang naik ke depan");
  let t = 0, awal = null;
  const denyut = [];
  while (t < 14) {
    const r = p.langkah(1 / 60, t);
    denyut.push(...r.denyut.map((k) => [k, t]));
    if (p.o.patty.zTetap && awal === null) awal = p.z.patty;
    if (awal !== null && p.o.patty.zTetap) assert.equal(p.z.patty, awal, "z tidak berubah di tengah jalan");
    t += 1 / 60;
    if (!r.bergerak) break;
  }
  assert.equal(p.z.patty, 2);
  assert.equal(p.z.tomat, 4);
  assert.deepEqual(denyut.map(([k]) => k), ["patty", "tomat"], "denyut sekali per lapisan, urut diambil");
});

test("lemparan dibatasi supaya lapisan tidak terbang", () => {
  const p = new PengendaliLapisan(id);
  p.ambil("atas", 0);
  p.geser("atas", 10, 10, 9000, -4000);
  const v = Math.hypot(p.o.atas.vx, p.o.atas.vy);
  assert.ok(Math.abs(v - KECEPATAN_MAKS) < 1e-6);
  p.lepas("atas", 0.05);
  let jauh = 0, t = 0.05;
  while (t < 8) {
    p.langkah(1 / 60, t);
    jauh = Math.max(jauh, Math.hypot(p.o.atas.x, p.o.atas.y));
    t += 1 / 60;
  }
  assert.ok(jauh < 400, `terlalu jauh: ${jauh}`);
});

test("gerak dikurangi: lepas langsung kembali, tanpa pegas", () => {
  const p = new PengendaliLapisan(id, { kurangiGerak: true });
  p.ambil("patty", 0);
  p.geser("patty", 120, -80);
  p.lepas("patty", 0.2);
  assert.equal(p.o.patty.x, 0);
  assert.equal(p.o.patty.y, 0);
  assert.equal(p.z.patty, 2);
});

test("lapisan yang tidak digeser tidak bergerak dan tidak memanggil bergerak", () => {
  const p = new PengendaliLapisan(id);
  const r = p.langkah(1 / 60, 0);
  assert.equal(r.bergerak, false);
});

test("komponen: ada papan tombol, label, gerak dikurangi, dan gambar contoh beserta asalnya", () => {
  const jsx = baca("components/lapisan/LapisanStiker.jsx");
  assert.match(jsx, /prefers-reduced-motion/);
  assert.match(jsx, /"keydown"/);
  assert.match(jsx, /aria-label/);
  assert.match(jsx, /setPointerCapture/);
  assert.match(jsx, /touchAction: "none"/);
  assert.match(jsx, /new PengendaliLapisan\(/);
  const prov = baca("public/assets/lapisan/PROVENANCE.md");
  for (const f of ["bun-bawah", "patty-keju", "selada", "tomat", "bun-atas"]) {
    const u = new URL(`public/assets/lapisan/${f}.webp`, akar);
    assert.ok(existsSync(u), `${f}.webp tidak ada`);
    assert.ok(statSync(u).size < 60_000, `${f}.webp lebih dari 60 KB`);
    assert.match(prov, new RegExp(f));
  }
});

test("data contoh: lima lapisan dari bawah ke atas, tidak menjulur keluar panggung 664 x 672", async () => {
  const { LAPISAN_CONTOH } = await import("../content/lapisan-contoh.js");
  assert.equal(LAPISAN_CONTOH.length, 5);
  const ys = LAPISAN_CONTOH.map((l) => l.y);
  for (let i = 1; i < ys.length; i++) assert.ok(ys[i] < ys[i - 1], "terurai: atas lebih tinggi daripada bawah");
  for (const l of LAPISAN_CONTOH) {
    assert.ok(l.x >= 0 && l.x + l.w <= 664 && l.y >= 0 && l.y + l.h <= 672, `${l.id} keluar panggung`);
    assert.match(l.src, /^\/assets\/lapisan\/[a-z-]+\.webp$/);
  }
  const { tutup } = susunTumpukan(LAPISAN_CONTOH, 46, 672);
  assert.ok(tutup[0] + LAPISAN_CONTOH[0].h <= 672 && tutup[4] >= 0, "tumpukan tertutup muat di panggung");
});

test("yang diambil lebih dulu tetap pulang lebih dulu walau dilepas belakangan", () => {
  const p = new PengendaliLapisan(id);
  p.ambil("patty", 0);
  p.ambil("atas", 1);
  p.geser("patty", 180, 60);
  p.geser("atas", -160, -90);
  p.lepas("atas", 2, { diamDulu: true });
  p.lepas("patty", 2.2, { diamDulu: true });
  assert.ok(p.o.patty.pulangT < p.o.atas.pulangT, `${p.o.patty.pulangT} harus lebih awal dari ${p.o.atas.pulangT}`);
  assert.ok(p.o.atas.pulangT - p.o.patty.pulangT >= 0.55 - 1e-9);
});

test("pulang mulai pelan: dua persepuluh detik pertama nyaris tidak bergerak", () => {
  const o = { x: 250, y: 0, vx: 0, vy: 0 };
  for (let t = 0; t < 0.2; t += 1 / 60) langkahPegas(o, 1 / 60, true, t);
  assert.ok(Math.abs(250 - o.x) < 3, `terlalu cepat di awal: ${250 - o.x}`);
});
