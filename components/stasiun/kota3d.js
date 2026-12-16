// Kota cerita v5 (F4) sebagai mesh three.js. Data dari kota.js; di sini semua benda diam digabung
// jadi satu geometri berindeks berwarna titik (satu draw call per pass, kota di bawah 100 ribu
// verteks), plus yang bergerak: mobil yang berkeliling blok, bilah turbin dan drone distrik sektor,
// benang sinyal ala film Lucy dari tiap mobil, gedung, dan sektor ke antena atap lalu ke suar gedung
// klien, dan pita jendela yang menyala saat senja (kotaHidup.js, ADR 0042). Pohon memakai ikosahedron tanpa pembagian dengan
// normal halus: dari ratusan meter bentuknya tetap bulat dan garis tinta tidak muncul di sisi dalamnya.
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { susunKota, kulitGedung, dataMobil, posisiMobil, jumlahTampak, MOBIL, ATAP_KLIEN, TANAH } from "./kota.js";
import { TURBIN, pusatRotor, sumberDiam, hubTerdekat, titikBenang, SUAR_KLIEN, BENANG, SENJA } from "./kotaHidup.js";
import { ukuranPohon, SEL, susunHalte, kotakHalte } from "./kotaRinci.js";
import { susunLalin, susunOrang, susunDrone, posisiOrang, posisiDrone, faseLampu, skalaBatasTabel } from "./kotaLalin.js";
import { gambarAtlasFasad, gambarAtlasMarka, LEBAR_ATLAS, TINGGI_ATLAS } from "./kotaAtlas.js";
import { buatAwan } from "./awan3d.js";

// Geometri cetakan berindeks (ukuran 1), lalu digandakan per benda: digeser dan diskalakan, normal
// ikut skala tak seragam (dibagi skala, lalu dinormalkan). `halus`: normal = arah titik dari pusat.
function cetakan(g, halus = false) {
  let n = g;
  if (halus) {
    n = g.index ? g.toNonIndexed() : g;
    const p = n.attributes.position;
    const nm = n.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).normalize();
      nm.setXYZ(i, v.x, v.y, v.z);
    }
    n.deleteAttribute("uv");
    n = mergeVertices(n);
  }
  return { pos: n.attributes.position.array, nor: n.attributes.normal.array, idx: n.index.array };
}

