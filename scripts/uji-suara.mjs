// Uji suara di Chrome sungguhan, dengan aturan autoplay seperti peramban pengunjung. Keluaran diukur, bukan dilihat dari
// status: penganalisis disisipkan sebelum destination (dengung lab), dan currentTime lagu harus maju (musik).
//   node scripts/uji-suara.mjs http://localhost:5462/en [--tanpa-dunia]
// Peredam skrip di suara.js (navigator.webdriver) dimatikan lewat navigator palsu; Chrome tetap --mute-audio.
import { luncurkan, tidur } from "./lib/cdp.mjs";

const url = process.argv[2];
if (!url?.startsWith("http")) throw new Error("beri URL halaman, mis. http://localhost:5462/en");
const tanpaDunia = process.argv.includes("--tanpa-dunia");
const hasil = [];
const catat = (nama, lulus, bukti) => {
  hasil.push(lulus);
  console.log(`${lulus ? "LULUS" : "GAGAL"}  ${nama}  (${bukti})`);
};
const batas = setTimeout(() => {
  console.log("GAGAL  batas waktu 170 detik");
  process.exit(1);
}, 170000);

const SADAP = (mode) => `
  Object.defineProperty(navigator, "webdriver", { get: () => false });
  if (!sessionStorage.uji) { sessionStorage.uji = 1; localStorage.setItem("mode", "${mode}"); }
  window.__lagu = []; window.__konteks = []; window.__rms = [];
  const main = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { if (!__lagu.includes(this)) __lagu.push(this); return main.call(this); };
  const sambung = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (ke, ...a) {
    if (ke === this.context.destination && !this.__sadap) {
      this.__sadap = this.context.createAnalyser(); this.__sadap.fftSize = 8192;
      sambung.call(this, this.__sadap); __konteks.push(this.context); __rms.push(this.__sadap);
    }
    return sambung.call(this, ke, ...a);
  };
  window.__keras = () => Math.max(0, ...__rms.map((n) => { const b = new Float32Array(n.fftSize); n.getFloatTimeDomainData(b); return Math.sqrt(b.reduce((s, x) => s + x * x, 0) / b.length); }));
  window.__main = () => __lagu.filter((a) => !a.paused).map((a) => a.currentTime);
`;
const tungguSampai = async (c, expr, ms) => {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await tidur(250)) if (await Promise.race([c.js(expr).catch(() => false), tidur(2000).then(() => false)])) return true;
  return false;
};
const buka = async (mode) => {
  const c = await luncurkan({ W: 390, H: 844, dpr: 1, gpu: true, bendera: ["--autoplay-policy=document-user-activation-required"] });
  await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SADAP(mode) });
  await c.kirim("Page.navigate", { url });
  await tungguSampai(c, `document.readyState === "complete" && document.documentElement.dataset.mode === "${mode}"`, 30000);
  await tidur(2500);
  return c;
};
const ketuk = async (c, x, y) => {
  await c.kirim("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await tidur(60);
  await c.kirim("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
};
const maju = async (c) => {
  const a = await c.js(`JSON.stringify(__main())`);
  await tidur(1500);
  const b = await c.js(`JSON.stringify(__main())`);
  return { ok: JSON.parse(b).length === 1 && JSON.parse(b)[0] > (JSON.parse(a)[0] ?? 0), bukti: `${a} ke ${b}` };
};

// 1. Musik, mode Ringan
{
  const c = await buka("ringan");
  const diam = await c.js(`__main().length`);
  catat("musik diam sebelum disentuh", diam === 0, `${diam} lagu jalan`);
  await ketuk(c, 6, 420);
  await tungguSampai(c, `__main()[0] > 0`, 6000);
  let m = await maju(c);
  catat("musik mulai di ketukan pertama layar sentuh", m.ok, m.bukti);
  const lewati = await c.js(`(() => { const b = [...document.querySelectorAll(".vinyl-player .vinyl-btn")].at(-2); b.click(); b.click(); b.click(); return b.getAttribute("aria-label"); })()`);
  await tungguSampai(c, `__main()[0] > 0`, 6000);
  m = await maju(c);
  catat("musik tetap jalan sesudah lewati ditekan 3 kali cepat", m.ok, `tombol "${lewati}", ${m.bukti}`);
  c.tutup();
}

// 2. Dengung modul lab, mode Imersif
if (!tanpaDunia) {
  const c = await buka("imersif");
  const siap = await tungguSampai(c, `!!document.querySelector(".stasiun[data-siap]")`, 60000);
  const berkas = await c.js(`performance.getEntriesByType("resource").filter((r) => /\\/(suara|sfx|bunyi)\\//.test(r.name)).length`);
  catat("dunia siap dan rekaman bunyi yang dimuat sedikit", siap && berkas <= 14, `siap ${siap}, ${berkas} berkas`);
  await ketuk(c, 6, 420);
  await c.js(`__lagu.forEach((a) => a.pause()); true`);
  const titik = await c.js(`document.querySelector(".stasiun").dataset.titik`);
  const lab = titik.split(" ").map((x) => x.split(":")).find(([n]) => /lab|proyek|karya/.test(n));
  await c.js(`scrollTo({ top: ${Number(lab?.[1] ?? 0) + 900}, behavior: "instant" }); true`);
  const bunyi = await tungguSampai(c, `__keras() > 0.00005`, 12000);
  await tidur(2500);
  const di = await c.js(`__keras()`);
  catat("dengung terdengar di dalam lab", bunyi && di > 0.00005, `titik ${lab?.[0]}, RMS ${di.toExponential(1)}, konteks ${await c.js("__konteks[0]?.state")}`);

  const tampak = (v) => c.js(`Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "${v}" }); document.dispatchEvent(new Event("visibilitychange")); true`);
  await tampak("hidden");
  await tidur(600);
  const tidurkan = await c.js(`__konteks[0]?.state`);
  catat("konteks suara tidur saat tab disembunyikan", tidurkan === "suspended", tidurkan);
  await tampak("visible");
  await tungguSampai(c, `__konteks[0]?.state === "running"`, 3000);
  await tidur(1500);
  const kembali = await c.js(`__keras()`);
  catat("dengung kembali saat tab dibuka lagi", kembali > 0.00005, `RMS ${kembali.toExponential(1)}`);

  await c.js(`document.querySelector('input[name="mode"][value="ringan"]').click(); true`);
  await tidur(4000);
  const ringan = await c.js(`__keras()`);
  catat("dengung berhenti sesudah pindah ke Ringan", (await c.js(`document.documentElement.dataset.mode`)) === "ringan" && ringan < 0.00002, `RMS ${ringan.toExponential(1)}`);
  catat("tanpa galat konsol", c.galat.length === 0, c.galat.join(" | ") || "0 galat");
  c.tutup();
}
clearTimeout(batas);
console.log(`${hasil.filter(Boolean).length} dari ${hasil.length} lulus`);
process.exit(hasil.every(Boolean) ? 0 : 1);
