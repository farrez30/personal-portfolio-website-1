// Transisi Izubot keluar dari peluncur dan masuk kembali: delapan arah, dipilih acak dengan bobot konteks supaya
// tidak bisa ditebak (keputusan Farrez 4 Des 2026; cara tiap benda bergerak ditulis di desain/izubot-transisi/gerak.md).
// Semuanya fungsi murni waktu (detik sejak transisi mulai), jadi bisa dites di Node, dipotret per bingkai, dan
// dipakai sama persis di papan perbandingan.
//
// Koordinat: viewBox tokoh (-10..110). Peluncur 44 px di pojok kanan bawah kotak Izubot 132 px, jadi di koordinat
// tokoh pusatnya (90, 90) dengan jari-jari 20. Telapak Izubot di (50, 92), pusat badan sekitar (50, 52).
//
// transisi(arah, fase, u, opsi) mengembalikan:
//   ubah   : penyesuaian pose {dx, dy, miring} ditambah, {sx, sy, alpha} dikali, {tKa, tKi, mulut, mata} ditimpa
//   defs   : <defs> mask, clipPath, gradasi (id memakai opsi.id supaya beberapa Izubot di satu halaman tidak bentrok)
//   bungkus: atribut <g> pembungkus tokoh (mask atau clip-path), "" bila tidak ada
//   bawah, atas: lapisan di belakang dan di depan tokoh (peluncur tiruan, portal, kapur, debu, per, cakram)
//   selesai: true setelah durasi lewat

import { acak } from "./gambar.js";

const PUSAT = [90, 90];
const JARI = 20;
const KAKI = [50, 92];
const BADAN = [50, 52];

const r1 = (n) => Math.round(n * 10) / 10;
const f2 = (n) => n.toFixed(2);
const jepit = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const lerp = (a, b, t) => a + (b - a) * t;
const tahap = (u, a, b) => jepit((u - a) / (b - a));
const halus = (t) => t * t * (3 - 2 * t);
const keluarKubik = (t) => 1 - (1 - t) ** 3;
const masukKubik = (t) => t * t * t;
const masukKeluar = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// Pegas teredam yang dianalisis (bukan disimulasikan): 0 saat t = 0, menuju 1 dengan overshoot. zeta < 1 memantul.
export function pegasT(t, zeta = 0.42, omega = 16) {
  if (t <= 0) return 0;
  const wd = omega * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * omega * t) * (Math.cos(wd * t) + ((zeta * omega) / wd) * Math.sin(wd * t));
}

// Goyang teredam di sekitar 0 (peluncur berdenyut "boing", badan mendarat).
const goyang = (t, amp, frek = 18, redam = 7) => (t <= 0 ? 0 : amp * Math.exp(-redam * t) * Math.sin(frek * t));

// Titik pada bezier kuadrat dan arah singgungnya (derajat).
function bezier(a, k, b, t) {
  const x = (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * k[0] + t * t * b[0];
  const y = (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * k[1] + t * t * b[1];
  const tx = 2 * (1 - t) * (k[0] - a[0]) + 2 * t * (b[0] - k[0]);
  const ty = 2 * (1 - t) * (k[1] - a[1]) + 2 * t * (b[1] - k[1]);
  return { x, y, sudut: (Math.atan2(ty, tx) * 180) / Math.PI };
}

// Geser tokoh supaya pusat badannya di (x, y) dengan skala s. Tokoh diskalakan dengan tumpu di telapak (50, 92).
const pusatBadanKe = (x, y, s) => ({ dx: x - KAKI[0], dy: y - KAKI[1] + (KAKI[1] - BADAN[1]) * s, sx: s, sy: s });

// ---------- benda bersama ----------

// Peluncur tiruan di dalam SVG: lingkaran, antena, kepala kotak, mata, senyum. Sama dengan IkonIzubot di Izubot.jsx,
// diskalakan dari kotak 32. gepeng: [sx, sy] dengan tumpu di dasar lingkaran.
export function peluncur({ cx = PUSAT[0], cy = PUSAT[1], r = JARI, warna, latar, garis, gepeng = [1, 1], putar = 0, mata = "buka", alpha = 1, gambarGaris = 1, muka = 1, cahaya = 0 }) {
  if (alpha <= 0.001) return "";
  const s = (r * 2 * 0.67) / 32;
  const ox = cx - 16 * s;
  const oy = cy - 16 * s;
  const p = (x, y) => `${r1(ox + x * s)} ${r1(oy + y * s)}`;
  const tumpu = `translate(${r1(cx)} ${r1(cy + r)}) rotate(${r1(putar)}) scale(${gepeng[0].toFixed(3)} ${gepeng[1].toFixed(3)}) translate(${r1(-cx)} ${r1(-cy - r)})`;
  const sw = (n) => r1(n * s);
  const yMata = oy + (mata === "atas" ? 15 : 16.4) * s;
  const mataS =
    mata === "pejam"
      ? `<path d="M${p(10.6, 16.4)} L${p(14.2, 16.4)} M${p(17.8, 16.4)} L${p(21.4, 16.4)}" stroke="${warna}" stroke-width="${sw(1.6)}" stroke-linecap="round"/>`
      : `<circle cx="${r1(ox + 12.4 * s)}" cy="${r1(yMata)}" r="${sw(1.7)}" fill="${warna}"/><circle cx="${r1(ox + 19.6 * s)}" cy="${r1(yMata)}" r="${sw(1.7)}" fill="${warna}"/>`;
  const dash = gambarGaris < 1 ? ` pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${(1 - gambarGaris).toFixed(3)}"` : "";
  const opMuka = jepit(gambarGaris * 1.4 - 0.4) * muka;
  return (
    `<g transform="${tumpu}" opacity="${f2(alpha)}">` +
    (cahaya > 0 ? `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r + 6 * cahaya)}" fill="none" stroke="${warna}" stroke-width="${r1(3 * cahaya)}" opacity="${f2(0.35 * cahaya)}"/>` : "") +
    `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="${latar}" stroke="${gambarGaris < 1 ? warna : garis}" stroke-width="${gambarGaris < 1 ? 1.6 : 1}"${dash}/>` +
    (opMuka > 0.01
      ? `<g opacity="${f2(opMuka)}">` +
        `<path d="M${p(16, 8.5)} L${p(16, 4.5)}" stroke="${warna}" stroke-width="${sw(1.8)}" stroke-linecap="round"/>` +
        `<circle cx="${r1(ox + 16 * s)}" cy="${r1(oy + 3.6 * s)}" r="${sw(1.6)}" fill="none" stroke="${warna}" stroke-width="${sw(1.5)}"/>` +
        `<rect x="${r1(ox + 5.5 * s)}" y="${r1(oy + 8.5 * s)}" width="${sw(21)}" height="${sw(19)}" rx="${sw(5)}" fill="none" stroke="${warna}" stroke-width="${sw(2)}"/>` +
        mataS +
        `<path d="M${p(12.6, 21)} Q${p(16, 23.6)} ${p(19.4, 21)}" fill="none" stroke="${warna}" stroke-width="${sw(1.6)}" stroke-linecap="round"/></g>`
      : "") +
    `</g>`
  );
}

// Arsiran kapur zig-zag yang menutup sebuah kotak dari atas ke bawah. pada(f) = titik di f (0..1) sepanjang garis.
function arsiran({ x0 = -8, x1 = 108, y0 = -6, y1 = 106, baris = 9, benih = 11 } = {}) {
  const r = acak(benih);
  const titik = [];
  for (let i = 0; i <= baris; i++) {
    const y = y0 + (i / baris) * (y1 - y0);
    const kiri = i % 2 === 0;
    titik.push([kiri ? x0 + r() * 6 : x1 - r() * 6, y + (r() - 0.5) * 4]);
    titik.push([kiri ? x1 - r() * 6 : x0 + r() * 6, y + ((y1 - y0) / baris) * 0.55 + (r() - 0.5) * 4]);
  }
  let panjang = 0;
  const kumulatif = [0];
  for (let i = 1; i < titik.length; i++) {
    panjang += Math.hypot(titik[i][0] - titik[i - 1][0], titik[i][1] - titik[i - 1][1]);
    kumulatif.push(panjang);
  }
  const d = "M" + titik.map((t) => `${r1(t[0])} ${r1(t[1])}`).join(" L");
  const pada = (f) => {
    const L = jepit(f) * panjang;
    let i = 1;
    while (i < kumulatif.length - 1 && kumulatif[i] < L) i++;
    const a = titik[i - 1];
    const b = titik[i];
    const t = (L - kumulatif[i - 1]) / (kumulatif[i] - kumulatif[i - 1] || 1);
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  };
  return { d, pada };
}
const ARSIRAN = arsiran();
const ARSIRAN_PORTAL = arsiran({ x0: 14, x1: 86, y0: 8, y1: 96, baris: 8, benih: 23 });

function kapurBatang(x, y, miring, warna) {
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(miring)})"><rect x="-2.2" y="-13" width="4.4" height="13" rx="1.6" fill="${warna}" opacity="0.95"/><rect x="-2.2" y="-13" width="4.4" height="4" rx="1.4" fill="#e0574b"/></g>`;
}
function penghapus(x, y, miring, warna) {
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(miring)})"><rect x="-9" y="-6" width="18" height="10" rx="2.4" fill="#c99a5b" stroke="${warna}" stroke-width="1.2"/><rect x="-9" y="1.6" width="18" height="2.6" rx="1" fill="${warna}" opacity="0.55"/></g>`;
}

