// Atlas tekstur dekal kota (tanpa three.js; kota3d.js membungkusnya jadi DataTexture).
// Fasad: delapan kolom 64 x 64 piksel, tiap kolom satu bentuk (kantor kaca, apartemen, rumah, menara, empat toko). Satu kolom
// adalah satu petak lebar 4 m dan satu lantai; shader mengulangnya sepanjang muka gedung. Separuh atas atlas (baris 64..127)
// adalah lapisan cat (kusen, kanopi, papan nama; warnanya tetap), separuh bawah (baris 0..63) adalah lapisan kaca (r = terang,
// a = tutupan; shader mewarnainya siang atau malam). Marka: 64 x 32, empat jalur 8 piksel (putus-putus, zebra, penuh).
// Gaya mengikuti kampus: pastel, kusen gelap 0x4b4a5c, tanpa gradasi kecuali kaca.
import { SEL, BARIS_MARKA } from "./kotaRinci.js";

export const LEBAR_ATLAS = 64 * SEL.jumlah;
export const TINGGI_ATLAS = 128;
const T = 64;

const rgb = (w) => [(w >> 16) & 255, (w >> 8) & 255, w & 255];
const GELAP = rgb(0x4b4a5c);
const PUTIH = rgb(0xfffaf0);

export function gambarAtlasFasad() {
  const d = new Uint8Array(LEBAR_ATLAS * TINGGI_ATLAS * 4);
  // koordinat tile: x 0..63 ke kanan, y 0..63 ke atas; lapisan 0 = kaca, 1 = cat
  const px = (kol, lapis, x, y, w, a = 255) => {
    if (x < 0 || x >= T || y < 0 || y >= T) return;
    const i = ((lapis * T + y) * LEBAR_ATLAS + kol * T + x) * 4;
    d[i] = w[0];
    d[i + 1] = w[1];
    d[i + 2] = w[2];
    d[i + 3] = a;
  };
  const kotak = (kol, lapis, x0, y0, x1, y1, w, a = 255) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) px(kol, lapis, x, y, w, a);
  };
  // kaca: terang menurun ke bawah (pantulan langit), sedikit bergaris
  const kaca = (kol, x0, y0, x1, y1) => {
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / Math.max(1, y1 - y0 - 1);
      const l = Math.round(190 + 65 * t - (((x0 + y) >> 2) & 1) * 8);
      for (let x = x0; x < x1; x++) px(kol, 0, x, y, [l, l, l]);
    }
  };
  // jendela berkusen: kaca di dalam, kusen cat di luar, ambang terang di bawah
  const jendela = (kol, x0, y0, x1, y1, k = 3) => {
    kotak(kol, 1, x0 - k, y0 - k, x1 + k, y1 + k, GELAP);
    kotak(kol, 1, x0, y0, x1, y1, GELAP, 0);
    kaca(kol, x0, y0, x1, y1);
    kotak(kol, 1, x0 - k - 1, y0 - k - 3, x1 + k + 1, y0 - k, PUTIH);
  };

  // pelat lantai: garis terang di puncak tiap petak kantor, apartemen, dan menara (lantai terbaca sebagai tumpukan, bukan kotak polos)
  for (const kol of [SEL.kantor, SEL.apartemen, SEL.menara, SEL.kantorPita, SEL.apartemenBalkon, SEL.menaraKisi]) kotak(kol, 1, 0, 61, 64, 64, PUTIH);
  // papan sambung: garis tipis di dinding rumah
  for (const kol of [SEL.rumah, SEL.rumahPintu]) for (let y = 4; y < 60; y += 8) kotak(kol, 1, 0, y, 64, y + 1, rgb(0xb7ab94));
  // 0 kantor: satu jendela lebar dengan satu tiang tengah
  jendela(SEL.kantor, 7, 14, 57, 50, 3);
  kotak(SEL.kantor, 1, 30, 14, 34, 50, GELAP);
  // 1 apartemen: dua jendela kecil, pagar balkon, mesin pendingin di bawah jendela kanan
  jendela(SEL.apartemen, 9, 22, 27, 48, 2);
  jendela(SEL.apartemen, 37, 22, 55, 48, 2);
  kotak(SEL.apartemen, 1, 4, 10, 60, 12, GELAP);
  for (let x = 6; x < 60; x += 6) kotak(SEL.apartemen, 1, x, 10, x + 1, 20, GELAP);
  kotak(SEL.apartemen, 1, 38, 2, 54, 9, rgb(0xe6e1d6));
  kotak(SEL.apartemen, 1, 40, 4, 52, 7, rgb(0xb9b4a8));
  // 2 rumah: jendela lebar, daun jendela hijau muda, kotak bunga merah muda
  jendela(SEL.rumah, 17, 22, 47, 48, 2);
  kotak(SEL.rumah, 1, 6, 20, 14, 50, rgb(0x93b88e));
  kotak(SEL.rumah, 1, 50, 20, 58, 50, rgb(0x93b88e));
  kotak(SEL.rumah, 1, 17, 14, 47, 19, rgb(0xf2b6c1));
  for (let x = 19; x < 46; x += 5) kotak(SEL.rumah, 1, x, 19, x + 3, 22, rgb(0x93b88e));
  // 3 menara: dua jendela tinggi per petak dengan tiang beton di antaranya; dinding tetap terlihat berwarna
  jendela(SEL.menara, 6, 10, 27, 54, 2);
  jendela(SEL.menara, 37, 10, 58, 54, 2);
  // 8 kantor pita: satu pita kaca penuh selebar petak dengan tiga tiang tipis, pelat putih di bawahnya, dinding terang di atasnya
  kotak(SEL.kantorPita, 1, 1, 16, 63, 46, GELAP);
  kotak(SEL.kantorPita, 1, 3, 18, 61, 44, GELAP, 0);
  kaca(SEL.kantorPita, 3, 18, 61, 44);
  for (const x of [19, 35, 50]) kotak(SEL.kantorPita, 1, x, 18, x + 2, 44, GELAP);
  kotak(SEL.kantorPita, 1, 0, 12, 64, 15, PUTIH);
  kotak(SEL.kantorPita, 1, 0, 47, 64, 57, rgb(0xe6e1d6));
  // 9 apartemen balkon: tiga jendela sempit, pelat balkon putih dan pagar tiang di bawahnya
  for (const x of [7, 27, 47]) jendela(SEL.apartemenBalkon, x, 26, x + 10, 52, 2);
  kotak(SEL.apartemenBalkon, 1, 0, 17, 64, 21, PUTIH);
  kotak(SEL.apartemenBalkon, 1, 0, 9, 64, 11, GELAP);
  for (let x = 2; x < 64; x += 5) kotak(SEL.apartemenBalkon, 1, x, 11, x + 1, 17, GELAP);
  // 10 menara kisi: dinding kaca penuh, dibagi kisi tiang (tiap 16 piksel) dan balok (tiap 12 piksel)
  kaca(SEL.menaraKisi, 0, 2, 64, 59);
  for (let x = 0; x < 64; x += 16) kotak(SEL.menaraKisi, 1, x, 2, x + 2, 59, GELAP);
  for (let y = 2; y < 59; y += 12) kotak(SEL.menaraKisi, 1, 0, y, 64, y + 2, GELAP);
  // 11 rumah pintu: pintu hijau berundak di kiri, satu jendela dengan kotak bunga di kanan
  kotak(SEL.rumahPintu, 1, 6, 2, 28, 4, rgb(0xe6e1d6));
  kotak(SEL.rumahPintu, 1, 8, 4, 26, 40, GELAP);
  kotak(SEL.rumahPintu, 1, 10, 6, 24, 38, rgb(0x93b88e));
  kotak(SEL.rumahPintu, 1, 14, 28, 20, 35, GELAP);
  jendela(SEL.rumahPintu, 36, 22, 56, 46, 2);
  kotak(SEL.rumahPintu, 1, 36, 15, 56, 20, rgb(0xf2b6c1));
  for (let x = 38; x < 55; x += 5) kotak(SEL.rumahPintu, 1, x, 20, x + 3, 23, rgb(0x93b88e));
  // 4..7 toko: kanopi bergaris dua warna bergerigi, etalase, papan nama
  const kanopi = [[0xe3957d, 0xfffaf0], [0x7fc4ae, 0xfffaf0], [0xf6c76b, 0xfffaf0], [0x9db8e8, 0xfffaf0]];
  const papan = [0x9a93a8, 0x4b4a5c, 0x8fb48a, 0xcdb8e8];
  SEL.toko.forEach((kol, k) => {
    jendela(kol, 7, 6, 57, 32, 2);
    kotak(kol, 1, 28, 6, 36, 32, GELAP, 0); // pintu: kaca penuh, tanpa tiang
    kotak(kol, 1, 28, 4, 36, 6, GELAP);
    const [a, b] = kanopi[k];
    for (let x = 0; x < 64; x++) {
      const w = rgb(((x >> 3) & 1 ? b : a));
      kotak(kol, 1, x, 36, x + 1, 46, w);
      const turun = (x >> 2) & 1 ? 2 : 0; // gerigi bawah kanopi
      kotak(kol, 1, x, 34 - turun, x + 1, 36, w);
    }
    kotak(kol, 1, 4, 49, 60, 62, rgb(papan[k]));
    for (let x = 8; x < 56; x += 7) kotak(kol, 1, x, 53, x + 4, 58, PUTIH);
  });
  return d;
}

export function gambarAtlasMarka() {
  const W = 64;
  const H = 32;
  const d = new Uint8Array(W * H * 4);
  const baris = [[BARIS_MARKA.putus, 27], [BARIS_MARKA.zebra, 32], [BARIS_MARKA.penuh, 64]];
  for (const [b, lebar] of baris) for (let y = b * 8; y < b * 8 + 8; y++) for (let x = 0; x < lebar; x++) d.set([255, 248, 232, 255], (y * W + x) * 4);
  return { data: d, lebar: W, tinggi: H };
}
