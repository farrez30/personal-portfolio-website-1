// Logika mengecilnya pemutar musik, dipisah dari React supaya bisa dites dengan penjadwal
// palsu. Pemutar mengecil sendiri (jadi cakram) setelah `tunda` ms tanpa interaksi, atau
// saat pengunjung mengklik atau memfokuskan tempat lain. Selama pointer atau fokus keyboard
// ada di dalam pemutar, ia tidak mengecil; hitungan mundur lanjut begitu keduanya keluar.

export const TUNDA_KECIL_MS = 8000;

export function buatPengecil({ kecilkan, tunda = TUNDA_KECIL_MS, setTimer = setTimeout, hapusTimer = clearTimeout }) {
  let timer = null;
  let aktif = false;
  const tahan = { pointer: false, fokus: false };
  const tertahan = () => tahan.pointer || tahan.fokus;

  const pasang = () => {
    if (timer !== null) hapusTimer(timer);
    timer = null;
    if (!aktif || tertahan()) return;
    timer = setTimer(() => {
      timer = null;
      kecilkan();
    }, tunda);
  };

  return {
    // Pemutar sedang terbuka: mulai menghitung mundur.
    mulai() {
      aktif = true;
      pasang();
    },
    // Pemutar sudah mengecil (atau dilipat sistem): batalkan hitungan.
    berhenti() {
      aktif = false;
      pasang();
    },
    // Ada interaksi di dalam pemutar: hitung mundur mulai dari awal.
    sentuh: pasang,
    // sumber: "pointer" atau "fokus".
    tahan(sumber, nilai) {
      tahan[sumber] = nilai;
      pasang();
    },
    // Klik atau fokus jatuh di luar pemutar.
    luar() {
      if (aktif && !tertahan()) {
        if (timer !== null) hapusTimer(timer);
        timer = null;
        kecilkan();
      }
    },
  };
}