// Debu kapur: butir lahir di sepanjang lintasan lahirDi(0..1), melayang, jatuh, memudar. Deterministik dari benih.
function debu(lahirDi, u, warna, { jumlah = 14, benih = 5, umur = 0.55, sebar = 6, naik = false } = {}) {
  if (u <= 0) return "";
  const r = acak(benih);
  let s = "";
  for (let i = 0; i < jumlah; i++) {
    const t0 = (i / jumlah) * 0.9;
    const [x0, y0] = lahirDi(t0);
    const vx = (r() - 0.5) * sebar * 2;
    const vy = naik ? -(6 + r() * 14) : 4 + r() * 10;
    const ukuran = 0.6 + r() * 1.1;
    const umurIni = u - t0 * umur * 1.4;
    if (umurIni <= 0 || umurIni > umur) continue;
    const k = umurIni / umur;
    s += `<circle cx="${r1(x0 + vx * k)}" cy="${r1(y0 + vy * k + (naik ? 0 : 10 * k * k))}" r="${r1(ukuran * (1 - k * 0.5))}" fill="${warna}" opacity="${f2(0.75 * (1 - k))}"/>`;
  }
  return s;
}

function per(x1, y1, x2, y2, warna, n = 7) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L;
  const ny = dx / L;
  const lebar = jepit(9 - L * 0.08, 3, 9);
  let d = `M${r1(x1)} ${r1(y1)}`;
  for (let i = 1; i < n * 2; i++) {
    const t = i / (n * 2);
    const sisi = i % 2 ? 1 : -1;
    d += ` L${r1(x1 + dx * t + nx * lebar * sisi)} ${r1(y1 + dy * t + ny * lebar * sisi)}`;
  }
  d += ` L${r1(x2)} ${r1(y2)}`;
  return `<path d="${d}" fill="none" stroke="${warna}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
}

// Portal kapur: elips digambar sebagian (dari puncak searah jarum jam), dengan cahaya di dalamnya.
const PORTAL = { cx: 50, cy: 52, rx: 38, ry: 46 };
function titikElips(e, f) {
  const a = -Math.PI / 2 + f * Math.PI * 2;
  return [e.cx + Math.cos(a) * e.rx, e.cy + Math.sin(a) * e.ry];
}
function jalurElips(e) {
  // mulai di puncak, searah jarum jam (dua busur)
  return `M${r1(e.cx)} ${r1(e.cy - e.ry)} A${r1(e.rx)} ${r1(e.ry)} 0 1 1 ${r1(e.cx)} ${r1(e.cy + e.ry)} A${r1(e.rx)} ${r1(e.ry)} 0 1 1 ${r1(e.cx)} ${r1(e.cy - e.ry)}`;
}
// dari, sampai: bagian garis yang terlihat (0..1). cahaya: 0..1.
function portal(e, { dari = 0, sampai = 1, cahaya = 0, warna, latar, id }) {
  let s = "";
  if (cahaya > 0.01) {
    s += `<ellipse cx="${r1(e.cx)}" cy="${r1(e.cy)}" rx="${r1(e.rx)}" ry="${r1(e.ry)}" fill="url(#${id}-cahaya)" opacity="${f2(cahaya)}"/>`;
    s += `<ellipse cx="${r1(e.cx)}" cy="${r1(e.cy)}" rx="${r1(e.rx * 0.82)}" ry="${r1(e.ry * 0.86)}" fill="${latar}" opacity="${f2(cahaya * 0.55)}"/>`;
  }
  const panjang = sampai - dari;
  if (panjang > 0.002) {
    const dash = `pathLength="1" stroke-dasharray="0 ${dari.toFixed(3)} ${panjang.toFixed(3)} 2"`;
    s += `<path d="${jalurElips(e)}" ${dash} fill="none" stroke="${warna}" stroke-width="2.6" stroke-linecap="round" opacity=".95"/>`;
    s += `<path d="${jalurElips({ ...e, rx: e.rx + 2.5, ry: e.ry + 2.5 })}" ${dash} fill="none" stroke="${warna}" stroke-width="1" stroke-linecap="round" opacity=".45"/>`;
  }
  return s;
}
const gradasiCahaya = (id, warna) =>
  `<radialGradient id="${id}-cahaya"><stop offset="0" stop-color="${warna}" stop-opacity=".55"/><stop offset=".7" stop-color="${warna}" stop-opacity=".12"/><stop offset="1" stop-color="${warna}" stop-opacity="0"/></radialGradient>`;

// Gelembung sabun: lingkaran tipis, kilau di kiri atas, sedikit pelangi di tepi.
function gelembung(cx, cy, r, warna, alpha = 1) {
  if (r < 0.5 || alpha <= 0.01) return "";
  return (
    `<g opacity="${f2(alpha)}">` +
    `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="${warna}" fill-opacity=".06" stroke="${warna}" stroke-width="1.6" stroke-opacity=".8"/>` +
    `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r - 1.6)}" fill="none" stroke="#7fd1e8" stroke-width="1" stroke-opacity=".35" stroke-dasharray="${r1(r * 0.9)} ${r1(r * 1.6)}"/>` +
    `<path d="M${r1(cx - r * 0.62)} ${r1(cy - r * 0.2)} A${r1(r * 0.66)} ${r1(r * 0.66)} 0 0 1 ${r1(cx - r * 0.2)} ${r1(cy - r * 0.62)}" fill="none" stroke="${warna}" stroke-width="2" stroke-linecap="round" stroke-opacity=".85"/>` +
    `<circle cx="${r1(cx - r * 0.5)} " cy="${r1(cy - r * 0.52)}" r="${r1(Math.max(0.8, r * 0.05))}" fill="${warna}"/>` +
    `</g>`
  );
}
function pecahan(cx, cy, r, u, warna) {
  if (u <= 0 || u > 0.4) return "";
  const k = u / 0.4;
  let s = "";
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    const jarak = r * (1 + k * 0.7);
    s += `<circle cx="${r1(cx + Math.cos(a) * jarak)}" cy="${r1(cy + Math.sin(a) * jarak + 14 * k * k)}" r="${r1(1.6 * (1 - k))}" fill="${warna}" opacity="${f2(1 - k)}"/>`;
    if (k < 0.45) {
      const a0 = r * 0.92;
      const a1 = r * (1.08 + k * 0.5);
      s += `<path d="M${r1(cx + Math.cos(a + 0.31) * a0)} ${r1(cy + Math.sin(a + 0.31) * a0)} L${r1(cx + Math.cos(a + 0.31) * a1)} ${r1(cy + Math.sin(a + 0.31) * a1)}" stroke="${warna}" stroke-width="1.4" stroke-linecap="round" opacity="${f2(1 - k / 0.45)}"/>`;
    }
  }
  return s;
}

