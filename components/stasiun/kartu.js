// Kartu teks babak cerita v5: satu kartu aktif pada satu waktu, dengan gerak masuk dan keluar yang
// mengikuti gerak kamera di belakangnya. Logika murni (tanpa DOM) supaya bisa diukur di Node;
// KartuBabak.jsx hanya memasang hasilnya ke atribut data-* dan kartu.css yang menggerakkannya.
// Rancangan dan rujukan: _referensi/portofolio-arah/referensi-kartu-teks.md.
import { ANCHOR_V5 } from "./naskah.js";

// Jarak (px gulir) yang harus dilewati melewati batas babak sebelum kartu berganti, supaya gulir
// yang bergetar di garis batas tidak membuat kartu kedip.
export const HISTERESIS = 24;
// Babak tujuan harus bertahan selama ini sebelum kartunya mulai masuk. Gulir cepat yang melompati
// beberapa babak hanya memunculkan kartu tujuan, karena babak yang dilewati tidak sempat bertahan.
export const SETEL_MS = 160;
// Keluar cepat dan selesai sebelum kartu berikutnya mulai masuk (SETEL_MS), jadi jumlah opasitas
// dua kartu tidak pernah lebih dari satu. Masuk lebih lambat supaya terbaca sebagai kedatangan.
export const KELUAR_MS = 200;
export const MASUK_MS = 600;

export const VARIAN = ["geser", "naik", "putar", "tirai"];

// Satu jenis gerak kamera = satu keluarga gerak kartu. Kartu yang keluar dan kartu yang masuk
// pada perpindahan kamera yang sama memakai keluarga yang sama, jadi gerak teks dan gerak dunia
// terbaca sebagai satu peristiwa.
const KELUARGA = {
  blend: "naik", // dari gerbang: kartu pertama naik pelan
  susur: "naik", // turun dari bidikan pembuka menyusuri kanal: kartu pertama naik pelan
  ikut: "geser", // kamera mengikuti kartu yang terbang: teks ikut meluncur ke samping
  jalan: "geser", // kamera berjalan di belakang pejalan menyeberang jembatan
  perahu: "geser", // perahu lewat dari kiri ke kanan
  layar: "tirai", // masuk lewat layar yang sama: sapuan seperti tirai layar
  crane: "naik", // kamera naik tegak di atas kampus
  drone: "putar", // kamera menikung mengikuti drone: kartu berputar pada tepi kirinya
  terbang: "naik", // kamera terbang di atas plaza
  kampus: "naik", // keluar gedung, naik ke atas kota
  "serah-peta": "tirai", // gedung jadi titik di peta
  "serah-globe": "tirai",
  "zoom-satelit": "tirai",
};

// ANCHOR_V5[0] adalah gerbang, babak ke-i ada di ANCHOR_V5[i + 1]. Perpindahan dari babak i ke
// babak i + 1 dicatat di keluar milik ANCHOR_V5[i + 1].
const keluarga = (a) => KELUARGA[ANCHOR_V5[a]?.keluar] ?? "naik";

// arah +1: gulir maju; -1: gulir mundur (kamera memutar balik perpindahan yang sama).
export const varianMasuk = (i, arah) => keluarga(arah >= 0 ? i : i + 1);
export const varianKeluar = (i, arah) => keluarga(arah >= 0 ? i + 1 : i);

// Indeks anchor yang aktif di posisi gulir y, memakai garis tengah layar seperti kamera
// (anchorAktif di components/dunia/naskah.js), ditambah histeresis terhadap anchor sebelumnya.
export function anchorKartu(y, tinggiLayar, titik, lalu = -1) {
  const garis = y + tinggiLayar / 2;
  let a = 0;
  for (let j = 0; j < titik.length; j++) if (titik[j].y <= garis) a = j;
  if (lalu >= 0 && lalu < titik.length) {
    const mulai = titik[lalu].y - HISTERESIS;
    const habis = titik[lalu + 1]?.y ?? Infinity;
    if (garis >= mulai && garis < habis + HISTERESIS) a = lalu;
  }
  return a;
}

