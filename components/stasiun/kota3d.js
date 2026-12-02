// Kota cerita v5 (F4) sebagai mesh three.js. Data dari kota.js; di sini semua benda diam digabung
// jadi satu geometri berindeks berwarna titik (satu draw call per pass, kota di bawah 100 ribu
// verteks), plus yang bergerak: mobil yang berkeliling blok, bilah turbin dan drone distrik sektor,
// benang sinyal ala film Lucy dari tiap mobil, gedung, dan sektor ke antena atap lalu ke suar gedung
// klien, dan pita jendela yang menyala saat senja (kotaHidup.js, ADR 0042). Pohon memakai ikosahedron tanpa pembagian dengan
// normal halus: dari ratusan meter bentuknya tetap bulat dan garis tinta tidak muncul di sisi dalamnya.
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { susunKota, kulitGedung, dataMobil, posisiMobil, jumlahTampak, MOBIL } from "./kota.js";
import { susunAwan, WARNA_AWAN } from "./awan.js";
import { TURBIN, pusatRotor, susunJendela, sumberDiam, hubTerdekat, titikBenang, SUAR_KLIEN, BENANG, SENJA } from "./kotaHidup.js";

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

// Pita datar (jalan, sungai, tol, kabel) dari garis tengah: satu segi empat per ruas.
function pita({ titik, lebar, y, warna }) {
  const pos = [];
  const w = new THREE.Color(warna);
  for (let i = 0; i + 1 < titik.length; i++) {
    const [a, b] = [titik[i], titik[i + 1]];
    const d = [b[0] - a[0], b[1] - a[1]];
    const j = Math.hypot(...d);
    const n = [(-d[1] / j) * (lebar / 2), (d[0] / j) * (lebar / 2)];
    pos.push(a[0] + n[0], y, a[1] + n[1], a[0] - n[0], y, a[1] - n[1], b[0] + n[0], y, b[1] + n[1], b[0] - n[0], y, b[1] - n[1]);
  }
  return datar(pos, new Array(pos.length / 3).fill([w.r, w.g, w.b]).flat());
}

