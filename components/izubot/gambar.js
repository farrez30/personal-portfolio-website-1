// Gambar Izubot bot (kapur, rubber-hose 1930) sebagai string SVG, disalin dari papan maskot (_referensi/portofolio-arah/maskot/tokoh.js)
// dan dipangkas ke tokoh izubot1930 saja. Sejak ADR 0061 salinan di repo inilah sumbernya; papan tetap jadi lab.
// viewBox tokoh 0..100, titik tengah badan di (50, 52).

export const TINTA = '#2a2836'
export const KRIM = '#f3ece0'
export const MERAH = '#e0574b'
export const MALAM = '#1f2440'
export const KAPUR = '#f5f0e6'

const r1 = (n) => Math.round(n * 10) / 10
const rad = (d) => (d * Math.PI) / 180

// Acak berbenih, sama dengan coretan.js di situs (mulberry32).
export function acak(benih) {
  let a = benih >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Lengan tinta satu garis dengan tekukan kecil dan tangan bulat.
function lengan(x, y, sudut, panjang, { tebal = 3.4, warna = TINTA, selang = false, tangan = TINTA, isi = KRIM, lentur = false, tekukNilai } = {}) {
  const ex = x + Math.cos(rad(sudut)) * panjang
  const ey = y + Math.sin(rad(sudut)) * panjang
  const tekuk = tekukNilai ?? (selang || lentur ? 0.32 : 0.18)
  const cx = (x + ex) / 2 - Math.sin(rad(sudut)) * panjang * tekuk
  const cy = (y + ey) / 2 + Math.cos(rad(sudut)) * panjang * tekuk
  const w = selang ? tebal * 1.9 : tebal
  let s = `<path d="M${r1(x)} ${r1(y)} Q${r1(cx)} ${r1(cy)} ${r1(ex)} ${r1(ey)}" fill="none" stroke="${warna}" stroke-width="${w}" stroke-linecap="round"/>`
  if (selang) s += `<path d="M${r1(x)} ${r1(y)} Q${r1(cx)} ${r1(cy)} ${r1(ex)} ${r1(ey)}" fill="none" stroke="${isi}" stroke-width="${w - 2.6}" stroke-linecap="round"/>`
  s += `<circle cx="${r1(ex)}" cy="${r1(ey)}"  r="${selang ? 4.2 : 2.6}" fill="${selang ? isi : tangan}" stroke="${selang ? warna : TINTA}" stroke-width="${selang ? 2.4 : 0}"/>`
  return s
}

// arah: arah pandang {x, y} masing-masing -1..1 (dari mesin gerak); tanpa arah, 'lirik' menggeser pupil ke kanan.
function mata(x, y, jenis, { r = 3.2, warna = TINTA, pie = false, t = 0, putih = '#fff', pupil = TINTA, arah = null } = {}) {
  if (jenis === 'pejam') return `<path d="M${x - r} ${y} q${r} ${r * 0.9} ${r * 2} 0" fill="none" stroke="${warna}" stroke-width="2.4" stroke-linecap="round"/>`
  if (jenis === 'senang') return `<path d="M${x - r} ${y + 1} q${r} ${-r * 1.2} ${r * 2} 0" fill="none" stroke="${warna}" stroke-width="2.4" stroke-linecap="round"/>`
  const dx = r1(arah ? arah.x * r * 0.5 : jenis === 'lirik' ? 1.4 : 0)
  const dy = r1(arah ? arah.y * r * 0.52 : 0)
  if (pie) {
    // Mata "pie-cut" ala 1930: oval putih, pupil hitam berpotongan baji.
    return `<ellipse cx="${x}" cy="${y}" rx="${r * 1.15}" ry="${r * 1.55}" fill="${putih}" stroke="${warna === TINTA ? TINTA : warna}" stroke-width="2"/>` +
      `<path d="M${r1(x + dx)} ${r1(y - r * 1.2 + dy)} a${r * 0.7} ${r * 1.1} 0 1 0 0.1 0 Z" fill="${pupil}"/>` +
      `<path d="M${r1(x + dx)} ${r1(y - 0.3 + dy)} l${r * 0.6} ${-r * 0.55} l${r * 0.15} ${r * 0.5} Z" fill="${putih}"/>`
  }
  return `<circle cx="${r1(x + dx)}" cy="${r1(y + dy)}" r="${r}" fill="${warna}"/><circle cx="${r1(x + dx + 1)}" cy="${r1(y + dy - 1.1)}" r="${r * 0.33}" fill="#fff"/>`
}

// Wajah Izubot 1930 dengan ekspresi. Kapur untuk garis; warna hanya untuk pipi merona, air mata, hati, dan tanda marah.
const PIPI = '#f39a9a', AIR = '#9fd0ff', MARAH = '#e0574b'
const EKSPRESI = {
  netral: {},
  senang: { mata: 'senang', mulut: 'lebar' },
  malu: { mata: 'lirik', mulut: 'senyum', pipi: 1 },
  marah: { alis: 'marah', mulut: 'cemberut', tanda: 'marah' },
  sedih: { alis: 'sedih', mulut: 'cemberut', air: 1 },
  kaget: { mata: 'besar', alis: 'naik', mulut: 'o' },
  bingung: { alis: 'satu', mulut: 'gelombang' },
  cinta: { mata: 'hati', mulut: 'lebar', pipi: 0.7 },
  ngantuk: { mata: 'setengah', mulut: 'datar' },
  bangga: { mata: 'senang', alis: 'naik', mulut: 'senyum', pipi: 0.4 },
  kedip: { mataKi: 'senang', mulut: 'senyum', pipi: 0.3 },
  tertawa: { mata: 'senang', mulut: 'tawa', getar: 1, pipi: 0.5 },
  jahil: { mata: 'setengah', alis: 'satu', mulut: 'seringai' },
  cemas: { alis: 'sedih', mulut: 'gelombang', keringat: 1 },
  pusing: { mata: 'spiral', mulut: 'gelombang' },
  kagum: { mata: 'bintang', mulut: 'o', pipi: 0.4 },
  bosan: { mata: 'setengah', mulut: 'datar', hembus: 1 },
  memuat: { mata: 'muat', mulut: 'datar' },
  galat: { mata: 'x', mulut: 'gelombang', glitch: 1 },
  lelap: { mata: 'pejam', mulut: 'senyum', pipi: 0.55 },
  ngorok: { mata: 'pejam', mulut: 'o', pipi: 0.3 },
  menguap: { mata: 'pejam', alis: 'sedih', mulut: 'menguap' },
}
export const DAFTAR_EKSPRESI = Object.keys(EKSPRESI)
const KUNING = '#ffd84a'

function wajahIzubot(p, warna, dasar) {
  const e = EKSPRESI[p.ekspresi] ?? {}
  const t = p.t ?? 0
  const jenisMata = p.mata === 'pejam' ? 'pejam' : e.mata ?? (p.mata === 'lirik' && p.pandang ? 'buka' : p.mata)
  const jenisMulut = e.mulut ?? p.mulut
  const opsi = { warna, r: 3, pie: true, putih: warna, pupil: dasar, arah: p.pandang ?? null }
  let s = ''
  for (const [x, sisi] of [[44, -1], [57, 1]]) {
    const jm = sisi === -1 && e.mataKi && p.mata !== 'pejam' ? e.mataKi : jenisMata
    if (jm === 'hati') s += `<path d="M${x} 50.5 l-3.6 -3.6 a2 2 0 0 1 3.6 -2.4 a2 2 0 0 1 3.6 2.4 Z" fill="${MARAH}" stroke="${warna}" stroke-width="1.2"/>`
    else if (jm === 'besar') s += mata(x, 47, 'buka', { ...opsi, r: 3.9 })
    else if (jm === 'setengah') s += mata(x, 47, 'buka', opsi) + `<path d="M${x - 4} 45.5 h8" stroke="${warna}" stroke-width="2.2" stroke-linecap="round"/><rect x="${x - 4}" y="41" width="8" height="4.5" fill="${dasar}"/>`
    else if (jm === 'spiral') {
      // spiral berputar berlawanan arah di kedua mata
      let d = ''
      for (let i = 0; i <= 16; i++) { const a = i * 0.62 + t * 7 * sisi, rr = i * 0.22; d += `${i ? 'L' : 'M'}${r1(x + Math.cos(a) * rr)} ${r1(47 + Math.sin(a) * rr)} ` }
      s += `<path d="${d}" fill="none" stroke="${warna}" stroke-width="1.5" stroke-linecap="round"/>`
    } else if (jm === 'bintang') {
      const k = 3.8 + Math.sin(t * 9) * 0.4
      let d = ''
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? k * 0.45 : k; d += `${i ? 'L' : 'M'}${r1(x + Math.cos(a) * rr)} ${r1(47 + Math.sin(a) * rr)} ` }
      s += `<path d="${d}Z" fill="${KUNING}" stroke="${warna}" stroke-width="1" stroke-linejoin="round"/>`
    } else if (jm === 'muat') {
      // pemutar "sedang memuat": delapan titik melingkar, terang bergiliran
      const giliran = Math.floor(t * 12)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2
        s += `<circle cx="${r1(x + Math.cos(a) * 2.8)}" cy="${r1(47 + Math.sin(a) * 2.8)}" r=".85" fill="${warna}" opacity="${(0.2 + 0.8 * (((i - giliran) % 8 + 8) % 8) / 7).toFixed(2)}"/>`
      }
    } else if (jm === 'x') s += `<path d="M${x - 2.6} 44.4 l5.2 5.2 M${x + 2.6} 44.4 l-5.2 5.2" stroke="${warna}" stroke-width="2.2" stroke-linecap="round"/>`
    else s += mata(x, 47, jm, opsi)
    // alis: satu garis pendek di atas mata, sudutnya membawa emosi
    const a = e.alis
    if (a === 'marah') s += `<path d="M${x - 3.5 * sisi * -1} ${40.5} L${x + 3 * sisi * -1} ${43}" stroke="${warna}" stroke-width="2" stroke-linecap="round"/>`
    if (a === 'sedih') s += `<path d="M${x - 3.5 * sisi * -1} ${42.5} L${x + 3 * sisi * -1} ${40}" stroke="${warna}" stroke-width="2" stroke-linecap="round"/>`
    if (a === 'naik') s += `<path d="M${x - 3} 40 q3 -2.2 6 0" fill="none" stroke="${warna}" stroke-width="2" stroke-linecap="round"/>`
    if (a === 'satu' && sisi === 1) s += `<path d="M${x - 3} 39.5 q3 -2.4 6 0" fill="none" stroke="${warna}" stroke-width="2" stroke-linecap="round"/>`
    if (a === 'satu' && sisi === -1) s += `<path d="M${x - 3} 42 h6" stroke="${warna}" stroke-width="2" stroke-linecap="round"/>`
  }
  if (e.pipi) s += `<ellipse cx="38.5" cy="54" rx="3.2" ry="1.8" fill="${PIPI}" opacity="${0.85 * e.pipi}"/><ellipse cx="62.5" cy="54" rx="3.2" ry="1.8" fill="${PIPI}" opacity="${0.85 * e.pipi}"/>`
  if (e.air) s += `<path d="M58.5 51 q-1.6 3 0 4.4 q1.6 -1.4 0 -4.4 Z" fill="${AIR}"/>`
  if (e.tanda === 'marah') s += `<path d="M67 31 l2.5 2.5 M71.5 31 l-2.5 2.5 M67 35.5 l2.5 -2.5 M71.5 35.5 l-2.5 -2.5" stroke="${MARAH}" stroke-width="1.8" stroke-linecap="round"/>`
  if (e.keringat) { const j = (t * 0.8) % 1; s += `<path d="M66 ${r1(37 + j * 4)} q-1.8 3.2 0 4.6 q1.8 -1.4 0 -4.6 Z" fill="${AIR}" opacity="${(1 - j * 0.6).toFixed(2)}"/>` }
  if (e.hembus) { const j = (t % 2.6) / 0.9; if (j < 1) s += `<circle cx="${r1(56 + j * 7)}" cy="${r1(59 - j * 3)}" r="${r1(1.2 + j * 2.2)}" fill="none" stroke="${warna}" stroke-width="1.2" opacity="${(1 - j).toFixed(2)}"/>` }
  // mulut
  if (jenisMulut === 'lebar') s += `<path d="M45 56 q5 7 10 0 Z" fill="${dasar}" stroke="${warna}" stroke-width="2" stroke-linejoin="round"/>`
  else if (jenisMulut === 'tawa') s += `<path d="M44 55 q6 ${r1(9 + Math.sin(t * 30) * 1.2)} 12 0 Z" fill="${dasar}" stroke="${warna}" stroke-width="2" stroke-linejoin="round"/><path d="M47.5 59.5 q2.5 -1.6 5 0" fill="none" stroke="${MARAH}" stroke-width="1.6" stroke-linecap="round"/>`
  else if (jenisMulut === 'seringai') s += `<path d="M45.5 58 q5 3.2 9.5 -1.6" fill="none" stroke="${warna}" stroke-width="2.2" stroke-linecap="round"/><path d="M54.6 56.4 l1.2 -1" stroke="${warna}" stroke-width="1.6" stroke-linecap="round"/>`
  else if (jenisMulut === 'menguap') s += `<ellipse cx="50" cy="57.6" rx="3.4" ry="${r1(3.6 + Math.sin(t * 3) * 0.5)}" fill="${dasar}" stroke="${warna}" stroke-width="2"/>`
  else if (jenisMulut === 'cemberut') s += `<path d="M46 60 q4 -4 8 0" fill="none" stroke="${warna}" stroke-width="2.2" stroke-linecap="round"/>`
  else if (jenisMulut === 'gelombang') s += `<path d="M45 58.5 q1.7 -2 3.3 0 t3.3 0 t3.3 0" fill="none" stroke="${warna}" stroke-width="2" stroke-linecap="round"/>`
  else s += mulut(50, 58, jenisMulut, warna)
  // Muka bergeser sedikit ke arah pandang, seperti kepala menoleh di dalam layar; tertawa dan galat ikut bergetar.
  const ox = (p.pandang?.x ?? 0) * 1.8 + (e.getar ? Math.sin(t * 38) * 0.5 : 0) + (e.glitch ? (Math.floor(t * 14) % 3 - 1) * 1.1 : 0)
  const oy = (p.pandang?.y ?? 0) * 1.3 + (e.getar ? Math.abs(Math.sin(t * 19)) * -0.8 : 0)
  let hasil = `<g transform="translate(${r1(ox)} ${r1(oy)})">${s}</g>`
  if (e.glitch) {
    // garis pindai dan pita warna yang melompat, khas layar rusak
    const y1 = 40 + ((t * 53) % 20), y2 = 40 + ((t * 31 + 9) % 20)
    hasil += `<path d="M36 42 H64 M36 46 H64 M36 50 H64 M36 54 H64 M36 58 H64" stroke="${warna}" stroke-width=".5" opacity=".3"/>` +
      `<rect x="35" y="${r1(y1)}" width="30" height="1.6" fill="${MARAH}" opacity=".55"/><rect x="35" y="${r1(y2)}" width="30" height="1.2" fill="#9fe0c0" opacity=".5"/>`
  }
  return hasil
}

