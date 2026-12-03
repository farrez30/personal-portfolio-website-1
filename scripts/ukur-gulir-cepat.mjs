// Ukur gulir cepat dunia cerita v5 di Chrome headless lewat CDP (ADR 0040): gulir disimulasikan dengan
// jam dunia dibekukan, satu langkah 50 ms, lalu tiap langkah dicatat posisi dan arah pandang kamera.
// Potongan (kamera melompat tanpa transisi) dihitung dua cara:
//   - `potong`: langkah tanpa blend di mana tahap berganti tanpa silang, atau arah pandang atau posisi melompat;
//   - `putarMaks`: putaran arah pandang terbesar antara dua langkah (derajat per 50 ms).
// Skenario: kilat maju/mundur (seluruh naskah dalam satu hentakan), gulir sedang maju/mundur,
// bolak-balik, dan disela di tengah perpindahan makro.
//   node scripts/ukur-gulir-cepat.mjs <url /en> <lebarxtinggi> --keluar <folder> [--foto] [--hanya a,b] [--dpr 1]
// --foto: potret tiap 100 ms (lembar kontak kontak.html per skenario). Hasil angka di <folder>/gulir.json.
// Keluar dengan kode 1 bila ada potongan.
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";

const arg = process.argv.slice(2);
const nilai = (k, b) => (arg.includes(k) ? arg[arg.indexOf(k) + 1] : b);
const url = arg[0];
const [W, H] = (arg[1] ?? "1280x720").split("x").map(Number);
const keluar = resolve(nilai("--keluar", "ukur-gulir"));
const dpr = Number(nilai("--dpr", W < 768 ? 2 : 1));
const foto = arg.includes("--foto");
const hanya = nilai("--hanya", "") ? nilai("--hanya", "").split(",") : null;
const hp = W < 768;
const LANGKAH = 50;
// Batas satu langkah 50 ms tanpa blend: di atas ini kamera melompat (ADR 0040).
const BATAS_PUTAR = Number(nilai("--batas-putar", 10));
const BATAS_REL = Number(nilai("--batas-rel", 0.1));
mkdirSync(keluar, { recursive: true });

