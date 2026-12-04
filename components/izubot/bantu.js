// Alat bantu bersama untuk semua pustaka aktivitas Izubot (waktu, warna benda, simbol kecil, sisi benda, pandang).
export const r1 = (n) => Math.round(n * 10) / 10
export const f2 = (n) => Math.max(0, Math.min(1, n)).toFixed(2)
// Benda di tangan berwarna (Izubot sendiri tetap kapur), dari palet situs: merah, kuning, biru pastel, mint layar.
export const W = { merah: '#e0574b', kuning: '#ffd84a', biru: '#9fbbe6', biruMuda: '#9fd0ff', mint: '#9fe0c0', krim: '#f3ece0', perak: '#c9d3e0', kopi: '#6b4a35', layar: '#1f2440' }
export const DIAM = { ki: [21, 80], ka: [79, 80] }

export const teks = (x, y, isi, warna, ukuran = 9) => `<text x="${r1(x)}" y="${r1(y)}" font-family="Schibsted Grotesk, sans-serif" font-weight="700" font-size="${ukuran}" fill="${warna}">${isi}</text>`
export const kilau = (x, y, s, warna) => `<path d="M${r1(x)} ${r1(y - 4 * s)} L${r1(x + s)} ${r1(y - s)} L${r1(x + 4 * s)} ${r1(y)} L${r1(x + s)} ${r1(y + s)} L${r1(x)} ${r1(y + 4 * s)} L${r1(x - s)} ${r1(y + s)} L${r1(x - 4 * s)} ${r1(y)} L${r1(x - s)} ${r1(y - s)} Z" fill="${warna}"/>`
export const hati = (x, y, s, warna) => `<path d="M${r1(x)} ${r1(y + 2 * s)} l${r1(-2.6 * s)} ${r1(-2.6 * s)} a${r1(1.45 * s)} ${r1(1.45 * s)} 0 0 1 ${r1(2.6 * s)} ${r1(-1.8 * s)} a${r1(1.45 * s)} ${r1(1.45 * s)} 0 0 1 ${r1(2.6 * s)} ${r1(1.8 * s)} Z" fill="${warna}"/>`

// ---------- alat bantu waktu ----------
export const hal = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x) }
export const antara = (u, a, b) => hal((u - a) / (b - a))
export const campur = (a, b, k) => a + (b - a) * k
export const acakI = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) } // acak tetap per indeks
// sisi benda: 0 = layarnya menghadap Izubot (kita melihat punggungnya), 1 = menghadap kita. Dibalik seperti kartu.
export const sisi = (u, a, b, lama = 0.4) => (u < b ? antara(u, a, a + lama) : 1 - antara(u, b, b + lama))
export const balik = (cx, cy, s, belakang, depan) => {
  const k = Math.max(0.05, Math.abs(1 - 2 * s))
  return `<g transform="translate(${r1(cx)} ${r1(cy)}) scale(${k.toFixed(3)} 1) translate(${r1(-cx)} ${r1(-cy)})">${s < 0.5 ? belakang : depan}</g>`
}
// Pandangan membaca: mata melompat (saccade) dari kiri ke kanan per baris, lalu turun satu baris.
export const pindai = (u, cx, cy, lebar, tinggi, langkah = 0.3, perBaris = 4) => {
  const n = Math.floor(u / langkah), kol = n % perBaris, baris = Math.floor(n / perBaris) % 3
  return [cx - lebar / 2 + (kol / (perBaris - 1)) * lebar, cy - tinggi / 2 + (baris * tinggi) / 2]
}
// Cahaya layar yang jatuh ke muka Izubot saat layar benda menghadap dia; bagian bawah lebih terang (sumbernya di bawah).
export const cahaya = (warna, k, t) => k <= 0.01 ? '' :
  `<rect x="35" y="52" width="30" height="9.5" rx="5" fill="${warna}" opacity="${f2(k * (0.1 + 0.03 * Math.sin(t * 7) + 0.02 * Math.sin(t * 23)))}"/>` +
  `<rect x="35" y="57" width="30" height="4.5" rx="2.2" fill="${warna}" opacity="${f2(k * 0.12)}"/>` +
  `<path d="M36 61.5 H64" stroke="${warna}" stroke-width="1.6" stroke-linecap="round" opacity="${f2(k * 0.55)}"/>`
