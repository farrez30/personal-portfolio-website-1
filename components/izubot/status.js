// Kapan Izubot keluar dari peluncurnya (ADR 0049 dan 0061): tampil saat dipanggil, paling banyak satu sapaan
// sendiri per kunjungan, sekali tutup diingat (tidak menyapa lagi di kunjungan berikutnya). Tanpa DOM supaya bisa
// dites di Node; penyimpanannya (localStorage, sessionStorage) diurus Izubot.jsx.

export const KUNCI_TUTUP = "izubot:tutup"; // localStorage: pengunjung pernah menutup Izubot
export const KUNCI_SAPA = "izubot:disapa"; // sessionStorage: sapaan kunjungan ini sudah dipakai
export const JEDA_SAPA = 25; // detik membaca (di luar layar pembuka) sebelum satu-satunya sapaan
export const LAMA_SAPA = 12; // detik Izubot keluar saat menyapa, lalu masuk lagi kalau tidak disentuh

export function buatStatus({ ditutup = false, sudahDisapa = false } = {}) {
  let keadaan = "peluncur"; // "peluncur" | "keluar"
  let sebab = null; // "dipanggil" | "sapa"
  let mulaiSapa = 0;
  return {
    get keadaan() {
      return keadaan;
    },
    get sebab() {
      return sebab;
    },
    get ditutup() {
      return ditutup;
    },
    // Peluncur diklik.
    panggil() {
      keadaan = "keluar";
      sebab = "dipanggil";
    },
    // Tombol tutup: kembali ke peluncur dan diingat.
    tutup() {
      keadaan = "peluncur";
      sebab = null;
      ditutup = true;
    },
    // Pengunjung menyentuh Izubot saat menyapa: ia tetap di luar.
    sentuh() {
      if (sebab === "sapa") sebab = "dipanggil";
    },
    // Dipanggil berkala dengan detik membaca. Mengembalikan "sapa" atau "pulang" saat keadaan berubah.
    detik(t) {
      if (!ditutup && !sudahDisapa && keadaan === "peluncur" && t >= JEDA_SAPA) {
        keadaan = "keluar";
        sebab = "sapa";
        sudahDisapa = true;
        mulaiSapa = t;
        return "sapa";
      }
      if (sebab === "sapa" && t - mulaiSapa >= LAMA_SAPA) {
        keadaan = "peluncur";
        sebab = null;
        return "pulang";
      }
      return null;
    },
  };
}
