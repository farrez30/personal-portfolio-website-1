// Potret kanvas dunia dari kamera bebas (window.__stasiunUji.paksa), untuk menyusun bidikan tanpa menggulir.
//   node scripts/foto-pose.mjs <url> <lebarxtinggi> <berkas-json> <folder-keluar> [--gpu]
// berkas-json: [{ "nama": "a", "posisi": [x,y,z], "lihat": [x,y,z] }, ...]. Kamera ada di babak gerbang
// (halaman dimuat di atas), jadi fov dan geser mengikuti pose gerbang untuk bentuk layar itu.
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";

const [url, ukuran, berkasJson, keluarArg] = process.argv.slice(2);
const gpu = process.argv.includes("--gpu");
const [W, H] = ukuran.split("x").map(Number);
const hp = W < 768;
const keluar = resolve(keluarArg);
mkdirSync(keluar, { recursive: true });
const poses = JSON.parse(readFileSync(berkasJson, "utf8"));

let port;
for (let i = 0; i < 20 && !port; i++) {
  const p = 9300 + Math.floor(Math.random() * 1500);
  if (!(await fetch(`http://127.0.0.1:${p}/json/version`).then(() => true, () => false))) port = p;
}
const profil = mkdtempSync(join(tmpdir(), "foto-pose-"));
const bendera = ["--headless=new", "--hide-scrollbars", "--no-first-run", `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`];
bendera.push(...(gpu ? ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"]));
const proc = spawn(process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", [...bendera, "about:blank"], { stdio: "ignore" });
process.on("exit", () => {
  try {
    proc.kill();
  } catch {}
  try {
    rmSync(profil, { recursive: true, force: true });
  } catch {}
});
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 40 && !ws; i++) {
  try {
    const p = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
    if (p) ws = new WebSocket(p.webSocketDebuggerUrl);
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
const kirim = (method, params = {}) => new Promise((r) => {
  const i = ++id;
  tunggu.set(i, r);
  ws.send(JSON.stringify({ id: i, method, params }));
});
const js = async (expression) => (await kirim("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
await kirim("Page.enable");
await kirim("Runtime.enable");
await kirim("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: hp ? 2 : 1, mobile: hp });
if (hp) await kirim("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await kirim("Page.addScriptToEvaluateOnNewDocument", { source: `localStorage.setItem("mode", "imersif");` });
await kirim("Page.navigate", { url: url + (url.includes("?") ? "&" : "?") + "uji-stasiun" });
for (let i = 0; i < 600; i++) {
  if (await js(`!!document.querySelector(".stasiun[data-siap]")`)) break;
  await tidur(250);
}
if (!(await js(`!!window.__stasiunUji`))) {
  console.log("dunia tidak siap", await js(`JSON.stringify({ href: location.href, stasiun: !!document.querySelector(".stasiun"), siap: document.querySelector(".stasiun")?.dataset?.siap, mode: localStorage.getItem("mode"), teks: document.body.innerText.slice(0, 120) })`));
  process.exit(1);
}
await js(`(() => { const s = document.createElement("style"); s.textContent = ${JSON.stringify("body > *:not(.stasiun), body > *:not(.stasiun) * { opacity: 0 !important; visibility: hidden !important; } .stasiun::after { display: none; }")}; document.head.append(s); return true; })()`);
for (const p of poses) {
  await js(`window.__stasiunUji.paksa(${JSON.stringify({ posisi: p.posisi, lihat: p.lihat })}); window.__stasiunUji.waktu(1000); true`);
  await tidur(hp ? 3000 : 600); // HP (DPR 2) lambat: dengan 400 ms bingkai tinta belum lengkap
  await js(`window.__stasiunUji.waktu(1000); true`);
  const r = await kirim("Page.captureScreenshot", { format: "jpeg", quality: 85 });
  writeFileSync(join(keluar, `${p.nama}.jpg`), Buffer.from(r.result.data, "base64"));
  console.log("foto", p.nama);
}
process.exit(0);
