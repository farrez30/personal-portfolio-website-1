// Biaya CPU satu bingkai dunia, tahan beban PC: jam dunia dibekukan, tiap versi mengerjakan bingkai yang sama (benih acak
// sama), dan yang dilaporkan median dan minimum waktu utas utama per bingkai, bukan jarak antarbingkai.
//   node scripts/ukur-bingkai.mjs <url /en> [url lain ...] [--ukuran 390x844] [--ulang 3] [--keluar x.json]
// Versi diukur berselang-seling. Pakai ukur-laju.mjs untuk kelancaran nyata, hanya saat PC sepi.
import { writeFileSync } from "node:fs";
import { luncurkan, tidur, bekukan } from "./lib/cdp.mjs";

const arg = process.argv.slice(2);
const nilai = (k, b) => (arg.includes(k) ? arg[arg.indexOf(k) + 1] : b);
const url = arg.filter((x) => /^https?:/.test(x));
const [W, H] = nilai("--ukuran", "390x844").split("x").map(Number);
const ulang = Number(nilai("--ulang", 3));
const BLOK = 8, BINGKAI = 30;
const BENIH = `(() => { let a = 12345; Math.random = () => ((a = (a * 16807) % 2147483647) / 2147483647); })();`;
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

async function ukur(u) {
  const c = await luncurkan({ W, H, gpu: true });
  try {
    await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: BENIH });
    await c.kirim("Performance.enable", { timeDomain: "threadTicks" });
    const utas = async () => (await c.kirim("Performance.getMetrics")).result.metrics.find((m) => m.name === "TaskDuration").value * 1000;
    const titik = await c.buka(u);
    for (let i = 0; i < 240 && !(await c.js(`window.__stasiunUji.info().panas.selesai?.lab ?? null`)); i++) await tidur(250);
    const hasil = {};
    let t = 100000;
    for (const [i, x] of titik.entries()) {
      await bekukan(c, t);
      await c.js(`scrollTo({ top: ${Math.round(Math.max(0, x.y + ((titik[i + 1]?.y ?? x.y + H) - x.y) * 0.5 - H / 2))}, behavior: "instant" }); true`);
      await tidur(120);
      const maju = (n, dt) => c.js(`(() => { for (let k = 0; k < ${n}; k++) window.__stasiunUji.waktu(${t} + k * ${dt}); return true; })()`).then(() => (t += n * dt));
      await maju(60, 100); // kamera mendarat
      const blok = [];
      for (let b = 0; b < BLOK; b++) {
        const a = await utas();
        await maju(BINGKAI, 16.7);
        blok.push(((await utas()) - a) / BINGKAI);
      }
      hasil[x.nama] = blok;
    }
    return hasil;
  } finally {
    c.tutup();
  }
}

const semua = Object.fromEntries(url.map((u) => [u, {}]));
for (let k = 0; k < ulang; k++)
  for (const u of k % 2 ? [...url].reverse() : url) for (const [n, b] of Object.entries(await ukur(u))) (semua[u][n] ??= []).push(...b);
const tabel = {};
for (const n of Object.keys(semua[url[0]]))
  tabel[n] = Object.fromEntries(url.flatMap((u, i) => [[`median ${i + 1}`, +median(semua[u][n]).toFixed(2)], [`min ${i + 1}`, +Math.min(...semua[u][n]).toFixed(2)]]));
url.forEach((u, i) => console.log(`${i + 1} = ${u}`));
console.log(`ms utas utama per bingkai, ${W}x${H}, ${ulang} putaran x ${BLOK} blok x ${BINGKAI} bingkai`);
console.table(tabel);
if (nilai("--keluar", "")) writeFileSync(nilai("--keluar", ""), JSON.stringify(semua));
process.exit(0);
