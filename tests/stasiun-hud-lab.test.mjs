// HUD daftar proyek modul lab per ruang dan kilau lampu loker (masukan Farrez 1 Des 2026).
// Daftar baru muncul sesudah kamera sungguh di dalam modul (bukan saat masih terbang dari globe),
// hanya memuat loker di ruang (modul) yang sedang dilihat, dan lampu loker yang menyala punya
// halo yang terasa tanpa merusak garis tinta. Perilaku diuji lewat fungsi murni di lab.js dan lewat
// adegan lab3d yang dibangun sungguhan di Node (kanvas dipalsukan); sambungan JSX dicek di sumbernya.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { proyek } from "../content/proyek.js";
import { susunLab, buatRel, titikLoker, lokerGulir, hudRuang, lokerRuang, ruangLain, hudTampil, seksiDekat, gulirLoker, gulirDariK, JEDA_RUANG, TARIK } from "../components/stasiun/lab.js";
import { AWAL, buatKendali } from "../components/stasiun/kendaliLab.js";
import { TEKS_LAB, teksRuang, umumRuang } from "../components/stasiun/teksLab.js";
import { buatLab } from "../components/stasiun/lab3d.js";

const baca = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const S = susunLab(proyek);
const sintetis = (n) => Array.from({ length: n }, (_, i) => ({ slug: `p${i}` }));

// ---- Pemetaan loker ke ruang -----------------------------------------------------------------

test("hud: isi tiap ruang = loker di modul itu, urut, tanpa tumpang tindih, lengkap", () => {
  for (const n of [0, 1, 3, 7, 8, 9, 13, 15, 22, 40]) {
    const s = susunLab(sintetis(n));
    const semua = [];
    for (let m = 0; m < s.modul; m++) {
      const h = hudRuang(s, s.loker.find((l) => l.modul === m).i);
      assert.equal(h.ruang, m, `n=${n}`);
      assert.equal(h.jumlah, s.modul, `n=${n}`);
      assert.deepEqual(h.loker, [...h.loker].sort((a, b) => a - b), `n=${n} urut`);
      assert.ok(h.loker.every((i) => s.loker[i].modul === m), `n=${n} semua milik ruang ${m}`);
      semua.push(...h.loker);
    }
    assert.deepEqual(semua, s.loker.map((l) => l.i), `n=${n}: setiap loker muncul di tepat satu ruang`);
  }
});

