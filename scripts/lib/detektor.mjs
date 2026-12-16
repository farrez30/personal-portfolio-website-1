// Detektor anomali gulir dunia cerita (scripts/uji-gulir.mjs). Fungsi murni di atas catatan bingkai, jadi
// bisa dites di Node dengan data sintetis (tests/uji-gulir.test.mjs): tiap detektor diuji dengan kasus
// yang sengaja rusak, supaya "tidak ada temuan" berarti halamannya bersih, bukan alatnya buta.
//
// Bingkai (satu per render ke layar):
//   t ms (jam uji atau jam nyata), y gulir, a anchor yang dipasang halaman, tahap, silang 0..1, blend (kamera
//   sedang berpindah), p posisi kamera, l titik lihat, dir arah pandang, roll derajat, tri segitiga, kosong
//   (atribut data-kosong), op opasitas kanvas dunia, gb sidik 16x10 luminansi (0..255), lum rata-rata, sd simpangan,
//   kartu [[id, opasitas, x, y, w, h]] kartu teks yang tampak, pembuka (tirai pembuka masih ada), lewat (dunia sengaja
//   disembunyikan sesudah modul lab).

// Ambang yang berbeda per tahap: orbit bumi dan peta boleh berputar mengelilingi sasaran (tidak ada cakrawala yang harus
// rata), dan lorong lab menempel pada gulir satu lawan satu, jadi kamera bergerak cepat tanpa itu berarti potongan.
export const BATAS_TAHAP = { lab: { rel: 0.5, putar: 25 }, peta: { roll: 90 }, globe: { roll: 90 } };

export const BATAS = {
  sdKosong: 2, // simpangan luminansi kanvas (0..255) di bawah ini = bingkai kosong
  lompatLum: 38, // loncatan luminansi rata-rata antar bingkai 50 ms tanpa gerak kamera = kilatan
  putar: 10, // derajat per 50 ms tanpa blend = kamera melompat
  rel: 0.1, // geser kamera relatif jarak pandang per 50 ms tanpa blend
  roll: 4, // derajat gulingan kamera; cakrawala harus tetap rata
  rollLangkah: 3, // loncatan gulingan antar bingkai
  kartuOp: 0.4, // dua kartu tampak bila keduanya lebih pekat dari ini
  kartuTumpang: 0.12, // luas irisan / luas kartu yang lebih kecil
  segitigaMin: 0.55, // segitiga saat diam terhadap rujukan anchor yang sama
  jarakRujukan: 0.12, // posisi kamera saat diam terhadap rujukan, relatif jarak pandang
  gbRujukan: 14, // selisih rata-rata sidik saat diam terhadap rujukan (0..255)
  hitch: 250, // ms antar bingkai nyata: macet yang terlihat
  tirai: 1000, // tirai pembuka tidak boleh ada di bawah gulir ini (px)
  satuan: 50, // ms: laju kamera dinormalkan ke langkah sebesar ini
};

const sel = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const sudutAntara = (a, b) => (Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180) / Math.PI;

export function selisihSidik(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
  return s / a.length;
}

// Irisan dua kotak [x, y, w, h] dibagi luas yang lebih kecil.
export function tumpang(a, b) {
  const w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]);
  const h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / Math.max(1, Math.min(a[2] * a[3], b[2] * b[3]));
}

