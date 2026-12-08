// System Design Lab (ADR 0027). Tiap eksperimen satu loker di hub /lab; halamannya sendiri
// disajikan zona Vercel milik repo eksperimennya, lewat rewrite di next.config.mjs.
// Angka flash sale dari hasil/rekaman.json uji penuh 20 Nov 2026, sama dengan content/proyek.js.

// Asal zona per kunci `zona` eksperimen. Bisa diganti lewat env tanpa mengubah kode (mis. untuk uji pratinjau).
export const ZONA = {
  "flash-sale": process.env.LAB_FLASH_SALE_ASAL || "https://flash-sale-lab.vercel.app",
  // SDL-08 hanya punya penjelas statis di public/lab/penjelas/, jadi tidak ada rewrite. Asal ini
  // adalah tempat halaman sumbernya tayang (GitHub Pages dari repo publik snapshot-ledger).
  "snapshot-ledger": "https://farrez30.github.io/snapshot-ledger",
};

// Teks hub. Sengaja tidak di messages/: tiap namespace di sana jadi tabel teks CMS yang butuh
// migrasi database (tests/cms.test.mjs).
export const TEKS_HUB = {
  intro: {
    id: "Eksperimen soal sistem yang harus tetap benar saat dipakai banyak orang di detik yang sama. Tiap eksperimen diuji beban sungguhan, dan rekamannya bisa kamu putar ulang.",
    en: "Experiments on systems that have to stay correct when many people use them in the same second. Each one is load tested for real, and you can play the recording back.",
  },
  catatanProyek: { id: "Catatan proyeknya", en: "Project notes" },
  kembali: { id: "Kembali", en: "Back" },
};

