// SALINAN dari previs studio-divisi (_referensi/portofolio-arah/studio-divisi/previs/layar.js, diubah 2026-12-08_00:47), putaran 16 gaya B.
// Karya sendiri (sesi studio-divisi), dibawa ke situs lewat prosedur ATM: salinan apa adanya dulu, adaptasi di komit berikutnya.
// Isi layar yang bergerak untuk monitor, laptop, tablet, HP, dan panel mesin. Satu kanvas per jenis+varian,
// dipakai bersama oleh semua layar sejenis, digambar ulang paling banyak 15 kali per detik.
// Jenis: kode, terminal, galat, chart, game, edit, call, desain, split, sheet, kasir, antrean, osilo, kamera,
// rilis, hmi, cetak, slide, peta, musik, timbang, kunci (layar kunci HP).
import * as THREE from "three";

const LW = 320, LH = 200;
// kanvas di memori CPU: unggah ke WebGL cukup salin memori (kanvas 2D di GPU harus disinkronkan dulu, bingkai macet)
const kanvas = new Map(); // kunci -> { c, x, tex, jenis, varian, lalu }
const rng = (s) => { let a = (s * 9301 + 49297) % 233280; return () => ((a = (a * 9301 + 49297) % 233280) / 233280); };

// kursor panah yang bergerak halus di layar (lintasan Lissajous, kadang berhenti seperti orang berpikir)
function kursor(x, t, cx = LW / 2, cy = LH / 2, rx = 90, ry = 50) {
  const tt = t * 0.6 + Math.sin(t * 0.37) * 1.2;
  const px = cx + Math.sin(tt * 1.3) * rx, py = cy + Math.sin(tt * 0.9 + 1) * ry;
  x.save(); x.translate(px, py); x.fillStyle = "#fff"; x.strokeStyle = "#111"; x.lineWidth = 1.5;
  x.beginPath(); x.moveTo(0, 0); x.lineTo(0, 16); x.lineTo(4, 12); x.lineTo(7, 19); x.lineTo(10, 18); x.lineTo(7, 11); x.lineTo(12, 11); x.closePath(); x.fill(); x.stroke(); x.restore();
  return [px, py];
}
const kotakIsi = (x, w, h, xx, yy, warna, r = 2) => { x.fillStyle = warna; x.beginPath(); x.roundRect(xx, yy, w, h, r); x.fill(); };
const WARNA_TOKEN = ["#c792ea", "#82aaff", "#c3e88d", "#ffcb6b", "#f78c6c", "#89ddff", "#d4d4d4", "#d4d4d4"];

