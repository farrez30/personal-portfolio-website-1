// Mutu gambar menyesuaikan perangkat: kerapatan piksel dan target tinta turun satu tingkat bila bingkai tersendat,
// lalu dicoba naik lagi sesudah lama lancar. Gerak, cahaya, dan isi adegan tidak pernah dikurangi di sini.
// Tanpa three.js dan tanpa jam sendiri supaya bisa dites di Node (tests/mutu-dunia.test.mjs).

// skala: pengali kerapatan piksel; tinta: ukuran target garis terhadap layar (adegan.js SS_TINTA).
export const tingkatMutu = (tintaPenuh) =>
  [
    { skala: 1, tinta: tintaPenuh },
    { skala: 1, tinta: 1.5 },
    { skala: 0.85, tinta: 1.25 },
    { skala: 0.7, tinta: 1 },
  ].filter((x, i) => i === 0 || x.tinta < tintaPenuh);

const JENDELA = 45; // bingkai per penilaian; satu loncatan (tab kembali, kompilasi) hilang di kuartil atas
const SENDAT = 24; // ms; kuartil atas di atas ini berarti di bawah sekitar 42 bingkai per detik
const LANCAR = 18; // ms; layar 60 Hz yang tidak pernah telat
const TENANG = 10000; // ms lancar sebelum mencoba naik
const GAGAL_NAIK = 5000; // ms; turun lagi secepat ini berarti tingkat atasnya memang terlalu berat

export function buatPengaturMutu(tingkat, saatGanti) {
  let kini = 0;
  let langit = 0; // tingkat terbaik yang masih boleh dicoba
  let deret = [];
  let lancarSejak = null;
  let naikPada = null;
  const pindah = (n) => {
    kini = n;
    deret = [];
    lancarSejak = null;
    saatGanti(tingkat[n], n);
  };
  return {
    kini: () => kini,
    // t dan dt dalam ms; dipanggil hanya untuk bingkai yang digambar beruntun.
    catat(t, dt) {
      deret.push(dt);
      if (deret.length < JENDELA) return;
      const p75 = deret.sort((a, b) => a - b)[Math.floor(JENDELA * 0.75)];
      deret = [];
      if (p75 > SENDAT) {
        if (kini === tingkat.length - 1) return;
        if (naikPada != null && t - naikPada < GAGAL_NAIK) langit = kini + 1;
        naikPada = null;
        return pindah(kini + 1);
      }
      if (p75 > LANCAR) return void (lancarSejak = null);
      lancarSejak ??= t;
      if (kini > langit && t - lancarSejak >= TENANG) {
        naikPada = t;
        pindah(kini - 1);
      }
    },
  };
}