// Cakram selancar: elips pipih dengan tepi tebal dan kilau, miring sesuai belokan.
function cakram(x, y, miring, warna, latar, alpha = 1, pipih = 0.24, skala = 1) {
  if (alpha <= 0.01) return "";
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(miring)})${skala === 1 ? "" : ` scale(${f2(skala)})`}" opacity="${f2(alpha)}"><ellipse cx="0" cy="0" rx="22" ry="${r1(22 * pipih)}" fill="${latar}" stroke="${warna}" stroke-width="2.2"/><path d="M-14 ${r1(-22 * pipih * 0.35)} Q0 ${r1(-22 * pipih * 0.8)} 14 ${r1(-22 * pipih * 0.35)}" fill="none" stroke="${warna}" stroke-width="1.2" opacity=".6"/></g>`;
}
function jejak(titik, warna) {
  let s = "";
  for (let i = 1; i < titik.length; i++) {
    const a = titik[i - 1];
    const b = titik[i];
    s += `<path d="M${r1(a[0])} ${r1(a[1])} L${r1(b[0])} ${r1(b[1])}" stroke="${warna}" stroke-width="${r1(0.6 + i * 0.5)}" stroke-linecap="round" opacity="${f2(0.15 + i * 0.12)}"/>`;
  }
  return s;
}

// Baling-baling di ujung antena (ikut geser dan miring badan). sudut: putaran baling-baling (derajat).
function baling(ubah, sudut, warna, alpha = 1) {
  if (alpha <= 0.01) return "";
  const lebar = Math.cos((sudut * Math.PI) / 180);
  const tf = `translate(${r1(ubah.dx ?? 0)} ${r1(ubah.dy ?? 0)}) rotate(${r1(ubah.miring ?? 0)} 50 55)`;
  return `<g transform="${tf}" opacity="${f2(alpha)}"><path d="M50 10.5 L50 6.5" stroke="${warna}" stroke-width="2" stroke-linecap="round"/><ellipse cx="${r1(50 - 9 * lebar)}" cy="6" rx="${r1(Math.abs(9 * lebar) + 0.6)}" ry="1.8" fill="${warna}" opacity=".9"/><ellipse cx="${r1(50 + 9 * lebar)}" cy="6" rx="${r1(Math.abs(9 * lebar) + 0.6)}" ry="1.8" fill="${warna}" opacity=".55"/><circle cx="50" cy="6" r="1.6" fill="${warna}"/></g>`;
}

// Berkas cahaya tegak dari lantai ke atas (teleport).
function berkas(x, lebar, warna, id, alpha = 1) {
  if (lebar < 0.3 || alpha <= 0.01) return "";
  return `<rect x="${r1(x - lebar / 2)}" y="-60" width="${r1(lebar)}" height="157" fill="url(#${id}-berkas)" opacity="${f2(alpha)}"/><path d="M${r1(x - lebar / 2)} 96 L${r1(x - lebar / 2)} -60 M${r1(x + lebar / 2)} 96 L${r1(x + lebar / 2)} -60" stroke="${warna}" stroke-width=".8" opacity="${f2(alpha * 0.5)}"/>`;
}
const gradasiBerkas = (id, warna) =>
  `<linearGradient id="${id}-berkas" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${warna}" stop-opacity="0"/><stop offset=".5" stop-color="${warna}" stop-opacity=".45"/><stop offset="1" stop-color="${warna}" stop-opacity="0"/></linearGradient>`;
// Mask garis-garis mendatar: tiap garis menebal dari tengah garis ke luar; k 0..1.
function maskGaris(id, k) {
  let s = `<mask id="${id}" maskUnits="userSpaceOnUse" x="-30" y="-30" width="160" height="160">`;
  for (let i = 0; i < 14; i++) {
    const tengah = -4 + i * 8;
    const jarak = Math.abs(i - 6.5) / 6.5; // garis tengah lebih dulu
    const kk = tahap(k, jarak * 0.35, jarak * 0.35 + 0.65);
    const tebal = 8 * halus(kk);
    if (tebal > 0.05) s += `<rect x="-30" y="${r1(tengah - tebal / 2)}" width="160" height="${r1(tebal + 0.3)}" fill="#fff"/>`;
  }
  return s + `</mask>`;
}

// ---------- arah ----------

const VARIAN = {};

