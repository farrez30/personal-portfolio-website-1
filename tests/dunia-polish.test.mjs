// Lapisan rasa dunia v5 (ADR 0034, components/stasiun/dunia.js). Yang dikunci: gradient map toon
// memakai tangga bertepi tajam (NearestFilter, 3 sampai 5 texel), tombol kualitas mematikan tiap
// lapisan, bayangan kontak lahir dari data lantai dan hanya satu draw call, anggaran partikel dan
// draw call, dan sambungan ke adegan.js (tidak ada pass render baru).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import {
  MATI,
  RAMP,
  RAMP_LAMA,
  LAYAR,
  buatGradientMap,
  tentukanKualitas,
  rentangLuntur,
  jejakKontak,
  lebarKontak,
  pikselKontak,
  geometriKontak,
  titikGlowGedung,
  titikGlowPeta,
  titikDebu,
  geometriSinar,
  buatTitikCahaya,
  buatEfekGedung,
  hiasiTahap,
  selisihLangit,
} from "../components/stasiun/dunia.js";
import { SORE } from "../components/stasiun/senja.js";
import { pasangan } from "./kerangka.mjs";
import { susunLantai, batas, CELAH_SINAR, LANTAI, PODIUM, gedungBabak, keSetempat } from "../components/stasiun/lantai.js";

const baca = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const benda = susunLantai();

test("gradient map: 3 sampai 5 texel, NearestFilter, terang penuh di tangga teratas", () => {
  for (const [nama, tingkat] of Object.entries(RAMP)) {
    const t = buatGradientMap(tingkat);
    assert.ok(t.image.width >= 3 && t.image.width <= 5, `${nama}: ${t.image.width} texel`);
    assert.equal(t.image.height, 1);
    assert.equal(t.magFilter, THREE.NearestFilter, `${nama} magFilter`);
    assert.equal(t.minFilter, THREE.NearestFilter, `${nama} minFilter`);
    assert.equal(t.colorSpace, THREE.NoColorSpace, `${nama}: peta data tidak boleh sRGB`);
    assert.equal(tingkat.at(-1), 255);
  }
  assert.deepEqual(RAMP_LAMA, [150, 212, 255]);
});

test("gradient map menolak jumlah tangga di luar 3 sampai 5 dan urutan yang tidak naik", () => {
  assert.throws(() => buatGradientMap([100, 255]), /3 sampai 5/);
  assert.throws(() => buatGradientMap([10, 60, 110, 160, 210, 255]), /3 sampai 5/);
  assert.throws(() => buatGradientMap([200, 150, 255]), /naik/);
  assert.throws(() => buatGradientMap([100, 200, 300]), /0\.\.255/);
});

test("kualitas: mati mematikan semuanya, hemat tanpa partikel dan glow, gerak dikurangi tanpa debu", () => {
  const mati = tentukanKualitas({ paksa: "mati" });
  for (const [k, v] of Object.entries(MATI)) assert.equal(mati[k], v, `mati.${k}`);
  assert.ok(Object.entries(mati).every(([k, v]) => k === "nama" || !v), "tidak ada lapisan yang tersisa di mode mati");

  const hemat = tentukanKualitas({ hp: true, hpLemah: true });
  assert.equal(hemat.nama, "hemat");
  assert.equal(hemat.debu, 0);
  assert.equal(hemat.glow, false);
  assert.equal(hemat.sinar, false);
  assert.equal(hemat.butir, false);
  assert.ok(hemat.tinta && hemat.langit && hemat.vignette && hemat.kontak, "yang tidak menambah draw call tetap hidup");

  const penuh = tentukanKualitas({});
  const hp = tentukanKualitas({ hp: true });
  assert.equal(penuh.nama, "penuh");
  assert.ok(penuh.debu <= 300, `${penuh.debu} partikel`);
  assert.ok(hp.debu > 0 && hp.debu < penuh.debu, "HP memakai partikel lebih sedikit");

  const diam = tentukanKualitas({ kurangiGerak: true });
  assert.equal(diam.debu, 0, "debu melayang adalah gerak");
  assert.ok(diam.glow && diam.sinar && diam.gradasi, "yang diam tetap tampil");
  assert.equal(tentukanKualitas({ paksa: "ngawur" }).nama, "penuh");
});

