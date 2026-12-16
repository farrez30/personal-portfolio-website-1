// Ukur kontras teks bab terhadap dunia 3D di belakangnya, per bab, di bingkai yang sudah diam.
//   node scripts/ukur-kontras.mjs <url /en> <lebarxtinggi> [--gpu] [--keluar folder]
// Teks dibuat transparan (kabut gelap tetap), dunia dipotret, lalu tiap elemen teks dinilai terhadap piksel
// paling terang di kotaknya (persentil 95, bingkai terburuk bukan rata-rata; WCAG G18, F83). Target: 4,5 untuk
// teks isi, 3 untuk judul besar. Keluar kode 1 bila ada yang di bawah target.
import { luncurkan, tidur } from "./lib/cdp.mjs";
import { mkdirSync, writeFileSync } from "node:fs";

const [url, ukuran = "1280x720"] = process.argv.slice(2);
const [W, H] = ukuran.split("x").map(Number);
const idx = process.argv.indexOf("--keluar");
const keluar = idx > 0 ? process.argv[idx + 1] : null;
if (keluar) mkdirSync(keluar, { recursive: true });
const c = await luncurkan({ W, H, gpu: process.argv.includes("--gpu") });
const titik = await c.buka(url);
await tidur(1500);
const baris = [];
for (let i = 0; i < titik.length; i++) {
  const id = titik[i].nama;
  if (id === "gerbang" || id === "modul-lab") continue;
  await c.js(`(() => { const b = document.querySelector('.bab--${id}'), tk = b?.querySelector('.bab__teks'); const y = b && tk ? b.getBoundingClientRect().top + scrollY + (parseFloat(getComputedStyle(b).paddingTop) || 0) - (parseFloat(getComputedStyle(tk).top) || 0) : ${Math.max(0, titik[i].y - H / 2 + 40)}; (window.__lenis ? window.__lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y)); document.querySelector('.peta-bab')?.setAttribute('hidden',''); return 1; })()`);
  let diam = 0;
  for (let k = 0; k < 120 && diam < 6; k++) {
    await tidur(150);
    const s = await c.js(`JSON.stringify({b: window.__stasiunUji.keadaan().blend, a: document.querySelector('.bab--${id}')?.dataset.kartu})`);
    const j = JSON.parse(s);
    diam = !j.b && j.a === "aktif" ? diam + 1 : 0;
  }
  await c.js(`(() => { let s = document.getElementById('kontras'); if (!s) { s = document.createElement('style'); s.id = 'kontras'; document.head.append(s); } s.textContent = '.bab__teks * { color: transparent !important; text-shadow: none !important; text-decoration: none !important; } .peta-bab { display: none !important; }'; return 1; })()`);
  await tidur(250);
  const png = await c.potret(keluar ? `${keluar}/${i}-${id}.png` : null, { kanvasSaja: false });
  const hasil = await c.js(`(async () => {
    const img = new Image(); img.src = 'data:image/png;base64,${png.toString("base64")}'; await img.decode();
    const k = document.createElement('canvas'); k.width = img.width; k.height = img.height; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const s = img.width / innerWidth;
    const lum = (r, gg, b) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b); };
    const jenis = [['nomor', '.bab__nomor', [242,137,127], 1, 4.5], ['judul', '.bab__judul, .bab__babak-kata', [236,232,225], 1, 3], ['isi', '.bab__teks-isi, .bab__babak-garis, .bab__bisa', [236,232,225], 0.82, 4.5], ['tautan', '.bab__bukti a', [236,232,225], 0.82, 4.5]];
    const out = [];
    for (const [nama, sel, rgb, alfa, target] of jenis) {
      for (const el of document.querySelectorAll('.bab--${id}[data-kartu="aktif"] ' + sel)) {
        const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue; if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || +getComputedStyle(el.closest('.bab__teks') ?? el).opacity < 0.9) continue;
        const x0 = Math.max(0, Math.floor(r.left * s)), y0 = Math.max(0, Math.floor(r.top * s)), x1 = Math.min(img.width, Math.ceil(r.right * s)), y1 = Math.min(img.height, Math.ceil(r.bottom * s));
        if (x1 <= x0 || y1 <= y0) { out.push({ nama, target, rasio: null, ket: 'di luar layar' }); continue; }
        const d = g.getImageData(x0, y0, x1 - x0, y1 - y0).data; const L = [];
        for (let p = 0; p < d.length; p += 8) L.push(lum(d[p], d[p+1], d[p+2]));
        L.sort((a, b) => a - b); const terang = L[Math.floor(L.length * 0.95)];
        const lt = lum(rgb[0] * alfa + 255 * 0, rgb[1] * alfa, rgb[2] * alfa);
        // teks beralfa dicampur dengan latar terburuk (terang): warna efektif
        const bgc = Math.round(255 * Math.pow(terang, 1 / 2.2));
        const efektif = rgb.map((v) => v * alfa + bgc * (1 - alfa));
        const lte = lum(efektif[0], efektif[1], efektif[2]);
        out.push({ nama, target, rasio: +(((Math.max(lte, terang) + 0.05) / (Math.min(lte, terang) + 0.05))).toFixed(2), kelas: el.className, kotak: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], terang: +terang.toFixed(3) });
      }
    }
    return JSON.stringify(out);
  })()`);
  const o = JSON.parse(hasil);
  const per = {};
  for (const x of o) if (x.rasio != null) per[x.nama] = Math.min(per[x.nama] ?? 99, x.rasio);
  const tgt = { nomor: 4.5, judul: 3, isi: 4.5, tautan: 4.5 };
  const gagal = Object.entries(per).filter(([n, r]) => r < tgt[n]).map(([n]) => n);
  baris.push({ id, per, gagal, o: process.env.RINCI ? o.filter((x) => x.rasio != null && x.rasio < x.target) : undefined });
  console.log(id.padEnd(14), Object.entries(per).map(([n, r]) => `${n} ${r}`).join("  "), gagal.length ? "  GAGAL: " + gagal.join(",") : "");
  if (process.env.RINCI) console.log(JSON.stringify(baris.at(-1).o));
  await c.js(`document.getElementById('kontras')?.remove(); 1`);
}
const jml = baris.filter((b) => b.gagal.length).length;
console.log(`\n${baris.length} bab, ${jml} bab ada yang di bawah target`);
if (keluar) writeFileSync(`${keluar}/kontras.json`, JSON.stringify(baris, null, 1));
c.tutup();
process.exit(jml ? 1 : 0);
