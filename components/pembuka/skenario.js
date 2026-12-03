// Skenario petunjuk kapur per halaman (permintaan Farrez 3 Des 2026): sasaran yang dilingkari dan
// catatannya. Pembuka.jsx menampilkannya sendiri di kunjungan pertama bila `otomatis`, dan tombol
// "?" di bilah (TombolBantuan) memutarnya ulang kapan saja.
//
// sasaran: { id, cari: selektor atau fungsi () => Element, judul?, teks, teksSentuh? }
// ruang: selektor seksi yang harus ada di layar dulu (petunjuk rak di arsip CD).
// siap: selektor yang menandai bagian itu siap dipakai (dunia 3D, rak).

const MUSIK = {
  id: "musik",
  // Cakram kecil, atau tombol putar bila panelnya masih terbuka.
  cari: () => document.querySelector(".vinyl-reopen.is-shown") ?? document.querySelector(".vinyl-player:not(.is-hidden) .vinyl-btn"),
  teks: { id: "Musiknya di sini. Putar atau jeda kapan saja.", en: "The soundtrack lives here. Play or pause anytime." },
};

export const SKENARIO = [
  {
    id: "beranda-imersif",
    cocok: (jalur, mode) => jalur === "/" && mode === "imersif",
    otomatis: true,
    siap: ".stasiun[data-siap]",
    lipatMusik: true,
    sembunyikanHero: true,
    tengah: {
      judul: { id: "Masuk saja.", en: "Step inside." },
      sub: { id: "Kantor, kota, lalu stasiun. Gulir pelan-pelan saja.", en: "The office, the city, then the station. Scroll at your own pace." },
      ayo: { id: "Ayo", en: "Let's go" },
      gulir: { id: "atau langsung gulir", en: "or just scroll" },
      geser: { id: "atau langsung geser", en: "or just swipe" },
    },
    sasaran: [
      {
        id: "saklar",
        cari: ".saklar",
        judul: { id: "Buru-buru?", en: "In a hurry?" },
        teks: { id: "Mode Ringan isinya sama, tanpa 3D. Bisa ganti lagi kapan saja, di sini.", en: "Light has the same story without the 3D. Switch back anytime, up here." },
      },
      MUSIK,
    ],
  },
  {
    id: "beranda-ringan",
    cocok: (jalur, mode) => jalur === "/" && mode === "ringan",
    otomatis: false,
    lipatMusik: true,
    sasaran: [
      {
        id: "kerja",
        cari: ".ringan-pahlawan .tombol--utama",
        teks: { id: "Semua proyek, satu baris per proyek. Arahkan kursor untuk melihat gambarnya.", en: "Every project, one line each. Hover a row to see its picture." },
        teksSentuh: { id: "Semua proyek, satu baris per proyek, dengan gambar kecilnya.", en: "Every project, one line each, with a small picture." },
      },
      {
        id: "surel",
        cari: ".ringan-pahlawan .ringan-surel",
        teks: { id: "Klik untuk menyalin email saya.", en: "Click to copy my email." },
        teksSentuh: { id: "Ketuk untuk menyalin email saya.", en: "Tap to copy my email." },
      },
      {
        id: "saklar",
        cari: ".saklar",
        judul: { id: "Mau versi 3D?", en: "Want the 3D story?" },
        teks: { id: "Pindah ke Imersif di sini, kapan saja.", en: "Switch to Immersive here, anytime." },
      },
      MUSIK,
    ],
  },
  {
    id: "arsip-rak-imersif",
    cocok: (jalur, mode) => jalur === "/arsip/cd" && mode === "imersif",
    otomatis: true,
    ruang: "#rak",
    siap: '.panggung[data-siap="1"]',
    sasaran: [
      {
        id: "judul",
        cari: ".panggung--rak .panggung__judul",
        teks: { id: "Klik judulnya, atau CD-nya, untuk menarik album keluar dari rak.", en: "Click the title, or the CD itself, to pull an album off the rack." },
        teksSentuh: { id: "Ketuk judulnya, atau CD-nya, untuk menarik album keluar dari rak.", en: "Tap the title, or the CD itself, to pull an album off the rack." },
      },
      {
        id: "panah",
        cari: ".panggung--rak .panggung__pasangan--kanan .panggung__panah",
        teks: { id: "Pindah album pakai panah, gulir, atau seret raknya ke samping.", en: "Move along the rack with the arrows, by scrolling, or by dragging it sideways." },
        teksSentuh: { id: "Pindah album pakai panah, atau geser raknya ke samping.", en: "Move along the rack with the arrows, or swipe it sideways." },
      },
    ],
  },
  {
    id: "arsip-rak-ringan",
    cocok: (jalur, mode) => jalur === "/arsip/cd" && mode === "ringan",
    otomatis: true,
    ruang: "#rak",
    siap: ".rak__album",
    sasaran: [
      {
        id: "album",
        cari: ".rak__album",
        teks: { id: "Klik sampul album untuk membaca ceritanya.", en: "Click a cover to read the story behind it." },
        teksSentuh: { id: "Ketuk sampul album untuk membaca ceritanya.", en: "Tap a cover to read the story behind it." },
      },
    ],
  },
];

export const cariSkenario = (jalur, mode) => SKENARIO.find((s) => s.cocok(jalur, mode)) ?? null;

export const kunciLihat = (s) => `petunjuk:${s.id}`;
