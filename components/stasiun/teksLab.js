// Teks modul lab (F6) di id dan en. Ditulis di sini, bukan di messages/, seperti teks babak v5
// (content/cerita-v5.js): rute /v5 masih noindex dan kunci messages baru butuh migrasi CMS.
export const TEKS_LAB = {
  judul: { id: "Proyek", en: "Projects" },
  kontak: { id: "Modul berikutnya, punya Anda.", en: "The next module is yours." },
  arsip: { id: "Versi lama: rak CD", en: "Previous version: the CD rack" },
  lengkap: { id: "Lihat proyek", en: "View project" },
  dibuka: { id: "dibuka", en: "opened" },
  berikutnya: { id: "Berikutnya", en: "Next" },
  ciutkan: { id: "Ciutkan daftar proyek", en: "Collapse the project list" },
  bukaDaftar: { id: "Tampilkan daftar proyek", en: "Show the project list" },
  ruangSebelumnya: { id: "Ruang sebelumnya", en: "Previous room" },
  ruangBerikutnya: { id: "Ruang berikutnya", en: "Next room" },
};

// Penanda ruang (modul) di kepala daftar dan pengumuman untuk pembaca layar saat ruang berganti.
export const teksRuang = (locale, n, total) => (locale === "en" ? `Room ${n} of ${total}` : `Ruang ${n} dari ${total}`);
export const umumRuang = (locale, n, total, item) => (locale === "en" ? `${teksRuang("en", n, total)}, ${item} items` : `${teksRuang("id", n, total)}, ${item} item`);
