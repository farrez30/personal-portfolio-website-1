// Aktivitas kerja Izubot: hal-hal yang dikenal developer, digerakkan dengan pola yang sama dengan aktivitas.js.
// Rujukan riset (maskot/riset-idle.md): bebek karet (rubber duck debugging, The Pragmatic Programmer), cetakan
// yang dibaca lalu dilempar (Robby "Process", Microsoft Agent), tombol lalu roket (Robby "DoMagic2"), kaca
// pembesar dan kotak perkakas (Robby "Search"), kacamata hitam (Peedy Idle2_1), "Compiling!" sambil berputar di
// kursi (xkcd 303). Yang diambil gerak dan kejadiannya, bukan rupa tokoh lain.

import { r1, f2, W, teks, kilau, hati, hal, antara, campur, acakI, pindai } from './bantu.js'

// ---------- benda kecil ----------
// bebek karet menghadap kanan; s = skala, pencet = 0..1 saat ditekan (gepeng)
const bebek = (x, y, s = 1, pencet = 0) => `<g transform="translate(${r1(x)} ${r1(y)}) scale(${(s * (1 + pencet * 0.15)).toFixed(2)} ${(s * (1 - pencet * 0.2)).toFixed(2)})">` +
  `<path d="M-6 1 Q-6 6 0 6 Q6 6 6 1 Q6 -2 2 -2 L-4 -2 Q-7 -2 -6 1 Z" fill="${W.kuning}" stroke="${W.layar}" stroke-width=".8"/>` +
  `<circle cx="1.5" cy="-4" r="3.4" fill="${W.kuning}" stroke="${W.layar}" stroke-width=".8"/>` +
  `<path d="M4.4 -4.2 l3 .8 l-3 1.2 Z" fill="#f08a3c"/><circle cx="2.4" cy="-5" r=".6" fill="${W.layar}"/>` +
  `<path d="M-4 1.4 q2.4 1.6 4.6 0" fill="none" stroke="#e8b830" stroke-width=".9"/></g>`

// bohlam ide; k = 0..1 menyala
const bohlam = (x, y, k, t) => k < 0.02 ? '' :
  `<g opacity="${f2(k)}"><circle cx="${x}" cy="${y}" r="${r1(7 + Math.sin(t * 6) * 0.6)}" fill="${W.kuning}" opacity=".25"/>` +
  `<path d="M${x - 4} ${y + 1} a4.4 4.4 0 1 1 8 0 q-1.4 1.6 -1.6 3.4 h-4.8 q-.2 -1.8 -1.6 -3.4 Z" fill="${W.kuning}" stroke="${W.layar}" stroke-width=".9"/>` +
  `<path d="M${x - 2.2} ${y + 5.6} h4.4 M${x - 1.8} ${y + 7.2} h3.6" stroke="${W.perak}" stroke-width="1.2" stroke-linecap="round"/>` +
  [[-9, -4], [9, -4], [0, -10], [-7, -9], [7, -9]].map(([a, b]) => `<path d="M${r1(x + a * 0.8)} ${r1(y + b * 0.8)} l${r1(a * 0.25)} ${r1(b * 0.25)}" stroke="${W.kuning}" stroke-width="1.2" stroke-linecap="round"/>`).join('') + '</g>'

// konfeti jatuh dari atas sejak detik mulai
const konfeti = (u, mulai, n = 16) => {
  const a = u - mulai
  if (a < 0 || a > 2.6) return ''
  let s = ''
  for (let i = 0; i < n; i++) {
    const x = -4 + acakI(i * 3 + 7) * 108 + Math.sin(a * 4 + i) * 3, y = -6 + a * (26 + acakI(i) * 22)
    s += `<rect x="${r1(x)}" y="${r1(y)}" width="2.6" height="1.4" fill="${[W.merah, W.kuning, W.mint, W.biruMuda][i % 4]}" transform="rotate(${r1(a * 300 + i * 40)} ${r1(x + 1.3)} ${r1(y + 0.7)})" opacity="${f2(1.6 - a / 1.6)}"/>`
  }
  return s
}

// layar muka ditutup lalu diberi isi sendiri (angka hitung mundur dan sejenisnya)
const tutupMuka = (d, isi, k = 1) => `<g opacity="${f2(k)}"><rect x="35" y="39" width="30" height="22" rx="7" fill="${d}"/>${isi}</g>`