// Portal kapur (ala dunia papan tulis): peluncur jadi portal, Izubot keluar, lalu tangannya menghapus portal.
VARIAN.portal = {
  durasi: { keluar: 2.0, masuk: 1.8 },
  keluar(u, o) {
    const { warna, id } = o;
    const gambar = keluarKubik(tahap(u, 0.08, 0.55));
    const ujung = titikElips(PORTAL, gambar);
    const cahaya = halus(tahap(u, 0.35, 0.7)) * (1 - halus(tahap(u, 1.45, 1.95)));
    const arsir = keluarKubik(tahap(u, 0.5, 1.05));
    const langkah = u - 1.05;
    const s = langkah > 0 ? lerp(0.86, 1, jepit(pegasT(langkah, 0.45, 15), 0, 1.15)) : 0.86;
    const hapus = halus(tahap(u, 1.35, 1.92));
    const tangan = titikElips(PORTAL, hapus);
    const ubah = { ...pusatBadanKe(50, 52 - (langkah > 0 ? Math.sin(tahap(langkah, 0, 0.3) * Math.PI) * 5 : 0), s), alpha: u < 0.5 ? 0 : 1 };
    if (hapus > 0 && hapus < 1) ubah.tKa = { x: tangan[0] - ubah.dx, y: tangan[1] - ubah.dy };
    const masihArsir = arsir < 1;
    return {
      ubah,
      defs:
        `<defs>${gradasiCahaya(id, warna)}` +
        (masihArsir
          ? `<clipPath id="${id}-klip"><ellipse cx="${PORTAL.cx}" cy="${PORTAL.cy}" rx="${PORTAL.rx}" ry="${PORTAL.ry}"/></clipPath><mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="140" height="140"><g clip-path="url(#${id}-klip)"><path d="${ARSIRAN_PORTAL.d}" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${(1 - arsir).toFixed(3)}" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/></g></mask>`
          : "") +
        `</defs>`,
      bungkus: masihArsir ? `mask="url(#${id})"` : "",
      bawah:
        peluncur({ ...o, alpha: 1 - halus(tahap(u, 0, 0.22)), gepeng: [1 - halus(tahap(u, 0, 0.22)) * 0.5, 1 - halus(tahap(u, 0, 0.22)) * 0.5], mata: "atas" }) +
        portal(PORTAL, { dari: hapus, sampai: gambar, cahaya, ...o }),
      atas:
        (u > 0.06 && u < 0.58 ? kapurBatang(ujung[0], ujung[1], 25 + gambar * 300, warna) : "") +
        (masihArsir && u > 0.5 ? kapurBatang(...ARSIRAN_PORTAL.pada(arsir), 20 + Math.sin(arsir * 25) * 22, warna) : "") +
        debu((f) => titikElips(PORTAL, keluarKubik(tahap(0.08 + f * 0.47, 0.08, 0.55))), u - 0.08, warna, { jumlah: 12, benih: 21 }) +
        debu((f) => titikElips(PORTAL, halus(tahap(1.35 + f * 0.57, 1.35, 1.92))), u - 1.35, warna, { jumlah: 14, benih: 31, sebar: 8 }),
    };
  },
  masuk(u, o) {
    const { warna, id } = o;
    const e = { ...PORTAL };
    const gambar = halus(tahap(u, 0.05, 0.62));
    const tangan = titikElips(e, gambar);
    const cahaya = halus(tahap(u, 0.5, 0.75));
    const tenggelam = masukKubik(tahap(u, 0.75, 1.12));
    // portal menyusut dan meluncur ke pojok jadi peluncur
    const pindah = masukKeluar(tahap(u, 1.08, 1.55));
    const ep = { cx: lerp(e.cx, o.pusat[0], pindah), cy: lerp(e.cy, o.pusat[1], pindah), rx: lerp(e.rx, o.jari, pindah), ry: lerp(e.ry, o.jari, pindah) };
    const s = lerp(1, 0.05, tenggelam);
    const ubah = { ...pusatBadanKe(50, 52, s), miring: tenggelam * 160, alpha: 1 - halus(tahap(u, 1.0, 1.12)) };
    if (gambar > 0 && gambar < 1) ubah.tKa = { x: tangan[0], y: tangan[1] };
    const jadi = halus(tahap(u, 1.45, 1.75));
    return {
      ubah,
      defs: `<defs>${gradasiCahaya(id, warna)}<clipPath id="${id}"><ellipse cx="${r1(ep.cx)}" cy="${r1(ep.cy)}" rx="${r1(ep.rx)}" ry="${r1(ep.ry)}"/></clipPath></defs>`,
      bungkus: u > 0.75 ? `clip-path="url(#${id})"` : "",
      bawah: (jadi < 1 ? portal(ep, { dari: 0, sampai: gambar, cahaya: cahaya * (1 - jadi) * (1 + goyang(u - 1.0, 0.5, 20, 6)), ...o }) : "") + peluncur({ ...o, alpha: jadi, cahaya: 1 - tahap(u, 1.55, 1.8) }),
      atas:
        (gambar > 0.02 && gambar < 1 ? "" : "") +
        debu((f) => titikElips(e, halus(tahap(0.05 + f * 0.57, 0.05, 0.62))), u - 0.05, warna, { jumlah: 10, benih: 41 }) +
        debu((f) => [ep.cx + (f - 0.5) * 20, ep.cy], u - 1.0, warna, { jumlah: 8, benih: 43, naik: true, umur: 0.45 }),
    };
  },
};

// Kapur mengarsir lalu penghapus menyapu.
VARIAN.arsir = {
  durasi: { keluar: 1.05, masuk: 0.95 },
  keluar(u, o) {
    const { warna, id } = o;
    const gores = keluarKubik(tahap(u, 0.12, 0.8));
    const [tx, ty] = ARSIRAN.pada(gores);
    const selesaiGores = tahap(u, 0.78, 0.92);
    return {
      ubah: { sy: 1 + goyang(u - 0.8, 0.06, 20, 9), sx: 1 - goyang(u - 0.8, 0.05, 20, 9) },
      defs:
        selesaiGores >= 1
          ? ""
          : `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="140" height="140"><rect x="-20" y="-20" width="140" height="140" fill="#fff" opacity="${f2(selesaiGores)}"/><path d="${ARSIRAN.d}" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${(1 - gores).toFixed(3)}" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/></mask></defs>`,
      bungkus: selesaiGores >= 1 ? "" : `mask="url(#${id})"`,
      bawah: peluncur({ ...o, alpha: 1 - halus(tahap(u, 0, 0.25)), gepeng: [1 + goyang(u, 0.12), 1 - goyang(u, 0.12)], mata: u < 0.14 ? "atas" : "pejam" }),
      atas:
        (u < 0.85 ? kapurBatang(tx, ty, 20 + Math.sin(gores * 9 * Math.PI) * 25, warna) : "") +
        debu((f) => ARSIRAN.pada(keluarKubik(tahap(0.12 + f * 0.68, 0.12, 0.8))), u - 0.12, warna, { jumlah: 18 }),
    };
  },
  masuk(u, o) {
    const { warna, id } = o;
    const sapu = halus(tahap(u, 0.05, 0.62));
    const [tx, ty] = ARSIRAN.pada(sapu);
    const gambarUlang = keluarKubik(tahap(u, 0.5, 0.88));
    return {
      ubah: { sy: 1 - goyang(u, 0.08, 26, 10), sx: 1 + goyang(u, 0.06, 26, 10) },
      defs: `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="140" height="140"><rect x="-20" y="-20" width="140" height="140" fill="#fff"/><path d="${ARSIRAN.d}" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${(1 - sapu).toFixed(3)}" fill="none" stroke="#000" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/></mask></defs>`,
      bungkus: `mask="url(#${id})"`,
      bawah: gambarUlang > 0 ? peluncur({ ...o, gambarGaris: gambarUlang, gepeng: [1 + goyang(u - 0.9, 0.1), 1 - goyang(u - 0.9, 0.1)] }) : "",
      atas:
        (u < 0.66 ? penghapus(tx, ty, Math.sin(sapu * 9 * Math.PI) * 18, warna) : "") +
        debu((f) => ARSIRAN.pada(halus(tahap(0.05 + f * 0.57, 0.05, 0.62))), u - 0.05, warna, { jumlah: 22, benih: 9, umur: 0.7, sebar: 9 }),
    };
  },
};