test("selisih warna langit boleh negatif (THREE.Color.sub memotongnya ke nol)", () => {
  const latar = new THREE.Color(SORE.latar);
  const d = selisihLangit(LAYAR.gedung.langit.atas, latar);
  assert.ok(d[0] < -0.05, `merah atas harus lebih gelap dari latar, dapat ${d[0]}`);
  assert.ok(selisihLangit(LAYAR.gedung.langit.bawah, latar)[0] > 0.05, "merah bawah lebih terang");
  // titik tengah: latar ditambah selisih = warna langit sendiri
  const hasil = latar.toArray().map((v, i) => v + d[i]);
  new THREE.Color(LAYAR.gedung.langit.atas).toArray().forEach((v, i) => assert.ok(Math.abs(hasil[i] - v) < 1e-9));
  assert.deepEqual(selisihLangit(SORE.latar, latar).map((v) => Math.abs(v) < 1e-9), [true, true, true]);
});

test("garis tinta memudar menurut jarak: tidak mundur, tidak melewati batas bawah, kuat minimum terjaga", () => {
  const cfg = LAYAR.gedung.luntur;
  let lalu = [0, 0];
  for (const j of [0.5, 1, 3, 7.5, 20, 150, 400]) {
    const [mulai, akhir, min] = rentangLuntur(cfg, j);
    assert.ok(akhir > mulai, `j ${j}: rentang kosong`);
    assert.ok(mulai >= lalu[0] && akhir >= lalu[1], "rentang tumbuh dengan jarak kamera");
    assert.ok(mulai >= cfg.dasar[0] && akhir >= cfg.dasar[1]);
    assert.ok(min > 0 && min < 1);
    lalu = [mulai, akhir];
  }
  assert.deepEqual(rentangLuntur(null, 10), [1, 2, 1], "globe: tinta tidak memudar");
  // ruang lab 20 m: ujung rak terjauh terbaca tetapi lebih ringan
  const [m, a] = rentangLuntur(LAYAR.lab.luntur, 1);
  assert.ok(m >= 8 && a <= 40);
});

test("bayangan kontak dari data lantai: tiap meja dan pilar, tidak ada dari dinding dan kaca", () => {
  const jejak = jejakKontak(benda);
  const nama = (n) => jejak.filter((j) => j.nama === n);
  // kampus padat (ADR 0040): sekitar dua ratus benda berdiri, tetap satu draw call
  assert.ok(jejak.length >= 12 && jejak.length <= 320, `${jejak.length} jejak`);
  assert.ok(nama("meja").length >= 6, `meja: ${nama("meja").length}`);
  assert.equal(nama("gedung").length + nama("gedung-podium").length, 0, "dinding, atap, dan podium bukan benda berdiri");
  for (const j of jejak) {
    assert.ok(j.x > PODIUM.x0 && j.x < PODIUM.x1 && j.z > PODIUM.z0 && j.z < PODIUM.z1, `${j.nama} di luar podium`);
    assert.ok(j.w >= 0.1 && j.d >= 0.1);
  }
  // bayangan tidak boleh menyentuh benda lain di luar jejaknya secara berlebihan: lebarnya wajar
  for (const j of jejak) {
    const { w, d } = lebarKontak(j);
    assert.ok(w > j.w && w < j.w + 1.2 && d > j.d && d < j.d + 1.2, `${j.nama}: ${w.toFixed(2)} x ${d.toFixed(2)}`);
  }
});