export const KERJA = {
  bebek: {
    label: 'Rubber duck debugging',
    keluarga: 'debug',
    durasi: 9.5,
    // Menjelaskan masalah ke bebek karet: mulut bergerak, tangan kanan menunjuk ke sana ke mari, coretan suara
    // menuju bebek. Bebek mencicit "?" sekali. Tiba-tiba diam: bohlam menyala, ketemu. Bebek dipeluk, tos.
    pose: (u) => {
      const bicara = (u > 0.7 && u < 2.1) || (u > 2.7 && u < 4.4)
      const mulut = bicara ? (Math.floor(u * 6) % 2 ? 'o' : 'datar') : undefined
      const tunjuk = bicara ? [84 + Math.sin(u * 3.1) * 6, 52 + Math.cos(u * 2.3) * 9] : [76, 80]
      if (u < 4.4) return { ki: [34, 70], sikuKi: 1, ka: tunjuk, sikuKa: 1, bentukKa: bicara ? 'tunjuk' : 'bulat', mulut, ekspresi: u > 2.1 && u < 2.7 ? 'bingung' : 'netral', lihat: [30, 64], rot: bicara ? Math.sin(u * 2.4) * 3 : -3 }
      if (u < 6.0) return { ki: [34, 70], sikuKi: 1, ka: [80, 30], bentukKa: 'tunjuk', sikuKa: 0.5, ekspresi: u < 4.7 ? 'kaget' : 'kagum', lihat: [82, 10], sq: u < 4.55 ? -0.06 : 0 }
      if (u < 8.0) return { ki: [44, 64], ka: [58, 66], sikuKi: 1, sikuKa: 1, ekspresi: 'cinta', lihat: [46, 60], rot: Math.sin(u * 3) * 4 }
      // bebek diangkat tinggi seperti piala, tangan lain bersorak
      return { ki: [18, 30], ka: [86, 34], bentukKa: 'buka', sikuKi: 0.4, sikuKa: 0.5, ekspresi: 'senang', lihat: [18, 22], dy: -Math.abs(Math.sin(u * 7)) * 2, berat: false }
    },
    benda: (ki, ka, t, w, d, u) => {
      const pencet = u > 2.15 && u < 2.45 ? Math.sin(((u - 2.15) / 0.3) * Math.PI) : 0
      let s = bebek(ki.x - 1, ki.y - 7, 1.35, pencet)
      if (u > 2.15 && u < 3.0) s += teks(ki.x - 3, ki.y - 15 - (u - 2.15) * 4, '?', W.kuning, 8).replace('<text', `<text opacity="${f2(1 - (u - 2.15) / 0.85)}"`)
      // coretan suara dari mulut ke bebek
      if ((u > 0.7 && u < 2.1) || (u > 2.7 && u < 4.4)) for (let i = 0; i < 3; i++) {
        const k = (u * 1.6 + i / 3) % 1, x = campur(44, 34, k), y = campur(58, 56, k)
        s += `<path d="M${r1(x)} ${r1(y - 2)} q-1.4 2 0 4" fill="none" stroke="${w}" stroke-width="1.1" stroke-linecap="round" opacity="${f2(Math.sin(k * Math.PI) * 0.8)}"/>`
      }
      // tos di akhir: kilau di titik temu tangan dan bebek
      if (u > 8.1 && u < 8.9) s += kilau(ki.x - 9, ki.y - 12, 0.8 * Math.sin(((u - 8.1) / 0.8) * Math.PI), W.kuning) + kilau(ki.x + 7, ki.y - 16, 0.5 * Math.sin(((u - 8.1) / 0.8) * Math.PI), W.krim)
      if (u > 6.1 && u < 8) { const k = ((u - 6.1) % 1) ; s += hati(50, 26 - k * 8, 0.6, W.merah).replace('/>', ` opacity="${f2(1 - k)}"/>`) }
      return s
    },
    bendaLuar: (t, u) => bohlam(82, 6, antara(u, 4.5, 4.8) * (1 - antara(u, 5.9, 6.3)), t),
  },

  cetak: {
    label: 'CI log: red, then green',
    keluarga: 'debug',
    durasi: 11,
    // Ketuk antena, layar memuat, lalu kertas log keluar dari bawah kepala seperti struk. Dibaca turun: ada tanda
    // silang merah. Sedih, kertas diremas jadi bola dan dilempar ke tempat sampah. Coba lagi dengan cemas:
    // log kedua hijau dengan centang. Konfeti.
    pose: (u) => {
      if (u < 0.5 || (u > 4.9 && u < 5.4)) return { ka: [56, 22], bentukKa: 'tunjuk', sikuKa: 0.6, ekspresi: u < 1 ? 'netral' : 'cemas', lihat: [50, 10] }
      if (u < 1.6 || (u >= 5.4 && u < 6.4)) return { ekspresi: 'memuat', lihat: 'kita', ki: [24, 82], ka: [76, 82] }
      const keluar = u < 4.9 ? antara(u, 1.6, 2.8) : antara(u, 6.4, 7.6)
      const gagal = u < 4.9
      if (gagal && u > 3.6 && u < 4.9) {
        // remas lalu lempar
        if (u < 4.15) return { ki: [52, 80], ka: [60, 80], sikuKi: 1, sikuKa: 1, ekspresi: 'marah', lihat: [56, 80] }
        return { ka: u < 4.35 ? [62, 70] : [92, 52], sikuKa: u < 4.35 ? 1 : 0.2, bentukKa: u < 4.35 ? 'bulat' : 'buka', ki: [24, 82], ekspresi: 'marah', lihat: [96, 80], rot: u < 4.35 ? 6 : -6 }
      }
      const baca = pindai(u, 50, 64 + 26 * keluar, 10, 4 + 20 * keluar, 0.28, 2)
      return {
        ki: [41, 70 + 22 * keluar], ka: [59, 70 + 22 * keluar], sikuKi: 1, sikuKa: 1, lihat: [50, campur(70, 96, keluar)],
        ekspresi: gagal ? (u > 3.1 ? 'sedih' : 'netral') : u > 7.7 ? 'bangga' : 'cemas',
        sq: !gagal && u > 7.7 && u < 7.85 ? -0.06 : 0, dy: !gagal && u > 7.8 ? -Math.abs(Math.sin(u * 6)) * 2 : 0, berat: false,
        ...(u > 2.2 && u < 3.0 ? { lihat: baca } : {}),
      }
    },
    bendaTengah: (ki, ka, t, w, d, u) => {
      const gagal = u < 4.9
      const keluar = gagal ? antara(u, 1.6, 2.8) * (u < 3.6 ? 1 : 0) : antara(u, 6.4, 7.6)
      if (keluar < 0.02) return ''
      const panjang = 30 * keluar, warna = gagal ? W.merah : W.mint
      let s = `<path d="M42 66 h16 v${r1(panjang)} l-2 1.2 l-2 -1.2 l-2 1.2 l-2 -1.2 l-2 1.2 l-2 -1.2 l-2 1.2 l-2 -1.2 Z" fill="${W.krim}" stroke="${w}" stroke-width="1.2" stroke-linejoin="round"/>`
      for (let i = 0; i < 6; i++) { const y = 70 + i * 4.4; if (y < 64 + panjang) s += `<path d="M44.5 ${y} h${r1(6 + acakI(i + (gagal ? 0 : 9)) * 5)}" stroke="${i === 5 ? warna : '#9a94a6'}" stroke-width="1" stroke-linecap="round"/>` }
      if (keluar > 0.95) s += gagal
        ? `<path d="M51 89 l4 4 M55 89 l-4 4" stroke="${W.merah}" stroke-width="1.6" stroke-linecap="round"/>`
        : `<path d="M50.5 91 l2 2 l4 -4.5" fill="none" stroke="${W.mint}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`
      return s
    },
    benda: (ki, ka, t, w, d, u) => {
      let s = ''
      // bola kertas: diremas di tangan, lalu melengkung ke tempat sampah
      if (u > 3.6 && u < 4.35) s += `<circle cx="${r1((ki.x + ka.x) / 2)}" cy="${r1(ka.y - 2)}" r="${r1(campur(6, 3.4, antara(u, 3.6, 4.1)))}" fill="${W.krim}" stroke="${w}" stroke-width="1.1"/><path d="M${r1(ka.x - 4)} ${r1(ka.y - 3)} l2 1 l1.4 -1.6" fill="none" stroke="#9a94a6" stroke-width=".8"/>`
      return s
    },
    bendaLuar: (t, u) => {
      // tempat sampah di kanan bawah, bola kertas terbang ke sana
      let s = `<path d="M90 82 h12 l-1.4 12 h-9.2 Z" fill="${W.perak}" stroke="${W.krim}" stroke-width="1.2" stroke-linejoin="round"/><path d="M89 82 h14" stroke="${W.krim}" stroke-width="1.6" stroke-linecap="round"/><path d="M93.5 85 v7 M96 85 v7 M98.5 85 v7" stroke="${W.layar}" stroke-width=".7" opacity=".5"/>`
      if (u > 4.35 && u < 4.95) {
        const k = (u - 4.35) / 0.6, x = campur(92, 96, k), y = 52 - 22 * Math.sin(k * Math.PI) + 28 * k
        s += `<circle cx="${r1(x)}" cy="${r1(y)}" r="3.2" fill="${W.krim}" stroke="${W.krim}" stroke-width=".6"/>`
      }
      if (u > 4.95 && u < 5.4) s += kilau(96, 76, 0.7 * Math.sin(((u - 4.95) / 0.45) * Math.PI), W.kuning)
      return s + konfeti(u, 7.7)
    },
  },

  deploy: {
    label: 'Deploy: button, then rocket',
    keluarga: 'rilis',
    durasi: 9.5,
    // Roket kecil di landasan kanan, tombol merah di kiri. Hitung mundur 3-2-1 di layar muka, tekan tombol,
    // roket meluncur dengan asap; mata mengikuti ke atas sambil hormat. Lalu bertolak pinggang, puas.
    pose: (u) => {
      const naik = antara(u, 3.0, 4.6)
      if (u < 2.6) return { ki: [8, 72], sikuKi: 0.5, bentukKi: 'buka', ka: [76, 80], ekspresi: 'netral', lihat: [6, 70], rot: -4 }
      if (u < 3.0) return { ki: [8, 79], sikuKi: 0.5, ka: [76, 80], sq: 0.05, ekspresi: 'kagum', lihat: [92, 80], rot: -4 }
      if (u < 6.2) return { ki: [24, 82], ka: [66, 36], bentukKa: 'buka', sikuKa: 1, ekspresi: 'kagum', lihat: [92, campur(76, -30, naik)], rot: 3 }
      return { ki: [31, 74], ka: [69, 74], sikuKi: 1, sikuKa: 1, ekspresi: 'bangga', lihat: 'kita', rot: Math.sin(u * 1.6) * 4 }
    },
    bendaTengah: (ki, ka, t, w, d, u) => {
      if (u < 0.6 || u > 2.6) return ''
      const n = 3 - Math.floor((u - 0.6) / 0.67)
      return tutupMuka(d, teks(46.4, 56, String(Math.max(1, n)), W.kuning, 16))
    },
    bendaLuar: (t, u) => {
      // tombol di kiri dan landasan roket di kanan
      const tekan = u > 2.6 && u < 3.0 ? 1.4 : 0
      let s = `<path d="M3 92 h10 v-10 h-10 Z" fill="${W.perak}" stroke="${W.krim}" stroke-width="1.2"/><ellipse cx="8" cy="${r1(81 + tekan)}" rx="4" ry="1.8" fill="${W.merah}" stroke="${W.krim}" stroke-width="1"/>`
      s += `<path d="M84 94 h16" stroke="${W.krim}" stroke-width="1.6" stroke-linecap="round"/>`
      const naik = antara(u, 3.0, 4.6), y = 92 - 130 * naik * naik
      if (y > -30) {
        s += `<g transform="translate(92 ${r1(y)})"><path d="M-3.4 -4 L-3.4 -14 Q0 -21 3.4 -14 L3.4 -4 Z" fill="${W.krim}" stroke="${W.layar}" stroke-width=".8"/>` +
          `<circle cx="0" cy="-12" r="1.5" fill="${W.biruMuda}" stroke="${W.layar}" stroke-width=".6"/><path d="M-3.4 -8 L-6 -3 L-3.4 -4 Z M3.4 -8 L6 -3 L3.4 -4 Z" fill="${W.merah}"/>` +
          (u > 2.9 ? `<path d="M-2.4 -4 L0 ${r1(2 + Math.sin(u * 40) * 1.4 + naik * 6)} L2.4 -4 Z" fill="${W.kuning}"/><path d="M-1.2 -4 L0 ${r1(-0.5 + naik * 3)} L1.2 -4 Z" fill="#ffffff"/>` : '') + '</g>'
      }
      // kepulan asap di landasan, membesar lalu pudar
      if (u > 2.9 && u < 6.4) for (let i = 0; i < 5; i++) {
        const k = antara(u, 2.9 + i * 0.12, 5.4 + i * 0.2)
        s += `<circle cx="${r1(92 + (i - 2) * (3 + 6 * k))}" cy="${r1(90 - 3 * k)}" r="${r1(2 + 4 * k)}" fill="${W.krim}" opacity="${f2(0.7 * (1 - k))}"/>`
      }
      if (u > 4.4 && u < 5.2) s += kilau(92, -2, 1.2 * Math.sin(((u - 4.4) / 0.8) * Math.PI), W.kuning)
      return s
    },
  },

  kaca: {
    label: 'Bug hunt with a magnifier',
    keluarga: 'debug',
    durasi: 10.5,
    // Seekor kumbang merah merayap di lantai; Izubot membuntutinya dengan kaca pembesar (kumbang terlihat besar di
    // dalam lensa). Kumbang melompat ke atas kepala, Izubot juling menatap ke atas, lalu menangkapnya dengan toples.
    pose: (u) => {
      const k = KUMBANG(u)
      // kaca pembesar di tangan yang sepihak dengan kumbang, supaya lengan tidak menyilang di depan muka
      if (u < 4.2) {
        const kiri = k.x < 50, tgn = [k.x + (kiri ? -1 : 1) * 2, Math.min(82, k.y - 12)]
        return { ...(kiri ? { ki: tgn, ka: [76, 80] } : { ka: tgn, ki: [24, 80] }), sikuKi: 0.6, sikuKa: 0.6, lihat: [k.x, k.y], rot: (k.x - 50) * 0.12, dx: (k.x - 50) * 0.1, ekspresi: 'netral', mulut: 'datar' }
      }
      if (u < 6.6) return { ka: [62, 22], sikuKa: 1, ki: [24, 80], lihat: [k.x, k.y], ekspresi: u < 4.9 ? 'kaget' : 'bingung', sq: u > 4.6 && u < 4.75 ? 0.05 : 0 }
      if (u < 7.4) return { ki: [44, 14], sikuKi: 0.4, ka: [62, 22], sikuKa: 1, lihat: [50, 14], ekspresi: 'jahil' }
      return { ki: [26, 46], sikuKi: 1, ka: [76, 80], lihat: [26, 36], ekspresi: 'bangga', dy: u > 7.6 && u < 8.6 ? -Math.abs(Math.sin(u * 6)) * 2 : 0 }
    },
    bendaLuar: (t, u) => (u < 7.0 ? kumbang(KUMBANG(u), t, 1.4) : ''),
    benda: (ki, ka, t, w, d, u) => {
      let s = ''
      if (u < 6.6) {
        // kaca pembesar di tangan kanan; lensa memperbesar kumbang bila lewat di bawahnya
        const kb = KUMBANG(u), h = u < 4.2 && kb.x < 50 ? ki : ka
        const lx = h.x - 1, ly = h.y + 10
        const dekat = Math.hypot(kb.x - lx, kb.y - ly) < 9
        s += `<path d="M${r1(h.x)} ${r1(h.y)} L${r1(lx)} ${r1(ly - 7)}" stroke="${W.kopi}" stroke-width="2.6" stroke-linecap="round"/>` +
          `<circle cx="${r1(lx)}" cy="${r1(ly)}" r="7.2" fill="${W.biruMuda}" fill-opacity=".25" stroke="${W.perak}" stroke-width="1.6"/>` +
          (dekat ? `<g transform="translate(${r1(lx)} ${r1(ly)}) scale(1.6) translate(${r1(-lx)} ${r1(-ly)})">${kumbang({ ...kb, x: lx, y: ly }, t, 1.4)}</g>` : '') +
          `<path d="M${r1(lx - 3)} ${r1(ly - 2.4)} q1.4 -1.6 3.4 -1.6" fill="none" stroke="#ffffff" stroke-width=".8"/>`
      }
      if (u > 6.6) {
        // toples kaca: turun menutup kumbang di kepala, lalu diangkat dan dipamerkan
        const angkat = antara(u, 7.4, 7.9)
        const x = campur(50, ki.x, angkat), y = campur(campur(0, 26, antara(u, 6.6, 7.0)), ki.y - 6, angkat)
        s += `<g transform="translate(${r1(x)} ${r1(y)})">${angkat > 0.5 ? kumbang({ x: 0, y: 1, arah: 1, kaki: 0 }, t, 0.8) : ''}` +
          `<path d="M-5 -6 h10 v9 q0 3 -3 3 h-4 q-3 0 -3 -3 Z" fill="${W.biruMuda}" fill-opacity=".22" stroke="${W.krim}" stroke-width="1.2"/><rect x="-5.6" y="-7.6" width="11.2" height="2.2" rx=".8" fill="${W.merah}"/></g>`
        if (u > 7.9 && u < 8.6) s += kilau(ki.x + 9, ki.y - 14, 0.7 * Math.sin(((u - 7.9) / 0.7) * Math.PI), W.kuning)
      }
      return s
    },
  },

  kapur: {
    label: 'Chalk doodle in the air',
    keluarga: 'gambar',
    durasi: 9,
    // Izubot menggambar dengan kapur di udara: kurung kurawal, hati di antaranya, lalu garis bawah. Tangan selalu
    // di ujung garis yang sedang digambar. Mundur, menepuk debu kapur dari tangan, bangga. Gambar memudar.
    pose: (u) => {
      // gambarnya diam di layar (depanLayar); Izubot bergeser 8 ke kiri, jadi sasaran tangan = titik layar + 8
      const p = KAPUR.ujung(u), geser = -8
      if (p) return { ka: [p[0] - geser, p[1]], sikuKa: 1, bentukKa: 'tunjuk', ki: [26, 80], lihat: [p[0] - geser, p[1]], rot: -4, dx: geser, ekspresi: 'netral', mulut: 'datar' }
      if (u < 6.8) return { ki: [46, 70], ka: [54, 70], bentukKi: 'buka', bentukKa: 'buka', sikuKi: 1, sikuKa: 1, lihat: [96, 40], ekspresi: 'bangga', dx: geser - 4 }
      return { ki: [31, 74], ka: [69, 74], sikuKi: 1, sikuKa: 1, lihat: u < 8 ? [96, 40] : 'kita', ekspresi: 'senang', dx: u < 8 ? geser : 0 }
    },
    benda: (ki, ka, t, w, d, u) => (KAPUR.ujung(u) ? `<path d="M${r1(ka.x - 1)} ${r1(ka.y + 1)} l3 -3" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>` : ''),
    depanLayar: (t, u) => {
      const pudar = 1 - antara(u, 7.8, 8.8)
      let s = `<g opacity="${f2(pudar)}">`
      for (const g of KAPUR.goresan) {
        const k = antara(u, g.a, g.b)
        if (k <= 0) continue
        const n = Math.max(2, Math.ceil(g.titik.length * k))
        s += `<path d="M${g.titik.slice(0, n).map(([x, y]) => `${r1(x)} ${r1(y)}`).join(' L')}" fill="none" stroke="${g.warna ?? W.krim}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`
      }
      s += '</g>'
      // debu kapur saat menepuk tangan
      if (u > 5.6 && u < 6.8) for (let i = 0; i < 6; i++) {
        const k = ((u - 5.6) * 1.3 + i / 6) % 1
        s += `<circle cx="${r1(38 + (acakI(i) - 0.5) * 16)}" cy="${r1(70 - k * 12)}" r="${r1(0.8 + k * 1.6)}" fill="${W.krim}" opacity="${f2(0.6 * (1 - k))}"/>`
      }
      return s
    },
  },

  rapat: {
    label: 'Video call, on mute',
    keluarga: 'rapat',
    durasi: 10,
    // Rapat lewat tablet (layarnya menghadap Izubot). Bicara bersemangat, lalu muncul ikon mikrofon dicoret: dari
    // tadi bisu. Kaget, malu, ketuk tablet, mikrofon hijau, bicara lagi, melambai, tablet ditutup.
    pose: (u) => {
      const bicara = (u > 0.6 && u < 3.0) || (u > 5.8 && u < 8.0)
      const mulut = bicara ? (Math.floor(u * 6) % 3 ? 'o' : 'lebar') : undefined
      if (u > 3.0 && u < 4.6) return { ki: [40, 74], ka: [60, 74], sikuKi: 1, sikuKa: 1, ekspresi: u < 3.6 ? 'kaget' : 'malu', lihat: [74, 50], sq: u < 3.15 ? -0.05 : 0 }
      if (u >= 4.6 && u < 5.8) return { ki: [40, 74], ka: [56, 70 + (Math.floor(u * 8) % 2) * 2], bentukKa: 'tunjuk', sikuKi: 1, sikuKa: 1, ekspresi: 'malu', lihat: [52, 76] }
      if (u >= 8.0 && u < 9.2) return { ki: [40, 74], ka: [80 + Math.sin(u * 11) * 6, 40], bentukKa: 'buka', sikuKi: 1, sikuKa: 1, ekspresi: 'senang', lihat: [50, 76] }
      return { ki: [40, 74], ka: [60, 74], sikuKi: 1, sikuKa: 1, mulut, ekspresi: bicara ? 'senang' : 'netral', lihat: pindai(u, 50, 76, 8, 4, 0.5, 2), rot: bicara ? Math.sin(u * 3) * 3 : 0 }
    },
    bendaTengah: (ki, ka, t, w, d, u) => {
      const tutup = antara(u, 9.2, 9.6)
      const x = (ki.x + ka.x) / 2, y = (ki.y + ka.y) / 2
      return `<g transform="translate(${r1(x)} ${r1(y)}) scale(1 ${f2(1 - tutup * 0.85)})"><rect x="-13" y="-9" width="26" height="17" rx="2.4" fill="${W.perak}" stroke="${w}" stroke-width="1.6"/>` +
        `<circle cx="0" cy="-1" r="2" fill="${W.mint}" opacity=".55"/><circle cx="0" cy="-1" r="2" fill="none" stroke="${W.layar}" stroke-width=".7"/></g>`
    },
    bendaLuar: (t, u) => {
      // gelembung status rapat di kanan atas: wajah peserta kecil, lalu mikrofon dicoret, lalu mikrofon hijau
      const ada = antara(u, 0.4, 0.7) * (1 - antara(u, 9.2, 9.5))
      if (ada < 0.02) return ''
      const bisu = u > 3.0 && u < 5.8
      const mic = (warna, izubot) => `<rect x="85.4" y="6" width="5.2" height="8" rx="2.6" fill="${warna}"/><path d="M83.6 11.5 q4.4 5.4 8.8 0 M88 16 v2.6" fill="none" stroke="${warna}" stroke-width="1.2" stroke-linecap="round"/>` +
        (izubot ? `<path d="M82.6 5 L93.4 19" stroke="${W.merah}" stroke-width="1.8" stroke-linecap="round"/>` : '')
      const wajah = [0, 1, 2].map((i) => `<circle cx="${80 + i * 8}" cy="12" r="3" fill="${[W.biruMuda, W.kuning, W.mint][i]}"/><path d="M${78.6 + i * 8} 12.6 q1.4 1.2 2.8 0" fill="none" stroke="${W.layar}" stroke-width=".6"/>`).join('')
      return `<g opacity="${f2(ada)}"><rect x="74" y="2" width="28" height="20" rx="5" fill="${W.layar}" stroke="${W.krim}" stroke-width="1.2"/>` +
        (bisu ? mic(W.krim, true) : u > 5.8 && u < 6.6 ? mic(W.mint, false) : wajah) + '</g>' +
        (u > 3.0 && u < 3.7 ? teks(64, 18, '!', W.kuning, 10) : '')
    },
  },

  kompilasi: {
    label: 'Compiling... (chair spin)',
    keluarga: 'rilis',
    durasi: 10,
    // Sambil menunggu kompilasi, duduk bersila di kursi kantor dan berputar-putar pelan, memainkan pensil di
    // antena. Bilah kemajuan di atas terisi. Selesai: kaget, turun dari kursi, bersorak.
    pose: (u) => {
      const selesai = u > 7.8
      const putar = Math.sin(u * 1.4)
      if (selesai) return { ki: [16, 40], ka: [84, 40], bentukKi: 'buka', bentukKa: 'buka', sikuKi: 0.5, sikuKa: 0.5, ekspresi: u < 8.1 ? 'kaget' : 'senang', lihat: [50, 2], sq: u < 8.0 ? -0.07 : 0, dy: u < 8.5 ? -6 * Math.sin(((u - 7.8) / 0.7) * Math.PI) : 0 }
      return { sila: 1, dy: -2, ki: [30, 78], ka: [75, 32 + Math.sin(u * 5) * 2], sikuKa: 1, rot: putar * 9, dx: putar * 4, berat: false, ekspresi: 'bosan', lihat: [50, 2] }
    },
    latar: (t, u) => {
      const k = 1 - antara(u, 7.8, 8.3), putar = Math.sin(u * 1.4)
      if (k < 0.02) return ''
      return `<g opacity="${f2(k)}"><path d="M50 82 v8 M42 94 L50 90 L58 94 M46 96 L50 90 L54 96" stroke="${W.perak}" stroke-width="1.6" stroke-linecap="round"/>` +
        `<circle cx="42" cy="95" r="1.4" fill="${W.layar}" stroke="${W.perak}"/><circle cx="58" cy="95" r="1.4" fill="${W.layar}" stroke="${W.perak}"/>` +
        `<rect x="${r1(30 + putar * 4)}" y="78" width="40" height="6" rx="3" fill="${W.biru}" stroke="${W.krim}" stroke-width="1.2"/></g>`
    },
    benda: (ki, ka, t, w, d, u) => u < 7.8 ? `<path d="M${r1(ka.x)} ${r1(ka.y)} l6 -6" stroke="${W.kuning}" stroke-width="2.2" stroke-linecap="round"/><path d="M${r1(ka.x + 6)} ${r1(ka.y - 6)} l1.2 -1.2" stroke="${W.merah}" stroke-width="2.2" stroke-linecap="round"/>` : '',
    bendaLuar: (t, u) => {
      const k = Math.min(1, hal(u / 7.8) * 0.9 + antara(u, 7.2, 7.8) * 0.1), ada = 1 - antara(u, 9.2, 9.6)
      return `<g opacity="${f2(ada)}"><rect x="22" y="-4" width="56" height="7" rx="3.5" fill="${W.layar}" stroke="${W.krim}" stroke-width="1.2"/>` +
        `<rect x="23.4" y="-2.6" width="${r1(53.2 * k)}" height="4.2" rx="2.1" fill="${k >= 1 ? W.mint : W.biruMuda}"/>` +
        (k >= 1 ? `<path d="M80.5 -0.5 l1.6 1.6 l3 -3.4" fill="none" stroke="${W.mint}" stroke-width="1.4" stroke-linecap="round"/>` : `<circle cx="${r1(82 + Math.sin(t * 6) * 0.4)}" cy="-0.5" r="1.2" fill="${W.krim}" opacity="${f2(0.4 + 0.4 * Math.sin(t * 8))}"/>`) +
        '</g>' + konfeti(u, 8.0, 12)
    },
  },

  kacamata: {
    label: 'Sunglasses on',
    keluarga: 'gaya',
    durasi: 7,
    // Kacamata hitam jatuh dari atas, mendarat tepat di depan mata. Lipat tangan, condong santai, mengangguk pelan
    // mengikuti irama. Lalu kacamata didorong ke atas kening, mengedip ke kita.
    pose: (u) => {
      if (u < 1.0) return { lihat: [50, campur(-10, 30, antara(u, 0.2, 0.9))], ekspresi: 'kagum', ki: [24, 80], ka: [76, 80] }
      if (u < 5.2) return { ki: [61, 70], ka: [39, 72], sikuKi: -0.5, sikuKa: -0.5, rot: -7 + Math.sin(u * 4.2) * 2, dy: Math.abs(Math.sin(u * 4.2)) * 1.2, lihat: 'kita', mulut: 'seringai', ekspresi: 'netral', berat: false, sKi: 4, sKa: 26, lKa: 0.4 }
      if (u < 5.9) return { ka: [56, 38], bentukKa: 'tunjuk', sikuKa: 1, ki: [24, 80], ekspresi: 'netral', lihat: 'kita' }
      return { ki: [24, 80], ka: [76, 80], ekspresi: 'kedip', lihat: 'kita' }
    },
    benda: (ki, ka, t, w, d, u) => {
      const jatuh = antara(u, 0.4, 0.95), dorong = antara(u, 5.2, 5.7)
      const y = campur(-20, 47, jatuh * jatuh) - dorong * 15
      let s = `<g transform="translate(50 ${r1(y)}) rotate(${r1(-dorong * 4)})"><path d="M-14 -3.6 h11 q1 5.6 -5 6.6 q-6 -.4 -6 -6.6 Z M3 -3.6 h11 q0 6.2 -6 6.6 q-6 -1 -5 -6.6 Z" fill="#0b0d1a" stroke="${W.merah}" stroke-width="1.8" stroke-linejoin="round"/>` +
        `<path d="M-3 -2.6 q3 -1.6 6 0" fill="none" stroke="${W.merah}" stroke-width="1.6"/><path d="M-11.5 -2.4 l3.4 3.4 M-9.6 -2.6 l1.6 1.6 M5.5 -2.4 l3.4 3.4 M7.4 -2.6 l1.6 1.6" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity=".85"/></g>`
      if (u > 0.95 && u < 1.4) s += kilau(62, 44, 0.8 * Math.sin(((u - 0.95) / 0.45) * Math.PI), '#ffffff')
      return s
    },
  },
}