// frames: urut waktu. opsi.langkah = ms satu langkah jam uji (menormalkan laju kamera), opsi.nyata = jam nyata.
export function deteksi(frames, opsi = {}) {
  const B = { ...BATAS, ...(opsi.batas ?? {}) };
  const langkah = opsi.langkah ?? 50;
  const hasil = [];
  const catat = (jenis, f, detail) => hasil.push({ jenis, t: f.t, y: f.y, a: f.a, ...detail });
  let putarLalu = 0;
  let relLalu = 0;
  for (let k = 0; k < frames.length; k++) {
    const f = frames[k];
    const lalu = frames[k - 1];
    if (!f.kosong && f.sd < B.sdKosong && f.op > 0.5) catat("bingkai-kosong", f, { sd: +f.sd.toFixed(2), lum: +f.lum.toFixed(1) });
    // kanvas dunia memudar di babak yang punya dunia: layar tampak kosong atau "memuat"
    if (!f.kosong && !f.lewat && f.op < 0.5 && f.t > (opsi.mulaiNilai ?? 0)) catat("dunia-pudar", f, { op: +f.op.toFixed(2) });
    const Bf = { ...B, ...(BATAS_TAHAP[f.tahap] ?? {}), ...(opsi.batas ?? {}) };
    if (Math.abs(f.roll) > Bf.roll) catat("roll", f, { roll: +f.roll.toFixed(1) });
    if (f.pembuka && f.y > B.tirai) catat("tirai-pembuka", f, {});
    // kartu teks yang saling menimpa
    const kt = (f.kartu ?? []).filter((c) => c[1] >= B.kartuOp);
    for (let i = 0; i < kt.length; i++)
      for (let j = i + 1; j < kt.length; j++) {
        const r = tumpang(kt[i].slice(2), kt[j].slice(2));
        if (r > B.kartuTumpang) catat("kartu-tumpang", f, { kartu: [kt[i][0], kt[j][0]], irisan: +r.toFixed(2) });
      }
    if (!lalu) continue;
    const dt = Math.max(1, opsi.nyata ? f.t - lalu.t : langkah);
    // macet: sertakan yang baru muncul sejak bingkai sebelumnya (program shader dikompilasi, tekstur atau geometri diunggah),
    // supaya sebab macet terbaca dari data, bukan ditebak
    // dunia diam tidak digambar ulang, jadi jeda antar bingkai terekam bisa panjang tanpa macet: bila peramban melaporkan
    // bingkai animasi panjang (f.loaf), macet hanya dihitung bila salah satunya sedikitnya 80% ambang
    // laporan bingkai panjang tiba sesudah bingkai itu selesai, jadi bisa tercatat di bingkai terekam berikutnya
    // opsi.loaf: daftar [mulai, lama] laporan Long Animation Frame di jam bingkai. Laporan tiba beberapa bingkai sesudah
    // bingkainya, jadi dicocokkan lewat waktu: yang paling lama di antara laporan yang menumpang jeda ini.
    const loaf = Array.isArray(opsi.loaf)
      ? Math.max(0, ...opsi.loaf.filter(([m, d]) => m < f.t + 20 && m + d > lalu.t - 20).map(([, d]) => d))
      : f.loaf == null ? null : Math.max(f.loaf, frames[k + 1]?.loaf ?? 0);
    if (opsi.nyata && dt > B.hitch && (loaf == null || loaf >= B.hitch * 0.8)) catat("macet", f, { dt: Math.round(dt), loaf: loaf ?? undefined, ...(f.prog != null && lalu.prog != null ? { prog: f.prog - lalu.prog, tex: f.tex - lalu.tex, geo: f.geo - lalu.geo } : {}) });
    const skala = Bf.satuan / dt; // ke "per 50 ms" supaya ambang sama untuk langkah uji 50 sampai 150 ms dan jam nyata
    const gantiTahap = f.tahap !== lalu.tahap;
    if (gantiTahap) putarLalu = relLalu = 0;
    if (gantiTahap && !(f.silang > 0 || lalu.silang > 0) && !f.blend) catat("tahap-potong", f, { dari: lalu.tahap, ke: f.tahap });
    if (!gantiTahap) {
      const putar = sudutAntara(lalu.dir, f.dir) * skala;
      const jarak = Math.max(1e-3, (sel(lalu.p, lalu.l) + sel(f.p, f.l)) / 2);
      const rel = (sel(lalu.p, f.p) / jarak) * skala;
      const lihat = (sel(lalu.l, f.l) / jarak) * skala;
      // Potongan = lonjakan mendadak. Kamera yang sedang melaju cepat dan mulus (pindah bab 0,8 s, rantai gulir cepat 0,3 s)
      // melewati ambang mutlak tanpa potongan, jadi langkah baru dihitung potongan bila juga jauh melampaui langkah sebelumnya.
      const mendadak = putar > 2 * putarLalu + 2 || rel > 2 * relLalu + 0.02;
      if (!f.blend && (putar > Bf.putar || rel > Bf.rel) && mendadak) catat("kamera-lompat", f, { putar: +putar.toFixed(1), rel: +rel.toFixed(2) });
      else if (!f.blend && lihat > Bf.rel * 4) catat("kamera-lompat", f, { lihat: +lihat.toFixed(2) });
      putarLalu = putar;
      relLalu = rel;
      if (Math.abs(f.roll - lalu.roll) * skala > Bf.rollLangkah) catat("roll-lompat", f, { dari: +lalu.roll.toFixed(1), ke: +f.roll.toFixed(1) });
      // kilatan: luminansi melonjak padahal kamera nyaris diam dan tahap tidak sedang disilangkan
      if (!f.silang && !lalu.silang && Math.abs(f.lum - lalu.lum) > B.lompatLum && putar < 3 && rel < 0.03) catat("kilat", f, { dari: +lalu.lum.toFixed(1), ke: +f.lum.toFixed(1) });
    }
  }
  return hasil;
}

// Bingkai akhir sebuah skenario (kamera sudah diam) harus sama dengan rujukan: bingkai yang diperoleh dengan menggulir
// pelan langsung ke posisi itu. Memeriksa babak yang salah, benda atau tokoh yang hilang, dan kamera yang tersangkut.
export function bandingkanRujukan(akhir, rujukan, harapan, opsi = {}) {
  const B = { ...BATAS, ...(opsi.batas ?? {}) };
  const hasil = [];
  const catat = (jenis, detail) => hasil.push({ jenis, t: akhir.t, y: akhir.y, a: akhir.a, ...detail });
  if (akhir.a !== harapan) catat("babak-salah", { dipasang: akhir.a, seharusnya: harapan });
  // dunia sengaja disembunyikan sesudah modul lab (data-lewat): kamera dan gambar tidak dibandingkan
  if (!rujukan || akhir.lewat) return hasil;
  if (akhir.tahap !== rujukan.tahap) catat("babak-salah", { tahap: akhir.tahap, seharusnya: rujukan.tahap });
  else {
    const jarak = Math.max(1e-3, sel(rujukan.p, rujukan.l));
    const geser = sel(akhir.p, rujukan.p) / jarak;
    if (geser > B.jarakRujukan) catat("kamera-tersangkut", { geser: +geser.toFixed(2) });
  }
  if (akhir.tri < rujukan.tri * B.segitigaMin) catat("benda-hilang", { segitiga: akhir.tri, rujukan: rujukan.tri });
  const s = selisihSidik(akhir.gb, rujukan.gb);
  if (s > B.gbRujukan) catat("gambar-beda", { selisih: +s.toFixed(1) });
  return hasil;
}

// Ringkas per jenis: { jenis: jumlah }.
export const ringkas = (temuan) => temuan.reduce((o, x) => ((o[x.jenis] = (o[x.jenis] ?? 0) + 1), o), {});
