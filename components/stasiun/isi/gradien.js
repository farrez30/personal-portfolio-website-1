// Gradient map toon dua tangga dari previs (ligne.js, bagian gradien2 saja; ligne.js memuat karakter 3D yang tidak dipakai situs).
import * as THREE from "three";

export const gradien2 = (() => {
  const t = new THREE.DataTexture(new Uint8Array([150, 255]), 2, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
