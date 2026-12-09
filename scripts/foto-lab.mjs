// Potret cepat modul lab dan zoom satelit di Chrome headless yang tetap hidup antar panggilan (port 9777).
// node scripts/foto-lab.mjs <lebarxtinggi> <keluar> [--url http://localhost:3471/en] [--reload] [--k 0,0.2,..] [--t 12.3] [--pose px,py,pz,lx,ly,lz ...] [--stat k1,k2] [--zoom --dt 80 --n 90] [--stop] [--hide mesh1,mesh2] [--eval js] [--init js] [--tunggu ms]
// Server dev: npx next dev --webpack -p 3471, dibuka lewat localhost (docs/pelajaran.md). GPU=1 untuk Chrome dengan GPU. Hasil angka --stat: draw call dengan dan tanpa isi baru, ms CPU atur.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, mkdtempSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";

const arg = process.argv.slice(2);
const nilai = (k, b) => (arg.includes(k) ? arg[arg.indexOf(k) + 1] : b);
const semua = (k) => arg.flatMap((a, i) => (a === k ? [arg[i + 1]] : []));
const [W, H] = (arg[0] ?? "1280x720").split("x").map(Number);
const keluar = resolve(arg[1] ?? "foto");
mkdirSync(keluar, { recursive: true });
const URL = nilai("--url", "http://localhost:3471/en");
const PORT = 9777;
const hp = W < 768;
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
const hidup = await fetch(`http://127.0.0.1:${PORT}/json/version`).then(() => true, () => false);
if (arg.includes("--stop")) {
  if (hidup) {
    const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    const w = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise((r) => w.addEventListener("open", r));
    w.send(JSON.stringify({ id: 1, method: "Browser.close" }));
  }
  process.exit(0);
}
if (!hidup) {
  const profil = mkdtempSync(join(tmpdir(), "foto-lab-"));
  const p = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--hide-scrollbars", "--no-first-run", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profil}`, process.env.GPU ? "--enable-gpu" : "--enable-unsafe-swiftshader", process.env.GPU ? "--use-angle=d3d11" : "--use-angle=swiftshader", "about:blank"], { stdio: "ignore", detached: true });
  p.unref();
  for (let i = 0; i < 40; i++) {
    if (await fetch(`http://127.0.0.1:${PORT}/json/version`).then(() => true, () => false)) break;
    await tidur(250);
  }
}
const tab = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === "page");
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0;
const tunggu = new Map();
const galat = [];
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") galat.push(m.params.args.map((x) => x.value ?? x.description).join(" ").slice(0, 300));
  if (m.method === "Runtime.exceptionThrown") galat.push(m.params.exceptionDetails.exception?.description?.slice(0, 400));
  tunggu.get(m.id)?.(m);
  tunggu.delete(m.id);
});
const kirim = (method, params = {}) => new Promise((r) => { const i = ++id; tunggu.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async (expression) => {
  const r = await kirim("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? "galat JS");
  return r.result?.result?.value;
};
await kirim("Page.enable");
await kirim("Runtime.enable");
await kirim("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: hp ? 2 : 1, mobile: hp });
const sudah = await js(`location.href.startsWith(${JSON.stringify(URL)}) && !!window.__stasiunUji`).catch(() => false);
if (!sudah || arg.includes("--reload")) {
  await kirim("Page.addScriptToEvaluateOnNewDocument", { source: `localStorage.setItem("mode", "imersif");` + (nilai("--init", "") ) });
  await kirim("Page.navigate", { url: URL + "?uji-stasiun" });
  for (let i = 0; i < 800; i++) {
    if (await js(`!!document.querySelector(".stasiun[data-siap]")`).catch(() => false)) break;
    await tidur(250);
  }
  if (!(await js(`!!window.__stasiunUji`))) { console.log("dunia tidak siap", galat); process.exit(1); }
}
const titik = (await js(`document.querySelector(".stasiun").dataset.titik`)).split(" ").map((x) => { const [n, y] = x.split(":"); return { nama: n, y: Number(y) }; });
const iLab = titik.findIndex((t) => t.nama === "modul-lab");
if (arg.includes('--zoom')) {
  const iP = titik.findIndex((x) => x.nama === 'penutup');
  await js(`(() => { scrollTo(0, Math.max(0, ${titik[iP].y} - innerHeight / 2 + 40)); dispatchEvent(new Event('scroll')); return true; })()`);
  await tidur(4000);
  await js(`document.getElementById('sembunyi')?.remove(); (() => { const s = document.createElement('style'); s.id = 'sembunyi'; s.textContent = ${JSON.stringify('body > *:not(.stasiun), body > *:not(.stasiun) * { opacity: 0 !important; visibility: hidden !important; } .stasiun::after { display: none; }')}; document.head.append(s); return true; })()`);
  let z0 = 7e8;
  await js(`window.__stasiunUji.waktu(${z0}); true`);
  await js(`(() => { scrollTo(0, ${titik[iLab].y} - innerHeight / 2 + 40); dispatchEvent(new Event('scroll')); return true; })()`);
  await tidur(800);
  const dt = Number(nilai('--dt', 400));
  for (let i = 0; i <= Number(nilai('--n', 18)); i++) {
    await js(`window.__stasiunUji.waktu(${z0 + i * dt}); true`);
    const r = await kirim('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
    writeFileSync(join(keluar, `zoom${String(i).padStart(2, '0')}.jpg`), Buffer.from(r.result.data, 'base64'));
  }
  await js(`window.__stasiunUji.waktu(null); true`);
  console.log('ZOOM selesai');
  process.exit(0);
}
await js(`(() => { scrollTo(0, Math.max(0, ${titik[iLab].y} - innerHeight / 2 + 40)); dispatchEvent(new Event("scroll")); return true; })()`);
await tidur(Number(nilai("--tunggu", 6000)));
const seksi = await js(`(() => { const r = document.querySelector("#modul-lab").getBoundingClientRect(); return { atas: r.top + scrollY, tinggi: r.height }; })()`);
const SEMBUNYI = `body > *:not(.stasiun), body > *:not(.stasiun) * { opacity: 0 !important; visibility: hidden !important; transition: none !important; } .stasiun::after { display: none; }`;
await js(`(() => { if (!document.getElementById("sembunyi")) { const s = document.createElement("style"); s.id = "sembunyi"; s.textContent = ${JSON.stringify(SEMBUNYI)}; document.head.append(s); } return true; })()`);
const T = Number(nilai("--t", 10)) * 1000;
const ambil = async (nama) => {
  const r = await kirim("Page.captureScreenshot", { format: "jpeg", quality: 85 });
  writeFileSync(join(keluar, nama), Buffer.from(r.result.data, "base64"));
};
if (nilai('--hide','')) await js(`(() => { const sc = window.__stasiunUji.tahap('lab').scene; const h = ${JSON.stringify(nilai('--hide','').split(','))}; for (const m of sc.children) m.visible = !h.includes(m.name); return true; })()`);
if (nilai('--eval','')) console.log('EVAL', JSON.stringify(await js(nilai('--eval',''))));
const ks = nilai("--k", "") ? nilai("--k", "").split(",").map(Number) : [];
let t0 = 5e8 + (Date.now() % 1e6) * 100;
const info = [];
for (const k of ks) {
  await js(`window.__stasiunUji.paksa(null); true`);
  await js(`(() => { scrollTo(0, ${seksi.atas} - innerHeight / 2 + ${k} * (${seksi.tinggi} - innerHeight)); dispatchEvent(new Event("scroll")); return true; })()`);
  await tidur(1500);
  t0 += 1e7;
  const x = await js(`(() => { const u = window.__stasiunUji; const x = u.waktu(${t0}); return { calls: x.calls, segitiga: x.segitiga, posisi: x.posisi.map(v => +v.toFixed(2)) }; })()`);
  await js(`window.__stasiunUji.waktu(${t0 + T}); true`);
  await ambil(`k${String(Math.round(k * 100)).padStart(3, "0")}.jpg`);
  info.push({ k, ...x });
}
for (const [i, ps] of semua("--pose").entries()) {
  const [px, py, pz, lx, ly, lz, fov] = ps.split(",").map(Number);
  await js(`window.__stasiunUji.paksa({ posisi: [${px},${py},${pz}], lihat: [${lx},${ly},${lz}] }); true`);
  t0 += 1e7;
  await js(`window.__stasiunUji.waktu(${t0}); true`);
  await js(`window.__stasiunUji.waktu(${t0 + 9000}); true`);
  await js(`window.__stasiunUji.waktu(${t0 + 9000 + T}); true`);
  await ambil(`pose${i}.jpg`);
}
if (arg.includes('--stat')) {
  const st = [];
  for (const k of (nilai('--stat','0.2,0.5,0.8')).split(',').map(Number)) {
    await js(`window.__stasiunUji.paksa(null); true`);
    await js(`(() => { scrollTo(0, ${seksi.atas} - innerHeight / 2 + ${k} * (${seksi.tinggi} - innerHeight)); dispatchEvent(new Event('scroll')); return true; })()`);
    await tidur(1500);
    t0 += 1e7;
    const baris = {};
    for (const tanpa of [false, true]) {
      baris[tanpa ? 'tanpa' : 'dengan'] = await js(`(() => { const u = window.__stasiunUji; const sc = u.tahap('lab').scene; for (const m of sc.children) if (['isi-papan','isi-layar','isi-cahaya','isi-gerak'].includes(m.name)) m.visible = ${!tanpa}; const x = u.waktu(${t0 + (tanpa ? 5 : 0)}); return { calls: x.calls, segitiga: x.segitiga }; })()`);
    }
    await js(`(() => { const sc = window.__stasiunUji.tahap('lab').scene; for (const m of sc.children) if (m.name.startsWith('isi-')) m.visible = true; return true; })()`);
    const aturDiam = await js(`(() => { const l = window.__stasiunUji.tahap('lab'); l.atur(1000.01); const a = performance.now(); for (let i = 0; i < 400; i++) l.atur(1000.01 + i * 0.034); return (performance.now() - a) / 400; })()`);
    const frameMs = await js(`(() => { const u = window.__stasiunUji; const mulai = 9e8 + ${k} * 1e6; const a = performance.now(); for (let i = 0; i < 40; i++) u.waktu(mulai + i * 16); return (performance.now() - a) / 40; })()`);
    const ms = await js(`(() => { const l = window.__stasiunUji.tahap('lab'); const a = performance.now(); for (let i = 0; i < 300; i++) l.atur(i * 0.1); return (performance.now() - a) / 300; })()`);
    st.push({ k, ...baris, aturMs: +ms.toFixed(3), aturDiamMs: +aturDiam.toFixed(3), frameMs: +frameMs.toFixed(2) });
  }
  console.log('STAT', JSON.stringify(st));
}
await js(`window.__stasiunUji.waktu(null); window.__stasiunUji.paksa(null); true`);
console.log(JSON.stringify({ info, galat: galat.slice(0, 8) }, null, 1));
process.exit(0);
