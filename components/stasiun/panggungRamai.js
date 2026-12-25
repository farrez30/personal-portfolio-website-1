// Keramaian kampus (9 Des 2026): tokoh tambahan per gedung di atas skenario dan sel awal PANGGUNG. Farrez: "tidak ada
// aktivitas yang kaya atau ramai ... sangat sepi". Tiap gedung mendapat pasangan yang berinteraksi (katalog "interaksi":
// salaman, tos, menunjukkan HP, mengobrol, tertawa), beberapa tokoh dengan benda kerja divisinya, dan satu pejalan.
// Letak setempat gedung (dicari scripts/susun-ramai.mjs: titik paling lega yang lolos tests/ramai-ukur.mjs) (x, z; sisi terbuka +z), di dalam inti isi naskah.js sudutGedung (|x| <= w/2 - 1,5, |z| <= d/2 - 1)
// supaya semuanya masuk bidikan. Entri sama bentuknya dengan `sel` PANGGUNG; `lintas` = pejalan bolak-balik di antara
// dua titik. Jangan impor modul isi/ di sini: lantai.js mengimpor berkas ini.
export const RAMAI = {
  dorongan: [
    { divisi: "interaksi", i: 6, x: -2.5, z: -2.3 },
    { divisi: "interaksi", i: 0, x: 1, z: -0.8 },
    { divisi: "interaksi", i: 5, x: -2, z: -0.3 },
    { divisi: "umum", i: 0, x: -1.25, z: 3.2 },
    { divisi: "umum", i: 5, x: 3.75, z: -0.8 },
    { divisi: "umum", i: 2, x: 2.5, z: 3.2 },
    { divisi: "umum", i: 4, x: -0.25, z: -2.3 },
    { divisi: "umum", i: 6, x: -3.25, z: 2.6, lintas: [[-3.25,2.6],[-0.75,2.6]] },
  ],
  "harga-diam": [
    { divisi: "interaksi", i: 6, x: 2.5, z: -0.05 },
    { divisi: "interaksi", i: 2, x: -2.25, z: 0.45 },
    { divisi: "interaksi", i: 0, x: -1.75, z: 3.2 },
    { divisi: "situs", i: 0, x: 0.25, z: -2.3 },
    { divisi: "umum", i: 0, x: -3.75, z: -1.55 },
    { divisi: "umum", i: 2, x: 2.5, z: -2.3 },
    { divisi: "umum", i: 6, x: -4, z: 2.4, lintas: [[-4,2.4],[-1.5,2.4]] },
  ],
  tarikan: [
    { divisi: "interaksi", i: 0, x: 0.75, z: 3 },
    { divisi: "interaksi", i: 6, x: 0.75, z: 3.75 },
    { divisi: "umum", i: 1, x: -3.5, z: -2.05 },
    { divisi: "umum", i: 2, x: -1.5, z: -2.05 },
    { divisi: "umum", i: 6, x: -4.5, z: 3.8, lintas: [[-4.5,3.8],[-2.0,3.8]] },
  ],
  biaya: [
    { divisi: "interaksi", i: 6, x: -3.25, z: -1.3 },
    { divisi: "interaksi", i: 1, x: 3, z: -2.05 },
    { divisi: "interaksi", i: 5, x: 0, z: -1.05 },
    { divisi: "konten", i: 2, x: -3.5, z: 3 },
    { divisi: "umum", i: 0, x: -1, z: 3.7 },
    { divisi: "umum", i: 1, x: 3.25, z: 0.2 },
    { divisi: "umum", i: 6, x: -4.5, z: 3.8, lintas: [[-4.5,3.8],[-2.0,3.8]] },
  ],
  kelangsungan: [
    { divisi: "interaksi", i: 6, x: -4.25, z: -1.3 },
    { divisi: "interaksi", i: 0, x: 4.4, z: -0.3 },
    { divisi: "interaksi", i: 2, x: -0.75, z: -0.05 },
    { divisi: "erp", i: 3, x: -5, z: 2.2 },
    { divisi: "umum", i: 0, x: 3.5, z: 2.95 },
    { divisi: "umum", i: 2, x: 5.75, z: 3.2 },
    { divisi: "umum", i: 6, x: 2.25, z: 4.3, lintas: [[2.25,4.3],[4.75,4.3]] },
  ],
  data: [
    { divisi: "interaksi", i: 6, x: 2.5, z: -0.05 },
    { divisi: "interaksi", i: 2, x: -1.25, z: 0.95 },
    { divisi: "interaksi", i: 3, x: 1, z: 2.95 },
    { divisi: "ops", i: 5, x: 3.5, z: 3.25 },
    { divisi: "umum", i: 0, x: 1.75, z: -2.05 },
    { divisi: "umum", i: 2, x: -4.5, z: 0.7 },
    { divisi: "umum", i: 3, x: 2.75, z: 1.7 },
  ],
  kebiasaan: [
    { divisi: "interaksi", i: 6, x: -3.5, z: -1.8 },
    { divisi: "interaksi", i: 0, x: 1.5, z: -2.05 },
    { divisi: "interaksi", i: 5, x: 4.5, z: -1.3 },
    { divisi: "umum", i: 2, x: -3.5, z: 2.7 },
    { divisi: "umum", i: 0, x: -1, z: 2.95 },
    { divisi: "umum", i: 5, x: -1.75, z: 0.2 },
    { divisi: "umum", i: 6, x: -4.25, z: 3.3, lintas: [[-4.25,3.3],[-1.75,3.3]] },
  ],
};
