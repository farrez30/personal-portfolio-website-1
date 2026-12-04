// Aktivitas iseng Izubot. Rujukan riset (maskot/riset-idle.md): kupu-kupu (Links "IdleButterFly", Microsoft Agent),
// juggling lalu bola menimpa kepala (Diddy Kong DKC2, Crash Bandicoot), pesawat kertas berisi pesan (Peedy
// "Announce"), mengetuk kaca dari dalam layar (Merlin "GetAttention"), mengencangkan baut sendiri (Robby Idle2_2),
// mendengarkan musik dengan headphone (Peedy Idle3_3), permainan di layar muka sendiri (Cozmo). Bersin, cegukan,
// dan awan hujan pribadi adalah gag kartun umum. Gerak dan kejadiannya yang diambil, bukan rupa tokohnya.

import { r1, f2, W, teks, kilau, hati, hal, antara, campur, acakI, pindai } from './bantu.js'

const tutupMuka = (d, isi, k = 1) => `<g opacity="${f2(k)}"><rect x="35" y="39" width="30" height="22" rx="7" fill="${d}"/>${isi}</g>`
const bintangPusing = (t, cx = 50, cy = 24, n = 3) => [...Array(n)].map((_, i) => {
  const a = t * 5 + (i / n) * Math.PI * 2
  return kilau(cx + Math.cos(a) * 16, cy + Math.sin(a) * 4, 0.5, [W.kuning, W.krim, W.biruMuda][i % 3])
}).join('')

// kupu-kupu: sayap mengepak (skala x), dua warna
const kupu = (x, y, t, diam = false) => {
  const kepak = diam ? 0.35 + 0.15 * Math.sin(t * 3) : Math.abs(Math.sin(t * 18))
  return `<g transform="translate(${r1(x)} ${r1(y)})"><g transform="scale(${(0.25 + 0.75 * kepak).toFixed(2)} 1)">` +
    `<path d="M0 0 Q-6 -7 -7 -2 Q-7 2 0 0 Q-5 6 -3 7 Q-1 6 0 0 Z" fill="${W.biruMuda}" stroke="${W.layar}" stroke-width=".5"/>` +
    `<path d="M0 0 Q6 -7 7 -2 Q7 2 0 0 Q5 6 3 7 Q1 6 0 0 Z" fill="${W.kuning}" stroke="${W.layar}" stroke-width=".5"/></g>` +
    `<path d="M0 -3 V3" stroke="${W.layar}" stroke-width="1.1" stroke-linecap="round"/><path d="M0 -3 l-1.4 -2 M0 -3 l1.4 -2" stroke="${W.layar}" stroke-width=".5"/></g>`
}
const JALUR_KUPU = (u) => {
  if (u < 3.6) { const k = u / 3.6; return [campur(-14, 70, k) + Math.sin(u * 2.6) * 10, 40 - k * 20 + Math.sin(u * 4.1) * 8] }
  if (u < 4.2) { const k = (u - 3.6) / 0.6; return [campur(68, 50, hal(k)), campur(22, 9, hal(k))] }
  if (u < 6.4) return [50, 9]
  const k = (u - 6.4) / 2; return [50 + k * 70 + Math.sin(u * 4) * 6, 9 - k * 30 + Math.sin(u * 5) * 4]
}

// bola juggling: tiga bola dalam pola cascade; i = 0..2
const bolaJuggle = (u, i) => {
  const f = (u * 1.3 + i / 3) % 1, kanan = Math.floor(u * 1.3 + i / 3) % 2
  const p = f, x0 = kanan ? 66 : 34, x1 = kanan ? 34 : 66
  return [campur(x0, x1, p), 76 - 58 * Math.sin(Math.PI * p)]
}