function gandakan(c, data, ubah) {
  const per = c.pos.length;
  const nv = per / 3;
  const pos = new Float32Array(per * data.length);
  const nor = new Float32Array(per * data.length);
  const war = new Float32Array(per * data.length);
  const idx = new Uint32Array(c.idx.length * data.length);
  const w = new THREE.Color();
  data.forEach((d, k) => {
    const { t, s, warna } = ubah(d);
    w.set(warna);
    const o = k * per;
    for (let i = 0; i < per; i += 3) {
      pos[o + i] = c.pos[i] * s[0] + t[0];
      pos[o + i + 1] = c.pos[i + 1] * s[1] + t[1];
      pos[o + i + 2] = c.pos[i + 2] * s[2] + t[2];
      const nx = c.nor[i] / s[0];
      const ny = c.nor[i + 1] / s[1];
      const nz = c.nor[i + 2] / s[2];
      const j = Math.hypot(nx, ny, nz) || 1;
      nor[o + i] = nx / j;
      nor[o + i + 1] = ny / j;
      nor[o + i + 2] = nz / j;
      war[o + i] = w.r;
      war[o + i + 1] = w.g;
      war[o + i + 2] = w.b;
    }
    for (let i = 0; i < c.idx.length; i++) idx[k * c.idx.length + i] = c.idx[i] + k * nv;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.BufferAttribute(war, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

// Kumpulan segi empat datar (normal ke atas) berwarna: dua segitiga per segi empat.
function datar(sudut, warna) {
  const g = new THREE.BufferGeometry();
  const n = sudut.length / 12;
  const idx = new Uint32Array(n * 6);
  for (let i = 0; i < n; i++) idx.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3], i * 6);
  g.setAttribute("position", new THREE.Float32BufferAttribute(sudut, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(new Array(n * 4).fill([0, 1, 0]).flat(), 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(warna, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

// Pita datar (jalan, sungai, tol, kabel) dari garis tengah: satu segi empat per ruas. Tiap titik punya dua tepi yang
// dipakai bersama oleh ruas di kiri dan kanannya (sambungan miter), jadi di belokan tidak ada celah di sisi luar atau
// tumpang tindih sebidang di sisi dalam. Dulu tiap ruas memakai tegak lurusnya sendiri: tepi sungai bertangga, dan garis
// putih tepi atau tanah muncul di air sebagai garis tipis tiap 20 m (potret zoom 9 Des 2026).
export function tepiPita(titik, lebar) {
  const arah = (a, b) => {
    const d = [b[0] - a[0], b[1] - a[1]];
    const j = Math.hypot(...d) || 1;
    return [-d[1] / j, d[0] / j];
  };
  return titik.map((p, i) => {
    const a = i > 0 ? arah(titik[i - 1], p) : arah(p, titik[i + 1]);
    const b = i + 1 < titik.length ? arah(p, titik[i + 1]) : a;
    let m = [a[0] + b[0], a[1] + b[1]];
    const l = Math.hypot(...m) || 1;
    m = [m[0] / l, m[1] / l];
    // panjang miter = setengah lebar dibagi kosinus setengah sudut, dijepit supaya belokan tajam tidak menusuk
    const k = Math.min(3, 1 / Math.max(1e-3, m[0] * a[0] + m[1] * a[1]));
    return [m[0] * (lebar / 2) * k, m[1] * (lebar / 2) * k];
  });
}
function pita({ titik, lebar, y, warna }) {
  const pos = [];
  const w = new THREE.Color(warna);
  const n = tepiPita(titik, lebar);
  for (let i = 0; i + 1 < titik.length; i++) {
    const [a, b] = [titik[i], titik[i + 1]];
    pos.push(a[0] + n[i][0], y, a[1] + n[i][1], a[0] - n[i][0], y, a[1] - n[i][1], b[0] + n[i + 1][0], y, b[1] + n[i + 1][1], b[0] - n[i + 1][0], y, b[1] - n[i + 1][1]);
  }
  return datar(pos, new Array(pos.length / 3).fill([w.r, w.g, w.b]).flat());
}

// Kotak tanpa muka bawah (20 verteks, bukan 24): alas gedung, pad, dan batang tidak pernah terlihat dari atas tanah.
function kotakTanpaAlas() {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const buang = 12; // muka ke-4 (-y): verteks 12..15
  const [p, n] = [g.attributes.position, g.attributes.normal];
  const pos = [];
  const nor = [];
  for (let v = 0; v < p.count; v++) {
    if (v >= buang && v < buang + 4) continue;
    pos.push(p.getX(v), p.getY(v), p.getZ(v));
    nor.push(n.getX(v), n.getY(v), n.getZ(v));
  }
  // indeks asli BoxGeometry per muka dipakai ulang, tanpa muka -y; nomor verteks sesudahnya turun empat
  const asli = g.index.array;
  const hasil = [];
  for (let f = 0; f < 6; f++) {
    if (f === 3) continue;
    const dari = f * 6;
    const geser = f > 3 ? -4 : 0;
    for (let k = 0; k < 6; k++) hasil.push(asli[dari + k] + geser);
  }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), idx: Uint32Array.from(hasil) };
}

// Batang tegak (batang pohon, tiang): prisma segitiga tanpa tutup, 12 verteks bukan 24.
function prismaTegak() {
  const pos = [];
  const nor = [];
  const idx = [];
  const sudut = [0, 1, 2].map((i) => (Math.PI / 2) + (i * Math.PI * 2) / 3);
  const r = 0.58;
  for (let i = 0; i < 3; i++) {
    const [a, b] = [sudut[i], sudut[(i + 1) % 3]];
    const tengah = (a + b) / 2;
    const o = pos.length / 3;
    pos.push(Math.cos(a) * r, -0.5, Math.sin(a) * r, Math.cos(b) * r, -0.5, Math.sin(b) * r, Math.cos(b) * r, 0.5, Math.sin(b) * r, Math.cos(a) * r, 0.5, Math.sin(a) * r);
    for (let j = 0; j < 4; j++) nor.push(Math.cos(tengah), 0, Math.sin(tengah));
    idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
  }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), idx: Uint32Array.from(idx) };
}

// Atap pelana tanpa alas: dua lereng dan dua segitiga gable, bubungan sepanjang sumbu x (sumbu 0) atau z (sumbu 1); ukuran 1.
function pelana(sumbu) {
  const [a, b] = [[-0.5, -0.5], [0.5, 0.5]];
  const pos = [];
  const nor = [];
  const idx = [];
  const muka = (titik, n) => {
    const o = pos.length / 3;
    for (const t of titik) {
      pos.push(...t);
      nor.push(...n);
    }
    idx.push(o, o + 1, o + 2);
    if (titik.length === 4) idx.push(o, o + 2, o + 3);
  };
  const [x0, x1, z0, z1] = [a[0], b[0], a[1], b[1]];
  const miring = Math.hypot(1, 0.5);
  // lereng depan (z+) dan belakang (z-)
  muka([[x0, -0.5, z1], [x1, -0.5, z1], [x1, 0.5, 0], [x0, 0.5, 0]], [0, 0.5 / miring, 1 / miring]);
  muka([[x1, -0.5, z0], [x0, -0.5, z0], [x0, 0.5, 0], [x1, 0.5, 0]], [0, 0.5 / miring, -1 / miring]);
  muka([[x1, -0.5, z1], [x1, -0.5, z0], [x1, 0.5, 0]], [1, 0, 0]);
  muka([[x0, -0.5, z0], [x0, -0.5, z1], [x0, 0.5, 0]], [-1, 0, 0]);
  if (sumbu === 1) {
    // putar 90 derajat di sumbu y: (x, z) -> (z, -x)
    for (let i = 0; i < pos.length; i += 3) {
      [pos[i], pos[i + 2]] = [pos[i + 2], -pos[i]];
      [nor[i], nor[i + 2]] = [nor[i + 2], -nor[i]];
    }
  }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), idx: Uint32Array.from(idx) };
}

// Dekal: segi empat tegak (fasad) atau datar (marka) dengan koordinat tekstur; urutan sudut (0, 1, 2, 2, 1, 3).
function geometriDekal(sudut, uv, atribut = {}) {
  const n = sudut.length / 12;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(sudut), 3));
  g.setAttribute("uv", new THREE.BufferAttribute(Float32Array.from(uv), 2));
  for (const [nama, [data, lebar]] of Object.entries(atribut)) g.setAttribute(nama, new THREE.BufferAttribute(Float32Array.from(data), lebar));
  g.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: n * 6 }, (_, k) => Math.floor(k / 6) * 4 + [0, 1, 2, 2, 1, 3][k % 6]), 1));
  return g;
}

