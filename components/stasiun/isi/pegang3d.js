// SALINAN dari previs studio-divisi (_referensi/portofolio-arah/studio-divisi/previs/pegang3d.js, diubah 2026-12-07_22:46), putaran 16 gaya B.
// Karya sendiri (sesi studio-divisi), dibawa ke situs lewat prosedur ATM: salinan apa adanya dulu, adaptasi di komit berikutnya.
// Benda 3D yang dipegang tokoh 2D (HP, tablet, kamera, toa, kotak, gelas, ketel, pemindai, remot), ditempel ke
// titik tangan dari kontrak tokoh. Benda 2D yang sama di papan tokoh dimatikan (entri BENDA diganti fungsi kosong)
// supaya tidak tergambar dua kali. Hanya berlaku di halaman yang memanggil pasangPegangan.
//
// Kedalaman: papan tokoh digeser 0,2 m ke arah kamera (pasangKedalaman di objek3d.js), jadi benda di tangan
// juga digeser ke kamera sepanjang garis pandang supaya tergambar di depan tangan. Tampak belakang: benda
// dibiarkan di bidang papan sehingga badan tokoh menutupinya, hanya bagian yang menyembul yang terlihat.
import * as THREE from "three";
import { BENDA, POSE } from "./tokoh2d.js";
import { B, N, kotak, silinder, bola, pipa, layar, kotakKarton, W, blitz } from "./objek3d.js";

