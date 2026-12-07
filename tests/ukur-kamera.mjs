// Pengukur gerak kamera cerita v5 (analisis 1 Des 2026): kecepatan sudut, akselerasi sudut, dan lompatan
// orientasi tiap perpindahan antar-babak. Dipakai oleh tes dan oleh skrip laporan.
import * as THREE from "three";
import { ANCHOR_V5, poseAnchor, poseAntara, durasiAntara, naikPose } from "../components/stasiun/naskah.js";

export const BINGKAI = [
  ["lebar", { aspek: 1440 / 900, tegak: false }],
  ["tegak", { aspek: 390 / 844, tegak: true }],
];
const naik = new THREE.Vector3(0, 1, 0);
// Orientasi kamera seperti adegan.js: arah atas dari naikPose.
export const kuat = (p) => {
  const u = naikPose(p);
  const m = new THREE.Matrix4().lookAt(new THREE.Vector3(...p.posisi), new THREE.Vector3(...p.lihat), new THREE.Vector3(...u));
  const q = new THREE.Quaternion().setFromRotationMatrix(m);
  return { q, naik: naik.clone().applyQuaternion(q).toArray() };
};
const deg = (r) => (r * 180) / Math.PI;

// Ukur satu perpindahan i ke i+1 pada `n` bingkai. Kamera yang terlihat bisa dua lapis sekaligus
// (serah terima antartahap: pose utama + `silang` dengan bobot w), dan di w = 1 jalur berganti dari
// lapis utama ke lapis silang tanpa terlihat (gambar kedua tahap sudah sama). Jadi tiap tahap diukur
// sebagai deretannya sendiri, bukan dicampur. Potongan layar tablet ke radar dan potongan di balik perahu
// (e = 0,5) dikecualikan karena memang pindah ke tempat lain yang tampil sama atau tertutup.
export function ukurJalur(i, [namaB, bingkai], n = 240) {
  const a = poseAnchor(i, bingkai.tegak);
  const b = poseAnchor(i + 1, bingkai.tegak);
  const T = durasiAntara(i, i + 1);
  if (!a || !b || !T) return null;
  const jenis = ANCHOR_V5[i].keluar;
  const lapis = new Map(); // tahap -> { q, v, lama }
  const omega = [];
  const alfa = [];
  let lompatMaks = 0;
  let eLompat = 0;
  let tinggiMin = 90;
  const dt = T / n;
  const catat = (kunci, p, e, tanpa) => {
    const st = lapis.get(kunci) ?? { q: null, v: null, lama: [0, 1, 0] };
    const k2 = kuat(p);
    const d = new THREE.Vector3(...p.lihat).sub(new THREE.Vector3(...p.posisi)).normalize();
    tinggiMin = Math.min(tinggiMin, deg(Math.acos(Math.min(1, Math.abs(d.y)))));
    if (st.q && !tanpa) {
      const sudut = deg(st.q.angleTo(k2.q));
      const w = sudut / dt;
      omega.push(w);
      if (st.v !== null) alfa.push(Math.abs(w - st.v) / dt);
      st.v = w;
      if (sudut > lompatMaks) {
        lompatMaks = sudut;
        eLompat = e;
      }
    } else st.v = null;
    st.q = k2.q;
    lapis.set(kunci, st);
  };
  for (let k = 0; k <= n; k++) {
    const e = k / n;
    const p = poseAntara(i, i + 1, a, b, e, bingkai);
    const tanpa = (jenis === "layar" || jenis === "perahu") && Math.abs(e - 0.5) < 0.5 / n + 1e-9;
    catat(p.tahap ?? "-", p, e, tanpa);
    if (p.silang) catat(p.silang.tahap ?? "silang", p.silang, e, false);
  }
  const urut = [...omega].sort((x, y) => x - y);
  return {
    nama: `${jenis} ${ANCHOR_V5[i].id}>${ANCHOR_V5[i + 1].id} ${namaB}`,
    jenis,
    detik: T,
    omegaPuncak: Math.max(...omega),
    omegaMedian: urut[Math.floor(urut.length / 2)],
    alfaPuncak: Math.max(...alfa),
    lompatMaksDerajat: lompatMaks,
    eLompat,
    sudutDariVertikalMin: tinggiMin,
  };
}

export function ukurSemua(n = 240) {
  const hasil = [];
  for (let i = 0; i + 1 < ANCHOR_V5.length; i++) for (const b of BINGKAI) {
    const r = ukurJalur(i, b, n);
    if (r) hasil.push(r);
  }
  return hasil;
}

// Lompatan orientasi terbesar (derajat) antara dua pose berurutan dalam deret `poses`.
export function lompatDeret(poses) {
  let maks = 0;
  for (let k = 1; k < poses.length; k++) maks = Math.max(maks, deg(kuat(poses[k - 1]).q.angleTo(kuat(poses[k]).q)));
  return maks;
}
