// Pustaka aktivitas Izubot bot, kosakatanya meminjam katalog tokoh 2D dunia studio (baca, HP, kopi, ketik, merenung, dll.).
// Tiap aktivitas: pose(u) mengembalikan sasaran (u = detik sejak aktivitas mulai); pegas yang membawa tubuh ke sana.
// Titik dalam koordinat tokoh: bahu (27, 58) dan (73, 58), kepala x 27..73 y 28..72, layar muka x 34..66 y 38..62.
// Panjang lengan 25 satuan; lengan bisa molor sampai 40 (rubber-hose), lebih jauh dari itu tangan berhenti.
//
// Kolom pose selain tangan dan badan:
//   lihat: [x, y] titik yang dipandang, 'kita' = menatap penonton, kosong = mengikuti kursor
//   ekspresi: nama ekspresi di tokoh.js, boleh berganti sepanjang waktu (u)
//   ant: simpangan antena yang dipaksa (kosong = antena bergoyang sendiri oleh gerak badan)
// Lapis gambar: bendaBelakang (di balik kepala), bendaTengah (di depan muka, di bawah tangan), benda (di atas tangan),
// bendaLuar (tidak ikut berputar). Semuanya dipanggil (ki, ka, t, warnaKapur, warnaDasar, u).

import { TIDUR } from './aktivitas-tidur.js'
import { KERJA } from './aktivitas-kerja.js'
import { MAIN } from './aktivitas-main.js'
import { VARIAN } from './aktivitas-varian.js'
import { r1, f2, W, DIAM, teks, kilau, hati, hal, antara, campur, acakI, sisi, balik, pindai, cahaya } from './bantu.js'

// ---------- benda: laptop ----------
const laptopBelakang = (w, t) => {
  const nyala = f2(0.3 + 0.08 * Math.sin(t * 7))
  return `<path d="M34 89 L66 89 L64 85 L36 85 Z" fill="${W.perak}" stroke="${w}" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<path d="M37 85 L40 66 L60 66 L63 85" fill="none" stroke="${W.mint}" stroke-width="10" stroke-linejoin="round" opacity="${f2(nyala * 0.4)}"/>` +
    `<path d="M37 85 L40 66 L60 66 L63 85" fill="none" stroke="${W.mint}" stroke-width="5" stroke-linejoin="round" opacity="${nyala}"/>` +
    `<path d="M42 63.5 l-1.4 -3 M50 63 v-3.4 M58 63.5 l1.4 -3" stroke="${W.mint}" stroke-width="1.2" stroke-linecap="round" opacity="${nyala}"/>` +
    `<path d="M37 85 L40 66 L60 66 L63 85 Z" fill="${W.perak}" stroke="${w}" stroke-width="1.8" stroke-linejoin="round"/>` +
    // logo bulat kecil di punggung layar, ikut menyala dari cahaya layar di baliknya
    `<circle cx="50" cy="75" r="2.2" fill="${W.mint}" opacity="${nyala}"/><circle cx="50" cy="75" r="2.2" fill="none" stroke="${w}" stroke-width="1"/>`
}
const laptopDepan = (w, u) => {
  const tumbuh = antara(u, 5.0, 5.8)
  const batang = [0.45, 0.7, 1].map((h, i) => `<rect x="${44 + i * 4.4}" y="${r1(77.5 - 8 * h * tumbuh)}" width="3" height="${r1(8 * h * tumbuh)}" fill="${[W.biruMuda, W.mint, W.kuning][i]}"/>`).join('')
  const centang = u > 5.8 ? `<path d="M52 70 l2 2 l4 -4.5" fill="none" stroke="${W.mint}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity="${f2((u - 5.8) / 0.2)}"/>` : ''
  return `<path d="M33 88 L67 88 L62.5 81 L37.5 81 Z" fill="${W.perak}" stroke="${w}" stroke-width="1.8" stroke-linejoin="round"/>` +
    `<path d="M38 81 L41 65 L59 65 L62 81 Z" fill="${W.layar}" stroke="${w}" stroke-width="1.8" stroke-linejoin="round"/>` + batang + centang
}

// ---------- benda: HP ----------
const hpBelakang = (x, y, w, t) =>
  `<rect x="${r1(x - 4.5)}" y="${r1(y - 11)}" width="10" height="15" rx="2.6" fill="none" stroke="${W.biruMuda}" stroke-width="4" opacity="${f2(0.28 + 0.08 * Math.sin(t * 6))}"/>` +
  `<rect x="${r1(x - 3.5)}" y="${r1(y - 10)}" width="8" height="13" rx="2" fill="${W.merah}" stroke="${w}" stroke-width="1.6"/>` +
  `<rect x="${r1(x - 2.4)}" y="${r1(y - 8.9)}" width="2.6" height="4" rx="1.2" fill="${W.layar}"/><circle cx="${r1(x - 1.1)}" cy="${r1(y - 7.9)}" r=".7" fill="${W.biruMuda}"/>` +
  `<circle cx="${r1(x + 0.5)}" cy="${r1(y - 2.5)}" r="1.2" fill="none" stroke="${W.krim}" stroke-width=".8"/>`
const hpDepan = (x, y, w, t) =>
  `<rect x="${r1(x - 3.5)}" y="${r1(y - 10)}" width="8" height="13" rx="2" fill="${W.merah}" stroke="${w}" stroke-width="1.6"/>` +
  `<rect x="${r1(x - 2.3)}" y="${r1(y - 8.6)}" width="5.6" height="9.6" rx="1" fill="${W.biruMuda}"/>` +
  // swafoto Izubot mini: kepala kotak, dua mata, senyum, dan hati
  `<rect x="${r1(x - 1.6)}" y="${r1(y - 6.4)}" width="4.2" height="3.8" rx="1" fill="none" stroke="${W.layar}" stroke-width=".6"/>` +
  `<circle cx="${r1(x - 0.4)}" cy="${r1(y - 4.9)}" r=".4" fill="${W.layar}"/><circle cx="${r1(x + 1.4)}" cy="${r1(y - 4.9)}" r=".4" fill="${W.layar}"/>` +
  `<path d="M${r1(x - 0.5)} ${r1(y - 3.6)} q1 .7 2 0" fill="none" stroke="${W.layar}" stroke-width=".45"/>` +
  hati(x + 2.4, y - 8.6 - Math.abs(Math.sin(t * 4)) * 0.6, 0.38, W.merah)