// Dilontarkan per dari peluncur, ditarik per kembali.
const atasPeluncur = (o) => [o.pusat[0], o.pusat[1] - o.jari + 2];
VARIAN.pegas = {
  durasi: { keluar: 1.1, masuk: 0.9 },
  keluar(u, o) {
    const { warna } = o;
    const ATAS_PELUNCUR = atasPeluncur(o);
    const ancang = halus(tahap(u, 0, 0.14));
    const t = u - 0.14;
    const p = jepit(pegasT(t, 0.45, 13), -0.2, 1.3);
    const skala = jepit(pegasT(t, 0.38, 15), 0.05, 1.25);
    const dx = (ATAS_PELUNCUR[0] - KAKI[0]) * (1 - p);
    const dy = (ATAS_PELUNCUR[1] - KAKI[1]) * (1 - p) - Math.sin(jepit(t / 0.45) * Math.PI) * 18;
    const regang = t > 0 ? jepit(1 - t / 0.22) : 0;
    const coil = jepit(1 - tahap(u, 0.32, 0.62));
    const ujung = [lerp(ATAS_PELUNCUR[0], KAKI[0] + dx, coil), lerp(ATAS_PELUNCUR[1], KAKI[1] + dy, coil)];
    const gepeng = u < 0.14 ? [1 + ancang * 0.18, 1 - ancang * 0.28] : [1 + goyang(t, 0.22, 20, 6), 1 - goyang(t, 0.3, 20, 6)];
    return {
      ubah: t <= 0 ? { alpha: 0 } : { dx, dy, sx: skala * (1 - regang * 0.25), sy: skala * (1 + regang * 0.35), alpha: jepit(t / 0.06) },
      defs: "",
      bungkus: "",
      bawah: peluncur({ ...o, gepeng, mata: u < 0.14 ? "pejam" : "atas", alpha: 1 - halus(tahap(u, 0.55, 0.85)) }) + (t > 0 && coil > 0.02 ? per(ATAS_PELUNCUR[0], ATAS_PELUNCUR[1], ujung[0], ujung[1], warna) : ""),
      atas: t > 0 ? debu((f) => [ATAS_PELUNCUR[0] + (f - 0.5) * 10, ATAS_PELUNCUR[1]], t, warna, { jumlah: 8, benih: 3, umur: 0.45 }) : "",
    };
  },
  masuk(u, o) {
    const { warna } = o;
    const ATAS_PELUNCUR = atasPeluncur(o);
    const jongkok = halus(tahap(u, 0, 0.16));
    const tembak = keluarKubik(tahap(u, 0.12, 0.28));
    const tarik = masukKubik(tahap(u, 0.3, 0.62));
    const dx = (ATAS_PELUNCUR[0] - KAKI[0]) * tarik;
    const dy = (ATAS_PELUNCUR[1] - KAKI[1]) * tarik;
    const ujung = [lerp(ATAS_PELUNCUR[0], KAKI[0] + dx, tembak), lerp(ATAS_PELUNCUR[1], KAKI[1] + dy, tembak)];
    const skala = lerp(1, 0.06, tarik);
    const regangan = Math.sin(tarik * Math.PI) * 0.45;
    const muncul = halus(tahap(u, 0.08, 0.3));
    const boing = u - 0.62;
    return {
      ubah: tarik >= 1 ? { alpha: 0 } : { dx, dy, sx: skala * (1 + jongkok * 0.12 - regangan * 0.4), sy: skala * (1 - jongkok * 0.18 + regangan), alpha: 1 - halus(tahap(u, 0.56, 0.62)) },
      defs: "",
      bungkus: "",
      bawah:
        peluncur({ ...o, alpha: muncul, mata: boing > 0 ? "buka" : "atas", gepeng: [1 + goyang(boing, 0.25, 22, 7), 1 - goyang(boing, 0.3, 22, 7)], putar: goyang(boing, 10, 15, 6) }) +
        (tembak > 0 && tarik < 1 ? per(ATAS_PELUNCUR[0], ATAS_PELUNCUR[1], ujung[0], ujung[1], warna) : ""),
      atas: boing > 0 ? debu((f) => [o.pusat[0] + Math.cos(f * 6.28) * 14, o.pusat[1] - 12 + Math.sin(f * 6.28) * 4], boing, warna, { jumlah: 10, benih: 4, umur: 0.4, sebar: 8 }) : "",
    };
  },
};

// Gelembung: peluncur mengembang jadi gelembung berisi Izubot lalu pecah; masuk = meniup gelembung dan melayang pulang.
VARIAN.gelembung = {
  durasi: { keluar: 1.4, masuk: 1.35 },
  keluar(u, o) {
    const { warna } = o;
    const naik = halus(tahap(u, 0.08, 0.72));
    const r = lerp(o.jari, 42, jepit(pegasT(u - 0.08, 0.5, 9), 0, 1.1));
    const goyX = Math.sin(u * 7) * 3 * naik;
    const cx = lerp(o.pusat[0], 50, naik) + goyX;
    const cy = lerp(o.pusat[1], 50, naik) + Math.cos(u * 5) * 2 * naik;
    const pecah = u - 0.78;
    const s = pecah > 0 ? lerp(0.62, 1, jepit(pegasT(pecah, 0.4, 16), 0, 1.15)) : lerp(0.3, 0.62, halus(tahap(u, 0.1, 0.7)));
    const jatuh = pecah > 0 ? Math.min(1, (pecah / 0.22) ** 2) : 0;
    const posisi = pecah > 0 ? pusatBadanKe(lerp(cx, 50, jatuh), lerp(cy, 52, jatuh), s) : pusatBadanKe(cx, cy + 3, s);
    const mendarat = u - 1.0;
    return {
      ubah: { ...posisi, sy: posisi.sy * (1 - goyang(mendarat, 0.12, 22, 8)), sx: posisi.sx * (1 + goyang(mendarat, 0.1, 22, 8)), alpha: jepit((u - 0.12) / 0.15), mata: pecah > 0 && pecah < 0.25 ? "buka" : u < 0.78 ? "pejam" : undefined },
      defs: "",
      bungkus: "",
      bawah: peluncur({ ...o, cx, cy, r: Math.min(r, o.jari + 2), alpha: 1 - halus(tahap(u, 0.05, 0.3)), muka: 1 - tahap(u, 0.05, 0.2) }),
      atas: (pecah <= 0 ? gelembung(cx, cy, r, warna, halus(tahap(u, 0.04, 0.2))) : "") + pecahan(cx, cy, r, pecah, warna),
    };
  },
  masuk(u, o) {
    const { warna } = o;
    const tiup = keluarKubik(tahap(u, 0.08, 0.4));
    const pulang = masukKeluar(tahap(u, 0.55, 1.1));
    const r = lerp(lerp(2, 44, tiup), o.jari, pulang);
    const mulut = [50, 60];
    const cx = lerp(lerp(mulut[0], 50, tiup), o.pusat[0], pulang) + Math.sin(u * 6) * 2.5 * (1 - pulang);
    const cy = lerp(lerp(mulut[1], 50, tiup), o.pusat[1], pulang) - Math.sin(tahap(u, 0.35, 0.6) * Math.PI) * 6;
    const s = lerp(lerp(1, 0.66, halus(tahap(u, 0.35, 0.55))), 0.22, pulang);
    const ubah = u < 0.35 ? { mulut: "o", mata: "pejam" } : { ...pusatBadanKe(cx, cy + 2, s), mata: "pejam", alpha: 1 - halus(tahap(u, 0.95, 1.1)) };
    if (u < 0.35) Object.assign(ubah, { sy: 1 + tiup * 0.04 });
    const jadi = halus(tahap(u, 1.02, 1.3));
    return {
      ubah,
      defs: "",
      bungkus: "",
      bawah: peluncur({ ...o, alpha: jadi, gepeng: [1 + goyang(u - 1.1, 0.14, 22, 8), 1 - goyang(u - 1.1, 0.14, 22, 8)] }),
      atas: gelembung(cx, cy, r, warna, 1 - jadi),
    };
  },
};