test("bayangan kontak: satu mesh gabungan, indeks sah, alfa memudar dari tengah ke tepi", () => {
  const jejak = jejakKontak(benda);
  const g = geometriKontak(jejak);
  assert.equal(g.index.count, jejak.length * 6);
  assert.equal(g.attributes.position.count, jejak.length * 4);
  // tiap bidang rata dan 1,1 cm di atas lantai teras benda yang dibayanginya (kampus bertingkat: lantai 0 sampai 5,2 m)
  for (let i = 0; i < jejak.length; i++) {
    const ys = [0, 1, 2, 3].map((k) => g.attributes.position.getY(i * 4 + k));
    assert.ok(ys.every((y) => Math.abs(y - ys[0]) < 1e-6), "bidang sejajar lantai");
    assert.ok(Math.abs(ys[0] - (jejak[i].y + 0.011)) < 1e-6, "di atas bidang lantai (1,1 cm), di bawah kaki perabot");
  }

  const n = 64;
  const px = pikselKontak(n, 0.4);
  const alfa = (x, y) => px[(y * n + x) * 4 + 3];
  const c = n / 2;
  assert.ok(alfa(c, c) >= 0.39 * 255 && alfa(c, c) <= 0.4 * 255);
  assert.equal(alfa(0, 0), 0, "sudut kosong");
  assert.equal(alfa(n - 1, c), 0, "tepi kosong");
  let lalu = 999;
  for (let x = c; x < n; x++) {
    assert.ok(alfa(x, c) <= lalu, "alfa menurun ke tepi");
    lalu = alfa(x, c);
  }
});

test("glow: amber untuk tiap lampu server, halo untuk tiap layar, Jakarta di peta; satu draw call", () => {
  const titik = titikGlowGedung(benda);
  const lampu = titik.filter((t) => t.ukuran === 0.2);
  assert.equal(lampu.length, benda.filter((o) => o.bahan === "lampu").length);
  assert.ok(titik.length > lampu.length, "layar juga mendapat halo");
  assert.ok(titik.every((t) => t.alfa > 0 && t.alfa <= 0.6));
  const peta = titikGlowPeta();
  assert.equal(peta.length, 1);
  const p = buatTitikCahaya(titik);
  assert.ok(p.isPoints);
  assert.equal(p.geometry.attributes.position.count, titik.length);
  assert.equal(p.material.depthWrite, false);
  assert.equal(p.material.transparent, true);
  assert.equal(p.material.depthTest, true, "glow lampu server tertutup rak di depannya");
});

test("debu: paling banyak 300 titik, di bawah tepi atap gedung IoT ke arah sisi terbukanya, deterministik", () => {
  const a = titikDebu(220);
  const b = titikDebu(220);
  assert.deepEqual(a, b);
  assert.ok(a.length <= 300);
  const G = gedungBabak("kebiasaan");
  const tepi = keSetempat(G, CELAH_SINAR[0]);
  for (const t of a) {
    const [x, y, z] = keSetempat(G, t.posisi);
    assert.ok(Math.abs(x) < G.w / 2 - 0.5, `x setempat ${x}`);
    assert.ok(y > 0.3 && y < 3.1 && z > tepi[2] && z < G.d / 2, `di depan tepi atap: z setempat ${z}`);
  }
});

test("sinar matahari: bidang bersilangan dari tepi atap sampai lantai, satu mesh", () => {
  const g = geometriSinar(5);
  assert.equal(g.index.count, 5 * 2 * 6);
  const ys = Array.from({ length: g.attributes.position.count }, (_, i) => g.attributes.position.getY(i));
  const lantai = gedungBabak("kebiasaan").h; // gedung IoT berdiri di teras 5,2 m
  assert.ok(Math.min(...ys) - lantai >= -0.001 && Math.min(...ys) - lantai <= 0.01, "ujung bawah di lantai");
  assert.ok(Math.max(...ys) - lantai < LANTAI.tinggi);
});