// Fasad berjendela: satu geometri, satu bahan. Bahan dasar MeshBasicMaterial (kabut, warna, ambang alfa bawaan) dengan shader
// yang mengambil petak atlas per bay dan lantai: lapisan cat tetap, lapisan kaca berwarna `color` (siang biru pucat,
// senja kuning) dan tiap jendela menyala atau padam menurut hash bay-nya; hanya separuh lebih jendela menyala di malam hari.
function bahanFasad() {
  const atlas = new THREE.DataTexture(gambarAtlasFasad(), LEBAR_ATLAS, TINGGI_ATLAS, THREE.RGBAFormat, THREE.UnsignedByteType);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.generateMipmaps = true;
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  atlas.magFilter = THREE.LinearFilter;
  atlas.anisotropy = 4;
  atlas.needsUpdate = true;
  const malam = { value: 0 };
  const bahan = new THREE.MeshBasicMaterial({ color: SENJA.jendelaSiang, alphaTest: 0.5, fog: true });
  bahan.userData.malam = malam;
  bahan.userData.atlas = atlas;
  bahan.onBeforeCompile = (sh) => {
    sh.uniforms.atlas = { value: atlas };
    sh.uniforms.malam = malam;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 ufas;\nattribute vec2 fas;\nvarying vec2 vUf;\nvarying vec2 vFas;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvUf = ufas;\nvFas = fas;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D atlas;\nuniform float malam;\nvarying vec2 vUf;\nvarying vec2 vFas;\nfloat h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }")
      .replace(
        "#include <map_fragment>",
        `vec2 f = clamp(fract(vUf), 0.004, 0.996);
        vec2 id = floor(vUf);
        vec2 dx = dFdx(vUf) * vec2(${(1 / SEL.jumlah).toFixed(5)}, 0.5);
        vec2 dy = dFdy(vUf) * vec2(${(1 / SEL.jumlah).toFixed(5)}, 0.5);
        float u = (vFas.x + f.x) * ${(1 / SEL.jumlah).toFixed(5)};
        vec4 cat = textureGrad(atlas, vec2(u, 0.5 + 0.5 * f.y), dx, dy);
        vec4 kc = textureGrad(atlas, vec2(u, 0.5 * f.y), dx, dy);
        float h = h21(id + vFas.y * 37.0);
        float nyala = step(0.42, h);
        float redup = mix(0.92, mix(0.22, 1.0, nyala) * (0.78 + 0.22 * h21(id * 1.7 + 3.0)), malam);
        float ada = step(0.5, cat.a);
        diffuseColor = vec4(mix(diffuse * kc.r * redup, cat.rgb, ada), max(step(0.5, kc.a), ada));`,
      );
  };
  return bahan;
}