// Papan selancar: lingkaran peluncur jadi cakram yang dinaiki Izubot.
const DATANG = { a: [-170, -70], k: [-10, 120], b: [50, 97] };
const PERGI = { a: [50, 97], k: [150, 70], b: [-170, -90] };
VARIAN.selancar = {
  durasi: { keluar: 1.7, masuk: 1.5 },
  keluar(u, o) {
    const { warna, latar } = o;
    const pipih = lerp(1, 0.24, halus(tahap(u, 0, 0.18)));
    const terbang = masukKubik(tahap(u, 0.16, 0.45));
    const datang = keluarKubik(tahap(u, 0.45, 1.15));
    const titik = bezier(DATANG.a, DATANG.k, DATANG.b, datang);
    const miring = jepit((titik.sudut - (datang < 1 ? 0 : 0)) * 0.35, -28, 28) * (1 - tahap(datang, 0.85, 1));
    const turun = tahap(u, 1.2, 1.5);
    // datang dari kejauhan: membesar dan menebal di atas papan, kebalikan selancar masuk
    const dekat = lerp(0.4, 1, halus(tahap(u, 0.45, 0.85)));
    const lompat = Math.sin(turun * Math.PI) * 9;
    const cakramPergi = halus(tahap(u, 1.3, 1.65));
    const posisiCakram = u < 0.45 ? [lerp(o.pusat[0], DATANG.a[0], terbang), lerp(o.pusat[1] + o.jari * (1 - pipih), DATANG.a[1] + 4, terbang)] : [titik.x + cakramPergi * 30, titik.y + 4];
    const jejakTitik = u > 0.45 && datang < 1 ? [0.18, 0.12, 0.06, 0].map((d) => bezier(DATANG.a, DATANG.k, DATANG.b, jepit(datang - d))).map((p) => [p.x - 18, p.y + 5]) : [];
    return {
      ubah: u < 0.45 ? { alpha: 0 } : { dx: titik.x - KAKI[0], dy: lerp(titik.y - 4 - KAKI[1], 0, turun) - lompat, miring: miring + goyang(u - 1.15, 4, 14, 5), sx: dekat, sy: dekat * (1 - goyang(u - 1.5, 0.1, 22, 8)), alpha: halus(tahap(u, 0.45, 0.6)) },
      defs: "",
      bungkus: "",
      bawah: (u < 0.18 ? peluncur({ ...o, garis: u > 0.02 ? warna : o.garis, cahaya: tahap(u, 0.02, 0.12), gepeng: [1, pipih], muka: 1 - tahap(u, 0, 0.12) }) : "") + (jejakTitik.length ? jejak(jejakTitik, warna) : ""),
      atas: u >= 0.18 ? cakram(posisiCakram[0], posisiCakram[1], lerp(-20, miring, halus(tahap(u, 0.45, 0.56))), warna, latar, 1 - cakramPergi, 0.24, u < 0.45 ? lerp(1, 0.4, terbang) : dekat) : "",
    };
  },
  masuk(u, o) {
    const { warna, latar } = o;
    const datang = keluarKubik(tahap(u, 0, 0.32));
    const naik = tahap(u, 0.2, 0.45);
    const lompat = Math.sin(naik * Math.PI) * 10;
    const pergi = masukKubik(tahap(u, 0.45, 1.05));
    const titik = bezier(PERGI.a, PERGI.k, PERGI.b, pergi);
    const miring = jepit(titik.sudut * 0.3, -28, 28) * tahap(pergi, 0, 0.2);
    const posCakram = u < 0.45 ? [lerp(o.pusat[0], 50, datang), lerp(o.pusat[1] + 8, 97, datang)] : [titik.x, titik.y];
    const jejakTitik = pergi > 0 && pergi < 1 ? [0.16, 0.1, 0.05, 0].map((d) => bezier(PERGI.a, PERGI.k, PERGI.b, jepit(pergi - d))).map((p) => [p.x + 16, p.y + 4]) : [];
    // cakram kosong jatuh dari atas ke pojok, memantul, lalu berdiri menghadap depan jadi peluncur
    const jatuh = jepit(pegasT(u - 0.98, 0.62, 15), 0, 1.03);
    const yJatuh = lerp(-60, o.pusat[1] + o.jari - 4, jatuh);
    const berdiri = halus(tahap(u, 1.1, 1.38));
    // meluncur menjauh: mengecil dan memudar bersama papannya, bukan lenyap di tengah layar
    const jauh = lerp(1, 0.4, halus(tahap(pergi, 0.4, 1)));
    return {
      ubah: u < 0.45 ? { dy: -lompat - naik * 4 } : pergi >= 1 ? { alpha: 0 } : { dx: titik.x - KAKI[0], dy: titik.y - 4 - KAKI[1], miring, sx: jauh, sy: jauh, alpha: 1 - halus(tahap(u, 0.86, 1.02)) },
      defs: "",
      bungkus: "",
      bawah: (jejakTitik.length ? jejak(jejakTitik, warna) : "") + (berdiri > 0 ? peluncur({ ...o, gepeng: [1 + goyang(u - 1.38, 0.1, 22, 8), lerp(0.24, 1, berdiri)], muka: tahap(u, 1.2, 1.45) }) : ""),
      atas:
        (u < 1.02 ? cakram(posCakram[0], posCakram[1] + (u < 0.45 ? 0 : 4), miring, warna, latar, halus(tahap(u, 0, 0.1)) * (1 - halus(tahap(u, 0.86, 1.02))), 0.24, u < 0.45 ? 1 : jauh) : "") +
        (u >= 0.98 && berdiri < 1 ? cakram(o.pusat[0], yJatuh, goyang(u - 1.15, 12, 16, 6), warna, latar, 1 - berdiri) : ""),
    };
  },
};

