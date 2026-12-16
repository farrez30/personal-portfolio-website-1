// Ukur tempo pindah bab lewat roda sungguhan: lama dari gestur sampai gulir diam dan kamera selesai (blend mati).
//   node scripts/ukur-tempo.mjs <url /en> [--gpu]
// Keluar kode 1 bila median lama pindah bab di luar 0,5 sampai 1,5 s (sasaran 0,8 s dengan ekor kamera). Bingkai yang
// tersendat membuat satu dua pindah bab lebih lama; makanya patokannya median, dan yang di luar sasaran tetap dicetak.
import { luncurkan, tidur } from "./lib/cdp.mjs";
const [url] = process.argv.slice(2);
const c = await luncurkan({ W: 1280, H: 720, gpu: process.argv.includes("--gpu") });
await c.buka(url);
await tidur(12000); // pemanasan selesai
const roda = (d) => c.kirim("Input.dispatchMouseEvent", { type: "mouseWheel", x: 640, y: 360, deltaX: 0, deltaY: d });
const ambil = () => c.js(`JSON.stringify({y: scrollY, a: document.querySelector('.stasiun').dataset.anchor, b: window.__stasiunUji.keadaan().blend})`).then(JSON.parse);
const hasil = [];
let gagal = 0;
for (const arah of [1, 1, 1, 1, 1, -1, -1, -1]) {
  const a0 = await ambil();
  const t0 = Date.now();
  await roda(100 * arah);
  let tMulai = null, tDiam = null, tKamera = null, lalu = a0.y, diam = 0, akhir = a0;
  for (let k = 0; k < 400; k++) {
    await tidur(16);
    const s = await ambil();
    const t = Date.now() - t0;
    if (tMulai == null && Math.abs(s.y - a0.y) > 2) tMulai = t;
    diam = Math.abs(s.y - lalu) < 0.5 ? diam + 16 : 0;
    lalu = s.y;
    if (tMulai != null && tDiam == null && diam >= 96) tDiam = t - 96;
    if (tMulai != null && tKamera == null && !s.b && diam >= 96) tKamera = t - 96;
    akhir = s;
    if (tKamera != null) break;
  }
  const ok = tMulai != null && tKamera != null && tKamera >= 500 && tKamera <= 1500;
  if (!ok) gagal++;
  hasil.push({ arah, dari: a0.a, ke: akhir.a, mulaiMs: tMulai, gulirDiamMs: tDiam, kameraSelesaiMs: tKamera, ok });
  console.log(`${arah > 0 ? "maju " : "mundur"} ${a0.a} -> ${akhir.a}  mulai ${tMulai} ms  gulir diam ${tDiam} ms  kamera selesai ${tKamera} ms  ${ok ? "ok" : "DI LUAR 0,5-1,5 s"}`);
  await tidur(300);
}
const urut = hasil.map((h) => h.kameraSelesaiMs ?? 1e9).sort((a, b) => a - b);
const median = urut[Math.floor(urut.length / 2)];
console.log(`\n${hasil.length} pindah bab, median ${median} ms, ${gagal} di luar 0,5-1,5 s`);
c.tutup();
process.exit(median >= 500 && median <= 1500 ? 0 : 1);