let port;
for (let i = 0; i < 20 && !port; i++) {
  const p = 9300 + Math.floor(Math.random() * 1500);
  const dipakai = await fetch(`http://127.0.0.1:${p}/json/version`).then(() => true, () => false);
  if (!dipakai) port = p;
}
const profil = mkdtempSync(join(tmpdir(), "ukur-gulir-"));
let proc;
process.on("exit", () => {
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
});
const bendera = ["--headless=new", "--hide-scrollbars", "--no-first-run", `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, "--enable-unsafe-swiftshader", "--use-angle=swiftshader"];
proc = spawn(process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", [...bendera, "about:blank"], { stdio: "ignore" });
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
const SEMBUNYI = `body > *:not(.stasiun), body > *:not(.stasiun) * { opacity: 0 !important; visibility: hidden !important; transition: none !important; } .stasiun::after { display: none; }`;
const potret = async (berkas) => {
  await js(`(() => { if (!document.getElementById("sembunyi")) { const s = document.createElement("style"); s.id = "sembunyi"; s.textContent = ${JSON.stringify(SEMBUNYI)}; document.head.append(s); } return true; })()`);
  // tangkapan layar kadang gagal sesaat di emulasi ponsel: ulangi sekali, lalu lewati (lembar kontak tetap jalan)
  for (let k = 0; k < 2; k++) {
    const r = await kirim("Page.captureScreenshot", { format: "jpeg", quality: 70 });
    if (r.result?.data) return writeFileSync(berkas, Buffer.from(r.result.data, "base64"));
    await tidur(200);
  }
};

await kirim("Page.enable");
await kirim("Runtime.enable");
await kirim("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: dpr, mobile: hp });
if (hp) await kirim("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await kirim("Page.addScriptToEvaluateOnNewDocument", { source: `localStorage.setItem("mode", "imersif");` });
await kirim("Page.navigate", { url: url + (url.includes("?") ? "&" : "?") + "uji-stasiun" });
for (let i = 0; i < 160; i++) {
  if (await js(`!!document.querySelector(".stasiun[data-siap]")`)) break;
  await tidur(250);
}
if (!(await js(`!!window.__stasiunUji`))) {
  console.log("dunia tidak siap", galat);
  process.exit(2);
}
const titik = (await js(`document.querySelector(".stasiun").dataset.titik`)).split(" ").map((x) => {
  const [nama, y] = x.split(":");
  return { nama, y: Number(y) };
});
const yAnchor = (i) => Math.max(0, titik[i].y - H / 2 + 40);
const N = titik.length;

// Skenario: daftar (waktu ms, indeks anchor desimal). Posisi gulir diinterpolasi lurus antar titik.
const lurus = (a, b, ms) => [[0, a], [ms, b]];
const SKENARIO = {
  "kilat-maju": { rencana: lurus(0, N - 1, 900), awal: 0 },
  "kilat-mundur": { rencana: lurus(N - 1, 0, 900), awal: N - 1 },
  "sedang-maju": { rencana: lurus(0, N - 1, 4400), awal: 0 },
  "sedang-mundur": { rencana: lurus(N - 1, 0, 4400), awal: N - 1 },
  "pelan-maju": { rencana: lurus(0, N - 1, 11000), awal: 0 },
  "bolak-balik": { rencana: [[0, 5], [500, 9], [1000, 5], [1500, 9], [2000, 5]], awal: 5 },
  "sela-gedung": { rencana: [[0, 5.2], [500, 6.2], [900, 7.2], [1300, 8.2], [1700, 9.2]], awal: 5.2 },
  "sela-makro": { rencana: [[0, 7.1], [600, 8.1], [1100, 9.1], [1600, 10.1], [2100, 11.1]], awal: 7.1 },
  "naik-turun-kota": { rencana: [[0, 8.2], [400, 10.2], [900, 8.2], [1300, 10.2]], awal: 8.2 },
};
const nama = Object.keys(SKENARIO).filter((n) => !hanya || hanya.includes(n));

// Posisi gulir untuk anchor desimal x: antara awal anchor floor(x) dan berikutnya.
const yDari = (x) => {
  const a = Math.min(N - 1, Math.floor(x));
  const b = Math.min(N - 1, a + 1);
  return yAnchor(a) + (yAnchor(b) - yAnchor(a)) * (x - a);
};

const hasil = { layar: `${W}x${H}@${dpr}`, skenario: [], galat };
let T0 = 5e7;
for (const sk of nama) {
  const { rencana, awal } = SKENARIO[sk];
  // mulai diam di anchor awal dengan jam nyata, lalu bekukan
  await js(`window.__stasiunUji.waktu(null); scrollTo(0, ${yDari(awal)}); dispatchEvent(new Event("scroll")); true`);
  await tidur(1200);
  for (let n = 0; n < 80 && (await js(`window.__stasiunUji.waktu(null).blend`)); n++) await tidur(250);
  T0 += 1e6;
  await js(`window.__stasiunUji.waktu(${T0}); true`);
  const akhirMs = rencana[rencana.length - 1][0];
  const langkahSkenario = [];
  const kunci = (x) => {
    for (let k = 1; k < rencana.length; k++) {
      if (x <= rencana[k][0]) {
        const [t0, a0] = rencana[k - 1];
        const [t1, a1] = rencana[k];
        return a0 + ((a1 - a0) * (x - t0)) / (t1 - t0);
      }
    }
    return rencana[rencana.length - 1][1];
  };
  const map = join(keluar, sk);
  if (foto) mkdirSync(map, { recursive: true });
  const bingkai = [];
  // gulir selama rencana, lalu terus sampai kamera diam (maks 12 s)
  for (let t = 0, diam = 0; t <= akhirMs + 12000; t += LANGKAH) {
    const x = kunci(Math.min(t, akhirMs));
    const s = await js(`(() => {
      const u = window.__stasiunUji;
      scrollTo(0, ${yDari(x)}); dispatchEvent(new Event("scroll"));
      const r = u.waktu(${T0 + t});
      const d = new u.THREE.Vector3(); u.camera.getWorldDirection(d);
      return { p: r.posisi, l: r.lihat, tahap: r.tahap, silang: r.silang, blend: r.blend, rinci: r.rinci, dir: d.toArray(), anchor: document.querySelector(".stasiun").dataset.anchor };
    })()`);
    bingkai.push({ t, ...s });
    if (foto && (t / LANGKAH) % 2 === 0) await potret(join(map, `t${String(t).padStart(5, "0")}.jpg`));
    if (t > akhirMs) {
      diam = s.blend ? 0 : diam + 1;
      if (diam >= 4) break;
    }
  }
  await js(`window.__stasiunUji.waktu(null); true`);
  // metrik. Antartahap (gedung, kota, peta, globe, lab) satuan dan pusatnya berbeda, jadi langkah yang
  // mengganti tahap tidak dihitung sebagai gerak (itu pergantian lapisan di bawah kabut, ADR 0035).
  const hitung = (a, b) => {
    const dot = Math.min(1, Math.max(-1, a.dir[0] * b.dir[0] + a.dir[1] * b.dir[1] + a.dir[2] * b.dir[2]));
    const putar = (Math.acos(dot) * 180) / Math.PI;
    const jarak = Math.hypot(...b.p.map((v, d) => v - a.p[d]));
    const j = Math.max(1e-3, (Math.hypot(...a.p.map((v, d) => v - a.l[d])) + Math.hypot(...b.p.map((v, d) => v - b.l[d]))) / 2);
    // lompatan titik pandang relatif terhadap jarak pandang: gerak biasa kecil, potongan besar
    const lihatGeser = Math.hypot(...b.l.map((v, d) => v - a.l[d])) / j;
    return { putar, rel: jarak / j, lihatGeser };
  };
  let putarMaks = 0;
  let relMaks = 0;
  let lihatMaks = 0;
  let kecepatanMaks = 0;
  const potong = [];
  for (let k = 1; k < bingkai.length; k++) {
    const a = bingkai[k - 1];
    const b = bingkai[k];
    const gantiTahap = a.tahap !== b.tahap;
    // Potongan: kamera tidak sedang blend di langkah ini, tetapi tahap berganti tanpa silang, atau arah pandang dan
    // posisinya melompat. Blend yang baru selesai berhenti halus (ease), jadi langkah terakhirnya kecil.
    if (!b.blend && gantiTahap && !(a.silang > 0 || b.silang > 0)) potong.push({ t: b.t, jenis: "tahap", tahap: `${a.tahap}>${b.tahap}`, anchor: `${a.anchor}>${b.anchor}` });
    if (gantiTahap) continue;
    const m = hitung(a, b);
    putarMaks = Math.max(putarMaks, m.putar);
    relMaks = Math.max(relMaks, m.rel);
    lihatMaks = Math.max(lihatMaks, m.lihatGeser);
    kecepatanMaks = Math.max(kecepatanMaks, m.putar / (LANGKAH / 1000));
    if (!b.blend && (m.putar > BATAS_PUTAR || m.rel > BATAS_REL)) potong.push({ t: b.t, jenis: "pose", putar: +m.putar.toFixed(1), rel: +m.rel.toFixed(2), tahap: b.tahap, anchor: `${a.anchor}>${b.anchor}` });
  }
  const posMaks = relMaks;
  const tPosMaks = 0;
  const rata = 0;
  const urutan = bingkai.filter((b, k) => k === 0 || b.anchor !== bingkai[k - 1].anchor).map((b) => `${b.t}:${b.anchor}`);
  const total = bingkai.at(-1).t;
  hasil.skenario.push({ nama: sk, bingkai: bingkai.length, selesaiMs: total, potong, putarMaks: +putarMaks.toFixed(1), relMaks: +relMaks.toFixed(2), lihatMaks: +lihatMaks.toFixed(2), kecepatanMaks: Math.round(kecepatanMaks), urutan, bingkai: bingkai.map((b) => [b.t, b.anchor, b.tahap, +b.silang, b.blend ? 1 : 0, b.p.map((v) => +v.toFixed(3)), b.l.map((v) => +v.toFixed(3)), b.dir.map((v) => +v.toFixed(4))]) });
  if (foto) {
    const sel = bingkai
      .filter((b) => (b.t / LANGKAH) % 2 === 0)
      .map((b) => `<figure><img src="t${String(b.t).padStart(5, "0")}.jpg"><figcaption>${(b.t / 1000).toFixed(2)} s ${b.anchor}${b.blend ? " blend" : ""}${potong.some((p) => p.t === b.t) ? " POTONG" : ""}</figcaption></figure>`)
      .join("");
    writeFileSync(join(map, "kontak.html"), `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#222;font:13px system-ui;color:#eee}h1{font-size:15px;margin:8px}main{display:grid;grid-template-columns:repeat(${hp ? 8 : 5},1fr);gap:3px;padding:3px}figure{margin:0}img{width:100%;display:block}figcaption{padding:2px 4px}</style><h1>${sk} ${hasil.layar}</h1><main>${sel}</main>`);
  }
}
writeFileSync(join(keluar, "gulir.json"), JSON.stringify(hasil, null, 1));
console.log(
  JSON.stringify(
    {
      layar: hasil.layar,
      galat,
      skenario: hasil.skenario.map((s) => ({ nama: s.nama, selesaiMs: s.selesaiMs, potong: s.potong.length, putarMaks: s.putarMaks, relMaks: s.relMaks, lihatMaks: s.lihatMaks, kecepatanMaks: s.kecepatanMaks, detail: s.potong.slice(0, 4) })),
    },
    null,
    1,
  ),
);
process.exit(hasil.skenario.some((s) => s.potong.length) ? 1 : 0);
