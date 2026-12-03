// Tata letak catatan dan coretan pembuka, terpisah dari komponen supaya bisa dites tanpa browser.
import { kapsul, lingkar, panah, VARIAN } from "./coretan.js";

// Jadwal coretan dalam ms: tunda dan durasi gambar tiap garis; catatan muncul setelah garisnya.
export const JADWAL = {
  tetikus: { t: 900, d: 550 },
  gulirPanah: { t: 1400, d: 350 },
  gulirKepala: { t: 1750, d: 150 },
  saklarLingkar: { t: 700, d: 700 },
  saklarPanah: { t: 1350, d: 450 },
  saklarKepala: { t: 1800, d: 150 },
  musikLingkar: { t: 1500, d: 600 },
  musikPanah: { t: 2050, d: 400 },
  musikKepala: { t: 2450, d: 150 },
  catatanSaklar: 1650,
  catatanMusik: 2350,
  getar: 2650,
};

// Perkiraan tinggi catatan (baris mono 13 px x 1,5) untuk mencegah tabrakan sebelum diukur.
const TINGGI = { saklar: 92, musik: 44 };

export const tumpang = (a, b, jarak = 12) =>
  a.x < b.x + b.w + jarak && a.x + a.w + jarak > b.x && a.y < b.y + b.h + jarak && a.y + a.h + jarak > b.y;

// Letak catatan dan garis dari kotak saklar, tombol musik, dan ikon tetikus di blok tengah
// (semua px layar). Blok tengah diturunkan lewat CSS supaya catatan di bawah bilah tidak menimpanya;
// catatan saklar dan catatan musik saling menghindar.
export function tataPembuka({ vw, vh, saklar, musik, tetikus, tengah, sentuh = false }) {
  const lebarCatatan = Math.min(240, vw * 0.62);
  const tepi = 16;
  const jepit = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const coret = [];
  const catatan = {};
  const halangan = [musik].filter(Boolean).map((r) => ({ x: r.x - 8, y: r.y - 8, w: r.w + 16, h: r.h + 16 }));

  // Tetikus (atau panah geser di layar sentuh) digambar dengan kapur di kotak kosong blok tengah.
  if (tetikus) {
    // Ikon (tetikus, atau ponsel di layar sentuh), lalu panah turun sendiri di bawahnya yang
    // menunjuk arah gulir.
    const x = tetikus.x + tetikus.w / 2;
    const dari = [x, tetikus.y + tetikus.h + 10];
    const ke = [x + 1, tetikus.y + tetikus.h + 52];
    coret.push({ id: "tetikus", d: (b) => kapsul(tetikus, 71 + b * 7, sentuh ? { r: 5 } : {}), j: JADWAL.tetikus });
    coret.push({ id: "gulirPanah", d: (b) => panah(dari, ke, 83 + b * 11, { tekuk: 0.05, kepala: 9 }).batang, j: JADWAL.gulirPanah });
    coret.push({ id: "gulirKepala", d: (b) => panah(dari, ke, 83 + b * 11, { tekuk: 0.05, kepala: 9 }).kepala, j: JADWAL.gulirKepala });
  }

  const sempit = vw < 720;
  // Lengkung panah mengecil untuk jarak jauh, supaya busurnya tidak keluar layar.
  const tekukUntuk = (dari, ke, arah) => arah * 0.22 * Math.min(1, 150 / Math.hypot(ke[0] - dari[0], ke[1] - dari[1]));

  if (saklar) {
    // Tepat di bawah saklar; di layar sempit rata kiri di bawah bilah.
    let kiri = sempit ? tepi + 4 : jepit(saklar.x + saklar.w / 2 - 70, tepi, vw - tepi - lebarCatatan);
    const atas = saklar.y + saklar.h + (sempit ? 52 : 68);
    const m = halangan[0];
    if (!sempit && musik && tumpang({ x: kiri, y: atas, w: lebarCatatan, h: TINGGI.saklar }, m)) kiri = m.x + m.w + 16;
    const dari = [kiri + 30, atas - 8];
    const ke = [saklar.x + saklar.w * 0.4, saklar.y + saklar.h + 14];
    const tekuk = tekukUntuk(dari, ke, ke[0] > dari[0] ? -1 : 1);
    coret.push({ id: "saklarLingkar", d: (b) => lingkar(saklar, 31 + b * 17), j: JADWAL.saklarLingkar });
    coret.push({ id: "saklarPanah", d: (b) => panah(dari, ke, 41 + b * 19, { tekuk }).batang, j: JADWAL.saklarPanah });
    coret.push({ id: "saklarKepala", d: (b) => panah(dari, ke, 41 + b * 19, { tekuk }).kepala, j: JADWAL.saklarKepala });
    catatan.saklar = { x: kiri, y: atas, lebar: lebarCatatan };
  }

  if (musik) {
    const cx = musik.x + musik.w / 2;
    const cy = musik.y + musik.h / 2;
    const s = catatan.saklar;
    let kiri;
    let atas;
    let dari;
    let ke;
    if (sempit) {
      // Di bawah catatan saklar, rata kanan, panah naik ke cakram.
      kiri = vw - tepi - lebarCatatan;
      atas = (s ? s.y + TINGGI.saklar + 22 : musik.y + musik.h + 60);
      dari = [kiri + lebarCatatan * 0.72, atas - 8];
      ke = [cx, musik.y + musik.h + 12];
    } else {
      // Di samping cakram, panah mendatar; turun melewati catatan saklar bila menimpanya.
      const kanan = cx < vw / 2;
      kiri = jepit(kanan ? musik.x + musik.w + 56 : musik.x - 56 - lebarCatatan, tepi, vw - tepi - lebarCatatan);
      atas = cy - 10;
      if (s && tumpang({ x: kiri, y: atas, w: lebarCatatan, h: TINGGI.musik }, { x: s.x, y: s.y, w: s.lebar, h: TINGGI.saklar }, 16)) atas = s.y + TINGGI.saklar + 24;
      dari = kanan ? [kiri - 8, atas + 10] : [kiri + lebarCatatan + 8, atas + 10];
      ke = kanan ? [musik.x + musik.w + 12, cy] : [musik.x - 12, cy];
    }
    const tekuk = tekukUntuk(dari, ke, 1);
    coret.push({ id: "musikLingkar", d: (b) => lingkar(musik, 53 + b * 23, { pad: 8 }), j: JADWAL.musikLingkar });
    coret.push({ id: "musikPanah", d: (b) => panah(dari, ke, 61 + b * 29, { tekuk }).batang, j: JADWAL.musikPanah });
    coret.push({ id: "musikKepala", d: (b) => panah(dari, ke, 61 + b * 29, { tekuk }).kepala, j: JADWAL.musikKepala });
    catatan.musik = { x: kiri, y: atas, lebar: lebarCatatan };
  }

  return { coret: coret.map((c) => ({ id: c.id, j: c.j, varian: Array.from({ length: VARIAN }, (_, b) => c.d(b)) })), catatan, tetikus, sentuh };
}

