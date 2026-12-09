// Lembar kontak kota: bingkai tiap 0,08 detik jam dunia pada satu bidikan kamera bebas, lalu ditempel jadi satu gambar (Pillow).
//   node scripts/lembar-kota.mjs <url /en> <lebarxtinggi> <folder> <bidikan> [--bingkai 24] [--mulai 40]
// Bidikan: kota, jalan, simpang, atap, dekat (lihat scripts/foto-kota.mjs). Keluaran: <folder>/<bidikan>-<WxH>.jpg
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { luncurkan, tidur } from "./lib/cdp.mjs";
const arg = process.argv.slice(2);
const nilai = (k, b) => (arg.includes(k) ? arg[arg.indexOf(k) + 1] : b);
const [url, ukuran, folder, bid] = arg;
const [W, H] = ukuran.split("x").map(Number);
const keluar = resolve(folder);
mkdirSync(keluar, { recursive: true });
const N = Number(nilai("--bingkai", 24));
const t0 = Number(nilai("--mulai", 40));
const BIDIKAN = {
  kota: { posisi: [330, 360, 470], lihat: [-40, 20, 0] },
  jalan: { posisi: [75, 28, 70], lihat: [20, -2, 12] },
  simpang: { posisi: [20, 22, 60], lihat: [-81, -2, 15] },
  atap: { posisi: [-30, 190, 60], lihat: [-60, 0, -40] },
  dekat: { posisi: [-60, 9, 40], lihat: [-81, 0, 15] },
};
const c = await luncurkan({ W, H, dpr: 1, gpu: true });
const titik = await c.buka(url);
const ramai = titik.find((t) => t.nama === "ramai") ?? titik.at(-1);
await c.js(`window.scrollTo(0, ${Math.max(0, ramai.y - H / 2 + 40)}); true`);
await tidur(6000);
await c.js(`window.__stasiunUji.paksa(${JSON.stringify(BIDIKAN[bid])}); true`);
const berkas = [];
for (let i = 0; i < N; i++) {
  await c.js(`window.__stasiunUji.waktu(${(t0 + i * 0.08) * 1000}); true`);
  const nama = join(keluar, `_b${String(i).padStart(3, "0")}.jpg`);
  await c.potret(nama, { format: "jpeg", kualitas: 70 });
  berkas.push(nama);
}
c.tutup();
const py = `
import sys
from PIL import Image, ImageDraw
fs = sys.argv[2:]; out = sys.argv[1]
ims = [Image.open(f) for f in fs]
w, h = ims[0].size
kol = 6 if w > h else 8
s = 0.33 if w > h else 0.4
tw, th = int(w * s), int(h * s)
baris = (len(ims) + kol - 1) // kol
L = Image.new("RGB", (tw * kol, th * baris), "white")
d = ImageDraw.Draw(L)
for i, im in enumerate(ims):
    x, y = (i % kol) * tw, (i // kol) * th
    L.paste(im.resize((tw, th)), (x, y))
    d.text((x + 3, y + 2), f"{i * 0.08:.2f}s", fill=(255, 255, 0))
L.save(out, quality=82)
`;
writeFileSync(join(keluar, "_lembar.py"), py);
const r = spawnSync("python", [join(keluar, "_lembar.py"), join(keluar, `${bid}-${W}x${H}.jpg`), ...berkas], { stdio: "inherit" });
console.log("lembar", bid, W, H, r.status);
process.exit(0);
