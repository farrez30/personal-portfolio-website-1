// Memutar musik dengan aturan autoplay peramban, tanpa DOM supaya bisa dites di Node (tests/mulai-musik.test.mjs).

// play() yang ditolak hanya berarti "belum diizinkan" bila galatnya NotAllowedError. AbortError datang setiap kali lagu
// diganti saat play() sebelumnya belum selesai (tombol lewati ditekan cepat); dulu itu ikut mematikan niat memutar,
// jadi lagu sesudahnya diam. Berkas rusak ditangani peristiwa "error" pemutar.
// Mengembalikan fungsi coba(audio): janji berisi true bila lagunya jalan. Hanya percobaan terakhir yang boleh melapor.
export function buatPemutar(saatDitolak) {
  let ke = 0;
  return (audio) => {
    const n = ++ke;
    return Promise.resolve(audio.play()).then(
      () => true,
      (e) => {
        if (n === ke && e?.name === "NotAllowedError") saatDitolak();
        return false;
      },
    );
  };
}

// Mulai sendiri di interaksi pertama yang benar-benar diizinkan. Di layar sentuh pointerdown belum dihitung sebagai
// gestur (baru touchend), jadi pendengar dilepas sesudah lagunya jalan, bukan sesudah peristiwa pertama.
// `abaikan(e)`: pengunjung menyentuh pemutarnya sendiri, jadi tombolnya yang memutuskan.
export const GESTUR = ["pointerdown", "touchend", "click", "keydown"];
export function mulaiSaatGestur(sasaran, coba, abaikan = () => false) {
  const lepas = () => GESTUR.forEach((j) => sasaran.removeEventListener(j, dengar, true));
  async function dengar(e) {
    if (abaikan(e)) return lepas();
    if (await coba()) lepas();
  }
  GESTUR.forEach((j) => sasaran.addEventListener(j, dengar, true));
  return lepas;
}
