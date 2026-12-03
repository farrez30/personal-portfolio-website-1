// Susunan beranda mode Ringan (arah B "Work index", dipilih Farrez 3 Des 2026 dari pembanding
// _referensi/portofolio-arah/versi-ringan/). Satu layar pertama menjawab siapa, kerja apa, bukti,
// dan kontak; lalu daftar proyek satu baris per proyek, klien, dan ajakan penutup.
//
// Teks di sini, bukan di messages/*.json, supaya tidak butuh migrasi CMS (pola sama dengan
// content/cerita-v5.js). Urutan proyek: kerja dan studio yang dipakai klien dulu, lalu proyek pribadi.

export const RINGAN = {
  bukti: {
    id: "Saya mengubah cara kerja usaha jadi software yang dipakai tiap hari. Implementasi ERP di Mitraplus, aplikasi dan situs bersama studio Coderoach.",
    en: "I turn how a business runs into software people use every day. ERP implementation at Mitraplus, apps and sites with the Coderoach studio.",
  },
  lihatKerja: { id: "Lihat proyek", en: "See the work" },
  salin: { id: "Tersalin", en: "Copied" },
  salinLabel: { id: "Salin alamat email", en: "Copy email address" },
  kerja: { id: "Proyek pilihan", en: "Selected work" },
  jenis: { id: "Jenis", en: "Type" },
  tahun: { id: "Tahun", en: "Year" },
  dipakai: { id: "Dipakai oleh", en: "Used by" },
  penutup: { id: "Masih mencatat semuanya di spreadsheet?", en: "Got a process that lives in spreadsheets?" },
  wa: { id: "Chat di WhatsApp", en: "Message on WhatsApp" },
  ajak: { id: "Jangan ragu menyapa, ngobrol dulu juga boleh.", en: "Don't hesitate to say hi. A quick chat is fine too." },
};

// Label jenis per proyek, dua sampai tiga kata.
export const JENIS_PROYEK = {
  "erp-software-house": { id: "ERP, back-office", en: "ERP, back-office" },
  viralytics: { id: "Sistem agency", en: "Agency system" },
  "coderoach-os": { id: "Alat internal", en: "Internal tool" },
  "gdl-logistics": { id: "Landing page", en: "Landing page" },
  "flash-sale-lab": { id: "Uji beban", en: "Load test" },
  "nds-etl": { id: "Dashboard", en: "Dashboard" },
  securitysahabat: { id: "Agen AI", en: "AI agent" },
  yiheecam: { id: "Aplikasi Android", en: "Android app" },
  "pilot-iklan": { id: "Iklan Meta", en: "Meta ads" },
  fifofun: { id: "Keuangan rumah", en: "Household budget" },
  akarkita: { id: "Silsilah keluarga", en: "Family tree" },
  jeda: { id: "Jurnal pribadi", en: "Personal journal" },
  "d-day": { id: "Mesin trading", en: "Trading engine" },
};

export const URUTAN_PROYEK = Object.keys(JENIS_PROYEK);

// Klien yang disebut di baris "Dipakai oleh": nama besar dulu supaya bukti terbaca di sekali lihat.
export const KLIEN_DEPAN = ["bni", "jasindo", "sanden", "uruzin", "rpn-agro", "raja-roti"];
