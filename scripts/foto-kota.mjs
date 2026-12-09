// Potret kota dari kamera bebas: node scripts/foto-kota.mjs <url /en> <lebarxtinggi> <folder> [--gpu] [--waktu detik] [--bidikan nama,...]
// Bidikan: hero (kamera kampus), kota (POSE_KOTA), jalan (di atas jalan depan kampus), simpang (persimpangan dekat kampus),
// pusat (menara pusat dari rendah), atap (dari atas). Jam dunia dibekukan pada --waktu (bawaan 40 s) dan senja 0.
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { luncurkan, tidur } from "./lib/cdp.mjs";

const arg = process.argv.slice(2);
const nilai = (k, b) => (arg.includes(k) ? arg[arg.indexOf(k) + 1] : b);
const [url, ukuran, folder] = arg;
const [W, H] = (ukuran ?? "1192x760").split("x").map(Number);
const keluar = resolve(folder ?? "foto-kota");
mkdirSync(keluar, { recursive: true });
const waktu = Number(nilai("--waktu", 40)) * 1000;
const BIDIKAN = {
  hero: null,
  kota: { posisi: [330, 360, 470], lihat: [-40, 20, 0] },
  jalan: { posisi: [75, 28, 70], lihat: [20, -2, 12] },
  simpang: { posisi: [20, 22, 60], lihat: [-81, -2, 15] },
  pusat: { posisi: [-120, 14, -40], lihat: [-270, 25, -200] },
  atap: { posisi: [-30, 190, 60], lihat: [-60, 0, -40] },
  dekat: { posisi: [-60, 9, 40], lihat: [-81, 0, 15] },
};
const pilih = nilai("--bidikan", "kota,jalan,simpang,pusat,atap,dekat").split(",");
const c = await luncurkan({ W, H, dpr: Number(nilai("--dpr", 1)), gpu: arg.includes("--gpu") });
const titik = await c.buka(url);
const ramai = titik.find((t) => t.nama === "ramai") ?? titik.at(-1);
await c.js(`window.scrollTo(0, ${Math.max(0, ramai.y - H / 2 + 40)}); true`);
await tidur(5000);
for (const nama of pilih) {
  const b = BIDIKAN[nama];
  if (b === undefined) continue;
  if (b === null) await c.js(`window.scrollTo(0, 0); window.__stasiunUji.paksa(null); true`);
  else await c.js(`window.__stasiunUji.paksa(${JSON.stringify(b)}); window.__stasiunUji.waktu(${waktu}); true`);
  await c.js(`window.__stasiunUji.waktu(${waktu}); true`);
  await tidur(900);
  await c.potret(join(keluar, `${nama}.png`));
  console.log("foto", nama);
}
console.log("galat konsol:", c.galat.slice(0, 5));
c.tutup();
process.exit(0);
