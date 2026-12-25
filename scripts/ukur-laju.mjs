// Ukur kelancaran dunia: satu atau dua URL berselang-seling di sesi yang sama (angka antarhari tidak sebanding).
//   node scripts/ukur-laju.mjs <url /en> [url pembanding] [--ukuran 390x844] [--dpr 3] [--cpu 4] [--ulang 3] [--keluar laju.json]
// Per putaran: waktu dunia siap, byte sampai siap dan sampai pemanasan selesai, tugas panjang, lalu
//  - gulir: seluruh cerita digulir dengan laju tetap (jarak antar-rAF, kerja JS per bingkai);
//  - diam: di tiap babak, bingkai yang benar-benar digambar per detik, kerja JS, waktu GPU, draw call, segitiga.
// Utas: persen waktu utas utama yang terpakai (threadTicks), tetap sebanding saat PC sibuk; jarak antar-rAF tidak.
// Chrome headless di PC 165 Hz menggambar 165 kali per detik, jadi angka utas saat diam dibagi jumlah bingkai yang digambar.
// Waktu GPU dari EXT_disjoint_timer_query_webgl2, satu query per bingkai (semua render di satu rAF).
import { writeFileSync } from "node:fs";
import { cpus, freemem } from "node:os";
import { luncurkan, tidur } from "./lib/cdp.mjs";

const arg = process.argv.slice(2);
const nilai = (k, b) => (arg.includes(k) ? arg[arg.indexOf(k) + 1] : b);
const url = arg.filter((x) => /^https?:/.test(x));
const [W, H] = nilai("--ukuran", "390x844").split("x").map(Number);
const dpr = Number(nilai("--dpr", W < 768 ? 3 : 1));
const cpu = Number(nilai("--cpu", 4));
const ulang = Number(nilai("--ulang", 3));
const DIAM = 1200;

// Dipasang sebelum skrip halaman: rAF dibungkus supaya kerja JS dan waktu GPU per bingkai tercatat.
const PENGUKUR = `(() => {
  const L = (window.__laju = { bingkai: [], panjang: [], gl: null });
  new PerformanceObserver((d) => d.getEntries().forEach((e) => L.panjang.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: "longtask", buffered: true });
  const asli = window.requestAnimationFrame.bind(window), ambil = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (t, ...a) {
    const g = ambil.call(this, t, ...a);
    if (g && t === "webgl2" && !g.__sadap) { g.__sadap = true; L.gambar ??= 0; const ext = g.getExtension("EXT_disjoint_timer_query_webgl2");
      for (const n of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) { const f = g[n].bind(g); g[n] = (...x) => { L.gambar++; L.gl = g; L.ext = ext; return f(...x); }; } }
    return g;
  };
  let kini = null, q = null; const antre = [];
  window.requestAnimationFrame = (f) => asli((t) => {
    if (!kini || kini.t !== t) {
      if (kini && q) { L.gl.endQuery(L.ext.TIME_ELAPSED_EXT); if (kini.calls) antre.push([q, kini]); else L.gl.deleteQuery(q); q = null; }
      while (antre.length && L.gl.getQueryParameter(antre[0][0], L.gl.QUERY_RESULT_AVAILABLE)) { const [a, b] = antre.shift(); if (!L.gl.getParameter(L.ext.GPU_DISJOINT_EXT)) b.gpu = L.gl.getQueryParameter(a, L.gl.QUERY_RESULT) / 1e6; L.gl.deleteQuery(a); }
      kini = { t, js: 0, calls: 0, gpu: null }; L.bingkai.push(kini); if (L.bingkai.length > 20000) L.bingkai.splice(0, 10000);
      if (L.ukurGpu && L.gl && L.ext) { q = L.gl.createQuery(); L.gl.beginQuery(L.ext.TIME_ELAPSED_EXT, q); }
    }
    const a = performance.now(), c = L.gambar ?? 0; f(t); kini.js += performance.now() - a; kini.calls += (L.gambar ?? 0) - c;
  });
})();`;

