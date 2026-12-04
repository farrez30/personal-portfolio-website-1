// Izubot diseret, dilempar, dan pulang ke dock (seret.js, pulang.js): sikap selama dipegang, fisika jatuh dan pantul,
// gerak dikurangi, dan kesinambungan tiap cara pulang (mulai di titik jatuh, berakhir tepat di dock, tanpa NaN).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buatSeret, tindih, SIKAP } from "../components/izubot/seret.js";
import { pulang, pilihCara, durasi, DAFTAR_CARA, CARA } from "../components/izubot/pulang.js";

const BATAS = { kiri: -1200, atas: -700, kanan: 20, bawah: 90 };
const DT = 1 / 240;
const jalan = (s, detik, batas = BATAS) => {
  for (let i = 0; i < Math.round(detik / DT); i++) s.maju(DT, batas);
};
// seret dari (0,0) ke (x,y) dengan kecepatan tetap px/s
const seretKe = (s, x, y, laju = 600) => {
  const g = s.geser;
  const n = Math.max(1, Math.round(Math.hypot(x - g.x, y - g.y) / laju / DT));
  for (let i = 1; i <= n; i++) {
    s.gerak(g.x + ((x - g.x) * i) / n, g.y + ((y - g.y) * i) / n);
    s.maju(DT, BATAS);
  }
};
const angkaSah = (o) => JSON.stringify(o, (k, v) => (typeof v === "number" && !Number.isFinite(v) ? "NaN!" : v));

test("seret: diangkat kaget dulu, lalu bandul, lalu pasrah saat didiamkan", () => {
  const s = buatSeret({ rnd: () => 0.99 });
  s.pegang(0, 0);
  s.maju(DT, BATAS);
  assert.equal(s.sikap, "kaget");
  seretKe(s, -200, -150);
  assert.equal(s.sikap, "bandul");
  jalan(s, 1);
  assert.equal(s.sikap, "pasrah");
  const u = s.ubah();
  assert.equal(u.ekspresi, "bosan");
  // tangan menggantung lemas ke bawah, kaki nyaris lurus
  assert.ok(u.tKi.y > 90 && u.tKa.y > 90, angkaSah(u));
});

test("seret: dipegang lama, meronta sesekali, lalu menyerah setelah 8 detik", () => {
  let n = 0;
  const s = buatSeret({ rnd: () => ((n = (n * 9301 + 49297) % 233280) / 233280) });
  s.pegang(0, 0);
  seretKe(s, -100, -100);
  const sikap = new Set();
  for (let i = 0; i < 9 / DT; i++) {
    s.maju(DT, BATAS);
    sikap.add(s.sikap);
  }
  assert.ok(sikap.has("meronta"), [...sikap].join());
  jalan(s, 1);
  assert.equal(s.sikap, "menyerah");
  assert.equal(s.ubah().mata, "pejam");
});

test("seret: dikocok bolak-balik cepat membuat pusing", () => {
  const s = buatSeret({ rnd: () => 0.99 });
  s.pegang(-300, -200);
  jalan(s, 0.4);
  for (let k = 0; k < 6; k++) seretKe(s, -300 + (k % 2 ? 80 : -80), -200, 2400);
  const dilihat = new Set();
  for (let i = 0; i < 0.5 / DT; i++) {
    s.maju(DT, BATAS);
    dilihat.add(s.sikap);
  }
  assert.ok(dilihat.has("kocok") || dilihat.has("pusing"), [...dilihat].join());
});

test("seret: dilempar jatuh ke lantai layar, tidak keluar tepi, lalu berdiri di darat", () => {
  const s = buatSeret({ rnd: () => 0.3 });
  s.pegang(-400, -400);
  seretKe(s, -600, -500, 2500); // lemparan cepat ke kiri atas
  s.lepas();
  assert.equal(s.fase, "udara");
  let minX = 0;
  for (let i = 0; i < 6 / DT && s.fase !== "darat"; i++) {
    s.maju(DT, BATAS);
    minX = Math.min(minX, s.geser.x);
    assert.ok(s.geser.y >= BATAS.atas - 0.01 && s.geser.y <= BATAS.bawah + 0.01, `y ${s.geser.y}`);
  }
  assert.equal(s.fase, "darat");
  assert.ok(minX >= BATAS.kiri - 0.01, `x ${minX}`);
  assert.equal(s.geser.y, BATAS.bawah);
  assert.ok(!s.diRumah());
});

test("seret: gerak dikurangi tidak melempar dan tidak memantul", () => {
  const s = buatSeret({ kurang: true });
  s.pegang(-300, -300);
  seretKe(s, -500, -400, 3000);
  assert.equal(s.sikap, "pasrah");
  s.lepas();
  jalan(s, 2);
  assert.equal(s.fase, "darat");
  // jatuh tegak lurus: x tetap di titik dilepas
  assert.ok(Math.abs(s.geser.x - -500) < 1, String(s.geser.x));
});

test("seret: Escape (batal) kembali ke titik awal tanpa jatuh", () => {
  const s = buatSeret();
  s.pegang(0, 0);
  seretKe(s, -300, -300);
  s.batal(0, 0);
  assert.equal(s.fase, "darat");
  assert.ok(s.diRumah());
});

