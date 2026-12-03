// Alat ukur serah terima antarskala (ADR 0037): jejak bingkai (tinggi bingkai di titik fokus, km),
// titik fokus di layar (NDC bingkai yang tampak, sesudah geser dari kolom teks seperti adegan.js),
// dan ringkasan per jalur. Satuan tiap tahap: gedung dan kota meter, peta 6 satuan per derajat,
// globe 100 satuan = jari-jari bumi. Dipakai scripts/ukur-skala.mjs dan tests/stasiun-skala.test.mjs.
import * as THREE from "three";
import * as NASKAH from "../components/stasiun/naskah.js";
import { ATAP_KLIEN } from "../components/stasiun/kota.js";
import { JAKARTA_PETA, JAKARTA_BOLA, TITIK_PETA, KM_PETA, KM_GLOBE, KOTA_PETA, R_BUMI, keLokal, keBola, bidangSinggung } from "../components/stasiun/peta.js";

export const BINGKAI_UKUR = [
  ["lebar", { aspek: 1440 / 900, tegak: false }],
  ["tegak", { aspek: 375 / 812, tegak: true }],
];
export const KM_SATUAN = { gedung: 0.001, peta: KM_PETA, globe: KM_GLOBE };
export const FOKUS = { gedung: ATAP_KLIEN.pusat, peta: JAKARTA_PETA, globe: JAKARTA_BOLA };
// Benda yang ditukar di serah terima kota ke peta: inti kota (blok kotaTata, sekitar 0,82 km) dan
// titik Jakarta di peta (bola berjari-jari 3 satuan).
export const UKURAN_TUKAR = { gedung: 820, peta: 2 * TITIK_PETA.jakarta };

export function kamera(q, [, bingkai]) {
  const cam = new THREE.PerspectiveCamera(q.fov, bingkai.aspek, 0.01, 1e8);
  const [w, h] = [1000 * bingkai.aspek, 1000];
  const G = NASKAH.GESER;
  if (bingkai.tegak) cam.setViewOffset(w, h, 0, h * G.tegak, w, h);
  else cam.setViewOffset(w, h, -w * G.lebar, 0, w, h);
  cam.position.set(...q.posisi);
  // arah atas seperti adegan.js pasang()
  cam.up.set(...NASKAH.naikPose(q));
  cam.lookAt(...q.lihat);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  return cam;
}
const jarakFokus = (q) => Math.hypot(...q.posisi.map((v, i) => v - FOKUS[q.tahap][i]));
// Tinggi bingkai di titik fokus tahap ini (km).
export const jejakKm = (q) => 2 * jarakFokus(q) * Math.tan((q.fov * Math.PI) / 360) * KM_SATUAN[q.tahap];
// Titik fokus di layar relatif ke titik bidik (0,0 = titik lihat kamera).
export function fokusLayar(q, b) {
  const cam = kamera(q, b);
  const v = new THREE.Vector3(...FOKUS[q.tahap]).project(cam);
  const c = new THREE.Vector3(...q.lihat).project(cam);
  return { x: v.x - c.x, y: v.y - c.y, z: v.z };
}
// Besar tampak benda selebar `ukuran` (satuan tahap) di titik fokus, sebagai bagian tinggi bingkai.
export const besarTampak = (q, ukuran) => ukuran / (2 * jarakFokus(q) * Math.tan((q.fov * Math.PI) / 360));

// Ringkasan satu serah terima i ke i+1 di bingkai b, 60 sampel per detik. `N` = modul naskah (bawaan
// naskah sekarang; skrip ukur bisa memberi naskah lama untuk angka sebelum).
export function ukurSerah(i, b, N = NASKAH, fps = 60) {
  const [a, z] = [N.poseAnchor(i, b[1].tegak), N.poseAnchor(i + 1, b[1].tegak)];
  const T = N.durasiAntara(i, i + 1);
  const n = Math.round(T * fps);
  const lapis = {};
  const silang = [];
  let rasio = null;
  let geser = null;
  const sampel = [];
  for (let k = 0; k <= n; k++) {
    const e = k / n;
    const p = N.poseAntara(i, i + 1, a, z, e, b[1]);
    const daftar = p.silang ? [p, p.silang] : [p];
    sampel.push({ e, p });
    if (p.silang) silang.push(e);
    for (const q of daftar) {
      const L = (lapis[q.tahap] ??= { log: [], fokus: [] });
      L.log.push([e, Math.log10(jejakKm(q))]);
      L.fokus.push([e, fokusLayar(q, b)]);
    }
    if (p.silang && p.tahap === "gedung") {
      const r = besarTampak(p, UKURAN_TUKAR.gedung) / besarTampak(p.silang, UKURAN_TUKAR.peta);
      rasio = rasio ? [Math.min(rasio[0], r), Math.max(rasio[1], r)] : [r, r];
    }
    if (p.silang && p.tahap === "peta") {
      // semua kota peta yang ada di bingkai, bukan hanya Jakarta: peta datar dan kulit peta di globe (ADR 0059, posisi
      // datar di bidang singgung dicampur posisi bola sebesar lengkung, sama dengan shader peta3d.js) harus berimpit
      const [cp, cg] = [kamera(p, b), kamera(p.silang, b)];
      const { lengkung, lihat } = p.silang.serahGlobe;
      const B = bidangSinggung(lihat[0], lihat[2]);
      for (const [lon, lat] of Object.values(KOTA_PETA)) {
        const f = new THREE.Vector3(...keLokal(lon, lat)).project(cp);
        if (Math.abs(f.x) > 1 || Math.abs(f.y) > 1) continue;
        const l = keLokal(lon, lat);
        const datar = B.L.map((v, i) => v * 1.002 + B.s * ((l[0] - lihat[0]) * B.E[i] - (l[2] - lihat[2]) * B.N[i]));
        const bola = keBola(lon, lat, R_BUMI * 1.002);
        const g = new THREE.Vector3(...datar.map((v, i) => v + (bola[i] - v) * lengkung)).project(cg);
        geser = Math.max(geser ?? 0, Math.hypot(f.x - g.x, f.y - g.y));
      }
    }
  }
  const ringkas = {};
  for (const [t, L] of Object.entries(lapis)) {
    const laju = [];
    for (let k = 1; k < L.log.length; k++) if (L.log[k][0] - L.log[k - 1][0] < 1.5 / n) laju.push((L.log[k][1] - L.log[k - 1][1]) / ((L.log[k][0] - L.log[k - 1][0]) * T));
    let lonjakan = 0;
    for (let k = 1; k < laju.length; k++) lonjakan = Math.max(lonjakan, Math.abs(laju[k] - laju[k - 1]));
    ringkas[t] = {
      lajuMin: Math.min(...laju),
      lajuMaks: Math.max(...laju),
      lonjakan,
      mengecil: laju.some((v) => v < -1e-6),
      fokusMaks: Math.max(...L.fokus.map(([, f]) => Math.hypot(f.x, f.y))),
      fokus: L.fokus,
      log: L.log,
    };
  }
  const ujung = (q) => Math.log10(jejakKm(q));
  return {
    jenis: N.ANCHOR_V5[i].keluar,
    detik: T,
    dekade: ujung(N.poseAntara(i, i + 1, a, z, 1, b[1])) - ujung(N.poseAntara(i, i + 1, a, z, 0, b[1])),
    silangDetik: silang.length ? (silang.at(-1) - silang[0]) * T : 0,
    rasioSilang: rasio,
    geserSilang: geser,
    lapis: ringkas,
    sampel,
  };
}
