// Draw call, segitiga, dan waktu per bingkai dunia pada bidikan kota (jam beku, kamera bebas), GPU nyata.
//   node scripts/ukur-kota-gambar.mjs <url /en> <lebarxtinggi> [--bingkai 40] [--dpr n]
// Waktu = rata-rata milidetik per `waktu(t)` (satu langkah dan satu gambar, lalu gl.finish). Pembanding: jalankan di build master dan build ini.
import { luncurkan, tidur } from "./lib/cdp.mjs";
const arg = process.argv.slice(2);
const nilai = (k, b) => (arg.includes(k) ? arg[arg.indexOf(k) + 1] : b);
const [W, H] = (arg[1] ?? "1192x760").split("x").map(Number);
const N = Number(nilai("--bingkai", 40));
const BIDIKAN = {
  kota: { posisi: [330, 360, 470], lihat: [-40, 20, 0] },
  jalan: { posisi: [75, 28, 70], lihat: [20, -2, 12] },
  simpang: { posisi: [20, 22, 60], lihat: [-81, -2, 15] },
  atap: { posisi: [-30, 190, 60], lihat: [-60, 0, -40] },
};
const c = await luncurkan({ W, H, dpr: Number(nilai("--dpr", W < 768 ? 2 : 1)), gpu: true });
const titik = await c.buka(arg[0]);
const ramai = titik.find((t) => t.nama === "ramai") ?? titik.at(-1);
await c.js(`window.scrollTo(0, ${Math.max(0, ramai.y - H / 2 + 40)}); true`);
await tidur(6000);
const hasil = {};
for (const [nama, b] of Object.entries(BIDIKAN)) {
  await c.js(`window.__stasiunUji.paksa(${JSON.stringify(b)}); window.__stasiunUji.waktu(40000); true`);
  await tidur(500);
  hasil[nama] = await c.js(`(() => { const u = window.__stasiunUji; const r = u.renderer; const gl = r.getContext();
    for (let i = 0; i < 8; i++) u.waktu(40000 + i * 90);
    gl.finish(); const t0 = performance.now();
    for (let i = 0; i < ${N}; i++) u.waktu(41000 + i * 90);
    gl.finish(); const ms = (performance.now() - t0) / ${N};
    return { ms: +ms.toFixed(2), calls: r.info.render.calls, segitiga: r.info.render.triangles }; })()`);
  console.log(nama, JSON.stringify(hasil[nama]));
}
console.log("galat:", c.galat.slice(0, 3));
c.tutup();
process.exit(0);
