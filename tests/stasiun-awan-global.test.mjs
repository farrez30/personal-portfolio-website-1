// Lapisan awan global dan kulit peta yang menutup bola (masukan Farrez 4 Des 2026: awan terasa terkumpul di Indonesia,
// tepi kutub kulit peta tampak di HP). Shader diperiksa lewat onBeforeCompile yang dijalankan di Node.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";

globalThis.fetch = () => new Promise(() => {});
const { tutupAwan, MUNCUL_PETA } = await import("../components/stasiun/awanGlobal.js");
const { keBola, KOTA_PETA } = await import("../components/stasiun/peta.js");
const { buatPeta, buatGlobe } = await import("../components/stasiun/peta3d.js");
const { poseAnchor, poseAntara, ANCHOR_V5 } = await import("../components/stasiun/naskah.js");

const shader = (m) => {
  const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
  m.onBeforeCompile(sh);
  return sh;
};

test("awan global: menutup seluruh bumi, lebih rapat di khatulistiwa daripada di lintang gurun", () => {
  const pita = {};
  let [tot, n] = [0, 0];
  for (let lat = -80; lat <= 80; lat += 4)
    for (let lon = -180; lon < 180; lon += 4) {
      const c = tutupAwan(keBola(lon, lat, 1)) > 0.5 ? 1 : 0;
      const w = Math.cos((lat * Math.PI) / 180);
      [tot, n] = [tot + c * w, n + w];
      const b = Math.abs(lat) < 10 ? "khatulistiwa" : Math.abs(lat) >= 18 && Math.abs(lat) <= 32 ? "gurun" : "lain";
      (pita[b] ??= [0, 0])[0] += c * w;
      pita[b][1] += w;
    }
  const rata = tot / n;
  // bumi nyata sekitar 67% (NASA MODIS); di sini lebih jarang supaya peta dan jaringan tetap terbaca
  assert.ok(rata > 0.2 && rata < 0.5, `tutupan rata-rata ${rata}`);
  const [k, g] = [pita.khatulistiwa[0] / pita.khatulistiwa[1], pita.gurun[0] / pita.gurun[1]];
  assert.ok(k > g + 0.1, `khatulistiwa ${k}, gurun ${g}`);
  // ada awan jauh dari Indonesia (bukan gugus lokal) dan ada celah di Nusantara
  const jauh = [[-60, 40], [10, 50], [-120, -30], [30, -20]].map(([lon, lat]) => tutupAwan(keBola(lon, lat, 1)));
  assert.ok(jauh.some((c) => c > 0.5), "tidak ada awan di luar Asia Tenggara");
  assert.ok(Object.values(KOTA_PETA).some(([lon, lat]) => tutupAwan(keBola(lon, lat, 1)) < 0.5), "semua kota tertutup awan");
});

