// Gambar layar, kertas, dan label lantai kantor v5, digambar ke tiga atlas kanvas supaya semua
// layar satu draw call, semua kertas satu, semua label satu. Isinya mengikuti meja naskah v3
// (ADR 0039): anggaran, profil, kas dan absen, iklan, stok dan grafik, tiket dan AI, kamera, dengan
// teks per bahasa. Letak tiap gambar di atlasnya ada di WILAYAH.
import { LABEL } from "./lantai.js";

// [atlas, x, y, lebar, tinggi] dalam piksel atlas ukuran penuh.
export const ATLAS = { layar: [2048, 2048], kertas: [1024, 1024], label: [1024, 640] };
export const WILAYAH = {
  lembar: ["layar", 0, 0, 1024, 600],
  layanan: ["layar", 1024, 0, 1024, 600],
  stok: ["layar", 0, 600, 1024, 600],
  grafik: ["layar", 1024, 600, 1024, 600],
  hp: ["layar", 0, 1200, 380, 800],
  tablet: ["layar", 380, 1200, 480, 320],
  absen: ["layar", 380, 1520, 480, 528],
  anggaran: ["layar", 860, 1200, 330, 700],
  profil: ["layar", 860, 1900, 220, 148],
  tiket: ["layar", 1240, 1200, 600, 320],
  ai: ["layar", 1240, 1520, 600, 320],
  kamera: ["layar", 1240, 1840, 446, 208],
  profilHp: ["layar", 1840, 1200, 208, 420],
  iklanHp: ["layar", 1840, 1620, 208, 420],
  mutasi: ["kertas", 0, 0, 420, 594],
  kampanye: ["kertas", 420, 0, 420, 594],
  planner: ["kertas", 0, 594, 590, 430],
  ...Object.fromEntries(Object.keys(LABEL).map((k, i) => [`label:${k}`, ["label", (i % 2) * 512, Math.floor(i / 2) * 128, 512, 128]])),
};

const T = {
  hariIni: { id: "Hari ini", en: "Today" },
  penjualan: { id: "Penjualan", en: "Sales" },
  stok: { id: "Stok menipis", en: "Low stock" },
  stokNilai: { id: "6 barang", en: "6 items" },
  kas: { id: "Kas", en: "Cash" },
  cocok: { id: "cocok", en: "matches" },
  jalan: { id: "Semua layanan jalan", en: "All services running" },
  layanan: { id: ["Kasir", "Gudang", "Laporan"], en: ["Till", "Warehouse", "Reports"] },
  menyala: { id: "menyala", en: "up" },
  ringkasan: { id: "Ringkasan hari ini", en: "Today at a glance" },
  anggaran: { id: "Anggaran bulan ini", en: "This month's budget" },
  pos: { id: ["Dapur", "Sekolah", "Listrik"], en: ["Groceries", "School", "Power"] },
  mutasi: { id: "Mutasi rekening", en: "Account statement" },
  saldo: { id: "Saldo cocok dengan bank", en: "Balance matches the bank" },
  minggu: { id: "Minggu ini", en: "This week" },
  tugas: { id: ["Kirim penawaran", "Latihan desain", "Bayar listrik", "Belajar SQL"], en: ["Send the quote", "Design practice", "Pay the power bill", "Learn SQL"] },
  profil: { id: "Karya pilihan", en: "Selected work" },
  hubungi: { id: "Hubungi", en: "Contact" },
  absen: { id: "Absen masuk", en: "Check in" },
  tempel: { id: "Tempelkan kartu", en: "Tap your card" },
  kampanye: { id: "Rencana kampanye", en: "Campaign plan" },
  langkah: { id: ["1. Iklan", "2. Chat penjualan", "3. Pesanan dan kirim"], en: ["1. The ad", "2. Sales chat", "3. Order and ship"] },
  cekIklan: { id: "Aturan iklan dicek", en: "Ad rules checked" },
  iklan: { id: "Bersponsor", en: "Sponsored" },
  chat: { id: "Kirim pesan", en: "Send message" },
  stokJudul: { id: "Stok gudang", en: "Warehouse stock" },
  kolom: { id: ["Barang", "Gudang", "Jumlah"], en: ["Item", "Warehouse", "Qty"] },
  grafik: { id: "Penjualan per cabang", en: "Sales by branch" },
  tiket: { id: "Antrean tiket", en: "Ticket queue" },
  status: { id: ["Baru", "Dikerjakan", "Selesai"], en: ["New", "In progress", "Done"] },
  tanya: { id: "Boleh kirim data pelanggan ke vendor?", en: "Can I send customer data to a vendor?" },
  jawab: { id: "Boleh, dengan perjanjian pemrosesan data.", en: "Yes, with a data processing agreement." },
  sumber: { id: "Sumber: SOP Data, bagian 3", en: "Source: Data SOP, section 3" },
  rekam: { id: "REKAM", en: "REC" },
};