// Melayang dengan baling-baling di ujung antena.
VARIAN.melayang = {
  durasi: { keluar: 1.75, masuk: 1.35 },
  keluar(u, o) {
    const { warna } = o;
    const turun = keluarKubik(tahap(u, 0.05, 1.3));
    const sisa = 1 - turun;
    const ubah = { dy: -120 * sisa, dx: Math.sin(u * 5.5) * 10 * sisa, miring: Math.cos(u * 5.5) * 12 * sisa, alpha: halus(tahap(u, 0.05, 0.25)) };
    const mendarat = u - 1.3;
    ubah.sy = 1 - goyang(mendarat, 0.1, 22, 8);
    const putaran = (u * 2400 - Math.max(0, mendarat) ** 2 * 2200) % 360;
    return {
      ubah,
      defs: "",
      bungkus: "",
      bawah: peluncur({ ...o, mata: "atas", gepeng: [1 + halus(tahap(u, 0.9, 1.25)) * 0.3, 1 - halus(tahap(u, 0.9, 1.25))], alpha: 1 - tahap(u, 1.1, 1.25) }),
      atas: baling(ubah, putaran, warna, ubah.alpha * (1 - halus(tahap(u, 1.45, 1.72)))),
    };
  },
  masuk(u, o) {
    const { warna } = o;
    const muncul = halus(tahap(u, 0, 0.18));
    const angkat = masukKubik(tahap(u, 0.22, 1.0));
    const ubah = { dy: -125 * angkat, dx: Math.sin(u * 5.5) * 9 * angkat, miring: Math.cos(u * 5.5) * 11 * angkat, sy: 1 + tahap(u, 0.15, 0.3) * 0.06 * (1 - angkat), alpha: 1 - halus(tahap(u, 0.85, 1.0)) };
    const putaran = (u * u * 2600) % 360;
    const kembali = u - 0.95;
    return {
      ubah,
      defs: "",
      bungkus: "",
      bawah: kembali > 0 ? peluncur({ ...o, gepeng: [lerp(0.4, 1, jepit(pegasT(kembali, 0.4, 16), 0, 1.2)), lerp(0.2, 1, jepit(pegasT(kembali, 0.4, 16), 0, 1.2))], alpha: halus(tahap(kembali, 0, 0.1)) }) : "",
      atas: baling(ubah, putaran, warna, muncul * ubah.alpha),
    };
  },
};

// Teleport: berkas cahaya dari peluncur, Izubot tersusun dari garis-garis mendatar.
VARIAN.teleport = {
  durasi: { keluar: 1.25, masuk: 1.25 },
  keluar(u, o) {
    const { warna, id } = o;
    const lebar = 46 * halus(tahap(u, 0.08, 0.32)) * (1 - halus(tahap(u, 0.85, 1.15)));
    const susun = tahap(u, 0.3, 0.85);
    const kedip = u > 0.85 && u < 1.0 ? (Math.floor((u - 0.85) / 0.05) % 2 ? 0.45 : 1) : 1;
    return {
      ubah: { alpha: kedip },
      defs: `<defs>${gradasiBerkas(id, warna)}${susun < 1 ? maskGaris(id + "-g", susun) : ""}</defs>`,
      bungkus: susun < 1 ? `mask="url(#${id}-g)"` : "",
      bawah: berkas(50, lebar, warna, id) + peluncur({ ...o, mata: "atas", alpha: 1 - halus(tahap(u, 0.35, 0.7)), cahaya: tahap(u, 0, 0.2) * (1 - tahap(u, 0.35, 0.7)) }),
      atas: debu((f) => [50 + (f - 0.5) * lebar * 0.8, 96 - f * 20], u - 0.1, warna, { jumlah: 16, benih: 17, naik: true, umur: 0.6, sebar: 2 }),
    };
  },
  masuk(u, o) {
    const { warna, id } = o;
    const lebar = 46 * halus(tahap(u, 0, 0.22)) * (1 - halus(tahap(u, 0.75, 1.0)));
    const urai = 1 - tahap(u, 0.2, 0.68);
    const alir = u - 0.45;
    // butir mengalir dari badan ke peluncur di sepanjang lengkung
    let butir = "";
    if (alir > 0 && alir < 0.6) {
      const r = acak(77);
      for (let i = 0; i < 14; i++) {
        const t = jepit((alir - i * 0.022) / 0.38);
        if (t <= 0 || t >= 1) continue;
        const a = [50 + (r() - 0.5) * 30, 30 + r() * 50];
        const p = bezier(a, [70, 40], o.pusat, keluarKubik(t));
        butir += `<circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r1(1.4 * (1 - t * 0.5))}" fill="${warna}" opacity="${f2(0.9 * (1 - t * 0.6))}"/>`;
      }
    }
    const jadi = halus(tahap(u, 0.62, 0.85));
    return {
      ubah: { alpha: urai > 0 ? (u > 0.1 && u < 0.25 ? (Math.floor(u / 0.05) % 2 ? 0.5 : 1) : 1) : 0 },
      defs: `<defs>${gradasiBerkas(id, warna)}${maskGaris(id + "-g", urai)}</defs>`,
      bungkus: `mask="url(#${id}-g)"`,
      bawah: berkas(50, lebar, warna, id) + peluncur({ ...o, alpha: jadi, cahaya: jadi * (1 - tahap(u, 0.9, 1.25)) }),
      atas: butir,
    };
  },
};

