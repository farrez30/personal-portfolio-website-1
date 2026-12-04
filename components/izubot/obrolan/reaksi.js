// Reaksi Izubot terhadap obrolan: peristiwa chat menjadi daftar perintah mesin gerak [jeda detik, nama], nama berupa
// aktivitas (aktivitas.js), ekspresi (gambar.js), atau aksi (pegas.js: hop, wave, salto, tunjukKiri, tunjukAtas).
// Murni dan berbenih supaya bisa dites; Izubot.jsx yang menjalankannya lewat gerak.ke().

const EMOSI = { senang: "senang", bingung: "bingung", bangga: "bangga", kagum: "kagum", sedih: "sedih", netral: null, malu: "malu", tertawa: "tertawa" };
const GERAK_EMOSI = { senang: ["hop", null, null], bangga: ["salto", null, null, null], kagum: [null], tertawa: ["hop", null], bingung: ["garuk", "bahu"], sedih: [null] };

export const pilih = (daftar, rnd) => daftar[Math.floor(rnd() * daftar.length) % daftar.length];

export function reaksi(peristiwa, rnd = Math.random) {
  switch (peristiwa.jenis) {
    case "buka":
      return [[0, pilih(["wave", "hop"], rnd)], [0.1, "senang"]];
    case "mengetik":
      return [[0, "dengar"]];
    case "memuat":
      return [[0, pilih(["pikir", "proses", "garuk"], rnd)], [0.05, "memuat"]];
    case "suasana": {
      const e = EMOSI[peristiwa.s];
      const g = GERAK_EMOSI[peristiwa.s] ? pilih(GERAK_EMOSI[peristiwa.s], rnd) : null;
      return [...(g ? [[0, g]] : []), ...(e ? [[g ? 0.25 : 0, e]] : [])];
    }
    case "aksi":
      return [[0, peristiwa.arah === "atas" ? "tunjukAtas" : "tunjukKiri"]];
    case "galat":
      if (peristiwa.kode === "plafon") return [[0, "tidurMenguap"], [0.1, "ngantuk"]];
      if (peristiwa.kode === "sibuk") return [[0, "jam"], [0.1, "cemas"]];
      if (peristiwa.kode === "batas") return [[0, "menguap"]];
      if (peristiwa.kode === "laju") return [[0, "ketukKaki"], [0.1, "cemas"]];
      return [[0, pilih(["garuk", "bahu"], rnd)], [0.05, "galat"]];
    case "jempol":
      return peristiwa.nilai > 0 ? [[0, "hop"], [0.2, "cinta"]] : [[0, "sedih"]];
    case "kenal":
      return [[0, "wave"], [0.1, "senang"]];
    case "diam":
      // reaksi acak saat obrolan terbuka tapi sepi: membaca ulang, iseng, atau melirik ke halaman
      return [[0, pilih(["baca", "yoyo", "ketukKaki", "gelembung", "teropong", "kopi", "pong", "kapur"], rnd)], ...(rnd() < 0.4 ? [[0.3, pilih(["bosan", "kedip", "jahil"], rnd)]] : [])];
    default:
      return [];
  }
}

// Jeda acak (detik) sebelum reaksi diam berikutnya: jarang, supaya tidak mengganggu orang yang sedang membaca.
export const jedaDiam = (rnd = Math.random) => 22 + rnd() * 26;