function mulut(x, y, jenis, warna = TINTA) {
  if (jenis === 'o') return `<ellipse cx="${x}" cy="${y + 1}" rx="2.2" ry="2.6" fill="${warna}"/>`
  if (jenis === 'datar') return `<path d="M${x - 3} ${y + 1} h6" stroke="${warna}" stroke-width="2.2" stroke-linecap="round"/>`
  return `<path d="M${x - 4} ${y} q4 4 8 0" fill="none" stroke="${warna}" stroke-width="2.2" stroke-linecap="round"/>`
}

const DASAR = { lenganKi: 120, lenganKa: 60, miring: 0, dy: 0, mata: 'buka', alpha: 1, mulut: 'senyum', t: 0 }

// ---------- 4. IZUBOT: makhluk coretan kapur, garis bergetar (line boil) ----------
function izubot(p, { selang = false, bentuk = 'bintang' } = {}) {
  const warna = p.warna || KAPUR
  const dasar = warna === KAPUR ? MALAM : KRIM
  const varian = Math.floor((p.tBoil ?? p.t) * 10) % 3 // tukar varian 10x sedetik, seperti coretan.js
  const rnd = acak(77 + varian)
  const titik = []
  if (bentuk === 'bot') {
    // Kepala robot: kotak bersudut bulat, dijalani searah jarum jam dari tengah atas, sedikit goyang tangan.
    const [x0, y0, x1, y1, rs] = [27, 28, 73, 72, 10]
    const jalur = [[50, y0], [x1 - rs, y0], [x1 - rs * 0.3, y0 + rs * 0.3], [x1, y0 + rs], [x1, 50], [x1, y1 - rs], [x1 - rs * 0.3, y1 - rs * 0.3], [x1 - rs, y1],
      [50, y1], [x0 + rs, y1], [x0 + rs * 0.3, y1 - rs * 0.3], [x0, y1 - rs], [x0, 50], [x0, y0 + rs], [x0 + rs * 0.3, y0 + rs * 0.3], [x0 + rs, y0], [50, y0]]
    for (const [x, y] of jalur) titik.push([x + (rnd() - 0.5) * 1.6, y + (rnd() - 0.5) * 1.6])
  } else {
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2
      const rr = (i % 2 ? 19 : 25) + (rnd() - 0.5) * 2.6
      titik.push([50 + Math.cos(a) * rr * 1.05, 50 + Math.sin(a) * rr])
    }
  }
  // Kurva halus Catmull-Rom tertutup, ujung sedikit melewati awal (coretan sungguhan).
  let d = `M${r1(titik[0][0])} ${r1(titik[0][1])}`
  for (let i = 0; i < titik.length - 1; i++) {
    const p0 = titik[(i - 1 + titik.length) % titik.length], p1 = titik[i], p2 = titik[i + 1], p3 = titik[(i + 2) % titik.length]
    d += ` C${r1(p1[0] + (p2[0] - p0[0]) / 6)} ${r1(p1[1] + (p2[1] - p0[1]) / 6)} ${r1(p2[0] - (p3[0] - p1[0]) / 6)} ${r1(p2[1] - (p3[1] - p1[1]) / 6)} ${r1(p2[0])} ${r1(p2[1])}`
  }
  d += ` l${r1(4 + rnd() * 2)} ${r1(3 + rnd())}`
  // kepala bot diisi warna dasar supaya benda di belakangnya (bantal, guling, isi halaman di situs) tidak tembus
  let g = `<path d="${d}" fill="${bentuk === 'bot' ? dasar : 'none'}" stroke="${warna}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`
  if (bentuk === 'bot') {
    // Antena bergoyang, layar muka, dan dua baut telinga, semuanya garis kapur yang sama.
    const goyang = p.antena ?? Math.sin(p.t * 3) * 3
    g += `<path d="M50 28 Q${r1(50 + goyang * 0.4)} 22 ${r1(50 + goyang)} 16" fill="none" stroke="${warna}" stroke-width="2.6" stroke-linecap="round"/>` +
      `<circle cx="${r1(50 + goyang)}" cy="13.5" r="3" fill="none" stroke="${warna}" stroke-width="2.4"/>` +
      `<rect x="${r1(34 + (rnd() - 0.5))}" y="${r1(38 + (rnd() - 0.5))}" width="32" height="24" rx="8" fill="none" stroke="${warna}" stroke-width="2.2" opacity=".9"/>` +
      `<circle cx="25" cy="50" r="2.4" fill="none" stroke="${warna}" stroke-width="2"/><circle cx="75" cy="50" r="2.4" fill="none" stroke="${warna}" stroke-width="2"/>`
  }
  // Lengan tetap satu garis kapur tipis; versi 1930 lebih panjang dan melengkung seperti selang.
  // tekuk bertanda: positif melengkung ke satu sisi, negatif ke sisi lain (dipakai untuk drag saat diayun).
  const lg = (x, y, s, tk) => lengan(x, y, s, selang ? 19 : 15, { warna, tangan: warna, tebal: 2.8, lentur: selang, tekukNilai: tk ?? p.tekuk })
  const muka = selang
    ? wajahIzubot(p, warna, dasar)
    : mata(44, 48, p.mata, { warna, r: 2.6 }) + mata(56, 48, p.mata, { warna, r: 2.6 }) + mulut(50, 57, p.mulut, warna)
  // Kaki selang: satu garis kapur, lutut tanpa sendi (melengkung), telapak oval kecil, tanpa sepatu bot.
  // sudut: derajat dari tegak lurus, positif = mengarah keluar. lipat: 0 lurus, 1 terlipat penuh.
  const kakiSatu = (x, arah, sudut = 0, lipat = 0) => {
    const L = 19 * (1 - lipat * 0.35)
    const a = (sudut * Math.PI) / 180
    const ex = x + Math.sin(a) * L * arah, ey = 72 + Math.cos(a) * L
    // lutut melengkung keluar, makin dalam saat terlipat
    const tekuk = 3 + lipat * 9
    const cx = (x + ex) / 2 + Math.cos(a) * tekuk * arah, cy = (72 + ey) / 2 - Math.sin(a) * tekuk * 0.4
    const d = `M${x} 72 Q${r1(cx)} ${r1(cy)} ${r1(ex)} ${r1(ey)}`
    const rotTelapak = r1(-sudut * arah * 0.6)
    return `<path d="${d}" fill="none" stroke="${warna}" stroke-width="2.8" stroke-linecap="round"/>` +
      `<ellipse cx="${r1(ex + arah * 2.5)}" cy="${r1(ey + 0.5)}" rx="4.6" ry="2.6" transform="rotate(${rotTelapak} ${r1(ex + arah * 2.5)} ${r1(ey + 0.5)})" fill="${dasar}" stroke="${warna}" stroke-width="2.2"/>`
  }
  const lipatDasar = p.kaki ?? 0
  // Duduk bersila: tiap kaki keluar ke lutut lalu menyilang ke bawah sisi lain, telapak terselip di tengah.
  const sila = (k) => {
    const lutut = (x, arah) => [x + arah * 13 * k, 78 - 2 * k]
    const satu = (x, arah, depan) => {
      const [lx, ly] = lutut(x, arah)
      const fx = x - arah * 10 * k, fy = 82
      return `<path d="M${x} 72 Q${r1(lx)} ${r1(ly - 3 * k)} ${r1(lx)} ${r1(ly)} Q${r1(lx)} ${r1(fy + 1)} ${r1(fx)} ${r1(fy)}" fill="none" stroke="${warna}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<ellipse cx="${r1(fx)}" cy="${fy}" rx="3.6" ry="2.2" fill="${dasar}" stroke="${warna}" stroke-width="2"${depan ? '' : ' opacity=".9"'}/>`
    }
    return satu(43, -1, false) + satu(57, 1, true)
  }
  const kaki = !selang ? '' : (p.sila ?? 0) > 0.5
    ? sila(Math.min(1, ((p.sila ?? 0) - 0.5) * 2))
    : kakiSatu(43, -1, p.sudutKakiKi ?? 12, p.lipatKi ?? lipatDasar) + kakiSatu(57, 1, p.sudutKakiKa ?? 12, p.lipatKa ?? lipatDasar)
  const bahu = bentuk === 'bot' ? 27 : 30
  // Lengan dua ruas: tangan menuju titik sasaran (p.tKi, p.tKa), siku menekuk sendiri bila tangan mendekat ke bahu
  // (panjang lengan tetap), lurus bila tangan jauh. siku > 0 = siku ke luar badan, < 0 = ke dalam.
  if (p.tKi && p.tKa) {
    const ruas = 12.5
    const lengan2 = (bx, by, h, siku, bentuk) => {
      let dx = h.x - bx, dy = h.y - by, L = Math.hypot(dx, dy) || 0.001
      // lengan selang boleh molor sampai 1,6 kali panjangnya (khas rubber-hose), lebih dari itu berhenti
      const maks = ruas * 2 * 1.6
      if (L > maks) { dx *= maks / L; dy *= maks / L; L = maks }
      const hx = bx + dx, hy = by + dy
      const nx = -dy / L, ny = dx / L
      const tinggi = Math.sqrt(Math.max(0, ruas * ruas - (L / 2) * (L / 2))) * Math.min(1, Math.abs(siku)) + 1.2
      // pilih sisi siku: ke luar badan (menjauh dari x = 50) atau ke dalam
      // n mengarah ke luar bila titik tengah + n lebih jauh dari garis tengah badan (x = 50)
      const luar = Math.abs((bx + hx) / 2 + nx - 50) >= Math.abs((bx + hx) / 2 - 50) ? 1 : -1
      const arah = (siku >= 0 ? 1 : -1) * luar
      const ex = (bx + hx) / 2 + nx * tinggi * arah, ey = (by + hy) / 2 + ny * tinggi * arah
      const cx = 2 * ex - (bx + hx) / 2, cy = 2 * ey - (by + hy) / 2
      let s = `<path d="M${r1(bx)} ${r1(by)} Q${r1(cx)} ${r1(cy)} ${r1(hx)} ${r1(hy)}" fill="none" stroke="${warna}" stroke-width="2.8" stroke-linecap="round"/>`
      // arah telapak = dari siku ke tangan
      const ax = hx - ex, ay = hy - ey, al = Math.hypot(ax, ay) || 1, ux = ax / al, uy = ay / al
      if (bentuk === 'tunjuk') s += `<path d="M${r1(hx)} ${r1(hy)} l${r1(ux * 6)} ${r1(uy * 6)}" stroke="${warna}" stroke-width="2.4" stroke-linecap="round"/>`
      if (bentuk === 'buka') for (const a of [-0.7, 0, 0.7]) {
        const c = Math.cos(a), si = Math.sin(a), vx = ux * c - uy * si, vy = ux * si + uy * c
        s += `<path d="M${r1(hx + vx * 2.4)} ${r1(hy + vy * 2.4)} l${r1(vx * 2.6)} ${r1(vy * 2.6)}" stroke="${warna}" stroke-width="2" stroke-linecap="round"/>`
      }
      s += `<circle cx="${r1(hx)}" cy="${r1(hy)}" r="${bentuk === 'buka' ? 2.4 : 2.8}" fill="${warna}"/>`
      return s
    }
    // Tiga lapis benda: belakang (di balik kepala), tengah (di depan muka tapi di bawah tangan, mis. buku yang dipegang),
    // dan depan (menutupi tangan, mis. punggung laptop yang tangannya mengetik di baliknya).
    const lapis = (f) => (f ? f(p.tKi, p.tKa, p.t ?? 0, warna, dasar) : '')
    return kaki + lapis(p.bendaBelakang) + g + muka + lapis(p.bendaTengah) +
      lengan2(bahu, 58, p.tKi, p.sikuKi ?? 1, p.bentukKi) + lengan2(100 - bahu, 58, p.tKa, p.sikuKa ?? 1, p.bentukKa) + lapis(p.benda)
  }
  return kaki + lg(bahu, 58, p.lenganKi, p.tekukKi) + lg(100 - bahu, 58, p.lenganKa, p.tekukKa) + g + muka
}