export function buatKota({ bahanToon, hp }) {
  const k = susunKota();
  const kotak = cetakan(new THREE.BoxGeometry(1, 1, 1));
  const limas = new THREE.ConeGeometry(0.72, 1, 4);
  limas.rotateY(Math.PI / 4);
  const atap = cetakan(limas);
  const bola = cetakan(new THREE.IcosahedronGeometry(0.5, 0), true);
  const bagian = [
    gandakan(kotak, k.kotak, ([x, y, z, sx, sy, sz, warna]) => ({ t: [x, y, z], s: [sx, sy, sz], warna })),
    gandakan(atap, k.atap, ([x, y, z, sx, sy, sz, warna]) => ({ t: [x, y, z], s: [sx, sy, sz], warna })),
    gandakan(bola, k.pohon, ([x, y, z, d, warna]) => ({ t: [x, y, z], s: [d, d, d], warna })),
    ...k.pita.map(pita),
  ];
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
  const tanah = datar(sudut, warnaTanah);
  // datar() memutar urutan untuk pita; petak memakai urutan kolom (0, 1, 2, 2, 1, 3)
  tanah.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: k.petak.length * 6 }, (_, n) => Math.floor(n / 6) * 4 + [0, 1, 2, 2, 1, 3][n % 6]), 1));
  bagian.push(tanah);
  const { bawah, atas } = kulitGedung();
  const benda = (daftar) => gandakan(kotak, daftar, (o) => ({ t: o.m.slice(12, 15), s: o.ukuran, warna: o.warna }));
  bagian.push(benda(bawah));

  const diam = new THREE.Mesh(mergeGeometries(bagian), bahanToon);
  bagian.forEach((g) => g.dispose());
  diam.name = "kota";

  // Pelat di atas kantor, lantai 3, dan atap: disembunyikan selama kamera di dalam gedung.
  const kulitAtas = new THREE.Mesh(benda(atas), bahanToon);
  kulitAtas.name = "kulit-atas";

  // Mobil: kotak putih berwarna instance (warna titik putih dikali warna instance).
  const nMobil = hp ? MOBIL.jumlah / 2 : MOBIL.jumlah;
  // badan bawah dan kabin di atasnya, tinggi total tetap MOBIL.ukuran[1]
  const [pj, tg, lb] = MOBIL.ukuran;
  const badan = new THREE.BoxGeometry(pj, tg * 0.55, lb).translate(0, -tg * 0.225, 0);
  const kabin = new THREE.BoxGeometry(pj * 0.55, tg * 0.45, lb * 0.9).translate(-pj * 0.08, tg * 0.275, 0);
  const gMobil = mergeGeometries([badan, kabin]);
  gMobil.setAttribute("color", new THREE.Float32BufferAttribute(new Array(gMobil.attributes.position.count * 3).fill(1), 3));
  const mobil = new THREE.InstancedMesh(gMobil, bahanToon, nMobil);
  mobil.name = "mobil";
  // batas bola instance tidak dihitung ulang tiap bingkai; kota hanya digambar saat terlihat
  mobil.frustumCulled = false;
  const dMobil = Array.from({ length: nMobil }, (_, j) => dataMobil(j));
  dMobil.forEach((m, j) => mobil.setColorAt(j, w.set(m.warna)));

  // Bilah turbin angin: tiga bilah per rotor, berputar di bidang menghadap kota (sumbu z).
  const gBilah = new THREE.BoxGeometry(TURBIN.lebarBilah, TURBIN.bilah, 0.8).translate(0, TURBIN.bilah / 2 + 1.2, 0);
  gBilah.setAttribute("color", new THREE.Float32BufferAttribute(new Array(gBilah.attributes.position.count * 3).fill(1), 3));
  const bilah = new THREE.InstancedMesh(gBilah, bahanToon, TURBIN.jumlah * 3);
  bilah.name = "bilah-turbin";
  bilah.frustumCulled = false;
  // Drone antar-atap: berputar di lingkaran lebar di atas kota.
  const nDrone = hp ? 6 : 12;
  const gDrone = mergeGeometries([new THREE.BoxGeometry(3, 1.4, 3), ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => new THREE.BoxGeometry(2.4, 0.3, 2.4).translate(sx * 2.6, 0.7, sz * 2.6)))]);
  gDrone.setAttribute("color", new THREE.Float32BufferAttribute(new Array(gDrone.attributes.position.count * 3).fill(1), 3));
  const drone = new THREE.InstancedMesh(gDrone, bahanToon, nDrone);
  drone.name = "drone";
  drone.frustumCulled = false;
  for (let j = 0; j < nDrone; j++) drone.setColorAt(j, w.set([0x4b4a5c, 0xfffaf0, 0xa9c4ec][j % 3]));

  // Awan kumulus di atas kota: bola gepeng digabung, puncak krem dan perut lilac menurut arah normal.
  // Garis tinta pass akhir menggaris tepi luarnya dan lipatan antarbola.
  const cBola = cetakan(new THREE.IcosahedronGeometry(1, 2), true);
  const bolaAwan = susunAwan();
  const nvB = cBola.pos.length / 3;
  const posA = new Float32Array(cBola.pos.length * bolaAwan.length);
  const norA = new Float32Array(posA.length);
  const warA = new Float32Array(posA.length);
  const idxA = new Uint32Array(cBola.idx.length * bolaAwan.length);
  const [puncak, perut] = [new THREE.Color(WARNA_AWAN.puncak), new THREE.Color(WARNA_AWAN.perut)];
  bolaAwan.forEach(([x, y, z, r, pipih], b) => {
    const o = b * cBola.pos.length;
    for (let i = 0; i < cBola.pos.length; i += 3) {
      posA.set([x + cBola.pos[i] * r, y + cBola.pos[i + 1] * r * pipih, z + cBola.pos[i + 2] * r], o + i);
      const [nx, ny, nz] = [cBola.nor[i], cBola.nor[i + 1] / pipih, cBola.nor[i + 2]];
      const j = Math.hypot(nx, ny, nz);
      norA.set([nx / j, ny / j, nz / j], o + i);
      w.copy(perut).lerp(puncak, Math.min(1, Math.max(0, (ny / j + 0.15) / 0.55)));
      warA.set([w.r, w.g, w.b], o + i);
    }
    for (let i = 0; i < cBola.idx.length; i++) idxA[b * cBola.idx.length + i] = cBola.idx[i] + b * nvB;
  });
  const gAwan = new THREE.BufferGeometry();
  gAwan.setAttribute("position", new THREE.BufferAttribute(posA, 3));
  gAwan.setAttribute("normal", new THREE.BufferAttribute(norA, 3));
  gAwan.setAttribute("color", new THREE.BufferAttribute(warA, 3));
  gAwan.setIndex(new THREE.BufferAttribute(idxA, 1));
  // bahan sendiri dengan sedikit cahaya diri: awan tetap putih saat senja menghangatkan kota
  const bahanAwan = bahanToon.clone();
  bahanAwan.emissive = new THREE.Color(0x4a4640);
  // tanpa kabut: kabut kota bersenja membuat awan yang jauh ikut jingga
  bahanAwan.fog = false;
  const awan = new THREE.Mesh(gAwan, bahanAwan);
  awan.name = "awan";

  // Pita jendela per dua lantai: biru pucat seperti kaca saat siang, kuning menyala saat senja.
  const pitaJendela = susunJendela(k.tata);
  const posJ = new Float32Array(pitaJendela.length * 12);
  pitaJendela.forEach(([x, y, z, l, t, sumbu, arah], i) => {
    const [hx, hy] = [l / 2, t / 2];
    // urutan sudut dipilih supaya muka depan (CCW) menghadap ke luar gedung
    const sudut = sumbu === "x" ? [[-hx * arah, -hy, 0], [hx * arah, -hy, 0], [-hx * arah, hy, 0], [hx * arah, hy, 0]] : [[0, -hy, hx * arah], [0, -hy, -hx * arah], [0, hy, hx * arah], [0, hy, -hx * arah]];
    sudut.forEach(([dx, dy, dz], c) => posJ.set([x + dx, y + dy, z + dz], i * 12 + c * 3));
  });
  const gJendela = new THREE.BufferGeometry();
  gJendela.setAttribute("position", new THREE.BufferAttribute(posJ, 3));
  gJendela.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: pitaJendela.length * 6 }, (_, n) => Math.floor(n / 6) * 4 + [0, 1, 2, 2, 1, 3][n % 6]), 1));
  const bahanJendela = new THREE.MeshBasicMaterial({ color: SENJA.jendelaSiang, fog: true });
  const jendela = new THREE.Mesh(gJendela, bahanJendela);
  jendela.name = "jendela";
  const [siang, malam] = [new THREE.Color(SENJA.jendelaSiang), new THREE.Color(SENJA.jendelaMalam)];

  // Benang sinyal: satu LineSegments. Bagian depan diam (antena ke suar klien dalam tiga helai,
  // atap gedung dan jangkar sektor ke antena terdekat), bagian belakang ikut mobil tiap bingkai.
  // Kilau putih mengalir dari pemilik ke antena lalu ke suar (atribut u, 0 di pemilik).
  const S = BENANG.segmen;
  const diamB = sumberDiam(k.tata, k.jangkar);
  const nHelai = k.hub.length * 3 + diamB.length;
  const nBenang = nHelai + nMobil;
  const posB = new Float32Array(nBenang * S * 6);
  const uB = new Float32Array(nBenang * S * 2);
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
  const bahanBenang = new THREE.ShaderMaterial({
    uniforms: { waktu: { value: 0 }, warna: { value: new THREE.Color(0x9fe0f5) }, kuat: { value: 1 } },
    vertexShader: "attribute float u; varying float vu; void main() { vu = u; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "uniform float waktu, kuat; uniform vec3 warna; varying float vu; void main() { float p = fract(vu * 6. - waktu * .5); float k = smoothstep(0., .05, p) * (1. - smoothstep(.05, .2, p)); gl_FragColor = vec4(mix(warna, vec3(1.), k), (.7 + .3 * k) * kuat); }",
    transparent: true,
    depthWrite: false,
  });
  const benang = new THREE.LineSegments(gBenang, bahanBenang);
  benang.name = "benang";
  benang.frustumCulled = false;

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sumbuY = new THREE.Vector3(0, 1, 0);
  const sumbuZ = new THREE.Vector3(0, 0, 1);
  const v = new THREE.Vector3();
  const satu = new THREE.Vector3(1, 1, 1);
  const nol = new THREE.Vector3(0, 0, 0);
  // Lalu lintas, turbin, drone, dan benang sinyal pada waktu t detik dengan kepadatan 0..1.
  const atur = (t, padat, jaring = padat) => {
    const tampak = jumlahTampak(nMobil, padat);
    dMobil.forEach((m, j) => {
      const p = posisiMobil(m, t);
      q.setFromAxisAngle(sumbuY, p.ry);
      m4.compose(v.set(...p.posisi), q, j < tampak ? satu : nol);
      mobil.setMatrixAt(j, m4);
    });
    mobil.instanceMatrix.needsUpdate = true;
    // bilah turbin
    for (let i = 0; i < TURBIN.jumlah; i++)
      for (let j = 0; j < 3; j++) {
        q.setFromAxisAngle(sumbuZ, t * (0.9 + 0.07 * i) + i + (j * Math.PI * 2) / 3);
        m4.compose(v.set(...pusatRotor(i)), q, satu);
        bilah.setMatrixAt(i * 3 + j, m4);
      }
    bilah.instanceMatrix.needsUpdate = true;
    for (let j = 0; j < nDrone; j++) {
      const a2 = t * (0.12 + 0.01 * (j % 4)) + (j * Math.PI * 2) / nDrone;
      const r = 260 + 45 * (j % 5);
      q.setFromAxisAngle(sumbuY, -a2);
      m4.compose(v.set(-70 + Math.cos(a2) * r, 95 + 9 * (j % 4) + 3 * Math.sin(t * 2 + j), -50 + Math.sin(a2) * r * 0.8), q, satu);
      drone.setMatrixAt(j, m4);
    }
    drone.instanceMatrix.needsUpdate = true;
    // benang mobil ikut pemiliknya; jumlah helai mobil ikut kepadatan; semua benang tampak selama `jaring` > 0
    benang.visible = jaring > 0;
    if (benang.visible) {
      dMobil.forEach((m, j) => {
        const p = posisiMobil(m, t).posisi;
        const a2 = [p[0], p[1] + 2.5, p[2]];
        if (j < tampak) tulis(nHelai + j, a2, k.hub[hubTerdekat(k.hub, a2)].ujung, 0, 0.5, 0.3);
      });
      gBenang.attributes.position.needsUpdate = true;
      gBenang.setDrawRange(0, (nHelai + tampak) * S * 2);
      bahanBenang.uniforms.waktu.value = t;
    }
  };
  // Senja 0..1 (kotaHidup.js nilaiSenja): jendela menyala, benang sedikit lebih terang.
  const aturSenja = (senja) => {
    bahanJendela.color.copy(siang).lerp(malam, senja);
    bahanBenang.uniforms.warna.value.set(0x9fe0f5).lerp(w.set(0xd6f4ff), senja);
  };
  atur(0, 0.35);
  return { mesh: [diam, kulitAtas, mobil, bilah, drone, jendela, benang, awan], diam, kulitAtas, mobil, bilah, drone, jendela, benang, awan, tanpaTepi: [jendela, benang], atur, aturSenja };
}
