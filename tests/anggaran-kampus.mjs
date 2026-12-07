// Anggaran gambar kampus per bingkai, dihitung di Node seperti adegan.js menggambarnya: benda lantai
// digabung per (zona, bahan, bayangan); isi gedung yang jauh disembunyikan (zonaDetail) dan mesh di luar
// frustum kamera dibuang three.js. Tiap mesh dua draw call (pass normal untuk garis tinta dan pass warna).
import * as THREE from "three";
import { batas, zonaDetail } from "../components/stasiun/lantai.js";
import { geometri } from "../components/stasiun/adegan.js";
import { GESER } from "../components/stasiun/naskah.js";

export const PASS = 2;
// Mesh di luar lantai yang ikut digambar di kampus: nota (1 mesh), bayangan kontak, glow, sinar, debu.
export const TAMBAHAN = { nota: 1, kontak: 1, glow: 1, sinar: 1, debu: 1 };
// Batas kota dari stasiun-kota-tata (kota di bawah 30 draw call): kota tampak sejak babak kebiasaan.
export const KOTA_CALLS = 30;

export function meshKampus(benda) {
  const peta = new Map();
  for (const o of benda) {
    if (o.bentuk === "garis" || o.terbang) continue;
    const k = `${o.zona}|${o.bahan}|${o.bayang ? 1 : 0}`;
    if (!peta.has(k)) peta.set(k, { kunci: k, zona: o.zona, min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity], segitiga: 0 });
    const m = peta.get(k);
    const b = batas(o);
    for (let i = 0; i < 3; i++) {
      m.min[i] = Math.min(m.min[i], b.min[i]);
      m.max[i] = Math.max(m.max[i], b.max[i]);
    }
    const g = geometri(o);
    m.segitiga += (g.index ? g.index.count : g.attributes.position.count) / 3;
    g.dispose();
  }
  for (const m of peta.values()) {
    m.pusat = m.min.map((v, i) => (v + m.max[i]) / 2);
    m.jari = Math.hypot(...m.max.map((v, i) => (v - m.min[i]) / 2));
  }
  return [...peta.values()];
}

const UKURAN = { lebar: [1440, 900], tegak: [390, 844] };
export function kameraUji(q, tegak) {
  const [w, h] = UKURAN[tegak ? "tegak" : "lebar"];
  const cam = new THREE.PerspectiveCamera(q.fov, w / h, 0.05, 200);
  if (tegak) cam.setViewOffset(w, h, 0, h * GESER.tegak, w, h);
  else cam.setViewOffset(w, h, -w * GESER.lebar, 0, w, h);
  cam.position.set(...q.posisi);
  cam.lookAt(...q.lihat);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  return cam;
}

// Mesh kampus yang digambar dari pose q: zona tampak dan di dalam frustum.
export function tampak(mesh, q, tegak) {
  const cam = kameraUji(q, tegak);
  const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  const z = zonaDetail(q.posisi);
  return mesh.filter((m) => z.has(m.zona) && f.intersectsSphere(new THREE.Sphere(new THREE.Vector3(...m.pusat), m.jari)));
}

// Draw call dan segitiga (satu pass) kampus dari pose q, ditambah lapisan rasa dan kota bila tampak.
export function anggaran(mesh, q, tegak, { kota = false, sinar = false } = {}) {
  const t = tampak(mesh, q, tegak);
  const lapis = TAMBAHAN.nota + TAMBAHAN.kontak + TAMBAHAN.glow + (sinar ? TAMBAHAN.sinar + TAMBAHAN.debu : 0);
  return { calls: t.length * PASS + lapis * PASS + (kota ? KOTA_CALLS : 0), segitiga: t.reduce((n, m) => n + m.segitiga, 0), mesh: t.length };
}