test("awan global: peta datar, kulit peta, dan bumi memakai fungsi yang sama; di peta muncul sesudah awan 3D", () => {
  const peta = buatPeta({ ramp: null, hp: false }).scene.getObjectByName("peta").material;
  const g = buatGlobe({ ramp: null, hp: false });
  const kulit = g.scene.userData.awan.getObjectByName("kulit-peta").material;
  const bumi = g.scene.getObjectByName("bumi").material;
  for (const [nama, m] of [["peta", peta], ["kulit", kulit], ["bumi", bumi]]) {
    const sh = shader(m);
    assert.match(sh.fragmentShader, /float nilaiTutup\(vec3 d, int n\)/, nama);
    assert.match(sh.fragmentShader, /lapisAwan\(/, nama);
  }
  const fp = shader(peta).fragmentShader;
  assert.match(fp, /lapisAwan\(diffuseColor\.rgb, arahPeta\(vPosPeta\)/);
  assert.match(fp, new RegExp(`smoothstep\\(${MUNCUL_PETA.tinggi[0]}\\., ${MUNCUL_PETA.tinggi[1]}\\., cameraPosition\\.y\\)`));
  // di luar jangkauan dek awan 3D (jarak dari Jakarta) awan global sudah penuh sejak tukar
  assert.match(fp, new RegExp(`smoothstep\\(${MUNCUL_PETA.jarak[0]}\\., ${MUNCUL_PETA.jarak[1]}\\., distance\\(vPosPeta\\.xz`));
  // kamera peta di pose babak (layar lebar dan tegak) sudah di atas MUNCUL_PETA, jadi awan peta penuh saat ditukar ke
  // kulit (yang selalu penuh)
  const i = ANCHOR_V5.findIndex((a) => a.id === "langkah-kecil");
  for (const tegak of [false, true]) assert.ok(poseAnchor(i, tegak).posisi[1] > MUNCUL_PETA.tinggi[1], `pose peta tegak=${tegak}`);
  // saat tukar kota ke peta awan global belum tampak (awan 3D yang menutup layar)
  const iKota = ANCHOR_V5.findIndex((a) => a.id === "ramai");
  for (const tegak of [false, true]) {
    const [a, z] = [poseAnchor(iKota, tegak), poseAnchor(iKota + 1, tegak)];
    for (let e = 0; e <= 1; e += 0.01) {
      const p = poseAntara(iKota, iKota + 1, a, z, e, { tegak });
      const q = p.tahap === "peta" ? p : p.silang;
      if (p.silang) assert.ok(q.posisi[1] <= MUNCUL_PETA.tinggi[0] + 5, `e=${e.toFixed(2)} tegak=${tegak}: awan global sudah tampak saat tukar (${q.posisi[1]})`);
    }
  }
});

test("kulit peta menutup seluruh bola dan bidang datarnya melewati kedua kutub", () => {
  const g = buatGlobe({ ramp: null, hp: true });
  const k = g.scene.userData.awan.getObjectByName("kulit-peta");
  const geo = k.geometry;
  const luar = geo.getAttribute("aLuar").array;
  assert.equal(Math.max(...luar), 1, "ada baris lewat kutub");
  assert.equal(Math.min(...luar), 0);
  // bidang datar: sebaran lintang dan bujur jauh melewati kotak peta lama (-90..75, 20..220)
  const p = geo.getAttribute("aPeta").array;
  let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let n = 0; n < p.length; n += 2) [x0, x1, z0, z1] = [Math.min(x0, p[n]), Math.max(x1, p[n]), Math.min(z0, p[n + 1]), Math.max(z1, p[n + 1])];
  assert.ok(z1 - z0 >= 6 * 250, `bentang lintang ${(z1 - z0) / 6} derajat`);
  assert.ok(x1 - x0 >= 6 * 359, `bentang bujur ${(x1 - x0) / 6} derajat`);
  // di bola semua titik di permukaan (baris lewat kutub melipat ke seberang kutub, tidak keluar bola)
  const pos = geo.getAttribute("position").array;
  for (let n = 0; n < pos.length; n += 3) assert.ok(Math.abs(Math.hypot(pos[n], pos[n + 1], pos[n + 2]) - 100.2) < 1e-3);
  // pass normal menandai bagian yang memudar (alfa 0,5) dan pass akhir tidak menarik garis tinta di sana
  assert.match(k.userData.normal.fragmentShader, /pudar < \.97 \? \.5 : 1\./);
  assert.match(readFileSync("components/stasiun/adegan.js", "utf8"), /if \(pudar0 \|\| abs\(texture2D\(tNormal, vUv \+ arah\[i\]\)\.a - \.5\) < \.2\) continue;/);
  // di luar kotak peta Nusantara: tekstur siang bumi (warna sama), dengan bujur di atas 180 (perlu RepeatWrapping)
  const fk = shader(k.material).fragmentShader;
  assert.match(fk, /texture2D\(tSiang, vBumiUv\)/);
  assert.match(readFileSync("components/stasiun/peta3d.js", "utf8"), /t\.wrapS = THREE\.RepeatWrapping;\r?\n    seragamBumi\.tSiang\.value = t;/);
});

test("kulit peta tidak mengambil baris tepi tekstur (garis tinta penuh di kedua kutub)", () => {
  const geo = buatGlobe({ ramp: null, hp: false }).scene.userData.awan.getObjectByName("kulit-peta").geometry;
  const v = geo.getAttribute("aBumiUv").array;
  for (let n = 1; n < v.length; n += 2) assert.ok(v[n] > 0.004 && v[n] < 0.996, `v bumi ${v[n]}`);
});

test("awan global: tutupan sekitar 20% (revisi 8 Des 2026), dan Asia Tenggara tidak tertutup", async () => {
  const { keBola } = await import("../components/stasiun/peta.js");
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  let tutup = 0;
  const N = 20000;
  for (let i = 0; i < N; i++) {
    const z = 2 * rnd() - 1, t = 2 * Math.PI * rnd(), r = Math.sqrt(1 - z * z);
    if (tutupAwan([r * Math.cos(t), z, r * Math.sin(t)]) > 0.5) tutup++;
  }
  assert.ok(tutup / N > 0.17 && tutup / N < 0.23, `global ${(100 * tutup / N).toFixed(1)}%`);
  let sea = 0;
  const M = 6000;
  for (let i = 0; i < M; i++) {
    const [x, y, z] = keBola(95 + 46 * rnd(), -11 + 19 * rnd(), 1);
    if (tutupAwan([x, y, z]) > 0.5) sea++;
  }
  assert.ok(sea / M < 0.08, `Asia Tenggara ${(100 * sea / M).toFixed(1)}%`);
});