// Jalur kumbang: merayap kanan ke kiri di lantai, berhenti, melompat ke atas kepala, berjalan di sana.
const KUMBANG = (u) => {
  if (u < 3.6) { const k = antara(u, 0.2, 3.6); return { x: campur(104, 20, k), y: 94, arah: -1, kaki: 1 } }
  if (u < 4.2) return { x: 20, y: 94, arah: 1, kaki: 0 }
  if (u < 4.8) { const k = (u - 4.2) / 0.6; return { x: campur(20, 44, k), y: campur(94, 26, k) - 22 * Math.sin(k * Math.PI), arah: 1, kaki: 0 } }
  return { x: 44 + Math.sin((u - 4.8) * 2.2) * 10, y: 26, arah: Math.cos((u - 4.8) * 2.2) > 0 ? 1 : -1, kaki: 1 }
}
const kumbang = (k, t, s = 1) => {
  const kaki = k.kaki ? Math.sin(t * 30) * 0.8 : 0
  return `<g transform="translate(${r1(k.x)} ${r1(k.y)}) scale(${r1(k.arah * s)} ${s})">` +
    `<path d="M-2.4 0 l-1.4 ${r1(1.6 + kaki)} M0 .4 l0 ${r1(1.8 - kaki)} M2.2 0 l1.4 ${r1(1.6 + kaki)}" stroke="${W.krim}" stroke-width=".7" stroke-linecap="round"/>` +
    `<path d="M-3.6 0 a3.6 3 0 0 1 7.2 0 Z" fill="${W.merah}" stroke="${W.krim}" stroke-width=".7"/><path d="M0 -3 V0" stroke="${W.layar}" stroke-width=".6"/>` +
    `<circle cx="-1.6" cy="-1.3" r=".6" fill="${W.layar}"/><circle cx="1.6" cy="-1.5" r=".6" fill="${W.layar}"/>` +
    `<circle cx="-4.2" cy="-.6" r="1.5" fill="${W.layar}" stroke="${W.krim}" stroke-width=".6"/><circle cx="-4.6" cy="-1" r=".35" fill="#ffffff"/></g>`
}

