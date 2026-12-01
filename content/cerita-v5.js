// Cerita v5, naskah v3 (ADR 0039): "Dari satu orang sampai satu perusahaan" dalam tiga babak besar,
// Buat, Sambungkan, Jaga, dipilih Farrez 2 Des 2026 dari pembanding
// _referensi/portofolio-arah/naskah-baru/ (varian 2). Tiap meja: label babak besar, judul pendek
// (kemampuan), dan keterangan kebutuhan sebagai subjudul. Meja pertama tiap babak besar membuka
// kartu babak (kata kerja besar dan satu baris).
//
// Id babak tetap id anchor lama (dorongan sampai penutup), karena pose kamera, perpindahan, dan tes
// memakainya; urutan tempat di lantai juga tidak berubah.
//
// Klaim: proyek di `bukti` ada di content/proyek.js. Kemampuan yang belum punya proyek ditulis di
// `bisa` ("bisa dibuat juga"), perangkat IoT di `segera`. Tidak ada angka survei di naskah ini.

export const JUDUL_V5 = {
  judul: { id: "Dari satu orang sampai satu perusahaan.", en: "From one person to a whole company." },
  sorot: { id: "satu perusahaan.", en: "a whole company." },
  sub: { id: "Buat, sambungkan, jaga.", en: "Build, connect, keep running." },
};

const BUAT = { id: "Buat", en: "Build" };
const SAMBUNG = { id: "Sambungkan", en: "Connect" };
const JAGA = { id: "Jaga", en: "Keep running" };

export const BABAK_V5 = [
  {
    id: "dorongan",
    label: BUAT,
    bab: { kata: BUAT, garis: { id: "Alat, situs, dan aplikasi yang dipakai sehari-hari.", en: "Tools, sites and apps for everyday use." } },
    judul: { id: "Alat personal", en: "Personal tools" },
    isi: {
      id: "Pencatat keuangan rumah tangga yang cocok dengan saldo bank, dan catatan pribadi yang tetap jalan tanpa sinyal.",
      en: "A household budget that matches the bank's own balance, and a personal journal that works without signal.",
    },
    bisa: { id: "pajak pribadi, planner untuk pekerjaan, tugas, dan skill", en: "personal tax, a planner for work, tasks and skills" },
    bukti: "fifofun",
  },
  {
    id: "harga-diam",
    label: BUAT,
    judul: { id: "Situs dan profil", en: "Sites and profiles" },
    isi: {
      id: "Situs pribadi, portofolio, profil usaha, sampai landing page. Cepat dibuka di HP dan mudah ditemukan.",
      en: "Personal sites, portfolios, business profiles and landing pages. Fast on a phone and easy to find.",
    },
    bukti: "gdl-logistics",
  },
  {
    id: "tarikan",
    label: BUAT,
    judul: { id: "Aplikasi usaha kecil", en: "Small-business apps" },
    isi: {
      id: "Pembukuan, invoice, kas, dan jam kerja tercatat di satu aplikasi. Pemilik melihat kasnya hari ini, bukan minggu depan.",
      en: "Bookkeeping, invoices, cash and work hours in one app. The owner sees today's cash, not next week's.",
    },
    bisa: { id: "absensi karyawan", en: "staff attendance" },
    bukti: "coderoach-os",
  },
  {
    id: "biaya",
    label: SAMBUNG,
    bab: { kata: SAMBUNG, garis: { id: "Pemasaran, keuangan, layanan, dan perangkat jadi satu alur.", en: "Marketing, finance, service and devices in one flow." } },
    judul: { id: "Pemasaran", en: "Marketing" },
    isi: {
      id: "Alur dari iklan sampai obrolan penjualan, aturan iklan dicek sebelum tayang, dan sistem kerja untuk tim kampanye.",
      en: "A flow from the ad to a sales chat, ad rules checked before anything runs, and a working system for campaign teams.",
    },
    bukti: "pilot-iklan",
  },
  {
    id: "kelangsungan",
    label: SAMBUNG,
    judul: { id: "ERP perusahaan", en: "Company ERP" },
    isi: {
      id: "Gudang, penjualan, keuangan, sampai penggajian saling tersambung. Tiap orang hanya membuka bagian tugasnya.",
      en: "Warehouse, sales, finance and payroll connected. Each person opens only their own part.",
    },
    bisa: { id: "modul pajak", en: "a tax module" },
    bukti: "erp-software-house",
  },
  {
    id: "data",
    label: SAMBUNG,
    judul: { id: "Tiket, otomasi, dan AI", en: "Tickets, automation and AI" },
    isi: {
      id: "Kerja berulang berjalan sendiri, dan asisten AI menjawab dari dokumen perusahaan dengan sumbernya.",
      en: "Repetitive work runs itself, and an AI assistant answers from company documents, citing the source.",
    },
    bisa: { id: "sistem tiket untuk pelanggan dan antarbagian", en: "a ticket system for customers and between departments" },
    bukti: "securitysahabat",
  },
  {
    id: "kebiasaan",
    label: SAMBUNG,
    judul: { id: "Perangkat dan IoT", en: "Devices and IoT" },
    isi: {
      id: "Aplikasi Android untuk kamera yang ditinggal vendornya sudah jalan. Sensor dan mesin menyusul.",
      en: "An Android app for a camera its vendor abandoned already works. Sensors and machines are next.",
    },
    segera: { id: "sensor dan perangkat IoT", en: "sensors and IoT devices" },
    bukti: "yiheecam",
  },
  {
    id: "ramai",
    label: JAGA,
    bab: { kata: JAGA, garis: { id: "Kuat saat ramai, aman di semua cabang, dirawat setelah rilis.", en: "Up in a rush, safe across branches, looked after past launch." } },
    judul: { id: "Kuat saat ramai", en: "Holds up in a rush" },
    isi: {
      id: "Server, deploy, dan uji beban sebelum hari gajian atau promo. Lonjakannya dicoba dulu, bukan ditunggu.",
      en: "Servers, deployment and a load test before payday or a promo. The rush is rehearsed, not waited for.",
    },
    bukti: "flash-sale-lab",
  },
  {
    id: "langkah-kecil",
    label: JAGA,
    judul: { id: "Aman di semua cabang", en: "Safe across branches" },
    isi: {
      id: "Satu cabang dulu, lalu semuanya. Cadangan disimpan terpisah, dan cara mengembalikannya pernah dicoba.",
      en: "One branch first, then all of them. Backups are kept apart, and restoring them has been rehearsed.",
    },
    bukti: "jeda",
  },
  {
    id: "penutup",
    label: JAGA,
    judul: { id: "Dirawat setelah rilis", en: "Looked after past launch" },
    isi: {
      id: "Pemantauan, perbaikan, dan pembaruan jalan terus. Proyek yang sudah dipakai ada di modul lab.",
      en: "Monitoring, fixes and updates keep going. Projects already in use are in the lab module.",
    },
  },
];