// pembuat benda: Group dengan titik genggam di asal, +z = arah hadap tokoh, +y = atas
const BUAT = {
  hp: () => { const g = new THREE.Group(); kotak(g, 0.085, 0.16, 0.012, W.hitam, 0, -0.08, 0); layar(g, "kunci", 0.077, 0.15, 0, 0, -0.0065, 1); kotak(g, 0.03, 0.03, 0.004, W.arang, -0.018, 0.035, 0.008); return g; },
  hpRekam: () => { const g = new THREE.Group(), h = BUAT.hp(); h.rotation.z = Math.PI / 2; g.add(h); return g; },
  kamera: () => { const g = new THREE.Group(); kotak(g, 0.17, 0.11, 0.08, W.hitam, 0, -0.05, 0); kotak(g, 0.045, 0.12, 0.085, W.arang, -0.075, -0.06, 0); const l = silinder(g, 0.042, 0.045, 0.1, W.arang, 0, 0, 0); l.rotation.x = Math.PI / 2; l.position.set(0.02, 0.0, 0.09); silinder(g, 0.036, 0.036, 0.004, N(0x6f8fc0), 0, 0, 0).rotation.x = Math.PI / 2; g.children[g.children.length - 1].position.set(0.02, 0, 0.142); kotak(g, 0.05, 0.035, 0.03, W.hitam, 0.02, 0.06, -0.02); layar(g, "kamera", 0.1, 0.06, 0.01, -0.01, -0.0405, 3);
    // lampu kilat di atas lensa: muka putih dan pendar bundar, hanya terlihat saat blitz
    const kilat = new THREE.Group(); kilat.position.set(0.02, 0.09, 0.03); kilat.visible = false; kilat.userData.kilat = true; g.add(kilat);
    kotak(kilat, 0.05, 0.02, 0.012, N(0xffffff), 0, 0, 0.0);
    const pendar = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), new THREE.MeshBasicMaterial({ color: 0xfff8e0, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    pendar.material.userData.outlineParameters = { visible: false }; pendar.position.z = 0.02; kilat.add(pendar); return g; },
  toa: () => { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.035, 0.24, 18, 1, true), new THREE.MeshToonMaterial({ color: 0xf6f3ec, side: THREE.DoubleSide })); c.rotation.x = Math.PI / 2; c.position.set(0, 0.04, 0.16); g.add(c); silinder(g, 0.04, 0.04, 0.12, W.merah, 0, 0, 0).rotation.x = Math.PI / 2; g.children[1].position.set(0, 0.04, 0.0); kotak(g, 0.03, 0.08, 0.035, W.hitam, 0, -0.06, 0.0); return g; },
  kotak: () => { const g = new THREE.Group(); kotakKarton(g, 0, -0.1, 0.06, 0.32, 0.24, 0.28, 0, 1); return g; },
  gelas: () => { const g = new THREE.Group(); silinder(g, 0.04, 0.032, 0.11, W.putih, 0, -0.03, 0); silinder(g, 0.042, 0.042, 0.015, W.kayuTua, 0, 0.08, 0); silinder(g, 0.041, 0.036, 0.04, 0xc8775a, 0, 0.0, 0); return g; },
  ketel: () => { const g = new THREE.Group(); silinder(g, 0.07, 0.08, 0.12, W.hitam, 0, -0.02, 0.06); silinder(g, 0.02, 0.03, 0.03, W.hitam, 0, 0.1, 0.06); pipa(g, [0, 0.0, 0.13], [0, 0.11, 0.2], 0.007, W.hitam); pipa(g, [0, 0.11, 0.2], [0, 0.1, 0.26], 0.006, W.hitam); pipa(g, [0, 0.0, -0.0], [0, 0.1, 0.0], 0.012, W.kayu); return g; },
  scanner: () => { const g = new THREE.Group(); kotak(g, 0.05, 0.1, 0.05, W.arang, 0, -0.08, 0); const kep = kotak(g, 0.07, 0.06, 0.12, W.kuning, 0, 0.0, 0.04); void kep; /* berkas laser kelas 2 tak terlihat di udara bersih (Tyndall): hanya jendela merah dan garis di permukaan label */ const jendela = kotak(g, 0.06, 0.04, 0.004, N(0xff3030), 0, -0.02, 0.102); jendela.userData.sinar = true; const garis = kotak(g, 0.12, 0.004, 0.004, N(0xff3030), 0, 0.03, 0.64); garis.userData.sinar = true; return g; },
  remot: () => { const g = new THREE.Group(); kotak(g, 0.19, 0.035, 0.1, W.arang, 0, -0.02, 0); for (const sx of [-1, 1]) { pipa(g, [sx * 0.05, 0.015, 0], [sx * 0.05, 0.05, 0.005], 0.006, W.hitam); bola(g, 0.012, W.hitam, sx * 0.05, 0.052, 0.005, 6); } pipa(g, [0.08, 0.0, 0.04], [0.09, 0.1, 0.06], 0.004, W.hitam); const m = new THREE.Group(); m.position.set(0, 0.03, 0.05); m.rotation.x = -0.35; g.add(m); kotak(m, 0.13, 0.08, 0.008, W.hitam, 0, 0, 0); layar(m, "kamera", 0.12, 0.07, 0, 0.04, -0.005, 2); return g; },
  tablet: () => { const g = new THREE.Group(); kotak(g, 0.23, 0.17, 0.014, 0x3a3f2a, 0, -0.12, 0); kotak(g, 0.25, 0.02, 0.02, W.kuning, 0, -0.13, 0); kotak(g, 0.25, 0.02, 0.02, W.kuning, 0, 0.03, 0); layar(g, "hmi", 0.2, 0.14, 0, -0.035, -0.008, 2); return g; },
};
// nama benda 2D -> [pembuat 3D, cara pegang]. Cara: satu = tangan kanan; dua = titik tengah dua tangan;
// kiri = tangan kiri bila terlihat. rx = kemiringan ke arah wajah, naik = geser vertikal dari tangan (m).
const PETA = {
  hp: ["hp", { rx: 0.75, naik: 0.04, mukaMaks: 0.9 }], hpTelinga: ["hp", { ry: Math.PI / 2, rx: -0.2, naik: 0.06 }], hpSelfie: ["hp", { rx: -0.15, naik: 0.08, keluarBelakang: 0.1, mukaMaks: 0.9 }],
  hpRekam: ["hpRekam", { dua: true, rx: 1.2, naik: 0.03 }], kamera: ["kamera", { dua: true, naik: 0.1 }], toa: ["toa", { kiri: true, naik: 0.0 }],
  kotak: ["kotak", { dua: true, naik: 0.04 }], gelas: ["gelas", { naik: 0.02 }], gelasKopi: ["gelas", { naik: 0.02 }], gelasMinum: ["gelas", { rx: -1.0, naik: 0.03 }],
  ketel: ["ketel", { naik: 0.02 }], scanner: ["scanner", { naik: 0.04, rx: -0.15 }], remot: ["remot", { dua: true, naik: 0.0 }], clipboard: ["tablet", { kiri: true, rx: 0.55, naik: 0.08 }],
};
const MAJU_KAMERA = 0.26; // > geser papan (0,2 m)
const BAWA = { hp: "hp", gelas: "gelas", kotak: "kotak" };

