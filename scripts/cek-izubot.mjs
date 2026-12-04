// Cek per bingkai transisi Izubot di halaman sungguhan (aturan "periksa adegan per adegan"): Chrome headless,
// gerak TIDAK dikurangi, waktu halaman diperlambat 10 kali (requestAnimationFrame dan performance.now), lalu
// pojok kanan bawah dipotret tiap 40 ms waktu animasi selama Izubot keluar dan masuk. Arah dipaksa lewat
// ?izubot-arah= (hanya mode dev). Lembar kontaknya dibuat dengan lembar-kontak.py di skill aset-visual-web.
//
//   node scripts/cek-izubot.mjs <url dasar, mis. http://localhost:3217/en> <folder> [arah,arah] [--tema light]
//        [--lebar 1280 --tinggi 800] [--chat "pesan"]
//   node scripts/cek-izubot.mjs <url> <folder> --seret [cara,cara]
//        Izubot diseret pelan, didiamkan (pasrah), dikocok, dilempar, lalu pulang dengan cara yang dipaksa lewat
//        ?izubot-pulang=; seluruh layar dipotret tiap 60 ms waktu animasi.

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const a = process.argv.slice(2);
const [dasar, keluar] = a;
const opsi = (n, d) => (a.includes(n) ? a[a.indexOf(n) + 1] : d);
const daftar = (a[2] && !a[2].startsWith("--") ? a[2] : "portal,arsir,pegas,gelembung,selancar,melayang,teleport,lubang").split(",");
const tema = opsi("--tema", "dark");
const lebar = Number(opsi("--lebar", 1280));
const tinggi = Number(opsi("--tinggi", 800));
const LAMBAT = 10;
const TIAP = 40; // ms waktu animasi per bingkai
if (!dasar || !keluar) {
  console.error("pakai: node scripts/cek-izubot.mjs <url> <folder> [arah,...]");
  process.exit(2);
}

