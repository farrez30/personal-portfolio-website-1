// Variasi tidur Izubot. Auto memilih satu dari keluarga 'tidur' secara acak (pegas.js), jadi tidak pernah tidur
// dengan cara yang sama dua kali berturut-turut. Rujukan riset: maskot/riset-idle.md (menguap lalu tidur dari
// Microsoft Agent Idle3, tidur berdiri dan gelembung dari ikonografi manga dan Kirby Sleep, jalan sambil tidur
// dari konvensi kartun, kejang hipnik untuk tersentak bangun, tidur di meja dari trope "asleep in class").
// Topi tidur polos bergaris biru-krim, bukan hijau atau ungu berbintik (uji tukar: itu milik Kirby).
//
// Badan rebah: rot -90 memutar kepala ke kiri dan kaki ke kanan (sumbu putar di 50, 55), dy menurunkan sisi kepala
// ke lantai. Benda di lapis lokal (benda, bendaTengah, bendaBelakang) ikut berputar bersama badan.

import { r1, f2, W, teks, kilau, hati, hal, antara, campur } from './bantu.js'

// zzz naik dari titik (x, y), tidak ikut berputar
export const zzz = (t, x = 76, y = 26, warna = W.biruMuda) =>
  teks(x + Math.sin(t) * 2, y - (t * 5) % 8, 'z', warna, 9) + teks(x + 8, y - 8 - (t * 3) % 6, 'z', W.biru, 7)

// Gelembung tidur dari garis mulut di layar muka: mengembang dan mengempis bersama napas, pecah di akhir.
const gelembung = (x, y, r, pecah = 0) => {
  if (pecah > 0) {
    if (pecah >= 1) return ''
    let s = ''
    for (const a of [0, 1.05, 2.1, 3.15, 4.2, 5.25]) s += `<path d="M${r1(x + Math.cos(a) * (r + 2 * pecah))} ${r1(y + Math.sin(a) * (r + 2 * pecah))} l${r1(Math.cos(a) * 2.4)} ${r1(Math.sin(a) * 2.4)}" stroke="${W.biruMuda}" stroke-width="1.1" stroke-linecap="round" opacity="${f2(1 - pecah)}"/>`
    return s
  }
  return `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${W.biruMuda}" fill-opacity=".22" stroke="${W.biruMuda}" stroke-width="1.1"/>` +
    `<path d="M${r1(x - r * 0.5)} ${r1(y - r * 0.35)} q${r1(r * 0.25)} ${r1(-r * 0.35)} ${r1(r * 0.6)} ${r1(-r * 0.25)}" fill="none" stroke="#ffffff" stroke-width=".8" opacity=".8"/>`
}

// Topi tidur kain bergaris, ujungnya jatuh ke kanan dengan bola benang. Menutup pangkal antena.
const topi = (t, w, goyang = 0) => {
  const ux = 86 + goyang, uy = 30 + Math.abs(goyang) * 0.3
  return `<g transform="translate(50 31) scale(.84) translate(-50 -31)"><path d="M29 33 C31 15 46 7 60 9 C72 11 ${r1(80 + goyang * 0.5)} 18 ${r1(ux)} ${r1(uy)} L${r1(ux - 4)} ${r1(uy + 1)} C${r1(74 + goyang * 0.3)} 22 70 20 71 33 Z" fill="${W.biru}" stroke="${w}" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<path d="M36 19 C42 15 48 13 54 12.5 M33 26 C42 20 52 17 62 16.5 M64 13 C70 16 ${r1(74 + goyang * 0.3)} 20 ${r1(78 + goyang * 0.5)} 25" fill="none" stroke="${W.krim}" stroke-width="2.2" stroke-linecap="round" opacity=".9"/>` +
    `<path d="M28 34 Q50 27 72 34" fill="none" stroke="${W.krim}" stroke-width="4" stroke-linecap="round"/><path d="M28 34 Q50 27 72 34" fill="none" stroke="${w}" stroke-width="1" stroke-linecap="round" opacity=".6"/>` +
    `<circle cx="${r1(ux - 1)}" cy="${r1(uy + 2)}" r="3.4" fill="${W.krim}" stroke="${w}" stroke-width="1.3"/></g>`
}

// Celana piyama biru bergaris di pangkal kaki, di balik kepala (lapis bendaBelakang).
const piyama = (w) =>
  `<path d="M36 64 L64 64 L66 80 L56 81 L50 74 L44 81 L34 80 Z" fill="${W.biru}" stroke="${w}" stroke-width="1.5" stroke-linejoin="round"/>` +
  `<path d="M40 70 L39 80 M46 70 L46 77 M54 70 L54 77 M60 70 L61 80" stroke="${W.krim}" stroke-width="1.3" stroke-linecap="round" opacity=".85"/>`

