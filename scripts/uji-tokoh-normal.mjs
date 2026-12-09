// Uji garis tinta tidak menembus tokoh jauh (9 Des 2026). Papan tokoh di atas JARAK_TINTA hanya digambar di pass warna;
// tanpa siluet di pass normal, garis dinding dan lantai tergambar melintasi badannya. Skrip mengambil bidikan tiap gedung
// (lebar dan tegak lewat ukuran layar), lalu untuk tiap tokoh jauh yang tampak membaca target normal (alfa 128 = papan tokoh)
// di titik dada dan empat titik di sekitarnya. Tokoh yang dadanya tertutup benda padat tidak dihitung. Gagal bila kurang dari 95% tokoh jauh yang tampak tertutup, dan harus gagal bila siluet
// dimatikan (`--tanpa-siluet`, pembuktian bahwa ukurannya menggigit).
//   node scripts/uji-tokoh-normal.mjs <url> <lebarxtinggi> <berkas-json bidikan> [--tanpa-siluet]
// Potret kanvas dunia dari kamera bebas (window.__stasiunUji.paksa), untuk menyusun bidikan tanpa menggulir.
//   (alat foto-pose, dasar skrip ini) node scripts/foto-pose.mjs <url> <lebarxtinggi> <berkas-json> <folder-keluar> [--gpu]
// berkas-json: [{ "nama": "a", "posisi": [x,y,z], "lihat": [x,y,z] }, ...]. Kamera ada di babak gerbang
// (halaman dimuat di atas), jadi fov dan geser mengikuti pose gerbang untuk bentuk layar itu.
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";

const [url, ukuran, berkasJson] = process.argv.slice(2);
const tanpaSiluet = process.argv.includes("--tanpa-siluet");
const gpu = process.argv.includes("--gpu");
const [W, H] = ukuran.split("x").map(Number);
const hp = W < 768;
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
let jauh = 0, tertutup = 0;
for (const p of poses) {
  await js(`window.__stasiunUji.paksa(${JSON.stringify({ posisi: p.posisi, lihat: p.lihat })}); window.__stasiunUji.waktu(1000); true`);
  await tidur(hp ? 3000 : 800);
  const r = await js(`(() => {
    const U = window.__stasiunUji, T = U.THREE, cam = U.camera;
    ${tanpaSiluet ? 'U.scene.getObjectByName("isi:siluet")?.layers.set(7);' : ""}
    U.waktu(1000);
    const [rw, rh] = U.resolusiNormal(); let n = 0, ok = 0;
    for (const g of U.isi().gedung()) for (const x of g.tokoh) {
      const pp = x.w.g.children[0];
      if (x.o.tersembunyi || !pp.visible || pp.layers.mask !== 1 << 3) continue;
      const v = new T.Vector3(); x.w.g.getWorldPosition(v); v.y += 0.9; const v0 = v.clone();
      const s = v.project(cam), px = (s.x * 0.5 + 0.5) * rw, py = (-s.y * 0.5 + 0.5) * rh;
      if (px < 30 || py < 30 || px > rw - 30 || py > rh - 30) continue;
      // dada tertutup dinding atau perabot di depannya tidak tampak di pass warna maupun normal: bukan sasaran uji
      // (22 dari 101 titik pada 9 Des 2026, semuanya dengan benda padat 1,5 sampai 5 m di depan tokoh)
      const jarak = cam.position.distanceTo(v0);
      const rc = new T.Raycaster(cam.position.clone(), v0.clone().sub(cam.position).normalize(), 0, jarak); rc.layers.enableAll();
      if (rc.intersectObjects(U.scene.children, true).some((h) => h.object.isMesh && !h.object.isInstancedMesh && h.object.visible && !h.object.material?.transparent && h.distance < jarak - 0.5)) continue;
      n++;
      if ([[0, 0], [-6, 0], [6, 0], [0, -20], [0, 20]].some(([dx, dy]) => Math.abs(U.normalPiksel(px + dx, py + dy)[3] - 128) <= 3)) ok++;
    }
    return { n, ok };
  })()`);
  console.log(p.nama, JSON.stringify(r));
  jauh += r.n; tertutup += r.ok;
}
const rasio = jauh ? tertutup / jauh : 0;
console.log(JSON.stringify({ jauh, tertutup, rasio: +rasio.toFixed(2), tanpaSiluet }));
process.exit(rasio >= 0.95 ? 0 : 1);