test("anggaran: lapisan gedung paling banyak 4 draw call, hemat 1, mati 0", () => {
  const penuh = buatEfekGedung({ benda, kualitas: tentukanKualitas({}) });
  assert.ok(penuh.semua.length <= 4, `${penuh.semua.length} mesh`);
  assert.deepEqual(penuh.semua.map((m) => m.name).sort(), ["debu", "glow", "kontak", "sinar"]);
  assert.equal(penuh.debu.geometry.attributes.position.count, 220);
  const hemat = buatEfekGedung({ benda, kualitas: tentukanKualitas({ hpLemah: true, hp: true }) });
  assert.deepEqual(hemat.semua.map((m) => m.name), ["kontak"]);
  assert.equal(buatEfekGedung({ benda, kualitas: tentukanKualitas({ paksa: "mati" }) }).semua.length, 0);
  // sinar dan debu hanya tampil di babak yang menghadap jendela
  const e = buatEfekGedung({ benda, kualitas: tentukanKualitas({}) });
  assert.equal(e.atur({ jam: 3, dekatJendela: false }), false);
  assert.equal(e.sinar.visible || e.debu.visible, false);
  assert.equal(e.atur({ jam: 3, dekatJendela: true }), true, "debu bergerak: adegan perlu digambar ulang");
  assert.ok(e.sinar.visible && e.debu.visible);
  assert.equal(e.debu.material.uniforms.uT.value, 3);
  e.dispose();
});

test("hiasiTahap: lab dapat kabut sewarna latar, peta dapat glow di luar pass tepi, globe tidak disentuh", () => {
  const buat = (warna) => {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(warna);
    return { scene };
  };
  const lab = buat(0xcfc7b8);
  hiasiTahap("lab", lab, tentukanKualitas({}));
  assert.equal(lab.scene.fog.color.getHex(), 0xcfc7b8);
  const peta = buat(0xf3ece0);
  const tambah = hiasiTahap("peta", peta, tentukanKualitas({}));
  assert.equal(tambah.length, 1);
  assert.ok(peta.scene.userData.tanpaTepi.includes(tambah[0]), "glow tidak ikut pass normal, jadi tidak digarisi tinta");
  assert.equal(tambah[0].material.depthTest, false, "bidang peta yang lebih dekat tidak boleh memotong sisi bawah glow");
  assert.deepEqual(peta.scene.userData.titikCahaya, tambah, "adegan.js mengisi skala piksel titik lewat daftar ini");
  const globe = buat(0x1f2440);
  assert.deepEqual(hiasiTahap("globe", globe, tentukanKualitas({})), []);
  assert.equal(globe.scene.fog, null);
  const kosong = buat(0xf3ece0);
  assert.deepEqual(hiasiTahap("peta", kosong, tentukanKualitas({ paksa: "mati" })), []);
  const labMati = buat(0xcfc7b8);
  hiasiTahap("lab", labMati, tentukanKualitas({ paksa: "mati" }));
  assert.equal(labMati.scene.fog, null);
});

