// Mutu gambar menyesuaikan perangkat: kerapatan piksel dan target tinta turun satu tingkat bila bingkai tersendat,
// lalu dicoba naik lagi sesudah lama lancar. Gerak, cahaya, dan isi adegan tidak pernah dikurangi di sini.
// Bila yang tersendat prosesornya, resolusi tidak diturunkan: gambarnya hanya jadi buram tanpa jadi cepat.
// Tanpa three.js dan tanpa jam sendiri supaya bisa dites di Node (tests/mutu-dunia.test.mjs).

// skala: pengali kerapatan piksel; tinta: ukuran target garis terhadap layar (adegan.js SS_TINTA).
// Diukur 25 Des 2026 di 1440x900 DPR 1,5: kerapatan piksel yang menentukan waktu GPU (skala 0,7 sekitar separuh), sedangkan
// mengecilkan target garis saja paling banyak 10%, jadi tidak ada tingkat yang hanya mengecilkan garis.
// `rasio` = kerapatan penuh perangkat; di bawah RASIO_MIN gambarnya terlalu buram, tingkat itu dibuang.
export const RASIO_MIN = 0.8;
export const tingkatMutu = (tintaPenuh, rasio) =>
  [
    { skala: 1, tinta: tintaPenuh },
    { skala: 0.85, tinta: Math.min(tintaPenuh, 1.5) },
    { skala: 0.7, tinta: 1 },
  ].filter((x, i) => i === 0 || x.skala * rasio >= RASIO_MIN);

const JENDELA = 45; // bingkai per penilaian; satu loncatan (tab kembali, kompilasi) hilang di kuartil atas
const JENDELA_MS = 1500; // perangkat sangat lambat tidak menunggu 45 bingkai (bisa 45 detik), cukup selama ini
const MIN_BINGKAI = 12; // supaya dua atau tiga loncatan tidak dikira laju
const SENDAT = 24; // ms; kuartil atas di atas ini berarti di bawah sekitar 42 bingkai per detik
const LANCAR = 18; // ms; layar 60 Hz yang tidak pernah telat
const TERIKAT_CPU = 0.6; // kerja utas utama sebesar ini dari jarak bingkai: bukan kartu grafis yang menahan
const TENANG = 10000; // ms lancar sebelum mencoba naik
const GAGAL_NAIK = 5000; // ms; turun lagi secepat ini berarti tingkat atasnya memang terlalu berat

export function buatPengaturMutu(tingkat, saatGanti) {
  let kini = 0;
  let langit = 0; // tingkat terbaik yang masih boleh dicoba
  let deret = [];
  let kerja = 0;
  let lama = 0;
  let lancarSejak = null;
  let naikPada = null;
  const pindah = (n) => {
    kini = n;
    lancarSejak = null;
    saatGanti(tingkat[n], n);
  };
  return {
    kini: () => kini,
    // t, dt, dan js (kerja utas utama di bingkai itu) dalam ms; dipanggil hanya untuk bingkai yang digambar beruntun.
    catat(t, dt, js = 0) {
      deret.push(dt);
      kerja += js;
      lama += dt;
      const n = deret.length;
      if (n < JENDELA && (n < MIN_BINGKAI || lama < JENDELA_MS)) return;
      const p75 = deret.sort((a, b) => a - b)[Math.floor(n * 0.75)];
      const terikatCpu = kerja / n > p75 * TERIKAT_CPU;
      deret = [];
      kerja = lama = 0;
      if (p75 > SENDAT) {
        lancarSejak = null;
        if (terikatCpu) return;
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

// Layar 120 sampai 240 Hz: selagi kamera diam dan hanya tokoh, burung, atau Izubot yang bergerak, cukup 60 sampai 90
// gambar per detik (layar 60, 75, dan 90 Hz tidak terpengaruh). Kamera yang bergerak selalu memakai laju penuh layarnya.
export const JEDA_TENANG = 10.5; // ms
export const perluGambarLagi = (ms, lalu, tenang) => !tenang || lalu == null || ms - lalu >= JEDA_TENANG;
