import * as THREE from "three";
import { buatKota } from "../components/stasiun/kota3d.js";
const t0 = performance.now();
const k = buatKota({ bahanToon: new THREE.MeshBasicMaterial(), hp: false });
console.log("bangun ms", Math.round(performance.now() - t0));
for (const m of k.mesh) { const g = m.geometry; console.log(m.name, m.isInstancedMesh ? "inst " + m.count : "", "verts", g.attributes.position.count, "tris", (g.index ? g.index.count : g.attributes.position.count) / 3); }
