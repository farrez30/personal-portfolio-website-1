// Pengemudi Chrome headless lewat CDP untuk skrip uji dunia (uji-gulir.mjs, uji-artefak.mjs).
// Port debug acak yang belum dipakai: sesi lain di PC yang sama juga menjalankan Chrome headless, dan port
// yang bertabrakan membuat skrip mengemudikan tab milik sesi itu (24 Nov 2026).
//   const c = await luncurkan({ W: 1192, H: 760, dpr: 1, gpu: true });
//   await c.buka("http://localhost:5391/en");  // tunggu dunia siap, mode imersif, ?uji-stasiun
//   await c.js("expr"); await c.potret("a.png", { clip }); c.tutup();
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

export const tidur = (ms) => new Promise((r) => setTimeout(r, ms));

// Kanvas saja: isi halaman dibuat tembus supaya bingkai yang dinilai hanya dunianya.
export const SEMBUNYI = `body > *:not(.stasiun), body > *:not(.stasiun) * { opacity: 0 !important; visibility: hidden !important; transition: none !important; } .stasiun::after { display: none; }`;

export async function luncurkan({ W = 1192, H = 760, dpr = W < 768 ? 2 : 1, gpu = false, kurangi = false, cpu = 1, bendera: tambahan = [] } = {}) {
  const hp = W < 768;
  let port;
  for (let i = 0; i < 20 && !port; i++) {
    const p = 9300 + Math.floor(Math.random() * 1500);
    if (!(await fetch(`http://127.0.0.1:${p}/json/version`).then(() => true, () => false))) port = p;
  }
  const profil = mkdtempSync(join(tmpdir(), "uji-dunia-"));
  const bendera = ["--headless=new", "--mute-audio", "--hide-scrollbars", "--no-first-run", `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, ...tambahan];
  bendera.push(...(gpu ? ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"]));
  const proc = spawn(process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", [...bendera, "about:blank"], { stdio: "ignore" });
  const tutup = () => {
    // kill() di Windows hanya mematikan induknya; anak Chrome bisa tertinggal memegang profil dan memori
    if (process.platform === "win32" && proc.pid && proc.exitCode === null) spawnSync("taskkill", ["/PID", String(proc.pid), "/T", "/F"], { stdio: "ignore" });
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
  process.on("exit", tutup);
  let ws;
  for (let i = 0; i < 160 && !ws; i++) {
    try {
      const p = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
      if (p) ws = new WebSocket(p.webSocketDebuggerUrl);
    } catch {}
    if (!ws) await tidur(250);
  }
  await new Promise((r) => ws.addEventListener("open", r));
  let id = 0;
  const tunggu = new Map();
  const galat = [];
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") galat.push(m.params.args.map((x) => x.value ?? x.description).join(" ").slice(0, 300));
    if (m.method === "Runtime.exceptionThrown") galat.push(m.params.exceptionDetails.exception?.description?.slice(0, 300));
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
  await kirim("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: dpr, mobile: hp });
  if (hp) await kirim("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  if (kurangi) await kirim("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  if (cpu > 1) await kirim("Emulation.setCPUThrottlingRate", { rate: cpu });

  // Buka halaman imersif dan tunggu dunia siap (maks 150 detik: kompilasi pertama di server dev lama).
  const buka = async (url, { kualitas = "" } = {}) => {
    await kirim("Page.addScriptToEvaluateOnNewDocument", { source: `localStorage.setItem("mode", "imersif");` });
    await kirim("Page.navigate", { url: url + (url.includes("?") ? "&" : "?") + "uji-stasiun" + (kualitas ? `&kualitas=${kualitas}` : "") });
    for (let i = 0; i < 600; i++) {
      // evaluasi yang jatuh tepat saat navigasi kehilangan jawabannya, jadi tiap tanya dibatasi 2 detik
      if (await Promise.race([js(`!!document.querySelector(".stasiun[data-siap]")`).catch(() => false), tidur(2000).then(() => false)])) break;
      await tidur(250);
    }
    if (!(await js(`!!window.__stasiunUji`))) throw new Error("dunia tidak siap: " + galat.join(" | "));
    const titik = (await js(`document.querySelector(".stasiun").dataset.titik`)).split(" ").map((x) => {
      const [nama, y] = x.split(":");
      return { nama, y: Number(y) };
    });
    return titik;
  };
  const gaya = () => js(`(() => { if (!document.getElementById("sembunyi")) { const s = document.createElement("style"); s.id = "sembunyi"; s.textContent = ${JSON.stringify(SEMBUNYI)}; document.head.append(s); } return true; })()`);
  // Tangkapan layar (kanvas saja bila kanvasSaja). Gagal sesaat di emulasi ponsel: ulangi sekali.
  const potret = async (berkas, { kanvasSaja = true, format = "png", clip, kualitas = 82 } = {}) => {
    if (kanvasSaja) await gaya();
    else await js(`document.getElementById("sembunyi")?.remove(); true`);
    for (let k = 0; k < 3; k++) {
      const r = await kirim("Page.captureScreenshot", { format, quality: format === "jpeg" ? kualitas : undefined, clip: clip && { ...clip, scale: clip.scale ?? 1 } });
      if (r.result?.data) {
        if (berkas) writeFileSync(berkas, Buffer.from(r.result.data, "base64"));
        return Buffer.from(r.result.data, "base64");
      }
      await tidur(200);
    }
    return null;
  };
  return { W, H, dpr, hp, js, kirim, buka, potret, gaya, tutup, galat };
}

// Jam dunia dibekukan pada t, kamera diam di posisi gulir y (px), lalu satu langkah gambar.
export const bekukan = (c, t) => c.js(`window.__stasiunUji.waktu(${t}); true`);
export const lepas = (c) => c.js(`window.__stasiunUji.waktu(null); true`);