const KONSEP = [{ id: 'izubot1930', nama: 'Izubot 1930', gambar: (p) => izubot(p, { selang: true, bentuk: 'bot' }), latar: MALAM }]

export function tokoh(id, pose = {}) {
  const k = KONSEP.find((x) => x.id === id)
  const p = { ...DASAR, ...pose }
  // sx/sy: squash and stretch dengan titik tumpu di telapak (50, 92), supaya kaki tetap menapak saat gepeng.
  const sx = p.sx ?? 1, sy = p.sy ?? 1
  const tf = `translate(${r1(p.dx ?? 0)} ${r1(p.dy)}) rotate(${r1(p.miring)} 50 55) translate(50 92) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(-50 -92)`
  // bendaLuar: benda yang tidak ikut berputar atau gepeng bersama badan (mis. zzz yang selalu naik ke atas)
  const luar = p.bendaLuar ? `<g transform="translate(${r1(p.dx ?? 0)} ${r1(p.dy)})">${p.bendaLuar(p.t ?? 0)}</g>` : ''
  // latar dan depanLayar: benda yang diam di layar, tidak ikut bergeser (ayunan, kasur, papan tulis), di belakang atau di depan tokoh
  const latar = p.latar ? p.latar(p.t ?? 0) : '', depan = p.depanLayar ? p.depanLayar(p.t ?? 0) : ''
  return `${latar}<g transform="${tf}" opacity="${p.alpha}">${k.gambar(p)}</g>${luar}${depan}`
}