const p = (a, f) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * f))].toFixed(2) : null; };
const ringkas = (b) => {
  const jarak = b.slice(1).map((x, i) => x.t - b[i].t);
  const gambar = b.filter((x) => x.calls > 0);
  const lama = b.length > 1 ? b.at(-1).t - b[0].t : 1;
  return { jarak50: p(jarak, 0.5), jarak95: p(jarak, 0.95), jarakMaks: p(jarak, 1), js50: p(gambar.map((x) => x.js), 0.5), js95: p(gambar.map((x) => x.js), 0.95), gpu50: p(gambar.map((x) => x.gpu), 0.5), gpu95: p(gambar.map((x) => x.gpu), 0.95), calls: p(gambar.map((x) => x.calls), 0.5), gambarPerDetik: +((gambar.length / lama) * 1000).toFixed(1) };
};

async function putaran(u) {
  const c = await luncurkan({ W, H, dpr, gpu: true, cpu });
  try {
    await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: PENGUKUR });
    await c.kirim("Performance.enable", { timeDomain: "threadTicks" });
    const utas = async () => (await c.kirim("Performance.getMetrics")).result.metrics.find((m) => m.name === "TaskDuration").value * 1000;
    const titik = await c.buka(u);
    const utasSiap = Math.round(await utas());
    const siap = await c.js(`Math.round(performance.getEntriesByName("stasiun:siap")[0].startTime)`);
    const byte = () => c.js(`Math.round(performance.getEntriesByType("resource").reduce((a, r) => a + (r.transferSize || 0), 0) / 1024)`);
    const kbSiap = await byte();
    let panasMs = null;
    for (let i = 0; i < 160; i++) { panasMs = await c.js(`window.__stasiunUji.info().panas.selesai?.lab ?? null`); if (panasMs) break; await tidur(250); }
    const kbPanas = await byte();
    const muat = await c.js(`(() => { const L = window.__laju.panjang; const a = L.filter((x) => x[0] < ${siap}), b = L.filter((x) => x[0] >= ${siap}); const s = (x) => ({ n: x.length, total: x.reduce((q, y) => q + y[1], 0), maks: Math.max(0, ...x.map((y) => y[1])) }); return { sebelumSiap: s(a), sesudahSiap: s(b) }; })()`);
    const memori = await c.js(`(() => { const r = window.__stasiunUji.renderer; let px = 0; const lihat = new Set(); const T = (t) => { if (!t?.isTexture || lihat.has(t) || !t.image) return; lihat.add(t); px += (t.image.width || 0) * (t.image.height || 0) * (t.generateMipmaps ? 1.33 : 1) * 4; }; window.__stasiunUji.scene.traverse((o) => [].concat(o.material ?? []).forEach((m) => Object.values(m).forEach(T))); return { tekstur: r.info.memory.textures, geometri: r.info.memory.geometries, mbTeksturGedung: Math.round(px / 1048576), heap: Math.round(performance.memory.usedJSHeapSize / 1048576) }; })()`);
    // gulir seluruh cerita, laju tetap menurut waktu, digerakkan di halaman
    const awal = titik[0].y, akhir = titik.at(-1).y;
    await c.js(`(globalThis.__lenis?.destroy?.(), scrollTo({ top: ${awal}, behavior: "instant" }), true)`);
    await tidur(1200);
    const u0 = await utas();
    const gulir = await c.js(`new Promise((ok) => { const L = window.__laju; L.bingkai.length = 0; const n0 = L.panjang.length, t0 = performance.now(), lama = 10000; const g = () => { const u = Math.min(1, (performance.now() - t0) / lama); scrollTo({ top: ${awal} + ${akhir - awal} * u, behavior: "instant" }); u < 1 ? requestAnimationFrame(g) : ok({ b: L.bingkai.slice(), panjang: L.panjang.slice(n0) }); }; requestAnimationFrame(g); })`);
    const utasGulir = Math.round(await utas()) - Math.round(u0);
    const diam = {};
    for (let i = 0; i < titik.length; i++) {
      const y = Math.max(0, titik[i].y + ((titik[i + 1]?.y ?? titik[i].y + H) - titik[i].y) * 0.5 - H / 2);
      await c.js(`(scrollTo({ top: ${Math.round(y)}, behavior: "instant" }), true)`);
      for (let k = 0; k < 40; k++) { await tidur(150); if (!(await c.js(`window.__stasiunUji.keadaan().blend`))) break; }
      await tidur(500);
      const ud = await utas();
      const b = await c.js(`new Promise((ok) => { const L = window.__laju; L.ukurGpu = true; L.bingkai.length = 0; setTimeout(() => { L.ukurGpu = false; setTimeout(() => ok(L.bingkai.slice()), 100); }, ${DIAM}); })`);
      const utasDiam = (await utas()) - ud;
      const info = await c.js(`(() => { const i = window.__stasiunUji.info(); return { segitiga: i.segitiga, rasio: i.rasio }; })()`);
      diam[titik[i].nama] = { ...ringkas(b.filter((x) => x.t <= b[0].t + DIAM)), ...info };
      diam[titik[i].nama].utasPerGambar = +(utasDiam / Math.max(1, b.filter((x) => x.calls > 0).length)).toFixed(2);
    }
    return { url: u, siap, utasSiap, kbSiap, panasMs, kbPanas, muat, memori, gulir: { ...ringkas(gulir.b), utas: utasGulir, bingkai: gulir.b.filter((x) => x.calls > 0).length, panjang: gulir.panjang.length, panjangMaks: Math.max(0, ...gulir.panjang.map((x) => x[1])) }, diam, galat: c.galat };
  } finally {
    c.tutup();
  }
}