export const eksperimen = [
  {
    slug: "flash-sale",
    zona: "flash-sale",
    nomor: "SDL-01",
    proyek: "flash-sale-lab",
    jalur: { id: "Trafik dan skala", en: "Traffic and scale" },
    judul: { id: "Flash sale", en: "Flash sale" },
    masalah: {
      id: "Ribuan orang datang di detik yang sama untuk 6.000 barang. Siapa yang dapat, dan bagaimana stoknya tidak terjual dua kali?",
      en: "Thousands of people arrive in the same second for 6,000 items. Who gets one, and how does the stock never sell twice?",
    },
    halaman: [
      {
        kunci: "replay",
        judul: { id: "Replay uji beban", en: "Load test replay" },
        ket: {
          id: "Hampir 114 ribu pembeli dan bot. Stok habis di detik ke-42, tidak ada yang terjual lebih.",
          en: "Almost 114 thousand buyers and bots. Sold out at second 42, nothing oversold.",
        },
        meta: { id: "Rekaman 20 Nov 2026", en: "Recorded 20 Nov 2026" },
      },
      {
        kunci: "skala",
        judul: { id: "Simulator skala", en: "Scaling simulator" },
        ket: {
          id: "Dari satu vCPU laptop sampai sejuta permintaan per detik di AWS Jakarta, lengkap dengan tagihannya.",
          en: "From one laptop vCPU to a million requests a second on AWS Jakarta, bill included.",
        },
        meta: { id: "Model, bukan rekaman", en: "A model, not a recording" },
      },
      {
        kunci: "penjelas-flash-sale",
        berkas: "sdl-01-flash-sale",
        judul: { id: "Penjelas interaktif dan lab", en: "Interactive explainer and lab" },
        ket: {
          id: "Tujuh langkah, lalu geser sendiri pembeli, replika, dan laju panggil. Kapasitas dari kalibrasi laptop, sisanya model.",
          en: "Seven steps, then move buyers, replicas and call rate yourself. Capacity from the laptop calibration, the rest a model.",
        },
        meta: { id: "Rekaman 20 Nov 2026, plus model", en: "Recorded 20 Nov 2026, plus a model" },
      },
    ],
  },
  // Eksperimen 2 sampai 4 memakai toko dan zona yang sama dengan flash sale (repo flash-sale-lab).
  // Angka dari hasil/gateway, hasil/ledger, hasil/backup, dan hasil/berkas, uji 20 Nov 2026.
  {
    slug: "pembayaran",
    zona: "flash-sale",
    nomor: "SDL-02",
    proyek: "flash-sale-lab",
    jalur: { id: "Integritas data", en: "Data integrity" },
    judul: { id: "Pembayaran dan ledger", en: "Payments and ledger" },
    masalah: {
      id: "Pembeli membayar, menolak, atau pergi begitu saja, dan notifikasi penyedia pembayaran bisa datang dua kali atau palsu. Bagaimana kasnya tetap pas?",
      en: "Buyers pay, decline, or simply walk away, and the payment provider's notifications can arrive twice or forged. How do the books stay right?",
    },
    halaman: [
      {
        kunci: "bayar",
        judul: { id: "Replay pembayaran", en: "Payment replay" },
        ket: {
          id: "7.113 tagihan, 5.998 lunas, 1.288 notifikasi palsu ditolak. Tidak ada yang tercatat dua kali.",
          en: "7,113 bills, 5,998 paid, 1,288 forged notifications rejected. Nothing recorded twice.",
        },
        meta: { id: "Rekaman 20 Nov 2026", en: "Recorded 20 Nov 2026" },
      },
      {
        kunci: "penjelas-pembayaran",
        berkas: "sdl-02-pembayaran",
        judul: { id: "Penjelas interaktif dan lab", en: "Interactive explainer and lab" },
        ket: {
          id: "Tujuh langkah, lalu putar sendiri detik rekaman, cara ledger, dan beban. Angkanya hasil ukur; hanya beban yang model.",
          en: "Seven steps, then scrub the recorded seconds, the ledger method and the load. The numbers are measured; only the load is a model.",
        },
        meta: { id: "Rekaman 20 Nov 2026, plus model", en: "Recorded 20 Nov 2026, plus a model" },
      },
    ],
  },
  {
    slug: "backup",
    zona: "flash-sale",
    nomor: "SDL-03",
    proyek: "flash-sale-lab",
    jalur: { id: "Ketahanan", en: "Resilience" },
    judul: { id: "Backup dan restore", en: "Backup and restore" },
    masalah: {
      id: "Disk database hilang di tengah sale. Berapa lama toko pulih, dan berapa pesanan yang ikut hilang?",
      en: "The database disk is lost mid-sale. How long until the shop recovers, and how many orders go with it?",
    },
    halaman: [
      {
        kunci: "backup",
        judul: { id: "Tiga cara backup", en: "Three backup methods" },
        ket: {
          id: "Pulih dalam 10 sampai 14 detik. Sesudah catatan Redis diputar ulang, tidak ada pesanan yang hilang.",
          en: "Back in 10 to 14 seconds. Once the Redis record is replayed, no order is lost.",
        },
        meta: { id: "Uji 20 Nov 2026, satu putaran per cara", en: "Tested 20 Nov 2026, one run per method" },
      },
      {
        kunci: "penjelas-backup",
        berkas: "sdl-03-backup",
        judul: { id: "Penjelas interaktif dan lab", en: "Interactive explainer and lab" },
        ket: {
          id: "Tujuh langkah, lalu pilih cara backup, saat disk hilang, dan isi ulang dari Redis. Semua angka hasil ukur.",
          en: "Seven steps, then pick the backup method, the moment the disk is lost and the Redis refill. Every number is measured.",
        },
        meta: { id: "Uji 20 Nov 2026, satu putaran per cara", en: "Tested 20 Nov 2026, one run per method" },
      },
    ],
  },
  {
    slug: "berkas",
    zona: "flash-sale",
    nomor: "SDL-04",
    proyek: "flash-sale-lab",
    jalur: { id: "Ketahanan", en: "Resilience" },
    judul: { id: "Unggah berkas besar", en: "Large file upload" },
    masalah: {
      id: "Koneksi putus saat mengunggah video produk. Apakah harus mulai lagi dari nol?",
      en: "The connection drops while a product video uploads. Does it have to start over?",
    },
    halaman: [
      {
        kunci: "berkas",
        judul: { id: "Unggah yang bisa dilanjutkan", en: "Resumable upload" },
        ket: {
          id: "Tiga penyimpanan S3 diuji. Putus di tengah, lanjut dari sisa, dan yang terkirim dua kali hanya 4 MB.",
          en: "Three S3 storage servers tested. Cut off midway, resumed from what was left, and only 4 MB sent twice.",
        },
        meta: { id: "Uji 20 Nov 2026", en: "Tested 20 Nov 2026" },
      },
      {
        kunci: "penjelas-berkas",
        berkas: "sdl-04-berkas",
        judul: { id: "Penjelas interaktif dan lab", en: "Interactive explainer and lab" },
        ket: {
          id: "Tujuh langkah, lalu ubah ukuran berkas, ukuran bagian, titik putus, dan server. Yang terkirim ulang dihitung, kecepatannya hasil ukur.",
          en: "Seven steps, then change file size, part size, cut-off point and server. Resent bytes are computed, speeds are measured.",
        },
        meta: { id: "Uji 20 Nov 2026, plus model", en: "Tested 20 Nov 2026, plus a model" },
      },
    ],
  },
  // Eksperimen 5 di zona yang sama, dengan loker sendiri: masalahnya bukan satu angka stok, tapi
  // kursi bernomor yang masing-masing punya pemegang, dan bot yang menahan tanpa membayar.
  // Angka dari hasil/kursi/dengan dan hasil/kursi/tanpa, uji 23 Nov 2026 (ADR 0010 flash-sale-lab).
  {
    slug: "kursi-konser",
    zona: "flash-sale",
    nomor: "SDL-05",
    proyek: "flash-sale-lab",
    jalur: { id: "Integritas data", en: "Data integrity" },
    judul: { id: "Kursi konser", en: "Concert seats" },
    masalah: {
      id: "Ribuan orang memilih kursi bernomor yang sama di detik yang sama, dan bot menahan kursi tanpa pernah membayar. Bagaimana satu kursi tetap jatuh ke satu orang?",
      en: "Thousands of people pick the same numbered seat in the same second, and bots hold seats they never pay for. How does each seat still go to one person?",
    },
    halaman: [
      {
        kunci: "kursi",
        judul: { id: "Kursi dan bot", en: "Seats and bots" },
        ket: {
          id: "Tanpa pertahanan, bot mengunci 423 dari 1.200 kursi sampai penjualan selesai. Dengan pertahanan, semua terjual. Tidak ada kursi yang terjual dua kali.",
          en: "Without defences, bots lock 423 of 1,200 seats until the sale ends. With them, every seat sells. No seat is sold twice.",
        },
        meta: { id: "Rekaman 23 Nov 2026, plus simulator", en: "Recorded 23 Nov 2026, plus a simulator" },
      },
      {
        kunci: "penjelas-kursi",
        berkas: "sdl-05-kursi",
        judul: { id: "Penjelas interaktif dan lab", en: "Interactive explainer and lab" },
        ket: {
          id: "Lima langkah, lalu ubah jumlah bot dan aturan tahan kursi. Angkanya dari simulator lab, bukan dari server.",
          en: "Five steps, then change the bots and the seat-hold rules. The numbers come from the lab's own simulator, not a server.",
        },
        meta: { id: "Rekaman 23 Nov 2026, plus simulator", en: "Recorded 23 Nov 2026, plus a simulator" },
      },
    ],
  },
  {
    slug: "like-view",
    zona: "flash-sale",
    nomor: "SDL-06",
    proyek: "flash-sale-lab",
    jalur: { id: "Integritas data", en: "Data integrity" },
    judul: { id: "Like dan view", en: "Likes and views" },
    masalah: {
      id: "Satu foto viral, ribuan like dan view per detik. Like milikmu harus pas sampai satu, jumlah view boleh kira-kira. Berapa harga ketepatannya?",
      en: "One viral photo, thousands of likes and views per second. Your like must be exact, the view count can be close. What does exactness cost?",
    },
    halaman: [
      {
        kunci: "like",
        judul: { id: "Like dan view", en: "Likes and views" },
        ket: {
          id: "Satu baris penghitung menjawab 539 ketukan per detik dan menggagalkan 8.615 like. Dengan 16 baris, 1.639 per detik tanpa gagal. Tidak ada like yang terhitung dua kali.",
          en: "One counter row answers 539 taps per second and fails 8,615 likes. With 16 rows, 1,639 per second and none fail. No like counts twice.",
        },
        meta: { id: "Rekaman 23 Nov 2026, plus simulator dan demo HyperLogLog", en: "Recorded 23 Nov 2026, plus a simulator and a HyperLogLog demo" },
      },
      {
        kunci: "penjelas-like",
        berkas: "sdl-06-like",
        judul: { id: "Penjelas interaktif dan lab", en: "Interactive explainer and lab" },
        ket: {
          id: "Tujuh langkah, lalu geser jumlah baris penghitung dan beban. Kapasitas dari kurva laptop, sisanya model.",
          en: "Seven steps, then move the counter rows and the load. Capacity from the laptop curve, the rest a model.",
        },
        meta: { id: "Rekaman 23 Nov 2026, plus model", en: "Recorded 23 Nov 2026, plus a model" },
      },
    ],
  },
  // Eksperimen 7 di zona yang sama: bot yang memakai identitas baru tiap kali lolos dari aturan
  // per identitas di SDL-05 dan SDL-06, jadi pertahanannya melihat perangkat, jaringan, dan kecepatan.
  // Angka dari hasil/bot/tanpa dan hasil/bot/dengan, rekaman 24 Nov 2026 (ADR 0012 flash-sale-lab).
  {
    slug: "bot-pertahanan",
    zona: "flash-sale",
    nomor: "SDL-07",
    proyek: "flash-sale-lab",
    jalur: { id: "Keamanan", en: "Security" },
    judul: { id: "Bot lawan pertahanan", en: "Bots against the defense" },
    masalah: {
      id: "Bot memborong stok dengan nama baru setiap kali. Berapa banyak yang bisa ditahan, berapa orang jujur yang ikut terganggu, dan berapa harganya?",
      en: "Bots buy up the stock with a new name every time. How many can be held back, how many honest buyers get bothered, and what does it cost?",
    },
    halaman: [
      {
        kunci: "bot",
        judul: { id: "Bot dan pertahanan", en: "Bots and the defense" },
        ket: {
          id: "Tanpa pertahanan, bot membawa 433 dari 600 rice cooker. Dengan pertahanan 68, dan 237 orang jujur ikut terganggu: dapat soal atau masuk antrean bayangan.",
          en: "Without a defense, bots take 433 of 600 rice cookers. With it, 68, and 237 honest buyers get bothered: a puzzle or the shadow queue.",
        },
        meta: { id: "Rekaman 24 Nov 2026, plus geser ambang dan demo soal", en: "Recorded 24 Nov 2026, plus a threshold slider and a puzzle demo" },
      },
      {
        kunci: "penjelas-bot",
        berkas: "sdl-07-bot",
        judul: { id: "Penjelas interaktif dan lab", en: "Interactive explainer and lab" },
        ket: {
          id: "Tujuh langkah, lalu geser ambang soal dan antrean bayangan. Titik yang direkam cocok, sisanya dihitung ulang.",
          en: "Seven steps, then move the puzzle and shadow-queue thresholds. The recorded point matches, the rest is recomputed.",
        },
        meta: { id: "Rekaman 24 Nov 2026, plus model", en: "Recorded 24 Nov 2026, plus a model" },
      },
    ],
  },
  // Eksperimen 8: bukan beban, tapi data. Repo publik farrez30/snapshot-ledger, tanpa entri di
  // content/proyek.js (proyek: null), karena kodenya sendiri yang jadi catatannya. Angka dan tabel di
  // penjelas berasal dari data fiktif examples/ di repo itu; 200 tes, mutasi 46 dari 46 tertangkap.
  {
    slug: "snapshot-ledger",
    zona: "snapshot-ledger",
    nomor: "SDL-08",
    proyek: null,
    jalur: { id: "Data dan reproduksibilitas", en: "Data and reproducibility" },
    judul: { id: "Rilis data berversi", en: "Versioned data releases" },
    masalah: {
      id: "Data bulanan dirilis ulang dengan angka yang beda. Bagaimana hitungan kuartal yang sudah jalan tetap bisa diputar ulang, dan apa yang berubah kelihatan jelas?",
      en: "Monthly data gets republished with different numbers. How does a quarter that already ran stay replayable, and how is exactly what changed made visible?",
    },
    halaman: [
      {
        kunci: "penjelas-snapshot-ledger",
        berkas: "sdl-08-snapshot-ledger",
        judul: { id: "Alur rilis dan replay", en: "Release flow and replay" },
        ket: {
          id: "Satu hitungan Q1 dijalankan dua kali setelah Januari dirilis ulang: diputar dari manifest dan dari data terkini, lalu selisih v1 ke v2.",
          en: "One Q1 total run twice after January was republished: replayed from the manifest and from current data, then the v1 to v2 diff.",
        },
        meta: { id: "Data fiktif, 200 tes", en: "Fictional data, 200 tests" },
      },
    ],
  },
];