test("hud: data sungguhan, ruang 1 memuat L-01 sampai L-08 dan ruang 2 sisanya, dengan arsip dan kontak di ruang terakhir", () => {
  const a = hudRuang(S, 0);
  const b = hudRuang(S, S.loker.length - 1);
  assert.equal(a.jumlah, 2);
  assert.equal(a.ruang, 0);
  assert.deepEqual(a.loker, [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(b.ruang, 1);
  assert.deepEqual(b.loker, Array.from({ length: S.loker.length - 8 }, (_, k) => 8 + k));
  assert.deepEqual(b.loker.slice(-2).map((i) => S.loker[i].jenis), ["arsip", "kontak"]);
  // tidak ada proyek yang tampil di dua ruang, dan tidak ada proyek yang hilang
  const slug = [...a.loker, ...b.loker].map((i) => S.loker[i].slug).filter(Boolean);
  assert.deepEqual(slug, proyek.map((p) => p.slug));
});

test("hud: loker yang menyala selalu ada di daftar ruang yang ditampilkan", () => {
  for (let i = 0; i < S.loker.length; i++) assert.ok(hudRuang(S, i).loker.includes(i), `loker ${i}`);
  // indeks di luar jangkauan jatuh ke ruang pertama, bukan melempar galat
  assert.equal(hudRuang(S, -1).ruang, 0);
  assert.equal(hudRuang(S, 999).ruang, S.modul - 1);
});

test("hud: menggulir lorong memindahkan ruang tepat saat kamera lewat palka, sekali per sekat, tidak pernah mundur", () => {
  const rel = buatRel(S.rak.length, false);
  const titik = titikLoker(rel, S.loker.length);
  const ruang = [];
  for (let s = 0; s <= 400; s++) ruang.push(hudRuang(S, lokerGulir(titik, s / 400)).ruang);
  assert.deepEqual(ruang, [...ruang].sort((a, b) => a - b), "tidak pernah mundur");
  assert.equal(new Set(ruang).size, S.modul);
  assert.equal(ruang.filter((v, k) => k && v !== ruang[k - 1]).length, S.modul - 1, "satu pergantian per sekat");
  // saat kamera berhenti di depan rak r, daftar memuat modul rak itu
  rel.kHenti.forEach((k, r) => assert.equal(hudRuang(S, lokerGulir(titik, k)).ruang, S.rak[r].modul, `henti rak ${r + 1}`));
});

test("hud: ruang mengikuti kamera, bukan pointer; fokus menahan ruangnya, panel terbuka menang atas semuanya", () => {
  // pointer yang diam di atas daftar tidak boleh mengunci isi di ruang lama saat kamera sudah pindah
  assert.equal(hudRuang(S, lokerRuang({ hover: 1, gulir: 12 })).ruang, 1);
  assert.equal(hudRuang(S, lokerRuang({ hover: 12, gulir: 1 })).ruang, 0);
  // fokus keyboard menang atas gulir (daftar tidak membuang item yang sedang difokus)
  assert.equal(lokerRuang({ fokus: 2, gulir: 12 }), 2);
  // panel yang terbuka menang atas fokus dan gulir (Berikutnya bisa melompat ke ruang lain)
  assert.equal(lokerRuang({ buka: 9, fokus: 2, gulir: 0 }), 9);
  assert.equal(hudRuang(S, lokerRuang({ buka: 9, fokus: 2, gulir: 0 })).ruang, 1);
  assert.equal(lokerRuang({}), 0);
});

test("hud: tombol ruang sebelumnya dan berikutnya menuju loker pertama ruang tetangga, mati di ujung", () => {
  assert.equal(ruangLain(S, 0, -1), -1, "tidak ada ruang sebelum yang pertama");
  assert.equal(ruangLain(S, 0, 1), 8, "ruang 2 mulai di L-09 (indeks 8)");
  assert.equal(ruangLain(S, 1, -1), 0);
  assert.equal(ruangLain(S, S.modul - 1, 1), -1, "tidak ada ruang sesudah yang terakhir");
  // di susunan besar, tiap ruang terjangkau dari yang pertama dengan menekan Berikutnya berulang
  const besar = susunLab(sintetis(40));
  let m = 0;
  const lewat = [0];
  for (let i = ruangLain(besar, m, 1); i >= 0; i = ruangLain(besar, m, 1)) {
    m = besar.loker[i].modul;
    lewat.push(m);
  }
  assert.deepEqual(lewat, Array.from({ length: besar.modul }, (_, k) => k));
});

test("hud: menggulir ke loker mana pun (fokus, tombol ruang, panel) tidak pernah menyembunyikan daftarnya sendiri", () => {
  for (const [tegak, w, h] of [[false, 1440, 900], [true, 390, 844]]) {
    const rel = buatRel(S.rak.length, tegak);
    const tinggi = (1 + 0.4 * S.rak.length) * h; // tinggi seksi: --bobot x 100svh (ModulLab.jsx)
    const atas = 12000;
    titikLoker(rel, S.loker.length).forEach((k, i) => {
      const y = gulirLoker(k, h, atas, tinggi);
      assert.ok(seksiDekat(atas - y, h), `loker ${i + 1} (${w}x${h}): seksi di ${Math.round(atas - y)} px dari atas layar, daftar harus tetap tampil`);
      // dan tidak menjauh dari titik loker lebih dari yang perlu: selisihnya satu sepertiga layar paling banyak
      assert.ok(y - gulirDariK(k, h, atas, tinggi) < 0.2 * h, `loker ${i + 1} tidak bergeser jauh`);
    });
  }
  // titik yang sudah di dalam daerah daftar tidak diubah
  assert.equal(gulirLoker(0.5, 900, 12000, 4000), gulirDariK(0.5, 900, 12000, 4000));
});

// ---- Kapan daftar tampil ----------------------------------------------------------------------

test("hud: seksi dianggap dekat saat atasnya naik ke sepertiga layar", () => {
  assert.equal(seksiDekat(100, 900), true);
  assert.equal(seksiDekat(314, 900), true);
  assert.equal(seksiDekat(315, 900), false);
  assert.equal(seksiDekat(-4000, 900), true, "seksi yang sudah lewat tetap dekat (daftar menempel sampai seksinya habis)");
});

test("hud: tersembunyi selama kamera belum di dalam ruang, walau seksinya sudah di layar", () => {
  assert.equal(hudTampil({ dunia: true, masuk: false, dekat: true }), false, "kamera masih terbang dari globe");
  assert.equal(hudTampil({ dunia: true, masuk: true, dekat: true }), true);
  assert.equal(hudTampil({ dunia: true, masuk: true, dekat: false }), false, "seksi belum naik cukup");
  // tanpa dunia 3D (WebGL gagal): aturan gulir saja, daftar tetap bisa dipakai
  assert.equal(hudTampil({ dunia: false, masuk: false, dekat: true }), true);
  assert.equal(hudTampil({ dunia: false, masuk: false, dekat: false }), false);
});

test("kendali: `masuk` mulai mati, bisa dinyalakan dan dimatikan, dan tidak ikut terhapus saat hover dan fokus dilepas", () => {
  assert.equal(AWAL.masuk, false);
  const k = buatKendali();
  const kabar = [];
  k.dengar((s) => kabar.push(s.masuk));
  k.set({ masuk: true });
  k.set({ masuk: true });
  k.set({ masuk: false, rantai: false });
  assert.deepEqual(kabar, [true, false], "tanpa kabar ganda");
  // ModulLab melepas hover dan fokus saat keluar: `masuk` milik adegan, jadi dipertahankan
  const sumber = baca("components/stasiun/ModulLab.jsx");
  assert.match(sumber, /kendaliLab\.set\(\{ \.\.\.AWAL, jeda: kendaliLab\.get\(\)\.jeda, dunia: kendaliLab\.get\(\)\.dunia, masuk: kendaliLab\.get\(\)\.masuk \}\)/);
});

test("adegan melapor `masuk` hanya saat anchor modul lab aktif dan perpindahan kamera selesai; DuniaV5 meneruskannya", () => {
  const ad = baca("components/stasiun/adegan.js");
  assert.match(ad, /saatMasuk/);
  assert.match(ad, /indeks === iLab && !blend && !rantai\.length/);
  const dunia = baca("components/stasiun/DuniaV5.jsx");
  assert.match(dunia, /saatMasuk: \(v\) => kendaliLab\.set\(\{ masuk: v \}\)/);
  // dibersihkan saat dunia dilepas, supaya daftar tidak tertinggal tampil
  assert.match(dunia, /kendaliLab\.set\(\{ dunia: false, jeda: false, masuk: false, rantai: false \}\)/);
});

// ---- Teks -------------------------------------------------------------------------------------

test("teks ruang: dua bahasa, tanda baca biasa, tanpa penanda titik tengah atau panah", () => {
  assert.equal(teksRuang("id", 1, 2), "Ruang 1 dari 2");
  assert.equal(teksRuang("en", 2, 2), "Room 2 of 2");
  for (const l of ["id", "en"]) {
    const t = umumRuang(l, 2, 2, 7);
    assert.match(t, /2/);
    assert.match(t, /7/);
    assert.doesNotMatch(`${teksRuang(l, 1, 2)}${t}`, /[·→—|]/);
  }
  assert.ok(TEKS_LAB.judul.id && TEKS_LAB.judul.en);
});

// ---- Sambungan JSX dan gaya (perilakunya diuji di peramban, lihat laporan PR) ------------------

test("ModulLab: isi daftar dari hudRuang, penanda ruang terlihat, pengumuman role=status, kolaps saat ganti ruang", () => {
  const j = baca("components/stasiun/ModulLab.jsx");
  const c = baca("components/stasiun/lab.css");
  assert.match(j, /const hud = hudRuang\(susunan, lokerRuang\(state\)\);/);
  assert.match(j, /hudTampil\(/);
  assert.match(j, /JEDA_RUANG/);
  assert.match(j, /role="status"/);
  assert.equal(j.match(/gulirLoker\(k, innerHeight/g)?.length, 2, "dua jalur gulir ke loker memakai gulirLoker");
  assert.doesNotMatch(j, /gulirDariK/);
  // tombol pindah ruang: terjangkau keyboard, berlabel dua bahasa, mati di ujung
  assert.match(j, /ruangLain\(susunan, ruangTampil, -1\)/);
  assert.match(j, /ruangLain\(susunan, ruangTampil, 1\)/);
  assert.match(j, /aria-label=\{T\("ruangSebelumnya"\)\}/);
  assert.match(j, /aria-label=\{T\("ruangBerikutnya"\)\}/);
  // aria-disabled (bukan disabled): fokus keyboard tidak hilang saat ruang tiba di ujung
  assert.match(j, /aria-disabled=\{sebelum < 0\}/);
  assert.match(j, /aria-disabled=\{sesudah < 0\}/);
  assert.doesNotMatch(j, /(?<!aria-)disabled=\{(sebelum|sesudah)/);
  for (const k of ["ruangSebelumnya", "ruangBerikutnya"]) assert.ok(TEKS_LAB[k].id && TEKS_LAB[k].en, k);
  assert.match(j, /data-ganti=\{ganti \? "1" : "0"\}/);
  assert.match(j, /teksRuang\(locale, /);
  // semua item daftar tetap dari ruang tampil, tidak lagi seluruh proyek sekaligus
  assert.doesNotMatch(j, /\{proyek\.map\(\(x, i\) => \(\s*<li/);
  // kolaps: tinggi dan opacity bertransisi, gerak dikurangi langsung
  assert.match(c, /\[data-ganti="1"\][^{]*\{[^}]*grid-template-rows: 0fr;[^}]*opacity: 0;/s);
  assert.match(c, /prefers-reduced-motion: reduce\)[\s\S]*\.modul-lab__isi/);
  assert.ok(JEDA_RUANG > 0.1 && JEDA_RUANG < 0.5, "jeda kolaps singkat");
});

test("ModulLab: aksesibilitas lama tetap utuh (aria-expanded, aria-controls, tombol ciut berlabel)", () => {
  const j = baca("components/stasiun/ModulLab.jsx");
  assert.match(j, /aria-expanded=\{!ciut\}/);
  assert.match(j, /aria-controls="modul-lab-daftar"/);
  assert.match(j, /id="modul-lab-daftar"[^>]*hidden=\{ciut\}/);
});

// ---- Kilau lampu loker ------------------------------------------------------------------------

// Adegan lab dibangun sungguhan di Node: three.js tidak butuh WebGL untuk membangun geometri; hanya
// kanvas teks yang dipalsukan.
function kanvasPalsu() {
  const g = new Proxy({}, { get: (_, k) => (k === "measureText" ? () => ({ width: 100 }) : (k === "createRadialGradient" || k === "createLinearGradient") ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  return { width: 0, height: 0, getContext: () => g };
}
function adegan() {
  globalThis.document = { createElement: () => kanvasPalsu() };
  const ramp = new THREE.DataTexture(new Uint8Array([150, 212, 255]), 3, 1, THREE.RedFormat);
  const daftar = proyek.map((p) => ({ slug: p.slug, judul: p.judul.id, warna: p.warna }));
  return buatLab({ ramp, daftar, kontak: "Kontak", arsip: "Arsip" });
}
const L = adegan();
const cahaya = L.scene.getObjectByName("cahaya");
// satu kuadran per loker (titik per loker tetap, urut seperti loker), alfa di komponen ke-4
const PER = cahaya.geometry.attributes.position.count / L.susunan.loker.length;
const alfa = (i) => {
  const a = cahaya.geometry.attributes.color;
  const nilai = [];
  for (let j = PER * i; j < PER * (i + 1); j++) nilai.push(a.getW(j));
  return Math.max(...nilai);
};

test("kilau: satu mesh gabungan (satu draw call), di luar garis tinta, tidak menulis kedalaman", () => {
  assert.ok(cahaya?.isMesh, "mesh bernama cahaya ada");
  assert.ok(L.scene.userData.tanpaTepi.includes(cahaya), "dikecualikan dari pass normal garis tinta");
  assert.equal(cahaya.material.depthWrite, false);
  assert.equal(cahaya.material.transparent, true);
  assert.equal(cahaya.material.vertexColors, true);
  assert.equal(cahaya.geometry.attributes.color.itemSize, 4, "warna RGBA per titik: alfa per loker");
  assert.equal(cahaya.geometry.attributes.position.count % L.susunan.loker.length, 0, "jumlah titik sama per loker");
  // anggaran: adegan lab tetap jauh di bawah 100 draw call HP, hanya satu benda baru
  const benda = [];
  L.scene.traverse((o) => (o.isMesh || o.isLine) && benda.push(o));
  assert.ok(benda.length <= 16, `benda terlukis ${benda.length}`);
});

test("kilau: tiap loker punya halo sendiri di sekitar lampunya, di depan pintu, dan padam saat mulai", () => {
  const pos = cahaya.geometry.attributes.position;
  L.susunan.loker.forEach((l) => {
    const xs = [];
    const ys = [];
    const zs = [];
    for (let k = l.i * PER; k < (l.i + 1) * PER; k++) {
      xs.push(pos.getX(k));
      ys.push(pos.getY(k));
      zs.push(pos.getZ(k));
    }
    const pusat = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    assert.ok(Math.abs(pusat[0] - (l.pusat[0] + 0.32)) < 1e-4, `${l.label} x`);
    assert.ok(Math.abs(pusat[1] - (l.pusat[1] + 0.22)) < 1e-4, `${l.label} y`);
    assert.ok(Math.min(...zs) > l.pusat[2] + 0.03, `${l.label} di depan pintu`);
    assert.ok(Math.max(...xs) - Math.min(...xs) > 0.4, `${l.label} halo lebih besar dari lampu`);
    assert.equal(alfa(l.i), 0, `${l.label} padam di awal`);
  });
});

test("kilau: loker yang dipilih menyala dalam 0,2 detik dan halonya cukup pekat; loker lama memudar", () => {
  L.nyala(3, 0.1);
  assert.ok(alfa(3) > 0.3 && alfa(3) < 0.7, `setengah jalan ${alfa(3)}`);
  L.nyala(3, 0.1);
  assert.ok(alfa(3) >= 0.7, `penuh ${alfa(3)} harus cukup pekat untuk terlihat di pintu krem`);
  L.nyala(5, 0.1);
  L.nyala(5, 0.1);
  assert.equal(alfa(3), 0, "loker lama padam");
  assert.ok(alfa(5) >= 0.7);
  for (let i = 0; i < L.susunan.loker.length; i++) if (i !== 5) assert.equal(alfa(i), 0, `hanya satu menyala (${i})`);
  // warnanya hijau lampu, bukan abu
  const c = cahaya.geometry.attributes.color;
  const j = PER * 5;
  assert.ok(c.getY(j) > c.getX(j) && c.getY(j) > c.getZ(j) * 0.9, "dominan hijau seperti lampu loker");
});

test("kilau: berdenyut halus lewat jam gerak latar, tetap terlihat di titik terendah, diam saat jam diam", () => {
  const nilai = [];
  for (let d = 0; d < 30; d += 0.25) {
    L.atur(d);
    nilai.push(cahaya.material.opacity);
  }
  assert.ok(Math.max(...nilai) - Math.min(...nilai) > 0.08, "ada denyut");
  assert.ok(Math.min(...nilai) >= 0.7 && Math.max(...nilai) <= 1, `rentang ${Math.min(...nilai)}..${Math.max(...nilai)}`);
  L.atur(4.2);
  const a = cahaya.material.opacity;
  L.atur(4.2);
  assert.equal(cahaya.material.opacity, a, "jam sama, nilai sama (gerak dikurangi dan jeda membeku)");
});

test("kilau: ikut meluncur bersama pintu saat loker dibuka dan kembali saat ditutup", () => {
  const z = (i) => cahaya.geometry.attributes.position.getZ(PER * i);
  const awal = z(2);
  const awal1 = z(1);
  L.tarik(2, 1);
  assert.ok(Math.abs(z(2) - awal - TARIK) < 1e-4, "bergeser sejauh pintu");
  assert.ok(Math.abs(z(1) - awal1) < 1e-6, "loker lain diam");
  L.tarik(-1, 0);
  assert.ok(Math.abs(z(2) - awal) < 1e-4, "kembali");
});

test("kilau: nyala langsung (gerak dikurangi) tanpa memudar", () => {
  L.nyala(7, 0.016, true);
  assert.equal(alfa(7) >= 0.7, true);
  assert.equal(alfa(5), 0);
});