// ---------- benda: buku ----------
// Dari belakang: dua sampul membentuk huruf V (punggung buku paling dekat ke kita), tepi halaman krem di atasnya.
const bukuBelakang = (ki, ka, w, u) => {
  const xl = ki.x - 1, xr = ka.x + 1, ya = (ki.y + ka.y) / 2
  let s = ''
  // halaman dibalik tiap 2 detik: ujungnya naik melewati tepi atas, dari kanan ke kiri
  const f = (u % 2) / 0.5
  if (f < 1 && u < 8.8) {
    const a = Math.PI * hal(f), tx = 50 + 14 * Math.cos(a), ty = ya - 1.4 - 15 * Math.sin(a)
    s += `<path d="M50 ${r1(ya - 1.4)} Q${r1(50 + (tx - 50) * 0.6)} ${r1(ty - 2)} ${r1(tx)} ${r1(ty)} L${r1(tx)} ${r1(ya - 2)} Z" fill="${W.krim}" stroke="${w}" stroke-width="1.2" stroke-linejoin="round"/>`
  }
  s += `<path d="M${r1(xl + 1)} ${r1(ya - 5)} L50 ${r1(ya - 1.4)} L${r1(xr - 1)} ${r1(ya - 5)}" fill="none" stroke="${W.krim}" stroke-width="2.4" stroke-linejoin="round"/>` +
    `<path d="M${r1(xl)} ${r1(ya - 4)} L50 ${r1(ya - 0.6)} L50 ${r1(ya + 11)} L${r1(xl)} ${r1(ya + 8)} Z" fill="${W.biru}" stroke="${w}" stroke-width="1.8" stroke-linejoin="round"/>` +
    `<path d="M${r1(xr)} ${r1(ya - 4)} L50 ${r1(ya - 0.6)} L50 ${r1(ya + 11)} L${r1(xr)} ${r1(ya + 8)} Z" fill="${W.biru}" stroke="${w}" stroke-width="1.8" stroke-linejoin="round"/>` +
    // judul di sampul kanan dan bintang kecil
    (xr - 50 > 6 ? `<path d="M53.5 ${r1(ya + 3)} h${r1((xr - 54) * 0.55)} M53.5 ${r1(ya + 5.4)} h${r1((xr - 54) * 0.35)}" stroke="${W.krim}" stroke-width="1.1" stroke-linecap="round"/>` + kilau(campur(50, xr, 0.6), ya + 8.2, 0.32, W.kuning) : '')
  // menutup buku: plak, debu kapur mengepul ke dua sisi
  if (u > 9.0 && u < 9.7) {
    const k = (u - 9.0) / 0.7
    for (const arah of [-1, 1]) {
      s += `<circle cx="${r1(50 + arah * (5 + 9 * k))}" cy="${r1(ya + 3 - 3 * k)}" r="${r1(1.4 + 2.6 * k)}" fill="none" stroke="${w}" stroke-width="1.2" opacity="${f2(1 - k)}"/>` +
        `<path d="M${r1(50 + arah * (4 + 5 * k))} ${r1(ya - 7 - 3 * k)} l${arah * 2} -2" stroke="${W.kuning}" stroke-width="1.4" stroke-linecap="round" opacity="${f2(1 - k)}"/>`
    }
  }
  return s
}
// Dari depan (dipamerkan): halaman terbuka, halaman kanan bergambar roket kecil.
const bukuDepan = (ki, ka, w, u) => {
  const ya = (ki.y + ka.y) / 2, t0 = ya - 5
  const f = ((u + 1) % 2) / 0.4
  return `<path d="M${r1(ki.x - 1)} ${r1(t0)} L50 ${r1(t0 + 3)} L${r1(ka.x + 1)} ${r1(t0)} L${r1(ka.x + 1)} ${r1(t0 + 14)} L50 ${r1(t0 + 17)} L${r1(ki.x - 1)} ${r1(t0 + 14)} Z" fill="${W.biru}" stroke="${w}" stroke-width="1.8" stroke-linejoin="round"/>` +
    `<path d="M${r1(ki.x)} ${r1(t0 + 1)} L50 ${r1(t0 + 4)} L${r1(ka.x)} ${r1(t0 + 1)} L${r1(ka.x)} ${r1(t0 + 13)} L50 ${r1(t0 + 16)} L${r1(ki.x)} ${r1(t0 + 13)} Z" fill="${W.krim}" stroke="${w}" stroke-width="1.6" stroke-linejoin="round"/><path d="M50 ${r1(t0 + 4)} V${r1(t0 + 16)}" stroke="${w}" stroke-width="1.4"/>` +
    `<path d="M${r1(ki.x + 3.5)} ${r1(t0 + 6)} h5 M${r1(ki.x + 3.5)} ${r1(t0 + 9)} h5 M${r1(ki.x + 3.5)} ${r1(t0 + 12)} h3.5" stroke="#9a94a6" stroke-width="1"/>` +
    // roket: badan merah, jendela biru, api kuning
    `<path d="M56 ${r1(t0 + 13)} l0 -5 q2.2 -3.6 4.4 0 l0 5 Z" fill="${W.merah}"/><circle cx="58.2" cy="${r1(t0 + 9.4)}" r=".9" fill="${W.biruMuda}"/>` +
    `<path d="M57 ${r1(t0 + 13.2)} l1.2 ${r1(1.8 + Math.sin(u * 20) * 0.5)} l1.2 -1.8 Z" fill="${W.kuning}"/>` +
    (f < 1 ? `<path d="M50 ${r1(t0 + 4)} Q${r1(50 + 12 * (1 - f * 2))} ${r1(t0 - 3 + f * 6)} ${r1(50 + 12 * (1 - f * 2))} ${r1(t0 + 3)}" fill="${W.krim}" stroke="${w}" stroke-width="1.4"/>` : '')
}

// ---------- benda: gelas dan teko ajaib (adegan "minum") ----------
// Gelas bening berisi air; dipegang di sisi kanan, dasar gelas sedikit di bawah tangan. rot dalam derajat.
const gelas = (x, y, rot, isi, w) => {
  const tinggi = 12 * Math.max(0, Math.min(1, isi)), atas = 2 - tinggi
  const tepiKi = -2.2 - (0.8 * tinggi) / 13, tepiKa = 4.2 + (0.8 * tinggi) / 13
  const air = isi > 0.02 ? `<path d="M-2.2 2 L4.2 2 L${r1(tepiKa)} ${r1(atas)} L${r1(tepiKi)} ${r1(atas)} Z" fill="${W.biruMuda}" opacity=".85"/><ellipse cx="1" cy="${r1(atas)}" rx="${r1((tepiKa - tepiKi) / 2)}" ry=".8" fill="#d6ecff"/>` : ''
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)})">` + air +
    `<path d="M-3 -11 L5 -11 L4.2 2 L-2.2 2 Z" fill="#ffffff" fill-opacity=".14" stroke="${w}" stroke-width="1.5" stroke-linejoin="round"/>` +
    `<path d="M-1.6 -8.5 L-1.1 -0.5" stroke="#ffffff" stroke-width=".9" stroke-linecap="round" opacity=".7"/></g>`
}
const teko = (x, y, rot, skala, w) => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)}) scale(${skala.toFixed(2)})">` +
  `<path d="M-5.5 0.5 Q-8.5 -0.5 -10 -4" fill="none" stroke="${w}" stroke-width="3.6" stroke-linecap="round"/><path d="M-5.5 0.5 Q-8.5 -0.5 -10 -4" fill="none" stroke="${W.biru}" stroke-width="1.6" stroke-linecap="round"/>` +
  `<path d="M5.5 -2.5 q4.5 0.5 3 5 q-1 1.6 -3.4 1.6" fill="none" stroke="${w}" stroke-width="1.5"/>` +
  `<ellipse cx="0" cy="0" rx="6.4" ry="5" fill="${W.biru}" stroke="${w}" stroke-width="1.6"/>` +
  `<path d="M-4 -3.6 q4 -3 8 0" fill="${W.krim}" stroke="${w}" stroke-width="1.3"/><circle cx="0" cy="-6.6" r="1.3" fill="${W.kuning}" stroke="${w}" stroke-width="1"/>` +
  kilau(-2, 1, 0.32, W.kuning) + kilau(2.6, 2, 0.22, W.krim) + `</g>`