test("seret: penyesuaian pose tidak pernah NaN, dan tindih membuang benda aktivitas", () => {
  const s = buatSeret({ rnd: () => 0.5 });
  s.pegang(0, 0);
  for (let i = 0; i < 600; i++) {
    s.gerak(Math.sin(i / 7) * 300, -Math.abs(Math.cos(i / 9)) * 200);
    s.maju(DT, BATAS);
    assert.doesNotMatch(angkaSah(s.ubah()), /NaN!/);
  }
  const pose = tindih({ dx: 1, sx: 1, benda: () => "x", latar: () => "y", tKi: { x: 1, y: 1 }, tKa: { x: 2, y: 2 } }, s.ubah());
  assert.equal(pose.benda, null);
  assert.equal(pose.latar, null);
  assert.ok(SIKAP.includes("meronta"));
});

// ---------- pulang ----------
const DARI = [{ x: -900, y: 90 }, { x: -120, y: 0 }, { x: -400, y: -200 }];

test("pulang: tiap cara mulai di titik jatuh dan berakhir tepat di dock, tanpa NaN", () => {
  for (const cara of DAFTAR_CARA) {
    for (const dari of DARI) {
      const D = durasi(cara, Math.hypot(dari.x, dari.y));
      const awal = pulang(cara, 0, { dari });
      assert.ok(Math.hypot(awal.geser.x - dari.x, awal.geser.y - dari.y) < 1.5, `${cara} awal ${angkaSah(awal.geser)}`);
      const akhir = pulang(cara, D, { dari });
      assert.ok(akhir.selesai, cara);
      assert.ok(Math.hypot(akhir.geser.x, akhir.geser.y) < 1.5, `${cara} akhir ${angkaSah(akhir.geser)}`);
      for (let u = 0; u <= D; u += 1 / 30) {
        const h = pulang(cara, u, { dari });
        assert.doesNotMatch(angkaSah(h), /NaN!/, `${cara} u=${u}`);
        assert.doesNotMatch(h.bawah + h.atas, /NaN|undefined/, `${cara} u=${u}`);
      }
    }
  }
});

test("pulang: tanpa lompatan posisi antarbingkai, kecuali pintu dan kilau yang memang berpindah tempat", () => {
  for (const cara of DAFTAR_CARA) {
    if (cara === "pintu" || cara === "kilau") continue;
    const dari = { x: -900, y: 90 };
    const D = durasi(cara, Math.hypot(dari.x, dari.y));
    let lalu = pulang(cara, 0, { dari }).geser;
    let maks = 0;
    for (let u = 1 / 60; u <= D; u += 1 / 60) {
      const g = pulang(cara, u, { dari }).geser;
      maks = Math.max(maks, Math.hypot(g.x - lalu.x, g.y - lalu.y));
      lalu = g;
    }
    // 900 px dalam 1,1 sampai 3,2 detik: langkah 1/60 s di bawah 60 px berarti tidak ada lompatan. Karet sengaja
    // terjepret makin cepat, jadi batasnya lebih longgar, tetap bukan teleport.
    assert.ok(maks < (cara === "karet" ? 120 : 60), `${cara}: lompat ${maks.toFixed(1)} px`);
  }
});

test("pulang: kantong acak tidak mengulang tiga cara terakhir, dekat hanya cara pendek, durasi paling lama 3,2 detik", () => {
  let n = 1;
  const rnd = () => ((n = (n * 16807) % 2147483647) / 2147483647);
  const riwayat = [];
  for (let i = 0; i < 200; i++) {
    const c = pilihCara(800, riwayat, rnd);
    assert.ok(!riwayat.slice(-3).includes(c), `${c} berulang`);
    riwayat.push(c);
  }
  assert.ok(new Set(riwayat).size >= 12, `hanya ${new Set(riwayat).size} cara terpakai`);
  for (let i = 0; i < 50; i++) assert.ok(["karet", "kilau", "pintu", "mobil", "renang"].includes(pilihCara(80, [], rnd)));
  for (const c of DAFTAR_CARA) assert.ok(durasi(c, 5000) <= 3.2 && durasi(c, 0) >= 0.6, c);
  assert.equal(Object.keys(CARA).length, 16);
});

test("pulang: motif generik, tanpa lambang dada, sirip kelelawar, atau teriakan tokoh terkenal", () => {
  const src = readFileSync(new URL("../components/izubot/pulang.js", import.meta.url), "utf8");
  for (const kata of ["superman", "batman", "tarzan", "indiana", "lambang S", "kelelawar"]) assert.ok(!src.toLowerCase().includes(`"${kata}`), kata);
  const jsx = readFileSync(new URL("../components/izubot/Izubot.jsx", import.meta.url), "utf8");
  // seret: ambang sebelum dianggap seret, pointer capture, Escape membatalkan, klik setelah seret diabaikan
  assert.match(jsx, /AMBANG_SERET = 8/);
  assert.match(jsx, /setPointerCapture/);
  assert.match(jsx, /seret\.current\.batal/);
  assert.match(jsx, /abaikanKlik\.current\) return/);
});
