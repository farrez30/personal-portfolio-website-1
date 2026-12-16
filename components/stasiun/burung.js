// Burung di atas kampus (arah visual V1 "berisi", papan arah 16 Des 2026): sekawanan kecil berputar pelan di atas
// atap, sayapnya mengepak. Jalurnya data murni (dites di Node, tests/burung.test.mjs); tiga InstancedMesh
// (badan, sayap kiri, sayap kanan) memakai bahan toon yang sama dengan kota, jadi garis tinta ikut otomatis.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Pusat dan sebaran kampus (kamera babak 0 sampai 7 ada di x -29 sampai 33, z -13 sampai -9, tinggi 7 sampai 16 m).
export const PUSAT = { x: 8, z: -11 };
export const KAWANAN = [
  { rx: 34, rz: 15, h: 13.5, w: 0.085, fase: 0.0, kepak: 7.5 },
  { rx: 40, rz: 18, h: 15.0, w: 0.07, fase: 1.9, kepak: 6.8 },
  { rx: 28, rz: 12, h: 12.0, w: -0.095, fase: 3.4, kepak: 8.2 },
  { rx: 46, rz: 20, h: 16.5, w: -0.06, fase: 5.0, kepak: 6.2 },
  { rx: 36, rz: 16, h: 14.2, w: 0.078, fase: 2.7, kepak: 7.0 },
  { rx: 30, rz: 14, h: 12.8, w: -0.088, fase: 0.9, kepak: 7.8 }
];

/** Posisi, arah hadap (radian, sumbu y), dan sudut kepak burung ke-i pada waktu t detik. Murni. */
export function posisiBurung(i, t, kawanan = KAWANAN) {
  const b = kawanan[i];
  const a = b.fase + b.w * t;
  const x = PUSAT.x + Math.cos(a) * b.rx;
  const z = PUSAT.z + Math.sin(a) * b.rz;
  const y = b.h + Math.sin(t * 0.37 + b.fase * 2) * 0.9;
  // arah gerak = turunan posisi terhadap sudut, dikali tanda w
  const dx = -Math.sin(a) * b.rx * Math.sign(b.w);
  const dz = Math.cos(a) * b.rz * Math.sign(b.w);
  return { x, y, z, hadap: Math.atan2(dx, dz), kepak: Math.sin(t * b.kepak + b.fase) * 0.62 };
}

const warna = (g, c) => {
  g.setAttribute("color", new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(c).flat(), 3));
  g.deleteAttribute("uv");
  return g.index ? g.toNonIndexed() : g;
};

/** Bangun kawanan. `jumlah`: kurangi di HP. Mengembalikan { group, atur(t, gerak) }. */
export function buatBurung({ bahanToon, jumlah = KAWANAN.length }) {
  const n = Math.min(jumlah, KAWANAN.length);
  const badan = mergeGeometries([warna(new THREE.BoxGeometry(0.46, 0.3, 1.0), [1, 1, 1]), warna(new THREE.BoxGeometry(0.2, 0.14, 0.34).translate(0, 0.02, 0.6), [0.96, 0.7, 0.4])]);
  const sayapKiri = warna(new THREE.BoxGeometry(1.15, 0.06, 0.55).translate(-0.6, 0, 0), [0.82, 0.87, 0.93]);
  const sayapKanan = warna(new THREE.BoxGeometry(1.15, 0.06, 0.55).translate(0.6, 0, 0), [0.82, 0.87, 0.93]);
  const mesh = [badan, sayapKiri, sayapKanan].map((g, k) => {
    const m = new THREE.InstancedMesh(g, bahanToon, n);
    m.name = ["burung", "burung-sayap-kiri", "burung-sayap-kanan"][k];
    m.frustumCulled = false;
    m.castShadow = false;
    m.receiveShadow = false;
    return m;
  });
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    mesh[0].setColorAt(i, c.set(i % 3 === 0 ? 0xfff3e0 : 0xfffaf0));
    mesh[1].setColorAt(i, c.set(0xffffff));
    mesh[2].setColorAt(i, c.set(0xffffff));
  }
  const group = new THREE.Group();
  group.name = "burung";
  group.add(...mesh);
  const dasar = new THREE.Matrix4();
  const sayap = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s1 = new THREE.Vector3(1, 1, 1);
  const atur = (t, gerak = true) => {
    for (let i = 0; i < n; i++) {
      const b = posisiBurung(i, gerak ? t : 0);
      p.set(b.x, b.y, b.z);
      q.setFromEuler(e.set(0, b.hadap, 0));
      dasar.compose(p, q, s1);
      mesh[0].setMatrixAt(i, dasar);
      // sayap berputar di sumbu z lokal (panjang badan), berlawanan arah di kedua sisi
      sayap.makeRotationZ(gerak ? b.kepak : 0.25);
      mesh[1].setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(dasar, sayap));
      sayap.makeRotationZ(gerak ? -b.kepak : -0.25);
      mesh[2].setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(dasar, sayap));
    }
    for (const m of mesh) m.instanceMatrix.needsUpdate = true;
  };
  atur(0, false);
  return { group, mesh, atur, jumlah: n };
}
