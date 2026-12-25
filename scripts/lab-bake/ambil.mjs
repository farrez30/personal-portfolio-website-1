// Ambil geometri modul lab dari dunia yang sedang jalan untuk di-bake (ADR 0071).
//   node scripts/lab-bake/ambil.mjs <url /en> <folder keluar>
// `modul` (badan diam berwarna per titik) di-bake; pintu loker dan papan hanya jadi penghalang cahaya, panel plafon
// jadi pemancar. Dibuka dengan ?kualitas=mati supaya bake belum terpasang.
import { writeFileSync, mkdirSync } from "node:fs";
import { luncurkan, tidur } from "../lib/cdp.mjs";
import { JENDELA_LAB } from "../../components/stasiun/lab.js";

const [url, keluar] = process.argv.slice(2);
mkdirSync(keluar, { recursive: true });
const c = await luncurkan({ W: 1192, H: 760, gpu: true });
const titik = await c.buka(url.replace(/\/?$/, "") + "?kualitas=mati");
await c.js(`window.scrollTo(0, ${titik.find((t) => t.nama === "modul-lab").y}); true`);
await tidur(10000);
const data = await c.js(`(() => {
  const s = window.__stasiunUji.tahap("lab").scene;
  s.updateMatrixWorld(true);
  const b64 = (a) => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let t = ''; for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(t); };
  const mesh = [];
  s.traverse((o) => {
    const peran = o.name === "modul" ? "ikut" : o.name === "pintu" || o.name === "isi-papan" ? "penghalang" : o.name === "lampu-plafon" ? "pancar" : null;
    if (!o.isMesh || !peran) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    const v = new (window.__stasiunUji.THREE.Vector3)(), p = g.attributes.position, pos = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(pos, i * 3);
    const a = g.attributes.color, col = new Float32Array(p.count * 3).fill(1);
    if (a) for (let i = 0; i < p.count; i++) col.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3);
    mesh.push({ nama: o.name, peran, pos: b64(pos), col: b64(col) });
  });
  return JSON.stringify({ mesh, jendela: ${JSON.stringify(JENDELA_LAB)} });
})()`);
writeFileSync(`${keluar}/lab.json`, data);
console.log(JSON.parse(data).mesh.map((m) => `${m.nama}=${Buffer.from(m.pos, "base64").length / 36}`).join(" "), "galat", JSON.stringify(c.galat.slice(0, 3)));
c.tutup();
process.exit(0);