export const MAIN = {
  kupu: {
    label: 'Butterfly on the antenna',
    keluarga: 'alam',
    durasi: 9,
    // Kupu-kupu masuk dari kiri, mata mengikutinya; mendarat di ujung antena. Izubot juling menatap ke atas, diam
    // menahan napas, pelan-pelan mengulurkan jari, kupu-kupu terbang pergi, Izubot melambai.
    pose: (u) => {
      const [x, y] = JALUR_KUPU(u)
      if (u < 4.2) return { lihat: [x, y], ekspresi: 'kagum', rot: (x - 50) * 0.05 }
      if (u < 6.4) return { lihat: [50, 4], ekspresi: 'netral', mulut: 'o', ant: 0, berat: false, rot: 0, ki: [24, 82], ka: u > 5.4 ? [60, 24] : [76, 82], bentukKa: 'tunjuk', sikuKa: 1, sq: 0.01 }
      return { lihat: [x, y], ekspresi: 'senang', ka: [84 + Math.sin(u * 11) * 6, 36], bentukKa: 'buka', sikuKa: 1 }
    },
    bendaLuar: (t, u) => { const [x, y] = JALUR_KUPU(u); return kupu(x, y, t, u > 4.2 && u < 6.4) + (u > 4.2 && u < 4.6 ? kilau(58, 6, 0.6, W.krim) : '') },
  },

  juggling: {
    label: 'Juggling (one lands on the head)',
    keluarga: 'main',
    durasi: 8.5,
    // Tiga bola berwarna, pola cascade, mata mengikuti bola tertinggi. Bola merah dilempar terlalu tinggi, jatuh
    // tepat di kepala: "tung", bintang berputar, mata spiral. Dua bola lain jatuh memantul di lantai.
    pose: (u) => {
      if (u < 4.8) {
        const kiri = Math.sin(u * 1.3 * Math.PI * 2) > 0
        const b = [0, 1, 2].map((i) => bolaJuggle(u, i)).sort((a, c) => a[1] - c[1])[0]
        return { ki: [34, 78 - (kiri ? 4 : 0)], ka: [66, 78 - (kiri ? 0 : 4)], sikuKi: 1, sikuKa: 1, bentukKi: 'buka', bentukKa: 'buka', lihat: b, ekspresi: 'netral', mulut: 'o' }
      }
      if (u < 5.9) return { ki: [30, 70], ka: [70, 70], bentukKi: 'buka', bentukKa: 'buka', sikuKi: 1, sikuKa: 1, lihat: [50, campur(-40, 20, antara(u, 4.8, 5.8))], ekspresi: u < 5.4 ? 'netral' : 'kaget' }
      return { ki: [22, 84], ka: [78, 84], ekspresi: 'pusing', rot: Math.sin(u * 7) * 6, sq: u < 6.05 ? 0.12 : 0, dx: Math.sin(u * 3.5) * 2, berat: false, ant: Math.sin(u * 30) * (u < 6.6 ? 5 : 0) }
    },
    bendaLuar: (t, u) => {
      const bola = (x, y, w) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="3.6" fill="${w}" stroke="${W.layar}" stroke-width=".8"/><path d="M${r1(x - 1.6)} ${r1(y - 1.4)} q1 -1 2.2 -.8" fill="none" stroke="#ffffff" stroke-width=".8"/>`
      const warna = [W.merah, W.kuning, W.biruMuda]
      let s = ''
      if (u < 4.8) for (let i = 0; i < 3; i++) { const [x, y] = bolaJuggle(u, i); s += bola(x, y, warna[i]) }
      else {
        // merah naik tinggi lalu jatuh ke kepala, dua bola lain jatuh dan memantul
        const k = u - 4.8
        const yMerah = k < 1.2 ? 70 - 160 * k + 125 * k * k : 26 - 40 * Math.max(0, k - 1.2) + 120 * (k - 1.2) ** 2
        if (k < 1.2) s += bola(campur(60, 50, Math.min(1, k)), Math.min(yMerah, 26 + 0 * k), W.merah)
        else if (yMerah < 94) s += bola(50 + (k - 1.2) * 20, yMerah, W.merah)
        else s += bola(Math.min(100, 50 + (k - 1.2) * 20), 92, W.merah)
        for (const [i, x] of [[1, 30], [2, 70]]) {
          const tt = Math.max(0, k - 0.1 * i), y = Math.min(92, 70 + 80 * tt * tt), pantul = tt > 0.53 ? Math.abs(Math.sin((tt - 0.53) * 9)) * 8 * Math.exp(-(tt - 0.53) * 3) : 0
          s += bola(x + (i === 1 ? -1 : 1) * tt * 8, y - pantul, warna[i])
        }
      }
      if (u > 6.0 && u < 6.4) s += teks(60, 16, 'tung', W.kuning, 6)
      if (u > 6.0) s += bintangPusing(t, 50, 22)
      return s
    },
  },

  pesawat: {
    label: 'Paper plane message',
    keluarga: 'pesan',
    durasi: 9.5,
    // Pesawat kertas masuk berputar dari kiri atas, ditangkap tangan kanan. Dibuka jadi selembar surat bergambar
    // hati, dibaca, Izubot tersipu. Dilipat lagi dan diterbangkan keluar ke kanan.
    pose: (u) => {
      if (u < 2.0) { const [x, y] = PESAWAT(u); return { lihat: [x, y], ekspresi: 'kagum', ka: u > 1.4 ? [80, 34] : [76, 80], sikuKa: 1, bentukKa: 'buka' } }
      if (u < 2.6) return { ka: [62, 66], ki: [38, 66], sikuKi: 1, sikuKa: 1, lihat: [50, 66], ekspresi: 'netral' }
      if (u < 5.6) return { ka: [62, 70], ki: [38, 70], sikuKi: 1, sikuKa: 1, lihat: pindai(u, 50, 76, 12, 6, 0.4, 3), ekspresi: u > 3.8 ? 'malu' : 'netral', rot: u > 3.8 ? Math.sin(u * 3) * 4 : 0 }
      if (u < 6.4) return { ka: [64, 66], ki: [40, 66], sikuKi: 1, sikuKa: 1, lihat: [52, 66], ekspresi: 'senang' }
      if (u < 6.8) return { ka: [70, 76], sikuKa: 1, ki: [24, 80], lihat: [100, 40], ekspresi: 'senang', rot: 5 }
      return { ka: [92, 38], sikuKa: 0.3, bentukKa: 'buka', ki: [24, 80], lihat: PESAWAT(u), ekspresi: 'senang', rot: -6 }
    },
    benda: (ki, ka, t, w, d, u) => {
      if (u > 1.95 && u < 2.6) return pesawatKertas(ka.x, ka.y - 3, 0, 1 - antara(u, 2.2, 2.6))
      if (u >= 2.6 && u < 6.4) {
        // surat terbuka: kertas krim dengan coretan baris dan hati merah
        const k = antara(u, 2.2, 2.6) * (1 - antara(u, 5.6, 6.4)), x = (ki.x + ka.x) / 2, y = (ki.y + ka.y) / 2 + 4
        return `<g transform="translate(${r1(x)} ${r1(y)}) scale(${f2(k)} 1)"><rect x="-12" y="-9" width="24" height="17" rx="1" fill="${W.krim}" stroke="${w}" stroke-width="1.2"/>` +
          `<path d="M-8 -4 h9 M-8 -1 h12 M-8 2 h7" stroke="#9a94a6" stroke-width=".9" stroke-linecap="round"/></g>` + (k > 0.9 ? hati(x + 6, y + 1, 0.8, W.merah) : '')
      }
      if (u >= 6.4 && u < 6.85) return pesawatKertas(ka.x, ka.y - 3, -20, 1)
      return ''
    },
    bendaLuar: (t, u) => (u < 1.95 || u > 6.85 ? (() => { const [x, y, a] = PESAWAT(u); return pesawatKertas(x, y, a, 1) })() : '') + (u > 3.9 && u < 5.4 ? hati(70, 28 - ((u - 3.9) % 0.75) * 12, 0.55, W.merah) : ''),
  },

  ketuk: {
    label: 'Knock on the glass',
    keluarga: 'sapa',
    durasi: 7,
    // Mendekat ke "kaca" layar dari dalam: mengetuk dua kali (riak di kaca), lalu menempelkan dua tangan di sisi
    // layar muka seperti mengintip ke luar jendela, melambai kecil, dan mundur lagi.
    pose: (u) => {
      const ketuk = [0.8, 1.15, 2.1, 2.45].some((k) => u > k && u < k + 0.12)
      if (u < 0.6) return { sq: -0.05, ekspresi: 'netral', lihat: 'kita', dy: -2 }
      if (u < 2.8) return { ka: [62, ketuk ? 50 : 44], bentukKa: 'bulat', sikuKa: 1, ki: [24, 80], ekspresi: 'netral', lihat: 'kita', rot: ketuk ? 2 : 0, dy: -2 }
      if (u < 5.4) return { ki: [30, 48], ka: [70, 48], bentukKi: 'buka', bentukKa: 'buka', sikuKi: 1, sikuKa: 1, ekspresi: 'kagum', lihat: 'kita', rot: Math.sin(u * 2) * 3, dy: -2 }
      return { ka: [82 + Math.sin(u * 11) * 5, 40], bentukKa: 'buka', sikuKa: 1, ekspresi: 'senang', lihat: 'kita' }
    },
    depanLayar: (t, u) => {
      let s = ''
      for (const k of [0.8, 1.15, 2.1, 2.45]) {
        const a = u - k
        if (a > 0 && a < 0.6) s += `<circle cx="62" cy="46" r="${r1(3 + a * 22)}" fill="none" stroke="${W.krim}" stroke-width="1" opacity="${f2(0.7 * (1 - a / 0.6))}"/>`
      }
      if (u > 0.8 && u < 2.9) s += teks(72, 30, u < 1.8 ? 'tok' : 'tok tok', W.kuning, 6)
      // kilap kaca: dua garis miring samar, tanda ada kaca di antara Izubot dan kita
      const kaca = antara(u, 0.5, 0.9) * (1 - antara(u, 5.2, 5.8))
      if (kaca > 0.02) s += `<path d="M6 30 L26 6 M12 34 L30 12 M78 96 L100 70" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity="${f2(kaca * 0.16)}"/>`
      // embun napas di kaca saat mengintip
      if (u > 3 && u < 5.4) s += `<ellipse cx="50" cy="60" rx="${r1(6 + Math.sin(u * 2) * 1.5)}" ry="3" fill="#ffffff" opacity="${f2(0.12 + 0.06 * Math.sin(u * 2))}"/>`
      return s
    },
  },

  obeng: {
    label: 'Tighten a loose bolt',
    keluarga: 'rawat',
    durasi: 8.5,
    // Baut telinga kanan longgar: berdecit lalu antena terkulai. Izubot menoleh, mengambil obeng, memutar baut
    // (obeng berputar, percik kecil), antena kembali tegak dengan "ting". Mengetes antena, puas.
    pose: (u) => {
      if (u < 1.6) return { lihat: [78, 50], ekspresi: u < 0.8 ? 'netral' : 'bingung', ant: campur(0, 8, antara(u, 0.6, 1.2)), rot: 4 * antara(u, 0.6, 1.2) }
      if (u < 5.0) return { ka: [83, 52 + Math.sin(u * 14) * 0.8], sikuKa: 1, ki: [24, 80], lihat: [80, 50], ekspresi: 'cemas', ant: campur(8, 0, antara(u, 4.4, 4.8)), rot: 6, mulut: 'datar' }
      if (u < 6.2) return { ka: [56, 18], bentukKa: 'tunjuk', sikuKa: 0.8, ki: [24, 80], lihat: [52, 8], ekspresi: 'kagum' }
      return { ki: [31, 74], ka: [69, 74], sikuKi: 1, sikuKa: 1, ekspresi: 'bangga', lihat: 'kita' }
    },
    benda: (ki, ka, t, w, d, u) => {
      let s = ''
      // baut bergetar sebelum dikencangkan
      if (u < 4.6) s += `<circle cx="${r1(75 + (u > 0.3 && u < 1.2 ? Math.sin(u * 50) * 0.8 : 0))}" cy="50" r="2.4" fill="none" stroke="${W.kuning}" stroke-width="1.2" opacity="${f2(antara(u, 0.3, 0.6))}"/>`
      if (u > 1.6 && u < 5.0) {
        const putar = Math.sin(u * 14)
        s += `<g transform="translate(${r1(ka.x)} ${r1(ka.y)})"><rect x="-1.2" y="-2.4" width="${r1(8 + putar)}" height="4.8" rx="2" fill="${W.merah}" stroke="${w}" stroke-width=".9"/><path d="M-1.2 0 h-6" stroke="${W.perak}" stroke-width="1.6" stroke-linecap="round"/></g>`
        if (Math.floor(u * 7) % 3 === 0) s += kilau(73, 46, 0.35, W.kuning)
      }
      return s
    },
    bendaLuar: (t, u) => (u > 0.4 && u < 1.1 ? teks(80, 40, 'krek', W.krim, 5) : '') + (u > 4.6 && u < 5.2 ? teks(56, 6, 'ting', W.kuning, 6) + kilau(50, 13, 0.7 * Math.sin(((u - 4.6) / 0.6) * Math.PI), W.kuning) : ''),
  },

  musik: {
    label: 'Headphones on',
    keluarga: 'musik',
    durasi: 9,
    // Memasang headphone, memejamkan mata, mengangguk mengikuti ketukan, jari mengetuk di kaki, kaki menghentak.
    // Di puncak lagu memainkan gitar udara sebentar. Not berwarna naik dari headphone.
    pose: (u) => {
      const ketuk = Math.sin(u * 2 * Math.PI * 1.8)
      if (u < 0.9) return { ki: [26, 46], ka: [74, 46], sikuKi: 1, sikuKa: 1, ekspresi: 'senang', lihat: 'kita' }
      if (u > 5 && u < 6.6) return { ki: [10, 58], bentukKi: 'buka', ka: [62, 84 + ketuk * 3], bentukKa: 'buka', sikuKi: 1, sikuKa: 1, ekspresi: 'tertawa', rot: ketuk * 6, dy: -Math.abs(ketuk) * 2, sq: -Math.abs(ketuk) * 0.03, berat: false }
      return { ki: [26, 80 + Math.max(0, ketuk) * 2], ka: [74, 80], mata: 'pejam', mulut: 'senyum', ekspresi: 'netral', rot: ketuk * 4, dy: Math.max(0, ketuk) * 1.6, sKa: 12 + Math.max(0, ketuk) * 10, lKa: Math.max(0, ketuk) * 0.4, berat: false }
    },
    benda: (ki, ka, t, w, d, u) => {
      const k = antara(u, 0.3, 0.9)
      const y = campur(-10, 0, k)
      return `<g transform="translate(0 ${r1(y)})" opacity="${f2(k)}"><path d="M25 50 Q25 20 50 20 Q75 20 75 50" fill="none" stroke="${W.merah}" stroke-width="3" stroke-linecap="round"/>` +
        `<rect x="19" y="43" width="9" height="14" rx="3" fill="${W.merah}" stroke="${w}" stroke-width="1.3"/><rect x="72" y="43" width="9" height="14" rx="3" fill="${W.merah}" stroke="${w}" stroke-width="1.3"/>` +
        `<rect x="21" y="46" width="2.4" height="8" rx="1.2" fill="${W.krim}" opacity=".6"/></g>`
    },
    bendaLuar: (t, u) => {
      if (u < 1) return ''
      let s = ''
      for (let i = 0; i < 3; i++) {
        const k = (u * 0.7 + i / 3) % 1
        s += teks(campur(i % 2 ? 84 : 10, i % 2 ? 92 : 2, k) + Math.sin(k * 8 + i) * 2, 46 - k * 34, i % 2 ? '♪' : '♫', [W.kuning, W.merah, W.biruMuda][i], 8).replace('<text', `<text opacity="${f2(Math.sin(k * Math.PI))}"`)
      }
      return s
    },
  },

  bersin: {
    label: 'Sneeze',
    keluarga: 'badan',
    durasi: 6.5,
    // Ah... ah... (mendongak, menahan, dua kali), lalu HATCHI: tersentak ke depan, antena melecut, layar muka
    // berantakan sesaat. Kepulan kecil. Malu, mengelap layar dengan punggung tangan.
    pose: (u) => {
      if (u < 1.9) {
        const tarik = antara(u, 0.2, 0.8) * (u < 1.0 ? 1 : 0.7 + 0.3 * antara(u, 1.0, 1.7))
        return { rot: -8 * tarik, sq: -0.06 * tarik, dy: -2 * tarik, ekspresi: 'menguap', ki: [26, 70], ka: [74, 70], sikuKi: 1, sikuKa: 1 }
      }
      if (u < 2.5) return { rot: 12, sq: 0.1, dx: 3, ekspresi: 'galat', ki: [34, 66], ka: [66, 66], sikuKi: 1, sikuKa: 1, ant: -9, berat: false }
      if (u < 4.2) return { ekspresi: 'malu', ka: [50 + Math.cos(u * 8) * 9, 52 + Math.sin(u * 8) * 4], bentukKa: 'buka', sikuKa: 1, lihat: 'kita' }
      return { ekspresi: 'senang', lihat: 'kita' }
    },
    bendaLuar: (t, u) => {
      let s = ''
      if (u > 0.3 && u < 1.9) s += teks(68, 26, u < 1.0 ? 'ah..' : 'ah...', W.krim, 6)
      if (u > 1.9 && u < 2.8) {
        const k = (u - 1.9) / 0.9
        s += teks(62, 30 - k * 4, 'HATCHI', W.kuning, 8).replace('<text', `<text opacity="${f2(1 - k * 0.8)}"`)
        for (let i = 0; i < 6; i++) s += `<circle cx="${r1(54 + Math.cos(i) * 10 * (0.4 + k))}" cy="${r1(58 + Math.sin(i * 2) * 6 * (0.4 + k))}" r="${r1(1.4 + k * 2)}" fill="${W.krim}" opacity="${f2(0.6 * (1 - k))}"/>`
      }
      return s
    },
  },

  cegukan: {
    label: 'Hiccups',
    keluarga: 'badan',
    durasi: 8,
    // Cegukan: tiap 1,1 detik tersentak kecil ke atas, mata membesar, "hik". Mencoba menahan napas dengan dua
    // tangan di mulut (pipi memerah) sambil berhitung; satu cegukan lagi bocor; lalu lega.
    pose: (u) => {
      const hik = [0.5, 1.6, 2.7, 5.4].find((k) => u > k && u < k + 0.25)
      if (hik !== undefined) return { dy: -5 * Math.sin(((u - hik) / 0.25) * Math.PI), sq: -0.06, ekspresi: 'kaget', ki: u > 3.4 && u < 6.4 ? [44, 60] : [22, 78], ka: u > 3.4 && u < 6.4 ? [56, 60] : [78, 78], sikuKi: 1, sikuKa: 1, berat: false }
      if (u > 3.4 && u < 6.4) return { ki: [44, 60], ka: [56, 60], sikuKi: 1, sikuKa: 1, ekspresi: 'cemas', mata: 'pejam', sq: 0.03 + Math.min(0.04, (u - 3.4) * 0.02), lihat: 'kita' }
      return { ekspresi: u > 6.6 ? 'senang' : 'cemas', lihat: 'kita' }
    },
    bendaTengah: (ki, ka, t, w, d, u) => (u > 3.6 && u < 5.3 ? `<ellipse cx="38.5" cy="54" rx="3.2" ry="1.8" fill="${W.merah}" opacity="${f2(0.3 + 0.3 * antara(u, 3.6, 5))}"/><ellipse cx="61.5" cy="54" rx="3.2" ry="1.8" fill="${W.merah}" opacity="${f2(0.3 + 0.3 * antara(u, 3.6, 5))}"/>` : ''),
    bendaLuar: (t, u) => {
      let s = ''
      for (const k of [0.5, 1.6, 2.7, 5.4]) { const a = u - k; if (a > 0 && a < 0.7) s += teks(66 + a * 6, 26 - a * 10, 'hik', W.kuning, 6).replace('<text', `<text opacity="${f2(1 - a / 0.7)}"`) }
      if (u > 3.6 && u < 5.3) s += teks(18, 30, String(Math.min(3, 1 + Math.floor((u - 3.6) / 0.55))), W.krim, 7)
      return s
    },
  },

  pong: {
    label: 'Pong on its own face',
    keluarga: 'main',
    durasi: 10,
    // Memegang stik permainan; layar mukanya sendiri jadi lapangan pong. Ibu jari menekan-nekan, badan ikut
    // condong. Kalah satu angka (badan menghentak), main lagi, menang, layar kembali jadi muka yang bangga.
    pose: (u) => {
      const main = u > 0.6 && u < 8.4
      const lawan = PONG(u)
      if (!main) return { ki: [42, 78], ka: [58, 78], sikuKi: 1, sikuKa: 1, ekspresi: u < 1 ? 'senang' : 'bangga', lihat: 'kita', dy: u > 8.4 ? -Math.abs(Math.sin(u * 7)) * 2 : 0 }
      const g = Math.sin(u * 30) * 0.8
      return { ki: [42 + g, 78], ka: [58 - g, 78], sikuKi: 1, sikuKa: 1, rot: (lawan.py - 50) * 0.4, sq: u > 4.3 && u < 4.5 ? 0.07 : 0, berat: false }
    },
    bendaTengah: (ki, ka, t, w, d, u) => {
      const x = (ki.x + ka.x) / 2, y = (ki.y + ka.y) / 2 + 1
      let s = `<rect x="${r1(x - 9)}" y="${r1(y - 3.6)}" width="18" height="7.2" rx="3.6" fill="${W.merah}" stroke="${w}" stroke-width="1.2"/><circle cx="${r1(x - 4.6)}" cy="${r1(y)}" r="1.3" fill="${W.krim}"/><circle cx="${r1(x + 4.6)}" cy="${r1(y - 0.8)}" r="1" fill="${W.kuning}"/><circle cx="${r1(x + 6.4)}" cy="${r1(y + 0.8)}" r="1" fill="${W.biruMuda}"/>`
      const main = antara(u, 0.6, 0.8) * (1 - antara(u, 8.2, 8.4))
      if (main > 0.01) {
        const p = PONG(u)
        s += tutupMuka(d, `<path d="M50 40 V60" stroke="${w}" stroke-width=".6" stroke-dasharray="1.4 1.4" opacity=".6"/>` +
          `<rect x="37" y="${r1(p.ky - 3.5)}" width="1.6" height="7" fill="${w}"/><rect x="61.4" y="${r1(p.py - 3.5)}" width="1.6" height="7" fill="${W.mint}"/>` +
          (p.bola ? `<rect x="${r1(p.bx - 0.9)}" y="${r1(p.by - 0.9)}" width="1.8" height="1.8" fill="${W.kuning}"/>` : '') +
          teks(44, 45, String(p.skorKita), W.mint, 4) + teks(54, 45, String(p.skorLawan), w, 4), main)
      }
      return s
    },
    bendaLuar: (t, u) => (u > 8.3 && u < 9.0 ? kilau(80, 22, Math.sin(((u - 8.3) / 0.7) * Math.PI), W.kuning) + kilau(20, 26, 0.6 * Math.sin(((u - 8.3) / 0.7) * Math.PI), W.mint) : ''),
  },

  payung: {
    label: 'Personal rain cloud',
    keluarga: 'alam',
    durasi: 9.5,
    // Awan kecil muncul tepat di atas kepala dan mulai hujan. Kaget, lalu membuka payung merah; hujan mengenai
    // payung dan memercik ke samping. Awan bergeser, Izubot ikut bergeser di bawahnya. Awan habis, muncul pelangi.
    pose: (u) => {
      const ax = AWAN(u)
      if (u < 1.2) return { lihat: [50, 4], ekspresi: 'netral' }
      if (u < 2.0) return { lihat: [50, 4], ekspresi: 'kaget', sq: u < 1.35 ? -0.06 : 0, ki: [20, 60], ka: [80, 60], bentukKi: 'buka', bentukKa: 'buka' }
      if (u < 7.6) return { ka: [70, 50], sikuKa: 1, ki: [24, 80], dx: (ax - 50) * 0.8, lihat: [ax, 4], ekspresi: u < 3 ? 'cemas' : 'bangga', rot: (ax - 50) * 0.1 }
      return { ka: [68, 50], sikuKa: 1, ki: [24, 80], lihat: [80, 10], ekspresi: 'kagum' }
    },
    benda: (ki, ka, t, w, d, u) => {
      const buka = antara(u, 2.0, 2.5) * (1 - antara(u, 8.6, 9.1))
      if (buka < 0.02) return ''
      // kanopi tepat di atas kepala (x 52), gagangnya miring ke tangan kanan
      const cx = 52, cy = 12
      return `<path d="M${r1(ka.x)} ${r1(ka.y + 3)} L${cx} ${cy}" stroke="${W.kopi}" stroke-width="1.4"/><path d="M${r1(ka.x)} ${r1(ka.y + 3)} q.4 3 -2.2 3.4" fill="none" stroke="${W.kopi}" stroke-width="1.4"/>` +
        `<g transform="translate(${cx} ${cy}) scale(${f2(buka)} 1)"><path d="M-20 0 Q0 -16 20 0 Q15 -3 10 0 Q5 -3 0 0 Q-5 -3 -10 0 Q-15 -3 -20 0 Z" fill="${W.merah}" stroke="${w}" stroke-width="1.3" stroke-linejoin="round"/>` +
        `<path d="M-10 0 Q-6 -10 0 -12 M10 0 Q6 -10 0 -12" fill="none" stroke="${W.kuning}" stroke-width="1.2"/></g>`
    },
    depanLayar: (t, u) => {
      const ax = AWAN(u), k = antara(u, 0.3, 1.0) * (1 - antara(u, 7.4, 8.0))
      let s = ''
      if (k > 0.02) {
        s += `<g opacity="${f2(k)}"><path d="M${r1(ax - 14)} 2 q-6 0 -6 -5 q0 -6 7 -6 q2 -6 9 -5 q6 -6 12 0 q7 -1 7 5 q5 2 2 7 Z" fill="${W.perak}" stroke="${W.krim}" stroke-width="1.2"/></g>`
        if (u > 1.0 && u < 7.6) for (let i = 0; i < 9; i++) {
          const f = (u * 1.8 + acakI(i) ) % 1, x = ax - 12 + (i / 8) * 24, yJatuh = 4 + f * 90
          const yPayung = u > 2.4 && Math.abs(x - ax) < 22 ? 10 + Math.abs(x - ax) * 0.3 : 96
          if (yJatuh < yPayung) s += `<path d="M${r1(x)} ${r1(yJatuh)} l-.6 3" stroke="${W.biruMuda}" stroke-width="1.1" stroke-linecap="round"/>`
          else if (yJatuh < yPayung + 6 && u > 2.4) s += `<circle cx="${r1(x + (x < ax ? -1 : 1) * (yJatuh - yPayung))}" cy="${r1(yPayung - 1)}" r=".7" fill="${W.biruMuda}"/>`
        }
      }
      if (u > 7.6) {
        const p = antara(u, 7.6, 8.4) * (1 - antara(u, 9.0, 9.5))
        s += [W.merah, W.kuning, W.mint, W.biruMuda].map((c, i) => `<path d="M${54 + i * 2} 30 A${26 - i * 2} ${22 - i * 2} 0 0 1 ${106 - i * 2} 30" fill="none" stroke="${c}" stroke-width="1.8" opacity="${f2(p * 0.9)}" stroke-dasharray="${r1(90 * p)} 200"/>`).join('')
      }
      return s
    },
  },
}

const PESAWAT = (u) => {
  if (u < 2.0) { const k = u / 2.0; return [campur(-12, 82, k) + Math.sin(k * 6) * 4, 6 + 34 * k + Math.sin(k * 9) * 6 - 8 * Math.sin(k * Math.PI), Math.cos(k * 9) * 20 + 10] }
  const k = (u - 6.85) / 1.6; return [campur(92, 130, k), 34 - 50 * k + Math.sin(k * 8) * 4, -25]
}
const pesawatKertas = (x, y, a, s) => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(a)}) scale(${f2(s)})">` +
  `<path d="M-7 0 L8 -2.4 L-5 3.6 Z" fill="${W.krim}" stroke="${W.layar}" stroke-width=".6" stroke-linejoin="round"/><path d="M-7 0 L8 -2.4 L-3 -.4 Z" fill="#e6dccb" stroke="${W.layar}" stroke-width=".5"/></g>`

// pong di layar muka (x 37..63, y 40..60). Bola memantul; pemain kita (kanan, mint) kalah sekali lalu menang.
const PONG = (u) => {
  const a = Math.max(0, u - 0.8)
  const bx = 50 + 11 * Math.sin(a * 2.2) * (a < 3.4 ? 1 : 1), by = 50 + 8 * Math.sin(a * 3.1)
  const meleset = u > 4.0 && u < 4.4
  const skorLawan = u > 4.3 ? 1 : 0, skorKita = u > 7.6 ? 3 : u > 6.4 ? 2 : u > 5.4 ? 1 : 0
  return { bx: meleset ? 64 + (u - 4.0) * 20 : bx, by, bola: !(u > 4.4 && u < 4.8), ky: 50 + (by - 50) * 0.8, py: meleset ? 44 : 50 + (by - 50) * 0.95, skorKita, skorLawan }
}

// posisi awan: di atas kepala, bergeser ke kanan, lalu kembali
const AWAN = (u) => 50 + 10 * Math.sin(Math.max(0, u - 3.2) * 0.9) * antara(u, 3.2, 4)
