// Varian untuk keluarga aktivitas lama (baca, ketik, HP, peregangan, menunggu). Auto memilih keluarga dulu, lalu
// salah satu variasinya, jadi Izubot tidak membaca buku yang sama terus. Prinsip dari riset (maskot/riset-idle.md):
// variasi di dalam satu keadaan, bukan hanya antar keadaan (Microsoft Agent "Use natural variation"), dan
// regangan lebih wajar sesudah menguap (DEV, ArkfulDodger 2022).

import { r1, f2, W, teks, kilau, hati, hal, antara, campur, acakI, pindai, cahaya } from './bantu.js'

export const VARIAN = {
  // ---------------- baca ----------------
  bacaKoran: {
    label: 'Reading: newspaper',
    keluarga: 'baca',
    durasi: 9,
    // Koran lebar dipegang dua tangan menutup separuh bawah muka; mata mengintip di atasnya dan memindai kolom.
    // Halaman dibalik dengan kibasan. Koran diturunkan sebentar untuk melirik kita, lalu naik lagi.
    pose: (u) => {
      const intip = u > 5.0 && u < 6.6
      const y = intip ? campur(66, 80, antara(u, 5.0, 5.4) * (1 - antara(u, 6.2, 6.6))) : 66
      const kibas = u > 2.8 && u < 3.4 ? Math.sin(((u - 2.8) / 0.6) * Math.PI * 2) * 3 : 0
      return { ki: [26 + kibas, y], ka: [74 + kibas, y], sikuKi: 1, sikuKa: 1, lihat: intip ? 'kita' : pindai(u, 50, 50, 22, 4, 0.26, 5), ekspresi: intip ? 'jahil' : 'netral', mulut: 'datar' }
    },
    bendaTengah: (ki, ka, t, w, d, u) => {
      const y = (ki.y + ka.y) / 2, x0 = ki.x + 1, x1 = ka.x - 1, lipat = u > 2.8 && u < 3.4 ? Math.sin(((u - 2.8) / 0.6) * Math.PI) : 0
      let s = `<path d="M${r1(x0)} ${r1(y - 9)} L50 ${r1(y - 7.6 - lipat * 3)} L${r1(x1)} ${r1(y - 9)} L${r1(x1)} ${r1(y + 18)} L50 ${r1(y + 19)} L${r1(x0)} ${r1(y + 18)} Z" fill="${W.krim}" stroke="${w}" stroke-width="1.5" stroke-linejoin="round"/>`
      s += `<path d="M50 ${r1(y - 7.6 - lipat * 3)} V${r1(y + 19)}" stroke="#c9bfae" stroke-width="1"/>`
      // judul besar dan kolom berita di dua halaman
      s += `<rect x="${r1(x0 + 3)}" y="${r1(y - 6)}" width="${r1(50 - x0 - 6)}" height="3" fill="${W.layar}"/><rect x="53" y="${r1(y - 6)}" width="${r1(x1 - 56)}" height="3" fill="${W.merah}"/>`
      for (let i = 0; i < 4; i++) for (const [a, b] of [[x0 + 3, 47], [53, x1 - 3]]) s += `<path d="M${r1(a)} ${r1(y + i * 3.6)} H${r1(b - (i === 3 ? 6 : 0))}" stroke="#9a94a6" stroke-width="1"/>`
      s += `<rect x="${r1(x1 - 10)}" y="${r1(y + 0.5)}" width="7" height="6" fill="${W.biru}"/>`
      return s
    },
  },

  bacaGulungan: {
    label: 'Reading: very long docs',
    keluarga: 'baca',
    durasi: 9,
    // Membuka gulungan dokumentasi: kertasnya terus terurai sampai jatuh ke lantai dan menggulung di kaki.
    // Mata memindai turun, turun, turun. Bosan, lalu kertas tergulung kembali dengan cepat "srrrt", Izubot
    // terhentak dan mengangkat bahu.
    pose: (u) => {
      const panjang = GULUNG(u)
      if (u < 6.4) return { ki: [38, 62], ka: [62, 62], sikuKi: 1, sikuKa: 1, lihat: [50, Math.min(94, 64 + panjang * 0.9 + Math.sin(u * 6) * 2)], ekspresi: u > 4.6 ? 'bosan' : 'netral', rot: u > 3 ? 4 : 0 }
      if (u < 7.0) return { ki: [38, 62], ka: [62, 62], sikuKi: 1, sikuKa: 1, lihat: [50, 64], ekspresi: 'kaget', sq: u < 6.6 ? -0.07 : 0 }
      return { ki: [13, 64], ka: [87, 64], bentukKi: 'buka', bentukKa: 'buka', sikuKi: 0.5, sikuKa: 0.5, ekspresi: 'bingung', lihat: 'kita' }
    },
    bendaTengah: (ki, ka, t, w, d, u) => {
      if (u > 7.0) return ''
      const panjang = GULUNG(u), y0 = 62, yLantai = 94
      const turun = Math.min(panjang, yLantai - y0), sisa = Math.max(0, panjang - turun)
      let s = `<rect x="37" y="${y0 - 3}" width="26" height="5" rx="2.5" fill="${W.kopi}" stroke="${w}" stroke-width="1"/>`
      s += `<rect x="39" y="${y0}" width="22" height="${r1(turun)}" fill="${W.krim}" stroke="${w}" stroke-width="1.1"/>`
      for (let y = y0 + 4; y < y0 + turun - 2; y += 4) s += `<path d="M42 ${y} h${r1(8 + acakI(y) * 8)}" stroke="#9a94a6" stroke-width=".9"/>`
      // sisa kertas menumpuk dan menggulung di lantai
      if (sisa > 0) for (let i = 0; i < Math.min(6, sisa / 8); i++) s += `<ellipse cx="${r1(50 + (i % 2 ? 1 : -1) * (6 + i * 4))}" cy="${r1(yLantai - 1 - i * 0.6)}" rx="${r1(5 + i)}" ry="2.4" fill="${W.krim}" stroke="${w}" stroke-width="1"/>`
      return s
    },
    bendaLuar: (t, u) => (u > 6.4 && u < 7.0 ? teks(64, 40, 'srrrt', W.kuning, 6) : ''),
  },

  // ---------------- ketik ----------------
  ketikCepat: {
    label: 'Typing: hacker mode',
    keluarga: 'ketik',
    durasi: 8,
    // Papan ketik melayang di depan, dua tangan mengetik sangat cepat sampai kabur; panel kode di kanan atas
    // terisi baris demi baris dengan warna. Percik di ujung jari. Diakhiri satu ketukan Enter besar: panel hijau.
    pose: (u) => {
      const ketuk = Math.sin(u * 40) * 2
      if (u < 6.2) return { ki: [41, 79 + ketuk], ka: [59, 79 - ketuk], sikuKi: 1, sikuKa: 1, lihat: [86, 14 + (Math.floor(u * 3) % 4) * 4], ekspresi: u > 4 ? 'jahil' : 'netral', mulut: 'datar', rot: Math.sin(u * 2) * 2, berat: false }
      if (u < 6.5) return { ka: [62, 66], sikuKa: 1, ki: [41, 79], lihat: [62, 80], ekspresi: 'jahil' }
      if (u < 6.75) return { ka: [62, 82], sikuKa: 1, ki: [41, 79], lihat: [62, 80], sq: 0.08, ekspresi: 'jahil' }
      return { ka: [62, 70], ki: [41, 79], lihat: [86, 14], ekspresi: 'bangga', sikuKa: 1 }
    },
    bendaTengah: (ki, ka, t, w, d, u) => `<path d="M30 83 L70 83 L74 90 L26 90 Z" fill="${W.layar}" stroke="${w}" stroke-width="1.4" stroke-linejoin="round"/>` +
      [0, 1, 2].map((r) => `<path d="M${30 + r} ${85 + r * 1.6} H${70 - r}" stroke="${w}" stroke-width=".7" stroke-dasharray="2.2 1" opacity=".55"/>`).join('') +
      (u < 6.2 && Math.floor(u * 9) % 2 ? kilau(ki.x + (Math.floor(u * 13) % 2 ? 2 : -2), ki.y - 4, 0.35, W.kuning) + kilau(ka.x - 2, ka.y - 4, 0.3, W.mint) : ''),
    bendaLuar: (t, u) => {
      const n = Math.min(7, Math.floor(u * 1.3)), selesai = u > 6.7
      let s = `<rect x="70" y="0" width="34" height="34" rx="3" fill="${W.layar}" stroke="${selesai ? W.mint : W.krim}" stroke-width="1.3"/><circle cx="74" cy="3.6" r=".9" fill="${W.merah}"/><circle cx="77" cy="3.6" r=".9" fill="${W.kuning}"/><circle cx="80" cy="3.6" r=".9" fill="${W.mint}"/>`
      for (let i = 0; i < n; i++) s += `<path d="M${74 + (i % 3) * 2} ${8 + i * 3.4} h${r1(6 + acakI(i * 5) * 16)}" stroke="${[W.biruMuda, W.mint, W.kuning, W.merah][i % 4]}" stroke-width="1.4" stroke-linecap="round"/>`
      if (selesai) s += `<path d="M94 26 l2 2 l4.5 -5" fill="none" stroke="${W.mint}" stroke-width="1.8" stroke-linecap="round"/>` + (u < 7.2 ? kilau(62, 78, 1.2 * Math.sin(((u - 6.7) / 0.5) * Math.PI), W.kuning) : '')
      return s
    },
  },

  mesinTik: {
    label: 'Typing: typewriter',
    keluarga: 'ketik',
    durasi: 9,
    // Mesin tik merah di atas meja kecil. Mengetik dua jari pelan, kertas naik baris demi baris. Di ujung baris
    // "ting", tangan kiri mendorong tuas: kertas bergeser kembali ke kiri. Dua kali, lalu kertas ditarik dan dibaca.
    pose: (u) => {
      const f = u % 3.2
      if (u > 6.6) return { ki: [32, 72], ka: [68, 72], sikuKi: 1, sikuKa: 1, lihat: [50, 74], ekspresi: 'bangga' }
      if (f > 2.6) return { ki: [28, 72 - (f > 2.8 ? 0 : 3)], sikuKi: 1, ka: [64, 82], lihat: [30, 72], ekspresi: 'netral', rot: f > 2.8 ? 4 : 0 }
      const tik = Math.floor(u * 4) % 2
      return { ki: [44, tik ? 80 : 84], ka: [56, tik ? 84 : 80], sikuKi: 1, sikuKa: 1, bentukKi: 'tunjuk', bentukKa: 'tunjuk', lihat: [MESIN(u).x, 70], ekspresi: 'netral', mulut: 'datar' }
    },
    bendaTengah: (ki, ka, t, w, d, u) => {
      const m = MESIN(u)
      // kertas di bawah layar muka; saat dicabut dan dibaca, dipegang di depan dada
      const atas = u > 6.6 ? 66 : 70 - m.baris * 2
      let s = `<rect x="${r1(30 + m.geser)}" y="${r1(atas)}" width="40" height="${r1(84 - atas)}" fill="${W.krim}" stroke="${w}" stroke-width="1"/>`
      for (let i = 0; i < m.baris; i++) s += `<path d="M${r1(34 + m.geser)} ${r1(atas + 3 + i * 3)} h${i === m.baris - 1 && u <= 6.6 ? r1(m.panjang) : 28}" stroke="${W.layar}" stroke-width="1"/>`
      if (u <= 6.6) s += `<path d="M24 82 H76 L72 92 H28 Z" fill="${W.merah}" stroke="${w}" stroke-width="1.5" stroke-linejoin="round"/><rect x="${r1(22 + m.geser)}" y="76" width="56" height="5" rx="2.5" fill="${W.layar}" stroke="${w}" stroke-width="1.2"/>` +
        `<path d="M${r1(20 + m.geser)} 78 l-4 -4" stroke="${W.perak}" stroke-width="1.6" stroke-linecap="round"/>` + [0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${33 + i * 7}" cy="87" r="1.6" fill="${W.krim}"/>`).join('')
      return s
    },
    bendaLuar: (t, u) => { const f = u % 3.2; return u < 6.6 && f > 2.5 && f < 2.9 ? teks(4, 64, 'ting', W.kuning, 6) : '' },
  },

  // ---------------- HP ----------------
  hpTelepon: {
    label: 'Phone: a call',
    keluarga: 'hp',
    durasi: 9,
    // HP berdering (getar dan garis), diangkat ke "telinga" (baut kanan). Mengangguk, bicara, tertawa sampai
    // badan berguncang, mengangguk lagi, lalu menutup telepon dan melambai kecil ke HP.
    pose: (u) => {
      if (u < 1.2) return { ka: [76, 80 + Math.sin(u * 50) * 1.2], sikuKa: 1, lihat: [76, 78], ekspresi: 'kaget' }
      if (u < 7.6) {
        const bicara = (u > 2.4 && u < 3.8) || (u > 5.6 && u < 7.0)
        const tawa = u > 3.9 && u < 5.3
        return { ka: [80, 48], sikuKa: 1, ki: tawa ? [36, 72] : [24, 80 + Math.sin(u * 4) * 2], sikuKi: 1, bentukKi: bicara ? 'buka' : 'bulat', lihat: [90, 40], rot: 6 + (tawa ? Math.sin(u * 20) * 2 : 0), dy: !bicara && !tawa ? Math.abs(Math.sin(u * 4)) * 1.2 : 0, mulut: bicara ? (Math.floor(u * 6) % 2 ? 'o' : 'datar') : undefined, ekspresi: tawa ? 'tertawa' : 'senang' }
      }
      return { ka: [70, 70], sikuKa: 1, ki: [24, 80], lihat: [70, 66], ekspresi: 'senang' }
    },
    benda: (ki, ka, t, w, d, u) => {
      const hp = `<rect x="${r1(ka.x - 3)}" y="${r1(ka.y - 8)}" width="7" height="12" rx="1.8" fill="${W.merah}" stroke="${w}" stroke-width="1.3"/>`
      let s = hp
      if (u < 1.2) s += `<path d="M${r1(ka.x - 6)} ${r1(ka.y - 9)} l-2 -2 M${r1(ka.x + 7)} ${r1(ka.y - 9)} l2 -2 M${r1(ka.x - 6)} ${r1(ka.y)} l-2 1 M${r1(ka.x + 7)} ${r1(ka.y)} l2 1" stroke="${W.kuning}" stroke-width="1.2" stroke-linecap="round"/>`
      return s
    },
    bendaLuar: (t, u) => (u > 3.9 && u < 5.3 ? teks(16, 30, 'haha', W.kuning, 6) : u > 2.4 && u < 3.8 ? teks(94, 30, '...', W.krim, 6) : ''),
  },

  hpSwafoto: {
    label: 'Phone: selfie',
    keluarga: 'hp',
    durasi: 8,
    // Mengangkat HP tinggi di kanan, mencoba tiga gaya (miring tersenyum, mengedip, lidah keluar dengan tanda
    // damai dari tangan kiri), kilat kamera tiap gaya. Lalu melihat hasilnya dekat-dekat, tersipu senang.
    pose: (u) => {
      if (u < 5.4) {
        const g = Math.floor((u - 0.6) / 1.6)
        const gaya = [{ rot: -8, ekspresi: 'senang' }, { rot: 6, ekspresi: 'kedip' }, { rot: -4, ekspresi: 'jahil', ki: [24, 40], bentukKi: 'buka' }][Math.max(0, Math.min(2, g))]
        return { ka: [84, 30], sikuKa: 0.3, ki: [24, 80], lihat: [86, 24], ...gaya }
      }
      return { ka: [58, 64], ki: [44, 66], sikuKi: 1, sikuKa: 1, lihat: [58, 60], ekspresi: u > 6.2 ? 'malu' : 'kagum' }
    },
    benda: (ki, ka, t, w, d, u) => `<rect x="${r1(ka.x - 3.5)}" y="${r1(ka.y - 10)}" width="8" height="13" rx="2" fill="${W.merah}" stroke="${w}" stroke-width="1.4"/><circle cx="${r1(ka.x - 1)}" cy="${r1(ka.y - 7.6)}" r=".9" fill="${W.layar}"/>`,
    depanLayar: (t, u) => {
      for (const k of [1.6, 3.2, 4.8]) { const a = u - k; if (a > 0 && a < 0.3) return `<circle cx="84" cy="22" r="${r1(8 + a * 60)}" fill="#ffffff" opacity="${f2(0.35 * (1 - a / 0.3))}"/>` + kilau(84, 22, 1.1 * (1 - a / 0.3), '#ffffff') }
      return u > 6.2 && u < 7.6 ? hati(66, 44 - (u - 6.2) * 6, 0.7, W.merah) : ''
    },
  },

  hpGame: {
    label: 'Phone: mobile game',
    keluarga: 'hp',
    durasi: 9,
    // HP dipegang mendatar dengan dua tangan, ibu jari menekan cepat, badan ikut condong kiri-kanan mengikuti
    // permainan. Hampir kalah (cemas), lalu menang: HP diangkat, konfeti kecil.
    pose: (u) => {
      const condong = Math.sin(u * 1.7)
      if (u < 7) return { ki: [42 + Math.sin(u * 30) * 0.6, 74], ka: [58 - Math.sin(u * 30) * 0.6, 74], sikuKi: 1, sikuKa: 1, lihat: [50 + condong * 6, 72], rot: condong * 8, dx: condong * 2, ekspresi: u > 4.4 && u < 6 ? 'cemas' : 'netral', mulut: 'datar', berat: false }
      return { ki: [36, 34], ka: [56, 34], sikuKi: 0.6, sikuKa: 0.6, lihat: [46, 28], ekspresi: 'senang', dy: -Math.abs(Math.sin(u * 7)) * 2.5, berat: false }
    },
    bendaTengah: (ki, ka, t, w, d, u) => {
      const x = (ki.x + ka.x) / 2, y = (ki.y + ka.y) / 2
      return (u < 7 ? cahaya(W.biruMuda, 1, t) : '') + `<rect x="${r1(x - 10)}" y="${r1(y - 4.5)}" width="20" height="9" rx="2.2" fill="${W.merah}" stroke="${w}" stroke-width="1.4"/>` +
        (u >= 7 ? `<rect x="${r1(x - 8)}" y="${r1(y - 3)}" width="16" height="6" rx="1" fill="${W.biruMuda}"/><path d="M${r1(x - 3)} ${r1(y)} l2 2 l4 -4" fill="none" stroke="${W.mint}" stroke-width="1.4"/>` : '')
    },
    bendaLuar: (t, u) => {
      if (u < 7 || u > 9) return ''
      let s = ''
      for (let i = 0; i < 10; i++) { const a = u - 7, x = 46 + Math.cos(i * 2.4) * a * 30, y = 28 - Math.sin(i * 1.7 + 1) * a * 20 + 40 * a * a; s += `<rect x="${r1(x)}" y="${r1(y)}" width="2" height="1.2" fill="${[W.merah, W.kuning, W.mint, W.biruMuda][i % 4]}" opacity="${f2(1 - a / 2)}"/>` }
      return s
    },
  },

  // ---------------- regang ----------------
  regangSamping: {
    label: 'Stretch: side bends',
    keluarga: 'regang',
    durasi: 7,
    // Satu lengan melengkung di atas kepala, badan condong ke sisi lain, ditahan, ganti sisi. Dua kali tiap sisi.
    pose: (u) => {
      const sisi = Math.floor(u / 1.6) % 2 ? -1 : 1, f = (u % 1.6) / 1.6, tahan = hal(Math.min(1, f * 2.5)) * (1 - hal(Math.max(0, (f - 0.75) * 4)))
      const atas = sisi > 0 ? { ki: [campur(24, 36, tahan), campur(80, 8, tahan)], sikuKi: 1, bentukKi: 'buka', ka: [76, 84] } : { ka: [campur(76, 64, tahan), campur(80, 8, tahan)], sikuKa: 1, bentukKa: 'buka', ki: [24, 84] }
      return { ...atas, rot: 14 * sisi * tahan, dx: 2 * sisi * tahan, mata: 'pejam', mulut: 'o', ekspresi: 'netral', sKi: 12 + 8 * sisi * tahan, sKa: 12 - 8 * sisi * tahan, berat: false }
    },
  },

  regangKincir: {
    label: 'Stretch: arm circles',
    keluarga: 'regang',
    durasi: 6.5,
    // Dua lengan diputar seperti kincir, maju lalu mundur, makin cepat; antena ikut berputar karena hentakan.
    pose: (u) => {
      const laju = u < 3 ? 4 + u * 1.4 : -(4 + (u - 3) * 1.4), a = u * laju
      return {
        ki: [12 + Math.cos(a + Math.PI) * 13, 44 + Math.sin(a + Math.PI) * 16], ka: [88 + Math.cos(-a) * 13, 44 + Math.sin(-a) * 16],
        sikuKi: 0.15, sikuKa: 0.15, bentukKi: 'buka', bentukKa: 'buka', ekspresi: u > 4.5 ? 'pusing' : 'senang', berat: false, dy: Math.sin(a * 2) * 0.8,
      }
    },
  },

  regangJongkok: {
    label: 'Stretch: squats',
    keluarga: 'regang',
    durasi: 7,
    // Jongkok-berdiri tiga kali sambil menghitung di layar muka, tangan menjulur ke depan saat turun.
    // Hitungan ketiga paling berat: gemetar, lalu bangga.
    pose: (u) => {
      const n = Math.floor(u / 1.8), f = (u % 1.8) / 1.8, turun = Math.sin(Math.min(1, f / 0.85) * Math.PI)
      if (n >= 3) return { ki: [31, 74], ka: [69, 74], sikuKi: 1, sikuKa: 1, ekspresi: 'bangga', lihat: 'kita' }
      const getar = n === 2 && turun > 0.8 ? Math.sin(u * 50) * 0.8 : 0
      return { ki: [campur(24, 10, turun) + getar, campur(82, 58, turun)], ka: [campur(76, 90, turun) + getar, campur(82, 58, turun)], sikuKi: 0.3, sikuKa: 0.3, dy: 10 * turun, sq: 0.06 * turun, lKi: 0.9 * turun, lKa: 0.9 * turun, sKi: 12 + 20 * turun, sKa: 12 + 20 * turun, berat: false, ekspresi: n === 2 ? 'cemas' : 'netral', lihat: 'kita' }
    },
    bendaTengah: (ki, ka, t, w, d, u) => {
      const n = Math.floor(u / 1.8)
      if (n >= 3) return ''
      return `<rect x="35" y="39" width="30" height="7" rx="3" fill="${d}"/>` + teks(47, 45.6, String(n + 1), W.kuning, 7)
    },
  },

  // ---------------- tunggu ----------------
  ketukKaki: {
    label: 'Waiting: foot tap',
    keluarga: 'tunggu',
    durasi: 7,
    // Lipat tangan, kaki kanan mengetuk-ngetuk lantai tidak sabar, sesekali menghela napas (kepulan), menatap ke
    // samping. Hanya ketukan kaki, bukan trio "tatap kamera, ketuk kaki, lihat jam" yang khas tokoh lain.
    pose: (u) => {
      const ketuk = Math.max(0, Math.sin(u * 2 * Math.PI * 2.2))
      return { ki: [61, 70], ka: [39, 72], sikuKi: -0.5, sikuKa: -0.5, sKa: 24, lKa: 0.35 * ketuk, rot: -3, lihat: (u % 3) < 2 ? [-10, 40] : [50, 10], ekspresi: 'bosan', berat: false }
    },
    bendaLuar: (t, u) => {
      const ketuk = Math.sin(u * 2 * Math.PI * 2.2)
      return ketuk < -0.95 ? `<path d="M70 95 l4 -1 M71 98 l4 1" stroke="${W.krim}" stroke-width="1" stroke-linecap="round"/>` : ''
    },
  },
}

// panjang gulungan yang sudah terurai (satuan tokoh)
const GULUNG = (u) => (u < 6.4 ? 120 * hal(Math.min(1, u / 5.6)) : 120 * (1 - antara(u, 6.4, 6.9)))
// mesin tik: baris ke berapa, panjang baris berjalan, dan geser kereta (ke kanan saat mengetik)
const MESIN = (u) => {
  const uu = Math.min(u, 6.6), baris = 1 + Math.floor(uu / 3.2), f = (uu % 3.2) / 2.6
  const panjang = 28 * Math.min(1, f)
  return { baris, panjang, geser: f < 1 ? -panjang * 0.5 : -14 + 14 * antara(uu % 3.2, 2.8, 3.1), x: 34 + panjang - panjang * 0.5 }
}
