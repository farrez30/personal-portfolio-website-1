// Percakapan disimpan di browser pengunjung (ADR 0048): bertahan saat halaman dimuat ulang, hilang sendiri setelah
// 7 hari, paling banyak 50 pesan. Server hanya menyimpan penghitung dan 10 giliran terakhir.

export const KUNCI = "izubot:obrolan";
export const UMUR_MS = 7 * 24 * 3600 * 1000;
export const MAKS_PESAN = 50;
const VERSI = 1;

export function kosong(bahasa = "en", kini = Date.now()) {
  return { versi: VERSI, bahasa, sesi: null, token: null, kedaluwarsa: kini + UMUR_MS, pesan: [], kenal: null, tanyaKenal: false, bahasaPilih: false };
}

// Baca dari penyimpanan; rusak, versi lain, atau kedaluwarsa = mulai baru.
export function muat(simpanan, bahasa = "en", kini = Date.now()) {
  try {
    const x = JSON.parse(simpanan.getItem(KUNCI) ?? "null");
    if (!x || x.versi !== VERSI || !Array.isArray(x.pesan) || !(x.kedaluwarsa > kini)) return kosong(bahasa, kini);
    const d = { ...kosong(bahasa, kini), ...x, pesan: x.pesan.slice(-MAKS_PESAN) };
    // Bahasa tersimpan hanya dipakai bila pengunjung memilihnya lewat tombol EN/ID. Kalau tidak, ia hanya sisa
    // kunjungan ke halaman berbahasa lain, dan pertanyaan di /en dijawab bahasa Indonesia.
    return d.bahasaPilih === true ? d : { ...d, bahasa };
  } catch {
    return kosong(bahasa, kini);
  }
}

export function simpan(simpanan, data) {
  try {
    simpanan.setItem(KUNCI, JSON.stringify({ ...data, pesan: data.pesan.slice(-MAKS_PESAN).filter((p) => !p.sementara) }));
  } catch {
    /* penyimpanan penuh atau ditolak: percakapan hanya bertahan sampai halaman ditutup */
  }
}

export function hapus(simpanan) {
  try {
    simpanan.removeItem(KUNCI);
  } catch {}
}

// Jumlah pertanyaan pengunjung (batas 50 per sesi dihitung di server, ini untuk tampilan).
export const jumlahTanya = (data) => data.pesan.filter((p) => p.peran === "tamu").length;
