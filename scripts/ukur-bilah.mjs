// Ukur lebar halaman di HP lewat Chrome headless (CDP, emulasi seluler): bilah atas tidak boleh
// melebarkan viewport layout (scrollWidth harus sama dengan innerWidth) di kedua mode.
//   node scripts/ukur-bilah.mjs <url> [lebar,lebar,...] [--mode imersif|ringan|semua]
// Keluar dengan kode 1 bila ada kombinasi yang melar.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const arg = process.argv.slice(2);
const url = arg[0] ?? "http://localhost:3000/en";
const lebar = (arg[1] && !arg[1].startsWith("--") ? arg[1] : "320,375,390").split(",").map(Number);
const modeArg = arg.includes("--mode") ? arg[arg.indexOf("--mode") + 1] : "semua";
const mode = modeArg === "semua" ? ["imersif", "ringan"] : [modeArg];

let port;
for (let i = 0; i < 20 && !port; i++) {
  const p = 9300 + Math.floor(Math.random() * 1500);
  if (!(await fetch(`http://127.0.0.1:${p}/json/version`).then(() => true, () => false))) port = p;
}
const profil = mkdtempSync(join(tmpdir(), "ukur-bilah-"));
const proc = spawn(
  process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  ["--headless=new", "--hide-scrollbars", "--no-first-run", "--enable-unsafe-swiftshader", "--use-angle=swiftshader", `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, "about:blank"],
  { stdio: "ignore" },
);
const bersih = () => {
  try {
    proc.kill();
  } catch {}
  for (let i = 0; i < 20; i++) {
    try {
      rmSync(profil, { recursive: true, force: true });
      return;
    } catch {
      const t = Date.now() + 250;
      while (Date.now() < t);
    }
  }
};
process.on("exit", bersih);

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
const kirim = (method, params = {}) =>
  new Promise((r) => {
    const i = ++id;
    tunggu.set(i, r);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const js = async (expression) => {
  const r = await kirim("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? "galat JS");
  return r.result?.result?.value;
};

await kirim("Page.enable");
await kirim("Runtime.enable");
let gagal = 0;
for (const m of mode) {
  for (const w of lebar) {
    await kirim("Emulation.setDeviceMetricsOverride", { width: w, height: 812, deviceScaleFactor: 2, mobile: true });
    await kirim("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    const { result } = await kirim("Page.addScriptToEvaluateOnNewDocument", { source: `localStorage.setItem("mode", ${JSON.stringify(m)});` });
    await kirim("Page.navigate", { url });
    for (let i = 0; i < 160; i++) {
      if (await js(`document.querySelectorAll(".bilah__alat button").length >= 3`)) break;
      await tidur(250);
    }
    await tidur(4000);
    const r = await js(`(() => {
      const de = document.documentElement;
      const alat = document.querySelector(".bilah__alat").getBoundingClientRect();
      const peluncur = document.querySelector(".maskot__peluncur")?.getBoundingClientRect();
      const tombol = [...document.querySelectorAll(".bilah__alat > *, .bilah__alat button, .bilah__alat a")].map((e) => e.getBoundingClientRect());
      const kanan = Math.max(...tombol.map((b) => b.right));
      const kiri = Math.min(...tombol.map((b) => b.left));
      return { sw: de.scrollWidth, iw: innerWidth, alatKanan: Math.round(alat.right), kanan: Math.round(kanan), kiri: Math.round(kiri), peluncurKanan: peluncur ? Math.round(peluncur.right) : null, jumlah: document.querySelectorAll(".bilah__alat button").length, anak: [...document.querySelector(".bilah__alat").children].map((e) => e.className.toString().slice(0, 14) + ":" + Math.round(e.getBoundingClientRect().width)).join(" ") };
    })()`);
    const baik = r.sw === w && r.iw === w && r.kanan <= w && (r.peluncurKanan === null || r.peluncurKanan <= w);
    if (!baik) gagal++;
    console.log(`${baik ? "OK  " : "GAGAL"} mode=${m} lebar=${w}`, JSON.stringify(r));
    await kirim("Page.removeScriptToEvaluateOnNewDocument", { identifier: result.identifier });
  }
}
bersih();
process.exit(gagal ? 1 : 0);