// Alamat halaman eksperimen di farrez.vercel.app. Halaman zona berbahasa Inggris bila tanpa
// parameter (keputusan Farrez 23 Nov 2026), jadi versi Indonesia situs membawa ?bahasa=id.
// Halaman dengan `berkas` adalah penjelas interaktif statis di public/lab/penjelas/ (dibangun dari
// penjelas-interaktif di ai-farrez), bukan halaman zona. Bahasa dibawa lewat ?bahasa=id yang sama.
export const PENJELAS = "/lab/penjelas";
export function alamatHalaman(e, h, locale) {
  const dasar = h.berkas ? `${PENJELAS}/${h.berkas}.html` : `/lab/${e.zona}/${h.kunci}`;
  return locale === "id" ? `${dasar}?bahasa=id` : dasar;
}

export const eksperimenUntukProyek = (slug) => eksperimen.find((e) => e.proyek === slug) ?? null;

// Rewrite untuk next.config.mjs, satu kelompok per zona: hanya halaman yang memang dipajang dan
// aset _next-nya. Akar /lab/<zona> dialihkan ke hub, karena di zona itu isinya toko yang butuh API.
export function aturanZona() {
  const rewrites = [];
  const redirects = [];
  const perZona = new Map();
  for (const e of eksperimen) perZona.set(e.zona, [...(perZona.get(e.zona) ?? []), ...e.halaman.filter((h) => !h.berkas)]);
  for (const [zona, halaman] of perZona) {
    if (!halaman.length) continue; // zona tanpa halaman hidup, hanya penjelas statis
    const asal = ZONA[zona];
    const awal = `/lab/${zona}`;
    redirects.push({ source: awal, destination: "/lab", permanent: false });
    rewrites.push({ source: `${awal}/_next/:path+`, destination: `${asal}${awal}/_next/:path+` });
    for (const h of halaman) {
      rewrites.push({ source: `${awal}/${h.kunci}`, destination: `${asal}${awal}/${h.kunci}` });
      rewrites.push({ source: `${awal}/${h.kunci}/:path+`, destination: `${asal}${awal}/${h.kunci}/:path+` });
    }
  }
  return { rewrites, redirects };
}