const bebanCpu = () => { const a = cpus().map((x) => x.times); return () => { const b = cpus().map((x) => x.times); let idle = 0, tot = 0; b.forEach((t, i) => { for (const k in t) { const d = t[k] - a[i][k]; tot += d; if (k === "idle") idle += d; } }); return Math.round(100 * (1 - idle / tot)); }; };
const hasil = [];
for (let k = 0; k < ulang; k++) for (const u of k % 2 ? [...url].reverse() : url) {
  const beban = bebanCpu();
  const r = await putaran(u).catch((e) => ({ url: u, gagal: String(e) }));
  r.beban = beban(); r.ramBebasMb = Math.round(freemem() / 1048576);
  hasil.push(r);
  if (r.gagal) { console.log(u, r.gagal); continue; }
  const d = Object.values(r.diam);
  console.log(`${u} siap ${r.siap} ms, ${r.kbSiap} KB, panas ${r.panasMs}; tugas panjang ${JSON.stringify(r.muat)}; gulir ${JSON.stringify(r.gulir)}; beban ${r.beban}%`);
  if (arg.includes("--rinci")) console.table(r.diam);
}
for (const u of url) {
  const r = hasil.filter((x) => x.url === u && !x.gagal);
  const med = (f) => p(r.map(f), 0.5);
  console.log(`\nMEDIAN ${u} (${r.length} putaran): siap ${med((x) => x.siap)} | utas siap ${med((x) => x.utasSiap)} | gulir utas ${med((x) => x.gulir.utas)} ms, ${med((x) => x.gulir.bingkai)} bingkai, tugas panjang ${med((x) => x.gulir.panjang)} (maks ${med((x) => x.gulir.panjangMaks)}) | KB siap ${med((x) => x.kbSiap)} | panjang sebelum siap ${med((x) => x.muat.sebelumSiap.total)} | panas ${med((x) => x.panasMs)} | gulir jarak50/95 ${med((x) => x.gulir.jarak50)}/${med((x) => x.gulir.jarak95)} js50/95 ${med((x) => x.gulir.js50)}/${med((x) => x.gulir.js95)}`);
  console.table(Object.fromEntries(Object.keys(r[0]?.diam ?? {}).map((n) => [n, Object.fromEntries(["gambarPerDetik", "utasPerGambar", "jarak50", "jarak95", "js50", "js95", "gpu50", "gpu95", "calls", "segitiga", "rasio"].map((k) => [k, med((x) => x.diam[n][k])]))])));
}
if (nilai("--keluar", "")) writeFileSync(nilai("--keluar", ""), JSON.stringify(hasil, null, 1));
process.exit(0);