// Anchor 1 sampai jumlah babak adalah babak cerita; gerbang dan modul lab tidak punya kartu.
export const babakDariAnchor = (a, jumlah) => (a >= 1 && a <= jumlah ? a - 1 : -1);

const jepit = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const easeKeluar = (x) => 1 - (1 - x) ** 3; // sama dengan cubic-bezier(0.215, 0.61, 0.355, 1) di CSS

// Opasitas satu kartu pada waktu t: transisi dari nilai saat ia dimulai, seperti transisi CSS yang
// dibelokkan di tengah jalan.
export function opasitas(k, t) {
  if (!(k.dur > 0)) return k.ke;
  return k.dari + (k.ke - k.dari) * easeKeluar(jepit((t - k.t0) / k.dur));
}

// Pengendali kartu. langkah(y, tinggi, titik, t) dipanggil tiap gulir dan lagi setelah `tunggu` ms
// bila ada. Mengembalikan { perubahan, tunggu }: perubahan = daftar { i, fase, varian, arah } yang
// harus dipasang ke DOM, tunggu = ms sampai panggilan berikut dibutuhkan (null bila tidak perlu).
export function buatPengendali({ jumlah, kurangiGerak = false, setel, keluarMs, masukMs } = {}) {
  const n = jumlah ?? ANCHOR_V5.length - 2;
  const tunda = setel ?? (kurangiGerak ? 60 : SETEL_MS);
  const durKeluar = kurangiGerak ? 0 : (keluarMs ?? KELUAR_MS);
  const durMasuk = kurangiGerak ? 0 : (masukMs ?? MASUK_MS);
  const kartu = Array.from({ length: n }, () => ({ dari: 0, ke: 0, t0: 0, dur: 0 }));
  let anchor = -1;
  let tujuan = -1;
  let tTujuan = 0;
  let tLepas = 0;
  let aktif = -1;
  let arah = 1;

  const ubah = (i, ke, dur, t) => {
    kartu[i] = { dari: opasitas(kartu[i], t), ke, t0: t, dur };
  };

  return {
    kartu,
    get aktif() {
      return aktif;
    },
    opasitas: (i, t) => opasitas(kartu[i], t),
    langkah(y, tinggi, titik, t, tahan = false) {
      const perubahan = [];
      const lalu = anchor;
      const a = anchorKartu(y, tinggi, titik, anchor);
      anchor = a;
      const baru = babakDariAnchor(a, n);
      if (lalu >= 0 && a !== lalu) arah = a > lalu ? 1 : -1;
      if (baru !== tujuan || lalu < 0) {
        tujuan = baru;
        tTujuan = t;
        if (aktif >= 0 && aktif !== baru) {
          ubah(aktif, 0, durKeluar, t);
          perubahan.push({ i: aktif, fase: "keluar", varian: varianKeluar(aktif, arah), arah });
          aktif = -1;
        }
      }
      // Selama kamera masih menjalani rantai anchor (gulir lebih cepat dari kamera), kartu tujuan menunggu:
      // kartu lama tetap keluar, kartu baru masuk saat kamera sampai (masukan Farrez 4 Des 2026).
      if (tahan) tLepas = t;
      const mulai = Math.max(tTujuan, tLepas);
      if (tujuan >= 0 && aktif !== tujuan && !tahan && t - mulai >= tunda) {
        ubah(tujuan, 1, durMasuk, t);
        perubahan.push({ i: tujuan, fase: "masuk", varian: varianMasuk(tujuan, arah), arah });
        aktif = tujuan;
      }
      const tunggu = tujuan >= 0 && aktif !== tujuan && !tahan ? Math.max(0, mulai + tunda - t) : null;
      return { perubahan, tunggu };
    },
  };
}
