// Garis coretan tangan untuk catatan pembuka. Tiap garis dibuat dalam beberapa varian dengan
// goyangan acak yang berbeda; menukar varian 10 kali sedetik memberi efek "line boil" (garis
// kapur yang bergetar), seperti animasi tangan yang digambar ulang tiap bingkai. Cara ini dipilih
// daripada filter SVG beranimasi, yang berat di iOS Safari di atas kanvas WebGL.

// Acak berbenih (mulberry32): varian yang sama tiap kali dihitung ulang, misalnya saat resize.
export function acak(benih) {
  let a = benih >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (n) => Math.round(n * 10) / 10;

// Kurva halus melewati semua titik (Catmull-Rom ke Bezier kubik).
export function kurva(titik) {
  if (titik.length < 2) return "";
  let d = `M${r1(titik[0][0])} ${r1(titik[0][1])}`;
  for (let i = 0; i < titik.length - 1; i++) {
    const p0 = titik[i - 1] ?? titik[i];
    const p1 = titik[i];
    const p2 = titik[i + 1];
    const p3 = titik[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${r1(c1[0])} ${r1(c1[1])} ${r1(c2[0])} ${r1(c2[1])} ${r1(p2[0])} ${r1(p2[1])}`;
  }
  return d;
}

// Lingkaran tangan mengelilingi kotak: mulai di kiri atas, berputar sedikit lebih dari satu
// putaran supaya ujungnya bertumpuk seperti coretan sungguhan.
export function lingkar(kotak, benih, { pad = 10, goyang = 1.8 } = {}) {
  const rnd = acak(benih);
  const cx = kotak.x + kotak.w / 2;
  const cy = kotak.y + kotak.h / 2;
  const rx = kotak.w / 2 + pad;
  const ry = kotak.h / 2 + pad;
  const n = 18;
  const mulai = -2.3;
  const titik = [];
  for (let i = 0; i <= n; i++) {
    const s = mulai + (i / n) * Math.PI * 2.12;
    const g = 1 + (rnd() - 0.5) * 0.06 + (i / n) * 0.05;
    titik.push([cx + Math.cos(s) * rx * g + (rnd() - 0.5) * goyang, cy + Math.sin(s) * ry * g + (rnd() - 0.5) * goyang]);
  }
  return kurva(titik);
}

// Panah melengkung dari `dari` ke `ke`, lengkungnya ke satu sisi (tekuk positif = kanan arah
// jalan). Mengembalikan batang dan kepala sebagai dua garis terpisah supaya kepala digambar
// setelah batangnya sampai.
export function panah(dari, ke, benih, { tekuk = 0.18, goyang = 1.6, kepala = 11 } = {}) {
  const rnd = acak(benih);
  const dx = ke[0] - dari[0];
  const dy = ke[1] - dari[1];
  const panjang = Math.hypot(dx, dy) || 1;
  const nx = -dy / panjang;
  const ny = dx / panjang;
  const n = 6;
  const titik = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const lengkung = Math.sin(t * Math.PI) * tekuk * panjang;
    const g = i === 0 || i === n ? 0 : goyang;
    titik.push([dari[0] + dx * t + nx * lengkung + (rnd() - 0.5) * g, dari[1] + dy * t + ny * lengkung + (rnd() - 0.5) * g]);
  }
  // Arah ujung dari dua titik terakhir kurva.
  const [ax, ay] = titik[n - 1];
  const sudut = Math.atan2(ke[1] - ay, ke[0] - ax);
  const sayap = (arah) => [ke[0] - Math.cos(sudut + arah) * kepala + (rnd() - 0.5) * goyang, ke[1] - Math.sin(sudut + arah) * kepala + (rnd() - 0.5) * goyang];
  const [k1, k2] = [sayap(0.5), sayap(-0.5)];
  return {
    batang: kurva(titik),
    kepala: `M${r1(k1[0])} ${r1(k1[1])} L${r1(ke[0])} ${r1(ke[1])} L${r1(k2[0])} ${r1(k2[1])}`,
  };
}

// Badan tetikus: kapsul tegak dengan ujung membulat, satu putaran plus sedikit tumpukan. Dengan
// `r` kecil jadi persegi panjang bersudut bulat (ponsel).
export function kapsul(kotak, benih, { goyang = 1.1, r: jari } = {}) {
  const rnd = acak(benih);
  const r = Math.min(jari ?? kotak.w / 2, kotak.w / 2);
  const cx = kotak.x + kotak.w / 2;
  const atas = kotak.y + r;
  const bawah = kotak.y + kotak.h - r;
  const titik = [];
  const g = () => (rnd() - 0.5) * goyang;
  // Dari tengah sisi kiri, naik melewati busur atas, turun di kanan, busur bawah, kembali ke kiri.
  const lebar = kotak.w / 2 - r;
  for (let i = 0; i <= 6; i++) {
    const s = Math.PI + (i / 6) * Math.PI;
    const geser = i < 3 ? -lebar : i > 3 ? lebar : 0;
    titik.push([cx + geser + Math.cos(s) * r + g(), atas + Math.sin(s) * r + g()]);
  }
  for (let i = 0; i <= 6; i++) {
    const s = (i / 6) * Math.PI;
    const geser = i < 3 ? lebar : i > 3 ? -lebar : 0;
    titik.push([cx + geser + Math.cos(s) * r + g(), bawah + Math.sin(s) * r + g()]);
  }
  titik.push([cx - kotak.w / 2 + g(), atas + 2 + g()]);
  return kurva(titik);
}

export const VARIAN = 3;