// Kemajuan rebah: 0 berdiri, 1 berbaring. Turun antara a..b, bangun antara c..d.
const rebah = (u, a, b, c, d) => antara(u, a, b) * (1 - antara(u, c, d))

export const TIDUR = {
  tidurBerdiri: {
    label: 'Sleep: nod off standing',
    keluarga: 'tidur',
    durasi: 11,
    // Tangan lemas di samping. Kepala tertunduk pelan, antena layu, gelembung tidur mengembang di mulut.
    // Gelembung pecah: tersentak bangun (kejang hipnik), menoleh kiri-kanan, malu, lalu terkantuk lagi.
    pose: (u) => {
      const tunduk = u < 4.9 ? antara(u, 0.6, 3.6) : u < 7.5 ? 0 : antara(u, 7.5, 10.5)
      const ayun = Math.sin(u * 1.3) * 1.5 * tunduk
      const dasar = { ki: [24 + ayun, 88], ka: [76 + ayun, 88], sikuKi: 0.15, sikuKa: 0.15, berat: false }
      if (u < 4.9 || u >= 7.5) {
        const napas = Math.sin(u * 2.2)
        return { ...dasar, rot: 9 * tunduk + ayun, dy: 2.5 * tunduk, sq: 0.03 * tunduk + napas * 0.012, ant: 7 * tunduk, mata: tunduk > 0.35 ? 'pejam' : undefined, ekspresi: tunduk > 0.35 ? 'ngorok' : 'ngantuk', lihat: [50, 80] }
      }
      // 4.9 pecah: sentak, mata besar, tangan terlempar keluar
      if (u < 5.5) return { ki: [12, 66], ka: [88, 66], bentukKi: 'buka', bentukKa: 'buka', sikuKi: 0.4, sikuKa: 0.4, sq: u < 5.05 ? -0.09 : 0, rot: 0, ekspresi: 'kaget', lihat: 'kita', berat: false }
      if (u < 6.5) return { ...dasar, ekspresi: 'bingung', lihat: u < 6.0 ? [-20, 40] : [120, 40], rot: u < 6.0 ? -4 : 4 }
      // mengelap mulut dengan punggung tangan, malu
      return { ki: dasar.ki, ka: [56 + Math.sin(u * 14) * 3, 59], sikuKa: 1, ekspresi: 'malu', lihat: 'kita' }
    },
    bendaTengah: (ki, ka, t, w, d, u) => {
      if (u > 1.6 && u < 4.9) {
        const tumbuh = antara(u, 1.6, 4.7), napas = (Math.sin(u * 2.2) + 1) / 2
        return gelembung(55, 61, 1.5 + tumbuh * 5.5 + napas * 1.6)
      }
      if (u >= 4.9 && u < 5.4) return gelembung(55, 61, 8.6, (u - 4.9) / 0.5)
      if (u > 8.6) return gelembung(55, 61, 1.2 + antara(u, 8.6, 11) * 4 + (Math.sin(u * 2.2) + 1) * 0.6)
      return ''
    },
    bendaLuar: (t, u) => (u > 2.2 && u < 4.9) || u > 9.2 ? zzz(t, 74, 24) : u > 4.9 && u < 5.6 ? teks(70, 24, '!', W.kuning, 11) : '',
  },

  tidurAyunan: {
    label: 'Sleep: hammock, hands behind head',
    keluarga: 'tidur',
    durasi: 12,
    // Melompat ke ayunan, bersandar dengan dua tangan di belakang kepala (siku mencuat), kaki kanan menjuntai
    // dan berayun. Ayunan diam di layar, kainnya melendut mengikuti badan.
    pose: (u) => {
      const k = rebah(u, 0.9, 1.6, 10.4, 11.1)
      const ayun = Math.sin(u * 1.25) * 3 * k
      if (u < 0.9) return { ki: [22, 86], ka: [78, 86], sq: u > 0.5 ? 0.12 : 0, lKi: u > 0.5 ? 0.7 : 0, lKa: u > 0.5 ? 0.7 : 0, ekspresi: 'senang', lihat: [50, 90] }
      if (u > 11.1) return { ki: [22, 84], ka: [78, 84], ekspresi: 'senang', lihat: 'kita', sq: u < 11.3 ? 0.1 : 0 }
      const lompat = u < 1.25 ? -14 * Math.sin(((u - 0.9) / 0.35) * Math.PI / 2) : -14 + 20 * antara(u, 1.25, 1.6)
      return {
        ki: [33, 34], ka: [67, 34], sikuKi: 1, sikuKa: 1,
        rot: -24 * hal(k) + ayun, dy: lompat * (1 - antara(u, 10.4, 11.1)), dx: ayun,
        sKi: 10, lKi: 1, sKa: 58 + Math.sin(u * 1.25 + 0.8) * 12 * k, lKa: 0.2,
        sq: Math.sin(u * 1.8) * 0.015 * k, berat: false,
        mata: k > 0.6 ? 'pejam' : undefined, ekspresi: k > 0.6 ? 'lelap' : 'senang', lihat: k > 0.6 ? undefined : 'kita',
      }
    },
    latar: (t, u) => {
      const ayun = Math.sin(u * 1.25) * 3 * rebah(u, 0.9, 1.6, 10.4, 11.1)
      return `<path d="M-6 30 L${r1(8 + ayun * 0.6)} 70 M106 30 L${r1(92 + ayun * 0.6)} 70" stroke="${W.krim}" stroke-width="1.2" opacity=".8"/>` +
        `<path d="M${r1(8 + ayun * 0.6)} 70 Q${r1(50 + ayun)} 80 ${r1(92 + ayun * 0.6)} 70" fill="none" stroke="${W.merah}" stroke-width="2" opacity=".6"/>`
    },
    depanLayar: (t, u) => {
      const k = rebah(u, 0.9, 1.6, 10.4, 11.1), ayun = Math.sin(u * 1.25) * 3 * k, x = (n) => r1(n + ayun * 0.6)
      const lendut = 100 + 4 * k
      // kain ayunan di depan badan: belang merah-krim, lengkung bawah melendut saat diduduki
      return `<path d="M${x(8)} 70 Q${r1(50 + ayun)} ${r1(lendut)} ${x(92)} 70 Q${r1(50 + ayun)} ${r1(84 + 2 * k)} ${x(8)} 70 Z" fill="${W.merah}" stroke="${W.krim}" stroke-width="1.5" stroke-linejoin="round"/>` +
        `<path d="M${x(20)} 78 Q${r1(50 + ayun)} ${r1(lendut - 8)} ${x(80)} 78" fill="none" stroke="${W.krim}" stroke-width="2.6" opacity=".9"/>`
    },
    bendaLuar: (t, u) => (u > 2.4 && u < 10.2 ? zzz(t, 74, 18) : ''),
  },

  tidurGuling: {
    label: 'Sleep: bolster and pyjamas',
    keluarga: 'tidur',
    durasi: 13,
    // Dilihat dari atas kasur (muka tetap tegak, gaya kartun tidur di ranjang): topi tidur dan celana piyama,
    // menguap, bantal muncul, lalu memeluk guling di sampingnya dengan kaki kanan menindih guling.
    // Sesekali memeluk lebih erat dan muncul hati kecil. Bangun, menguap, bantal hilang.
    pose: (u) => {
      const k = rebah(u, 1.4, 2.2, 11.4, 12.1)
      if (u < 1.4 || u > 12.1) return { ka: [58, 64], sikuKa: 1, ki: [21, 80], ekspresi: 'menguap', sq: -0.04 * antara(u % 12.1, 0.2, 0.9), lihat: 'kita' }
      const peluk = (u % 3.4) > 2.4 && (u % 3.4) < 2.9 ? 1 : 0
      return {
        ki: [63 - peluk, 79], ka: [77, 60 + peluk], sikuKi: 1, sikuKa: 1, bentukKa: 'buka',
        rot: 12 * hal(k) + Math.sin(u * 1.9) * 1.2, dx: -3 * k,
        sKi: 4, lKi: 0.3, sKa: 46, lKa: 0.2,
        sq: Math.sin(u * 1.9) * 0.02 * k, berat: false,
        mata: 'pejam', ekspresi: peluk ? 'cinta' : 'lelap', lihat: 'kita',
      }
    },
    latar: (t, u) => bantal(rebah(u, 1.2, 1.6, 12.0, 12.4)),
    bendaBelakang: (ki, ka, t, w, d, u) => {
      const k = rebah(u, 1.4, 2.0, 11.6, 12.1)
      if (k < 0.02) return piyama(w)
      const peluk = (u % 3.4) > 2.4 && (u % 3.4) < 2.9 ? 1.2 : 0
      // guling di samping kanan (koordinat lokal), krim bermotif titik biru, muncul dari bawah
      const y0 = 36, h = 60 * k
      return piyama(w) + `<g opacity="${f2(k * 1.5)}"><rect x="${r1(66 + peluk * 0.5)}" y="${r1(y0 + 60 - h)}" width="${r1(15 - peluk)}" height="${r1(h)}" rx="7" fill="${W.kuning}" stroke="${w}" stroke-width="1.6"/>` +
        (k > 0.9 ? [10, 22, 34, 46].map((dy, i) => `<circle cx="${70 + (i % 2) * 7}" cy="${r1(y0 + dy)}" r="1.3" fill="${W.merah}"/>`).join('') +
        `<path d="M66.6 ${r1(y0 + 5)} h13.8 M66.6 ${r1(y0 + 55)} h13.8" stroke="${W.merah}" stroke-width="1.3"/>` : '') + '</g>'
    },
    // kaki kanan menindih guling: digambar ulang di atas guling (kaki aslinya tersembunyi di baliknya)
    benda: (ki, ka, t, w, d, u) => {
      const k = rebah(u, 1.6, 2.2, 11.4, 11.8)
      const kaki = k > 0.05 ? `<g opacity="${f2(k)}"><path d="M57 72 Q72 ${r1(70 + 4 * (1 - k))} 79 ${r1(80 - 2 * k)}" fill="none" stroke="${w}" stroke-width="2.8" stroke-linecap="round"/>` +
        `<ellipse cx="81.5" cy="${r1(81 - 2 * k)}" rx="4.4" ry="2.5" transform="rotate(30 81.5 ${r1(81 - 2 * k)})" fill="${d}" stroke="${w}" stroke-width="2.2"/></g>` : ''
      return kaki + topi(t, w, Math.sin(u * 1.9) * 1.5)
    },
    bendaLuar: (t, u) => {
      if (u < 0.3 || u > 12.6) return ''
      if (u < 1.4 || u > 12.1) return teks(18, 30, 'ahh', W.krim, 6)
      const f = (u % 3.4)
      return zzz(t, 12, 30) + (f > 2.5 && f < 3.3 ? hati(84, 36 - (f - 2.5) * 10, 0.6, W.merah).replace('/>', ` opacity="${f2(1 - (f - 2.5) / 0.8)}"/>`) : '')
    },
  },

  tidurMeringkuk: {
    label: 'Sleep: curled up, dreaming of running',
    keluarga: 'tidur',
    durasi: 12,
    // Dilihat dari atas kasur: bantal, selimut ditarik sampai dagu, lutut ditekuk di bawah selimut (benjol).
    // Di tengah mimpi berlari: benjol lutut mengayuh cepat, telapak menyembul di ujung selimut, tersenyum.
    pose: (u) => {
      const k = rebah(u, 0.6, 1.6, 10.6, 11.4)
      const mimpi = u > 5 && u < 7.6 ? Math.sin(u * 16) : 0
      const tarik = antara(u, 0.6, 1.6) * (1 - antara(u, 10.6, 11.4))
      return {
        ki: tarik < 0.05 ? [22, 82] : [36, campur(88, 72, tarik)], ka: tarik < 0.05 ? [78, 82] : [64, campur(88, 72, tarik)], sikuKi: 1, sikuKa: 1,
        rot: Math.sin(u * 1.6) * 1.5 * k, sKi: 14 + mimpi * 22, sKa: 14 - mimpi * 22, lKi: 0.25 * k + Math.max(0, mimpi) * 0.6, lKa: 0.25 * k + Math.max(0, -mimpi) * 0.6,
        sq: Math.sin(u * 1.7) * 0.02 * k, berat: false,
        mata: k > 0.5 ? 'pejam' : undefined, mulut: mimpi ? 'lebar' : undefined, ekspresi: k > 0.5 ? (u > 5 && u < 7.6 ? 'senang' : 'lelap') : 'ngantuk', lihat: 'kita',
      }
    },
    latar: (t, u) => bantal(rebah(u, 0.4, 0.8, 11.2, 11.6)),
    bendaTengah: (ki, ka, t, w, d, u) => selimut(w, Math.min(ki.y, ka.y) - 1, { ayuh: u > 5 && u < 7.6 ? Math.sin(u * 16) : 0, benjol: 1, k: antara(u, 0.5, 0.9) * (1 - antara(u, 11.0, 11.5)) }),
    bendaLuar: (t, u) => (u > 1.8 && u < 10.4 ? zzz(t, 74, 26) + (u > 5 && u < 7.6 ? teks(20, 28 - (t * 6) % 8, '♪', W.kuning, 9) : '') : ''),
  },

  tidurTelentang: {
    label: 'Sleep: arms at the sides, loud snore',
    keluarga: 'tidur',
    durasi: 11,
    // Telentang lurus seperti papan, dua tangan lurus di samping di atas selimut. Dengkur keras: tiap tarikan
    // napas selimut naik, antena tertarik, lalu hembusan panjang membuat Z besar dan antena bergetar.
    pose: (u) => {
      const k = rebah(u, 0.5, 1.3, 9.8, 10.6)
      const f = (u % 2.4) / 2.4, tarik = f < 0.55 ? hal(f / 0.55) : 1 - hal((f - 0.55) / 0.45)
      return {
        ki: [26, 86], ka: [74, 86], sikuKi: 0.15, sikuKa: 0.15, bentukKi: 'buka', bentukKa: 'buka',
        sq: (-0.05 * tarik + 0.02) * k, ant: k > 0.5 ? (f > 0.55 ? Math.sin(u * 40) * 3 * (1 - (f - 0.55) / 0.45) : -4 * tarik) : undefined,
        sKi: 4, sKa: 4, berat: false,
        mata: k > 0.5 ? 'pejam' : undefined, mulut: k > 0.5 ? (f > 0.55 ? 'o' : 'datar') : undefined, ekspresi: k > 0.5 ? 'netral' : 'ngantuk', lihat: 'kita',
      }
    },
    latar: (t, u) => bantal(rebah(u, 0.3, 0.7, 10.4, 10.8)),
    bendaTengah: (ki, ka, t, w, d, u) => {
      const f = (u % 2.4) / 2.4, tarik = f < 0.55 ? hal(f / 0.55) : 1 - hal((f - 0.55) / 0.45)
      const k = antara(u, 0.4, 1.2) * (1 - antara(u, 9.9, 10.7))
      return selimut(w, campur(92, 72, k), { naik: tarik * 2.5, k })
    },
    bendaLuar: (t, u) => {
      if (u < 1.6 || u > 9.8) return ''
      const f = (u % 2.4) / 2.4
      if (f < 0.55) return ''
      const k = (f - 0.55) / 0.45
      return teks(64 + k * 10, 26 - k * 10, 'Z', W.biruMuda, 9 + k * 8).replace('<text', `<text opacity="${f2(1 - k)}"`) + teks(58 + k * 6, 34 - k * 6, 'z', W.biru, 7).replace('<text', `<text opacity="${f2(1 - k)}"`)
    },
  },

  tidurJalan: {
    label: 'Sleep: sleepwalking',
    keluarga: 'tidur',
    durasi: 12,
    // Jalan sambil tidur: mata terpejam, dua lengan lurus ke depan arah jalan, langkah kaku. Menabrak tepi,
    // memantul pelan tanpa bangun, berbalik, kembali ke tengah, lalu bangun bingung "di mana aku".
    pose: (u) => {
      const posisi = u < 3.2 ? campur(0, 13, antara(u, 0.6, 3.2)) : u < 3.7 ? 13 - 3 * antara(u, 3.2, 3.45) : u < 8.6 ? campur(10, -12, antara(u, 4.4, 8.6)) : campur(-12, 0, antara(u, 8.6, 10))
      const arah = u < 3.7 ? 1 : u < 8.6 ? -1 : 1
      const jalan = (u > 0.6 && u < 3.2) || (u > 4.4 && u < 10) ? 1 : 0
      const l = Math.sin(u * 7) * jalan
      // lengan jauh lewat di bawah layar muka (dagu), bukan memotong muka
      const tangan = arah > 0 ? { ki: [84, 73], ka: [97, 60] } : { ki: [3, 60], ka: [16, 73] }
      if (u > 10.2) return { ki: [22, 82], ka: [78, 82], ekspresi: 'bingung', lihat: u < 11 ? [-30, 40] : [130, 40], sq: u < 10.35 ? -0.05 : 0 }
      return {
        ...tangan, sikuKi: 0.1, sikuKa: 0.1, dx: posisi, rot: arah * 6 + l * 2, dy: -Math.abs(l) * 1.2,
        sKi: 12 + Math.max(0, l) * 22 * arah, sKa: 12 - Math.max(0, -l) * 22 * arah, lKi: Math.max(0, l) * 0.6, lKa: Math.max(0, -l) * 0.6,
        sq: u > 3.2 && u < 3.4 ? 0.07 : 0, berat: false, mata: 'pejam', ekspresi: 'ngorok', lihat: [50 + arah * 40, 50],
      }
    },
    benda: (ki, ka, t, w, d, u) => topi(t, w, Math.sin(u * 7) * 2),
    bendaLuar: (t, u) => {
      let s = u < 10.2 ? zzz(t, 30, 22) : teks(66, 22, '?', W.kuning, 11)
      // menabrak tepi kanan: bintang kecil di ujung tangan
      if (u > 3.2 && u < 3.8) s += kilau(98, 52, 0.9 * Math.sin(((u - 3.2) / 0.6) * Math.PI), W.kuning)
      return s
    },
  },

  tidurLaptop: {
    label: 'Sleep: face down on the keyboard',
    keluarga: 'tidur',
    durasi: 12,
    // Bersila dengan laptop menghadap kita. Mengetik, terkantuk dua kali, lalu kepala jatuh ke keyboard: layar penuh
    // "zzzzzzz" yang terus bertambah. Tersentak, melihat layar, malu, menghapusnya, lanjut mengetik.
    pose: (u) => {
      const dasar = { sila: 1, dy: 6, berat: false, sikuKi: 1, sikuKa: 1 }
      const ketuk = Math.sin(u * 22) * 1.3
      if (u < 2) return { ...dasar, ki: [42, 79 + ketuk], ka: [58, 79 - ketuk], lihat: [50, 74], ekspresi: 'netral' }
      if (u < 4.6) {
        // dua kali terkantuk: kepala turun pelan, tersentak naik
        const f = (u - 2) % 1.3, turun = f < 1.0 ? antara(f, 0, 1.0) : 1 - antara(f, 1.0, 1.15)
        return { ...dasar, ki: [42, 82], ka: [58, 82], dy: 6 + 5 * turun, mata: turun > 0.5 ? 'pejam' : undefined, ekspresi: 'ngantuk', lihat: [50, 76] }
      }
      if (u < 8.6) return { ...dasar, ki: [30, 86], ka: [70, 86], sikuKi: 0.3, sikuKa: 0.3, dy: 14 + Math.sin(u * 2) * 0.6, rot: -4, mata: 'pejam', ekspresi: 'ngorok', sq: 0.05 + Math.sin(u * 2) * 0.01 }
      if (u < 9.4) return { ...dasar, ki: [26, 70], ka: [74, 70], bentukKi: 'buka', bentukKa: 'buka', dy: 4, sq: u < 8.75 ? -0.08 : 0, ekspresi: 'kaget', lihat: [50, 74] }
      if (u < 10.6) return { ...dasar, ki: [42, 82], ka: [61, 79 + Math.sin(u * 30)], bentukKa: 'tunjuk', ekspresi: 'malu', lihat: [52, 74] }
      return { ...dasar, ki: [42, 79 + ketuk], ka: [58, 79 - ketuk], lihat: [50, 74], ekspresi: 'netral' }
    },
    bendaTengah: (ki, ka, t, w, d, u) => {
      // laptop menghadap kita; isi layar berubah sesuai linimasa
      let isi
      if (u < 4.6 || u > 10.6) {
        const n = Math.floor((u > 10.6 ? u - 10.6 : u) * 3) % 4
        isi = [0, 1, 2].map((i) => `<path d="M43 ${69 + i * 3.6} h${i < n ? [10, 7, 12][i] : 0}" stroke="${[W.mint, W.biruMuda, W.kuning][i]}" stroke-width="1.6" stroke-linecap="round"/>`).join('')
      } else {
        // zzz mengetik sendiri, baris demi baris, lalu dihapus mundur saat malu
        const n = u < 9.4 ? Math.floor(Math.max(0, u - 4.7) * 9) : Math.max(0, 36 - Math.floor((u - 9.4) * 30))
        isi = [0, 1, 2].map((i) => {
          const m = Math.max(0, Math.min(12, n - i * 12))
          return m ? teks(42.5, 70 + i * 3.8, 'z'.repeat(m), W.mint, 3.4) : ''
        }).join('')
      }
      return `<path d="M33 88 L67 88 L62.5 81 L37.5 81 Z" fill="${W.perak}" stroke="${w}" stroke-width="1.8" stroke-linejoin="round"/>` +
        `<path d="M38 81 L41 65 L59 65 L62 81 Z" fill="${W.layar}" stroke="${w}" stroke-width="1.8" stroke-linejoin="round"/>` + isi
    },
    bendaLuar: (t, u) => (u > 5 && u < 8.6 ? zzz(t, 72, 34) : u > 8.6 && u < 9.3 ? teks(70, 30, '!', W.kuning, 11) : ''),
  },

  tidurDomba: {
    label: 'Sleep: counting sheep',
    keluarga: 'tidur',
    durasi: 13,
    // Bersila, mencoba tidur sambil menghitung domba di gelembung pikiran. Mata setengah terbuka mengikuti tiap domba
    // melompati pagar, angka bertambah. Setelah domba keempat matanya terpejam; domba kelima berhenti di atas
    // pagar, menoleh ke Izubot, lalu ikut tidur.
    pose: (u) => {
      const n = Math.floor((u - 1) / 1.8), f = ((u - 1) % 1.8) / 1.8
      const tidur = u > 8.4
      const xDomba = 64 + f * 30
      return {
        sila: 1, dy: 6, berat: false, ki: [34, 80], ka: [66, 80], bentukKi: 'buka', bentukKa: 'buka', sikuKi: 0.5, sikuKa: 0.5,
        rot: tidur ? 5 + Math.sin(u * 1.5) * 1.5 : 0, sq: tidur ? 0.03 : 0,
        mata: tidur ? 'pejam' : undefined, ekspresi: tidur ? 'lelap' : 'ngantuk',
        lihat: u > 1 && n < 4 ? [88 + (xDomba - 80) * 1.5, 2 + (6 - Math.sin(f * Math.PI) * 6 - 8) * 1.5] : [88, 0],
      }
    },
    bendaLuar: (t, u) => {
      // gelembung pikiran: tiga bulatan kecil menuju awan
      const muncul = antara(u, 0.2, 0.9)
      // isi gelembung digambar di koordinat kecil lalu diperbesar 1,6x di sekitar (80, 8) supaya domba terbaca
      let s = `<g opacity="${f2(muncul)}"><circle cx="66" cy="27" r="1.6" fill="none" stroke="${W.krim}" stroke-width="1"/><circle cx="71" cy="21" r="2.4" fill="none" stroke="${W.krim}" stroke-width="1"/></g>`
      s += `<g transform="translate(88 2) scale(1.5) translate(-80 -8)"><g opacity="${f2(muncul)}">` +
        `<path d="M62 16 q-4 -8 4 -10 q3 -7 11 -4 q6 -5 12 0 q8 -1 7 7 q5 5 -1 9 q0 6 -8 5 q-4 4 -10 1 q-7 3 -10 -2 q-7 0 -5 -6 Z" fill="${W.layar}" stroke="${W.krim}" stroke-width="1.2"/>` +
        `<path d="M81 13 v-6 M84 13 v-6 M79 8 h7" stroke="${W.krim}" stroke-width="1.1" stroke-linecap="round" opacity=".8"/></g>`
      const n = Math.floor((u - 1) / 1.8), f = ((u - 1) % 1.8) / 1.8
      const domba = (x, y, tidur) => `<g transform="translate(${r1(x)} ${r1(y)})"><ellipse cx="0" cy="0" rx="3.4" ry="2.4" fill="${W.krim}"/><circle cx="-2" cy="-1.3" r="1.5" fill="${W.krim}"/><circle cx="1.8" cy="-1.4" r="1.4" fill="${W.krim}"/>` +
        `<ellipse cx="3.6" cy="-0.6" rx="1.3" ry="1" fill="${W.kopi}"/>${tidur ? `<path d="M3.3 -0.8 h1" stroke="${W.krim}" stroke-width=".4"/>` : `<circle cx="3.9" cy="-0.9" r=".3" fill="${W.krim}"/>`}<path d="M-2 2 v1.6 M2 2 v1.6" stroke="${W.kopi}" stroke-width=".8"/></g>`
      if (u > 1 && n < 4) s += domba(66 + f * 26, 12 - Math.sin(f * Math.PI) * 6, false)
      if (u > 1) s += teks(64, 6, String(Math.min(4, n + (f > 0.5 ? 1 : 0))), W.kuning, 5)
      if (u > 8.2) {
        // domba kelima: naik ke pagar, berhenti, menoleh, tertidur di sana
        const naik = antara(u, 8.2, 8.9)
        s += domba(campur(66, 82, naik), 12 - naik * 4, u > 10)
        if (u > 10.4) s += teks(86, 4 - (t * 3) % 4, 'z', W.biruMuda, 4)
      }
      s += '</g>'
      if (u > 9) s += zzz(t, 24, 30)
      return s
    },
  },

  tidurMenguap: {
    label: 'Sleep: yawn, stretch, power down',
    keluarga: 'tidur',
    durasi: 10,
    // Urutan menguap lalu tidur (Idle3 di Microsoft Agent), versi robot: menguap lebar, menggeliat, lalu
    // "mematikan diri": layar muka meredup jadi satu titik siaga yang berdenyut, antena turun. Bangun: layar menyala.
    pose: (u) => {
      if (u < 1.6) return { ki: [22, 80], ka: [78, 80], ekspresi: 'menguap', sq: -0.05 * antara(u, 0.2, 1.0), lihat: 'kita' }
      if (u < 2.8) return { ki: [31, 10], ka: [69, 10], bentukKi: 'buka', bentukKa: 'buka', sikuKi: 0.2, sikuKa: 0.2, sq: -0.07, mata: 'pejam', mulut: 'o', berat: false }
      if (u < 8.6) return { ki: [26, 86], ka: [74, 86], sikuKi: 0.2, sikuKa: 0.2, sq: 0.04, dy: 2, ant: 8, mata: 'pejam', mulut: 'datar', ekspresi: 'netral', berat: false }
      return { ki: [22, 80], ka: [78, 80], ekspresi: u < 9.2 ? 'memuat' : 'senang', lihat: 'kita', sq: u < 8.75 ? -0.05 : 0 }
    },
    bendaTengah: (ki, ka, t, w, d, u) => {
      if (u < 3.0 || u > 8.7) return ''
      // layar meredup: menutup muka dengan warna dasar, lalu satu titik siaga berdenyut
      const redup = antara(u, 3.0, 3.6) * (1 - antara(u, 8.5, 8.7))
      const denyut = 0.35 + 0.35 * (Math.sin(u * 2.6) + 1) / 2
      return `<rect x="35" y="39" width="30" height="22" rx="7" fill="${d}" opacity="${f2(redup)}"/>` +
        `<circle cx="50" cy="50" r="1.4" fill="${W.mint}" opacity="${f2(redup * denyut)}"/>`
    },
    bendaLuar: (t, u) => (u > 0.2 && u < 1.6 ? teks(70, 28, 'ahh', W.krim, 6) : u > 4 && u < 8.4 ? zzz(t, 74, 26) : ''),
  },
}

