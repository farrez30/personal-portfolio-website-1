// Urutan dan bentuk data susunan Ringan, terpisah dari komponen supaya bisa dites tanpa browser.
import { URUTAN_PROYEK, KLIEN_DEPAN } from "../../content/ringan.js";

// Proyek menurut urutan pilihan; proyek baru dari CMS yang belum punya label ikut di akhir.
export function susunProyek(proyek) {
  const posisi = (p) => {
    const i = URUTAN_PROYEK.indexOf(p.slug);
    return i < 0 ? URUTAN_PROYEK.length : i;
  };
  return [...proyek].sort((a, b) => posisi(a) - posisi(b));
}

// Nama klien di luar kelompok pribadi, nama di KLIEN_DEPAN lebih dulu.
export function namaKlien(klien) {
  const luar = klien.filter((k) => k.kelompok && k.kelompok !== "pribadi" && k.nama);
  const posisi = (k) => {
    const i = KLIEN_DEPAN.indexOf(k.slug);
    return i < 0 ? KLIEN_DEPAN.length : i;
  };
  return [...luar].sort((a, b) => posisi(a) - posisi(b)).map((k) => k.nama);
}

// "2023 – 2026" jadi "2023–26"; tahun tunggal tetap.
export const tahunPendek = (periode) => String(periode ?? "").replace(/(\d{4})\s*[–-]\s*\d{2}(\d{2})/, "$1–$2");
