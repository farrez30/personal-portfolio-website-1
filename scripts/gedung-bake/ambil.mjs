// Ambil geometri dan tekstur ketujuh gedung dari dunia yang sedang jalan, sudah dipindah ke kerangka gedungnya.
//   node scripts/gedung-bake/ambil.mjs <url /en> <folder keluar>
// Dibuka dengan ?kualitas=mati supaya gedung bake belum terpasang (geometrinya sama di semua kualitas).
import { writeFileSync, mkdirSync } from "node:fs";
import { luncurkan, tidur } from "../lib/cdp.mjs";
import { GEDUNG, sisiDekat } from "../../components/stasiun/lantai.js";
import { diGedung, BAHAN_BAKE } from "../../components/stasiun/gedungBake.js";

const [url, keluar] = process.argv.slice(2);
mkdirSync(keluar, { recursive: true });
const c = await luncurkan({ W: 1192, H: 760, gpu: true });
await c.buka(url.replace(/\/?$/, "") + "?kualitas=mati");
await tidur(8000); // isi gedung dibangun saat senggang

for (const G of GEDUNG) {
  const meta = { id: G.id, divisi: G.divisi, x: G.x, z: G.z, h: G.h, ry: G.ry, w: G.w, d: G.d, dekat: sisiDekat(G) };
  const data = await c.js(`(() => {
    ${diGedung.toString()}
    const G = ${JSON.stringify(meta)}, BAKE = ${JSON.stringify(BAHAN_BAKE)}, u = window.__stasiunUji;
    const b64 = (a) => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); };
    const mesh = [], tekstur = {}, cs = Math.cos(G.ry), sn = Math.sin(G.ry);
    u.scene.traverse((o) => {
      if (!o.isMesh) return;
      const [zona, bahan] = o.name.split(':');
      if (!(zona === G.id || zona === 'kulit') || bahan === 'label' || bahan === 'kaca') return;
      const ikut = BAKE.includes(bahan);
      if (zona === 'kulit' && !ikut) return;
      const g = o.geometry, m = o.material, img = m.map?.image, p = g.attributes.position.array;
      const tri = [];
      for (let t = 0; t * 9 < p.length; t++) { const i = t * 9; if (zona !== 'kulit' || diGedung(G, (p[i] + p[i+3] + p[i+6]) / 3, (p[i+1] + p[i+4] + p[i+7]) / 3, (p[i+2] + p[i+5] + p[i+8]) / 3)) tri.push(t); }
      if (!tri.length) return;
      if (img && !tekstur[m.map.uuid]) { const k = document.createElement('canvas'); k.width = img.width; k.height = img.height; k.getContext('2d').drawImage(img, 0, 0); tekstur[m.map.uuid] = k.toDataURL('image/png'); }
      const pilih = (nama) => { const at = g.attributes[nama]; if (!at) return null; const s = at.itemSize * 3, out = new Float32Array(tri.length * s); tri.forEach((t, i) => out.set(at.array.subarray(t * s, t * s + s), i * s)); return out; };
      const pos = pilih('position'), nor = pilih('normal');
      for (let i = 0; i < pos.length; i += 3) { const dx = pos[i] - G.x, dz = pos[i+2] - G.z, nx = nor[i], nz = nor[i+2]; pos[i] = dx * cs - dz * sn; pos[i+1] -= G.h; pos[i+2] = dx * sn + dz * cs; nor[i] = nx * cs - nz * sn; nor[i+2] = nx * sn + nz * cs; }
      const uv = pilih('uv'), col = pilih('color');
      mesh.push({ nama: o.name, kulit: zona === 'kulit', ikut, peta: m.map?.uuid ?? null, pos: b64(pos), uv: uv && b64(uv), col: col && b64(col) });
    });
    return JSON.stringify({ gedung: G, mesh, tekstur });
  })()`);
  writeFileSync(`${keluar}/${G.id}.json`, data);
  const d = JSON.parse(data);
  console.log(G.id, d.mesh.map((m) => `${m.nama}${m.ikut ? "" : "(tetap)"}=${Buffer.from(m.pos, "base64").length / 36}`).join(" "));
}
console.log("galat", JSON.stringify(c.galat.slice(0, 3)));
c.tutup();
process.exit(0);