// Lubang kapur di lantai.
const LUBANG = [50, 96, 30, 7];
function lubangKapur(cx, cy, rx, ry, warna, latar) {
  if (rx < 0.5) return "";
  return `<ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="${latar}" stroke="${warna}" stroke-width="2"/><ellipse cx="${r1(cx)}" cy="${r1(cy + ry * 0.25)}" rx="${r1(rx * 0.78)}" ry="${r1(ry * 0.55)}" fill="#000" opacity="0.35"/>`;
}
VARIAN.lubang = {
  durasi: { keluar: 1.2, masuk: 1.0 },
  keluar(u, o) {
    const { warna, latar, id } = o;
    const lebur = halus(tahap(u, 0, 0.3));
    const cx = lerp(o.pusat[0], LUBANG[0], lebur);
    const cy = lerp(o.pusat[1], LUBANG[1], lebur);
    const rx = lerp(o.jari, LUBANG[2], lebur);
    const ry = lerp(o.jari, LUBANG[3], lebur);
    const naik = jepit(pegasT(u - 0.3, 0.55, 8), 0, 1.15);
    const lompat = Math.sin(tahap(u, 0.78, 1.05) * Math.PI) * 10;
    const tutup = halus(tahap(u, 0.85, 1.15));
    const klip = `<defs><clipPath id="${id}"><rect x="-200" y="-200" width="400" height="${r1(cy + 200)}"/><ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(rx + 2)}" ry="${r1(ry)}"/></clipPath></defs>`;
    const bibirDepan = `<path d="M${r1(cx - rx)} ${r1(cy)} A${r1(rx)} ${r1(ry)} 0 0 0 ${r1(cx + rx)} ${r1(cy)}" fill="none" stroke="${warna}" stroke-width="2.2"/>`;
    return {
      ubah: { dy: (u < 0.3 ? 90 : (1 - naik) * 82 * (1 - halus(tahap(u, 0.95, 1.2)))) - lompat, sy: 1 + (u > 0.3 && u < 0.6 ? 0.12 * Math.sin(tahap(u, 0.3, 0.6) * Math.PI) : 0), alpha: u < 0.3 ? 0 : 1 },
      defs: u < 0.85 ? klip : "",
      bungkus: u < 0.85 ? `clip-path="url(#${id})"` : "",
      bawah: (u >= 0.12 && u < 0.85 ? lubangKapur(cx, cy, rx, ry, warna, latar) : u >= 0.85 ? lubangKapur(cx, cy, rx * (1 - tutup), ry * (1 - tutup), warna, latar) : "") + (u < 0.3 ? peluncur({ ...o, alpha: 1 - lebur, gepeng: [1 + lebur * 0.4, 1 - lebur * 0.6] }) : ""),
      atas: (u < 0.85 && u >= 0.3 ? bibirDepan : "") + debu((f) => [LUBANG[0] + (f - 0.5) * 50, LUBANG[1]], u - 0.85, warna, { jumlah: 8, benih: 7, umur: 0.35 }),
    };
  },
  masuk(u, o) {
    const { warna, latar, id } = o;
    const lebur = 1 - halus(tahap(u, 0.72, 1.0));
    const cx = lerp(o.pusat[0], LUBANG[0], lebur);
    const cy = lerp(o.pusat[1], LUBANG[1], lebur);
    const buka = halus(tahap(u, 0, 0.2));
    const rx = lerp(o.jari, LUBANG[2], lebur) * (lebur < 1 ? 1 : buka);
    const ry = lerp(o.jari, LUBANG[3], lebur) * (lebur < 1 ? 1 : buka);
    const lompat = tahap(u, 0.12, 0.62);
    const tinggi = Math.sin(lompat * Math.PI) * 22 - (lompat > 0.5 ? (lompat - 0.5) * 2 * 110 : 0);
    const putar = lompat > 0.35 ? lerp(0, 180, halus(tahap(lompat, 0.35, 0.7))) : 0;
    const telan = u - 0.62;
    const klip = `<defs><clipPath id="${id}"><rect x="-200" y="-200" width="400" height="${r1(cy + 200)}"/><ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(rx + 2)}" ry="${r1(ry)}"/></clipPath></defs>`;
    const bibirDepan = `<path d="M${r1(cx - rx)} ${r1(cy)} A${r1(rx)} ${r1(ry)} 0 0 0 ${r1(cx + rx)} ${r1(cy)}" fill="none" stroke="${warna}" stroke-width="2.2"/>`;
    return {
      ubah: { dy: -Math.max(-120, tinggi), miring: putar, alpha: u > 0.75 ? 0 : 1 },
      defs: klip,
      bungkus: `clip-path="url(#${id})"`,
      bawah: lubangKapur(cx, cy, rx * (1 + goyang(telan, 0.12, 24, 8)), ry * (1 + goyang(telan, 0.4, 24, 8)), warna, latar) + (lebur < 1 ? peluncur({ ...o, alpha: 1 - lebur, gepeng: [1 + lebur * 0.4, 1 - lebur * 0.6] }) : ""),
      atas: (u < 0.75 ? bibirDepan : "") + debu((f) => [LUBANG[0] + (f - 0.5) * 36, LUBANG[1] - 3], telan, warna, { jumlah: 10, benih: 2, umur: 0.4, sebar: 7 }),
    };
  },
};

export const ARAH = Object.keys(VARIAN);
export const DURASI = Object.fromEntries(ARAH.map((k) => [k, VARIAN[k].durasi]));

export function transisi(arah, fase, u, opsi = {}) {
  const v = VARIAN[arah] ?? VARIAN.arsir;
  // pusat dan jari-jari peluncur di koordinat tokoh; di layar kecil kotak Izubot lebih kecil tapi peluncur tetap 44 px
  const pusat = opsi.pusat ?? PUSAT;
  const jari = opsi.jari ?? JARI;
  const o = { warna: "#f5f0e6", latar: "#1f2440", garis: "rgba(245,240,230,.25)", id: "izubot-tr", ...opsi, pusat, jari, cx: pusat[0], cy: pusat[1], r: jari };
  const w = Math.max(0, u);
  return { ...v[fase](w, o), selesai: w >= v.durasi[fase] };
}

// Bobot pilihan per konteks. Sapaan sendiri boleh pamer (panjang); klik dan tutup butuh yang cepat.
const BOBOT = {
  sapa: { portal: 3, selancar: 2.2, melayang: 2.2, teleport: 1.5, gelembung: 1.5, pegas: 1, lubang: 1, arsir: 1 },
  klik: { pegas: 2, gelembung: 2, teleport: 1.8, arsir: 1.6, lubang: 1.4, portal: 1.4, selancar: 1, melayang: 1 },
  tutup: { arsir: 2, pegas: 2, gelembung: 1.6, teleport: 1.6, lubang: 1.4, portal: 1, melayang: 1, selancar: 0.8 },
};

// Pilih arah: acak berbobot, tanpa dua arah terakhir. rnd: fungsi 0..1 (bisa berbenih untuk tes).
export function pilihArah(sebab = "klik", riwayat = [], rnd = Math.random) {
  const bobot = BOBOT[sebab] ?? BOBOT.klik;
  const calon = ARAH.filter((a) => !riwayat.slice(-2).includes(a));
  const daftar = calon.length ? calon : ARAH;
  const total = daftar.reduce((s, a) => s + (bobot[a] ?? 1), 0);
  let x = rnd() * total;
  for (const a of daftar) {
    x -= bobot[a] ?? 1;
    if (x <= 0) return a;
  }
  return daftar[daftar.length - 1];
}

// Gabungkan pose mesin dengan penyesuaian transisi.
export function terapkan(pose, ubah = {}) {
  const hasil = {
    ...pose,
    dx: (pose.dx ?? 0) + (ubah.dx ?? 0),
    dy: (pose.dy ?? 0) + (ubah.dy ?? 0),
    sx: (pose.sx ?? 1) * (ubah.sx ?? 1),
    sy: (pose.sy ?? 1) * (ubah.sy ?? 1),
    miring: (pose.miring ?? 0) + (ubah.miring ?? 0),
    alpha: (pose.alpha ?? 1) * (ubah.alpha ?? 1),
  };
  if (ubah.tKa) Object.assign(hasil, { tKa: ubah.tKa, bentukKa: "buka", sikuKa: 0.6, benda: null, bendaTengah: null });
  if (ubah.tKi) hasil.tKi = ubah.tKi;
  if (ubah.mulut) hasil.mulut = ubah.mulut;
  if (ubah.mata) hasil.mata = ubah.mata;
  return hasil;
}

// Satu string SVG utuh: defs, lapis belakang, tokoh terbungkus mask/klip, lapis depan.
export function susun(gambarTokoh, tr) {
  if (!tr) return gambarTokoh;
  return `${tr.defs}${tr.bawah}<g ${tr.bungkus || 'data-tr="0"'}>${gambarTokoh}</g>${tr.atas}`;
}
