// Adegan peta dan globe dibangun betulan di Node (three.js tanpa WebGL): menangkap impor yang hilang dan memeriksa
// perilaku nyata, bukan hanya teks sumber. Tekstur tidak dimuat (fetch tidak pernah selesai).
import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.fetch = () => new Promise(() => {});
const { buatPeta, buatGlobe } = await import("../components/stasiun/peta3d.js");
const { SUSUNAN_RUTE } = await import("../components/stasiun/peta.js");
const { JUMLAH_HUB, SIMPUL } = await import("../components/stasiun/jaringan.js");
const { VARIAN } = await import("../components/stasiun/satelit.js");

test("peta: jaringan tumbuh bertahap, kota menyala begitu rutenya sampai", () => {
  const { scene, atur } = buatPeta({ ramp: null, hp: false });
  const rute = scene.children.filter((o) => o.name === "rute" || o.name.startsWith("rute-"));
  const kota = scene.getObjectByName("kota");
  assert.equal(rute.length, SUSUNAN_RUTE.length);
  assert.equal(kota.count, SUSUNAN_RUTE.length);
  // menyala = warna jaringan, bukan abu-abu (warnanya bukan merah lagi, masukan Farrez 4 Des 2026)
  const abu = kota.instanceColor.array.slice(0, 3);
  const merah = () => { const w = kota.instanceColor.array; let n = 0; for (let i = 0; i < kota.count; i++) if (Math.hypot(w[i * 3] - abu[0], w[i * 3 + 1] - abu[1], w[i * 3 + 2] - abu[2]) > 0.1) n++; return n; };
  const tampak = () => rute.filter((r) => r.visible).length;

  atur(0);
  assert.equal(tampak(), 0, "awal: belum ada rute");
  assert.equal(merah(), 0);
  atur(0.15);
  assert.equal(tampak(), 1, "satu cabang dulu");
  assert.equal(merah(), 0, "belum sampai, kota masih abu-abu");
  atur(0.3);
  assert.equal(tampak(), 1);
  assert.equal(merah(), 1, "cabang pertama sampai: Surabaya merah");
  atur(0.55);
  assert.ok(tampak() > 3 && tampak() < SUSUNAN_RUTE.length, "melebar: tampak " + tampak());
  atur(1);
  assert.equal(tampak(), SUSUNAN_RUTE.length);
  assert.equal(merah(), SUSUNAN_RUTE.length, "semua kota tersambung");
  atur(0.3);
  assert.equal(merah(), 1, "gulir balik menarik jaringan kembali");
  // rute yang tumbuh: rentang gambar mengikuti k
  atur(0.2);
  const r0 = rute[0].geometry.drawRange.count;
  atur(0.25);
  assert.ok(rute[0].geometry.drawRange.count > r0);
});

test("globe: satu grup dunia berisi bumi, jaringan, cincin, satelit, dan stasiun; jaringan hanya saat diminta", () => {
  const { scene, atur, seret, info } = buatGlobe({ ramp: null, hp: false });
  const dunia = scene.getObjectByName("dunia");
  assert.ok(dunia);
  for (const v of VARIAN) assert.equal(scene.getObjectByName("satelit-" + v).parent, dunia);
  // stasiun modul lab dan lintasan merahnya ikut diputar (dulu tertinggal saat bumi ditarik, 2 Des 2026)
  assert.equal(scene.getObjectByName("stasiun").parent, dunia);
  assert.equal(scene.getObjectByName("bumi").parent, dunia);
  assert.equal(info().kota, SIMPUL.length);
  assert.ok(SIMPUL.length > JUMLAH_HUB + 400);
  const garis = scene.getObjectByName("jaringan-garis");
  atur(0, { jaringan: false, putar: false, tetap: false, dtNyata: 0 });
  assert.equal(garis.visible, false);
  atur(0, { jaringan: true, putar: true, tetap: true, dtNyata: 0 });
  assert.equal(garis.visible, true);
  // tarikan: kuaternion dunia berubah, satelit ikut karena anak grup
  const q0 = dunia.quaternion.clone();
  assert.equal(seret.aktif(), false);
  seret.mulai();
  seret.geser(0.5, 0.2, 0.016);
  atur(0.016, { jaringan: true, putar: true, tetap: true, dtNyata: 0.016 });
  assert.equal(seret.aktif(), true);
  assert.ok(dunia.quaternion.angleTo(q0) > 0.3, "dunia berputar mengikuti tarikan");
  seret.lepas(1);
  // kamera pergi: kembali ke arah dasar dengan waktu nyata walau jam globe beku
  for (let i = 0; i < 120; i++) atur(0.016, { jaringan: false, putar: false, tetap: false, dtNyata: 1 / 60 });
  assert.ok(dunia.quaternion.angleTo(q0) < 1e-3, "kembali ke dasar");
});

