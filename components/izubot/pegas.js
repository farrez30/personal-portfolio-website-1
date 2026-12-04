// Mesin gerak pegas untuk Izubot bot. Semua gerak berasal dari pegas teredam (spring-damper), jadi tiap perubahan
// sasaran menghasilkan anticipation, overshoot, dan follow-through sendiri, tanpa kurva yang ditulis tangan.
// Tangan digerakkan ke titik sasaran (siku menekuk sendiri), kaki punya sudut dan lipatan sendiri, dan saat
// tidak diperintah, Izubot berganti aktivitas sendiri (lihat aktivitas.js).
// Satuan: koordinat viewBox tokoh (0..100), sudut dalam derajat, waktu dalam detik.

import { AKTIVITAS, KELUARGA, DIAM } from './aktivitas.js'
import { DAFTAR_EKSPRESI } from './gambar.js'

export class Pegas {
  // k = kekakuan, c = redaman. Rasio redaman zeta = c / (2 * sqrt(k)): < 1 memantul, 1 pas, > 1 lamban.
  constructor(nilai = 0, k = 170, c = 14) { this.x = nilai; this.v = 0; this.t = nilai; this.k = k; this.c = c }
  maju(dt) {
    const a = -this.k * (this.x - this.t) - this.c * this.v
    this.v += a * dt
    this.x += this.v * dt
  }
}

const batas = (n, a, b) => Math.max(a, Math.min(b, n))