// Bantal di balik kepala (tampak atas kasur): muncul dengan mengembang sedikit melewati ukuran akhirnya.
const bantal = (k) => {
  if (k < 0.02) return ''
  const s = k < 1 ? 0.6 + 0.4 * k + 0.12 * Math.sin(k * Math.PI) : 1
  return `<g transform="translate(50 47) scale(${s.toFixed(3)}) translate(-50 -47)" opacity="${f2(k * 1.4)}">` +
    `<path d="M16 26 Q50 19 84 26 Q90 40 84 54 Q50 59 16 54 Q10 40 16 26 Z" fill="${W.perak}" stroke="${W.krim}" stroke-width="1.6"/>` +
    `<path d="M22 30 Q50 25 78 30 M20 50 Q50 54 80 50" fill="none" stroke="#ffffff" stroke-width="1" opacity=".5"/></g>`
}

// Selimut tampak atas: tepi atasnya di yAtas (dipegang tangan), menutup kaki; telapak menyembul di bawah.
// ayuh: -1..1 kaki yang mengayuh di bawahnya (benjol lutut ikut bergeser); naik: terangkat oleh napas; k: 0..1 muncul.
const selimut = (w, yAtas, { ayuh = 0, benjol = 0, naik = 0, k = 1 } = {}) => {
  if (k < 0.02) return ''
  const y = yAtas - naik, b = 99
  const lutut = (x, dx) => `<path d="M${r1(x - 8 + dx)} ${r1(88 - benjol * 2)} q8 ${r1(-8 * benjol)} 16 0" fill="none" stroke="${W.krim}" stroke-width="1.4" opacity=".75"/>`
  // telapak menyembul di ujung selimut, ikut mengayuh
  const telapak = (x, dy) => `<ellipse cx="${r1(x)}" cy="${r1(b + 1.5 + dy)}" rx="4" ry="2.4" fill="${W.layar}" stroke="${w}" stroke-width="1.8"/>`
  return `<g opacity="${f2(Math.min(1, k * 1.6))}">${telapak(40, Math.max(0, ayuh) * 3)}${telapak(60, Math.max(0, -ayuh) * 3)}<path d="M12 ${r1(y + 2)} Q50 ${r1(y - 3)} 88 ${r1(y + 2)} L90 ${b - 1} Q50 ${b + 3} 10 ${b - 1} Z" fill="${W.merah}" stroke="${w}" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<path d="M12 ${r1(y + 5)} Q50 ${r1(y)} 88 ${r1(y + 5)}" fill="none" stroke="${W.krim}" stroke-width="3" opacity=".9"/>` +
    `<path d="M28 ${r1(y + 9)} L26 ${b - 2} M50 ${r1(y + 8)} L50 ${b + 1} M72 ${r1(y + 9)} L74 ${b - 2}" stroke="${W.krim}" stroke-width="1" opacity=".4"/>` +
    (benjol ? lutut(40, Math.max(0, ayuh) * 3) + lutut(60, -Math.max(0, -ayuh) * 3) : '') + '</g>'
}
