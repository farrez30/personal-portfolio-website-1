// Pemeriksa aturan tata kota (bukan berkas tes: diimpor stasiun-kota-tata.test.mjs). Tiap pemeriksa
// membaca data kotaTata dan mengembalikan daftar pelanggaran (kosong = lolos), supaya pemeriksa
// sendiri bisa diuji dengan kota yang sengaja dirusak.
import { jarakKotakRuas, jarakKotakGaris, jarakTitikRuas, jarakTitikGaris, kotakIrisan } from "../components/stasiun/kotaGeo.js";

const jalanRiil = (t) => t.jalan.filter((r) => !r.pintu);
const pusatKotak = (r) => [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2];

// 1. Tapak gedung tidak menyentuh sungai plus sempadan.
export function tapakDiSungai(t) {
  const batas = t.sungai.lebar / 2 + t.sungai.sempadan;
  return t.bangunan.filter((b) => jarakKotakGaris(b, t.sungai.titik) < batas).map((b, i) => `gedung ${b.lot} ${jarakKotakGaris(b, t.sungai.titik).toFixed(1)} m dari sumbu sungai (minimal ${batas})`);
}

// 2. Tapak gedung tidak menyentuh pita jalan mana pun (jalur masuk kantor tidak dihitung).
export function tapakDiJalan(t) {
  const out = [];
  for (const b of t.bangunan) for (const r of jalanRiil(t)) {
    const d = jarakKotakRuas(b, r.a, r.b) - r.lebar / 2;
    if (d < 0) out.push(`gedung ${b.lot} menimpa jalan ${r.kelas} ${r.a}-${r.b} sedalam ${(-d).toFixed(1)} m`);
  }
  return out;
}

// 3. Setiap lot menempel di tepi jalan (jarak pita ke lot paling jauh 1 m).
export function lotTanpaJalan(t) {
  return t.lot.filter((l) => !jalanRiil(t).some((r) => jarakKotakRuas(l, r.a, r.b) - r.lebar / 2 <= 1)).map((l) => `lot ${l.x0},${l.z0} tanpa tepi jalan`);
}

// 4. Jembatan: tiap jalan yang memotong air kelas kolektor atau arteri, berjembatan, menyilang 60..120
// derajat, dan ada minimal dua.
export function jembatan(t) {
  const out = [];
  const air = t.sungai.titik;
  const dekat = (p) => jarakTitikGaris(p, air) < t.sungai.lebar / 2;
  let jumlah = 0;
  for (const r of jalanRiil(t)) {
    let basah = false;
    const n = 400;
    for (let k = 0; k <= n; k++) if (dekat([r.a[0] + ((r.b[0] - r.a[0]) * k) / n, r.a[1] + ((r.b[1] - r.a[1]) * k) / n])) basah = true;
    if (!basah) continue;
    if (!(r.kelas === "K" || r.kelas === "A")) out.push(`jalan ${r.kelas} ${r.a}-${r.b} menyeberang tanpa kelas kolektor atau arteri`);
    else if (!r.jembatan) out.push(`jalan ${r.a}-${r.b} memotong sungai tanpa jembatan`);
    else {
      jumlah++;
      // arah sungai di titik silang: dari titik sungai terdekat ke tengah jembatan
      const mid = [(r.jembatan.x0 + r.jembatan.x1) / 2, r.a[1] + ((r.b[1] - r.a[1]) * (((r.jembatan.x0 + r.jembatan.x1) / 2 - r.a[0]) / (r.b[0] - r.a[0] || 1)))];
      let best = 0;
      let dm = Infinity;
      for (let i = 0; i + 1 < air.length; i++) {
        const d = jarakTitikRuas(mid, air[i], air[i + 1]);
        if (d < dm) [dm, best] = [d, i];
      }
      const s = [air[best + 1][0] - air[best][0], air[best + 1][1] - air[best][1]];
      const u = [r.b[0] - r.a[0], r.b[1] - r.a[1]];
      const sdt = (Math.acos(Math.abs(s[0] * u[0] + s[1] * u[1]) / (Math.hypot(...s) * Math.hypot(...u))) * 180) / Math.PI;
      if (sdt < 60 || sdt > 120) out.push(`jembatan ${r.a}-${r.b} menyilang ${sdt.toFixed(0)} derajat`);
    }
  }
  if (jumlah < 2) out.push(`hanya ${jumlah} jembatan`);
  return out;
}

// 5. Hierarki lebar: arteri minimal 2x lokal, sungai minimal 2x arteri.
export function hierarki(t) {
  const lebar = (k) => jalanRiil(t).filter((r) => r.kelas === k).map((r) => r.lebar);
  const [l, k, a] = [lebar("L"), lebar("K"), lebar("A")].map((v) => v[0]);
  const out = [];
  if (!(l < k && k < a)) out.push(`urutan lebar ${l} ${k} ${a}`);
  if (a < 2 * l) out.push(`arteri ${a} kurang dari 2x lokal ${l}`);
  if (t.sungai.lebar < 2 * a) out.push(`sungai ${t.sungai.lebar} kurang dari 2x arteri ${a}`);
  if (lebar("A").length < 2) out.push("arteri kurang dari 2 ruas");
  return out;
}