export function buatGerak({ acak = true, benih = 7 } = {}) {
  const s = {
    x: new Pegas(0, 60, 11), y: new Pegas(0, 60, 11),
    sq: new Pegas(0, 260, 17), rot: new Pegas(0, 120, 10),
    kiX: new Pegas(DIAM.ki[0], 150, 13), kiY: new Pegas(DIAM.ki[1], 150, 13),
    kaX: new Pegas(DIAM.ka[0], 150, 13), kaY: new Pegas(DIAM.ka[1], 150, 13),
    sikuKi: new Pegas(1, 100, 14), sikuKa: new Pegas(1, 100, 14),
    ant: new Pegas(0, 90, 5),
    sKi: new Pegas(12, 230, 15), sKa: new Pegas(12, 230, 15),
    lKi: new Pegas(0, 260, 16), lKa: new Pegas(0, 260, 16),
    dy: new Pegas(0, 120, 14),
    sila: new Pegas(0, 90, 13), // 0 = berdiri, 1 = duduk bersila
    // arah pandang: pegas cepat dan hampir tanpa pantul, jadi lompatan sasaran terbaca sebagai lirikan (saccade)
    gX: new Pegas(0, 520, 40), gY: new Pegas(0, 520, 40),
  }
  // acak berbenih supaya lembar kontak bisa diulang persis
  let a = benih >>> 0
  const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

  let waktu = 0, aksi = 'idle', mulaiAksi = 0, udara = false, vy = 0, py = 0, kedip = 0
  let akt = null, mulaiAkt = 0, gantiBerikut = 2.5
  let bentukKi = 'bulat', bentukKa = 'bulat', mata = 'buka', mulut = 'senyum'
  // benda di tangan tidak muncul atau hilang mendadak: yang lama memudar 0,2 s, baru yang baru muncul 0,3 s
  let aktLama = null, uLama = 0, alphaLama = 0, alphaBaru = 0
  // ekspresi: dari aktivitas, atau sapaan emosi sesaat (emote) yang menimpa selama beberapa detik
  let ekspresi = 'netral', emote = null, emoteSampai = 0
  // pandangan: sasaran dari aktivitas atau gerak (lihat), kursor pengunjung, atau lirikan acak
  let lihat, antPaksa, salto = false, mulaiUdara = 0
  let kursor = null, keluarSejak = -1, titikKeluar = null, lirik = null, lirikSampai = 0, sumberPandang = 'kita'
  const jadwal = []
  const LAPIS = ['benda', 'bendaTengah', 'bendaBelakang']

  const tangan = (ki, ka) => { if (ki) { s.kiX.t = ki[0]; s.kiY.t = ki[1] } if (ka) { s.kaX.t = ka[0]; s.kaY.t = ka[1] } }
  const punyaBenda = (a) => a && [...LAPIS, 'bendaLuar', 'latar', 'depanLayar'].some((k) => a[k])

  function mulaiAktivitas(nama) {
    const baru = nama ? AKTIVITAS[nama] : null
    if (punyaBenda(akt) && alphaBaru > 0) { aktLama = akt; uLama = waktu - mulaiAkt; alphaLama = alphaBaru }
    // sudut badan dirapikan ke -180..180 supaya setelah berputar penuh (tidur) tidak berputar balik
    s.rot.x = ((s.rot.x + 180) % 360 + 360) % 360 - 180
    akt = baru; mulaiAkt = waktu; alphaBaru = 0
  }

  // Kursor pengunjung dalam koordinat viewBox; null = kursor meninggalkan halaman. Halaman web tidak bisa tahu posisi
  // kursor di luar jendela browser, jadi Izubot menatap titik keluarnya, lalu mencari, dan menyapa saat kursor kembali.
  function penunjuk(x, y) {
    if (x == null) { if (kursor) { titikKeluar = kursor; keluarSejak = waktu } kursor = null; return }
    if (!kursor && keluarSejak >= 0) {
      if (waktu - keluarSejak > 3 && aksi === 'idle') {
        emote = 'kaget'; emoteSampai = waktu + 0.35
        jadwal.push([waktu + 0.35, () => { emote = 'senang'; emoteSampai = waktu + 1.6; if (aksi === 'idle' && !akt) ke('wave') }])
      }
      keluarSejak = -1; titikKeluar = null
    }
    kursor = { x, y }
  }

  function ke(nama) {
    if (DAFTAR_EKSPRESI.includes(nama)) { emote = nama; emoteSampai = waktu + 3; return }
    if (AKTIVITAS[nama]) { aksi = 'idle'; jadwal.length = 0; mulaiAktivitas(nama); gantiBerikut = waktu + (AKTIVITAS[nama].durasi ?? 6); return }
    aksi = nama; mulaiAksi = waktu; jadwal.length = 0; mulaiAktivitas(null)
    const pada = (dt, f) => jadwal.push([waktu + dt, f])
    bentukKi = 'bulat'; bentukKa = 'bulat'; antPaksa = undefined
    lihat = nama === 'point' ? [112, 50] : 'kita'
    if (nama === 'salto') {
      // salto ke belakang: jongkok, melompat, satu putaran penuh di udara sambil meringkuk, mendarat, "ta-da"
      pada(0, () => { s.sq.t = 0.16; s.lKi.t = 0.9; s.lKa.t = 0.9; s.sKi.t = 22; s.sKa.t = 22; tangan([22, 86], [78, 86]); s.sikuKi.t = -0.3; s.sikuKa.t = -0.3; mata = 'buka' })
      pada(0.2, () => { udara = true; salto = true; mulaiUdara = waktu; vy = -150; s.sq.t = 0; tangan([30, 34], [70, 34]); bentukKi = 'buka'; bentukKa = 'buka'; s.sikuKi.t = 0.3; s.sikuKa.t = 0.3; s.lKi.t = 1; s.lKa.t = 1; s.sKi.t = 30; s.sKa.t = 30; mata = 'pejam' })
    } else if (nama === 'hop') {
      pada(0, () => { s.sq.t = 0.13; s.lKi.t = 0.8; s.lKa.t = 0.8; s.sKi.t = 22; s.sKa.t = 22; tangan([22, 86], [78, 86]); s.sikuKi.t = -0.3; s.sikuKa.t = -0.3 })
      pada(0.14, () => { udara = true; vy = -115; s.sq.t = 0; s.lKi.t = 0; s.lKa.t = 0; s.sKi.t = 4; s.sKa.t = 4; tangan([28, 34], [72, 34]); bentukKi = 'buka'; bentukKa = 'buka'; s.sikuKi.t = 0.3; s.sikuKa.t = 0.3 })
      pada(0.26, () => { s.lKi.t = 0.75; s.lKa.t = 0.45; s.sKi.t = 18; s.sKa.t = -8 })
    } else if (nama === 'wave') {
      pada(0, () => { tangan([31, 74], [84, 36]); s.sikuKi.t = 1; s.sikuKa.t = 1; bentukKa = 'buka'; s.rot.t = -5; mata = 'senang'; s.lKi.t = 0.7; s.sKi.t = -15 })
      pada(1.6, () => { s.rot.t = 0; mata = 'buka'; s.lKi.t = 0; s.sKi.t = 12; aksi = 'idle'; mulaiAktivitas(null) })
    } else if (nama === 'point') {
      pada(0, () => { s.rot.t = 9; tangan([24, 82], [64, 80]); s.sikuKa.t = -0.6; s.sq.t = 0.1; mata = 'lirik'; s.lKa.t = 0.4; s.sKa.t = 4 })
      pada(0.18, () => { s.rot.t = -8; tangan([18, 70], [100, 54]); bentukKa = 'tunjuk'; s.sikuKa.t = 0.2; s.sq.t = -0.06; s.x.t = 4; mulut = 'o'; s.sKa.t = 26; s.lKa.t = 0; s.sKi.t = -6; s.lKi.t = 0.35 })
      pada(0.45, () => { mulut = 'senyum' })
      pada(1.5, () => { s.rot.t = 0; s.x.t = 0; s.sq.t = 0; mata = 'buka'; s.sKa.t = 12; s.sKi.t = 12; s.lKi.t = 0; aksi = 'idle' })
    } else if (nama === 'tunjukKiri' || nama === 'tunjukAtas') {
      // menunjuk ke bagian halaman yang dituju chat: Izubot di pojok kanan bawah, jadi isinya selalu di kiri atau di atas
      const atas = nama === 'tunjukAtas'
      lihat = atas ? [40, -20] : [-14, 46]
      pada(0, () => { s.rot.t = -9; tangan([36, 82], [76, 82]); s.sikuKi.t = -0.6; s.sq.t = 0.1; mata = 'lirik'; s.lKi.t = 0.4 })
      pada(0.18, () => { s.rot.t = atas ? 0 : 8; tangan(atas ? [26, 8] : [0, 52], [82, 70]); bentukKi = 'tunjuk'; s.sikuKi.t = 0.2; s.sq.t = -0.06; s.x.t = atas ? 0 : -4; mulut = 'o'; s.sKi.t = 20; s.lKa.t = 0.35 })
      pada(0.45, () => { mulut = 'senyum' })
      pada(1.6, () => { s.rot.t = 0; s.x.t = 0; s.sq.t = 0; mata = 'buka'; s.sKa.t = 12; s.sKi.t = 12; s.lKa.t = 0; aksi = 'idle' })
    } else if (nama === 'fly') {
      pada(0, () => { s.sq.t = 0.12; s.lKi.t = 0.8; s.lKa.t = 0.8; s.sKi.t = 20; s.sKa.t = 20; tangan([22, 86], [78, 86]) })
      pada(0.15, () => { s.x.t = 26; s.y.t = -24; s.sq.t = 0 })
      pada(0.75, () => { s.x.t = -22; s.y.t = -16 })
      pada(1.35, () => { s.x.t = 0; s.y.t = 0 })
      pada(1.75, () => { s.sq.x = 0.14; s.lKi.x = 0.9; s.lKa.x = 0.9; s.sKi.t = 12; s.sKa.t = 12; aksi = 'idle' })
    }
  }

  // Pemilih variasi. Aktivitas sejenis (mis. delapan cara tidur) satu keluarga: Auto memilih keluarga dulu, jadi
  // keluarga yang variasinya banyak tidak lebih sering muncul. Empat keluarga terakhir tidak dipilih lagi, dan di
  // dalam keluarga variasinya diambil dari kantong acak sampai habis, baru dikocok ulang (tanpa mengulang yang terakhir).
  const riwayat = [], kantong = {}
  function pilihAktivitas() {
    const nama = Object.keys(KELUARGA)
    const boleh = nama.filter((k) => !riwayat.includes(k))
    const kel = (boleh.length ? boleh : nama)[Math.floor(rnd() * (boleh.length || nama.length))]
    riwayat.push(kel); if (riwayat.length > Math.min(4, nama.length - 1)) riwayat.shift()
    if (!kantong[kel]?.length) {
      const isi = [...KELUARGA[kel]]
      for (let i = isi.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [isi[i], isi[j]] = [isi[j], isi[i]] }
      const terakhir = kantong[kel]?.terakhir
      if (isi.length > 1 && isi[isi.length - 1] === terakhir) [isi[0], isi[isi.length - 1]] = [isi[isi.length - 1], isi[0]]
      kantong[kel] = isi
    }
    const v = kantong[kel].pop(); kantong[kel].terakhir = v
    return v
  }

  function idle() {
    if (acak && waktu >= gantiBerikut) {
      // ganti aktivitas: kadang kembali ke napas biasa di antara dua aktivitas
      const nama = akt && rnd() < 0.35 ? null : pilihAktivitas()
      mulaiAktivitas(nama)
      gantiBerikut = waktu + (akt?.durasi ?? 3.5 + rnd() * 2.5)
      // saat hanya bernapas, kadang muncul emosi sesaat, atau sesekali gerak spontan (lompat, salto, melambai)
      if (!akt && rnd() < 0.6) { emote = ['senang', 'malu', 'kaget', 'bingung', 'cinta', 'sedih', 'bangga', 'kedip', 'jahil', 'bosan', 'tertawa'][Math.floor(rnd() * 11)]; emoteSampai = waktu + 1.8 }
      else if (!akt && rnd() < 0.3) { ke(['hop', 'salto', 'wave'][Math.floor(rnd() * 3)]); return }
    }
    const u = waktu - mulaiAkt
    const p = akt ? akt.pose(u) : {}
    const w = Math.sin(waktu * 2.4)
    const berat = p.berat !== false
    lihat = p.lihat; antPaksa = p.ant
    // pindah tumpuan berat badan sebagai lapisan dasar, aktivitas boleh menimpanya; kepala ikut menoleh sedikit ke arah pandang
    s.x.t = p.dx ?? (berat ? w * 1.4 : 0)
    s.rot.t = (p.rot ?? (berat ? -w * 3 : 0)) + s.gX.x * 2.5
    s.sq.t = p.sq ?? (Math.abs(w) * 0.02 - 0.01)
    s.dy.t = p.dy ?? 0
    s.lKi.t = p.lKi ?? (berat && w > 0 ? w * 0.35 : 0)
    s.lKa.t = p.lKa ?? (berat && w < 0 ? -w * 0.35 : 0)
    s.sKi.t = p.sKi ?? 12 - (berat ? w * 4 : 0)
    s.sKa.t = p.sKa ?? 12 + (berat ? w * 4 : 0)
    // tangan: tanpa aktivitas, berayun santai di samping badan dengan fase berbeda
    tangan(p.ki ?? [DIAM.ki[0] + Math.sin(waktu * 2.4 + 0.6) * 3, DIAM.ki[1] - Math.abs(Math.sin(waktu * 2.4 + 0.6)) * 2],
      p.ka ?? [DIAM.ka[0] + Math.sin(waktu * 2.4 + 2.2) * 3, DIAM.ka[1] - Math.abs(Math.sin(waktu * 2.4 + 2.2)) * 2])
    s.sikuKi.t = p.sikuKi ?? 1; s.sikuKa.t = p.sikuKa ?? 1
    bentukKi = p.bentukKi ?? 'bulat'; bentukKa = p.bentukKa ?? 'bulat'
    mata = p.mata ?? 'buka'; mulut = p.mulut ?? 'senyum'
    s.sila.t = p.sila ?? 0
    ekspresi = p.ekspresi ?? akt?.ekspresi ?? 'netral'
  }

  function maju(dt) {
    waktu += dt
    while (jadwal.length && jadwal[0][0] <= waktu) jadwal.shift()[1]()

    if (aksi === 'idle' && !udara) idle()
    if (aksi === 'wave' && waktu - mulaiAksi > 0.2) {
      const u = waktu - mulaiAksi
      tangan(null, [84 + Math.sin(u * 11) * 7, 36 - Math.abs(Math.cos(u * 11)) * 2])
      s.rot.t = -5 + Math.sin(u * 11 - 0.8) * 3
      s.sKi.t = -15 + Math.sin(u * 5.5) * 8
    }
    if (aksi === 'fly') {
      const laju = Math.hypot(s.x.v, s.y.v)
      s.rot.t = batas(s.x.v * 0.35, -22, 22)
      s.sq.t = -batas(laju * 0.0035, 0, 0.2)
      // tangan tertinggal di belakang arah terbang
      const ox = batas(-s.x.v * 0.25, -14, 14), oy = batas(-s.y.v * 0.25, -14, 14)
      tangan([20 + ox, 74 + oy], [80 + ox, 74 + oy])
      if (waktu - mulaiAksi > 0.15 && waktu - mulaiAksi < 1.6) {
        const u = (waktu - mulaiAksi) * 13
        s.sKi.t = 10 + Math.sin(u) * 22; s.sKa.t = 10 - Math.sin(u) * 22
        s.lKi.t = 0.45 + Math.cos(u) * 0.35; s.lKa.t = 0.45 - Math.cos(u) * 0.35
      }
    }

    if (aksi === 'fly') lihat = [50 + batas(s.x.v, -60, 60), 47 + batas(s.y.v, -60, 60)]

    const lamaUdara = 2 * 150 / 520 // waktu di udara untuk salto (naik lalu turun)
    const kemajuanSalto = salto ? Math.min(1, (waktu - mulaiUdara) / lamaUdara) : 0
    if (udara) {
      vy += 520 * dt; py += vy * dt
      s.sq.t = -batas(Math.abs(vy) * 0.0016, 0, 0.16)
      if (vy > 0 && (!salto || kemajuanSalto > 0.72)) { s.lKi.t = 0.2; s.lKa.t = 0.2; s.sKi.t = 16; s.sKa.t = 16; tangan([16, 60], [84, 60]) }
      if (py >= 0 && vy > 0) {
        py = 0; udara = false; s.sq.x = 0.15; s.sq.t = 0
        s.lKi.x = 0.9; s.lKa.x = 0.9; s.lKi.t = 0; s.lKa.t = 0
        if (salto) { salto = false; s.rot.x = 0; s.rot.v = 0; s.rot.t = 0; mata = 'buka'; emote = 'bangga'; emoteSampai = waktu + 1.6 }
        aksi = 'idle'; gantiBerikut = waktu + 1.5
      }
    }

    // ---- arah pandang ----
    // sasaran dalam koordinat tokoh; kursor datang dalam koordinat layar SVG, jadi geser badan dikurangkan dulu
    const ox = s.x.x, oy = s.y.x + py + s.dy.x
    let sasaran = null
    if (lihat !== undefined) { sasaran = lihat === 'kita' ? null : lihat; sumberPandang = lihat === 'kita' ? 'kita' : 'benda' }
    else if (kursor) { sasaran = [kursor.x - ox, kursor.y - oy]; sumberPandang = 'kursor' }
    else if (titikKeluar && waktu - keluarSejak < 2.5) {
      // kursor baru keluar jendela: tatap terus ke arah ia pergi (dilebihkan, karena ia sudah di luar)
      sasaran = [50 + (titikKeluar.x - ox - 50) * 3, 47 + (titikKeluar.y - oy - 47) * 3]; sumberPandang = 'keluar'
    } else if (titikKeluar) {
      // mencari: menoleh kiri dan kanan pelan
      sasaran = [50 + Math.sin((waktu - keluarSejak) * 1.5) * 70, 40]; sumberPandang = 'mencari'
    } else {
      // tanpa kursor (layar sentuh, atau belum digerakkan): menatap kita, sesekali melirik ke tempat lain
      if (waktu >= lirikSampai) { lirik = rnd() < 0.55 ? null : [50 + (rnd() - 0.5) * 120, 47 + (rnd() - 0.5) * 80]; lirikSampai = waktu + (lirik ? 0.7 + rnd() * 0.6 : 2 + rnd() * 2.5) }
      sasaran = lirik; sumberPandang = lirik ? 'lirik' : 'kita'
    }
    // arah dipertahankan (bukan dipotong per sumbu, yang membuat pandang menempel di sudut), lalu sedikit dibesarkan
    // supaya lirikan kecil di layar benda tetap terbaca
    if (sasaran) {
      const dx = sasaran[0] - 50, dy = sasaran[1] - 47, L = Math.max(16, Math.hypot(dx, dy))
      s.gX.t = batas((dx / L) * 1.35, -1, 1); s.gY.t = batas((dy / L) * 1.35, -1, 1)
    } else { s.gX.t = 0; s.gY.t = 0 }
    if (sumberPandang === 'mencari' && !akt && aksi === 'idle' && !(emote && waktu < emoteSampai)) ekspresi = 'bingung'

    s.ant.t = antPaksa ?? batas(-s.x.v * 0.08 - s.rot.v * 0.04 - (udara ? vy * 0.03 : (s.y.v + s.dy.v) * 0.06), -9, 9)
    for (const p of Object.values(s)) p.maju(dt)
    // salto: sudut badan diatur langsung (bukan pegas) supaya tepat satu putaran saat mendarat
    if (udara && salto) { s.rot.x = -360 * (kemajuanSalto * kemajuanSalto * (3 - 2 * kemajuanSalto)); s.rot.v = 0; s.rot.t = s.rot.x }

    if (alphaLama > 0) alphaLama = Math.max(0, alphaLama - dt / 0.2)
    else if (punyaBenda(akt)) alphaBaru = Math.min(1, alphaBaru + dt / 0.3)
    kedip -= dt
    if (kedip < -3.2) kedip = 0.12
  }

  function pose() {
    const sq = s.sq.x
    return {
      dx: s.x.x, dy: s.y.x + py + s.dy.x, miring: s.rot.x,
      sy: 1 - sq, sx: 1 + sq * 0.8,
      tKi: { x: s.kiX.x, y: s.kiY.x }, tKa: { x: s.kaX.x, y: s.kaY.x },
      sikuKi: s.sikuKi.x, sikuKa: s.sikuKa.x, bentukKi, bentukKa,
      antena: s.ant.x,
      sudutKakiKi: s.sKi.x, sudutKakiKa: s.sKa.x,
      lipatKi: batas(s.lKi.x, 0, 1.1), lipatKa: batas(s.lKa.x, 0, 1.1),
      mata: kedip > 0 ? 'pejam' : mata, mulut, sila: s.sila.x,
      pandang: { x: s.gX.x, y: s.gY.x },
      bendaLuar: layarLapis('bendaLuar'), latar: layarLapis('latar'), depanLayar: layarLapis('depanLayar'),
      ekspresi: emote && waktu < emoteSampai ? emote : (aksi === 'wave' ? 'senang' : ekspresi),
      ...Object.fromEntries(LAPIS.map((k) => [k, lapis(k)])),
    }
  }

  // Lapis yang tidak ikut badan (zzz, ayunan, papan): muncul 0,4 s; yang lama memudar 0,2 s dengan waktu dibekukan.
  function layarLapis(k) {
    const lama = alphaLama > 0 ? aktLama?.[k] : null, baru = akt?.[k]
    if (!lama && !baru) return null
    const u = waktu - mulaiAkt, a = Math.min(1, u / 0.4)
    return (t) => (lama ? `<g opacity="${alphaLama.toFixed(2)}">${lama(t, uLama)}</g>` : '') + (baru ? `<g opacity="${a.toFixed(2)}">${baru(t, u)}</g>` : '')
  }

  // Satu lapis benda: benda aktivitas lama (memudar, waktunya dibekukan) di bawah benda aktivitas baru (muncul).
  function lapis(k) {
    const lama = alphaLama > 0 ? aktLama?.[k] : null, baru = alphaBaru > 0 ? akt?.[k] : null
    if (!lama && !baru) return null
    const u = waktu - mulaiAkt
    return (ki, ka, t, w, d) => (lama ? `<g opacity="${alphaLama.toFixed(2)}">${lama(ki, ka, t, w, d, uLama)}</g>` : '') +
      (baru ? `<g opacity="${alphaBaru.toFixed(2)}">${baru(ki, ka, t, w, d, u)}</g>` : '')
  }

  return {
    ke, maju, pose, penunjuk,
    get waktu() { return waktu }, get aksi() { return aksi }, get pandang() { return sumberPandang },
    get aktivitas() { return Object.keys(AKTIVITAS).find((k) => AKTIVITAS[k] === akt) ?? 'napas' },
  }
}
