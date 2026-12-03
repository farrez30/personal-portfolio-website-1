// Tata letak catatan kapur, terpisah dari komponen supaya bisa dites tanpa browser. Satu skenario
// (skenario.js) menyebut sasaran-sasarannya; tiap sasaran dilingkari, diberi panah, dan catatannya
// ditaruh di sisi yang paling lapang tanpa menimpa sasaran lain, blok tengah, atau catatan lain.
import { kapsul, lingkar, panah, VARIAN } from "./coretan.js";

// Jadwal dalam ms. Sasaran ke-i mulai di AWAL + i * SELANG: lingkar, lalu panah, kepala, catatan.
export const JADWAL = { awal: 700, selang: 800, lingkar: 650, panah: 420, kepala: 150, tetikus: { t: 900, d: 550 }, gulirPanah: { t: 1400, d: 350 }, gulirKepala: { t: 1750, d: 150 } };

export const jadwalSasaran = (i) => {
  const t = JADWAL.awal + i * JADWAL.selang;
  return {
    lingkar: { t, d: JADWAL.lingkar },
    panah: { t: t + JADWAL.lingkar, d: JADWAL.panah },
    kepala: { t: t + JADWAL.lingkar + JADWAL.panah, d: JADWAL.kepala },
    catatan: t + JADWAL.lingkar + 300,
  };
};

// Getar kapur mulai setelah garis terakhir selesai.
export const mulaiGetar = (n) => Math.max(JADWAL.gulirKepala.t + JADWAL.gulirKepala.d, n ? jadwalSasaran(n - 1).kepala.t + JADWAL.kepala : 0) + 100;

export const tumpang = (a, b, jarak = 12) =>
  a.x < b.x + b.w + jarak && a.x + a.w + jarak > b.x && a.y < b.y + b.h + jarak && a.y + a.h + jarak > b.y;

// Perkiraan tinggi catatan: teks mono 13 px (sekitar 7,8 px per huruf), baris 19,5 px, judul 20 px.
export function tinggiCatatan(teks, lebar, judul = "") {
  const perBaris = Math.max(8, Math.floor(lebar / 7.8));
  const baris = String(teks)
    .split(" ")
    .reduce((acc, kata) => {
      const akhir = acc[acc.length - 1];
      if ((akhir + " " + kata).trim().length > perBaris) acc.push(kata);
      else acc[acc.length - 1] = (akhir + " " + kata).trim();
      return acc;
    }, [""]).length;
  return baris * 19.5 + (judul ? 20 : 0) + 4;
}

const titikTepi = (k, sisi, geser = 0) =>
  ({
    bawah: [k.x + k.w / 2 + geser, k.y + k.h],
    atas: [k.x + k.w / 2 + geser, k.y],
    kanan: [k.x + k.w, k.y + k.h / 2],
    kiri: [k.x, k.y + k.h / 2],
  })[sisi];