test("globe: rangkaDunia sama dengan letak stasiun yang tampak sesudah bumi ditarik, jadi kamera zoom mengikutinya", async () => {
  const THREE = await import("three");
  const { scene, atur, seret, rangkaDunia } = buatGlobe({ ramp: null, hp: false });
  const stasiun = scene.getObjectByName("stasiun");
  atur(5, { jaringan: true, putar: false, tetap: true, dtNyata: 0 });
  seret.mulai();
  seret.geser(1.1, 0.3, 0.016);
  seret.lepas(true);
  atur(5, { jaringan: true, putar: false, tetap: true, dtNyata: 0 });
  scene.updateMatrixWorld(true);
  const p = stasiun.getWorldPosition(new THREE.Vector3());
  const R = rangkaDunia(5);
  assert.ok(p.distanceTo(new THREE.Vector3(...R.pusat)) < 1e-6, "pusat rangka = posisi stasiun di layar");
  const sumbuZ = new THREE.Vector3(0, 0, 1).applyQuaternion(stasiun.getWorldQuaternion(new THREE.Quaternion()));
  assert.ok(sumbuZ.distanceTo(new THREE.Vector3(...R.z)) < 1e-6, "sisi jendela ikut terputar");
  const { rangkaStasiun } = await import("../components/stasiun/peta.js");
  assert.ok(new THREE.Vector3(...rangkaStasiun(5).pusat).distanceTo(p) > 1, "tarikan benar-benar memindahkan stasiun");
});

test("globe: serah terima dari peta memakai kulit peta di lapisan sendiri, latar siang ke angkasa, langit dan satelit tumbuh", async () => {
  const THREE = await import("three");
  const { POSE_PETA } = await import("../components/stasiun/peta.js");
  const { LATAR_PETA, LATAR_GLOBE } = await import("../components/stasiun/peta3d.js");
  const { scene, atur } = buatGlobe({ ramp: null, hp: false });
  const lapis = scene.userData.awan;
  const kulit = lapis.getObjectByName("kulit-peta");
  // kulit bukan anak adegan: pass normal (bahan pengganti) tidak boleh menggambarnya sebagai bola
  assert.equal(scene.getObjectByName("kulit-peta"), undefined);
  // di pass normal kulit melengkung sama (bahan sendiri); tanpa itu siluet bola tergaris tinta menembus peta datar
  assert.ok(kulit.userData.normal?.isShaderMaterial);
  assert.match(kulit.userData.normal.vertexShader, /float lv = lengkungDi\(aPeta, sLihat, lengkung\);/);
  assert.match(kulit.userData.normal.vertexShader, /datar \* \(1\. - lv\) \+ position \* lv/);
  // bagian jauh (lebih dari 29 derajat) melengkung lebih cepat; di dalamnya sama dengan lengkung seragam, jadi saat
  // tukar kota di Nusantara tetap berimpit (tests/stasiun-skala, ukur-skala-alat.mjs memakai lengkung seragam)
  assert.match(kulit.userData.normal.vertexShader, /return min\(1\., lengkung \* \(1\. \+ 2\. \* max\(0\., d - \.5\)\)\);/);
  // latar dasar untuk warna langit tetap angkasa walau latar adegan sedang siang
  assert.equal(scene.userData.latar.getHex(), LATAR_GLOBE);
  const { readFileSync } = await import("node:fs");
  assert.match(readFileSync("components/stasiun/adegan.js", "utf8"), /const dasar = tahap\[nama\]\.scene\.userData\.latar \?\? tahap\[nama\]\.scene\.background;/);
  const awal = { lengkung: 0, langit: 0, kulit: 1, malam: 0, lihat: POSE_PETA.lihat };
  atur(0, { serah: awal });
  assert.equal(lapis.visible, true);
  assert.equal(scene.background.getHex(), LATAR_PETA);
  assert.equal(scene.getObjectByName("langit").visible, false);
  assert.ok(scene.getObjectByName("stasiun").scale.x < 0.01, "stasiun belum tumbuh saat masih peta");
  atur(0.1, { serah: { ...awal, lengkung: 1, langit: 1, kulit: 0, malam: 1 } });
  assert.equal(lapis.visible, false);
  assert.equal(scene.background.getHex(), LATAR_GLOBE);
  assert.equal(scene.getObjectByName("langit").visible, true);
  // tanpa serah terima (babak penutup): keadaan akhir
  atur(0.2, {});
  assert.equal(lapis.visible, false);
  assert.equal(scene.background.getHex(), new THREE.Color(LATAR_GLOBE).getHex());
});
