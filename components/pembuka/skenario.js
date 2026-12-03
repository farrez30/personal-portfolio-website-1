// Skenario petunjuk kapur per bagian halaman (permintaan Farrez 3 Des 2026): sasaran yang dilingkari
// dan catatannya. Tombol "?" di bilah tahu pengunjung sedang di bagian mana: bagian yang punya
// petunjuk membuat tombolnya berdenyut hangat, dan kliknya memutar petunjuk bagian itu di tempat;
// bagian tanpa petunjuk membuka pilihan "Mau ke mana?" (TombolBantuan.jsx). Pembuka.jsx juga
// menampilkan skenario `otomatis` sendiri sekali di kunjungan pertama.
//
// seksi: "puncak" (puncak halaman) atau selektor bagian; aktif bila bagian itu menutupi tengah layar.
// penuh: bagian harus menutupi seluruh layar dulu (rak arsip yang menempel).
// siap: selektor yang menandai bagian itu siap dipakai (dunia 3D, rak).
// sasaran: { id, cari: selektor atau fungsi () => Element, judul?, teks, teksSentuh? }

const MUSIK = {
  id: "musik",
  // Cakram kecil, atau tombol putar bila panelnya masih terbuka.
  cari: () => document.querySelector(".vinyl-reopen.is-shown") ?? document.querySelector(".vinyl-player:not(.is-hidden) .vinyl-btn"),
  teks: { id: "Musiknya di sini. Putar atau jeda kapan saja.", en: "The soundtrack lives here. Play or pause anytime." },
};

// Elemen pertama yang cocok dan terlihat di layar (baris proyek, misalnya).
const pertamaTerlihat = (sel) => () =>
  [...document.querySelectorAll(sel)].find((el) => {
    const r = el.getBoundingClientRect();
    return r.top > 80 && r.bottom < innerHeight - 40;
  }) ?? null;

export const SKENARIO = [
  {
    id: "beranda-imersif",
    halaman: (jalur, mode) => jalur === "/" && mode === "imersif",
    seksi: "puncak",
    label: { id: "Cara masuk", en: "Getting started" },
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
    id: "imersif-kontak",
    halaman: (jalur, mode) => (jalur === "/" || jalur === "/arsip/cd") && mode === "imersif",
    seksi: "#kontak",
    label: { id: "Kontak", en: "Contact" },
    sasaran: [
      {
        id: "brief",
        cari: ".kontak__brief",
        teks: { id: "Pilih yang paling cocok; jawabannya ikut tersusun di pesan.", en: "Pick what fits; your answers get written into the message." },
      },
      {
        id: "jalur",
        cari: ".kontak__jalur",
        teks: { id: "Atau langsung lewat email, WhatsApp, LinkedIn, atau GitHub.", en: "Or go straight to email, WhatsApp, LinkedIn, or GitHub." },
      },
    ],
  },
  {
    id: "ringan-atas",
    halaman: (jalur, mode) => jalur === "/" && mode === "ringan",
    seksi: ".ringan-pahlawan",
    label: { id: "Bagian atas", en: "The top" },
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
    id: "ringan-kerja",
    halaman: (jalur, mode) => jalur === "/" && mode === "ringan",
    seksi: "#kerja",
    label: { id: "Daftar proyek", en: "Project list" },
    sasaran: [
      {
        id: "baris",
        cari: pertamaTerlihat(".ringan-baris"),
        teks: { id: "Arahkan kursor ke baris untuk melihat gambarnya, klik untuk cerita lengkapnya.", en: "Hover a row to see its picture, click it for the full story." },
        teksSentuh: { id: "Ketuk baris untuk cerita lengkapnya.", en: "Tap a row for the full story." },
      },
    ],
  },
  {
    id: "ringan-kontak",
    halaman: (jalur, mode) => jalur === "/" && mode === "ringan",
    seksi: "#kontak-ringan",
    label: { id: "Kontak", en: "Contact" },
    sasaran: [
      {
        id: "surel",
        cari: ".ringan-penutup .ringan-surel",
        teks: { id: "Klik untuk menyalin email saya.", en: "Click to copy my email." },
        teksSentuh: { id: "Ketuk untuk menyalin email saya.", en: "Tap to copy my email." },
      },
      {
        id: "sosial",
        cari: ".ringan-sosial",
        teks: { id: "Atau sapa lewat platform yang paling enak buat Anda.", en: "Or say hi wherever suits you best." },
      },
    ],
  },
  {
    id: "arsip-rak-imersif",
    halaman: (jalur, mode) => jalur === "/arsip/cd" && mode === "imersif",
    seksi: "#rak",
    penuh: true,
    label: { id: "Rak CD", en: "The CD rack" },
    otomatis: true,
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
    halaman: (jalur, mode) => jalur === "/arsip/cd" && mode === "ringan",
    seksi: "#rak",
    label: { id: "Rak CD", en: "The CD rack" },
    otomatis: true,
    siap: ".rak__album",
    sasaran: [
      {
        id: "album",
        cari: pertamaTerlihat(".rak__album"),
        teks: { id: "Klik sampul album untuk membaca ceritanya.", en: "Click a cover to read the story behind it." },
        teksSentuh: { id: "Ketuk sampul album untuk membaca ceritanya.", en: "Tap a cover to read the story behind it." },
      },
    ],
  },
];

// Tujuan cepat di pilihan "Mau ke mana?" per halaman dan mode: seksi proyek dan kontak.
export const TUJUAN = {
  imersif: { proyek: "#modul-lab", kontak: "#kontak" },
  ringan: { proyek: "#kerja", kontak: "#kontak-ringan" },
  arsip: { proyek: "#rak", kontak: "#kontak" },
};
export const tujuanHalaman = (jalur, mode) => (jalur === "/arsip/cd" ? TUJUAN.arsip : jalur === "/" ? TUJUAN[mode] ?? null : null);

export const skenarioHalaman = (jalur, mode) => SKENARIO.filter((s) => s.halaman(jalur, mode));

// Bagian yang sedang aktif: "puncak" di puncak halaman, selain itu bagian yang menutupi tengah
// layar (atau seluruh layar untuk `penuh`). Hanya berjalan di browser.
export function seksiAktif(s) {
  if (s.seksi === "puncak") return scrollY <= 40;
  const el = document.querySelector(s.seksi);
  if (!el || !el.offsetParent) return false;
  const r = el.getBoundingClientRect();
  if (s.penuh) return r.top <= 40 && r.bottom >= innerHeight;
  return r.top <= innerHeight * 0.5 && r.bottom >= innerHeight * 0.5;
}

export const skenarioAktif = (daftar) => daftar.find((s) => seksiAktif(s) && (!s.siap || document.querySelector(s.siap))) ?? null;

export const kunciLihat = (s) => `petunjuk:${s.id}`;