// Goresan kapur: kurung kurawal kiri dan kanan, hati kuning di tengah, garis bawah. Titik-titik dalam koordinat tokoh.
const kurawal = (x0, arah) => {
  const p = []
  for (let i = 0; i <= 16; i++) {
    const s = i / 16, y = 22 + s * 34, lekuk = Math.abs(s - 0.5) < 0.08 ? 3.6 * (1 - Math.abs(s - 0.5) / 0.08) : 0
    p.push([x0 + arah * (1.6 * Math.cos(s * Math.PI * 2) + lekuk - 1.6), y])
  }
  return p
}
const hatiTitik = () => {
  const p = []
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2, x = 16 * Math.sin(a) ** 3, y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))
    p.push([92.5 + x * 0.42, 38 + y * 0.42])
  }
  return p
}
const KAPUR = {
  goresan: [
    { a: 0.6, b: 1.6, titik: kurawal(80, 1) },
    { a: 1.8, b: 2.8, titik: kurawal(105, -1) },
    { a: 2.9, b: 4.4, titik: hatiTitik(), warna: W.kuning },
    { a: 4.6, b: 5.3, titik: [[78, 62], [85, 63], [92, 62.4], [99, 63.2], [106, 62]] },
  ],
  ujung(u) {
    for (const g of this.goresan) if (u >= g.a - 0.15 && u <= g.b) { const k = antara(u, g.a, g.b), i = Math.min(g.titik.length - 1, Math.floor(k * (g.titik.length - 1))); return g.titik[i] }
    return null
  },
}