function editorKode(x, t, v, x0 = 0, w = LW) {
  x.fillStyle = "#1e1f29"; x.fillRect(x0, 0, w, LH);
  x.fillStyle = "#16171f"; x.fillRect(x0, 0, w, 14); x.fillRect(x0, 14, 22, LH);
  for (let i = 0; i < 3; i++) kotakIsi(x, 40, 8, x0 + 28 + i * 46, 3, i === 0 ? "#2d2f3d" : "#1e1f29");
  const r = rng(7 + v * 13), baris = [];
  for (let i = 0; i < 40; i++) { const tokens = []; let ind = Math.floor(r() * 4) * 10; const n = 1 + Math.floor(r() * 5); for (let k = 0; k < n; k++) tokens.push([ind, 8 + Math.floor(r() * 34), WARNA_TOKEN[Math.floor(r() * WARNA_TOKEN.length)]]), (ind += tokens[tokens.length - 1][1] + 5); baris.push(tokens); }
  // mengetik: karakter bertambah, layar menggulir saat baris penuh
  const ketik = (t * 22) % (40 * 30), barisKini = Math.floor(ketik / 30), kolom = (ketik % 30) / 30;
  const geser = Math.max(0, barisKini - 11);
  for (let i = 0; i < 13; i++) {
    const b = i + geser; if (b > barisKini) break;
    const y = 20 + i * 13.5; x.fillStyle = "#4b4e63"; x.font = "8px monospace"; x.fillText(String(b + 1).padStart(2, " "), x0 + 4, y + 7);
    for (const [ox, lw, c] of baris[b % 40]) {
      let lebar = lw; if (b === barisKini) { const batas = kolom * 160; if (ox > batas) continue; lebar = Math.min(lw, batas - ox); }
      kotakIsi(x, lebar, 6, x0 + 28 + ox, y, c, 1.5);
    }
    if (b === barisKini && Math.floor(t * 2.5) % 2 === 0) { x.fillStyle = "#ffffff"; x.fillRect(x0 + 28 + Math.min(150, kolom * 160), y - 1, 1.5, 9); }
  }
}
function terminal(x, t, v, merah = false) {
  x.fillStyle = "#0e1013"; x.fillRect(0, 0, LW, LH);
  const r = rng(3 + v * 7), baris = [];
  for (let i = 0; i < 60; i++) baris.push({ w: 40 + r() * 200, c: merah && r() < 0.35 ? "#ff6b6b" : r() < 0.15 ? "#ffcb6b" : r() < 0.6 ? "#9ece6a" : "#c0caf5", jenis: r() });
  const laju = merah ? 3 : 6, k = Math.floor(t * laju), geser = Math.max(0, k - 12);
  x.font = "9px monospace";
  for (let i = 0; i < 14; i++) {
    const b = i + geser; if (b > k) break; const y = 10 + i * 13; const d = baris[b % 60];
    x.fillStyle = "#7aa2f7"; x.fillText("$", 6, y + 7);
    kotakIsi(x, b === k ? d.w * ((t * laju) % 1) : d.w, 6, 16, y + 1, d.c, 1);
  }
  // bilah progres build
  const p = (t * 0.17) % 1; x.fillStyle = "#24283b"; x.fillRect(16, LH - 16, LW - 32, 8); x.fillStyle = merah ? "#ff6b6b" : "#9ece6a"; x.fillRect(16, LH - 16, (LW - 32) * (merah ? Math.min(p * 3, 0.62) : p), 8);
  if (merah) { x.fillStyle = "#ff6b6b"; x.font = "bold 12px monospace"; if (Math.floor(t * 2) % 2) x.fillText("ERROR: build failed", 18, LH - 24); }
}
function chart(x, t, v) {
  x.fillStyle = "#f7f8fb"; x.fillRect(0, 0, LW, LH);
  x.fillStyle = "#2d3250"; x.fillRect(0, 0, 46, LH); for (let i = 0; i < 6; i++) kotakIsi(x, 30, 6, 8, 16 + i * 18, i === 1 ? "#8ea7ff" : "#5a6080");
  for (let i = 0; i < 3; i++) { kotakIsi(x, 78, 34, 54 + i * 86, 8, "#ffffff", 4); x.fillStyle = ["#3d7cf2", "#22a06b", "#f0883e"][i]; x.font = "bold 13px sans-serif"; x.fillText(String(Math.floor(1200 + Math.sin(t * 0.7 + i) * 200 + i * 300 + v * 50)), 62 + i * 86, 32); }
  kotakIsi(x, 254, 100, 54, 50, "#ffffff", 4);
  x.strokeStyle = "#e4e6ee"; x.lineWidth = 1; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(60, 70 + i * 22); x.lineTo(300, 70 + i * 22); x.stroke(); }
  for (const [warna, f] of [["#3d7cf2", 1], ["#22a06b", 1.7]]) {
    x.strokeStyle = warna; x.lineWidth = 2.2; x.beginPath();
    for (let i = 0; i <= 40; i++) { const px = 60 + i * 6, py = 120 - (30 + Math.sin(i * 0.35 * f + t * 0.8 + v) * 18 + i * 0.9 * f); i ? x.lineTo(px, py) : x.moveTo(px, py); }
    x.stroke();
  }
  for (let i = 0; i < 8; i++) { const h = 14 + (Math.sin(i * 1.7 + t * 0.9 + v) * 0.5 + 0.5) * 30; kotakIsi(x, 18, h, 58 + i * 31, 194 - h, i % 2 ? "#8ea7ff" : "#3d7cf2", 2); }
  kursor(x, t + v, 180, 110, 100, 60);
}
function game(x, t, v) {
  const s = (t * 60) % 400;
  const g = x.createLinearGradient(0, 0, 0, LH); g.addColorStop(0, "#5ec4ff"); g.addColorStop(1, "#bfeaff"); x.fillStyle = g; x.fillRect(0, 0, LW, LH);
  x.fillStyle = "#ffffff"; for (let i = 0; i < 4; i++) { const cx = ((i * 110 - s * 0.3) % 440 + 440) % 440 - 60; x.beginPath(); x.ellipse(cx, 40 + (i % 2) * 18, 26, 10, 0, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = "#3fb950"; x.fillRect(0, 160, LW, 40); x.fillStyle = "#8b5a2b"; for (let i = 0; i < 12; i++) x.fillRect(((i * 40 - s) % 480 + 480) % 480 - 40, 172, 30, 6);
  for (let i = 0; i < 4; i++) { const bx = ((i * 120 + 80 - s) % 480 + 480) % 480 - 40; kotakIsi(x, 24, 24, bx, 136 - (i % 2) * 40, "#e3a03a", 3); x.fillStyle = "#ffd75e"; x.beginPath(); x.arc(bx + 12, 110 - (i % 2) * 40, 6, 0, Math.PI * 2); x.fill(); }
  const lompat = Math.abs(Math.sin(t * 3.2)) * 46; kotakIsi(x, 20, 26, 70, 134 - lompat, "#e5484d", 5); kotakIsi(x, 12, 6, 76, 140 - lompat, "#fff", 2);
  x.fillStyle = "#1b1f24"; x.font = "bold 12px monospace"; x.fillText("SCORE " + String(Math.floor(t * 37 + v * 100)).padStart(5, "0"), 8, 16);
}
function edit(x, t, v) {
  x.fillStyle = "#1c1c20"; x.fillRect(0, 0, LW, LH);
  // pratinjau: matahari terbenam bergerak di atas laut
  const p = x.createLinearGradient(0, 8, 0, 108); p.addColorStop(0, "#f6a46b"); p.addColorStop(1, "#6b4fa0"); x.fillStyle = p; x.fillRect(90, 8, 140, 80);
  x.fillStyle = "#ffe4a1"; x.beginPath(); x.arc(160 + Math.sin(t * 0.5) * 30, 60 + Math.cos(t * 0.5) * 6, 12, 0, Math.PI * 2); x.fill(); x.fillStyle = "#3a3f6b"; x.fillRect(90, 70, 140, 18);
  for (let i = 0; i < 3; i++) { kotakIsi(x, 70, 16, 8, 10 + i * 22, "#2a2a31", 2); kotakIsi(x, 64, 16, 244, 10 + i * 22, "#2a2a31", 2); }
  // linimasa dengan klip dan kepala putar
  x.fillStyle = "#141417"; x.fillRect(0, 108, LW, 92);
  const warna = ["#4c8bf5", "#8957e5", "#2da44e", "#d29922"], r = rng(11 + v);
  for (let tr = 0; tr < 4; tr++) { let ox = 6; while (ox < LW) { const w = 30 + r() * 60; kotakIsi(x, w - 3, 14, ox, 116 + tr * 19, warna[tr], 2); ox += w; } }
  const ph = 6 + ((t * 30) % (LW - 12)); x.fillStyle = "#ff4d4d"; x.fillRect(ph, 110, 2, 88); x.beginPath(); x.moveTo(ph - 5, 108); x.lineTo(ph + 7, 108); x.lineTo(ph + 1, 115); x.fill();
  kursor(x, t + v * 2, 160, 150, 120, 30);
}
function call(x, t, v) {
  x.fillStyle = "#202124"; x.fillRect(0, 0, LW, LH);
  const kulit = ["#f2c9a5", "#c98d64", "#8d5b3e", "#e8b48a"], baju = ["#3d4f6e", "#c8775a", "#8a9a72", "#d6a447"];
  for (let i = 0; i < 4; i++) {
    const cx = 6 + (i % 2) * 155, cy = 6 + Math.floor(i / 2) * 88; const bicara = Math.floor(t / 2.2 + v) % 4 === i;
    kotakIsi(x, 150, 82, cx, cy, ["#3c4043", "#43464a", "#3a3d42", "#46494d"][i], 5);
    if (bicara) { x.strokeStyle = "#8ab4f8"; x.lineWidth = 3; x.beginPath(); x.roundRect(cx, cy, 150, 82, 5); x.stroke(); }
    const goyang = Math.sin(t * 2 + i) * 2;
    x.fillStyle = baju[i]; x.beginPath(); x.ellipse(cx + 75, cy + 84, 36, 26, 0, Math.PI, 0); x.fill();
    x.fillStyle = kulit[i]; x.beginPath(); x.arc(cx + 75 + goyang, cy + 40, 17, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#2b2733"; x.beginPath(); x.arc(cx + 75 + goyang, cy + 34, 17, Math.PI, 0); x.fill();
    if (bicara) { x.fillStyle = "#7a3b3b"; x.beginPath(); x.ellipse(cx + 75 + goyang, cy + 49, 4, 1 + Math.abs(Math.sin(t * 12)) * 3, 0, 0, Math.PI * 2); x.fill(); }
  }
  kotakIsi(x, 120, 16, 100, LH - 20, "#303134", 8); x.fillStyle = "#ea4335"; x.beginPath(); x.arc(160, LH - 12, 6, 0, Math.PI * 2); x.fill();
}
function desain(x, t, v) {
  x.fillStyle = "#e9e9ec"; x.fillRect(0, 0, LW, LH); x.fillStyle = "#2c2c2c"; x.fillRect(0, 0, LW, 14); x.fillStyle = "#ffffff"; x.fillRect(0, 14, 50, LH); x.fillRect(LW - 56, 14, 56, LH);
  for (let i = 0; i < 7; i++) kotakIsi(x, 36, 5, 7, 22 + i * 12, "#c7c7cc"); for (let i = 0; i < 6; i++) kotakIsi(x, 42, 8, LW - 50, 22 + i * 16, "#e2e2e7");
  kotakIsi(x, 90, 130, 64, 30, "#ffffff", 3); kotakIsi(x, 90, 130, 166, 30, "#ffffff", 3);
  kotakIsi(x, 70, 30, 74, 40, "#ffd5c2", 3); kotakIsi(x, 50, 6, 74, 80, "#2b2733", 2); kotakIsi(x, 70, 4, 74, 92, "#b9b9c3", 2); kotakIsi(x, 40, 12, 74, 140, "#ff7262", 4);
  // persegi yang sedang diseret kursor
  const [px, py] = kursor(x, t + v, 210, 100, 30, 40);
  x.strokeStyle = "#0d99ff"; x.lineWidth = 1.5; kotakIsi(x, 50, 34, px - 50, py - 34, "#a259ff", 4); x.strokeRect(px - 51, py - 35, 52, 36);
  for (const [a, b] of [[-51, -35], [1, -35], [-51, 1], [1, 1]]) { x.fillStyle = "#fff"; x.fillRect(px + a - 2, py + b - 2, 4, 4); x.strokeRect(px + a - 2, py + b - 2, 4, 4); }
}
function split(x, t, v) {
  editorKode(x, t, v, 0, LW / 2);
  // pratinjau situs di kanan: hero, kartu, tombol yang berdenyut
  x.fillStyle = "#fbf7f0"; x.fillRect(LW / 2, 0, LW / 2, LH); x.fillStyle = "#e8e2d6"; x.fillRect(LW / 2, 0, LW / 2, 12);
  kotakIsi(x, 120, 12, LW / 2 + 20, 24, "#25212d", 2); kotakIsi(x, 90, 6, LW / 2 + 20, 42, "#9a9187", 2);
  kotakIsi(x, 50, 14, LW / 2 + 20, 56, Math.floor(t * 1.5) % 2 ? "#c8775a" : "#d98c6a", 7);
  for (let i = 0; i < 3; i++) { kotakIsi(x, 40, 54, LW / 2 + 16 + i * 46, 86 + Math.sin(t * 1.4 + i) * 2, "#ffffff", 4); kotakIsi(x, 40, 22, LW / 2 + 16 + i * 46, 86 + Math.sin(t * 1.4 + i) * 2, ["#8a9a72", "#3d4f6e", "#d6a447"][i], 4); }
  x.fillStyle = "#3a3f55"; x.fillRect(LW / 2 - 1, 0, 2, LH);
  kursor(x, t + v, LW * 0.75, 110, 50, 60);
}
function sheet(x, t, v) {
  x.fillStyle = "#ffffff"; x.fillRect(0, 0, LW, LH); x.fillStyle = "#1e7145"; x.fillRect(0, 0, LW, 16); x.fillStyle = "#f3f3f3"; x.fillRect(0, 16, LW, 12); x.fillRect(0, 16, 20, LH);
  x.strokeStyle = "#dcdcdc"; x.lineWidth = 1;
  for (let i = 0; i < 14; i++) { x.beginPath(); x.moveTo(0, 28 + i * 12); x.lineTo(LW, 28 + i * 12); x.stroke(); }
  for (let j = 0; j < 7; j++) { x.beginPath(); x.moveTo(20 + j * 44, 16); x.lineTo(20 + j * 44, LH); x.stroke(); }
  const r = rng(5 + v);
  for (let i = 0; i < 13; i++) for (let j = 0; j < 4; j++) kotakIsi(x, 10 + r() * 26, 5, 24 + j * 44, 31 + i * 12, j === 0 ? "#555" : "#9a9a9a", 1);
  const sel = Math.floor(t * 1.2 + v) % 13; x.strokeStyle = "#1e7145"; x.lineWidth = 2; x.strokeRect(152, 28 + sel * 12, 44, 12);
  for (let i = 0; i < 6; i++) { const h = 10 + (Math.sin(i + t * 0.6 + v) * 0.5 + 0.5) * 40; kotakIsi(x, 12, h, 212 + i * 16, 170 - h, "#3fa66a", 1); }
  kursor(x, t + v, 160, 110, 120, 60);
}
function kasir(x, t, v) {
  x.fillStyle = "#fffaf1"; x.fillRect(0, 0, LW, LH); x.fillStyle = "#25212d"; x.fillRect(0, 0, LW, 18);
  for (let i = 0; i < 9; i++) { const sel = i === Math.floor(t * 0.8 + v) % 9; kotakIsi(x, 58, 44, 8 + (i % 3) * 64, 26 + Math.floor(i / 3) * 52, sel ? "#c8775a" : ["#e5c7b2", "#a9b9a2", "#ecd9a8"][i % 3], 6); }
  kotakIsi(x, 110, 172, 202, 24, "#f1eadc", 6); for (let i = 0; i < 5; i++) kotakIsi(x, 80, 6, 212, 36 + i * 14, "#6e6152", 2);
  kotakIsi(x, 90, 24, 212, 160, "#2da44e", 6);
}
function antrean(x, t, v) {
  x.fillStyle = "#1d1b22"; x.fillRect(0, 0, LW, LH); x.fillStyle = "#d6a447"; x.font = "bold 18px sans-serif"; x.fillText("SIAP DIAMBIL", 16, 30);
  const n = 40 + Math.floor(t / 4) + v * 7;
  for (let i = 0; i < 3; i++) { const baru = i === 0 && t % 4 < 1.2 && Math.floor(t * 4) % 2; x.fillStyle = baru ? "#ffffff" : "#f6efe3"; x.font = "bold 44px sans-serif"; x.fillText("A" + (n - i), 16 + i * 102, 100); }
  x.fillStyle = "#9a93a8"; x.font = "14px sans-serif"; x.fillText("Sedang dibuat: A" + (n + 1) + "  A" + (n + 2), 16, 150);
}
function osilo(x, t, v) {
  x.fillStyle = "#06130c"; x.fillRect(0, 0, LW, LH); x.strokeStyle = "#1d4030"; x.lineWidth = 1;
  for (let i = 1; i < 10; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32, LH); x.stroke(); } for (let i = 1; i < 8; i++) { x.beginPath(); x.moveTo(0, i * 25); x.lineTo(LW, i * 25); x.stroke(); }
  for (const [warna, f, a, o] of [["#7dff9b", 3, 40, 70], ["#ffd75e", 7, 22, 140]]) { x.strokeStyle = warna; x.lineWidth = 2; x.beginPath(); for (let i = 0; i <= LW; i += 3) { const y = o + Math.sin(i * 0.02 * f + t * 6 + v) * a * (f > 5 ? Math.sign(Math.sin(i * 0.03 + t * 3)) : 1); i ? x.lineTo(i, y) : x.moveTo(i, y); } x.stroke(); }
}
function kameraFeed(x, t, v) {
  const g = x.createLinearGradient(0, 0, 0, LH); g.addColorStop(0, "#c9d8e6"); g.addColorStop(1, "#e9dcc6"); x.fillStyle = g; x.fillRect(0, 0, LW, LH);
  x.fillStyle = "#d8c6a8"; x.fillRect(0, 140, LW, 60);
  const gx = 160 + Math.sin(t * 0.7 + v) * 18; x.fillStyle = "#3d4f6e"; x.beginPath(); x.ellipse(gx, 200, 50, 60, 0, Math.PI, 0); x.fill();
  x.fillStyle = "#f6f3ec"; x.beginPath(); x.arc(gx, 92, 34, 0, Math.PI * 2); x.fill(); x.fillStyle = "#2b2733"; x.beginPath(); x.arc(gx, 80, 34, Math.PI, 0); x.fill();
  x.fillStyle = "#2b2733"; x.fillRect(gx - 12, 92, 5, 7); x.fillRect(gx + 8, 92, 5, 7);
  x.strokeStyle = "rgba(255,255,255,0.7)"; x.lineWidth = 1; for (const f of [1 / 3, 2 / 3]) { x.beginPath(); x.moveTo(LW * f, 0); x.lineTo(LW * f, LH); x.stroke(); x.beginPath(); x.moveTo(0, LH * f); x.lineTo(LW, LH * f); x.stroke(); }
  if (Math.floor(t * 1.6) % 2) { x.fillStyle = "#ff3b30"; x.beginPath(); x.arc(18, 16, 6, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = "#fff"; x.font = "bold 12px monospace"; x.fillText("REC " + new Date(t * 1000).toISOString().substr(14, 5), 30, 21);
  x.fillStyle = "rgba(0,0,0,0.4)"; x.fillRect(LW - 70, LH - 30, 60, 18); x.fillStyle = "#7dff9b"; x.fillRect(LW - 66, LH - 25, 8 + Math.abs(Math.sin(t * 8)) * 44, 8);
}
function rilis(x, t, v) {
  x.fillStyle = "#0d1117"; x.fillRect(0, 0, LW, LH);
  const p = Math.min(1, (t % 8) / 3);
  for (let i = 0; i < 4; i++) { const sel = p * 4 > i; kotakIsi(x, 64, 22, 12 + i * 76, 20, sel ? "#238636" : "#30363d", 5); x.fillStyle = "#fff"; x.font = "bold 11px sans-serif"; x.fillText(["build", "test", "deploy", "live"][i], 22 + i * 76, 35); }
  if (p >= 1) { x.fillStyle = "#3fb950"; x.beginPath(); x.arc(160, 108, 34, 0, Math.PI * 2); x.fill(); x.strokeStyle = "#fff"; x.lineWidth = 8; x.beginPath(); x.moveTo(144, 108); x.lineTo(156, 120); x.lineTo(178, 96); x.stroke();
    const r = rng(9); for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = ((t % 8) - 3) * (40 + r() * 70); x.fillStyle = ["#ffd75e", "#ff7b72", "#79c0ff", "#d2a8ff"][i % 4]; x.fillRect(160 + Math.cos(a) * d, 108 + Math.sin(a) * d * 0.7 + d * d * 0.004, 5, 3); } }
  else { x.strokeStyle = "#58a6ff"; x.lineWidth = 6; x.beginPath(); x.arc(160, 108, 28, t * 5, t * 5 + 4); x.stroke(); }
  x.fillStyle = "#8b949e"; x.font = "12px sans-serif"; x.fillText("v2." + (3 + v) + "." + (Math.floor(t / 8) % 9), 140, 170);
}
function hmi(x, t, v) {
  x.fillStyle = "#e8edf2"; x.fillRect(0, 0, LW, LH); x.fillStyle = "#24476b"; x.fillRect(0, 0, LW, 18); x.fillStyle = "#fff"; x.font = "bold 11px sans-serif"; x.fillText("LINE " + (v + 1) + "  AUTO", 8, 13);
  x.fillStyle = "#9aa6b2"; x.fillRect(16, 90, 210, 16); const s = (t * 40) % 50;
  for (let i = 0; i < 5; i++) kotakIsi(x, 22, 18, 16 + ((i * 50 + s) % 210), 72, "#c9a77e", 2);
  for (let i = 0; i < 3; i++) { const on = (Math.floor(t * 1.3) + i) % 3 !== 0; x.fillStyle = on ? ["#2da44e", "#d6a447", "#2da44e"][i] : "#9aa6b2"; x.beginPath(); x.arc(256, 46 + i * 34, 11, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = "#24476b"; x.font = "bold 22px monospace"; x.fillText(String(1840 + Math.floor(t * 3)).padStart(5, "0"), 20, 150); x.font = "11px sans-serif"; x.fillText("unit / shift", 20, 166);
  kotakIsi(x, 70, 26, 160, 140, Math.floor(t) % 2 ? "#2da44e" : "#238636", 5);
}
function cetak(x, t, v) {
  x.fillStyle = "#14161b"; x.fillRect(0, 0, LW, LH); x.fillStyle = "#e6edf3"; x.font = "bold 16px sans-serif"; x.fillText("Mencetak  " + Math.floor(((t * 2 + v * 10) % 100)) + "%", 14, 34);
  x.fillStyle = "#30363d"; x.fillRect(14, 50, 292, 14); x.fillStyle = "#f0883e"; x.fillRect(14, 50, 292 * (((t * 2 + v * 10) % 100) / 100), 14);
  x.font = "13px monospace"; x.fillStyle = "#8b949e"; x.fillText("Nozzle 210°C  Bed 60°C", 14, 96); x.fillText("Lapisan " + (20 + Math.floor(t)), 14, 120);
}
function slide(x, t, v) {
  x.fillStyle = "#fbf7f0"; x.fillRect(0, 0, LW, LH); kotakIsi(x, 180, 16, 20, 20, "#25212d", 2); kotakIsi(x, 120, 8, 20, 44, "#9a9187", 2);
  const n = Math.floor(t / 4 + v) % 3;
  for (let i = 0; i < 5; i++) { const h = 20 + ((i * 37 + n * 23) % 70) * Math.min(1, (t % 4) * 1.5); kotakIsi(x, 32, h, 30 + i * 52, 180 - h, ["#c8775a", "#3d4f6e", "#8a9a72", "#d6a447", "#7b6a8f"][i], 3); }
  x.fillStyle = "#c8775a"; x.beginPath(); x.arc(30 + (Math.sin(t) * 0.5 + 0.5) * 250, 70 + Math.cos(t * 1.3) * 10, 4, 0, Math.PI * 2); x.fill();
}
function musik(x, t, v) {
  x.fillStyle = "#121212"; x.fillRect(0, 0, LW, LH);
  for (let i = 0; i < 32; i++) { const h = 10 + Math.abs(Math.sin(i * 0.6 + t * 5 + Math.sin(t * 2 + i))) * 90; const g = x.createLinearGradient(0, 150 - h, 0, 150); g.addColorStop(0, "#1ed760"); g.addColorStop(1, "#0b7a35"); x.fillStyle = g; x.fillRect(8 + i * 9.6, 150 - h, 7, h); }
  x.fillStyle = "#535353"; x.fillRect(20, 172, 280, 4); x.fillStyle = "#fff"; x.fillRect(20, 172, 280 * ((t / 30 + v * 0.2) % 1), 4);
  if (Math.floor(t * 1.2) % 2) { x.fillStyle = "#ff3b30"; x.font = "bold 14px sans-serif"; x.fillText("● ON AIR", 12, 22); }
}
function timbang(x, t) {
  x.fillStyle = "#0b0f0c"; x.fillRect(0, 0, LW, LH); x.fillStyle = "#7dffb2"; x.font = "bold 80px monospace";
  x.fillText((Math.min(18, (t % 12) * 4) + 0.1 * Math.floor(t * 3 % 10)).toFixed(1), 30, 120); x.font = "bold 30px monospace"; x.fillText("g", 250, 120);
  x.fillStyle = "#ffd75e"; x.font = "bold 40px monospace"; x.fillText("0:" + String(Math.floor(t % 60)).padStart(2, "0"), 90, 180);
}
function kunci(x, t, v) {
  const g = x.createLinearGradient(0, 0, LW, LH); g.addColorStop(0, ["#7b6a8f", "#3d4f6e", "#8a9a72"][v % 3]); g.addColorStop(1, "#d98c6a"); x.fillStyle = g; x.fillRect(0, 0, LW, LH);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) kotakIsi(x, 30, 30, 22 + j * 48, 30 + i * 40, "rgba(255,255,255,0.75)", 8);
  kotakIsi(x, 200, 26, 60, 166 - Math.abs(Math.sin(t * 0.8)) * 8, "rgba(255,255,255,0.9)", 12);
}

export const ISI = { kode: (x, t, v) => editorKode(x, t, v), terminal: (x, t, v) => terminal(x, t, v), galat: (x, t, v) => terminal(x, t, v, true), chart, game, edit, call, desain, split, sheet, kasir, antrean, osilo, kamera: kameraFeed, rilis, hmi, cetak, slide, musik, timbang, kunci };

// tekstur bersama untuk satu jenis isi; varian menggeser waktu dan benih acak supaya dua layar sejenis tidak kembar
export function teksturLayar(jenis, varian = 0) {
  const k = jenis + "|" + varian;
  if (!kanvas.has(k)) {
    const c = document.createElement("canvas"); c.width = LW; c.height = LH;
    const x = c.getContext("2d", { willReadFrequently: true }), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.name = jenis;
    kanvas.set(k, { c, x, tex, jenis, varian, lalu: -1, dipakai: 0, lihat: -9, px: 0 }); tex.userData.layar = kanvas.get(k);
    gambarLayar(kanvas.get(k), 0);
  }
  const d = kanvas.get(k); d.dipakai++; return d.tex;
}
function gambarLayar(d, waktu) { x0(d.x); (ISI[d.jenis] ?? ISI.kode)(d.x, waktu + d.varian * 3.7, d.varian); d.tex.needsUpdate = true; d.lalu = waktu; }
const x0 = (x) => { x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; };
// dipanggil sekali per bingkai; tiap kanvas digambar ulang paling banyak HZ kali per detik
// dan paling banyak PER_BINGKAI kanvas per bingkai (yang paling lama tidak digambar didahulukan).
// r17 (beban CPU di HP): kanvas hanya digambar ulang bila salah satu layarnya ikut dirender di bingkai sebelumnya
// (di luar pandangan = diam), dan layar yang tingginya di bawah PX_PENUH piksel cukup HZ_KECIL kali per detik.
// Ditandai pantauLayar() di onBeforeRender layar; kanvas yang layarnya tidak dipantau tetap seperti dulu.
const HZ = 12, PER_BINGKAI = 2, PX_PENUH = 48, HZ_KECIL = 3;
let bingkai = 0;
const vM = new THREE.Vector3(), vK = new THREE.Vector3(), vS = new THREE.Vector3();
// tinggi benda di layar dalam piksel buffer gambar (tinggi = tinggi geometri dalam meter, sebelum skala dunia)
export function ukurPiksel(mesh, r, kam, tinggi) {
  mesh.getWorldPosition(vM); kam.getWorldPosition(vK); mesh.getWorldScale(vS);
  return ((tinggi * Math.abs(vS.y)) / Math.max(0.05, vM.distanceTo(vK))) * (r.domElement.height / 2) / Math.tan((kam.fov * Math.PI) / 360);
}
export function pantauLayar(mesh, tinggi) {
  const lama = mesh.onBeforeRender;
  mesh.onBeforeRender = function (r, s, kam, ...sisa) {
    lama?.call(this, r, s, kam, ...sisa);
    if (r.getRenderTarget() !== null || !kam.isPerspectiveCamera) return; // render ke tekstur (layar tripod) dan topeng tidak dihitung
    const d = mesh.material?.map?.userData?.layar; if (!d) return;
    d.dipantau = true; const px = ukurPiksel(mesh, r, kam, tinggi);
    if (d.lihat !== bingkai) { d.lihat = bingkai; d.px = px; } else d.px = Math.max(d.px, px);
  };
}
const perlu = (d, waktu) => d.dipakai > 0 && (!d.dipantau || d.lihat >= bingkai - 1) && waktu - d.lalu >= 1 / (!d.dipantau || d.px >= PX_PENUH ? HZ : HZ_KECIL);
export function perbaruiLayar(waktu) {
  bingkai++;
  const antre = [...kanvas.values()].filter((d) => perlu(d, waktu)).sort((a, b) => a.lalu - b.lalu);
  const dipilih = antre.slice(0, PER_BINGKAI); for (const d of dipilih) gambarLayar(d, waktu);
  if (globalThis.__profilObjek) globalThis.__profilObjek.nGambar = (globalThis.__profilObjek.nGambar ?? 0) + dipilih.length; // jumlah kanvas dilukis ulang (alat/ukur-objek.mjs)
}
// galeri berganti gedung: layar yang tidak dipakai lagi berhenti digambar
export function lepasSemuaLayar() { for (const d of kanvas.values()) d.dipakai = 0; }