test("adegan.js: lapisan di shader tinta, tambahan target hanya AO setengah resolusi", () => {
  const kode = baca("components/stasiun/adegan.js").replace(/\/\/.*$/gm, "");
  assert.match(kode, /from "\.\/dunia\.js"/);
  assert.match(kode, /Object\.entries\(RAMP\)\.map\(\(\[nama, tingkat\]\) => \[nama, buatGradientMap\(!kualitas\.gradasi \? RAMP_LAMA : nama === "gedung" \? SORE\.ramp : tingkat\)\]\)/);
  // tombol tunggal: ?kualitas= hanya dibaca di mode uji
  assert.match(kode, /tentukanKualitas\(\{/);
  for (const u of ["luntur:", "langitAtas:", "langitBawah:", "vignette:", "butir:"]) assert.ok(kode.includes(u), `uniform ${u}`);
  // vignette dan butir dipasang sesudah konversi ruang warna, hanya di pass akhir
  const frag = kode.slice(kode.indexOf("fragmentShader: `"), kode.indexOf("depthTest: false", kode.indexOf("fragmentShader: `")));
  assert.ok(frag.lastIndexOf("butir") > frag.indexOf("#include <colorspace_fragment>"), "butir sesudah colorspace_fragment");
  // tint langit masuk sebelum campuran tinta (celah lantai-dinding menampakkan latar; tinta di sana tidak boleh bergeser warna)
  assert.ok(frag.indexOf("langitAtas, smoothstep") < frag.indexOf("mix(dasar, tinta"), "langit sebelum tinta");
  assert.doesNotMatch(frag, /c \+= mix\(langitBawah/);
  // tidak ada composer atau bloom; satu-satunya target tambahan adalah AO (ADR 0069)
  assert.doesNotMatch(kode, /EffectComposer|BloomEffect|UnrealBloomPass|UnrealBloom/);
  assert.equal((kode.match(/new THREE\.WebGLRenderTarget/g) ?? []).length, 5, "rtWarna, rtNormal, rtLapis, rtAO (ADR 0069), dan layar TV yang baru dibuat saat perpindahannya (ADR 0073)");
  assert.match(kode, /const rtAO = kualitas\.ao \? new THREE\.WebGLRenderTarget/);
  // AO dibaca sebelum papan tokoh digambar, supaya tokoh tidak meninggalkan lingkar terang
  assert.ok(kode.indexOf("quad.material = bahanAO") < kode.indexOf("isiLapis(sc, true)"), "AO sebelum papan tokoh");
  // visibilitas benda tanpa tepi dipulihkan ke keadaan semula, bukan dipaksa true
  assert.match(kode, /tanpa\.forEach\(\(o, i\) => \(o\.visible = lalu\[i\]\)\)/);
});

// Masukan Farrez 1 Des 2026: pola garis miring seperti dither di bawah kusen gelap jendela. Bukan shadow
// acne: kusen (0,25 x 2,3 x 0,3) dan dinding fasad (0,9 x 0,3) sama tebal dan sama pusat di z = 4, jadi
// muka depan dan belakangnya sebidang di y 0,4 sampai 0,9 dan kedalamannya bertarung (z-fighting); garis
// tinta dari tepi kedalaman menjadikannya hatch. Tes ini mencari muka kotak sebidang yang saling menimpa.
test("tidak ada dua kotak gedung dengan muka sebidang yang saling menimpa (z-fighting)", () => {
  const kotak = benda
    .filter((o) => o.bentuk === "kotak" && o.bahan !== "kaca" && o.kel?.startsWith("gedung"))
    .map((o) => ({ o }));
  const sumbu = [0, 1, 2];
  const temuan = [];
  for (let i = 0; i < kotak.length; i++)
    for (let j = i + 1; j < kotak.length; j++) {
      const [ba, bb] = pasangan(kotak[i].o, kotak[j].o); // diukur di kerangka gedungnya (gedung berputar miring)
      const [a, b] = [{ o: kotak[i].o, ...ba }, { o: kotak[j].o, ...bb }];
      // warna sama: bertarungpun tak terlihat (dinding samping dan fasad bertemu di bawah lantai)
      if (a.o.warna === b.o.warna) continue;
      for (const k of sumbu) {
        const lain = sumbu.filter((x) => x !== k);
        const tumpang = lain.every((x) => Math.min(a.max[x], b.max[x]) - Math.max(a.min[x], b.min[x]) > 1e-4);
        if (!tumpang) continue;
        for (const sisi of ["min", "max"]) if (Math.abs(a[sisi][k] - b[sisi][k]) < 1e-5) temuan.push(`${a.o.warna.toString(16)}/${b.o.warna.toString(16)} sumbu ${k} ${sisi} ${a[sisi][k].toFixed(3)}`);
      }
    }
  assert.deepEqual(temuan, []);
});