function bahanMarka() {
  const { data, lebar, tinggi } = gambarAtlasMarka();
  const tek = new THREE.DataTexture(data, lebar, tinggi, THREE.RGBAFormat, THREE.UnsignedByteType);
  tek.colorSpace = THREE.SRGBColorSpace;
  tek.wrapS = THREE.RepeatWrapping;
  tek.generateMipmaps = true;
  tek.minFilter = THREE.LinearMipmapLinearFilter;
  tek.magFilter = THREE.LinearFilter;
  tek.needsUpdate = true;
  return new THREE.MeshBasicMaterial({ map: tek, alphaTest: 0.5, fog: true, color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}

const WARNA_LENSA = { merah: 0xff6a55, kuning: 0xffd45a, hijau: 0x62e08a, mati: 0x4b4a5c };
const WARNA_LENSA_AKTIF = [WARNA_LENSA.hijau, WARNA_LENSA.kuning, WARNA_LENSA.merah];

// Kota dibangun bertahap: tiap `yield` adalah titik henti antar tahap, supaya pemanggil yang membangunnya saat senggang
// (adegan.js) menyela tiap tahap dan tidak menahan satu bingkai ratusan milidetik di tengah gulir (uji gulir --nyata,
// 16 Des 2026: satu callback senggang 321 ms). `buatKota` menjalankan semua tahap sekaligus untuk pemanggil yang
// membutuhkannya seketika dan untuk tes.
export function buatKota(opsi) {
  const tahap = buatKotaBertahap(opsi);
  for (;;) {
    const r = tahap.next();
    if (r.done) return r.value;
  }
}

export function* buatKotaBertahap({ bahanToon, hp }) {
  const k = susunKota();
  yield;
  const kotak = kotakTanpaAlas();
  const limas = new THREE.ConeGeometry(0.72, 1, 4, 1, true);
  limas.rotateY(Math.PI / 4);
  const atap = cetakan(limas);
  const bola = cetakan(new THREE.IcosahedronGeometry(0.5, 0), true);
  const kerucut = cetakan(new THREE.ConeGeometry(0.5, 1, 6, 1, true));
  const jenisPohon = [0, 1, 2, 3].map((j) => k.pohon.filter((p) => (p[5] ?? 0) === j));
  const bagian = [
    gandakan(kotak, k.kotak, ([x, y, z, sx, sy, sz, warna]) => ({ t: [x, y, z], s: [sx, sy, sz], warna })),
    gandakan(prismaTegak(), k.batang, ([x, y, z, sx, sy, sz, warna]) => ({ t: [x, y, z], s: [sx, sy, sz], warna })),
    gandakan(atap, k.atap, ([x, y, z, sx, sy, sz, warna]) => ({ t: [x, y, z], s: [sx, sy, sz], warna })),
    ...[0, 1].map((sb) => gandakan(cetakan(pelanaGeo(sb)), k.prisma.filter((q) => q[7] === sb), ([x, y, z, sx, sy, sz, warna]) => ({ t: [x, y, z], s: [sx, sy, sz], warna }))),
    ...jenisPohon.map((daftar, j) =>
      gandakan(j === 1 ? kerucut : bola, daftar, ([x, y, z, d, warna]) => {
        const [sx, sy, sz] = ukuranPohon(j, d);
        return { t: [x, y, z], s: [sx, sy, sz], warna };
      }),
    ),
    ...k.pita.map(pita),
  ];
  yield;
  // petak tanah: yang pertama seluas cakrawala, sisanya sedikit di atasnya
  const sudut = [];
  const warnaTanah = [];
  const w = new THREE.Color();
  k.petak.forEach(([x, z, lebar, dalam, c], i) => {
    const y = i ? -3.58 : -3.6;
    sudut.push(x - lebar / 2, y, z - dalam / 2, x - lebar / 2, y, z + dalam / 2, x + lebar / 2, y, z - dalam / 2, x + lebar / 2, y, z + dalam / 2);
    w.set(c);
    for (let v = 0; v < 4; v++) warnaTanah.push(w.r, w.g, w.b);
  });
  // trotoar, bibir jalan, dan jalur taman: segi empat datar di atas pad (urutan yang sama dengan petak)
  for (const [x0, z0, x1, z1, y, c] of k.datar) {
    sudut.push(x0, y, z0, x0, y, z1, x1, y, z0, x1, y, z1);
    w.set(c);
    for (let v = 0; v < 4; v++) warnaTanah.push(w.r, w.g, w.b);
  }
  const nPetak = sudut.length / 12;
  const tanah = datar(sudut, warnaTanah);
  // datar() memutar urutan untuk pita; petak memakai urutan kolom (0, 1, 2, 2, 1, 3)
  tanah.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: nPetak * 6 }, (_, n) => Math.floor(n / 6) * 4 + [0, 1, 2, 2, 1, 3][n % 6]), 1));
  bagian.push(tanah);
  yield;
  const { bawah, atas } = kulitGedung();
  const benda = (daftar) => gandakan(kotak, daftar, (o) => ({ t: o.m.slice(12, 15), s: o.ukuran, warna: o.warna }));
  bagian.push(benda(bawah));
  // halte bus (di tepi blok sebelah lintasan bus) masuk mesh yang sama
  const lalin = susunLalin(k.tata);
  const halte = susunHalte(k.tata, lalin);
  bagian.push(gandakan(kotak, kotakHalte(halte), ([x, y, z, sx, sy, sz, warna]) => ({ t: [x, y, z], s: [sx, sy, sz], warna })));

  yield;
  const diam = new THREE.Mesh(mergeGeometries(bagian), bahanToon);
  bagian.forEach((g) => g.dispose());
  diam.name = "kota";
  yield;

  // Pelat di atas kantor, lantai 3, dan atap: disembunyikan selama kamera di dalam gedung.
  const kulitAtas = new THREE.Mesh(benda(atas), bahanToon);
  kulitAtas.name = "kulit-atas";

  // Kendaraan: satu InstancedMesh, lima jenis lewat skala (kotaLalin.js JENIS). Badan, kabin, kaca, empat roda, lampu.
  const nMobil = hp ? MOBIL.jumlah / 2 : MOBIL.jumlah;
  const [pj, tg, lb] = MOBIL.ukuran;
  const bagianKend = [];
  const warnaBagian = (g, c) => {
    g.setAttribute("color", new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(c).flat(), 3));
    g.deleteAttribute("uv");
    return g.index ? g.toNonIndexed() : g;
  };
  const tambah = (ukur, pos, c) => bagianKend.push(warnaBagian(new THREE.BoxGeometry(...ukur).translate(...pos), c));
  // empat bagian saja (48 segitiga per kendaraan): badan, kabin, pita kaca, dan balok roda gelap sepanjang as
  tambah([pj, tg * 0.47, lb], [0, -tg * 0.1, 0], [1, 1, 1]); // badan
  tambah([pj * 0.56, tg * 0.37, lb * 0.88], [-pj * 0.04, tg * 0.32, 0], [1, 1, 1]); // kabin
  tambah([pj * 0.575, tg * 0.23, lb * 0.9], [-pj * 0.04, tg * 0.32, 0], [0.33, 0.4, 0.52]); // kaca
  tambah([pj * 0.78, tg * 0.3, lb * 1.02], [0, -tg * 0.33, 0], [0.2, 0.2, 0.24]); // roda dan kolong
  const gMobil = mergeGeometries(bagianKend);
  const mobil = new THREE.InstancedMesh(gMobil, bahanToon, nMobil);
  mobil.name = "mobil";
  // batas bola instance tidak dihitung ulang tiap bingkai; kota hanya digambar saat terlihat
  mobil.frustumCulled = false;
  yield;
  const dMobil = Array.from({ length: nMobil }, (_, j) => dataMobil(j));
  dMobil.forEach((m, j) => mobil.setColorAt(j, w.set(m.warna)));

  // Lampu depan dan lampu rem: bidang tegak (2 segitiga) di tiap ujung, mesh sendiri yang memakai matriks instance mobil
  // (tanpa salinan per bingkai). Bahan tak berbayang, jadi lampu tetap berwarna dan lebih terang saat senja (aturSenja).
  const bidangLampu = (x, ry, c) => warnaBagian(new THREE.PlaneGeometry(lb * 0.8, tg * 0.1).rotateY(ry).translate(x, -tg * 0.08, 0), c);
  const bahanLampuKend = new THREE.MeshBasicMaterial({ vertexColors: true });
  const lampuMobil = new THREE.InstancedMesh(mergeGeometries([bidangLampu(pj * 0.502, Math.PI / 2, [1, 0.95, 0.7]), bidangLampu(-pj * 0.502, -Math.PI / 2, [0.9, 0.15, 0.15])]), bahanLampuKend, nMobil);
  lampuMobil.name = "lampu-mobil";
  lampuMobil.frustumCulled = false;
  lampuMobil.instanceMatrix = mobil.instanceMatrix;
  bahanLampuKend.color.setScalar(0.5);

  // Mobil parkir di lajur tepi (kotaRinci.js `parkir`): diam, satu draw call, matriks diisi sekali.
  const parkir = new THREE.InstancedMesh(gMobil, bahanToon, Math.max(1, k.parkir.length));
  parkir.name = "parkir";
  parkir.count = k.parkir.length;
  k.parkir.forEach((c, j) => {
    parkir.setMatrixAt(j, new THREE.Matrix4().compose(new THREE.Vector3(c.x, MOBIL.y, c.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.ry), new THREE.Vector3(1, 1, 1)));
    parkir.setColorAt(j, w.set(c.warna));
  });
  parkir.instanceMatrix.needsUpdate = true;

  // Bilah turbin angin: tiga bilah per rotor, berputar di bidang menghadap kota (sumbu z).
  const gBilah = new THREE.BoxGeometry(TURBIN.lebarBilah, TURBIN.bilah, 0.8).translate(0, TURBIN.bilah / 2 + 1.2, 0);
  gBilah.setAttribute("color", new THREE.Float32BufferAttribute(new Array(gBilah.attributes.position.count * 3).fill(1), 3));
  const bilah = new THREE.InstancedMesh(gBilah, bahanToon, TURBIN.jumlah * 3);
  bilah.name = "bilah-turbin";
  bilah.frustumCulled = false;
  // Drone: badan, empat baling, dan parsel tergantung. Sebagian mengorbit tinggi di atas kota, sebagian kurir antar-atap dekat kampus.
  const nOrbit = hp ? 3 : 6;
  const kurir = susunDrone(k.tata, hp ? 6 : 14);
  const nDrone = nOrbit + kurir.length;
  const bagianDrone = [new THREE.BoxGeometry(3, 1.4, 3), ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => new THREE.BoxGeometry(2.4, 0.3, 2.4).translate(sx * 2.6, 0.7, sz * 2.6)))].map((g) => warnaBagian(g, [1, 1, 1]));
  bagianDrone.push(warnaBagian(new THREE.BoxGeometry(2, 1.8, 2).translate(0, -2, 0), [0.95, 0.8, 0.55]));
  const gDrone = mergeGeometries(bagianDrone);
  const drone = new THREE.InstancedMesh(gDrone, bahanToon, nDrone);
  drone.name = "drone";
  drone.frustumCulled = false;
  for (let j = 0; j < nDrone; j++) drone.setColorAt(j, w.set([0x4b4a5c, 0xfffaf0, 0xa9c4ec][j % 3]));

  // Pejalan kaki: badan dan kepala, bergoyang kecil saat berjalan, diam saat menunggu lampu.
  const ow = susunOrang(k.tata, hp);
  const bagianOrang = [warnaBagian(new THREE.BoxGeometry(1, 1.0, 0.7).translate(0, 1.4, 0), [1, 1, 1]), warnaBagian(new THREE.BoxGeometry(0.42, 0.9, 0.5).translate(-0.26, 0.45, 0), [0.28, 0.3, 0.38]), warnaBagian(new THREE.BoxGeometry(0.42, 0.9, 0.5).translate(0.26, 0.45, 0), [0.28, 0.3, 0.38]), warnaBagian(new THREE.BoxGeometry(0.75, 0.75, 0.75).translate(0, 2.3, 0), [1, 0.86, 0.76])];
  const orang = new THREE.InstancedMesh(mergeGeometries(bagianOrang), bahanToon, ow.orang.length);
  orang.name = "orang";
  orang.frustumCulled = false;
  ow.orang.forEach((o, j) => orang.setColorAt(j, w.set(o.warna)));

  yield;
  // Fasad berjendela: dekal tegak di tiap muka gedung, satu draw call (bahanFasad).
  const sf = [];
  const uvf = [];
  const ufas = [];
  const fas = [];
  for (const [x, y, z, lebar, tinggi, sumbu, arah, ulangU, ulangV, sel, seed] of k.fasad) {
    const [hx, hy] = [lebar / 2, tinggi / 2];
    // urutan sudut dipilih supaya muka depan (CCW) menghadap ke luar gedung
    const c = sumbu === "x" ? [[-hx * arah, -hy, 0], [hx * arah, -hy, 0], [-hx * arah, hy, 0], [hx * arah, hy, 0]] : [[0, -hy, hx * arah], [0, -hy, -hx * arah], [0, hy, hx * arah], [0, hy, -hx * arah]];
    c.forEach(([dx, dy, dz], i) => {
      sf.push(x + dx, y + dy, z + dz);
      uvf.push(i & 1 ? ulangU : 0, i & 2 ? ulangV : 0);
      ufas.push(i & 1 ? ulangU : 0, i & 2 ? ulangV : 0);
      fas.push(sel, seed);
    });
  }
  const gFasad = geometriDekal(sf, uvf, { ufas: [ufas, 2], fas: [fas, 2] });
  const bahanJendela = bahanFasad();
  const jendela = new THREE.Mesh(gFasad, bahanJendela);
  jendela.name = "jendela";
  const [siang, malam] = [new THREE.Color(SENJA.jendelaSiang), new THREE.Color(SENJA.jendelaMalam)];

  // Marka jalan: garis putus-putus, zebra, dan garis henti (bahanMarka), dekal datar tepat di atas aspal.
  const sm = [];
  const uvm = [];
  for (const [x0, z0, x1, z1, y, baris, ulang, sumbu] of k.marka) {
    sm.push(x0, y, z0, x0, y, z1, x1, y, z0, x1, y, z1);
    const v = (baris + 0.5) / 4;
    // u berjalan sepanjang `sumbu`: sudut 0 (x0, z0), 1 (x0, z1), 2 (x1, z0), 3 (x1, z1)
    uvm.push(0, v, sumbu === "x" ? 0 : ulang, v, sumbu === "x" ? ulang : 0, v, ulang, v);
  }
  const marka = new THREE.Mesh(geometriDekal(sm, uvm), bahanMarka());
  marka.name = "marka";

  yield;
  // Lampu lalu lintas: tiga lensa per rumah sinyal, satu InstancedMesh; warna menyala mengikuti faseLampu().
  const kepala = k.kepala;
  const lensa = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ fog: true }), Math.max(1, kepala.length));
  lensa.name = "lampu-lalu-lintas";
  lensa.frustumCulled = false;
  const stateLampu = new Int8Array(kepala.length).fill(-1);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sumbuY = new THREE.Vector3(0, 1, 0);
  const sumbuZ = new THREE.Vector3(0, 0, 1);
  const v = new THREE.Vector3();
  const satu = new THREE.Vector3(1, 1, 1);
  const nol = new THREE.Vector3(0, 0, 0);
  const sk = new THREE.Vector3();
  // satu lensa menyala per kepala (hijau di bawah, kuning di tengah, merah di atas); tiga lensa mati sudah tergambar di rumah sinyal
  const letakLensa = (i, f) => {
    const h = kepala[i];
    const mx = h.hadap[0] !== 0;
    m4.compose(v.set(h.tiang[0] + h.hadap[0] * 1.12, TANAH + 8.2 + (f === 2 ? 1.1 : f === 1 ? 0 : -1.1), h.tiang[1] + h.hadap[1] * 1.12), q.identity(), sk.set(mx ? 0.3 : 0.8, 0.8, mx ? 0.8 : 0.3));
    lensa.setMatrixAt(i, m4);
  };
  const aturLampu = (t) => {
    let berubah = false;
    kepala.forEach((h, i) => {
      const f = faseLampu(h.simp.offset, t, h.sumbu);
      if (f === stateLampu[i]) return;
      stateLampu[i] = f;
      letakLensa(i, f);
      lensa.setColorAt(i, w.set(WARNA_LENSA_AKTIF[f]));
      berubah = true;
    });
    if (berubah) {
      lensa.instanceMatrix.needsUpdate = true;
      lensa.instanceColor.needsUpdate = true;
    }
  };

  yield;
  // Benang sinyal: satu LineSegments. Bagian depan diam (antena ke suar klien dalam tiga helai,
  // atap gedung dan jangkar sektor ke antena terdekat), bagian belakang ikut mobil tiap bingkai.
  // Kilau putih mengalir dari pemilik ke antena lalu ke suar (atribut u, 0 di pemilik).
  const S = BENANG.segmen;
  const diamB = sumberDiam(k.tata, k.jangkar);
  const nHelai = k.hub.length * 3 + diamB.length;
  const nBenang = nHelai + nMobil;
  const posB = new Float32Array(nBenang * S * 6);
  const uB = new Float32Array(nBenang * S * 2);
  // fase dan laju kiriman per helai (dua nilai per titik, sama di sepanjang helai)
  const fB = new Float32Array(nBenang * S * 4);
  for (let h = 0; h < nBenang; h++) {
    const [fase, laju] = [(h * 0.6180339) % 1, 0.25 + ((h * 0.3819661) % 1) * 0.5];
    for (let j = 0; j < S * 2; j++) fB.set([fase, laju], (h * S * 2 + j) * 2);
  }
  const tulis = (n, a, b, u0, u1, angkat) => {
    for (let s2 = 0; s2 < S; s2++) {
      const [p, q2] = [titikBenang(a, b, s2 / S, angkat), titikBenang(a, b, (s2 + 1) / S, angkat)];
      posB.set([...p, ...q2], (n * S + s2) * 6);
      uB.set([u0 + ((u1 - u0) * s2) / S, u0 + ((u1 - u0) * (s2 + 1)) / S], (n * S + s2) * 2);
    }
  };
  let n = 0;
  for (const h of k.hub) for (const o of [-0.9, 0, 0.9]) tulis(n++, [h.ujung[0] + o, h.ujung[1], h.ujung[2] + o], SUAR_KLIEN, 0.5, 1, 0.18);
  for (const p of diamB) tulis(n++, p, k.hub[hubTerdekat(k.hub, p)].ujung, 0, 0.5, 0.3);
  const gBenang = new THREE.BufferGeometry();
  gBenang.setAttribute("position", new THREE.BufferAttribute(posB, 3));
  gBenang.setAttribute("u", new THREE.BufferAttribute(uB, 1));
  gBenang.setAttribute("kirim", new THREE.BufferAttribute(fB, 2));
  const bahanBenang = new THREE.ShaderMaterial({
    uniforms: { waktu: { value: 0 }, warna: { value: new THREE.Color(0x9fe0f5) }, kuat: { value: 1 } },
    vertexShader: "attribute float u; attribute vec2 kirim; varying float vu; varying vec2 vk; void main() { vu = u; vk = kirim; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    // satu paket per helai berjalan dari pemilik (u 0) ke ujung (u 1) lalu jeda; tiap helai punya fase dan lajunya sendiri
    fragmentShader: "uniform float waktu, kuat; uniform vec3 warna; varying float vu; varying vec2 vk; void main() { float p = fract(waktu * vk.y * .35 + vk.x) * 1.8; float k = 1. - smoothstep(0., .06, abs(vu - p)); gl_FragColor = vec4(mix(warna, vec3(1.), k), (.62 + .38 * k) * kuat); }",
    transparent: true,
    depthWrite: false,
  });
  const benang = new THREE.LineSegments(gBenang, bahanBenang);
  benang.name = "benang";
  benang.frustumCulled = false;

  // Lalu lintas, lampu, pejalan kaki, turbin, drone, dan benang sinyal pada waktu t detik dengan kepadatan 0..1.
  const atur = (t, padat, jaring = padat) => {
    const tampak = jumlahTampak(nMobil, padat);
    const pudar = skalaBatasTabel(t);
    dMobil.forEach((m, j) => {
      const p = posisiMobil(m, t);
      q.setFromAxisAngle(sumbuY, p.ry);
      // pusat kendaraan naik mengikuti tingginya: roda tetap di atas aspal untuk semua jenis
      m4.compose(v.set(p.posisi[0], p.posisi[1] + (m.skala[1] - 1) * (MOBIL.ukuran[1] / 2), p.posisi[2]), q, j < tampak ? sk.set(...m.skala).multiplyScalar(pudar) : nol);
      mobil.setMatrixAt(j, m4);
    });
    // hanya kendaraan yang tampak digambar (instance di luar `count` tidak diproses GPU); urutan sudah tersebar antar-lingkaran
    mobil.count = tampak;
    lampuMobil.count = tampak;
    mobil.instanceMatrix.needsUpdate = true;
    aturLampu(t);
    // pejalan kaki: jumlah ikut kepadatan; turun ke aspal di zebra
    const nOrang = Math.round(ow.orang.length * (0.4 + 0.6 * Math.min(1, Math.max(0, padat))));
    ow.orang.forEach((o, j) => {
      const p = posisiOrang(ow, j, t);
      q.setFromAxisAngle(sumbuY, p.ry);
      const ayun = p.bergerak ? Math.abs(Math.sin(t * 7 + j)) * 0.18 : 0;
      m4.compose(v.set(p.x, TANAH - p.turun * 0.95 + ayun, p.z), q, j < nOrang ? sk.set(o.tinggi, o.tinggi, o.tinggi).multiplyScalar(pudar) : nol);
      orang.setMatrixAt(j, m4);
    });
    orang.count = nOrang;
    orang.instanceMatrix.needsUpdate = true;
    // bilah turbin
    for (let i = 0; i < TURBIN.jumlah; i++)
      for (let j = 0; j < 3; j++) {
        q.setFromAxisAngle(sumbuZ, t * (0.9 + 0.07 * i) + i + (j * Math.PI * 2) / 3);
        m4.compose(v.set(...pusatRotor(i)), q, satu);
        bilah.setMatrixAt(i * 3 + j, m4);
      }
    bilah.instanceMatrix.needsUpdate = true;
    for (let j = 0; j < nOrbit; j++) {
      const a2 = t * (0.12 + 0.01 * (j % 4)) + (j * Math.PI * 2) / nOrbit;
      const r = 260 + 45 * (j % 5);
      q.setFromAxisAngle(sumbuY, -a2);
      m4.compose(v.set(-70 + Math.cos(a2) * r, 95 + 9 * (j % 4) + 3 * Math.sin(t * 2 + j), -50 + Math.sin(a2) * r * 0.8), q, satu);
      drone.setMatrixAt(j, m4);
    }
    kurir.forEach((r, i) => {
      const p = posisiDrone(r, t, TANAH);
      q.setFromAxisAngle(sumbuY, p.ry);
      m4.compose(v.set(p.x, p.y + 3 * Math.sin(t * 2.3 + i) * 0.1, p.z), q, satu);
      drone.setMatrixAt(nOrbit + i, m4);
    });
    drone.instanceMatrix.needsUpdate = true;
    // benang mobil ikut pemiliknya; jumlah helai mobil ikut kepadatan; semua benang tampak selama `jaring` > 0
    benang.visible = jaring > 0;
    if (benang.visible) {
      dMobil.forEach((m, j) => {
        const p = posisiMobil(m, t).posisi;
        const a2 = [p[0], p[1] + 2.5, p[2]];
        const ujung = k.hub[hubTerdekat(k.hub, a2)].ujung;
        // di sambungan tabel mobil mengecil; benangnya ikut menyusut ke hub, bukan melompat bersama mobil
        if (j < tampak) tulis(nHelai + j, a2.map((x, i) => ujung[i] + (x - ujung[i]) * pudar), ujung, 0, 0.5, 0.3);
      });
      gBenang.attributes.position.needsUpdate = true;
      gBenang.setDrawRange(0, (nHelai + tampak) * S * 2);
      bahanBenang.uniforms.waktu.value = t;
    }
  };
  // Senja 0..1 (kotaHidup.js nilaiSenja): jendela menyala, benang sedikit lebih terang.
  const aturSenja = (senja) => {
    bahanJendela.color.copy(siang).lerp(malam, senja);
    bahanJendela.userData.malam.value = senja;
    bahanLampuKend.color.setScalar(0.5 + 0.5 * senja);
    bahanBenang.uniforms.warna.value.set(0x9fe0f5).lerp(w.set(0xd6f4ff), senja);
  };
  yield;
  atur(0, 0.35);
  yield;
  // awan serah terima ke peta (awan.js): gumpal berlapis dan kabut tipis di jalur kamera
  const awan = buatAwan({ satuan: 1000, pusat: ATAP_KLIEN.pusat, kabut: true });
  return { mesh: [diam, kulitAtas, mobil, lampuMobil, parkir, bilah, drone, orang, jendela, marka, lensa, benang], diam, kulitAtas, mobil, lampuMobil, parkir, bilah, drone, orang, jendela, marka, lensa, benang, awan, tanpaTepi: [lampuMobil, jendela, marka, lensa, benang], atur, aturSenja, halte, jumlahOrang: ow.orang.length };
}

function pelanaGeo(sumbu) {
  const { pos, nor, idx } = pelana(sumbu);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