const HURUF = "system-ui, sans-serif";
const MONO = "ui-monospace, monospace";
// Warna tulisan label di dunia terang (previs: krem jadi tinta, amber jadi cokelat, merah tetap).
const WARNA_LABEL = { segera: "#2b3f78" };

const GAMBAR = {
  // Lembar kerja penuh angka kecil (dorongan).
  lembar(g, w, h) {
    g.fillStyle = "#e9e5dc";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#b7b1a6";
    g.lineWidth = 1;
    for (let x = 0; x < w; x += 90) g.strokeRect(x, 0, 0, h);
    for (let y = 0; y < h; y += 30) g.strokeRect(0, y, w, 0);
    g.fillStyle = "#6f695f";
    g.font = `18px ${MONO}`;
    for (let y = 50; y < h; y += 30) for (let x = 12; x < w; x += 90) if ((x + y) % 7) g.fillText(String((x * 13 + y * 7) % 9000), x, y - 8);
  },
  hp(g, w, h, l) {
    g.fillStyle = "#211a15";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#ece8e1";
    g.font = `600 40px ${HURUF}`;
    g.fillText(T.hariIni[l], 40, 90);
    const baris = [[T.penjualan[l], l === "en" ? "IDR 18.4M" : "Rp18,4 jt"], [T.stok[l], T.stokNilai[l]], [T.kas[l], T.cocok[l]]];
    baris.forEach(([a, b], i) => {
      g.font = `30px ${HURUF}`;
      g.fillStyle = "#b3ada4";
      g.fillText(a, 40, 190 + i * 110);
      g.fillStyle = i === 2 ? "#e0574b" : "#ece8e1";
      g.font = `600 44px ${HURUF}`;
      g.fillText(b, 40, 240 + i * 110);
    });
    g.strokeStyle = "#e0574b";
    g.lineWidth = 6;
    g.beginPath();
    [[40, 700], [120, 660], [200, 680], [280, 600], [340, 620]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  },
  layanan(g, w, h, l) {
    g.fillStyle = "#211a15";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#f0b35a";
    g.beginPath();
    g.arc(90, 90, 30, 0, 7);
    g.fill();
    g.fillStyle = "#ece8e1";
    g.font = `600 52px ${HURUF}`;
    g.fillText(T.jalan[l], 150, 108);
    g.font = `34px ${HURUF}`;
    T.layanan[l].forEach((s, i) => {
      g.fillStyle = "#b3ada4";
      g.fillText(s, 150, 220 + i * 90);
      g.fillStyle = "#f0b35a";
      g.fillText(T.menyala[l], 520, 220 + i * 90);
    });
  },
  tablet(g, w, h, l) {
    g.fillStyle = "#f6efe3";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#e0574b";
    g.fillRect(0, 0, w, 46);
    g.fillStyle = "#fff";
    g.font = `600 24px ${HURUF}`;
    g.fillText(T.ringkasan[l], 18, 31);
    [["#a9c4ec", 18, 66], ["#b9dcb0", 250, 66], ["#f2d27a", 18, 196], ["#cdb8e8", 250, 196]].forEach(([c, x, y]) => {
      g.fillStyle = c;
      g.fillRect(x, y, 212, 112);
      g.fillStyle = "#2a2836";
      g.fillRect(x + 14, y + 16, 90, 12);
      g.fillRect(x + 14, y + 70, 140, 22);
    });
  },
  anggaran(g, w, h, l) {
    gelap(g, w, h);
    g.fillStyle = "#ece8e1";
    g.font = `600 30px ${HURUF}`;
    g.fillText(T.anggaran[l], 24, 70);
    // donat tiga pos
    const warna = ["#f0b35a", "#a9c4ec", "#b9dcb0"];
    let mulai = -Math.PI / 2;
    [0.45, 0.3, 0.25].forEach((v, i) => {
      g.strokeStyle = warna[i];
      g.lineWidth = 34;
      g.beginPath();
      g.arc(w / 2, 250, 95, mulai, mulai + v * Math.PI * 2 - 0.05);
      g.stroke();
      mulai += v * Math.PI * 2;
    });
    g.font = `26px ${HURUF}`;
    T.pos[l].forEach((p, i) => {
      g.fillStyle = warna[i];
      g.fillRect(24, 420 + i * 70, 22, 22);
      g.fillStyle = "#b3ada4";
      g.fillText(p, 60, 440 + i * 70);
    });
    g.fillStyle = "#b9dcb0";
    g.font = `600 24px ${HURUF}`;
    g.fillText(T.saldo[l], 24, 660);
  },
  profil(g, w, h, l) {
    g.fillStyle = "#f6efe3";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#2a2836";
    g.beginPath();
    g.arc(30, 30, 16, 0, 7);
    g.fill();
    g.font = `600 15px ${HURUF}`;
    g.fillText(T.profil[l], 56, 36);
    [["#a9c4ec", 12], ["#f2d27a", 80], ["#cdb8e8", 148]].forEach(([c, x]) => {
      g.fillStyle = c;
      g.fillRect(x, 64, 60, 46);
    });
    g.fillStyle = "#e0574b";
    g.fillRect(12, 122, 70, 18);
  },
  profilHp(g, w, h, l) {
    g.fillStyle = "#f6efe3";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#2a2836";
    g.beginPath();
    g.arc(w / 2, 70, 34, 0, 7);
    g.fill();
    g.font = `600 20px ${HURUF}`;
    g.textAlign = "center";
    g.fillText(T.profil[l], w / 2, 140);
    ["#a9c4ec", "#f2d27a", "#cdb8e8"].forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect(20, 170 + i * 66, w - 40, 54);
    });
    g.fillStyle = "#e0574b";
    g.fillRect(20, 372, w - 40, 32);
    g.fillStyle = "#fff";
    g.font = `600 18px ${HURUF}`;
    g.fillText(T.hubungi[l], w / 2, 394);
    g.textAlign = "start";
  },
  absen(g, w, h, l) {
    gelap(g, w, h);
    g.fillStyle = "#ece8e1";
    g.font = `600 44px ${HURUF}`;
    g.fillText(T.absen[l], 34, 90);
    g.font = `600 96px ${MONO}`;
    g.fillText("08:02", 34, 230);
    g.strokeStyle = "#b9dcb0";
    g.lineWidth = 8;
    g.strokeRect(120, 290, 240, 150);
    g.fillStyle = "#b3ada4";
    g.font = `30px ${HURUF}`;
    g.fillText(T.tempel[l], 34, 496);
  },
  iklanHp(g, w, h, l) {
    g.fillStyle = "#f6efe3";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#6f695f";
    g.font = `14px ${HURUF}`;
    g.fillText(T.iklan[l], 16, 30);
    g.fillStyle = "#f2d27a";
    g.fillRect(16, 44, w - 32, 220);
    g.fillStyle = "#e0574b";
    g.beginPath();
    g.arc(w / 2, 154, 46, 0, 7);
    g.fill();
    g.fillStyle = "#2f6b3f";
    g.fillRect(16, 290, w - 32, 50);
    g.fillStyle = "#fff";
    g.font = `600 18px ${HURUF}`;
    g.textAlign = "center";
    g.fillText(T.chat[l], w / 2, 322);
    g.textAlign = "start";
  },
  stok(g, w, h, l) {
    g.fillStyle = "#e9e5dc";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#1d1b19";
    g.font = `600 46px ${HURUF}`;
    g.fillText(T.stokJudul[l], 40, 74);
    g.font = `30px ${HURUF}`;
    T.kolom[l].forEach((k, i) => {
      g.fillStyle = "#6f695f";
      g.fillText(k, 40 + i * 320, 140);
    });
    for (let r = 0; r < 7; r++) {
      const y = 170 + r * 58;
      g.strokeStyle = "#b7b1a6";
      g.lineWidth = 2;
      g.strokeRect(40, y, 944, 48);
      g.fillStyle = r === 2 ? "#e0574b" : "#2a2836";
      g.fillRect(56, y + 16, 150 + ((r * 37) % 90), 16);
      g.fillRect(360, y + 16, 110, 16);
      g.fillRect(680, y + 16, 60 + ((r * 53) % 70), 16);
    }
  },
  grafik(g, w, h, l) {
    gelap(g, w, h);
    g.fillStyle = "#ece8e1";
    g.font = `600 46px ${HURUF}`;
    g.fillText(T.grafik[l], 40, 74);
    [0.55, 0.8, 0.4, 0.95, 0.65, 0.75].forEach((v, i) => {
      g.fillStyle = i === 3 ? "#f0b35a" : "#a9c4ec";
      g.fillRect(70 + i * 150, 560 - v * 420, 96, v * 420);
    });
  },
  tiket(g, w, h, l) {
    gelap(g, w, h);
    g.fillStyle = "#ece8e1";
    g.font = `600 30px ${HURUF}`;
    g.fillText(T.tiket[l], 24, 44);
    const warna = ["#e0574b", "#f0b35a", "#b9dcb0"];
    T.status[l].forEach((st, k) => {
      const x = 24 + k * 192;
      g.fillStyle = "#b3ada4";
      g.font = `20px ${HURUF}`;
      g.fillText(st, x, 84);
      for (let r = 0; r < 3 - (k === 2 ? 1 : 0); r++) {
        g.fillStyle = "#2f2a25";
        g.fillRect(x, 100 + r * 70, 176, 58);
        g.fillStyle = warna[k];
        g.fillRect(x, 100 + r * 70, 6, 58);
        g.fillStyle = "#ece8e1";
        g.font = `600 18px ${MONO}`;
        g.fillText(`#${1040 + k * 7 + r}`, x + 16, 124 + r * 70);
        g.fillStyle = "#6f695f";
        g.fillRect(x + 16, 136 + r * 70, 110, 8);
      }
    });
  },
  ai(g, w, h, l) {
    gelap(g, w, h);
    g.fillStyle = "#3a332b";
    g.fillRect(200, 24, 376, 56);
    g.fillStyle = "#ece8e1";
    g.font = `18px ${HURUF}`;
    g.fillText(T.tanya[l], 214, 58, 350);
    g.fillStyle = "#2f6b3f";
    g.fillRect(24, 104, 420, 60);
    g.fillStyle = "#ece8e1";
    g.fillText(T.jawab[l], 38, 140, 396);
    g.fillStyle = "#f0b35a";
    g.font = `600 16px ${MONO}`;
    g.fillText(T.sumber[l], 24, 196);
    g.fillStyle = "#2f2a25";
    g.fillRect(24, 250, 552, 46);
  },
  kamera(g, w, h, l) {
    g.fillStyle = "#6c8fb8";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#8fb37a";
    g.fillRect(0, h * 0.6, w, h * 0.4);
    g.fillStyle = "#e9e1cf";
    g.beginPath();
    g.arc(w * 0.72, h * 0.32, 26, 0, 7);
    g.fill();
    g.fillStyle = "#e0574b";
    g.beginPath();
    g.arc(26, 26, 9, 0, 7);
    g.fill();
    g.fillStyle = "#fff";
    g.font = `600 18px ${MONO}`;
    g.fillText(T.rekam[l], 42, 32);
    g.fillText("00:42", w - 80, 32);
  },
  mutasi(g, w, h, l) {
    g.fillStyle = "#ece8e1";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#1d1b19";
    g.font = `600 26px ${HURUF}`;
    g.fillText(T.mutasi[l], 30, 50);
    g.font = `16px ${MONO}`;
    for (let r = 0; r < 13; r++) {
      const y = 100 + r * 34;
      g.fillStyle = "#6f695f";
      g.fillRect(30, y, 70, 8);
      g.fillRect(120, y, 150 - ((r * 29) % 60), 8);
      g.fillStyle = r % 4 === 1 ? "#2f6b3f" : "#2a2836";
      g.fillRect(310, y, 80, 8);
    }
    g.fillStyle = "#2f6b3f";
    g.font = `600 18px ${HURUF}`;
    g.fillText(T.saldo[l], 30, 560);
  },
  kampanye(g, w, h, l) {
    g.fillStyle = "#ece8e1";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#1d1b19";
    g.font = `600 28px ${HURUF}`;
    g.fillText(T.kampanye[l], 30, 56);
    g.font = `22px ${HURUF}`;
    T.langkah[l].forEach((s2, i) => g.fillText(s2, 30, 120 + i * 44));
    g.strokeStyle = "#2f6b3f";
    g.lineWidth = 3;
    g.strokeRect(30, 300, 24, 24);
    g.beginPath();
    g.moveTo(35, 312);
    g.lineTo(42, 320);
    g.lineTo(52, 304);
    g.stroke();
    g.fillStyle = "#2f6b3f";
    g.font = `600 22px ${HURUF}`;
    g.fillText(T.cekIklan[l], 66, 320);
  },
  planner(g, w, h, l) {
    g.fillStyle = "#f6efe3";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#1d1b19";
    g.font = `600 30px ${HURUF}`;
    g.fillText(T.minggu[l], 30, 52);
    g.font = `24px ${HURUF}`;
    T.tugas[l].forEach((tugas, i) => {
      const y = 100 + i * 74;
      g.strokeStyle = "#2a2836";
      g.lineWidth = 3;
      g.strokeRect(30, y, 26, 26);
      if (i < 2) {
        g.beginPath();
        g.moveTo(35, y + 13);
        g.lineTo(42, y + 21);
        g.lineTo(52, y + 5);
        g.stroke();
      }
      g.fillStyle = i < 2 ? "#6f695f" : "#1d1b19";
      g.fillText(tugas, 72, y + 22);
    });
  },
};