const chrome = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const profil = mkdtempSync(join(tmpdir(), "cek-izubot-"));
const port = 9400 + Math.floor(Math.random() * 400);
const proc = spawn(chrome, ["--headless=new", "--hide-scrollbars", "--no-first-run", `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, "about:blank"], { stdio: "ignore" });
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));

let ws;
for (let i = 0; i < 60 && !ws; i++) {
  try {
    const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === "page");
    if (t) ws = new WebSocket(t.webSocketDebuggerUrl);
  } catch {}
  if (!ws) await tidur(250);
}
await new Promise((r) => ws.addEventListener("open", r));
let id = 0;
const tunggu = new Map();
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  tunggu.get(m.id)?.(m);
  tunggu.delete(m.id);
});
const kirim = (method, params = {}) =>
  new Promise((r) => {
    const i = ++id;
    tunggu.set(i, r);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const nilai = async (expr) => (await kirim("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;

await kirim("Page.enable");
await kirim("Emulation.setDeviceMetricsOverride", { width: lebar, height: tinggi, deviceScaleFactor: Number(opsi("--skala", 2)), mobile: lebar < 600 });
// Waktu halaman diperlambat sebelum skrip situs jalan. Mode Ringan supaya dunia 3D tidak ikut membebani.
await kirim("Page.addScriptToEvaluateOnNewDocument", {
  source: `(() => {
    const L = ${LAMBAT}, now = performance.now.bind(performance), t0 = now();
    performance.now = () => t0 + (now() - t0) / L;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => raf((t) => cb(t0 + (t - t0) / L));
    // setTimeout ikut diperlambat, supaya cadangan berbasis jam (mis. panel dibuka setelah transisi) tetap sejalan
    const st = window.setTimeout.bind(window);
    window.setTimeout = (f, ms = 0, ...x) => st(f, ms * L, ...x);
    try { localStorage.setItem("mode", "ringan"); localStorage.setItem("theme", ${JSON.stringify(tema)}); sessionStorage.setItem("izubot:disapa", "1"); } catch {}
  })();`,
});

const SERET = a.includes("--seret");
const lp = Number(opsi("--potong", 460));
const potong = SERET ? { x: 0, y: 0, width: lebar, height: tinggi, scale: 0.5 } : { x: lebar - Math.min(lp, lebar), y: tinggi - Math.min(lp, tinggi), width: Math.min(lp, lebar), height: Math.min(lp, tinggi), scale: 1 };
const potret = async (berkas) => {
  const r = await kirim("Page.captureScreenshot", { format: "png", clip: potong });
  writeFileSync(berkas, Buffer.from(r.result.data, "base64"));
  if (process.env.CEK_SVG) writeFileSync(berkas.replace(/\.png$/, ".svg.txt"), String(await nilai("document.querySelector('.maskot__tokoh svg')?.outerHTML ?? ''")));
};
// Potret tiap TIAP ms waktu animasi sampai lama ms; waktu dibaca dari halaman (sudah diperlambat).
async function rekam(folder, lama, aksi = [], tiap = TIAP) {
  mkdirSync(folder, { recursive: true });
  const mulai = await nilai("performance.now()");
  let berikut = 0;
  aksi = [...aksi];
  while (berikut <= lama) {
    const kini = (await nilai("performance.now()")) - mulai;
    while (aksi.length && aksi[0][0] <= kini) await aksi.shift()[1]();
    if (kini >= berikut) {
      await potret(join(folder, `${String(Math.round(kini)).padStart(5, "0")}.png`));
      berikut += tiap;
    } else await tidur(((berikut - kini) * LAMBAT) / 2);
  }
}

const { DURASI } = await import("../components/izubot/transisi.js");
const tetikus = (type, x, y, tombol = true) => kirim("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: tombol ? 1 : 0, clickCount: type === "mouseMoved" ? 0 : 1 });
async function siapkan(url) {
  await kirim("Page.navigate", { url });
  for (let i = 0; i < 120; i++) {
    if (await nilai("!!document.querySelector('.maskot__peluncur') && document.readyState === 'complete' && !('pembuka' in document.documentElement.dataset)")) break;
    await tidur(250);
  }
  await tidur(1500);
  await nilai("document.documentElement.dataset.theme = " + JSON.stringify(tema));
  await nilai("document.querySelector('.maskot__peluncur').dispatchEvent(new PointerEvent('pointerenter')); new Promise(r => setTimeout(r, 30))");
  await tidur(1500);
}
if (SERET) {
  const { DAFTAR_CARA } = await import("../components/izubot/pulang.js");
  const daftarCara = a[a.indexOf("--seret") + 1] && !a[a.indexOf("--seret") + 1].startsWith("--") ? a[a.indexOf("--seret") + 1].split(",") : DAFTAR_CARA;
  for (const cara of daftarCara) {
    await siapkan(`${dasar}?izubot-arah=pegas&izubot-pulang=${cara}&izubot-diam=1`);
    await nilai("document.querySelector('.maskot__peluncur').click()");
    await tidur(DURASI.pegas.keluar * 1000 * LAMBAT + 2000);
    await nilai("document.querySelector('.maskot__minim, .obrolan [aria-label*=\"inimi\"]')?.click()");
    const r = await nilai("(() => { const b = document.querySelector('.maskot__tokoh svg').getBoundingClientRect(); return [b.left + b.width * 0.5, b.top + b.height * 0.2]; })()");
    const [x0, y0] = r;
    const aksi = [[0, () => tetikus("mousePressed", x0, y0)]];
    // seret pelan ke kiri atas (bandul), diam (pasrah), dikocok, lalu dilempar ke kiri atas
    for (let i = 1; i <= 20; i++) aksi.push([i * 20, () => tetikus("mouseMoved", x0 - i * 15, y0 - i * 8)]);
    const [x1, y1] = [x0 - 300, y0 - 160];
    for (let i = 0; i < 6; i++) aksi.push([1500 + i * 50, () => tetikus("mouseMoved", x1 + (i % 2 ? 70 : -70), y1)]);
    for (let i = 1; i <= 5; i++) aksi.push([1800 + i * 16, () => tetikus("mouseMoved", x1 - i * 30, y1 - i * 12)]);
    aksi.push([1900, () => tetikus("mouseReleased", x1 - 150, y1 - 60, false)]);
    await rekam(join(keluar, cara), 7200, aksi, 60);
    console.log(`${cara}: diseret, dilempar, pulang dipotret`);
  }
  ws.close();
  proc.kill();
  await tidur(500);
  try {
    rmSync(profil, { recursive: true, force: true });
  } catch {}
  process.exit(0);
}
for (const arah of daftar) {
  await kirim("Page.navigate", { url: `${dasar}?izubot-arah=${arah}` });
  for (let i = 0; i < 120; i++) {
    if (await nilai("!!document.querySelector('.maskot__peluncur') && document.readyState === 'complete' && !('pembuka' in document.documentElement.dataset)")) break;
    await tidur(250);
  }
  await tidur(1500);
  await nilai("document.documentElement.dataset.theme = " + JSON.stringify(tema));
  // muat mesin dulu (seperti saat kursor mendekat), lalu klik
  await nilai("document.querySelector('.maskot__peluncur').dispatchEvent(new PointerEvent('pointerenter')); new Promise(r => setTimeout(r, 30))");
  await tidur(1500);
  await nilai("document.querySelector('.maskot__peluncur').click()");
  await rekam(join(keluar, arah, "keluar"), DURASI[arah].keluar * 1000 + 600);
  await tidur(300);
  const tutup = await nilai("(() => { const b = document.querySelector('.maskot__tutup'); if (!b) return false; b.click(); return true; })()");
  if (tutup) await rekam(join(keluar, arah, "masuk"), DURASI[arah].masuk * 1000 + 400);
  console.log(`${arah}: keluar dan ${tutup ? "masuk" : "MASUK GAGAL (tombol tutup tidak ada)"} dipotret`);
  await nilai("localStorage.removeItem('izubot:tutup')");
}
ws.close();
proc.kill();
await tidur(500);
try {
  rmSync(profil, { recursive: true, force: true });
} catch {}