const ujungCerat = (x, y, rot) => { const a = (rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return [x + (-10 * c + 4 * s), y + (-10 * s - 4 * c)] }

// Linimasa adegan minum (detik). Satu sumber untuk pose dan gambar supaya mata, tangan, dan benda selalu sepakat.
const MINUM = {
  posTeko: (u) => {
    const datang = antara(u, 5.5, 6.4)
    const x = campur(98, 86, datang), y = campur(4, 36, datang) + Math.sin(u * 3) * 1.2
    const rot = -35 * antara(u, 6.5, 6.75) * (1 - antara(u, 7.95, 8.2))
    const skala = Math.min(antara(u, 5.45, 5.75), 1 - antara(u, 8.25, 8.5))
    return { x, y, rot, skala }
  },
  isi: (u) => {
    if (u < 1.75) return 0.9
    if (u < 3.4) return campur(0.9, 0.22, antara(u, 1.75, 2.1))
    if (u < 6.7) return campur(0.22, 0.12, antara(u, 3.5, 3.9))
    if (u < 11.6) return campur(0.12, 0.95, antara(u, 6.7, 8.0))
    return campur(0.95, 0.74, antara(u, 11.65, 11.9))
  },
  rotGelas: (u) => {
    if (u < 2.1) return -70 * antara(u, 1.2, 1.7)
    if (u < 3.3) return -70 * (1 - antara(u, 2.1, 2.6))
    if (u < 4.2) return 165 * antara(u, 3.3, 3.6) * (1 - antara(u, 3.9, 4.2)) + (u > 3.6 && u < 3.9 ? Math.sin(u * 40) * 8 : 0)
    if (u > 8.8 && u < 9.3) return -14 * Math.sin(((u - 8.8) / 0.5) * Math.PI)
    if (u < 11.2) return 0
    return -55 * antara(u, 11.2, 11.6) * (1 - antara(u, 11.95, 12.35))
  },
}
// Percikan air saat gelas menabrak layar muka: butir terlempar keluar lalu jatuh.
const percik = (u, mulai, n, x0, y0, w) => {
  const a = u - mulai
  if (a < 0 || a > 0.8) return ''
  let s = ''
  for (let i = 0; i < n; i++) {
    const sudut = -Math.PI * (0.1 + 0.8 * acakI(i + n)) , laju = 26 + 22 * acakI(i * 3 + 1)
    const x = x0 + Math.cos(sudut) * laju * a * (acakI(i) < 0.5 ? -1 : 1), y = y0 + Math.sin(sudut) * laju * a + 70 * a * a
    s += `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="1.4" ry="1.8" fill="${W.biruMuda}" stroke="${W.layar}" stroke-width=".4" opacity="${f2(1 - a / 0.8)}"/>`
  }
  return s + `<path d="M${r1(x0 - 6 - 8 * a)} ${r1(y0 + 2)} q${r1(6 + 8 * a)} ${r1(-7 - 6 * a)} ${r1(12 + 16 * a)} 0" fill="none" stroke="${W.biruMuda}" stroke-width="1.8" stroke-linecap="round" opacity="${f2(1 - a / 0.45)}"/>`
}
// Air menetes di layar muka: tiap tetes merayap lalu makin cepat, meninggalkan jejak basah; lepas dari dagu dan jatuh ke lantai.
const tetes = (u, mulai, n, w) => {
  let s = ''
  for (let i = 0; i < n; i++) {
    const a = u - mulai - i * 0.13
    if (a < 0 || a > 3.4) continue
    const x = 39 + acakI(i * 7 + 2) * 22, y0 = 47 + acakI(i * 5 + 3) * 10
    const y = y0 + 3 * a + 9 * a * a
    const jejak = f2(0.55 * (1 - a / 3.4))
    s += `<path d="M${r1(x)} ${r1(y0)} V${r1(Math.min(y, 71))}" stroke="${W.biruMuda}" stroke-width="1.3" stroke-linecap="round" opacity="${jejak}"/>`
    if (y < 92) s += `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx=".9" ry="1.4" fill="${W.biruMuda}"/>`
    else {
      // cincin cipratan kecil di lantai, 0,3 detik
      const tLantai = (-3 + Math.sqrt(9 + 36 * (92 - y0))) / 18, k = (a - tLantai) / 0.3
      if (k < 1) s += `<ellipse cx="${r1(x)}" cy="92.5" rx="${r1(1 + 3 * k)}" ry="${r1(0.4 + 0.8 * k)}" fill="none" stroke="${W.biruMuda}" stroke-width="1" opacity="${f2(1 - k)}"/>`
    }
  }
  return s
}

export const AKTIVITAS = {
  garuk: {
    label: 'Scratch head',
    ekspresi: 'bingung',
    pose: (u) => ({ ka: [66 + Math.sin(u * 16) * 1.8, 25], sikuKa: 1, bentukKa: 'buka', rot: -6, mulut: 'datar', lKa: 0.25, lihat: [28, 18] }),
  },
  regang: {
    label: 'Stretch',
    ekspresi: 'ngantuk',
    pose: (u) => u < 0.35
      ? { ki: [24, 84], ka: [76, 84], sq: 0.08, mata: 'buka' } // ambil ancang-ancang
      : { ki: [31, 10], ka: [69, 10], bentukKi: 'buka', bentukKa: 'buka', sikuKi: 0.2, sikuKa: 0.2, sq: -0.07, mata: 'pejam', mulut: 'o', sKi: 6, sKa: 6, berat: false },
  },
  pinggang: {
    label: 'Hands on hips',
    ekspresi: 'bangga',
    pose: (u) => ({ ki: [31, 74], ka: [69, 74], sikuKi: 1, sikuKa: 1, rot: Math.sin(u * 1.6) * 4, mulut: 'senyum', lihat: 'kita' }),
  },
  lipat: {
    label: 'Arms crossed',
    ekspresi: 'marah',
    // merajuk: buang muka, sesekali melirik ke kita, lalu buang muka lagi
    pose: (u) => ({ ki: [61, 70], ka: [39, 72], sikuKi: -0.5, sikuKa: -0.5, mulut: 'datar', lKa: u % 1.2 < 0.2 ? 0.5 : 0, rot: -4, lihat: (u % 2.6) > 1.9 && (u % 2.6) < 2.3 ? 'kita' : [0, 36] }),
  },
  pikir: {
    label: 'Thinking',
    ekspresi: 'bingung',
    pose: (u) => ({ ka: [56, 75], sikuKa: 1, bentukKa: 'tunjuk', ki: [62, 82], sikuKi: 1, rot: 4, mulut: 'datar', lihat: [74, 16] }),
    benda: (ki, ka, t, w) => teks(80, 22 + Math.sin(t * 3) * 1.5, '?', W.kuning, 12),
  },
  jam: {
    label: 'Check the time',
    ekspresi: 'kaget',
    pose: (u) => ({ ki: [42, 66], sikuKi: 1, ka: [46, 63 + Math.sin(u * 12) * 1.2], sikuKa: 1, bentukKa: 'tunjuk', mulut: 'o', lihat: [41, 67] }),
    benda: (ki, ka, t, w) => `<rect x="${r1(ki.x - 4.5)}" y="${r1(ki.y - 1.2)}" width="7" height="3.4" rx="1" fill="${W.merah}"/><circle cx="${r1(ki.x - 1)}" cy="${r1(ki.y + 0.5)}" r="2.8" fill="${W.krim}" stroke="${w}" stroke-width="1.4"/><path d="M${r1(ki.x - 1)} ${r1(ki.y + 0.5)} l0 -1.8 M${r1(ki.x - 1)} ${r1(ki.y + 0.5)} l${r1(Math.cos(t * 6) * 1.6)} ${r1(Math.sin(t * 6) * 1.6)}" stroke="${W.layar}" stroke-width="0.9" stroke-linecap="round"/>`,
  },
  teropong: {
    label: 'Look around',
    pose: (u) => ({ ka: [61, 31], sikuKa: 1, bentukKa: 'buka', rot: Math.sin(u * 1.3) * 8, dx: Math.sin(u * 1.3) * 3, lihat: [50 + Math.sin(u * 1.3) * 60, 34] }),
  },
  lap: {
    label: 'Wipe screen',
    ekspresi: 'malu',
    pose: (u) => ({ ka: [50 + Math.cos(u * 7) * 7, 51 + Math.sin(u * 7) * 5], bentukKa: 'buka', sikuKa: 1, mata: 'pejam', mulut: 'senyum' }),
    benda: (ki, ka, t, w) => kilau(41, 41, 0.8 + Math.abs(Math.sin(t * 5)) * 0.6, W.kuning) + kilau(60, 58, 0.5 + Math.abs(Math.cos(t * 4)) * 0.4, '#ffffff'),
  },
  tepuk: {
    label: 'Clap',
    ekspresi: 'senang',
    pose: (u) => {
      const g = 3.5 + 6 * Math.abs(Math.sin(u * 7))
      return { ki: [50 - g, 77], ka: [50 + g, 77], bentukKi: 'buka', bentukKa: 'buka', sikuKi: 1, sikuKa: 1, mata: 'senang', mulut: 'o', dy: -Math.abs(Math.sin(u * 7)) * 1.5, lihat: 'kita' }
    },
    // tiap kali telapak bertemu: garis hentak dan kilau kecil memancar dari titik temu
    benda: (ki, ka, t, w, d, u) => {
      const f = ((u * 7) % Math.PI) - 0.15
      if (f < 0 || f > 0.9) return ''
      const k = f / 0.9, cx = (ki.x + ka.x) / 2, cy = (ki.y + ka.y) / 2 - 2
      let s = ''
      for (const a of [-150, -115, -65, -30]) {
        const r = (a * Math.PI) / 180, c = Math.cos(r), si = Math.sin(r)
        s += `<path d="M${r1(cx + c * (5 + 5 * k))} ${r1(cy + si * (5 + 5 * k))} L${r1(cx + c * (9 + 8 * k))} ${r1(cy + si * (9 + 8 * k))}" stroke="${W.kuning}" stroke-width="2" stroke-linecap="round" opacity="${f2(1 - k)}"/>`
      }
      return s + kilau(cx + 9 + 3 * k, cy - 7 - 3 * k, 0.4 * (1 - k), W.krim)
    },
  },
  ketik: {
    label: 'Laptop',
    durasi: 10,
    // Layar menghadap Izubot: kita melihat punggung laptop, cahaya mint jatuh ke mukanya, mata memindai layar.
    // Di tengah, laptop diputar ke arah kita untuk dipamerkan seperti anak kecil yang bangga, lalu diputar balik.
    pose: (u) => {
      if (u > 4.6 && u < 7.8) {
        const lirikLayar = u > 5.9 && u < 6.35
        return { ki: [35, 84], ka: [64, 69], bentukKa: 'tunjuk', sikuKi: 1, sikuKa: 1, lihat: lirikLayar ? [50, 74] : 'kita', ekspresi: u > 6.35 ? 'bangga' : 'netral', mulut: 'lebar', dy: 6 - Math.abs(Math.sin(u * 6)) * 1.6, rot: Math.sin(u * 3) * 2, sila: 1, berat: false }
      }
      const jeda = u > 2.1 && u < 2.8
      const ketuk = jeda ? 0 : Math.sin(u * 22) * 1.3
      return {
        ki: [42, 79 + ketuk], ka: [58, 79 - ketuk], sikuKi: 1, sikuKa: 1, mulut: 'datar', sila: 1, dy: 6, berat: false,
        lihat: jeda ? [68, 22] : pindai(u, 50, 74, 20, 8), ekspresi: jeda ? 'bingung' : u > 2.8 && u < 3.15 ? 'kaget' : u > 7.8 ? 'senang' : 'netral',
      }
    },
    benda: (ki, ka, t, w, d, u) => {
      const s = sisi(u, 4.6, 7.4)
      return s < 0.5 ? cahaya(W.mint, 1 - 2 * s, t) + balik(50, 80, s, laptopBelakang(w, t), '') : ''
    },
    bendaTengah: (ki, ka, t, w, d, u) => {
      const s = sisi(u, 4.6, 7.4)
      return s >= 0.5 ? `<g transform="rotate(${r1(u > 5 && u < 7.3 ? Math.sin(u * 9) * 2.5 : 0)} 50 86)">${balik(50, 80, s, '', laptopDepan(w, u))}</g>` : ''
    },
  },
  baca: {
    label: 'Reading',
    durasi: 10.5,
    pose: (u) => {
      if (u > 4.4 && u < 7.4) {
        const naik = antara(u, 4.4, 4.8) * (1 - antara(u, 7.0, 7.4))
        const goyang = u > 4.8 && u < 7.0 ? Math.sin(u * 14) * 1.5 : 0
        return { ki: [38 + goyang, campur(80, 72, naik)], ka: [62 + goyang, campur(80, 72, naik)], sikuKi: 1, sikuKa: 1, lihat: u > 5.8 && u < 6.2 ? [50, 74] : 'kita', ekspresi: u > 6.2 ? 'senang' : 'netral', mulut: 'lebar', dy: -Math.abs(Math.sin(u * 5)) * 1.2, berat: false }
      }
      if (u > 8.8) {
        const tutup = antara(u, 8.8, 9.05)
        return { ki: [campur(38, 47, tutup), 80], ka: [campur(62, 53, tutup), 80], sikuKi: 1, sikuKa: 1, lihat: 'kita', ekspresi: u > 9.05 ? 'bangga' : 'netral', sq: u > 9.05 && u < 9.2 ? 0.06 : 0 }
      }
      return { ki: [38, 80], ka: [62, 80], sikuKi: 1, sikuKa: 1, lihat: pindai(u, 50, 78, 18, 6, 0.32, 4), rot: Math.sin(u * 0.8) * 2, ekspresi: u > 2.4 && u < 3.0 ? 'kaget' : 'netral', mulut: 'datar' }
    },
    bendaTengah: (ki, ka, t, w, d, u) => {
      const s = sisi(u, 4.4, 7.0)
      return balik((ki.x + ka.x) / 2, (ki.y + ka.y) / 2 + 3, s, bukuBelakang(ki, ka, w, u), bukuDepan(ki, ka, w, u))
    },
  },
  hp: {
    label: 'Phone',
    durasi: 9.5,
    pose: (u) => {
      if (u > 4.2 && u < 7.2) {
        const naik = antara(u, 4.2, 4.6) * (1 - antara(u, 6.8, 7.2))
        const goyang = u > 4.6 && u < 6.8 ? Math.sin(u * 16) * 2 : 0
        return { ka: [campur(62, 76, naik) + goyang, campur(72, 40, naik)], sikuKa: 1, ki: [30, 70], bentukKi: 'buka', lihat: naik > 0.5 ? (u > 5.6 && u < 5.95 ? [76, 34] : 'kita') : [62, 64], ekspresi: u > 5.95 ? 'bangga' : 'netral', mulut: 'lebar', dy: -Math.abs(Math.sin(u * 5)) * 1.4, berat: false }
      }
      const gulir = Math.floor(u * 2.5) % 2 ? -0.8 : 0.4
      return { ka: [62, 72 + gulir], sikuKa: 1, ki: DIAM.ki, lihat: pindai(u, 62, 64, 4, 4, 0.45, 2), ekspresi: u > 1.8 && u < 2.7 ? 'tertawa' : u > 7.2 ? 'malu' : 'netral', mulut: 'senyum' }
    },
    benda: (ki, ka, t, w, d, u) => {
      const s = sisi(u, 4.2, 6.8)
      // digambar 1,3x supaya terbaca di ukuran maskot; pusat skala di tangan yang memegangnya
      return (s < 0.5 ? cahaya(W.biruMuda, 1 - 2 * s, t) : '') + `<g transform="translate(${r1(ka.x)} ${r1(ka.y)}) scale(1.3) translate(${r1(-ka.x)} ${r1(-ka.y)})">` +
        balik(ka.x + 0.5, ka.y - 3.5, s, hpBelakang(ka.x, ka.y, w, t), hpDepan(ka.x, ka.y, w, t)) + '</g>'
    },
  },
  minum: {
    label: 'Drink (oops)',
    durasi: 13,
    // Izubot mencoba minum, tapi mukanya layar: air menabrak kaca, memercik dan menetes. Bingung, sedih, lalu teko
    // ajaib datang mengisi ulang. Bersulang ke kita, memeluk gelasnya, mencoba minum lagi dengan hati-hati: tetap tumpah.
    pose: (u) => {
      const tk = MINUM.posTeko(u)
      let ka = [68, 74], ki = DIAM.ki, bentukKi = 'bulat', lihat = [70, 66], ekspresi = 'senang', mata, sq = 0, dy = 0, rot
      if (u > 1.2 && u < 2.1) { ka = [57, 61]; lihat = 'kita'; ekspresi = 'netral'; mata = 'pejam' }
      if (u > 1.75 && u < 2.3) { ekspresi = 'kaget'; mata = undefined; sq = -0.05 }
      if (u >= 2.3 && u < 3.3) { lihat = [70, 64]; ekspresi = 'bingung' }
      if (u >= 3.3 && u < 4.2) { ka = [70 + Math.sin(u * 30) * (u > 3.6 && u < 3.9 ? 1.5 : 0), 66]; lihat = [72, 58]; ekspresi = 'bingung' }
      if (u >= 3.9 && u < 4.2) lihat = 'kita'
      if (u >= 4.2 && u < 5.5) { ka = [66, 78]; ki = [24, 84]; lihat = [58, 92]; ekspresi = 'sedih'; sq = 0.05; dy = 1.5; rot = -3 }
      if (u >= 5.5 && u < 6.4) { ka = [72, 66]; lihat = [tk.x, tk.y]; ekspresi = 'kaget' }
      if (u >= 6.4 && u < 8.3) { ka = [72, 66]; lihat = [76, 52]; ekspresi = 'kagum' }
      if (u >= 8.3 && u < 8.6) { ka = [72, 66]; lihat = [86, 36]; ekspresi = 'kagum' }
      if (u >= 8.6 && u < 9.7) { ka = [78, u < 9.0 ? 44 : 47]; ki = [20, 54]; bentukKi = 'buka'; lihat = 'kita'; ekspresi = u > 9.0 && u < 9.5 ? 'tertawa' : 'senang'; dy = u < 9.0 ? -2 : 0 }
      if (u >= 9.7 && u < 11.2) { ka = [64, 73]; ki = [57, 75]; lihat = [63, 66]; ekspresi = 'cinta'; rot = Math.sin(u * 3) * 3 }
      if (u >= 11.2 && u < 11.65) { ka = [57, 61]; lihat = 'kita'; ekspresi = 'netral'; mata = 'pejam' }
      if (u >= 11.65) { ka = u < 12.1 ? [57, 61] : [68, 74]; lihat = 'kita'; ekspresi = 'malu'; sq = u < 11.8 ? -0.04 : 0 }
      return { ka, ki, sikuKa: 1, sikuKi: 1, bentukKi, lihat, ekspresi, mata, sq, dy, rot, berat: !(u > 1.2 && u < 12.5) }
    },
    benda: (ki, ka, t, w, d, u) => {
      let s = ''
      // muka basah: kilap air memudar pelan
      if (u > 1.75 && u < 4.8) s += `<rect x="34" y="38" width="32" height="24" rx="8" fill="${W.biruMuda}" opacity="${f2(0.24 * (1 - (u - 1.75) / 3.05))}"/>`
      if (u > 11.75 && u < 13) s += `<rect x="34" y="38" width="32" height="24" rx="8" fill="${W.biruMuda}" opacity="${f2(0.16 * (1 - (u - 11.75) / 1.25))}"/>`
      s += tetes(u, 1.8, 6, w) + tetes(u, 11.8, 3, w)
      // satu tetes terakhir saat gelas dibalik
      if (u > 3.65 && u < 4.4) { const a = u - 3.65; s += `<ellipse cx="${r1(ka.x - 2)}" cy="${r1(ka.y - 9 + 60 * a * a)}" rx=".9" ry="1.3" fill="${W.biruMuda}" opacity="${f2(ka.y - 9 + 60 * a * a < 92 ? 1 : 0)}"/>` }
      s += gelas(ka.x, ka.y, MINUM.rotGelas(u), MINUM.isi(u), w)
      s += percik(u, 1.72, 12, 50, 56, w) + percik(u, 11.7, 6, 50, 56, w)
      // teko ajaib: muncul dengan kilau, menuang, lalu hilang dalam kepulan
      const tk = MINUM.posTeko(u)
      if (tk.skala > 0.01) s += teko(tk.x, tk.y, tk.rot, tk.skala, w)
      if (u > 5.4 && u < 6.0) s += kilau(96, 8, 0.9 * Math.sin(((u - 5.4) / 0.6) * Math.PI), W.kuning)
      if (u > 6.7 && u < 8.0) {
        const [cx, cy] = ujungCerat(tk.x, tk.y, tk.rot), gx = ka.x + 1, gy = ka.y - 11
        s += `<path d="M${r1(cx)} ${r1(cy)} Q${r1(cx - 2 + Math.sin(u * 30) * 0.6)} ${r1((cy + gy) / 2)} ${r1(gx + 0.6)} ${r1(gy + 2)}" fill="none" stroke="${W.biruMuda}" stroke-width="1.6" stroke-linecap="round"/>`
      }
      if (u > 8.25 && u < 8.75) { const k = (u - 8.25) / 0.5; for (const [ax, ay] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1.4]]) s += kilau(86 + ax * 8 * k, 36 + ay * 7 * k, 0.5 * (1 - k), W.kuning) }
      // denting gelas saat bersulang
      if (u > 8.95 && u < 9.4) { const k = (u - 8.95) / 0.45; s += kilau(ka.x + 6, ka.y - 14, 0.7 * (1 - k), W.krim) + `<path d="M${r1(ka.x + 9)} ${r1(ka.y - 9)} l3 -1 M${r1(ka.x + 8)} ${r1(ka.y - 13)} l3 -3" stroke="${W.kuning}" stroke-width="1.3" stroke-linecap="round" opacity="${f2(1 - k)}"/>` }
      return s
    },
  },
  kopi: {
    label: 'Warm mug',
    ekspresi: 'senang',
    // memeluk cangkir hangat dengan dua tangan (tidak diminum: mukanya layar); uap sesekali menjadi hati
    pose: (u) => ({ ki: [44, 74], ka: [56, 74], sikuKi: 1, sikuKa: 1, mata: 'pejam', mulut: 'senyum', rot: Math.sin(u * 1.4) * 3, ekspresi: (u % 3) > 1.6 && (u % 3) < 2.6 ? 'cinta' : 'senang' }),
    bendaTengah: (ki, ka, t, w, d, u) => {
      const x = (ki.x + ka.x) / 2, y = (ki.y + ka.y) / 2
      const uap = (u % 3) / 3
      return `<path d="M${r1(x + 6)} ${r1(y - 4)} q4.5 1.5 0 6" fill="none" stroke="${w}" stroke-width="1.6"/>` +
        `<rect x="${r1(x - 6)}" y="${r1(y - 6)}" width="12" height="11" rx="2.2" fill="${W.kuning}" stroke="${w}" stroke-width="1.7"/><rect x="${r1(x - 5)}" y="${r1(y - 5.2)}" width="10" height="1.8" fill="${W.kopi}"/>` +
        `<path d="M${r1(x - 3)} ${r1(y - 1.5)} h6" stroke="${W.merah}" stroke-width="1.4" stroke-linecap="round"/>` +
        `<path d="M${r1(x - 1)} ${r1(y - 8)} q${r1(Math.sin(t * 4) * 2)} -3 0 -6 M${r1(x + 2)} ${r1(y - 8)} q${r1(Math.cos(t * 3.4) * 2)} -3 0 -6" fill="none" stroke="${w}" stroke-width="1.2" opacity=".6"/>` +
        (uap > 0.5 && uap < 0.9 ? hati(x + 1, y - 17 - (uap - 0.5) * 10, 0.6, W.merah).replace('/>', ` opacity="${f2(1 - (uap - 0.5) / 0.4)}"/>`) : '')
    },
  },
  joget: {
    label: 'Dance',
    ekspresi: 'senang',
    pose: (u) => {
      const s = Math.sin(u * 6)
      return { ki: [19, 58 + s * 16], ka: [81, 58 - s * 16], bentukKi: 'buka', bentukKa: 'buka', sikuKi: 0.6, sikuKa: 0.6, rot: s * 7, dy: -Math.abs(s) * 2, lKi: Math.max(0, s) * 0.6, lKa: Math.max(0, -s) * 0.6, mata: 'senang', mulut: 'o', berat: false }
    },
    benda: (ki, ka, t, w) => teks(84, 30 - (t * 8) % 12, '♪', W.kuning, 10) + teks(10, 36 - ((t * 8 + 6) % 12), '♫', W.merah, 9),
  },
  bahu: {
    label: 'Shrug',
    ekspresi: 'bingung',
    pose: (u) => ({ ki: [13, 64], ka: [87, 64], bentukKi: 'buka', bentukKa: 'buka', sikuKi: 0.5, sikuKa: 0.5, sq: u < 0.25 ? -0.06 : 0, mulut: 'datar', lihat: 'kita' }),
    benda: (ki, ka, t, w) => teks(46, 16, '?', W.kuning, 8),
  },
  lari: {
    label: 'Jog in place',
    pose: (u) => {
      const s = Math.sin(u * 10)
      return { ki: [30 + s * 3, 70 - s * 6], ka: [70 - s * 3, 70 + s * 6], sikuKi: 1, sikuKa: 1, dy: -Math.abs(s) * 2.5, lKi: Math.max(0, s) * 0.8, lKa: Math.max(0, -s) * 0.8, berat: false, mulut: 'o' }
    },
  },
  dengar: {
    label: 'Listen',
    // menyimak: tangan di "telinga" (baut kanan), badan condong, mengangguk; gelombang suara datang ke telinga
    pose: (u) => ({ ka: [83, 50], bentukKa: 'buka', sikuKa: 1, rot: 7, dx: 2, dy: (u % 1.4) < 0.22 ? 1.4 : 0, mulut: 'datar', ekspresi: (u % 3.2) > 2.3 ? 'senang' : 'netral' }),
    benda: (ki, ka, t, w, d, u) => [0, 1, 2].map((i) => {
      const k = (u * 1.1 + i / 3) % 1, r = 10 - 6 * k, cx = 84 + r * 0.6
      return `<path d="M${r1(cx)} ${r1(50 - r * 0.7)} q${r1(r * 0.45)} ${r1(r * 0.7)} 0 ${r1(r * 1.4)}" fill="none" stroke="${W.kuning}" stroke-width="1.4" stroke-linecap="round" opacity="${f2(Math.sin(k * Math.PI))}"/>`
    }).join(''),
  },
  proses: {
    label: 'Working on it',
    durasi: 6,
    // menyusun jawaban: mata jadi pemutar, sinyal memancar dari antena; di akhir "ting", ide ketemu
    pose: (u) => ({ ka: [57, 73], sikuKa: 1, bentukKa: 'tunjuk', ki: [40, 79], sikuKi: 1, rot: 3 + Math.sin(u * 2) * 1.5, mulut: 'datar', ant: Math.sin(u * 9) * 1.2, lihat: [74, 16], ekspresi: u > 4.8 ? 'senang' : 'memuat', sq: u > 4.8 && u < 4.95 ? -0.05 : 0 }),
    benda: (ki, ka, t, w, d, u) => (u < 4.8 ? [0, 1, 2].map((i) => {
      const k = (u * 1.4 + i / 3) % 1, r = 3 + 9 * k
      return `<path d="M${r1(50 - r)} ${r1(12 - r * 0.15)} q${r1(r)} ${r1(-r * 0.85)} ${r1(r * 2)} 0" fill="none" stroke="${W.biruMuda}" stroke-width="1.3" stroke-linecap="round" opacity="${f2(1 - k)}"/>`
    }).join('') : kilau(50, 4 - (u - 4.8) * 3, 1.1 * Math.min(1, (u - 4.8) / 0.2), W.kuning)),
  },
  surat: {
    label: 'New message',
    durasi: 7,
    pose: (u) => {
      if (u < 0.75) return { ka: [76, 48], bentukKa: 'buka', sikuKa: 0.6, lihat: [82, 10 + u * 50], ekspresi: 'kaget' }
      if (u < 3.2) return { ka: [64, 68], sikuKa: 1, lihat: [66, 62], ekspresi: u < 2.5 ? 'netral' : 'kagum', mulut: 'o' }
      if (u < 5.0) return { ka: [76 + Math.sin(u * 15) * 1.6, 44], sikuKa: 1, ki: [26, 58], bentukKi: 'buka', lihat: 'kita', ekspresi: 'cinta', dy: -Math.abs(Math.sin(u * 5)) * 1.4, berat: false }
      return { ka: [57, 72], ki: [45, 74], sikuKa: 1, sikuKi: 1, lihat: [52, 66], ekspresi: 'senang', mata: 'pejam', rot: Math.sin(u * 2.4) * 3 }
    },
    benda: (ki, ka, t, w, d, u) => {
      // amplop jatuh dari kanan atas ke tangan, dibuka, sebuah hati melompat keluar
      const tangkap = antara(u, 0, 0.7)
      const x = u < 0.7 ? campur(84, ka.x + 2, tangkap) : ka.x + 2, y = u < 0.7 ? campur(-4, ka.y - 4, tangkap * tangkap) : ka.y - 4
      const buka = antara(u, 2.0, 2.4)
      let s = u < 0.3 ? kilau(84, -4, 1.1 * Math.sin((u / 0.3) * Math.PI), W.kuning) : ''
      if (u > 2.4 && u < 3.4) { const k = (u - 2.4) / 1.0; s += hati(x, y - 6 - 12 * hal(k), 0.9 + 0.3 * k, W.merah).replace('/>', ` opacity="${f2(1.6 - 1.6 * k)}"/>`) }
      s += `<rect x="${r1(x - 6)}" y="${r1(y - 4)}" width="12" height="8" rx="1" fill="${W.krim}" stroke="${w}" stroke-width="1.5"/>` +
        `<path d="M${r1(x - 6)} ${r1(y - 4)} L${r1(x)} ${r1(y - 4 + 4.4 - 8.8 * buka)} L${r1(x + 6)} ${r1(y - 4)}" fill="${buka > 0.5 ? '#e6dccb' : W.krim}" stroke="${w}" stroke-width="1.3" stroke-linejoin="round"/>` +
        (buka < 0.5 ? hati(x, y - 0.5, 0.45, W.merah) : '')
      return s
    },
  },
  antena: {
    label: 'Bad signal',
    durasi: 6,
    // sinyal jelek: muka penuh semut, ketuk kepala dua kali, betulkan antena, gambar kembali jernih
    pose: (u) => {
      if (u < 1.9) {
        const ketuk = [0.7, 1.25].some((k) => u > k && u < k + 0.12)
        return { ka: [64, ketuk ? 30 : 23], bentukKa: 'bulat', sikuKa: 1, ekspresi: 'galat', sq: ketuk ? 0.06 : 0, lihat: 'kita' }
      }
      if (u < 2.5) return { ka: [52, 16], bentukKa: 'buka', sikuKa: 0.4, ekspresi: 'galat', ant: Math.sin(u * 30) * 5, lihat: [50, 10] }
      if (u < 4.2) return { ka: DIAM.ka, ekspresi: 'senang', lihat: 'kita', sq: u < 2.65 ? -0.05 : 0 }
      return { ki: [31, 74], ka: [69, 74], sikuKi: 1, sikuKa: 1, ekspresi: 'bangga', lihat: 'kita' }
    },
    benda: (ki, ka, t, w, d, u) => {
      if (u > 2.5) return u < 3.0 ? kilau(66, 34, 0.9 * Math.sin(((u - 2.5) / 0.5) * Math.PI), W.kuning) : ''
      // semut: garis pendek acak berganti 12 kali sedetik, menutup layar muka
      const b = Math.floor(t * 12)
      let s = `<rect x="35" y="39" width="30" height="22" rx="7" fill="${W.layar}" opacity=".55"/>`
      for (let i = 0; i < 16; i++) {
        const x = 36 + acakI(b * 31 + i) * 24, y = 40 + acakI(b * 17 + i * 3) * 20
        s += `<path d="M${r1(x)} ${r1(y)} h${r1(1.5 + acakI(b + i * 7) * 4)}" stroke="${i % 5 ? w : W.biruMuda}" stroke-width="1" opacity=".75"/>`
      }
      if (u > 0.7 && u < 1.8) s += teks(70, 26, '!', W.kuning, 9)
      return s
    },
  },
  panas: {
    label: 'Overheating',
    durasi: 6,
    // kepanasan: muka memerah, uap mengepul dari kepala, mengipas diri; lalu dingin lagi
    pose: (u) => ({ ka: [72 + Math.sin(u * 14) * 2.5, 46], sikuKa: 1, ki: [30, 76], sikuKi: 1, bentukKi: 'buka', ekspresi: u > 4.5 ? 'senang' : 'cemas', lihat: u > 4.5 ? 'kita' : [50, 8], sq: Math.sin(u * 14) * 0.012 }),
    benda: (ki, ka, t, w, d, u) => {
      const panas = 1 - antara(u, 4.2, 5.0)
      const sudut = Math.sin(u * 14) * 28
      return `<rect x="34" y="38" width="32" height="24" rx="8" fill="${W.merah}" opacity="${f2(panas * (0.16 + 0.06 * Math.sin(t * 9)))}"/>` +
        `<g transform="translate(${r1(ka.x)} ${r1(ka.y)}) rotate(${r1(sudut - 20)})"><path d="M0 0 L-7 -9 A11.4 11.4 0 0 1 7 -9 Z" fill="${W.kuning}" stroke="${w}" stroke-width="1.4" stroke-linejoin="round"/>` +
        `<path d="M0 0 L-3.6 -10.4 M0 0 L0 -11.4 M0 0 L3.6 -10.4" stroke="${W.merah}" stroke-width=".8"/></g>`
    },
    bendaLuar: (t, u = 0) => {
      const panas = 1 - antara(u, 4.2, 5.0)
      return [0, 1, 2].map((i) => {
        const k = (u * 0.9 + i / 3) % 1
        return `<circle cx="${r1(38 + i * 12 + Math.sin(u * 3 + i) * 2)}" cy="${r1(24 - k * 16)}" r="${r1(2 + 3 * k)}" fill="none" stroke="#f5f0e6" stroke-width="1.3" opacity="${f2(panas * (1 - k) * 0.8)}"/>`
      }).join('')
    },
  },
  yoyo: {
    label: 'Yo-yo',
    durasi: 6.5,
    // mata mengikuti yo-yo turun naik; tangan menyentak saat yo-yo kembali
    pose: (u) => {
      const f = (u % 1.3) / 1.3, L = 26 * Math.sin(Math.PI * f)
      return { ka: [72, 60 - (f < 0.12 ? (0.12 - f) * 30 : 0)], sikuKa: 1, lihat: [72, 60 + L], ekspresi: u > 5.2 ? 'bangga' : 'netral', mulut: f > 0.35 && f < 0.65 ? 'o' : 'lebar' }
    },
    benda: (ki, ka, t, w, d, u) => {
      const f = (u % 1.3) / 1.3, L = 26 * Math.sin(Math.PI * f), y = ka.y + 2 + L
      const a = u * 1400
      return `<path d="M${r1(ka.x)} ${r1(ka.y + 1)} V${r1(y)}" stroke="${w}" stroke-width=".7"/>` +
        `<g transform="translate(${r1(ka.x)} ${r1(y + 3)}) rotate(${r1(a % 360)})"><circle r="3.4" fill="${W.merah}" stroke="${w}" stroke-width="1.3"/><path d="M-3 0 H3" stroke="${W.krim}" stroke-width="1.1"/></g>`
    },
  },
  gelembung: {
    label: 'Bubbles',
    durasi: 7,
    pose: (u) => {
      const tiup = (u % 1.1) < 0.45
      const n = Math.max(0, Math.floor((u - 0.4) / 0.45)), a = u - (0.4 + n * 0.45)
      return { ka: [60, 62], sikuKa: 1, mulut: tiup ? 'o' : 'senyum', ekspresi: u > 3 ? 'kagum' : 'senang', lihat: [64 + a * 9, 52 - a * 7] }
    },
    benda: (ki, ka, t, w, d, u) => {
      const rx = ka.x + 4, ry = ka.y - 10.5
      let s = `<path d="M${r1(ka.x)} ${r1(ka.y)} L${r1(rx - 1)} ${r1(ry + 2)}" stroke="${W.merah}" stroke-width="1.4" stroke-linecap="round"/><circle cx="${r1(rx)}" cy="${r1(ry)}" r="2.3" fill="none" stroke="${W.merah}" stroke-width="1.2"/>`
      const warna = [W.biruMuda, W.mint, W.kuning]
      for (let i = 0; i < 14; i++) {
        const a = u - (0.4 + i * 0.45), umur = 2.2 + (i % 2) * 0.6
        if (a < 0 || a > umur + 0.2) continue
        const x = rx + a * 9 + Math.sin(a * 3 + i) * 2 + (i % 3) * 2, y = ry - a * 7 - a * a, r = 1.4 + 1.6 * (1 - Math.exp(-3 * a)) + (i % 3) * 0.5
        if (a < umur) s += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="#ffffff" fill-opacity=".1" stroke="${warna[i % 3]}" stroke-width=".9"/><path d="M${r1(x - r * 0.4)} ${r1(y - r * 0.5)} q${r1(r * 0.3)} ${r1(-r * 0.3)} ${r1(r * 0.6)} 0" fill="none" stroke="#ffffff" stroke-width=".6"/>`
        else { const k = (a - umur) / 0.2; for (const sd of [0, 1.57, 3.14, 4.71]) s += `<path d="M${r1(x + Math.cos(sd) * r)} ${r1(y + Math.sin(sd) * r)} l${r1(Math.cos(sd) * 1.6)} ${r1(Math.sin(sd) * 1.6)}" stroke="${warna[i % 3]}" stroke-width=".8" opacity="${f2(1 - k)}"/>` }
      }
      return s
    },
  },
  angkat: {
    label: 'Lift weights',
    durasi: 6,
    pose: (u) => {
      if (u < 0.6) return { ki: [30, 86], ka: [70, 86], sikuKi: 1, sikuKa: 1, sq: 0.1, lKi: 0.6, lKa: 0.6, ekspresi: 'cemas', berat: false, lihat: [50, 90] }
      if (u < 2.0) return { ki: [30 + Math.sin(u * 40) * 0.4, 66], ka: [70 + Math.sin(u * 40) * 0.4, 66], sikuKi: 1, sikuKa: 1, ekspresi: 'cemas', berat: false, lihat: 'kita' }
      if (u < 3.6) {
        const getar = u > 2.5 ? Math.sin(u * 45) * 0.8 : 0
        return { ki: [30 + getar, 22], ka: [70 + getar, 22], sikuKi: 0.3, sikuKa: 0.3, sq: -0.05, ekspresi: u > 3.0 ? 'bangga' : 'cemas', berat: false, lihat: u > 3.0 ? 'kita' : [50, 14] }
      }
      if (u < 4.3) return { ki: [22, 40], ka: [78, 40], bentukKi: 'buka', bentukKa: 'buka', sikuKi: 0.5, sikuKa: 0.5, ekspresi: u < 4.0 ? 'kaget' : 'senang', sq: u > 3.9 && u < 4.05 ? 0.08 : 0, lihat: [50, 90] }
      return { ki: [31, 74], ka: [69, 74], sikuKi: 1, sikuKa: 1, ekspresi: 'bangga', lihat: 'kita' }
    },
    bendaTengah: (ki, ka, t, w, d, u) => {
      let x0, x1, y, lepas = u >= 3.6
      if (!lepas) { x0 = ki.x - 7; x1 = ka.x + 7; y = (ki.y + ka.y) / 2 }
      else { const a = u - 3.6; x0 = 23; x1 = 77; y = Math.min(88, 22 + 340 * a * a) }
      const lentur = lepas ? 0 : 1.5
      let s = `<path d="M${r1(x0)} ${r1(y + lentur)} Q50 ${r1(y - lentur)} ${r1(x1)} ${r1(y + lentur)}" fill="none" stroke="${w}" stroke-width="1.8" stroke-linecap="round"/>`
      for (const x of [x0 + 2, x1 - 5]) s += `<rect x="${r1(x)}" y="${r1(y - 5 + lentur)}" width="3" height="10" rx="1" fill="${W.merah}" stroke="${w}" stroke-width="1.2"/>`
      if (lepas && u > 3.9 && u < 4.5) {
        const k = (u - 3.9) / 0.6
        for (const arah of [-1, 1]) s += `<circle cx="${r1(50 + arah * (20 + 10 * k))}" cy="${r1(90 - 3 * k)}" r="${r1(1.5 + 3 * k)}" fill="none" stroke="${w}" stroke-width="1.2" opacity="${f2(1 - k)}"/>`
        s += teks(42, 100 - 4 * k, 'thud', W.kuning, 6).replace('<text', `<text opacity="${f2(1 - k)}"`)
      }
      return s
    },
  },
  meditasi: {
    label: 'Meditate',
    // duduk bersila sambil melayang; tangan terbuka di atas lutut
    pose: (u) => ({ ki: [24, 79], ka: [76, 79], bentukKi: 'buka', bentukKa: 'buka', sikuKi: 0.4, sikuKa: 0.4, dy: -8 + Math.sin(u * 1.6) * 2, sila: 1, mata: 'pejam', mulut: 'senyum', berat: false }),
    benda: (ki, ka, t, w) => kilau(12, 34 + Math.sin(t * 2) * 3, 0.7, W.kuning) + kilau(88, 44 + Math.cos(t * 2.3) * 3, 0.6, W.kuning) + kilau(20, 18, 0.45, W.biruMuda) + kilau(84, 20, 0.4, W.mint),
  },
  tidur: {
    label: 'Doze off (zero-g)',
    durasi: 11,
    // Tertidur lalu melayang seperti di gravitasi nol: naik pelan, miring, berputar satu putaran penuh sangat pelan,
    // lalu kembali tegak dan turun ke posisi awal, juga pelan. Tangan dan kaki mengambang lepas.
    pose: (u) => {
      const naik = Math.min(1, u / 2.2), turun = u > 9 ? Math.min(1, (u - 9) / 2) : 0
      const putar = u < 2.5 ? 0 : u < 8.5 ? hal((u - 2.5) / 6) * -360 : -360
      const ambang = Math.sin(u * 1.1)
      return {
        ki: [22 + ambang * 3, 70 + Math.sin(u * 0.9) * 4], ka: [78 - ambang * 3, 72 + Math.cos(u * 0.8) * 4], sikuKi: 0.5, sikuKa: 0.5,
        bentukKi: 'buka', bentukKa: 'buka',
        rot: putar - 14 * hal(naik) * (1 - hal(turun)) + ambang * 3,
        dy: (-16 * hal(naik) + 16 * hal(turun)) + Math.sin(u * 1.3) * 1.5,
        dx: Math.sin(u * 0.7) * 3 * (1 - turun),
        sKi: 18 + Math.sin(u * 0.9) * 10, sKa: 18 - Math.sin(u * 1.0) * 10, lKi: 0.35 + ambang * 0.2, lKa: 0.35 - ambang * 0.2,
        mata: 'pejam', ekspresi: 'ngantuk', mulut: 'o', berat: false, sq: Math.sin(u * 1.2) * 0.02, putar: true,
      }
    },
    bendaLuar: (t) => teks(76 + Math.sin(t) * 2, 26 - (t * 5) % 8, 'z', W.biruMuda, 9) + teks(84, 18 - (t * 3) % 6, 'z', W.biru, 7),
  },
}

// Pustaka tambahan: variasi tidur, kerja, main, dan varian aktivitas lama. Semua bergabung ke satu AKTIVITAS.
Object.assign(AKTIVITAS, TIDUR, KERJA, MAIN, VARIAN)
AKTIVITAS.tidur.keluarga = 'tidur'
for (const [k, kel] of [['baca', 'baca'], ['ketik', 'ketik'], ['hp', 'hp'], ['regang', 'regang'], ['kopi', 'kopi'], ['minum', 'kopi'], ['jam', 'tunggu'], ['surat', 'pesan'], ['joget', 'musik'], ['pikir', 'mikir'], ['garuk', 'mikir'], ['proses', 'mikir'], ['bahu', 'mikir'], ['lari', 'olahraga'], ['angkat', 'olahraga'], ['antena', 'rawat'], ['panas', 'badan']]) AKTIVITAS[k].keluarga = kel

// Keluarga: nama keluarga ke daftar aktivitas. Auto memilih keluarga dulu, baru variasinya (lihat pegas.js).
export const KELUARGA = {}
for (const [k, a] of Object.entries(AKTIVITAS)) (KELUARGA[a.keluarga ?? k] ??= []).push(k)
export const URUTAN_ACAK = Object.keys(AKTIVITAS)
export { DIAM, MINUM }