export function pasangPegangan(scene, ambilTokoh, saatBuat = () => {}) {
  // tokoh2d menggambar sendiri hp, hpRekam, kamera, kotak, dan gelas bila BENDA[nama] kosong, jadi semua nama di
  // PETA diisi fungsi kosong, termasuk yang belum terdaftar (dulu hanya yang terdaftar: kamera tergambar dobel)
  for (const nama of Object.keys(PETA)) BENDA[nama] = () => {};
  BENDA.hpSelfie.lenganAtasBelakang = 0.42; // tampak belakang: lengan bawah swafoto terlihat di samping kepala (tokoh2d)
  const akar = new THREE.Group(); akar.name = "pegangan3d"; scene.add(akar);
  const milik = new Map(); // w -> { benda: Group, nama }
  const v = new THREE.Vector3(), kam = new THREE.Vector3();
  const buat = (nama) => { const g = BUAT[PETA[nama][0]](); g.traverse((m) => { if (m.isMesh) { m.castShadow = false; } }); akar.add(g); saatBuat(g); return g; };
  return {
    perbarui(waktu, dt, kamera) {
      const daftar = ambilTokoh() ?? [], hidup = new Set();
      kamera.getWorldPosition(kam);
      for (const isi of daftar) {
        const w = isi.w ?? isi, o = isi.o ?? null; hidup.add(w);
        const k = w.keadaan(), t = w.titik();
        let nama = k.jalan ? (o?.bawa ? BAWA[o.bawa] ?? null : null) : POSE[k.pose]?.benda ?? null;
        if (nama && !PETA[nama]) nama = null;
        // benda yang dipindah skenario (serah-terima, taruh, ambil) dipegang skenario.js, bukan di sini: tanpa ini kotak
        // tergambar dobel. Jeda lepas 0,3 s yang dulu ada juga dibuang: benda tertinggal di tangan pemberi sesudah
        // diserahkan. HP swafoto tidak lagi hilang karena rantai pose swafoto memegang HP sampai akhir (turunHp, cekFoto).
        if (nama && o?.kelola?.includes(PETA[nama][0])) nama = null;
        let rec = milik.get(w);
        // tampak belakang: tangan diukur tokoh2d sebelum badan (tanganBelakang). Benda tetap di bidang papan, jadi badan
        // menutup bagian yang di depan dada dan bagian yang mencuat (corong toa, sudut kotak, HP swafoto) tetap terlihat.
        // Dulu titik tangan kosong di tampak belakang, jadi benda hilang seluruhnya.
        const belakang = t?.pandang === "belakang", tKa = t?.tanganKanan ?? (belakang ? t.tanganBelakang : null), tKi = t?.tanganKiri ?? (belakang ? t.tanganKiriBelakang : null);
        if (!nama || !tKa) { if (rec) rec.benda.visible = false; continue; }
        if (!rec || rec.nama !== nama) { if (rec) akar.remove(rec.benda); rec = { benda: buat(nama), nama }; milik.set(w, rec); }
        const [, c] = PETA[nama], b = rec.benda; b.visible = true;
        if (c.dua && tKi) v.copy(tKa).add(tKi).multiplyScalar(0.5);
        else if (c.kiri && tKi) v.copy(tKi); else v.copy(tKa);
        v.y += c.naik ?? 0;
        // keluarBelakang: tampak belakang, benda digeser mendatar menjauhi kepala. HP swafoto di tangan setinggi wajah
        // tertutup kepala chibi yang besar; rujukan memperlihatkan HP (dan layar pratinjaunya) di samping kepala.
        if (belakang && c.keluarBelakang && t.kepala) { const dx = v.x - t.kepala.x, dz = v.z - t.kepala.z, dl = Math.hypot(dx, dz) || 1; v.x += (dx / dl) * c.keluarBelakang; v.z += (dz / dl) * c.keluarBelakang; }
        // geser ke kamera sepanjang garis pandang; tampak belakang dibiarkan di belakang badan
        if (t.pandang !== "belakang") { const d = v.distanceTo(kam); v.lerp(kam, Math.min(0.5, MAJU_KAMERA / d)); }
        b.position.copy(v);
        const arah = o?.arah ?? Math.PI, fx = -Math.sin(arah), fz = -Math.cos(arah);
        b.rotation.set(0, 0, 0, "YXZ"); b.rotation.y = Math.atan2(fx, fz) + (c.ry ?? 0); b.rotation.x = c.rx ?? 0;
        // mukaMaks: dari samping (90/-90 derajat) HP setebal 1,2 cm tinggal garis. Muka atau punggung HP diputar ke kamera
        // sampai sudutnya paling besar mukaMaks rad, jadi HP swafoto tetap terbaca sebagai HP dari sudut mana pun.
        if (c.mukaMaks) { let d = Math.atan2(kam.x - v.x, kam.z - v.z) - b.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); if (d > Math.PI / 2) d -= Math.PI; else if (d < -Math.PI / 2) d += Math.PI; if (Math.abs(d) > c.mukaMaks) b.rotation.y += Math.sign(d) * (Math.abs(d) - c.mukaMaks); }
        // gerak kecil: ketel miring saat menuang, minum mendekat ke mulut, sinar pemindai berkedip
        if (nama === "ketel") b.rotation.x = k.pose === "seduh2" ? 0.55 : 0.2;
        if (nama === "scanner") b.traverse((m) => { if (m.userData.sinar) m.visible = waktu % 1.2 < 0.5; });
        if (nama === "kamera") { const nyala = blitz(waktu, { w }); for (const m of b.children) if (m.userData.kilat) { m.visible = nyala; m.lookAt(kam); } }
        // skala mengikuti jarak supaya ukuran di layar sama dengan saat benda di bidang papan
        if (t.pandang !== "belakang") b.scale.setScalar(1 - Math.min(0.5, MAJU_KAMERA / (v.distanceTo(kam) + MAJU_KAMERA))); else b.scale.setScalar(1);
      }
      for (const [w, rec] of milik) if (!hidup.has(w)) { akar.remove(rec.benda); milik.delete(w); }
    },
    bersihkan() { scene.remove(akar); milik.clear(); },
  };
}