function gelap(g, w, h) {
  g.fillStyle = "#211a15";
  g.fillRect(0, 0, w, h);
}

function gambarLabel(g, w, h, kunci, l) {
  g.clearRect(0, 0, w, h);
  g.font = `600 64px ${MONO}`;
  g.fillStyle = WARNA_LABEL[kunci] ?? "#2a2420";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(LABEL[kunci][l], w / 2, h / 2, w - 16);
}

// Menggambar ketiga atlas. `skala` 0,5 di HP (layar produk 512 px, lembar look-dev).
// Mengembalikan { layar, kertas, label } berisi kanvas.
export function gambarAtlas(bahasa = "id", skala = 1) {
  const l = bahasa === "en" ? "en" : "id";
  const kanvas = {};
  for (const [nama, [w, h]] of Object.entries(ATLAS)) {
    const c = document.createElement("canvas");
    c.width = Math.round(w * skala);
    c.height = Math.round(h * skala);
    kanvas[nama] = c;
  }
  for (const [kunci, [atlas, x, y, w, h]] of Object.entries(WILAYAH)) {
    const g = kanvas[atlas].getContext("2d");
    g.save();
    g.scale(skala, skala);
    g.translate(x, y);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    if (kunci.startsWith("label:")) gambarLabel(g, w, h, kunci.slice(6), l);
    else GAMBAR[kunci](g, w, h, l);
    g.restore();
  }
  return kanvas;
}

// UV bidang (0..1) dipetakan ke wilayahnya di atlas. Kanvas dibalik (flipY), jadi v = 1 di atas.
export function uvWilayah(kunci) {
  const [atlas, x, y, w, h] = WILAYAH[kunci];
  const [W, H] = ATLAS[atlas];
  return { atlas, u0: x / W, du: w / W, v0: (H - y - h) / H, dv: h / H };
}
