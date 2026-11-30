// Logika murni untuk "set stiker": lapisan gambar yang bisa ditarik, dilepas, lalu pulang sendiri
// ke tempatnya (keputusan Farrez 30 Nov 2026, ADR 0029). Tanpa DOM supaya bisa dites.
// Lapisan diurutkan dari bawah ke atas. Satuan piksel panggung, y ke bawah.

export const KEKAKUAN = 12; // pegas pulang; makin besar makin cepat
export const REDAMAN = 5; // sedikit memantul (rasio redam sekitar 0,72)
export const REDAM_TUNGGU = 3.5; // gesekan saat lapisan melayang menunggu giliran pulang
export const JEDA_PULANG = 0.6; // detik dari dilepas sampai mulai pulang
export const SELANG_PULANG = 0.55; // jarak mulai pulang antar lapisan, urut menurut waktu diambil
export const TANJAK = 0.7; // tarikan pegas mulai pelan (ease in) selama ini
export const KECEPATAN_MAKS = 700; // lemparan tanpa batas membuat lapisan terbang jauh
export const AMBANG_DIAM = 0.4;

export const batas = (x, a, b) => Math.min(b, Math.max(a, x));
export const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Posisi y atas tiap lapisan saat tumpukan tertutup, tumpukan dipusatkan di panggung. */
export function susunTumpukan(lapisan, tumpangTindih, tinggiPanggung, lebarPanggung = 0) {
  const n = lapisan.length;
  const atas = new Array(n);
  atas[0] = lapisan[0].y;
  for (let i = 1; i < n; i++) atas[i] = atas[i - 1] - lapisan[i].h + tumpangTindih;
  const tinggi = lapisan[0].y + lapisan[0].h - atas[n - 1];
  const geser = (tinggiPanggung - tinggi) / 2 - atas[n - 1];
  // Geser sejajar supaya kumpulan lapisan berada di tengah panggung (gambar sumber sering tidak simetris).
  const kiri = Math.min(...lapisan.map((l) => l.x));
  const kanan = Math.max(...lapisan.map((l) => l.x + l.w));
  return { tutup: atas.map((y) => y + geser), tinggi, geserX: (lebarPanggung - (kiri + kanan)) / 2 };
}

/** Kemajuan 0..1 buka satu lapisan; yang paling atas bergerak lebih dulu. */
export function bukaLapisan(buka, i, n) {
  return ease(batas((buka - (n - 1 - i) * 0.04) / 0.84, 0, 1));
}

/** Kekakuan pegas naik halus dari 0 selama TANJAK. */
export function kekakuanPulang(detikSejakMulai) {
  const r = batas(detikSejakMulai / TANJAK, 0, 1);
  return KEKAKUAN * r * r * (3 - 2 * r);
}

/** Satu langkah fisika untuk satu lapisan yang tidak dipegang. Mengembalikan true bila masih bergerak. */
export function langkahPegas(o, dt, pulang, detikSejakMulai) {
  const k = pulang ? kekakuanPulang(detikSejakMulai) : 0;
  const c = pulang ? REDAMAN : REDAM_TUNGGU;
  const langkah = 4;
  const h = dt / langkah;
  for (let i = 0; i < langkah; i++) {
    o.vx += (-k * o.x - c * o.vx) * h;
    o.vy += (-k * o.y - c * o.vy) * h;
    o.x += o.vx * h;
    o.y += o.vy * h;
  }
  if (pulang && Math.abs(o.x) + Math.abs(o.y) < AMBANG_DIAM && Math.abs(o.vx) + Math.abs(o.vy) < 4) {
    o.x = o.y = o.vx = o.vy = 0;
    return false;
  }
  return Math.abs(o.x) + Math.abs(o.y) + Math.abs(o.vx) + Math.abs(o.vy) > 0;
}

/** Pengendali tarik-lepas-pulang. Kunci lapisan = id; `urutan` dari bawah ke atas. */
export class PengendaliLapisan {
  constructor(id, { kurangiGerak = false } = {}) {
    this.id = id;
    this.kurangiGerak = kurangiGerak;
    this.o = Object.fromEntries(id.map((k) => [k, { x: 0, y: 0, vx: 0, vy: 0, dipegang: false, ambilT: 0, lepasT: 0, pulangT: Infinity, zTetap: false }]));
    this.z = Object.fromEntries(id.map((k, i) => [k, 1 + i]));
    this.zNaik = 10;
  }

  ambil(k, t) {
    const o = this.o[k];
    Object.assign(o, { dipegang: true, ambilT: t, pulangT: Infinity, vx: 0, vy: 0, zTetap: false });
    this.z[k] = ++this.zNaik;
  }

  /** Letakkan lapisan di (x, y) dengan kecepatan seret (px/detik) untuk lemparan. */
  geser(k, x, y, vx = 0, vy = 0) {
    const o = this.o[k];
    o.x = x;
    o.y = y;
    const s = Math.hypot(vx, vy);
    const f = s > KECEPATAN_MAKS ? KECEPATAN_MAKS / s : 1;
    o.vx = vx * f;
    o.vy = vy * f;
  }

  lepas(k, t, { diamDulu = false } = {}) {
    const o = this.o[k];
    o.dipegang = false;
    o.lepasT = t;
    if (diamDulu) o.vx = o.vy = 0;
    if (this.kurangiGerak) return this.reset(k);
    this.jadwalkanPulang(t);
  }

  /** Yang diambil lebih dulu pulang lebih dulu, tiap lapisan selang SELANG_PULANG. */
  jadwalkanPulang(t) {
    const antre = this.id
      .filter((k) => !this.o[k].dipegang && Math.abs(this.o[k].x) + Math.abs(this.o[k].y) > 2)
      .sort((a, b) => this.o[a].ambilT - this.o[b].ambilT);
    let sebelum = -Infinity;
    for (const k of antre) {
      const o = this.o[k];
      // yang belum mulai pulang dijadwalkan ulang, supaya yang diambil lebih dulu tetap pulang lebih dulu
      if (o.pulangT === Infinity || o.pulangT > t) o.pulangT = Math.max(o.lepasT + JEDA_PULANG, sebelum + SELANG_PULANG);
      sebelum = Math.max(sebelum, o.pulangT);
    }
  }

  reset(k) {
    const daftar = k ? [k] : this.id;
    for (const m of daftar) {
      Object.assign(this.o[m], { x: 0, y: 0, vx: 0, vy: 0, dipegang: false, pulangT: Infinity, zTetap: false });
      this.z[m] = 1 + this.id.indexOf(m);
    }
  }

  /** Maju satu bingkai. Mengembalikan { bergerak, denyut } (denyut = lapisan yang baru kembali ke urutan aslinya). */
  langkah(dt, t) {
    let bergerak = false;
    const denyut = [];
    for (const k of this.id) {
      const o = this.o[k];
      if (o.dipegang) {
        bergerak = true;
        continue;
      }
      const pulang = t >= o.pulangT;
      if (pulang && !o.zTetap) {
        // Urutan tumpuk dipulihkan saat lapisan mulai pulang, bukan sekaligus di akhir (itu terlihat sebagai flip).
        o.zTetap = true;
        this.z[k] = 1 + this.id.indexOf(k);
        denyut.push(k);
      }
      const masih = langkahPegas(o, dt, pulang, t - o.pulangT);
      if (pulang && !masih) {
        o.pulangT = Infinity;
        o.zTetap = false;
      }
      if (masih) bergerak = true;
    }
    return { bergerak, denyut };
  }
}