// sasaran: [{ id, kotak: {x,y,w,h}, teks, judul? }], tengah: kotak blok tengah (boleh null),
// tetikus: kotak ikon tetikus/ponsel di blok tengah (boleh null), batasAtas: tepi bawah bilah.
export function tataCatatan({ vw, vh, sasaran = [], tengah = null, tetikus = null, sentuh = false, batasAtas = 64 }) {
  const tepi = 16;
  const lebar = Math.min(240, vw * 0.62);
  const jepit = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const coret = [];
  const catatan = {};
  const pad = (r, p) => ({ x: r.x - p, y: r.y - p, w: r.w + 2 * p, h: r.h + 2 * p });
  const halangan = [...sasaran.map((s) => pad(s.kotak, 10)), ...(tengah ? [pad(tengah, 8)] : [])];

  if (tetikus) {
    const x = tetikus.x + tetikus.w / 2;
    const dari = [x, tetikus.y + tetikus.h + 10];
    const ke = [x + 1, tetikus.y + tetikus.h + 52];
    coret.push({ id: "tetikus", d: (b) => kapsul(tetikus, 71 + b * 7, sentuh ? { r: 5 } : {}), j: JADWAL.tetikus });
    coret.push({ id: "gulirPanah", d: (b) => panah(dari, ke, 83 + b * 11, { tekuk: 0.05, kepala: 9 }).batang, j: JADWAL.gulirPanah });
    coret.push({ id: "gulirKepala", d: (b) => panah(dari, ke, 83 + b * 11, { tekuk: 0.05, kepala: 9 }).kepala, j: JADWAL.gulirKepala });
  }

  sasaran.forEach((s, i) => {
    const k = s.kotak;
    const h = tinggiCatatan(s.teks, lebar, s.judul);
    const jarak = Math.min(64, vh * 0.08);
    const cx = k.x + k.w / 2;
    const cy = k.y + k.h / 2;
    // Calon letak catatan, urut menurut sisi yang paling lapang dulu.
    const calon = {
      bawah: { x: jepit(cx - lebar * 0.3, tepi, vw - tepi - lebar), y: k.y + k.h + jarak },
      atas: { x: jepit(cx - lebar * 0.3, tepi, vw - tepi - lebar), y: k.y - jarak - h },
      kanan: { x: k.x + k.w + jarak, y: jepit(cy - 10, batasAtas + 8, vh - tepi - h) },
      kiri: { x: k.x - jarak - lebar, y: jepit(cy - 10, batasAtas + 8, vh - tepi - h) },
    };
    const urut = (cy < vh / 2 ? ["bawah", "atas"] : ["atas", "bawah"]).concat(cx < vw / 2 ? ["kanan", "kiri"] : ["kiri", "kanan"]);
    const muat = (c) => c.x >= tepi && c.x + lebar <= vw - tepi && c.y >= batasAtas + 8 && c.y + h <= vh - tepi;
    const bebas = (c) => !halangan.some((r) => tumpang({ ...c, w: lebar, h }, r, 6));
    let sisi = urut.find((n) => muat(calon[n]) && bebas(calon[n]));
    // Semua sisi tertutup: geser turun dari sisi pertama sampai bebas, atau pakai sisi pertama yang muat.
    let pos = sisi ? calon[sisi] : null;
    if (!pos) {
      sisi = urut.find((n) => muat(calon[n])) ?? urut[0];
      pos = { ...calon[sisi] };
      for (let n = 0; n < 12 && !bebas(pos) && pos.y + h + 24 <= vh - tepi; n++) pos.y += 24;
    }
    const kotakCatatan = { x: pos.x, y: pos.y, w: lebar, h };
    halangan.push(kotakCatatan);

    // Panah dari tepi catatan yang menghadap sasaran ke tepi sasaran (14 px di luarnya).
    const balik = { bawah: "atas", atas: "bawah", kanan: "kiri", kiri: "kanan" }[sisi];
    const ujung = titikTepi(k, sisi);
    const ke = [ujung[0] + (sisi === "kanan" ? 14 : sisi === "kiri" ? -14 : 0), ujung[1] + (sisi === "bawah" ? 14 : sisi === "atas" ? -14 : 0)];
    const pangkal = titikTepi(kotakCatatan, balik);
    const dari =
      sisi === "bawah" || sisi === "atas"
        ? [jepit(ke[0], pos.x + 24, pos.x + lebar - 24), pangkal[1] + (sisi === "bawah" ? -8 : 8)]
        : [pangkal[0] + (sisi === "kanan" ? -8 : 8), pos.y + 10];
    const panjang = Math.hypot(ke[0] - dari[0], ke[1] - dari[1]) || 1;
    const tekuk = (i % 2 ? 1 : -1) * 0.22 * Math.min(1, 150 / panjang);
    const j = jadwalSasaran(i);
    const benih = 31 + i * 101;
    coret.push({ id: `${s.id}Lingkar`, d: (b) => lingkar(k, benih + b * 17, { pad: k.w < 60 ? 8 : 10 }), j: j.lingkar });
    coret.push({ id: `${s.id}Panah`, d: (b) => panah(dari, ke, benih + 7 + b * 19, { tekuk }).batang, j: j.panah });
    coret.push({ id: `${s.id}Kepala`, d: (b) => panah(dari, ke, benih + 7 + b * 19, { tekuk }).kepala, j: j.kepala });
    catatan[s.id] = { x: pos.x, y: pos.y, lebar, tinggi: h, sisi, t: j.catatan };
  });

  return {
    coret: coret.map((c) => ({ id: c.id, j: c.j, varian: Array.from({ length: VARIAN }, (_, b) => c.d(b)) })),
    catatan,
    tetikus,
    sentuh,
    getar: mulaiGetar(sasaran.length),
  };
}
