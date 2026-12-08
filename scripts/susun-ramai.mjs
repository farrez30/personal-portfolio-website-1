// Penyusun letak keramaian: untuk tiap entri RAMAI mencari titik di lantai gedung yang lolos semua ukuran
// tests/ramai-ukur.mjs (di dalam bingkai, tidak tertutup, tidak menembus), paling lega dari tokoh lain.
// Pakai: node --import ./tests/kait-ikon.mjs scripts/susun-ramai.mjs  -> mencetak isi RAMAI untuk panggungRamai.js
import { GEDUNG, PANGGUNG, semuaTokoh, masalah } from "../tests/ramai-ukur.mjs";
import { RAMAI } from "../components/stasiun/panggungRamai.js";

const LANGKAH = 0.25;
const hasil = {};
for (const G of GEDUNG) {
  const awal = PANGGUNG[G.id].sel.length - (RAMAI[G.id]?.length ?? 0);
  const dasar = PANGGUNG[G.id].sel.slice(0, awal);
  const dipasang = [];
  const urut = [...RAMAI[G.id]].sort((a, b) => (b.lintas ? 0 : 1) - (a.lintas ? 0 : 1)); // pejalan terakhir, lintasannya butuh sisa lantai
  for (const s of urut) {
    let terbaik = null;
    const calon = [];
    const mx = G.w / 2 - 1.0, mz = G.d / 2 - 0.7;
    if (s.lintas) { for (let z = -mz; z <= mz; z += LANGKAH) calon.push({ ...s, x: -mx + 0.2, z, lintas: [[-mx + 0.2, z], [mx - 0.2, z]] }); }
    else for (let x = -mx; x <= mx; x += LANGKAH) for (let z = -mz; z <= mz; z += LANGKAH) calon.push({ ...s, x: +x.toFixed(2), z: +z.toFixed(2) });
    for (const c of calon) {
      const sel = [...dasar, ...dipasang, c];
      const R = semuaTokoh(G, sel, awal);
      if (masalah(G, R).length) continue;
      const baru = R.titik.filter((t) => t.asal.startsWith(`${c.divisi}#${c.i}`) && t.baru);
      const lain = R.titik.filter((t) => !baru.includes(t));
      let lega = Infinity;
      for (const b of baru) for (const pb of b.jejak) for (const o of lain) for (const po of o.jejak) lega = Math.min(lega, Math.hypot(pb[0] - po[0], pb[1] - po[1]));
      const dekatSeed = Math.hypot(c.x - s.x, c.z - s.z) * 0.05;
      const skor = Math.min(lega, 2.2) - dekatSeed;
      if (!terbaik || skor > terbaik.skor) terbaik = { c, skor, lega };
    }
    if (!terbaik) { console.error(`${G.id}: tidak ada tempat untuk ${s.divisi}#${s.i}`); continue; }
    dipasang.push(terbaik.c);
  }
  hasil[G.id] = dipasang;
  console.error(`${G.id}: ${dipasang.length}/${RAMAI[G.id].length} terpasang`);
}
const baris = (s) => `{ divisi: "${s.divisi}", i: ${s.i}, x: ${s.x}, z: ${s.z}${s.lintas ? `, lintas: ${JSON.stringify(s.lintas.map((p) => p.map((v) => +v.toFixed(2))))}` : ""} }`;
for (const [id, d] of Object.entries(hasil)) console.log(`  ${/-/.test(id) ? `"${id}"` : id}: [\n${d.map((s) => "    " + baris(s) + ",").join("\n")}\n  ],`);