// 6. Tinggi gedung: median di 20% radius pusat minimal 4x median di luar 70% radius.
export function gradienTinggi(t, nisbah = 4) {
  const med = (v) => v.sort((a, b) => a - b)[Math.floor(v.length / 2)];
  const d = (b) => Math.hypot(...pusatKotak(b).map((v, i) => v - t.pusat[i]));
  const dalam = t.bangunan.filter((b) => d(b) <= 0.2 * t.radius).map((b) => b.h);
  const luar = t.bangunan.filter((b) => d(b) >= 0.7 * t.radius).map((b) => b.h);
  if (dalam.length < 5 || luar.length < 5) return [`sampel kurang (${dalam.length}, ${luar.length})`];
  const [a, b] = [med(dalam), med(luar)];
  return a / b >= nisbah ? [] : [`median pusat ${a.toFixed(1)} vs luar ${b.toFixed(1)} = ${(a / b).toFixed(2)}x`];
}

// 7. Luas blok bervariasi (koefisien variasi minimal 0,25), blok sungai tidak dihitung.
export function variasiBlok(t, min = 0.25) {
  const luas = t.blok.filter((b) => b.jenis !== "sungai").map((b) => (b.x1 - b.x0) * (b.z1 - b.z0));
  const m = luas.reduce((s, v) => s + v, 0) / luas.length;
  const cv = Math.sqrt(luas.reduce((s, v) => s + (v - m) ** 2, 0) / luas.length) / m;
  return cv >= min ? [] : [`variasi luas blok ${cv.toFixed(2)}`];
}

// 8. Porsi pita jalan (sampel 5 m) di dalam area kota: 25 sampai 35 persen.
export function porsiJalan(t, [lo, hi] = [0.25, 0.35]) {
  const { x0, x1, z0, z1 } = t.rect;
  let n = 0;
  let jalan = 0;
  const rs = jalanRiil(t);
  for (let x = x0 + 2.5; x < x1; x += 5) for (let z = z0 + 2.5; z < z1; z += 5) {
    n++;
    if (rs.some((r) => jarakTitikRuas([x, z], r.a, r.b) < r.lebar / 2)) jalan++;
  }
  const p = jalan / n;
  return p >= lo && p <= hi ? [] : [`porsi jalan ${(p * 100).toFixed(1)} persen`];
}

// 9. Porsi taman dan air 10 sampai 20 persen.
export function porsiHijauAir(t, [lo, hi] = [0.1, 0.2]) {
  const { x0, x1, z0, z1 } = t.rect;
  const luas = (x1 - x0) * (z1 - z0);
  const taman = t.taman.reduce((s, r) => s + (r.x1 - r.x0) * (r.z1 - r.z0), 0);
  const air = t.sungai.lebar * (z1 - z0);
  const p = (taman + air) / luas;
  return p >= lo && p <= hi ? [] : [`porsi taman dan air ${(p * 100).toFixed(1)} persen`];
}

// 10. Landmark: blok kantor memuat minimal 3 gedung lain, kantor 1,2..1,5x gedung tertinggi dalam
// 2 blok (radius t.radiusKantor).
export function landmark(t) {
  const out = [];
  const k = t.kantor;
  const sebelah = t.bangunan.filter((b) => b.blok === k.blok);
  if (sebelah.length < 3) out.push(`blok kantor hanya ${sebelah.length} gedung lain`);
  const dekat = t.bangunan.filter((b) => Math.hypot(...pusatKotak(b)) <= t.radiusKantor);
  const tertinggi = Math.max(...dekat.map((b) => b.h));
  const nisbah = k.tinggi / tertinggi;
  if (nisbah < 1.2 || nisbah > 1.5) out.push(`kantor ${k.tinggi} m vs tetangga ${tertinggi} m = ${nisbah.toFixed(2)}x`);
  if (dekat.some((b) => kotakIrisan(b, k.tapak))) out.push("gedung menimpa kantor");
  return out;
}

// 11. Graf jalan satu komponen.
export function grafSatu(t) {
  const induk = t.graf.simpul.map((_, i) => i);
  const cari = (i) => (induk[i] === i ? i : (induk[i] = cari(induk[i])));
  for (const [a, b] of t.graf.sisi) induk[cari(a)] = cari(b);
  const akar = new Set(t.graf.simpul.map((_, i) => cari(i)));
  return akar.size === 1 ? [] : [`${akar.size} komponen`];
}

// 12. Titik pada garis tengah jalan mana pun dalam setengah lebar.
export function diJalan(t, p, sela = 0) {
  return jalanRiil(t).concat(t.jalan.filter((r) => r.pintu)).some((r) => jarakTitikRuas(p, r.a, r.b) <= r.lebar / 2 + sela);
}
