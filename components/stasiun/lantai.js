// Lantai kantor cerita v5 sebagai data: daftar bentuk dasar (kotak, silinder, bola, kapsul, torus,
// bidang layar) lengkap dengan matriks dunia dan warnanya. Tanpa three.js, supaya tata letak dan
// pose kamera bisa dites di Node (tests/stasiun-lantai.test.mjs); dunia.js mengubahnya jadi
// beberapa mesh gabungan, bukan satu mesh per benda, karena anggaran HP 100 draw call
// (docs/look-dev/cerita-v5.md). Isi tiap meja dipindah dari previs (desain/cerita-v5/previs/
// previs.html, mode ?dunia=penuh&tx=campur), angka dan warnanya sama.
//
// Satuan meter. Lantai 40 x 8 m berpusat di (0, 0, 0), lantai di y = 0. Baris belakang z = -3,2,
// baris depan z = 1,7 diputar 180 derajat (menghadap dinding belakang dari sisi jendela).
// Fasad kaca di z = 4, dinding belakang di z = -4. Zona (ADR 0038): area kerja di barat dengan meja
// pengisi di sela meja babak, lounge dan ruang server di tengah, pintu kaca geser ke teras di x = 7,
// resepsionis dan meja kebiasaan di dekat pintu, ruang rapat kaca dan pantry di ujung timur.


// Warna pastel (lembar look-dev, PALET previs sesudah dipetakan dari clay).
import { RAMAI } from "./panggungRamai.js";

export const W = {
  kertas: 0xf6efe3,
  gelap: 0x4b4a5c,
  dinding: 0xeadfca,
  kayu: 0xf2d49b,
  biru: 0xa9c4ec,
  hijau: 0xb9dcb0,
  putih: 0xfffaf0,
  kuning: 0xf6c76b,
  ungu: 0xcdb8e8,
  kulit: 0xf2b8a0,
  abu: 0x9a93a8,
  pasir: 0xd8cdbb,
  merah: 0xe3695d,
  nota: 0xb8322a,
  amber: 0xf1ba6a,
  mati: 0x3d3a4a,
  pilar: 0xe6ddcc,
  // karpet dan lantai kayu per zona (dikalikan tekstur ubin di adegan.js)
  karpetDasar: 0xeadfc8,
  karpetKerja: 0xc9d6e6,
  karpetRapat: 0xdcd0ea,
  karpetLounge: 0xc8dcc0,
  karpetServer: 0xd5d5dc,
  karpetKeset: 0x6d6878,
  karpetCatur: 0xb9b3a8,
  kayuLantai: 0xe9cf9e,
  sage: 0xd5e3cc,
  pink: 0xf2b6c1,
};

// ---- Matriks 4x4 kolom-mayor (urutan yang sama dengan Matrix4.fromArray three.js) ------------
const identitas = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
export function kali(a, b) {
  const r = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let rw = 0; rw < 4; rw++) for (let k = 0; k < 4; k++) r[c * 4 + rw] += a[k * 4 + rw] * b[c * 4 + k];
  return r;
}
// Posisi, rotasi Euler XYZ (seperti Object3D.rotation), skala.
export function susun(pos = [0, 0, 0], rot = [0, 0, 0], skala = [1, 1, 1]) {
  const [a, b, c] = rot;
  const [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
  // R = Rx * Ry * Rz (makeRotationFromEuler, urutan XYZ)
  const r = [
    cb * cc, ca * sc + sa * sb * cc, sa * sc - ca * sb * cc,
    -cb * sc, ca * cc - sa * sb * sc, sa * cc + ca * sb * sc,
    sb, -sa * cb, ca * cb,
  ];
  const [x, y, z] = skala;
  return [r[0] * x, r[1] * x, r[2] * x, 0, r[3] * y, r[4] * y, r[5] * y, 0, r[6] * z, r[7] * z, r[8] * z, 0, pos[0], pos[1], pos[2], 1];
}
export function terapkan(m, [x, y, z]) {
  return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
}
// Matriks benda yang sumbu +z-nya menghadap titik `ke` (Object3D.lookAt untuk benda bukan kamera).
function hadap(pos, ke) {
  const z = norm(sub(ke, pos));
  let x = silang([0, 1, 0], z);
  if (Math.hypot(...x) < 1e-6) x = [1, 0, 0];
  x = norm(x);
  const y = silang(z, x);
  return [...x, 0, ...y, 0, ...z, 0, ...pos, 1];
}
const sub = (a, b) => a.map((v, i) => v - b[i]);
const tambah = (a, b) => a.map((v, i) => v + b[i]);
const skalar = (a, k) => a.map((v) => v * k);
const norm = (a) => skalar(a, 1 / (Math.hypot(...a) || 1));
const silang = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp3 = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);

// ---- Penyusun --------------------------------------------------------------------------------
// Satu benda: { bentuk, ukuran, m (matriks dunia), warna, bahan, ... }. `bahan`:
//   toon   - MeshToonMaterial warna rata, ikut bayangan dan garis tinta (bawaan)
//   layar  - gambar layar menyala (MeshBasicMaterial dari atlas), ikut garis tinta
//   kertas - lembar kertas bergambar (toon dari atlas), ikut garis tinta
//   lampu  - titik lampu menyala, warna rata tanpa bayangan
//   label  - tulisan di dunia, tanpa garis tinta
//   kaca   - dinding kaca tembus, tanpa garis tinta dan tanpa bayangan
// Bentuk keras berbevel (riset-bentuk-prop.md): `bevel` = radius dalam meter, dipakai RoundedBox.
function penyusun() {
  const benda = [];
  const simpul = (m, zona) => ({ m, zona });
  const akar = simpul(identitas());
  // Kelompok = satu benda utuh (kursi, orang, laptop): bagian-bagiannya boleh bersinggungan, tapi
  // kelompok lain tidak boleh menembusnya (tests/stasiun-ukuran.test.mjs).
  let aktif = null;
  let nomor = 0;
  const kelompok = (nama, isi) => {
    const lama = aktif;
    aktif = `${nama}#${++nomor}`;
    try {
      return isi(aktif);
    } finally {
      aktif = lama;
    }
  };
  // Zona = gedung tempat benda berada (adegan.js menggabung mesh per zona, supaya gedung yang tidak
  // tampak bisa disembunyikan): b.zona() memaksa, kalau tidak ikut grup induknya, selain itu "kampus".
  let zonaPaksa = null;
  const zona = (nama, isi) => {
    const lama = zonaPaksa;
    zonaPaksa = nama;
    try {
      return isi();
    } finally {
      zonaPaksa = lama;
    }
  };
  const zonaDari = (par) => zonaPaksa ?? par?.zona ?? "kampus";
  const tambahkan = (par, data, pos, rot, skala) => {
    const m = kali(par.m, susun(pos, rot, skala));
    const o = { ...data, m, zona: zonaDari(par), ...(aktif ? { kel: aktif } : {}) };
    benda.push(o);
    return o;
  };
  const grup = (par, pos, rot, skala, nama) => simpul(kali(par.m, susun(pos, rot, skala)), nama ?? par.zona);
  // Benda keras: bevel 10% sisi terpendek, hanya bila sisi itu cukup tebal untuk terlihat (2 cm).
  const bevel = (w, h, d) => {
    const s = Math.min(w, h, d);
    return s >= 0.02 ? +(s * 0.1).toFixed(4) : 0;
  };
  const tokoh = [];
  return {
    benda,
    tokoh,
    zonaDari,
    akar,
    grup,
    kelompok,
    zona,
    kotak: (w, h, d, warna, x = 0, y = 0, z = 0, par = akar, rot, o = {}) =>
      tambahkan(par, { bentuk: "kotak", ukuran: [w, h, d], warna, bevel: o.bevel ?? bevel(w, h, d), bayang: o.bayang ?? true, bahan: o.bahan ?? "toon", ...(o.isi ? { isi: o.isi } : {}) }, [x, y, z], rot),
    silinder: (r, h, warna, x = 0, y = 0, z = 0, par = akar, rot, o = {}) =>
      tambahkan(par, { bentuk: "silinder", ukuran: [r, h], warna, bayang: o.bayang ?? true, bahan: o.bahan ?? "toon" }, [x, y, z], rot),
    bola: (r, warna, x = 0, y = 0, z = 0, par = akar, o = {}) =>
      tambahkan(par, { bentuk: o.ikosa ? "ikosa" : "bola", ukuran: [r], warna, bayang: o.bayang ?? true, bahan: o.bahan ?? "toon" }, [x, y, z]),
    kapsul: (r, pjg, warna, x = 0, y = 0, z = 0, par = akar, rot, o = {}) => tambahkan(par, { bentuk: "kapsul", ukuran: [r, pjg], warna, bayang: true, bahan: "toon", ...(o.rendah ? { rendah: true } : {}) }, [x, y, z], rot),
    // Kapsul dari titik a ke titik b (koordinat induk): lengan dan kaki yang menekuk. Segmen rendah,
    // karena dua puluh lebih orang memakainya (anggaran segitiga di lembar look-dev).
    ruas: (a, c, r, warna, par = akar) => {
      const d = sub(c, a);
      const pjg = Math.hypot(...d);
      const y = norm(d);
      let x = silang(y, [0, 0, 1]);
      if (Math.hypot(...x) < 1e-6) x = [1, 0, 0];
      x = norm(x);
      const z = silang(x, y);
      const m = [...x, 0, ...y, 0, ...z, 0, ...lerp3(a, c, 0.5), 1];
      return tambahkan({ m: kali(par.m, m), zona: par.zona }, { bentuk: "kapsul", ukuran: [r, pjg], warna, bayang: true, bahan: "toon", rendah: true }, [0, 0, 0]);
    },
    torus: (r, tabung, warna, x = 0, y = 0, z = 0, par = akar, rot) => tambahkan(par, { bentuk: "torus", ukuran: [r, tabung], warna, bayang: true, bahan: "toon" }, [x, y, z], rot),
    // Bidang bergambar dari atlas: `isi` = kunci gambar (dunia.js menggambar atlasnya).
    bidang: (w, h, isi, bahan, x = 0, y = 0, z = 0, par = akar, rot) => tambahkan(par, { bentuk: "bidang", ukuran: [w, h], isi, bahan, bayang: bahan === "kertas", warna: 0xffffff }, [x, y, z], rot),
    // Karpet atau lantai kayu datar: kotak lantai [x0, x1] x [z0, z1], warna zona. Ubinnya dari tekstur
    // berulang (adegan.js menskalakan UV menurut ukuran), jadi satu bahan untuk semua zona.
    karpet: (x0, x1, z0, z1, warna, y = 0.007, bahan = "karpet") =>
      tambahkan(akar, { bentuk: "bidang", ukuran: [x1 - x0, z1 - z0], isi: bahan, bahan, bayang: false, warna }, [(x0 + x1) / 2, y, (z0 + z1) / 2], [-Math.PI / 2, 0, 0]),
    tabung: (titik, r, warna, par = akar) => tambahkan(par, { bentuk: "tabung", titik, ukuran: [r], warna, bayang: true, bahan: "toon" }, [0, 0, 0]),
    // Pita: permukaan menerus dari lajur pasangan titik tepi (koordinat dunia), mis. air dan tepian kanal. Segi empat
    // berdekatan berbagi simpul, jadi tidak ada sudut kotak yang menjorok atau tumpang tindih sebidang di belokan
    // (kotak yang diputar per segmen meninggalkan titik dan garis tinta di air, adegan.js geometri "pita").
    // lajur: [{ titik: [[kiri, kanan], ...], hadap: [x, y, z] }], hadap = arah sisi depan.
    pita: (lajur, warna, o = {}) =>
      tambahkan(akar, { bentuk: "pita", lajur, titik: lajur.flatMap((l) => l.titik.flat()), ukuran: [1, 1], warna, bayang: o.bayang ?? false, bahan: o.bahan ?? "toon", ...(o.isi ? { isi: o.isi } : {}) }, [0, 0, 0]),
    tempel: (data, m) => {
      benda.push({ ...data, m, zona: zonaDari(null), ...(aktif ? { kel: aktif } : {}) });
    },
  };
}

// ---- Benda berulang (dari previs) --------------------------------------------------------------
function perabot(b) {
  const meja = (par, w = 1.6, d = 0.75) =>
    b.kelompok("meja", () => {
      b.kotak(w, 0.04, d, W.kayu, 0, 0.73, 0, par, undefined, { bevel: 0.008 });
      // kaki 4 cm tanpa bevel: bevelnya 4 mm, tak terlihat, tapi 300 segitiga per kaki
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.kotak(0.04, 0.71, 0.04, W.gelap, x * (w / 2 - 0.05), 0.355, z * (d / 2 - 0.05), par, undefined, { bevel: 0 });
    });
  // Map ditumpuk sedikit miring (riset bentuk: hindari garis sejajar sempurna).
  const tumpukanMap = (par, x, z, n = 9) => {
    for (let i = 0; i < n; i++) b.kotak(0.32, 0.028, 0.24, i % 3 ? W.biru : W.hijau, x + Math.sin(i * 7) * 0.012, 0.765 + i * 0.03, z + Math.cos(i * 5) * 0.012, par, [0, Math.sin(i * 3) * 0.08, 0], { bevel: 0.003 });
  };
  // Kartu merah yang terbang dari meja 1 ke meja 2 (perpindahan "ikut", ADR 0039). Nama `nota`
  // dipertahankan dari naskah lama karena jalur dan tes memakainya. `piringX` = sumbu x permukaan
  // tempat kartu: jalur terbang meninggalkannya dan mendarat lurus di sumbu z setempat dulu.
  const nota = (par, x, y, z, ry = 0) => {
    const o = b.kelompok("nota", () => b.kotak(0.12, 0.004, 0.075, W.nota, x, y, z, par, [0, ry, 0]));
    o.piringX = par.m.slice(0, 3);
    return o;
  };
  // HP di dudukan meja, layar menghadap +z setempat.
  const hpBerdiri = (par, x, z, ry, isi) => {
    const g = b.grup(par, [x, 0.75, z], [0, ry, 0]);
    b.kotak(0.1, 0.012, 0.08, W.gelap, 0, 0.006, 0, g);
    const hp = b.grup(g, [0, 0.1, -0.01], [-0.25, 0, 0]);
    b.kelompok("hp", () => {
      b.kotak(0.078, 0.162, 0.008, W.gelap, 0, 0, 0, hp, undefined, { bevel: 0.003 });
      b.bidang(0.07, 0.15, isi, "layar", 0, 0, 0.0045, hp);
    });
  };
  const monitor = (par, x, z, isi, w = 0.56, h = 0.33, ry = 0) =>
    b.kelompok("monitor", () => {
    const g = b.grup(par, [x, 0.75, z], [0, ry, 0]);
    b.kotak(0.18, 0.012, 0.14, W.gelap, 0, 0.006, 0, g, undefined, { bevel: 0 });
    b.kotak(0.03, 0.16, 0.03, W.gelap, 0, 0.09, -0.02, g, undefined, { bevel: 0 });
    b.kotak(w + 0.02, h + 0.02, 0.02, W.gelap, 0, 0.17 + h / 2, -0.03, g, undefined, { bevel: 0.004 });
    b.bidang(w, h, isi, "layar", 0, 0.17 + h / 2, -0.019, g);
    });
  // Orang tidak lagi digambar sebagai kapsul: tiap pemanggilan hanya mencatat letak dan pose (b.tokoh), lalu
  // susunLantai() menaruhnya di benda.tokoh dan isi/isiHidup.js menggantinya dengan tokoh 2D dari previs
  // (putaran 16, gaya B). Letak: telapak di lantai (y = 0 setempat, tinggi sekitar 1,72 m), menghadap -z
  // setempat; `duduk` = z pusat dudukan kursinya (dudukan 0,485 m, docs/decisions/0031). `o.pose`:
  //   duduk: "ketik" (tangan di meja), "diam" (tangan di paha)
  //   berdiri: "diam", "bicara", "laptop" (membawa laptop terbuka), "papan" (menunjuk ke depan), "gelas"
  // `o.hadap` memutar orangnya di tempat (radian, sumbu y).
  const orang = (par, x, z, duduk = false, warna = W.putih, o = {}) => {
    const m = kali(par.m, susun([x, 0, z], [0, o.hadap ?? 0, 0]));
    b.tokoh.push({ zona: b.zonaDari(par), m, duduk, warna, pose: o.pose ?? (duduk ? "ketik" : "diam") });
  };
  const kursi = (par, x, z, ry = 0) =>
    b.kelompok("kursi", () => {
      const g = b.grup(par, [x, 0, z], [0, ry, 0]);
      b.kotak(0.46, 0.05, 0.46, W.gelap, 0, 0.46, 0, g);
      b.kotak(0.46, 0.5, 0.05, W.gelap, 0, 0.73, 0.21, g, undefined, { bevel: 0 });
      b.silinder(0.025, 0.41, W.gelap, 0, 0.235, 0, g);
      // kaki bintang lima jari di lantai
      for (let i = 0; i < 5; i++) {
        const a = (i * 2 * Math.PI) / 5;
        b.kotak(0.04, 0.03, 0.26, W.gelap, Math.sin(a) * 0.13, 0.015, Math.cos(a) * 0.13, g, [0, a, 0], { bevel: 0 });
      }
    });
  // Tanaman: "besar" (pot dan tajuk bulat), "lidah" (lidah mertua: daun tegak ramping), "semak" (tiga
  // tajuk kecil, untuk sudut sempit).
  const tanaman = (par, x, z, jenis = "besar") =>
    b.kelompok("tanaman", () => {
      if (jenis === "lidah") {
        b.silinder(0.16, 0.36, W.putih, x, 0.18, z, par);
        for (let i = 0; i < 6; i++) {
          const t = 0.55 + ((i * 37) % 5) * 0.08;
          b.kotak(0.05, t, 0.018, W.hijau, x + Math.sin(i * 2.4) * 0.07, 0.36 + t / 2, z + Math.cos(i * 2.4) * 0.07, par, [Math.sin(i) * 0.12, i * 1.1, Math.cos(i * 3) * 0.1], { bevel: 0 });
        }
        return;
      }
      if (jenis === "semak") {
        b.silinder(0.22, 0.38, W.pasir, x, 0.19, z, par);
        for (const [dx, dz, r] of [[-0.08, 0.04, 0.2], [0.09, -0.03, 0.18], [0, 0.02, 0.22]]) b.bola(r, W.hijau, x + dx, 0.38 + r * 0.8, z + dz, par, { ikosa: true });
        return;
      }
      b.silinder(0.2, 0.45, W.kulit, x, 0.225, z, par);
      b.bola(0.4, W.hijau, x, 0.85, z, par, { ikosa: true });
    });
  // Barang kecil di meja: laptop terbuka, gelas, catatan tempel, wadah pena, kertas, pot kecil.
  // Alas setinggi permukaan meja (`y`), di koordinat `par`.
  // Laptop terbuka dengan layar bergambar dari atlas.
  const laptopLayar = (par, x, y, z, ry, isi) =>
    b.kelompok("laptop", () => {
      const g = b.grup(par, [x, y, z], [0, ry, 0]);
      b.kotak(0.32, 0.016, 0.22, W.abu, 0, 0.008, 0, g, undefined, { bevel: 0 });
      const tutup = b.grup(g, [0, 0.115, -0.13], [-0.22, 0, 0]);
      b.kotak(0.32, 0.21, 0.01, W.gelap, 0, 0, 0, tutup, undefined, { bevel: 0 });
      b.bidang(0.3, 0.19, isi, "layar", 0, 0, 0.0055, tutup);
    });
  const laptop = (par, x, y, z, ry = 0) =>
    b.kelompok("laptop", () => {
      const g = b.grup(par, [x, y, z], [0, ry, 0]);
      b.kotak(0.32, 0.016, 0.22, W.abu, 0, 0.008, 0, g, undefined, { bevel: 0 });
      b.kotak(0.32, 0.21, 0.01, W.gelap, 0, 0.115, -0.13, g, [-0.22, 0, 0], { bevel: 0 });
    });
  const gelas = (par, x, y, z, warna = W.putih) =>
    b.kelompok("gelas", () => {
      b.silinder(0.04, 0.09, warna, x, y + 0.045, z, par);
      b.torus(0.022, 0.007, warna, x + 0.052, y + 0.05, z, par);
    });
  const catatan = (par, x, y, z, warna = W.kuning, ry = 0) => b.kelompok("catatan", () => b.kotak(0.07, 0.003, 0.07, warna, x, y + 0.0015, z, par, [0, ry, 0], { bevel: 0 }));
  const pena = (par, x, y, z) =>
    b.kelompok("pena", () => {
      b.silinder(0.035, 0.1, W.gelap, x, y + 0.05, z, par);
      for (const [dx, w] of [[-0.01, W.merah], [0.012, W.biru]]) b.kotak(0.008, 0.06, 0.008, w, x + dx, y + 0.1 + 0.03, z, par, undefined, { bevel: 0 });
    });
  const kertas = (par, x, y, z, ry = 0) => b.kelompok("kertas", () => b.kotak(0.21, 0.006, 0.297, W.putih, x, y + 0.003, z, par, [0, ry, 0], { bevel: 0 }));
  const potKecil = (par, x, y, z) =>
    b.kelompok("pot-kecil", () => {
      b.silinder(0.05, 0.08, W.pasir, x, y + 0.04, z, par);
      b.bola(0.07, W.hijau, x, y + 0.08 + 0.05, z, par, { ikosa: true });
    });
  // Kabel dari tepi belakang meja turun ke lantai.
  const kabel = (par, x, z, tinggi = 0.73) => b.kelompok("kabel", () => b.kotak(0.012, tinggi, 0.012, W.gelap, x, tinggi / 2, z, par, undefined, { bevel: 0 }));
  // Meja kerja pengisi 1,4 x 0,7 m (Arcedior: 140 x 70 standar) dengan orang mengetik, kursi beroda,
  // layar atau laptop, gelas, dan catatan. Menghadap -z setempat seperti meja babak.
  const mejaKerja = (par, x, z, ry, o = {}) => {
    const g = b.grup(par, [x, 0, z], [0, ry, 0]);
    meja(g, 1.4, 0.7);
    if (o.layar) {
      monitor(g, 0.1, -0.18, o.layar, 0.5, 0.3, o.miring ?? 0.1);
      laptop(g, -0.45, 0.75, -0.1, 0.3);
    } else laptop(g, 0.05, 0.75, -0.12, 0);
    gelas(g, 0.45, 0.75, 0.05, o.gelas ?? W.putih);
    catatan(g, -0.55, 0.75, 0.22, o.catatan ?? W.kuning, 0.2);
    if (o.pena) pena(g, 0.6, 0.75, 0.18);
    if (o.pot) potKecil(g, 0.62, 0.75, -0.25);
    if (o.kertas) kertas(g, 0.38, 0.75, -0.2, -0.3);
    kabel(g, 0.1, -0.375);
    if (o.kosong) {
      kursi(g, 0.2, 0.62, 0.4);
      return g;
    }
    kursi(g, 0, 0.62);
    orang(g, 0, 0.62, true, o.baju ?? W.biru, { pose: "ketik" });
    return g;
  };
  // Rak buku setinggi `h` dengan papan rak dan buku berwarna (lebar dan tinggi berselang, tidak ada dua
  // rak yang sama). Punggung rak di -z setempat.
  const rak = (par, x, z, ry = 0, w = 0.9, h = 1.8, benih = 1) =>
    b.kelompok("rak", () => {
      const g = b.grup(par, [x, 0, z], [0, ry, 0]);
      const d = 0.32;
      for (const sx of [-1, 1]) b.kotak(0.03, h, d, W.kayu, sx * (w / 2 - 0.015), h / 2, 0, g, undefined, { bevel: 0 });
      b.kotak(w, h, 0.015, W.kayu, 0, h / 2, -d / 2 + 0.0075, g, undefined, { bevel: 0 });
      const tingkat = Math.round(h / 0.42);
      const warna = [W.biru, W.merah, W.hijau, W.kuning, W.ungu, W.putih, W.gelap, W.pink];
      for (let i = 0; i <= tingkat; i++) {
        const y = (i * (h - 0.03)) / tingkat;
        b.kotak(w - 0.06, 0.03, d - 0.02, W.kayu, 0, y + 0.015, 0, g, undefined, { bevel: 0 });
        if (i === tingkat) break;
        let bx = -w / 2 + 0.05;
        for (let k = 0; k < 40; k++) {
          const n = (benih * 31 + i * 17 + k * 7) % 11;
          const bw = 0.025 + (n % 4) * 0.008;
          const bh = 0.2 + (n % 5) * 0.025;
          if (bx + bw > w / 2 - 0.05 - (i % 2 ? 0.12 : 0)) break;
          if ((n + i) % 9 !== 0) b.kotak(bw, bh, 0.21, warna[(n + i + benih) % warna.length], bx + bw / 2, y + 0.03 + bh / 2, 0.02, g, undefined, { bevel: 0 });
          bx += bw + 0.003;
        }
      }
    });
  // Lampu gantung: kabel dari plafon (yang sengaja tidak digambar), kap, dan bola lampu menyala.
  // Tidak dipakai di kampus sejak gedung tidak beratap (lampu gantung tanpa langit-langit melayang).
  const lampuGantung = (par, x, z, y = 2.15) =>
    b.kelompok("lampu-gantung", () => {
      const atas = LANTAI.tinggi;
      b.kotak(0.01, atas - y - 0.07, 0.01, W.gelap, x, (atas + y + 0.07) / 2, z, par, undefined, { bevel: 0, bayang: false });
      b.silinder(0.17, 0.14, W.kuning, x, y, z, par);
      b.bola(0.055, W.amber, x, y - 0.1, z, par, { bahan: "lampu", bayang: false });
    });
  // Papan tulis di dinding (muka papan menghadap +z setempat), coretan spidol, grafik, rak spidol.
  const papanTulis = (par, x, y, z, w = 1.6, h = 1.0, ry = 0, benih = 0) =>
    b.kelompok("papan-tulis", () => {
      const g = b.grup(par, [x, y, z], [0, ry, 0]);
      b.kotak(w, h, 0.02, W.putih, 0, 0, 0.01, g, undefined, { bevel: 0 });
      for (const [px, py, pw, ph] of [[0, h / 2, w + 0.04, 0.03], [0, -h / 2, w + 0.04, 0.03], [-w / 2, 0, 0.03, h], [w / 2, 0, 0.03, h]]) b.kotak(pw, ph, 0.03, W.abu, px, py, 0.015, g, undefined, { bevel: 0 });
      const coret = [W.biru, W.merah, W.gelap, W.hijau];
      for (let i = 0; i < 6; i++) {
        const n = (benih + i * 3) % 7;
        const pj = 0.18 + n * 0.06;
        b.kotak(pj, 0.012, 0.002, coret[(i + benih) % 4], -w / 2 + 0.15 + pj / 2 + (i % 2) * 0.1, h / 2 - 0.15 - i * 0.12, 0.021, g, undefined, { bevel: 0 });
      }
      for (let i = 0; i < 4; i++) {
        const t = 0.08 + ((benih + i * 5) % 4) * 0.06;
        b.kotak(0.06, t, 0.002, W.amber, w / 2 - 0.42 + i * 0.09, -h / 2 + 0.12 + t / 2, 0.021, g, undefined, { bevel: 0 });
      }
      b.kotak(w * 0.6, 0.025, 0.06, W.abu, 0, -h / 2 - 0.03, 0.03, g, undefined, { bevel: 0 });
    });
  // Poster berbingkai di dinding: bidang warna dengan bentuk sederhana, tiap poster beda
  // (Two Point Campus: poster yang sama berulang terasa murah).
  const poster = (par, x, y, z, w, h, latar, isi, ry = 0) =>
    b.kelompok("poster", () => {
      const g = b.grup(par, [x, y, z], [0, ry, 0]);
      b.kotak(w + 0.04, h + 0.04, 0.02, W.gelap, 0, 0, 0.01, g, undefined, { bevel: 0 });
      b.kotak(w, h, 0.004, latar, 0, 0, 0.022, g, undefined, { bevel: 0 });
      isi.forEach(([px, py, pw, ph, w2]) => b.kotak(pw * w, ph * h, 0.003, w2, (px - 0.5) * w, (py - 0.5) * h, 0.0255, g, undefined, { bevel: 0 }));
    });
  // Sofa: dudukan setinggi kursi (0,485 m, supaya orang duduk memakai ukuran yang sama), sandaran di
  // +z setempat, sandaran tangan di kedua ujung. Orang duduk di z = +0,05 setempat.
  const sofa = (par, x, z, ry, w = 1.8, warna = W.sage) =>
    b.kelompok("sofa", () => {
      const g = b.grup(par, [x, 0, z], [0, ry, 0]);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.kotak(0.05, 0.065, 0.05, W.gelap, sx * (w / 2 - 0.25), 0.0325, sz * 0.2 + 0.03, g, undefined, { bevel: 0 });
      b.kotak(w - 0.3, 0.42, 0.55, warna, 0, 0.065 + 0.21, 0.025, g, undefined, { bevel: 0.05 });
      b.kotak(w - 0.3, 0.48, 0.2, warna, 0, 0.485 + 0.24, 0.3, g, undefined, { bevel: 0.05 });
      for (const sx of [-1, 1]) b.kotak(0.15, 0.685, 0.8, warna, sx * (w / 2 - 0.075), 0.3425, 0.05, g, undefined, { bevel: 0.04 });
    });
  return { meja, tumpukanMap, nota, hpBerdiri, laptopLayar, monitor, orang, kursi, tanaman, laptop, gelas, catatan, pena, kertas, potKecil, kabel, mejaKerja, rak, lampuGantung, papanTulis, poster, sofa };
}

// ---- Kampus studio (ADR 0040, alun-alun ADR 0073) --------------------------------------------
// Tujuh gedung satu lantai mengelilingi alun-alun berair mancur, semuanya membuka ke pusat (denah A, disetujui Farrez
// 26 Des 2026). Tiap gedung di teras sektornya sendiri yang makin tinggi searah urutan bab: alat personal di 0 m, lab IoT
// di 5,2 m, jadi gulir terasa naik "dari satu orang sampai satu perusahaan". Sisi selatan dibiarkan terbuka untuk gerbang
// dan kanal. Gedung tidak beratap: isinya terlihat dari alun-alun dan dari udara (maket terpotong, lihat POTONG).
// Atas podium di y = 0, sisinya turun ke trotoar di -2,2. Satuan meter. Koordinat setempat gedung: pusat lantai di
// (0, 0, 0), dinding belakang di -z, sisi terbuka di +z. `ry` memutar +z setempat ke arah air mancur. `h` = tinggi teras.
export const PODIUM = { x0: -26, x1: 51, z0: -48.5, z1: 10, tebal: 2.2 };
// Alun-alun: pusat air mancur, jari-jari lingkaran gedung, perkerasan, dan batas dalam dan luar teras. Sudut dalam
// derajat dari selatan (+z), positif ke timur.
export const ALUN = { x: 12, z: -16, r: 27, batu: 14, dalam: 19, luar: 32.5, sela: 38 };
export const keAlun = (deg, r) => [ALUN.x + r * Math.sin((deg * Math.PI) / 180), ALUN.z + r * Math.cos((deg * Math.PI) / 180)];
export const TINGGI = 3.3;
export const LANTAI = { tinggi: TINGGI, lebar: PODIUM.x1 - PODIUM.x0, dalam: PODIUM.z1 - PODIUM.z0 };
export const DINDING = 0.15;
// Gedung dipotong seperti maket arsitek, tanpa atap (16 Des 2026). Atap separuh belakang yang lama terbaca "gedung
// setengah jadi" dari bidikan babak (keluhan Farrez, bab Company ERP), dan dinding samping setinggi penuh di sisi kamera
// menutupi badan tokoh sehingga hanya kepalanya yang muncul di atas puncak dinding. Sekarang dinding belakang dan
// dinding samping yang jauh dari kamera setinggi penuh, dinding samping yang menghadap kamera babak dipotong setinggi
// POTONG, dan semua puncak dinding diberi tutup putih yang sama, jadi potongannya terbaca disengaja.
export const POTONG = 1.0;
export const TUTUP = { tebal: 0.08, lebih: 0 }; // tanpa juntai: rak dan poster tinggi menempel di muka dalam dinding
// Sisi kamera tiap gedung (`sisi`, x setempat): bidikan babak selalu dari sisi itu (naskah.js bidikanGedung), jadi
// dinding di sisi itu yang dipotong. Nilainya sama dengan denah kanal, supaya susunan perabot tetap terbaca sama.
export const sisiDekat = (G) => G.sisi;
// Kotak dinding cangkang di koordinat setempat gedung [x0, x1, y0, y1, z0, z1]: satu sumber untuk penyusun dan tes.
export function dindingGedung(G) {
  const { w, d } = G, s = sisiDekat(G), xs = (sx) => (sx < 0 ? [-w / 2, -w / 2 + DINDING] : [w / 2 - DINDING, w / 2]);
  return [
    { nama: "belakang", kotak: [-w / 2, w / 2, 0, TINGGI, -d / 2, -d / 2 + DINDING] },
    { nama: "jauh", kotak: [...xs(-s), 0, TINGGI, -d / 2 + DINDING, d / 2] },
    { nama: "dekat", kotak: [...xs(s), 0, POTONG, -d / 2 + DINDING, d / 2] },
  ];
}
// Kanal di selatan alun-alun, di antara gerbang dan teras paling selatan: [z utara, z selatan]. Air berkelok di tengahnya.
export const LEMBAH = { utara: 1, selatan: 7 };
export const kanalZ = (x) => 4 + 0.9 * Math.sin(x / 6);
export const AIR = { lebar: 3.6, y: 0.03 };
const gedung = (id, divisi, deg, h, w, d, warna, sisi, meja) => {
  const [x, z] = keAlun(deg, ALUN.r).map((v) => +v.toFixed(2));
  return { id, divisi, x, z, ry: ((deg + 180) * Math.PI) / 180, h, w, d, warna, sisi, sudut: deg, meja };
};
export const GEDUNG = [
  gedung("dorongan", "personal", 70, 0, 10, 8, W.kuning, -1, [-1.5, -1.0]),
  gedung("harga-diam", "situs", 106.7, 0.8, 10, 8, W.biru, 1, [1.8, -1.2]),
  // meja kasir menempel di dinding belakang: layar absen digantung di dinding
  gedung("tarikan", "kafe", 143.3, 1.6, 11, 9, W.pink, -1, [0.6, -3.7775]),
  gedung("biaya", "konten", 180, 2.4, 11, 9, W.ungu, 1, [2.3, -0.6]),
  gedung("kelangsungan", "erp", -143.3, 3.2, 14, 10, W.hijau, -1, [-3.6, -2.2]),
  gedung("data", "ops", -106.7, 4.0, 11, 8, W.karpetServer, 1, [-1.5, -2.6]),
  gedung("kebiasaan", "iot", -70, 5.2, 12, 8, W.amber, -1, [-2.0, -1.0]),
];
export const gedungBabak = (id) => GEDUNG.find((g) => g.id === id);
// Isi hidup tiap gedung (isi/isiHidup.js): tempat skenario previs di kerangka gedung (x, z setempat, putar ry; sisi
// terbuka di +z) atau sel aktivitas katalog (`sel`: indeks di KATALOG[divisi].isi, letak setempat gedung, arah hadap).
// `buang`: perabot lama (nama kelompok) yang tumpang tindih dengan tempat skenario dan digantikannya, dalam kotak
// [x0, x1, z0, z1] setempat. `lama: false` = tokoh bekas orang() gedung ini tidak dibawa (skenario membawa orangnya sendiri,
// dan kursi tempat mereka duduk ikut dibuang).
const PANGGUNG_AWAL = {
  dorongan: { x: 0, z: 0, sel: [{ i: 1, x: -3, z: 1.8 }, { i: 3, x: 0.8, z: 2.1 }, { i: 4, x: 3.6, z: 1.6 }] },
  "harga-diam": { skenario: "situs", x: 0.2, z: 2.75 },
  tarikan: { skenario: "kafe", x: 0.5, z: 0.6, lama: false, buang: { nama: ["meja-bundar", "kursi", "gelas"], kotak: [-5.5, -2.5, 0.3, 4.5] } },
  biaya: { skenario: "konten", x: 0, z: 1.75 },
  kelangsungan: { skenario: "kantor", x: 0, z: 4.4 },
  // gudang penuh (9 m) tidak muat di sela ruang server kaca dan meja staf: tiga sel aktivitas ops di sisi barat
  data: { x: 0, z: 0, sel: [{ i: 4, x: -3.6, z: 2.2, arah: -Math.PI / 2 }, { i: 2, x: -1.9, z: 3.2, arah: -Math.PI / 2 }, { i: 0, x: 3.6, z: -2.2 }] },
  kebiasaan: { skenario: "iot", x: 2, z: 2 },
};
export const PANGGUNG = Object.fromEntries(Object.entries(PANGGUNG_AWAL).map(([id, P]) => [id, { ...P, sel: [...(P.sel ?? []), ...(RAMAI[id] ?? []).map((s) => ({ ...s, ramai: true }))] }]));

// Matriks setempat gedung ke dunia.
export const matriksGedung = (G) => susun([G.x, G.h, G.z], [0, G.ry, 0]);
// Titik setempat gedung ke dunia, dan sebaliknya (y setempat diukur dari lantai gedung).
export const keDuniaGedung = (G, p) => terapkan(matriksGedung(G), p);
export function keSetempat(G, p) {
  const [dx, dz] = [p[0] - G.x, p[2] - G.z];
  const [c, s] = [Math.cos(G.ry), Math.sin(G.ry)];
  return [dx * c - dz * s, p[1] - G.h, dx * s + dz * c];
}
// Teras: satu sektor cincin per gedung, setinggi gedungnya, dari sudut a0 ke a1 dan jari-jari dalam ke luar.
// sudut tanpa lompatan di 180, naik searah urutan bab; batas dua sektor di tengah antara dua gedungnya
const SUDUT_URUT = GEDUNG.map((G) => (G.sudut < 0 ? G.sudut + 360 : G.sudut));
export const TERAS = GEDUNG.map((G, i) => {
  const a = SUDUT_URUT[i];
  const a0 = i ? (SUDUT_URUT[i - 1] + a) / 2 : a - ALUN.sela / 2;
  const a1 = i < GEDUNG.length - 1 ? (a + SUDUT_URUT[i + 1]) / 2 : a + ALUN.sela / 2;
  // teras gedung paling barat lebih dalam 2 m: lapangan uji drone ada di belakangnya
  return { id: G.id, h: G.h, a0, a1, r0: ALUN.dalam, r1: ALUN.luar + (i === GEDUNG.length - 1 ? 2 : 0) };
});
// Tinggi permukaan di (x, z): alun-alun, kanal, dan sisi selatan 0, teras setinggi sektornya.
export function tinggiDi(x, z) {
  const r = Math.hypot(x - ALUN.x, z - ALUN.z);
  if (r < ALUN.dalam || r > ALUN.luar + 2) return 0;
  const deg = (Math.atan2(x - ALUN.x, z - ALUN.z) * 180) / Math.PI;
  // sudut dinyatakan di sekitar tengah sektor, supaya sektor utara (180) tidak terbelah di -180
  const t = TERAS.find((s) => { const c = (s.a0 + s.a1) / 2, d = ((deg - c + 540) % 360) - 180; return d >= s.a0 - c && d < s.a1 - c; });
  return t && r <= t.r1 ? t.h : 0;
}
// Jembatan datar dari gerbang ke alun-alun: x tengah, lebar, tinggi ujung selatan dan utara.
export const JEMBATAN = [-2.5, 26].map((x) => ({ x, lebar: 2.2, ySelatan: tinggiDi(x, LEMBAH.selatan + 0.5), yUtara: tinggiDi(x, LEMBAH.utara - 0.5) }));
// Bale berjendela di tepi selatan alun-alun, di atas tiang: perpindahan pertama menembus jendelanya. `arah`
// mendatar dari bidikan pembuka ke gedung pertama, jadi kamera masuk tegak lurus ke jendela depan dan keluar
// dari jendela belakang tanpa membelok.
export const BALE = { x: 8, y: 9, z: 1, arah: [0.85, -0.53], lebar: 2.8, tinggi: 2.4, dalam: 2.4 };
// Ban berjalan dari ERP ke ruang ops: jari-jari di jalan lingkar, setinggi pinggang di atas teras, dengan
// gerbang lorong yang dilewati kamera dari atas.
export const SABUK = { r: 20.6, tinggi: 1.0, dari: "kelangsungan", ke: "data" };
// Layar TV di dinding belakang gedung situs: layar profil yang sudah ada (koordinat setempat gedung, z dari
// muka luar dinding belakang).
export const LAYAR_TV = { x: -1.4, y: 1.75, z: 0.222, lebar: 2.28, tinggi: 1.24 };
// Lapangan uji drone di teras lab IoT, di sisi selatannya.
export const LAPANGAN = (() => { const [x, z] = keAlun(-79, 32.8).map((v) => +v.toFixed(2)); return { x, z, y: 5.2 }; })();
// Menara gerbang kampus di belakang studio konten: tiang merah bersuar amber dengan piringan satelit, titik
// temu semua benang sinyal kota (kotaHidup.js SUAR_KLIEN, puncak kotak suar). Penanda tinggi babak 4.
export const MENARA = { x: 0.2, z: -46.4, tiang: 13.8, lebar: 0.6, suar: 1.8 };

// [id babak, x, z, putar]: pusat meja babak di dunia dan putarannya (meja menghadap -z setempat,
// kamera di +z, ke arah sisi terbuka gedungnya).
export const TEMPAT = GEDUNG.map((G) => {
  const [x, , z] = keDuniaGedung(G, [G.meja[0], 0, G.meja[1]]);
  return [G.id, +x.toFixed(4), +z.toFixed(4), G.ry];
});
// Alas babak biaya berdiri di atas meja (kamera tampak atas), jadi isinya diangkat setinggi meja.
const ANGKAT = { biaya: 0.74 };

// Pose kamera setempat tiap babak (sebelum diputar dan digeser ke tempatnya): posisi dan titik
// lihat untuk layar lebar (fov 38) dan layar tegak (fov 52), dari previs.
const KAMERA = {
  dorongan: { d: [[0.35, 1.42, 1.5], [0.08, 0.95, 0]], h: [[0.25, 1.5, 2.2], [0.08, 1.05, 0]] },
  "harga-diam": { d: [[0.42, 1.08, 0.72], [0.04, 0.95, 0.05]], h: [[0.25, 1.15, 1.05], [0.06, 0.95, 0.05]] },
  tarikan: { d: [[0.48, 0.98, 0.5], [0, 0.85, 0]], h: [[0.42, 1.05, 0.62], [0, 0.85, 0]] },
  // tampak atas: sedikit dari depan supaya arah atas kamera tetap y (previs dunia penuh)
  biaya: { d: [[0, 0.85, 0.32], [0, 0, 0.02]], h: [[0.02, 1.25, 0.35], [0, 0, 0.02]] },
  kelangsungan: { d: [[1.05, 1.35, 1.25], [0, 0.8, 0]], h: [[1.0, 1.55, 1.7], [0, 0.8, 0]] },
  data: { d: [[2.2, 2.3, 5.8], [0.4, 1.3, 1.0]], h: [[2.0, 2.7, 5.9], [0.4, 1.2, 1.0]] },
  kebiasaan: { d: [[0.55, 1.95, 2.7], [0, 1.0, -0.15]], h: [[0.5, 2.1, 3.6], [0, 1.0, -0.15]] },
};
export const FOV = { lebar: 33, tegak: 47 };

const keDunia = (id, p) => {
  const [, x, z, putar] = TEMPAT.find((t) => t[0] === id);
  return terapkan(susun([x, (ANGKAT[id] ?? 0) + gedungBabak(id).h, z], [0, putar, 0]), p).map((v) => +v.toFixed(4));
};

// Pose kamera tiap babak di koordinat dunia: { posisi, lihat, fov, tegak: { posisi, lihat, fov } }.
export const POSE = Object.fromEntries(
  TEMPAT.map(([id]) => {
    const k = KAMERA[id];
    return [id, { posisi: keDunia(id, k.d[0]), lihat: keDunia(id, k.d[1]), fov: FOV.lebar, tegak: { posisi: keDunia(id, k.h[0]), lihat: keDunia(id, k.h[1]), fov: FOV.tegak } }];
  }),
);
// Hero: bidikan pembuka dari selatan barat daya, di luar kanal: jembatan dan alun-alun di depan, tujuh gedung
// melingkar dengan teras yang naik ke timur, dan menara suar di garis cakrawala.
POSE.gerbang = {
  posisi: [-16, 24, 14],
  lihat: [18, 1, -14],
  fov: 44,
  tegak: { posisi: [-26, 38, 24], lihat: [16, 1, -14], fov: 58 },
};

// Tablet berlayar sama di meja tarikan dan biaya: pintu masuk dan keluar perpindahan "masuk
// layar" (F3). Tablet berdiri di meja kasir menghadap kamera dan tergeletak di meja konten,
// di sisi yang kosong. Isinya ringkasan usaha hari ini, cocok untuk kafe dan pemasaran.
function letakTablet(id, lokal, tegak) {
  const c = keDunia(id, lokal);
  const m = tegak ? hadap(c, [POSE[id].posisi[0], c[1], POSE[id].posisi[2]]) : kali(susun(c, [0, TEMPAT.find((t) => t[0] === id)[3], 0]), susun([0, 0, 0], [-Math.PI / 2, 0, 0]));
  return { c, m };
}
// Tokoh 2D besar kepalanya: yang berdiri atau duduk di garis pandang kamera babak (dua pose, lebar dan tegak) menutupi
// meja babak, jadi tokoh bekas orang() lantai.js itu tidak dibawa. Jarak mendatar titik tokoh ke segmen kamera-titik lihat.
export const JARAK_PANDANG = 1.1;
export function jarakKeSegmen(p, a, c) {
  const [dx, dz] = [c[0] - a[0], c[2] - a[2]];
  const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[2] - a[2]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p[0] - (a[0] + dx * u), p[2] - (a[2] + dz * u));
}
export function menghalangiPose(t) {
  const m = t.m ?? susun([t.x, 0, t.z]);
  const p = terapkan(m, [0, 0, 0]);
  const id = GEDUNG.find((G) => G.id === t.zona)?.id;
  if (!id) return false;
  const k = POSE[id];
  return [k, k.tegak].some((q) => jarakKeSegmen(p, q.posisi, q.lihat) < JARAK_PANDANG);
}
export const TABLET = { tarikan: letakTablet("tarikan", [0.5, 0.845, -0.18], true), biaya: letakTablet("biaya", [0.42, 0.012, -0.3], false) };

// Tulisan di dunia per bahasa (SEGERA di papan sensor meja perangkat).
export const LABEL = {
  segera: { id: "SEGERA", en: "SOON" },
};

// Sinar matahari masuk ke gedung IoT dari tepi atapnya: dua titik dunia di tepi atap (dunia.js menebar
// lima sinar di antaranya, searah lampu kunci).
export const CELAH_SINAR = (() => {
  const G = gedungBabak("kebiasaan");
  return [keDuniaGedung(G, [-G.w / 2 + 1.2, TINGGI - 0.05, 0.1]), keDuniaGedung(G, [G.w / 2 - 1.2, TINGGI - 0.05, 0.1])];
})();

// ---- Penyusunan ------------------------------------------------------------------------------
export function susunLantai() {
  const b = penyusun();
  const p = perabot(b);
  const tempat = Object.fromEntries(TEMPAT.map(([id, x, z, putar]) => [id, b.grup(b.akar, [x, (ANGKAT[id] ?? 0) + gedungBabak(id).h, z], [0, putar, 0], undefined, id)]));
  // Label menghadap kamera babaknya (bidang datar, satu draw call untuk semua label).
  const label = (par, kunci, x, y, z, tinggi, id) => {
    const posDunia = terapkan(par.m, [x, y, z]);
    const kam = POSE[id].posisi;
    const ke = [kam[0], posDunia[1], kam[2]];
    b.zona(id, () => b.tempel({ bentuk: "bidang", ukuran: [tinggi * 4, tinggi], isi: `label:${kunci}`, bahan: "label", bayang: false, warna: 0xffffff }, hadap(posDunia, ke)));
  };

  susunKampus(b, p);
  for (const G of GEDUNG) {
    const g = b.grup(b.akar, [G.x, G.h, G.z], [0, G.ry, 0], undefined, G.id);
    cangkang(b, G, g, p);
    b.zona(G.id, () => { ISI[G.divisi](b, p, G, g); tambahan(b, p, G, g); });
  }

  // Naskah v3 (ADR 0039): tujuh meja jadi deretan kebutuhan, dari personal sampai perangkat.
  // 1. Alat personal: HP berisi grafik anggaran, mutasi bank tercetak, planner terbuka, dan kartu
  // merah yang terbang ke meja 2 (perpindahan "ikut").
  {
    const t = tempat.dorongan;
    p.meja(t);
    p.hpBerdiri(t, -0.12, -0.08, 0.25, "anggaran");
    b.bidang(0.21, 0.297, "mutasi", "kertas", 0.32, 0.752, -0.02, t, [-Math.PI / 2, 0, 0.12]);
    b.kelompok("planner", () => b.kotak(0.32, 0.012, 0.24, W.ungu, -0.48, 0.756, 0.02, t, [0, 0.08, 0], { bevel: 0.002 }));
    b.bidang(0.3, 0.22, "planner", "kertas", -0.48, 0.7625, 0.02, t, [-Math.PI / 2, 0, 0.08]);
    p.pena(t, 0.62, 0.75, -0.22);
    p.nota(t, 0.1, 0.7525, 0.2, 0.3).terbang = "dari";
  }
  // 2. Situs dan profil: laptop dan HP menampilkan halaman profil yang sama, ring light kecil. Kartu
  // dari meja 1 mendarat di depan laptop.
  {
    const t = tempat["harga-diam"];
    p.meja(t);
    p.laptopLayar(t, -0.12, 0.75, -0.12, 0.1, "profil");
    p.hpBerdiri(t, 0.26, -0.05, -0.3, "profilHp");
    b.kelompok("ring-light", () => {
      b.silinder(0.06, 0.012, W.gelap, 0.55, 0.756, -0.22, t);
      b.silinder(0.008, 0.3, W.gelap, 0.55, 0.912, -0.22, t);
      b.torus(0.09, 0.012, W.putih, 0.55, 1.16, -0.22, t);
    });
    p.nota(t, 0.08, 0.7525, 0.17).terbang = "ke";
  }
  // 3. Aplikasi usaha kecil: HP berisi kas hari ini, laci kas, layar absen di dinding, dan tablet
  // ringkasan (potongan "layar" ke meja 4).
  {
    const t = tempat.tarikan;
    p.meja(t);
    p.hpBerdiri(t, 0.1, 0.05, -0.25, "hp");
    // Laci kas terbuka ke arah kamera: uang kertas hijau dan koin di bakinya, supaya terbaca sebagai kas,
    // bukan kotak gelap polos (lembar kontak 2 Des 2026).
    b.kelompok("laci-kas", () => {
      b.kotak(0.36, 0.08, 0.3, W.abu, -0.4, 0.79, -0.12, t);
      b.kotak(0.32, 0.05, 0.14, W.putih, -0.4, 0.775, 0.1, t);
      for (const dx of [-0.08, 0.02]) b.kotak(0.08, 0.004, 0.1, W.hijau, -0.4 + dx, 0.802, 0.1, t, undefined, { bevel: 0 });
      for (const dx of [0.1, 0.13]) b.silinder(0.012, 0.006, W.kuning, -0.4 + dx, 0.803, 0.1, t);
    });
    b.kelompok("absen", () => b.kotak(0.14, 0.23, 0.015, W.gelap, 0.02, 1.15, -0.565, t, undefined, { bevel: 0.003 }));
    b.bidang(0.12, 0.2, "absen", "layar", 0.02, 1.15, -0.557, t);
  }
  // 4. Pemasaran, tampak atas: HP tergeletak berisi pratinjau iklan yang berujung ke chat, rencana
  // kampanye tercetak, kotak produk siap kirim, dan tablet ringkasan.
  {
    const t = tempat.biaya;
    b.kelompok("meja", () => {
      b.kotak(1.65, 0.02, 1.2, W.kayu, 0, -0.01, 0, t, undefined, { bevel: 0.006 });
      for (const [x, z] of [[-0.75, -0.55], [0.75, -0.55], [-0.75, 0.55], [0.75, 0.55]]) b.kotak(0.05, 0.73, 0.05, W.gelap, x, -0.38, z, t, undefined, { bevel: 0 });
    });
    b.bidang(0.21, 0.297, "kampanye", "kertas", -0.28, 0.002, 0, t, [-Math.PI / 2, 0, 0.04]);
    const hp = b.grup(t, [-0.02, 0.004, 0.02], [0, -0.2, 0]);
    b.kelompok("hp", () => {
      b.kotak(0.078, 0.008, 0.162, W.gelap, 0, 0, 0, hp, undefined, { bevel: 0.003 });
      b.bidang(0.07, 0.15, "iklanHp", "layar", 0, 0.0045, 0, hp, [-Math.PI / 2, 0, 0]);
    });
    b.kelompok("kotak-produk", () => {
      b.kotak(0.14, 0.08, 0.12, W.pasir, 0.18, 0.04, 0.14, t, [0, 0.3, 0]);
      b.kotak(0.03, 0.002, 0.122, W.kuning, 0.18, 0.081, 0.14, t, [0, 0.3, 0], { bevel: 0 });
    });
  }
  // 5. ERP perusahaan: dua layar tersambung (stok dan grafik), pemindai barcode, kardus berlabel,
  // tumpukan map arsip.
  {
    const t = tempat.kelangsungan;
    p.meja(t);
    p.kursi(t, 0, 0.62);
    p.monitor(t, 0.32, -0.2, "stok", 0.44, 0.27, -0.3);
    p.monitor(t, -0.22, -0.22, "grafik", 0.44, 0.27, 0.22);
    b.kelompok("pemindai", () => {
      const g = b.grup(t, [0.05, 0.75, 0.12], [0, 0.5, 0]);
      b.kotak(0.04, 0.03, 0.12, W.gelap, 0, 0.015, 0, g, undefined, { bevel: 0.004 });
      b.kotak(0.07, 0.035, 0.05, W.kuning, 0, 0.0475, -0.06, g, undefined, { bevel: 0.004 });
    });
    b.kelompok("kardus", () => {
      b.kotak(0.3, 0.2, 0.24, W.pasir, -0.5, 0.85, 0.08, t, [0, 0.15, 0]);
      b.kotak(0.12, 0.002, 0.08, W.putih, -0.5, 0.951, 0.08, t, [0, 0.15, 0], { bevel: 0 });
    });
    p.tumpukanMap(t, 0.58, 0.12, 4);
    // Empat bagian ERP terbaca sebagai benda: gudang (rak dinding berisi bak stok berlabel dan palet
    // kardus di samping meja), penjualan (printer struk), keuangan (kalkulator), gaji (amplop slip).
    // Rak bak stok di sudut belakang meja (rak dinding di atas layar keluar dari bingkai kamera HP).
    b.kelompok("rak-stok", () => {
      const g = b.grup(t, [-0.63, 0.75, -0.25], [0, 0.25, 0]);
      for (const sx of [-1, 1]) b.kotak(0.015, 0.3, 0.16, W.gelap, sx * 0.13, 0.15, 0, g, undefined, { bevel: 0 });
      for (const y of [0.0075, 0.15]) b.kotak(0.245, 0.015, 0.16, W.gelap, 0, y, 0, g, undefined, { bevel: 0 });
      [[0, W.biru], [0, W.merah], [1, W.kuning], [1, W.hijau]].forEach(([tingkat, w], i) => {
        const x = (i % 2 ? 0.058 : -0.058);
        const y = tingkat ? 0.1575 + 0.04 : 0.015 + 0.04;
        b.kotak(0.1, 0.08, 0.13, w, x, y, 0.01, g, undefined, { bevel: 0.006 });
        b.kotak(0.05, 0.02, 0.003, W.putih, x, y + 0.01, 0.0765, g, undefined, { bevel: 0 });
      });
    });
    b.kelompok("printer-struk", () => {
      const g = b.grup(t, [0.66, 0.75, -0.18], [0, -0.3, 0]);
      b.kotak(0.1, 0.08, 0.13, W.gelap, 0, 0.04, 0, g, undefined, { bevel: 0.008 });
      b.kotak(0.06, 0.003, 0.09, W.putih, 0, 0.1, 0.07, g, [-0.9, 0, 0], { bevel: 0 });
    });
    b.kelompok("kalkulator", () => {
      const g = b.grup(t, [0.3, 0.75, 0.24], [0, -0.25, 0]);
      b.kotak(0.09, 0.016, 0.13, W.gelap, 0, 0.008, 0, g, undefined, { bevel: 0.003 });
      b.kotak(0.07, 0.004, 0.028, W.hijau, 0, 0.018, -0.042, g, undefined, { bevel: 0 });
      for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) b.kotak(0.018, 0.004, 0.014, k === 2 && i === 3 ? W.kuning : W.putih, (k - 1) * 0.024, 0.018, -0.008 + i * 0.02, g, undefined, { bevel: 0 });
    });
    b.kelompok("slip-gaji", () => {
      for (let i = 0; i < 3; i++) b.kotak(0.22, 0.004, 0.11, W.kertas, -0.02 + i * 0.008, 0.752 + i * 0.004, 0.3 - i * 0.006, t, [0, 0.12 - i * 0.07, 0], { bevel: 0 });
      b.kotak(0.06, 0.0015, 0.02, W.merah, 0.02, 0.7648, 0.3, t, [0, -0.02, 0], { bevel: 0 });
    });
    b.kelompok("palet", () => {
      const g = b.grup(t, [1.3, 0, -0.1], [0, 0.1, 0]);
      for (const z of [-0.26, 0, 0.26]) b.kotak(0.8, 0.09, 0.08, W.kayu, 0, 0.045, z, g, undefined, { bevel: 0 });
      b.kotak(0.8, 0.025, 0.6, W.kayu, 0, 0.1025, 0, g, undefined, { bevel: 0 });
      for (const [x, y, z, ry] of [[-0.19, 0.255, -0.12, 0.04], [0.19, 0.255, -0.12, -0.03], [0, 0.255, 0.16, 0.02], [-0.05, 0.535, -0.04, 0.1]]) {
        b.kotak(0.34, 0.28, 0.28, W.pasir, x, y, z, g, [0, ry, 0], { bevel: 0.01 });
        b.kotak(0.06, 0.002, 0.282, W.kuning, x, y + 0.141, z, g, [0, ry, 0], { bevel: 0 });
      }
    });
  }
  // 6. Tiket, otomasi, dan AI: meja operasional di dalam ruang server kaca, layar antrean tiket dan
  // layar asisten AI, headset di dudukannya, satu orang mengetik membelakangi kamera.
  {
    const t = tempat.data;
    b.kotak(5.6, 3, 4.4, W.putih, 0, 1.5, 0.9, t, undefined, { bevel: 0, bayang: false, bahan: "kaca" });
    [-1.5, 0, 1.5].forEach((x) => {
      b.kotak(0.9, 2.1, 0.9, W.gelap, x, 1.05, 0, t);
      for (let k = 0; k < 6; k++) b.bola(0.03, W.amber, x - 0.3, 0.3 + k * 0.3, 0.46, t, { bahan: "lampu", bayang: false });
    });
    const g = b.grup(t, [0.4, 0, 1.45]);
    p.meja(g);
    p.monitor(g, -0.25, -0.18, "tiket", 0.5, 0.27, 0.12);
    p.monitor(g, 0.33, -0.18, "ai", 0.5, 0.27, -0.12);
    b.kelompok("headset", () => {
      b.silinder(0.05, 0.012, W.gelap, -0.62, 0.756, -0.05, g);
      b.silinder(0.008, 0.2, W.gelap, -0.62, 0.862, -0.05, g);
      b.torus(0.07, 0.012, W.gelap, -0.62, 0.99, -0.05, g);
    });
    p.kursi(g, 0, 0.62);
    p.orang(g, 0, 0.62, true, W.hijau, { pose: "ketik" });
  }
  // 7. Perangkat dan IoT: kamera aksi di tripod kecil dengan live view di HP mendatar, papan sensor
  // kecil berlampu berlabel SEGERA. Orang yang memakainya duduk di depan, satu rekan berdiri.
  {
    const t = tempat.kebiasaan;
    p.meja(t, 2.0, 0.8);
    // Benda perangkat diperbesar 1,8 kali dari ukuran asli: kamera babak ini 2,7 m dari meja, dan di
    // ukuran asli kamera aksi dan papan sensor hanya beberapa piksel (lembar kontak 2 Des 2026).
    const PERBESAR = [1.8, 1.8, 1.8];
    b.kelompok("kamera-aksi", () => {
      const g = b.grup(t, [-0.4, 0.75, -0.1], [0, 0.3, 0], PERBESAR);
      b.silinder(0.04, 0.012, W.gelap, 0, 0.006, 0, g);
      b.silinder(0.008, 0.12, W.gelap, 0, 0.072, 0, g);
      b.kotak(0.065, 0.045, 0.035, W.gelap, 0, 0.1545, 0, g, undefined, { bevel: 0.004 });
      // lensa sedikit masuk ke badan kamera supaya keduanya terbaca satu benda (tidak menggantung)
      b.silinder(0.014, 0.012, W.abu, 0, 0.1545, 0.023, g, [Math.PI / 2, 0, 0]);
    });
    const dudukan = b.grup(t, [0.05, 0.75, -0.05], [0, -0.1, 0], PERBESAR);
    b.kotak(0.12, 0.012, 0.07, W.gelap, 0, 0.006, 0, dudukan);
    const hp = b.grup(dudukan, [0, 0.05, -0.008], [-0.2, 0, 0]);
    b.kelompok("hp", () => {
      b.kotak(0.162, 0.078, 0.008, W.gelap, 0, 0, 0, hp, undefined, { bevel: 0.003 });
      b.bidang(0.15, 0.07, "kamera", "layar", 0, 0, 0.0045, hp);
    });
    const papan = b.grup(t, [0.5, 0.75, 0.02], [0, 0.2, 0], PERBESAR);
    b.kelompok("sensor", () => {
      b.kotak(0.14, 0.012, 0.09, W.hijau, 0, 0.006, 0, papan, undefined, { bevel: 0.002 });
      b.kotak(0.04, 0.012, 0.04, W.gelap, -0.02, 0.018, 0, papan, undefined, { bevel: 0 });
      b.bola(0.012, W.amber, 0.045, 0.024, -0.02, papan, { bahan: "lampu", bayang: false });
    });
    // Perangkat yang dikenal orang dari kategori IoT: rumah (speaker pintar, robot vakum), logistik
    // (robot antar, drone), pabrik (lengan robot). Ukuran asli kecuali benda meja yang diperbesar.
    b.kelompok("speaker-pintar", () => {
      const g = b.grup(t, [0.86, 0.75, -0.22], [0, 0, 0], PERBESAR);
      b.silinder(0.045, 0.1, W.gelap, 0, 0.05, 0, g);
      b.silinder(0.04, 0.006, W.biru, 0, 0.103, 0, g, undefined, { bahan: "lampu", bayang: false });
    });
    b.kelompok("lengan-robot", () => {
      const g = b.grup(t, [-0.82, 0.75, -0.14], [0, 0.6, 0], PERBESAR);
      b.silinder(0.05, 0.03, W.gelap, 0, 0.015, 0, g);
      b.silinder(0.03, 0.05, W.kuning, 0, 0.055, 0, g);
      b.kotak(0.03, 0.16, 0.03, W.kuning, -0.031, 0.154, 0, g, [0, 0, 0.4], { bevel: 0.004 });
      b.bola(0.02, W.gelap, -0.062, 0.227, 0, g);
      b.kotak(0.026, 0.14, 0.026, W.kuning, 0, 0.259, 0, g, [0, 0, -1.1], { bevel: 0.004 });
      b.kotak(0.03, 0.02, 0.04, W.gelap, 0.07, 0.29, 0, g, [0, 0, -1.1], { bevel: 0 });
    });
    // Drone diam melayang di atas ujung meja (pengecualian di tes melayang).
    b.kelompok("drone", () => {
      const g = b.grup(t, [-0.3, 1.42, -0.22], [0.08, 0.5, 0], [1.6, 1.6, 1.6]);
      b.kotak(0.1, 0.035, 0.14, W.putih, 0, 0, 0, g, undefined, { bevel: 0.008 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        b.kotak(0.012, 0.012, 0.13, W.gelap, sx * 0.045, 0.005, sz * 0.045, g, [0, sx * sz * Math.PI / 4, 0], { bevel: 0 });
        b.silinder(0.012, 0.02, W.gelap, sx * 0.09, 0.012, sz * 0.09, g);
        b.silinder(0.055, 0.003, W.abu, sx * 0.09, 0.0235, sz * 0.09, g);
      }
      b.bola(0.018, W.gelap, 0, -0.026, 0.06, g);
      b.bola(0.006, W.merah, 0, 0.002, -0.071, g, { bahan: "lampu", bayang: false });
    });
    // Robot vakum dan robot antar diperkecil sebagai purwarupa yang diuji di meja: kamera babak ini
    // hanya melihat permukaan meja dan jendela, lantai di depan meja di luar bingkai (2 Des 2026).
    b.kelompok("robot-vakum", () => {
      const g = b.grup(t, [-0.15, 0.75, 0.2], [0, 0.5, 0], [0.6, 0.6, 0.6]);
      b.silinder(0.17, 0.075, W.putih, 0, 0.0395, 0, g);
      b.silinder(0.172, 0.025, W.gelap, 0, 0.025, 0, g);
      b.silinder(0.04, 0.025, W.gelap, 0, 0.0895, -0.03, g);
      b.bola(0.008, W.hijau, 0, 0.078, 0.1, g, { bahan: "lampu", bayang: false });
    });
    b.kelompok("robot-antar", () => {
      const g = b.grup(t, [0.78, 0.75, 0.24], [0, -0.35, 0], [0.45, 0.45, 0.45]);
      for (const z of [-0.19, 0, 0.19]) for (const sx of [-1, 1]) b.silinder(0.085, 0.05, W.gelap, sx * 0.235, 0.085, z, g, [0, 0, Math.PI / 2]);
      b.kotak(0.42, 0.36, 0.56, W.putih, 0, 0.27, 0, g, undefined, { bevel: 0.04 });
      b.kotak(0.4, 0.008, 0.5, W.gelap, 0, 0.4, 0, g, undefined, { bevel: 0 });
      b.kotak(0.28, 0.03, 0.006, W.amber, 0, 0.36, 0.281, g, undefined, { bevel: 0, bahan: "lampu", bayang: false });
      b.silinder(0.005, 0.55, W.gelap, -0.15, 0.725, -0.22, g);
      b.kotak(0.12, 0.08, 0.004, W.merah, -0.089, 0.96, -0.22, g, undefined, { bevel: 0 });
    });
    label(t, "segera", 0.5, 0.97, 0.02, 0.06, "kebiasaan");
    p.kursi(t, -0.6, 0.7);
    p.orang(t, -0.6, 0.7, true);
    p.orang(t, 1.05, 0.62, false, W.biru);
  }

  // Tablet berlayar sama di meja tarikan dan biaya.
  for (const [id, { m }] of Object.entries(TABLET)) {
    b.zona(id, () =>
      b.kelompok("tablet", () => {
        b.tempel({ bentuk: "kotak", ukuran: [0.27, 0.19, 0.012], warna: W.gelap, bevel: 0.004, bayang: true, bahan: "toon" }, kali(m, susun([0, 0, -0.008])));
        b.tempel({ bentuk: "bidang", ukuran: [0.24, 0.16], isi: "tablet", bahan: "layar", bayang: false, warna: 0xffffff }, kali(m, susun([0, 0, 0.0002])));
      }),
    );
  }
  // Perabot lama yang digantikan skenario previs (PANGGUNG[id].buang): nama kelompok dalam kotak setempat gedung.
  const adaBuang = Object.values(PANGGUNG).some((P) => P.buang);
  if (adaBuang) {
    const sisa = b.benda.filter((o) => {
      const P = PANGGUNG[o.zona];
      if (!P?.buang || !P.buang.nama.includes((o.kel ?? "").split("#")[0])) return true;
      const G = gedungBabak(o.zona), bt = batas(o);
      const [x, , z] = keSetempat(G, [(bt.min[0] + bt.max[0]) / 2, 0, (bt.min[2] + bt.max[2]) / 2]);
      const [x0, x1, z0, z1] = P.buang.kotak;
      return !(x >= x0 && x <= x1 && z >= z0 && z <= z1);
    });
    b.benda.length = 0;
    b.benda.push(...sisa);
  }
  // Benda yang digantung di dinding samping sisi kamera (poster, papan tulis) ikut hilang saat dinding itu dipotong
  // setinggi POTONG: tanpa dinding di belakangnya mereka melayang (tests/stasiun-ukuran.test.mjs, pemeriksa melayang).
  const DIGANTUNG = new Set(["poster", "papan-tulis", "jam"]);
  const gantungDekat = new Set();
  for (const o of b.benda) {
    const nama = (o.kel ?? "").split("#")[0], G = gedungBabak(o.zona);
    if (!G || !DIGANTUNG.has(nama)) continue;
    const bt = batas(o), [x, y] = keSetempat(G, [(bt.min[0] + bt.max[0]) / 2, (bt.min[1] + bt.max[1]) / 2, (bt.min[2] + bt.max[2]) / 2]);
    if (Math.abs(x - sisiDekat(G) * (G.w / 2 - DINDING)) < 0.3 && y > POTONG) gantungDekat.add(o.kel);
  }
  if (gantungDekat.size) {
    const sisa = b.benda.filter((o) => !gantungDekat.has(o.kel));
    b.benda.length = 0;
    b.benda.push(...sisa);
  }
  // Letak tokoh di dunia: posisi telapak, arah hadap (konvensi tokoh2d: 0 = ke -z, PI = ke +z), pose lama.
  b.benda.tokoh = b.tokoh.filter((t) => PANGGUNG[t.zona]?.lama !== false && !menghalangiPose(t)).map(({ zona, m, duduk, warna, pose }) => {
    const [x, y, z] = terapkan(m, [0, 0, 0]);
    const [fx, , fz] = terapkan(m, [0, 0, -1]);
    return { zona, x: +x.toFixed(3), y: +y.toFixed(3), z: +z.toFixed(3), arah: +Math.atan2(-(fx - x), -(fz - z)).toFixed(4), duduk, warna, pose };
  });
  return b.benda;
}

// Kartu merah yang terbang dari meja dorongan ke meja harga-diam (perpindahan "ikut", ADR 0039).
// Satu kartu yang sama: di meja 1 sebelum terbang, di meja 2 sesudahnya, jadi adegan menggambarnya
// sebagai mesh tersendiri, bukan bagian mesh gabungan. Permukaan meja datar, jadi pose diamnya cukup
// posisi, putaran y, dan skala.
let nota = null;
export function notaTerbang() {
  if (nota) return nota;
  const diam = (o) => {
    const [x, , z] = o.piringX;
    const h = Math.hypot(x, z) || 1;
    return { posisi: o.m.slice(12, 15), ry: Math.atan2(o.m[8], o.m[10]), s: Math.hypot(o.m[0], o.m[1], o.m[2]), sumbuX: [x / h, z / h] };
  };
  const benda = susunLantai();
  const cari = (k) => benda.find((o) => o.terbang === k);
  nota = { dari: diam(cari("dari")), ke: diam(cari("ke")), ukuran: cari("dari").ukuran, warna: W.nota };
  return nota;
}

// Kotak batas dunia sebuah benda (untuk tes: kamera tidak di dalam benda, meja tidak bertabrakan).
export function batas(o) {
  let s;
  if (o.bentuk === "kotak") s = o.ukuran.map((v) => v / 2);
  else if (o.bentuk === "silinder") s = [o.ukuran[0], o.ukuran[1] / 2, o.ukuran[0]];
  else if (o.bentuk === "bola" || o.bentuk === "ikosa") s = [o.ukuran[0], o.ukuran[0], o.ukuran[0]];
  else if (o.bentuk === "kapsul") {
    // kotak batas kapsul yang tepat (dua ujung bola ditambah jari-jari), bukan kotak setempat yang
    // diputar: lengan miring berbatas kotak setempat tampak menembus meja padahal melayang 5 mm di atasnya
    const [r, pjg] = o.ukuran;
    const ujung = [terapkan(o.m, [0, -pjg / 2, 0]), terapkan(o.m, [0, pjg / 2, 0])];
    const rr = r * Math.hypot(o.m[0], o.m[1], o.m[2]);
    return { min: [0, 1, 2].map((k) => Math.min(ujung[0][k], ujung[1][k]) - rr), max: [0, 1, 2].map((k) => Math.max(ujung[0][k], ujung[1][k]) + rr) };
  }
  else if (o.bentuk === "torus") s = [o.ukuran[0] + o.ukuran[1], o.ukuran[0] + o.ukuran[1], o.ukuran[1]];
  else if (o.bentuk === "bidang") s = [o.ukuran[0] / 2, o.ukuran[1] / 2, 0];
  else {
    const t = o.titik.map((q) => terapkan(o.m, q));
    const r = o.ukuran?.[0] ?? 0;
    return { min: [0, 1, 2].map((k) => Math.min(...t.map((q) => q[k])) - r), max: [0, 1, 2].map((k) => Math.max(...t.map((q) => q[k])) + r) };
  }
  const sudut = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) sudut.push(terapkan(o.m, [x * s[0], y * s[1], z * s[2]]));
  return { min: [0, 1, 2].map((k) => Math.min(...sudut.map((q) => q[k]))), max: [0, 1, 2].map((k) => Math.max(...sudut.map((q) => q[k]))) };
}

// ---- Kampus: podium, kanal, teras, jembatan, penanda tinggi ------------------------------------
// Benda di luar gedung (zona "kampus"). Penanda tinggi tiap gedung (weenie: cerobong, tiang bendera,
// tenda, menara bersuar, menara kontrol, tiang radio, menara drone) masuk zona "kulit" seperti cangkang:
// selalu digambar, karena tugasnya menarik mata ke gedung berikutnya dari gedung sebelumnya.
const WARNA_TERAS = 0xe6ddcc;
const WARNA_AIR = 0x9cc7e6;
// Kanal sebagai dua pita menerus (air dan tepian batu), langkah 0,5 m mengikuti kelokan kanalZ. Ujung barat dan timurnya
// ditutup tanggul batu setinggi 0,5 m selebar kanal, jadi air berhenti pada dinding, bukan terpotong di tepi podium.
export const KANAL = { langkah: 0.5, tepi: 0.3, tinggiTepi: 0.22, tanggul: { tebal: 0.8, tinggi: 0.5 } };
export function kanalLajur() {
  const { x0, x1 } = PODIUM;
  const [a, b] = [x0 + KANAL.tanggul.tebal, x1 - KANAL.tanggul.tebal];
  const xs = [];
  for (let x = a; x < b - 1e-6; x += KANAL.langkah) xs.push(x);
  xs.push(b);
  const lebar = AIR.lebar / 2;
  const air = [{ titik: xs.map((x) => [[x, AIR.y + 0.02, kanalZ(x) - lebar], [x, AIR.y + 0.02, kanalZ(x) + lebar]]), hadap: [0, 1, 0] }];
  const tepi = [];
  for (const sz of [-1, 1]) {
    const [d0, d1, y0, y1] = [lebar, lebar + KANAL.tepi, 0.003, KANAL.tinggiTepi];
    const di = (x, d, y) => [x, y, kanalZ(x) + sz * d];
    tepi.push(
      { titik: xs.map((x) => [di(x, d0, y1), di(x, d1, y1)]), hadap: [0, 1, 0] },
      { titik: xs.map((x) => [di(x, d0, y0), di(x, d0, y1)]), hadap: [0, 0, -sz] },
      { titik: xs.map((x) => [di(x, d1, y0), di(x, d1, y1)]), hadap: [0, 0, sz] },
    );
  }
  return { air, tepi, xs };
}
// Gedung dan rumah warga berputar miring, jadi kotak sejajar sumbu dunia menggelembung. Pemeriksa tabrakan mengukur
// di kerangka bangunannya: benda (atau titik) diputar balik mengelilingi pusat bangunan itu.
export function kerangkaDi(x, z) {
  const rumah = RUMAH_WARGA.map(([rx, rz]) => ({ x: rx, z: rz, ry: Math.atan2(ALUN.x - rx, ALUN.z - rz), w: 4.4, d: 3.6 }));
  return [...GEDUNG, ...rumah].find((F) => {
    const [lx, , lz] = luruskanTitik(F, [x, 0, z]);
    return Math.abs(lx - F.x) <= F.w / 2 + 0.7 && Math.abs(lz - F.z) <= F.d / 2 + 1.6;
  }) ?? null;
}
export function luruskanTitik(F, p) {
  if (!F) return p;
  const [c, s] = [Math.cos(F.ry), Math.sin(F.ry)], dx = p[0] - F.x, dz = p[2] - F.z;
  return [F.x + dx * c - dz * s, p[1], F.z + dx * s + dz * c];
}
export const luruskan = (o, F) => (F ? { ...o, m: kali(susun([F.x, 0, F.z]), kali(susun([0, 0, 0], [0, -F.ry, 0]), kali(susun([-F.x, 0, -F.z]), o.m))) } : o);

// Lajur sektor cincin dari sudut a0 ke a1 (derajat), jari-jari r0 ke r1, datar di ketinggian y.
function lajurCincin(a0, a1, r0, r1, y) {
  const n = Math.max(2, Math.ceil((a1 - a0) / 3));
  const titik = Array.from({ length: n + 1 }, (_, i) => {
    const d = a0 + ((a1 - a0) * i) / n, [x0, z0] = keAlun(d, r0), [x1, z1] = keAlun(d, r1);
    return [[x0, y, z0], [x1, y, z1]];
  });
  return { titik, hadap: [0, 1, 0] };
}
// Dinding tegak melengkung di jari-jari r dari y0 ke y1; `luar` = sisi depannya menjauhi pusat.
function lajurDinding(a0, a1, r, y0, y1, luar) {
  const n = Math.max(2, Math.ceil((a1 - a0) / 3));
  const titik = Array.from({ length: n + 1 }, (_, i) => {
    const [x, z] = keAlun(a0 + ((a1 - a0) * i) / n, r);
    return [[x, y0, z], [x, y1, z]];
  });
  const [mx, mz] = keAlun((a0 + a1) / 2, 1), s = luar ? 1 : -1;
  return { titik, hadap: [s * (mx - ALUN.x), 0, s * (mz - ALUN.z)] };
}
// Rumah warga di luar lingkaran (tepi podium), pintu menghadap air mancur.
export const RUMAH_WARGA = [[-22, -45], [-23.8, -32], [-23.8, -20], [-21.5, -4], [47, -45], [48.8, -32], [48.8, -20], [46.5, -3]];
function susunKampus(b, p) {
  const { x0, x1, z0, z1, tebal } = PODIUM;
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  // podium: badan sampai trotoar, tepinya bergaris; tangga turun ke jalan masuk di gerbang
  b.kelompok("gedung-podium", () => {
    // atas podium 6 mm di bawah lantai: kaki meja konten yang diangkat menyentuh y = -0,005
    b.kotak(x1 - x0, tebal, z1 - z0, W.putih, cx, -tebal / 2 - 0.006, cz, b.akar, undefined, { ...LUKIS, bayang: false });
    for (let i = 0; i < 5; i++) b.kotak(4, (tebal * (5 - i)) / 5, 0.4, W.pilar, JEMBATAN[0].x, -tebal + (tebal * (5 - i)) / 10, z1 + 0.2 + i * 0.4, b.akar, undefined, { bevel: 0, bayang: false });
  });
  // rumput di seluruh atas podium, lembah kanal berubin, lalu alun-alun berperkerasan di tengah
  b.karpet(x0, x1, z0, LEMBAH.utara, W.karpetLounge, 0.002, "rumput");
  b.karpet(x0, x1, LEMBAH.selatan, z1, W.karpetLounge, 0.002, "rumput");
  b.karpet(x0, x1, LEMBAH.utara, LEMBAH.selatan, W.karpetDasar, 0.003, "batu");
  b.pita([lajurCincin(-180, 180, 0.2, ALUN.batu, 0.006)], W.karpetDasar, { bahan: LUKIS.bahan, isi: "batu" });
  // teras sektor: lantai rumput, dinding penahan di sisi dalam, luar, dan di sisi yang lebih tinggi dari tetangganya
  TERAS.forEach((t, i) => {
    b.kelompok("teras", () => b.pita([lajurCincin(t.a0, t.a1, t.r0, t.r1, t.h + 0.004)], W.karpetLounge, { bahan: LUKIS.bahan, isi: "rumput" }));
    b.kelompok("jalan-lingkar", () => b.pita([lajurCincin(t.a0, t.a1, 19.6, 21.6, t.h + 0.008)], W.pasir, { bahan: LUKIS.bahan, isi: "batu" }));
    if (t.h > 0) b.kelompok("teras", () => b.pita([lajurDinding(t.a0, t.a1, t.r0, 0, t.h, false), lajurDinding(t.a0, t.a1, t.r1, 0, t.h, true)], WARNA_TERAS, LUKIS));
    // sisi radial: a0 berbatasan dengan sektor lain (sudut -180 sama dengan 180)
    for (const [sisi, sudut] of [[-1, t.a0], [1, t.a1]]) {
      const tetangga = TERAS.find((o) => o !== t && [o.a0, o.a1].some((a) => Math.abs((((a - sudut) % 360) + 360) % 360) < 1e-6));
      const bawah = tetangga?.h ?? 0;
      if (t.h <= bawah) continue;
      const [ax, az] = keAlun(sudut, t.r0), [bx, bz] = keAlun(sudut, t.r1), rad = (sudut * Math.PI) / 180;
      const hadapSisi = [sisi * Math.cos(rad), 0, -sisi * Math.sin(rad)];
      b.kelompok("teras", () => b.pita([{ titik: [[[ax, bawah, az], [ax, t.h, az]], [[bx, bawah, bz], [bx, t.h, bz]]], hadap: hadapSisi }], WARNA_TERAS, LUKIS));
      // tangga jalan lingkar di sisi rendah: empat anak tangga
      const N = 4, dh = t.h - bawah, lebar = 0.36;
      b.kelompok("tangga-teras", () => {
        for (let k = 0; k < N; k++) {
          const tinggi = (dh * (N - k)) / N, [px, pz] = keAlun(sudut, 20.6), geser = sisi * (k + 0.5) * lebar;
          b.kotak(lebar, tinggi, 2.0, W.pilar, px + geser * Math.cos(rad), bawah + tinggi / 2, pz - geser * Math.sin(rad), b.akar, [0, rad, 0], { bevel: 0, bayang: false });
        }
      });
    }
    void i;
  });
  // air dan tepian batu rendah: pita menerus (kanalLajur), tanggul di kedua ujung
  {
    const { air, tepi } = kanalLajur();
    b.pita(air, WARNA_AIR, { bahan: "lampu" });
    for (const l of tepi) b.kelompok("tepi-kanal", () => b.pita([l], W.pasir, { bahan: LUKIS.bahan, isi: LUKIS.isi }));
    const { tebal, tinggi } = KANAL.tanggul;
    for (const sx of [-1, 1]) {
      const xc = sx < 0 ? x0 + tebal / 2 : x1 - tebal / 2;
      b.kelompok("tanggul-kanal", () => b.kotak(tebal, tinggi, AIR.lebar + 2 * KANAL.tepi + 0.4, W.pasir, xc, tinggi / 2, kanalZ(xc), b.akar, undefined, LUKIS));
    }
  }
  // jembatan datar dari gerbang ke alun-alun, berpegangan
  for (const J of JEMBATAN) {
    const ru = LEMBAH.selatan - LEMBAH.utara, zt = (LEMBAH.selatan + LEMBAH.utara) / 2;
    b.kelompok("jembatan", () => {
      b.kotak(J.lebar, 0.2, ru, W.kayu, J.x, J.ySelatan + 0.1, zt, b.akar, undefined, { bevel: 0 });
      for (const sx of [-1, 1]) {
        for (let k = 0; k <= 6; k++) b.kotak(0.08, 0.9, 0.08, W.kayu, J.x + sx * (J.lebar / 2 - 0.04), J.ySelatan + 0.55, LEMBAH.utara + 0.2 + (k * (ru - 0.4)) / 6, b.akar, undefined, { bevel: 0 });
        b.kotak(0.06, 0.06, ru, W.kayu, J.x + sx * (J.lebar / 2 - 0.04), J.ySelatan + 1.02, zt, b.akar, undefined, { bevel: 0 });
      }
    });
  }
  // gerbang kampung di ujung jalan masuk
  b.zona("kulit", () =>
    b.kelompok("gerbang", () => {
      const x = JEMBATAN[0].x, z = z1 - 1.0;
      for (const sx of [-1, 1]) b.kotak(0.5, 3.6, 0.5, W.merah, x + sx * 1.9, 1.8, z, b.akar, undefined, { bevel: 0.03 });
      b.kotak(4.8, 0.42, 0.62, W.merah, x, 3.8, z, b.akar, undefined, { bevel: 0.03 });
    }),
  );
  // bale berjendela: empat tiang, lantai, dua dinding samping, dua dinding berjendela, atap limas
  b.zona("kulit", () =>
    b.kelompok("bale", () => {
      const { x, y, z, arah, lebar, tinggi, dalam } = BALE;
      const g = b.grup(b.akar, [x, 0, z], [0, Math.atan2(arah[0], arah[1]), 0]);
      const [w, y0, y1] = [lebar / 2 + 0.5, y - tinggi / 2, y + tinggi / 2];
      const tanah = tinggiDi(x, z);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.kotak(0.24, y0 - 0.45 - tanah, 0.24, W.gelap, sx * (w - 0.2), (y0 - 0.45 + tanah) / 2, sz * (dalam / 2 - 0.2), g, undefined, { bevel: 0 });
      b.kotak(2 * w, 0.2, dalam, W.kayu, 0, y0 - 0.35, 0, g, undefined, { bevel: 0 });
      for (const sx of [-1, 1]) b.kotak(0.18, y1 - y0 + 0.5, dalam - 0.36, W.putih, sx * (w - 0.09), y, 0, g, undefined, { bevel: 0 });
      for (const sz of [-1, 1]) {
        const zj = sz * (dalam / 2 - 0.09);
        b.kotak(2 * w, 0.25, 0.18, W.merah, 0, y0 - 0.125, zj, g, undefined, { bevel: 0 });
        b.kotak(2 * w, 0.25, 0.18, W.merah, 0, y1 + 0.125, zj, g, undefined, { bevel: 0 });
        for (const sx of [-1, 1]) b.kotak(0.5, tinggi, 0.18, W.putih, sx * (w - 0.25), y, zj, g, undefined, { bevel: 0 });
      }
      for (let i = 0; i < 4; i++) b.kotak(2 * w + 0.5 - i * 0.9, 0.22, dalam + 0.6 - i * 0.7, i % 2 ? W.pink : W.merah, 0, y1 + 0.36 + i * 0.22, 0, g, undefined, { bevel: 0 });
    }),
  );
  // ban berjalan ERP ke ops: ruas-ruas sabuk di atas kaki, dan gerbang lorong tiap beberapa ruas
  b.zona("kulit", () =>
    b.kelompok("sabuk", () => {
      const [A, B] = [gedungBabak(SABUK.dari), gedungBabak(SABUK.ke)];
      const N = 12;
      const titik = (t) => {
        const [x, z] = keAlun(A.sudut + (B.sudut - A.sudut) * t, SABUK.r);
        return [x, A.h + (B.h - A.h) * t * t * (3 - 2 * t) + SABUK.tinggi, z];
      };
      for (let i = 0; i < N; i++) {
        const [p0, p1] = [titik(i / N), titik((i + 1) / N)];
        const [mx, my, mz] = p0.map((v, k) => (v + p1[k]) / 2);
        const g = b.grup(b.akar, [mx, my, mz], [0, Math.atan2(p1[0] - p0[0], p1[2] - p0[2]), 0]);
        const L = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) - 0.06;
        b.kotak(0.8, 0.1, L, W.gelap, 0, -0.05, 0, g, undefined, { bevel: 0 });
        for (const sx of [-1, 1]) b.kotak(0.08, 0.16, L, W.kuning, sx * 0.46, -0.02, 0, g, undefined, { bevel: 0 });
        const lantai = tinggiDi(mx, mz);
        if (i >= 4 && i <= 7) continue; // melayang di atas tangga batas teras, ditopang ruas di sebelahnya
        b.kotak(0.14, my - 0.1 - lantai, 0.14, W.gelap, 0, (lantai - my - 0.1) / 2, 0, g, undefined, { bevel: 0 });
        if (i % 2 === 1) {
          for (const sx of [-1, 1]) b.kotak(0.16, 1.2 + my - lantai, 0.16, W.biru, sx * 0.9, (1.2 + lantai - my) / 2, 0, g, undefined, { bevel: 0 });
          b.kotak(2.1, 0.2, 0.3, W.biru, 0, 1.3, 0, g, undefined, { bevel: 0 });
        }
      }
    }),
  );
  // air mancur di pusat alun-alun: tiga bak bertingkat dan satu pancuran
  b.zona("kulit", () =>
    b.kelompok("air-mancur", () => {
      const { x, z } = ALUN;
      for (const [r, y0, y1] of [[4.2, 0, 0.55], [1.9, 0.55, 1.35], [0.9, 1.35, 2.05]]) {
        b.silinder(r, y1 - y0, W.pasir, x, (y0 + y1) / 2, z, b.akar, undefined, { bayang: false });
        b.silinder(r * 0.86, 0.04, WARNA_AIR, x, y1 - 0.012, z, b.akar, undefined, { bahan: "lampu", bayang: false });
      }
      b.silinder(0.1, 1.3, WARNA_AIR, x, 2.7, z, b.akar, undefined, { bahan: "lampu", bayang: false });
      b.bola(0.32, WARNA_AIR, x, 3.45, z, b.akar, { bahan: "lampu", bayang: false });
    }),
  );
  // bangku dan pohon peneduh berjarak tetap mengelilingi air mancur (selatan dibiarkan terbuka untuk jalan masuk)
  for (let k = 1; k < 8; k++) {
    const deg = k * 45, [x, z] = keAlun(deg, 7.4), rad = (deg * Math.PI) / 180;
    b.kelompok("bangku", () => {
      b.kotak(1.8, 0.1, 0.5, W.kayu, x, 0.45, z, b.akar, [0, rad, 0], { bevel: 0 });
      for (const sx of [-1, 1]) b.kotak(0.1, 0.4, 0.44, W.gelap, x + sx * 0.7 * Math.cos(rad), 0.2, z - sx * 0.7 * Math.sin(rad), b.akar, [0, rad, 0], { bevel: 0 });
    });
  }
  const pohon = (x, z, besar = 1) =>
    b.kelompok("pohon", () => {
      const y = tinggiDi(x, z);
      b.silinder(0.16 * besar, 2.3 * besar, W.kayu, x, y + 1.15 * besar, z);
      // tajuk tiga gumpal dua warna: satu bola terbaca sebagai benda, bukan daun
      b.bola(0.95 * besar, W.hijau, x, y + 2.95 * besar, z, b.akar, { ikosa: true });
      b.bola(0.68 * besar, 0x8fc48a, x + 0.55 * besar, y + 2.75 * besar, z + 0.25 * besar, b.akar, { ikosa: true });
      b.bola(0.62 * besar, 0xcfe3a8, x - 0.3 * besar, y + 3.65 * besar, z - 0.15 * besar, b.akar, { ikosa: true });
    });
  for (let k = 0; k < 8; k++) pohon(...keAlun(22.5 + k * 45, 11.4), 0.85);
  // pohon di sela gedung (di batas sektor, sisi luar) dan sabuk pohon di belakang lingkaran
  for (const t of TERAS.slice(1)) {
    const [x, z] = keAlun(t.a0, 32.4);
    if (Math.hypot(x - MENARA.x, z - MENARA.z) > 2.4) pohon(x, z, 0.75);
  }
  for (const deg of [-58, -90, -127, -163, 163, 127, 90, 58]) {
    const [x, z] = keAlun(deg, 35.6);
    const jauhRumah = RUMAH_WARGA.every(([rx, rz]) => Math.hypot(rx - x, rz - z) > 4);
    if (jauhRumah && x > x0 + 1.5 && x < x1 - 1.5 && z > z0 + 1.5 && z < LEMBAH.utara - 1) pohon(x, z, 1.1);
  }
  for (const [x, z] of [[-23.5, 8.6], [-15, 8.6], [6, 8.6], [17, 8.6], [34, 8.6], [48, 8.6]]) pohon(x, z, 0.8);
  // lampu di tepi alun-alun, di antara dua gedung, dan dua di ujung jembatan
  const lampu = (x, z) =>
    b.kelompok("lampu-kanal", () => {
      const y = tinggiDi(x, z);
      b.silinder(0.1, 0.08, W.gelap, x, y + 0.04, z);
      b.silinder(0.035, 2.6, W.gelap, x, y + 1.38, z);
      b.bola(0.12, W.amber, x, y + 2.8, z, b.akar, { bahan: "lampu", bayang: false });
    });
  for (const deg of [-89, -127, -163, 163, 127, 89]) lampu(...keAlun(deg, 17.4));
  for (const J of JEMBATAN) lampu(J.x + J.lebar / 2 + 0.6, LEMBAH.utara - 0.4);
  // rumah warga: dinding krem, atap pelana merah, pintu menghadap alun-alun
  for (const [x, z] of RUMAH_WARGA)
    b.kelompok("rumah-warga", () => {
      const g = b.grup(b.akar, [x, 0, z], [0, Math.atan2(ALUN.x - x, ALUN.z - z), 0]);
      b.kotak(3.8, 2.3, 3.0, W.pasir, 0, 1.15, 0, g, undefined, { bevel: 0.03 });
      for (const sz of [-1, 1]) b.kotak(4.2, 0.16, 1.95, W.merah, 0, 2.86, sz * 0.8, g, [sz * 0.62, 0, 0], { bevel: 0 });
      b.kotak(3.8, 0.62, 1.2, W.pasir, 0, 2.6, 0, g, undefined, { bevel: 0 });
      b.kotak(0.8, 1.5, 0.08, W.kayu, 0, 0.75, 1.52, g, undefined, { bevel: 0 });
      for (const sx of [-1, 1]) b.kotak(0.6, 0.55, 0.06, W.biru, sx * 1.15, 1.35, 1.52, g, undefined, { bevel: 0 });
    });
  // orang di alun-alun dan jalan masuk: pasangan yang saling berhadapan (9 Des 2026, "sangat sepi")
  for (const [x, z, a, c, pa, pc] of [
    [6.5, -13, W.ungu, W.kuning, "bicara", "gelas"],
    [18.5, -12.5, W.biru, W.hijau, "laptop", "bicara"],
    [17.5, -23.5, W.pink, W.ungu, "gelas", "bicara"],
    [6, -22.5, W.kuning, W.putih, "bicara", "laptop"],
    [2, -0.5, W.biru, W.pink, "bicara", "gelas"],
    [21, -0.5, W.hijau, W.kuning, "gelas", "bicara"],
  ]) {
    p.orang(b.akar, x - 0.5, z, false, a, { pose: pa, hadap: -Math.PI / 2 });
    p.orang(b.akar, x + 0.5, z, false, c, { pose: pc, hadap: Math.PI / 2 });
  }
  // lapangan uji drone di teras lab IoT: alas kuning bergaris, robot rover, satu penguji
  {
    const L = LAPANGAN;
    // sejajar dinding lab IoT, supaya tidak menyudut ke gedungnya
    b.kelompok("alas-drone", () => {
      const g = b.grup(b.akar, [L.x, L.y, L.z], [0, gedungBabak("kebiasaan").ry, 0]);
      b.kotak(2.2, 0.02, 2.2, W.kuning, 0, 0.01, 0, g, undefined, { bevel: 0 });
      b.kotak(1.4, 0.004, 0.18, W.gelap, 0, 0.022, 0, g, undefined, { bevel: 0 });
      b.kotak(0.18, 0.004, 1.4, W.gelap, 0, 0.022, 0, g, undefined, { bevel: 0 });
    });
    b.kelompok("rover", () => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.silinder(0.09, 0.06, W.gelap, L.x + 0.2 + sx * 0.22, L.y + 0.09, L.z + 2.6 + sz * 0.2, b.akar, [0, 0, Math.PI / 2]);
      b.kotak(0.5, 0.18, 0.5, W.putih, L.x + 0.2, L.y + 0.27, L.z + 2.6, b.akar, undefined, { bevel: 0.03 });
      b.silinder(0.015, 0.3, W.gelap, L.x + 0.05, L.y + 0.51, L.z + 2.45);
    });
    p.orang(b.grup(b.akar, [0, L.y, 0]), L.x + 0.2, L.z - 1.8, false, W.biru, { pose: "laptop", hadap: Math.PI / 2 });
  }
  // menara bersuar di belakang studio konten (penanda babak 4 dan titik temu benang sinyal kota)
  b.zona("kulit", () =>
    b.kelompok("menara", () => {
      const { x, z, tiang, lebar, suar } = MENARA;
      const dasar = tinggiDi(x, z);
      b.kotak(1.2, 0.3, 1.2, W.putih, x, dasar + 0.15, z, b.akar, undefined, { bevel: 0.02 });
      b.kotak(lebar, tiang - dasar - 0.3, lebar, W.merah, x, dasar + 0.3 + (tiang - dasar - 0.3) / 2, z, b.akar, undefined, { bevel: 0 });
      b.silinder(0.9, 0.12, W.putih, x + 0.55, dasar + 6.2, z, b.akar, [0, 0, 1.1]);
      b.kotak(suar, suar, suar, W.amber, x, tiang + suar / 2, z, b.akar, undefined, { bevel: 0, bahan: "lampu", bayang: false });
    }),
  );
  // Penanda tinggi di atas atap (tangki air, tiang bendera, antena) dibuang bersama atapnya: tanpa atap, tiang setinggi
  // 6 sampai 9 m berdiri dari dalam ruangan dan dari bidikan babak terpotong bingkai jadi pipa yang menembus (tangki ERP).
  const diAtap = (id, isi) => {
    const G = gedungBabak(id);
    b.zona("kulit", () => b.kelompok(`penanda-${G.divisi}`, () => isi(b.grup(b.akar, [G.x, G.h, G.z], [0, G.ry, 0]), G)));
  };
  diAtap("tarikan", (g, G) => {
    // tenda bergaris di atas dinding belakang: penandanya tetap terbaca, dan bidikan dari depan tidak tertutup
    const zb = -G.d / 2 + 0.09;
    for (let i = 0; i < 8; i++) b.kotak(G.w / 8, 0.05, 0.9, i % 2 ? W.putih : W.pink, -G.w / 2 + G.w / 16 + (i * G.w) / 8, TINGGI + TUTUP.tebal + 0.3, zb, g, [0.35, 0, 0], { bevel: 0 });
    b.kotak(G.w - 0.1, 0.34, 0.1, W.gelap, 0, TINGGI + TUTUP.tebal + 0.17, zb, g, undefined, { bevel: 0 });
  });
}

// ---- Pemandu perpindahan ------------------------------------------------------------------------
// Benda yang memandu kamera antargedung (kampus v2): pejalan yang menyeberang jembatan ke antrean kafe,
// perahu barang yang lewat menutup bingkai, drone yang terbang ke lapangan uji. Koordinat setempat,
// pusat di (0, 0, 0) dan arah maju ke -z; adegan.js menggambar tiap pemandu sebagai mesh sendiri dan
// memindahkannya tiap bingkai (pose.pemandu dari naskah.js). Tidak ikut susunLantai, jadi tes
// tabrakan benda diam tidak menghitungnya.
export function susunPemandu() {
  const b = penyusun();
  dronePlaza(b, 0, 0, 0, 0, 3.2);
  const drone = b.benda.splice(0);
  // pesawat kertas: dua sayap miring ke atas dan lunas di bawahnya, hidung ke +z
  for (const sx of [-1, 1]) b.kotak(0.55, 0.02, 1.0, W.putih, sx * 0.27, 0.08, -0.05, b.akar, [0, sx * 0.14, sx * 0.3], { bevel: 0 });
  b.kotak(0.03, 0.22, 0.95, W.pasir, 0, -0.06, 0, b.akar, undefined, { bevel: 0 });
  b.kotak(0.14, 0.02, 0.3, W.merah, 0, 0.02, 0.45, b.akar, undefined, { bevel: 0 });
  const kertas = b.benda.splice(0);
  // kurir bersepeda: dua roda, rangka, pengendara, dan kotak antaran di belakang
  for (const z of [-0.6, 0.6]) b.torus(0.34, 0.06, W.gelap, 0, 0.4, z, b.akar, [0, Math.PI / 2, 0]);
  b.kotak(0.08, 0.08, 1.1, W.merah, 0, 0.62, 0, b.akar, undefined, { bevel: 0 });
  b.kotak(0.08, 0.55, 0.08, W.gelap, 0, 0.8, 0.5, b.akar, undefined, { bevel: 0 });
  b.kotak(0.5, 0.07, 0.07, W.gelap, 0, 1.08, 0.5, b.akar, undefined, { bevel: 0 });
  b.kapsul(0.19, 0.42, W.biru, 0, 1.18, -0.02, b.akar, [0.35, 0, 0]);
  b.bola(0.22, W.pasir, 0, 1.7, 0.12);
  b.bola(0.235, W.merah, 0, 1.78, 0.08);
  b.kotak(0.62, 0.55, 0.5, W.kuning, 0, 1.18, -0.6, b.akar, undefined, { bevel: 0.03 });
  const kurir = b.benda.splice(0);
  // peti derek: peti kayu berbalok, digantung tali ke lengan yang jauh di atas
  b.kotak(1.0, 0.85, 1.0, W.kayu, 0, 0, 0, b.akar, undefined, { bevel: 0.03 });
  for (const y of [-0.3, 0.3]) b.kotak(1.06, 0.12, 1.06, W.gelap, 0, y, 0, b.akar, undefined, { bevel: 0 });
  b.kotak(0.06, 6, 0.06, W.gelap, 0, 3.4, 0, b.akar, undefined, { bevel: 0 });
  b.kotak(0.24, 0.24, 3, W.kuning, 0, 6.5, 0, b.akar, undefined, { bevel: 0 });
  const peti = b.benda.splice(0);
  // paket di ban berjalan
  b.kotak(0.62, 0.45, 0.62, W.kayu, 0, 0.23, 0, b.akar, undefined, { bevel: 0.02 });
  b.kotak(0.64, 0.47, 0.14, W.merah, 0, 0.23, 0, b.akar, undefined, { bevel: 0 });
  const paket = b.benda.splice(0);
  return { drone, kertas, kurir, peti, paket };
}

// Drone quad kecil yang melayang diam (pengecualian di tes melayang).
function dronePlaza(b, x, y, z, ry, skala = 2.2) {
  b.kelompok("drone", () => {
    const g = b.grup(b.akar, [x, y, z], [0, ry, 0], [skala, skala, skala]);
    b.kotak(0.1, 0.035, 0.14, W.putih, 0, 0, 0, g, undefined, { bevel: 0.008 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.kotak(0.012, 0.012, 0.13, W.gelap, sx * 0.045, 0.005, sz * 0.045, g, [0, sx * sz * Math.PI / 4, 0], { bevel: 0 });
      b.silinder(0.055, 0.003, W.abu, sx * 0.09, 0.0235, sz * 0.09, g);
    }
  });
}

// ---- Cangkang gedung ---------------------------------------------------------------------------
// Dinding belakang dan dua dinding samping berwarna divisi (yang di sisi kamera dipotong, lihat POTONG), tanpa atap,
// lantai berubin. Zona "kulit" untuk ketujuh cangkang: versi detail rendah gedung dari jauh, selalu digambar.
export const zonaKulit = () => "kulit";
const LANTAI_KAYU = new Set(["personal", "kafe"]);
// dinding dan lempeng bertekstur lukis tangan (adegan.js: box projection per 3 m)
const LUKIS = { bevel: 0, bahan: "lukis", isi: "lukis" };
function cangkang(b, G, g, p) {
  const { w, d } = G;
  b.zona(zonaKulit(G.id), () => {
    b.kelompok("gedung", () => {
      for (const { kotak: [x0, x1, y0, y1, z0, z1] } of dindingGedung(G)) {
        b.kotak(x1 - x0, y1 - y0, z1 - z0, G.warna, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, g, undefined, LUKIS);
        // tutup putih di puncak dinding: tanda potongan maket, sama tingginya untuk dinding penuh dan yang dipotong
        const L = TUTUP.lebih;
        b.kotak(x1 - x0 + 2 * L, TUTUP.tebal, z1 - z0 + 2 * L, W.putih, (x0 + x1) / 2, y1 + TUTUP.tebal / 2, (z0 + z1) / 2, g, undefined, { bevel: 0 });
      }
      hiasan(b, p, G, g);
    });
    const kayu = LANTAI_KAYU.has(G.divisi);
    b.tempel({ bentuk: "bidang", ukuran: [w - 2 * DINDING, d - DINDING], isi: kayu ? "papan" : "karpet", bahan: kayu ? "papan" : "karpet", bayang: false, warna: kayu ? W.kayuLantai : G.warna }, kali(g.m, susun([0, 0.009, DINDING / 2], [-Math.PI / 2, 0, 0])));
  });
}

// ---- Hiasan cangkang: jendela, pintu, jam, kornis, tapak, lampu gantung, AC -----------------------------------
// Paket gaya "kampus modern hangat" (docs/look-dev/kampus.md): kotak toon bevel dengan kusen putih, kaca langit pucat, pintu kayu, kornis dan tapak yang menebalkan siluet dari kamera atas. Semua menempel di
// dinding (menonjol 4 sampai 6 cm dari kedua muka) dan masuk zona kulit, jadi tidak menambah draw call.
// Letak calon jendela dihitung dari ukuran gedung; yang bertabrakan dengan poster, rak, atau papan di dinding dicatat
// di TOLAK (hasil tests/stasiun-ukuran.test.mjs) dan dilewati.
const LANGIT = 0xc5dcef, KAYU_PINTU = 0xb98a5c;
const TOLAK = new Set(["biaya-b0", "biaya-t0", "data-t0", "dorongan-b0", "dorongan-b2", "harga-diam-b0", "harga-diam-b1", "harga-diam-b2", "kebiasaan-b1", "kebiasaan-k1", "kelangsungan-b2", "kelangsungan-b3", "tarikan-b0", "tarikan-b1", "tarikan-b2", "kelangsungan-jam", "harga-diam-pintu", "biaya-pintu", "data-pintu", "biaya-k0", "data-k0"].map((i) => `${i}`));
// Di dalam kelompok "gedung" (cangkang): bagian dinding boleh bersinggungan dengan dinding. Mode diagnosis (tes) memberi tiap
// hiasan kelompok sendiri supaya tabrakan dengan poster, rak, dan papan terbaca per nama.
const lingkup = (b, nama, isi) => (globalThis.__DIAG_HIASAN ? b.kelompok(nama, isi) : isi());
function jendela(b, par, id, x, y, z, ry, w = 1.2, h = 1.25) {
  lingkup(b, `jendela-${id}`, () => {
    const n = b.grup(par, [x, y, z], [0, ry, 0]);
    const T = DINDING + 0.1, pol = { bevel: 0, bayang: false };
    b.kotak(w, h, DINDING + 0.04, LANGIT, 0, 0, 0, n, undefined, pol);
    for (const k of [-1, 1]) b.kotak(w + 0.14, 0.07, T, W.putih, 0, k * (h / 2 + 0.035), 0, n, undefined, { bevel: 0 });
    for (const k of [-1, 1]) b.kotak(0.07, h, T, W.putih, k * (w / 2 + 0.035), 0, 0, n, undefined, { bevel: 0 });
    b.kotak(0.06, h - 0.01, T - 0.04, W.putih, 0, 0, 0, n, undefined, pol);
    b.kotak(w - 0.01, 0.06, T - 0.04, W.putih, 0, 0.1, 0, n, undefined, pol);
    b.kotak(w + 0.3, 0.05, T + 0.1, W.putih, 0, -h / 2 - 0.095, 0, n, undefined, { bevel: 0 });
  });
}
function pintu(b, par, id, x, z, ry, w = 1.0, h = 2.2) {
  lingkup(b, `pintu-${id}`, () => {
    const n = b.grup(par, [x, 0, z], [0, ry, 0]);
    const T = DINDING + 0.1;
    b.kotak(w - 0.1, h - 0.07, DINDING + 0.05, KAYU_PINTU, 0, 0.01 + (h - 0.07) / 2, 0, n, undefined, { bevel: 0 });
    for (const k of [-1, 1]) b.kotak(0.08, h - 0.01, T, W.putih, k * (w / 2), 0.005 + (h - 0.01) / 2, 0, n, undefined, { bevel: 0 });
    b.kotak(w + 0.16, 0.08, T, W.putih, 0, h + 0.04 - 0.06, 0, n, undefined, { bevel: 0 });
    b.kotak(0.46, 0.7, DINDING + 0.056, LANGIT, 0, 1.45, 0, n, undefined, { bevel: 0, bayang: false });
    for (const k of [-1, 1]) b.bola(0.035, W.amber, w / 2 - 0.2, 1.05, k * (DINDING / 2 + 0.05), n, { bayang: false });
  });
}
function jam(b, par, id, x, y, z) {
  lingkup(b, `jam-${id}`, () => {
    const n = b.grup(par, [x, y, z], [Math.PI / 2, 0, 0]);
    b.silinder(0.24, 0.05, W.putih, 0, 0.025, 0, n);
    b.silinder(0.2, 0.052, W.kertas, 0, 0.026, 0, n, undefined, { bayang: false });
    b.kotak(0.018, 0.012, 0.14, W.gelap, 0, 0.054, -0.06, n, undefined, { bevel: 0, bayang: false });
    b.kotak(0.012, 0.012, 0.1, W.gelap, 0.045, 0.054, 0.0, n, [0, Math.PI / 2, 0], { bevel: 0, bayang: false });
  });
}
function hiasan(b, p, G, g) {
  const { w, d } = G, zb = -d / 2 + DINDING / 2, xs = (n, lebar) => Array.from({ length: n }, (_, i) => (n === 1 ? 0 : -lebar / 2 + (lebar * i) / (n - 1)));
  // pintu di dinding samping yang penuh (sisi jauh dari kamera); dinding di sisi kamera dipotong setinggi POTONG
  const sp = -sisiDekat(G);
  lingkup(b, `kornis-${G.id}`, () => {
    // tapak di kaki dinding, menonjol 4 cm dari muka luar
    b.kotak(w + 0.08, 0.32, 0.04, W.pilar, 0, 0.16, -d / 2 - 0.02, g, undefined, { bevel: 0, bayang: false });
    b.kotak(0.04, 0.32, d, W.pilar, -sp * (w / 2 + 0.02), 0.16, 0, g, undefined, { bevel: 0, bayang: false });
    // sisi pintu: tapak diberi celah selebar kusen pintu (kusen menonjol 12 cm)
    const zp = d / 2 - 1.3, [a0, a1, b0, b1] = [-d / 2, zp - 0.7, zp + 0.7, d / 2];
    b.kotak(0.04, 0.32, a1 - a0, W.pilar, sp * (w / 2 + 0.02), 0.16, (a0 + a1) / 2, g, undefined, { bevel: 0, bayang: false });
    b.kotak(0.04, 0.32, b1 - b0, W.pilar, sp * (w / 2 + 0.02), 0.16, (b0 + b1) / 2, g, undefined, { bevel: 0, bayang: false });
  });
  const ada = (id) => !TOLAK.has(id);
  xs(Math.max(1, Math.floor((w - 3.4) / 3.2) + 1), w - 3.6).forEach((x, k) => ada(`${G.id}-b${k}`) && jendela(b, g, `${G.id}-b${k}`, x, 1.75, zb, 0));
  // jendela hanya di dinding samping yang penuh
  for (const [sx, nama] of [[-1, "k"], [1, "t"]]) if (sx === sp) xs(2, d - 4.4).forEach((z, k) => ada(`${G.id}-${nama}${k}`) && jendela(b, g, `${G.id}-${nama}${k}`, sx * (w / 2 - DINDING / 2), 1.75, z - 0.5, -sx * Math.PI / 2));
  if (ada(`${G.id}-pintu`)) pintu(b, g, G.id, sp * (w / 2 - DINDING / 2), d / 2 - 1.3, -sp * Math.PI / 2);
  if (ada(`${G.id}-jam`)) jam(b, g, G.id, 0, 2.75, -d / 2 + DINDING + 0.025);
}

// ---- Interior tambahan per divisi (putaran 3 kampus, 9 Des 2026) ------------------------------------
// Rak, poster, tanaman, sofa, lampu lantai, papan pengumuman, peti, dan meja kerja di pinggir ruang: di luar inti isi
// tokoh (naskah.js sudutGedung), jadi tidak menutupi aktor. Setiap calon diberi nomor per gedung; calon yang
// bertabrakan dengan isi lama atau menutupi tokoh dicoret lewat TERIMA (hasil tests/stasiun-ukuran.test.mjs dan
// tests/keramaian.test.mjs, dicoba satu per satu lewat globalThis.__DIAG_TAMBAHAN).
// warna latar poster tambahan: bukan warna W.*, supaya tidak sama dengan poster lama di gedung mana pun (tes poster tidak berulang)
const AKSEN = [0xe9c46a, 0x8ab17d, 0xe76f51, 0x6c8ead, 0xb5838d, 0x84a59d];
function kandidat(G) {
  const { w, d } = G, xr = w / 2 - DINDING, zb = -d / 2 + DINDING, zf = d / 2, a = (i) => AKSEN[i % AKSEN.length];
  const h = [...G.id].reduce((n, c) => n + c.charCodeAt(0), 0);
  const frame = (i) => [[0.5, 0.35 + ((h + i * 3) % 5) * 0.1, 0.3 + ((h + i) % 4) * 0.1, 0.35, W.putih], [0.3 + ((h * i) % 4) * 0.1, 0.22, 0.25 + (i % 3) * 0.1, 0.15, W.gelap]];
  const umum = [
    (b, p, g) => p.tanaman(g, xr - 0.4, zf - 0.5, "lidah"),
    (b, p, g) => p.tanaman(g, -xr + 0.4, zf - 0.5, "lidah"),
    (b, p, g) => p.poster(g, -xr, 1.75, -1.25, 0.7, 0.9, a(h + 1), frame(1), Math.PI / 2),
    (b, p, g) => p.poster(g, xr, 1.75, -1.25, 0.7, 0.9, a(h + 2), frame(2), -Math.PI / 2),
    (b, p, g) => p.poster(g, -xr, 1.75, d / 2 - 1.2, 0.7, 0.9, a(h + 3), frame(3), Math.PI / 2),
    (b, p, g) => p.rak(g, -xr + 0.17, 0.2, Math.PI / 2, 1.0, 1.5, 2),
    (b, p, g) => p.rak(g, xr - 0.17, 0.0, -Math.PI / 2, 0.8, 1.5, 3),
    (b, p, g) => p.sofa(g, -xr + 1.3, zb + 0.8, Math.PI, 1.6, a(4)),
    (b, p, g) => b.kelompok("lampu-lantai", () => { b.silinder(0.14, 0.02, W.gelap, xr - 0.4, 0.01, zb + 0.4, g); b.silinder(0.015, 1.5, W.gelap, xr - 0.4, 0.77, zb + 0.4, g); b.silinder(0.15, 0.22, W.kuning, xr - 0.4, 1.62, zb + 0.4, g); b.bola(0.05, W.amber, xr - 0.4, 1.5, zb + 0.4, g, { bahan: "lampu", bayang: false }); }),
    (b, p, g) => p.tanaman(g, -xr + 0.4, zb + 0.4, "besar"),
    (b, p, g) => b.tempel({ bentuk: "bidang", ukuran: [3, 2], isi: "karpet", bahan: "karpet", bayang: false, warna: a(2) }, kali(g.m, susun([0, 0.012, 0.4], [-Math.PI / 2, 0, 0]))),
    (b, p, g) => b.kelompok("papan-pengumuman", () => { b.kotak(1.0, 0.7, 0.03, W.kayu, w / 4, 1.9, zb + 0.015, g, undefined, { bevel: 0 }); for (let i = 0; i < 5; i++) b.kotak(0.18, 0.22, 0.004, [W.putih, W.kuning, W.pink, W.biru, W.hijau][i], w / 4 - 0.35 + i * 0.17, 1.9 + (i % 2 ? 0.1 : -0.08), zb + 0.032, g, undefined, { bevel: 0 }); }),
  ];
  const khusus = {
    ops: [(b, p, g) => b.kelompok("peti", () => { for (const [z, y] of [[d / 4, 0.25], [d / 4, 0.75], [d / 4 - 0.65, 0.25]]) b.kotak(0.6, 0.5, 0.5, W.kayu, xr - 0.45, y, z, g, undefined, { bevel: 0.01 }); })],
    iot: [(b, p, g) => p.meja(b.grup(g, [-xr + 0.55, 0, -0.4], [0, Math.PI / 2, 0]), 1.6, 0.7)],
    erp: [(b, p, g) => b.kelompok("lemari-arsip", () => { for (const k of [0, 1, 2]) b.kotak(0.5, 1.3, 0.6, W.abu, -xr + 0.35, 0.65, 0.2 + k * 0.62, g, undefined, { bevel: 0.01 }); })],
  };
  return [...umum, ...(khusus[G.divisi] ?? [])];
}
const TERIMA = new Set(["dorongan:0", "dorongan:1", "dorongan:10", "harga-diam:1", "harga-diam:10", "tarikan:1", "tarikan:10", "biaya:8", "biaya:10", "kelangsungan:1", "kelangsungan:8", "kelangsungan:10", "data:0", "data:10", "data:12", "kebiasaan:8", "kebiasaan:10", "kebiasaan:12", "dorongan:2", "dorongan:4", "harga-diam:2", "harga-diam:3", "harga-diam:4", "harga-diam:6", "tarikan:2", "tarikan:3", "tarikan:4", "tarikan:5", "tarikan:6", "biaya:4", "biaya:5", "biaya:6", "kelangsungan:2", "kelangsungan:4", "kelangsungan:5", "data:4", "data:6", "kebiasaan:2", "kebiasaan:3", "kebiasaan:4", "kebiasaan:6"]);
function tambahan(b, p, G, g) {
  kandidat(G).forEach((f, i) => { const k = `${G.id}:${i}`; if (globalThis.__DIAG_TAMBAHAN ? globalThis.__DIAG_TAMBAHAN(k) : TERIMA.has(k)) f(b, p, g); });
}

// ---- Isi gedung per divisi -----------------------------------------------------------------------
// Koordinat setempat gedung. Lajur dari pose kamera babak ke sisi terbuka dibiarkan kosong: kamera
// datang dan pergi lewat situ (tests/stasiun-kantor.test.mjs, lajur masuk).
const dalamBelakang = (G) => -G.d / 2 + DINDING;
const dalamKanan = (G) => G.w / 2 - DINDING;
// Muka dalam dinding samping yang setinggi penuh (sisi jauh dari kamera) dan putaran benda dinding yang menempel di sana:
// benda yang digantung (pratinjau unggahan, papan tulis) harus di dinding ini, karena dinding sisi kamera dipotong.
const dalamPenuh = (G) => -sisiDekat(G) * (G.w / 2 - DINDING);
const hadapPenuh = (G) => (sisiDekat(G) > 0 ? Math.PI / 2 : -Math.PI / 2);
const ISI = {
  // 1. Alat personal: studio rumahan, sofa, meja rendah, rak buku, lampu berdiri.
  personal(b, p, G, g) {
    const zb = dalamBelakang(G);
    b.tempel({ bentuk: "bidang", ukuran: [3.4, 2.2], isi: "karpet", bahan: "karpet", bayang: false, warna: W.sage }, kali(g.m, susun([2.6, 0.012, -2.5], [-Math.PI / 2, 0, 0])));
    p.sofa(g, 2.6, -3.1, Math.PI, 1.8, W.ungu);
    p.orang(g, 2.2, -3.15, true, W.hijau, { pose: "diam", hadap: Math.PI });
    b.kelompok("meja-rendah", () => {
      b.kotak(0.9, 0.04, 0.5, W.kayu, 2.6, 0.38, -2.0, g, undefined, { bevel: 0.006 });
      b.kotak(0.8, 0.36, 0.4, W.gelap, 2.6, 0.18, -2.0, g, undefined, { bevel: 0 });
    });
    p.gelas(g, 2.4, 0.4, -2.05, W.kuning);
    b.kelompok("lampu-berdiri", () => {
      b.silinder(0.16, 0.02, W.gelap, 4.3, 0.01, -3.4, g);
      b.silinder(0.015, 1.4, W.gelap, 4.3, 0.72, -3.4, g);
      b.silinder(0.16, 0.24, W.kuning, 4.3, 1.54, -3.4, g);
      b.bola(0.05, W.amber, 4.3, 1.45, -3.4, g, { bahan: "lampu", bayang: false });
    });
    p.rak(g, dalamKanan(G) - 0.17, -0.6, -Math.PI / 2, 0.9, 1.8, 1);
    p.tanaman(g, -4.3, -3.35, "besar");
    p.tanaman(g, 4.3, 1.4, "lidah");
    p.poster(g, -3.2, 1.75, zb, 0.8, 0.6, W.biru, [[0.3, 0.6, 0.3, 0.5, W.kuning], [0.68, 0.35, 0.4, 0.3, W.putih]]);
    p.poster(g, 2.6, 1.95, zb, 0.5, 0.65, W.pink, [[0.5, 0.55, 0.6, 0.45, W.merah]]);
  },
  // 2. Situs dan profil: acara jejaring, layar profil besar, meja tinggi, orang berkenalan.
  situs(b, p, G, g) {
    const zb = dalamBelakang(G);
    b.kelompok("layar-dinding", () => b.kotak(2.4, 1.36, 0.04, W.gelap, -1.4, 1.75, zb + 0.02, g, undefined, { bevel: 0 }));
    b.bidang(2.28, 1.24, "profil", "layar", -1.4, 1.75, zb + 0.039, g);
    for (const [x, z] of [[-2.6, -0.9], [-3.0, 1.6]])
      b.kelompok("meja-tinggi", () => {
        b.silinder(0.22, 0.02, W.gelap, x, 0.01, z, g);
        b.silinder(0.035, 1.03, W.gelap, x, 0.535, z, g);
        b.silinder(0.34, 0.03, W.putih, x, 1.065, z, g);
      });
    p.orang(g, -3.32, -0.9, false, W.kuning, { pose: "bicara", hadap: -Math.PI / 2 });
    p.orang(g, -1.88, -0.9, false, W.ungu, { pose: "gelas", hadap: Math.PI / 2 });
    p.orang(g, -3.72, 1.6, false, W.hijau, { pose: "laptop", hadap: -Math.PI / 2 });
    p.orang(g, -2.28, 1.6, false, W.putih, { pose: "bicara", hadap: Math.PI / 2 });
    b.kelompok("spanduk", () => {
      b.kotak(0.85, 0.08, 0.28, W.gelap, -4.2, 0.04, 2.7, g, undefined, { bevel: 0 });
      b.kotak(0.8, 1.9, 0.03, W.biru, -4.2, 0.08 + 0.95, 2.7, g, undefined, { bevel: 0 });
      b.kotak(0.5, 0.5, 0.004, W.putih, -4.2, 1.5, 2.716, g, undefined, { bevel: 0 });
    });
    p.meja(b.grup(g, [-3.4, 0, -3.1], [0, 0, 0]), 1.4, 0.7);
    for (let i = 0; i < 4; i++) p.catatan(g, -3.75 + i * 0.12, 0.75 + 0.003 * 0, -3.05, i % 2 ? W.putih : W.biru, 0.1 * i);
    p.potKecil(g, -2.9, 0.75, -3.2);
    p.tanaman(g, 4.3, -3.3, "semak");
    p.tanaman(g, 4.3, 3.3, "lidah");
    p.poster(g, 3.0, 1.8, zb, 0.7, 0.9, W.kuning, [[0.5, 0.62, 0.7, 0.35, W.putih], [0.5, 0.25, 0.4, 0.15, W.gelap]]);
  },
  // 3. Kafe: meja kasir di dinding belakang, konter kopi, papan menu, antrean, meja bundar.
  kafe(b, p, G, g) {
    const zb = dalamBelakang(G);
    b.kelompok("konter", () => {
      b.kotak(4.4, 1.0, 0.7, W.putih, -2.9, 0.5, zb + 0.35, g, undefined, { bevel: 0.01 });
      b.kotak(4.5, 0.04, 0.75, W.kayu, -2.9, 1.02, zb + 0.375, g, undefined, { bevel: 0.005 });
    });
    b.kelompok("mesin-kopi", () => {
      b.kotak(0.55, 0.45, 0.42, W.gelap, -3.7, 1.04 + 0.225, zb + 0.3, g, undefined, { bevel: 0.02 });
      b.kotak(0.4, 0.06, 0.12, W.abu, -3.7, 1.04 + 0.07, zb + 0.56, g, undefined, { bevel: 0 });
    });
    b.kelompok("penggiling", () => {
      b.silinder(0.1, 0.32, W.gelap, -3.0, 1.04 + 0.16, zb + 0.3, g);
      b.silinder(0.08, 0.14, W.kayu, -3.0, 1.36 + 0.07, zb + 0.3, g);
    });
    b.kelompok("etalase", () => {
      b.kotak(1.2, 0.08, 0.5, W.putih, -1.6, 1.08, zb + 0.35, g, undefined, { bevel: 0 });
      for (let i = 0; i < 5; i++) b.bola(0.06, [W.kayu, W.pink, W.kuning][i % 3], -2.05 + i * 0.22, 1.12 + 0.06, zb + 0.35, g);
    });
    for (const [x, w2] of [[-4.5, W.putih], [-4.25, W.pink]]) p.gelas(g, x, 1.04, zb + 0.45, w2);
    p.poster(g, -2.9, 2.35, zb, 2.4, 0.8, W.gelap, [[0.2, 0.7, 0.3, 0.06, W.putih], [0.2, 0.5, 0.3, 0.06, W.putih], [0.2, 0.3, 0.3, 0.06, W.putih], [0.7, 0.7, 0.3, 0.06, W.kuning], [0.7, 0.5, 0.3, 0.06, W.putih], [0.7, 0.3, 0.3, 0.06, W.putih]]);
    // barista di depan mesin kopi, antrean menyerong menjauh dari kamera kasir
    p.orang(g, -3.7, zb + 1.05, false, W.gelap, { pose: "diam" });
    [[-0.45, -2.9, 0.2], [-1.05, -2.05, 0.35], [-1.6, -1.2, 0.5], [-2.1, -0.35, 0.6]].forEach(([x, z, h], i) => p.orang(g, x, z, false, [W.biru, W.ungu, W.hijau, W.kuning][i], { pose: i === 1 ? "gelas" : i === 2 ? "laptop" : "diam", hadap: h }));
    for (const z of [1.4, 3.3])
      b.kelompok("meja-bundar", () => {
        b.silinder(0.12, 0.02, W.gelap, -3.9, 0.01, z, g);
        b.silinder(0.03, 0.7, W.gelap, -3.9, 0.37, z, g);
        b.silinder(0.36, 0.03, W.kayu, -3.9, 0.735, z, g);
      });
    for (const z of [1.4, 3.3]) {
      p.kursi(g, -3.9, z + 0.62);
      p.orang(g, -3.9, z + 0.62, true, z > 2 ? W.pink : W.biru, { pose: "ketik" });
      p.gelas(g, -3.75, 0.75, z - 0.05, W.putih);
    }
    p.tanaman(g, 4.8, -3.8, "semak");
    p.tanaman(g, 4.8, 3.9, "besar");
    p.poster(g, 3.6, 1.9, zb, 0.6, 0.8, W.kuning, [[0.5, 0.6, 0.5, 0.4, W.merah]]);
  },
  // 4. Studio konten: latar foto, lampu cincin, kamera bertripod, dinding pratinjau unggahan.
  konten(b, p, G, g) {
    const zb = dalamBelakang(G);
    const xk = dalamKanan(G);
    b.kelompok("latar-foto", () => {
      b.kotak(3.0, 2.7, 0.03, W.pink, -2.6, 0.1 + 1.35, zb + 0.015, g, undefined, { bevel: 0 });
      b.kotak(3.2, 0.1, 0.1, W.gelap, -2.6, 2.85, zb + 0.05, g, undefined, { bevel: 0 });
    });
    b.tempel({ bentuk: "bidang", ukuran: [3.0, 1.6], isi: "karpet", bahan: "karpet", bayang: false, warna: W.pink }, kali(g.m, susun([-2.6, 0.012, zb + 0.82], [-Math.PI / 2, 0, 0])));
    p.orang(g, -2.6, -3.0, false, W.kuning, { pose: "bicara", hadap: Math.PI });
    b.kelompok("tripod", () => {
      b.silinder(0.24, 0.02, W.gelap, -2.6, 0.01, -0.4, g);
      b.silinder(0.02, 1.38, W.gelap, -2.6, 0.71, -0.4, g);
      b.kotak(0.16, 0.11, 0.2, W.gelap, -2.6, 1.455, -0.4, g, undefined, { bevel: 0.01 });
      b.silinder(0.04, 0.06, W.abu, -2.6, 1.455, -0.52, g, [Math.PI / 2, 0, 0]);
    });
    b.kelompok("lampu-cincin", () => {
      b.silinder(0.22, 0.02, W.gelap, -1.3, 0.01, -1.4, g);
      b.silinder(0.02, 1.25, W.gelap, -1.3, 0.645, -1.4, g);
      b.torus(0.33, 0.04, W.putih, -1.3, 1.6, -1.4, g, [0, 0.5, 0]);
    });
    b.kelompok("kotak-cahaya", () => {
      b.silinder(0.22, 0.02, W.gelap, -4.4, 0.01, -1.6, g);
      b.silinder(0.02, 1.3, W.gelap, -4.4, 0.67, -1.6, g);
      b.kotak(0.6, 0.6, 0.32, W.putih, -4.4, 1.62, -1.6, g, [0, 0.6, 0], { bevel: 0.02 });
    });
    // dinding pratinjau: sembilan unggahan, satu meledak (hati merah), satu sepi
    const latar = [W.biru, W.kuning, W.hijau, W.ungu, W.pink, W.sage, W.amber, W.pasir, W.karpetKerja];
    for (let i = 0; i < 9; i++) {
      const [kol, bar] = [i % 3, Math.floor(i / 3)];
      p.poster(g, dalamPenuh(G), 1.2 + bar * 0.62, -3.1 + kol * 0.62, 0.48, 0.5, latar[i], i === 4 ? [[0.5, 0.5, 0.36, 0.32, W.merah]] : [[0.5, 0.42, 0.6, 0.4, W.putih]], hadapPenuh(G));
    }
    p.mejaKerja(g, -4.2, 2.6, Math.PI / 2, { layar: "iklanHp", baju: W.ungu, pena: true });
    p.tanaman(g, -4.9, 3.9, "lidah");
    p.tanaman(g, 4.8, 3.8, "besar");
    p.tanaman(g, 0.4, -3.85, "semak");
  },
  // 5. ERP: maket pelabuhan sampai bandara, layar dasbor dinding, empat meja bagian (keuangan,
  // operasional, pemasaran, admin), lemari arsip.
  erp(b, p, G, g) {
    const zb = dalamBelakang(G);
    const xk = dalamKanan(G);
    b.kelompok("layar-dinding", () => b.kotak(5.0, 1.45, 0.04, W.gelap, 2.6, 2.0, zb + 0.02, g, undefined, { bevel: 0 }));
    b.bidang(2.35, 1.3, "stok", "layar", 1.38, 2.0, zb + 0.039, g);
    b.bidang(2.35, 1.3, "grafik", "layar", 3.82, 2.0, zb + 0.039, g);
    for (const [x, o] of [[1.0, { layar: "lembar", baju: W.hijau, kertas: true }], [2.6, { layar: "stok", baju: W.kuning, pena: true }], [4.2, { layar: "grafik", baju: W.ungu, pot: true }]]) p.mejaKerja(g, x, -3.55, 0, o);
    p.mejaKerja(g, -5.9, 1.6, Math.PI / 2, { layar: "layanan", baju: W.biru, gelas: W.merah });
    maket(b, g, 3.2, 1.6);
    // penyaji berdiri di sisi terbuka dan menunjuk maket ke belakang (-z); di sisi barat maket kamera perpindahan "layar" lewat 0,5 m darinya
    p.orang(g, 3.2, 3.3, false, W.pink, { pose: "papan", hadap: 0 });
    p.orang(g, 5.6, 2.2, false, W.biru, { pose: "laptop", hadap: Math.PI / 2 });
    for (const [z, benih] of [[-1.6, 5], [-0.6, 6]]) p.rak(g, xk - 0.17, z, -Math.PI / 2, 0.9, 1.8, benih);
    p.tanaman(g, -6.3, -4.3, "besar");
    p.tanaman(g, 6.3, 4.4, "semak");
  },
  // 6. Tiket dan AI: ruang server kaca dari meja babak, papan kanban, meja dukungan.
  ops(b, p, G, g) {
    const xk = dalamKanan(G);
    p.papanTulis(g, dalamPenuh(G), 1.6, -2.0, 1.8, 1.0, hadapPenuh(G), 4);
    p.mejaKerja(g, 3.9, 0.4, 0, { layar: "tiket", baju: W.kuning, pena: true });
    p.mejaKerja(g, 3.9, 2.6, 0, { layar: "layanan", baju: W.pink, kertas: true });
    p.orang(g, 2.3, 3.2, false, W.ungu, { pose: "bicara", hadap: -2.2 });
    p.tanaman(g, 4.9, -3.4, "lidah");
    p.tanaman(g, -4.9, 3.4, "besar");
  },
  // 7. Perangkat dan IoT: kandang uji drone berjaring, meja kerja perakitan, rak suku cadang.
  iot(b, p, G, g) {
    const zb = dalamBelakang(G);
    const [kx0, kx1, kz0, kz1] = [1.4, 4.4, -3.4, -0.4];
    b.kelompok("kandang-drone", () => {
      for (const x of [kx0, kx1]) for (const z of [kz0, kz1]) b.silinder(0.03, 2.6, W.gelap, x, 1.3, z, g);
      for (const z of [kz0, kz1]) b.kotak(kx1 - kx0 + 0.06, 0.06, 0.06, W.gelap, (kx0 + kx1) / 2, 2.63, z, g, undefined, { bevel: 0 });
      for (const x of [kx0, kx1]) b.kotak(0.06, 0.06, kz1 - kz0, W.gelap, x, 2.63, (kz0 + kz1) / 2, g, undefined, { bevel: 0 });
    });
    for (const [w2, x, z, ry] of [[kx1 - kx0, (kx0 + kx1) / 2, kz1, 0], [kz1 - kz0, kx0, (kz0 + kz1) / 2, Math.PI / 2]]) b.tempel({ bentuk: "bidang", ukuran: [w2 - 0.06, 2.55], bahan: "kaca", bayang: false, warna: W.putih }, kali(g.m, susun([x, 1.3, z], [0, ry, 0])));
    b.tempel({ bentuk: "bidang", ukuran: [2.8, 2.8], isi: "karpet", bahan: "karpet", bayang: false, warna: W.kuning }, kali(g.m, susun([(kx0 + kx1) / 2, 0.012, (kz0 + kz1) / 2], [-Math.PI / 2, 0, 0])));
    const [dx, , dz] = keDuniaGedung(G, [(kx0 + kx1) / 2, 0, (kz0 + kz1) / 2]);
    dronePlaza(b, dx, G.h + 1.5, dz, 0.3, 2.0);
    b.kelompok("meja-rakit", () => {
      b.kotak(2.6, 0.05, 0.62, W.kayu, -3.3, 0.875, zb + 0.31, g, undefined, { bevel: 0.006 });
      for (const sx of [-1, 1]) b.kotak(0.06, 0.85, 0.56, W.gelap, -3.3 + sx * 1.2, 0.425, zb + 0.31, g, undefined, { bevel: 0 });
    });
    for (let i = 0; i < 4; i++) b.kelompok("kotak-komponen", () => b.kotak(0.22, 0.1, 0.16, [W.biru, W.merah, W.hijau, W.kuning][i], -4.2 + i * 0.3, 0.9 + 0.05, zb + 0.25, g, undefined, { bevel: 0.01 }));
    p.laptop(g, -2.6, 0.9, zb + 0.34, 0);
    p.rak(g, -dalamKanan(G) + 0.17, 1.6, Math.PI / 2, 0.9, 1.8, 7);
    p.orang(g, 1.0, 1.4, false, W.hijau, { pose: "laptop", hadap: -0.6 });
    p.tanaman(g, 5.4, 3.4, "semak");
    p.tanaman(g, -5.4, 3.4, "lidah");
    p.poster(g, 0.2, 1.8, zb, 0.7, 0.5, W.hijau, [[0.3, 0.5, 0.3, 0.6, W.putih], [0.72, 0.5, 0.3, 0.3, W.amber]]);
  },
};

// Radar bundar di puncak menara bandara maket ERP (koordinat setempat gedung ERP; maket di (3,2, 1,6)).
const RADAR_SETEMPAT = { r: 0.075, p: [3.2 + 1.45, 0.78 + 0.386, 1.6 - 0.25] };
export const RADAR = (() => {
  const G = gedungBabak("kelangsungan");
  return { c: keDuniaGedung(G, RADAR_SETEMPAT.p), r: RADAR_SETEMPAT.r };
})();

// Maket kota mini 1:100 di atas meja: pelabuhan (air, kapal, derek, peti kemas), jalan, gudang,
// gedung kantor, bandara (landasan, terminal, menara, pesawat). Satu ERP menghubungkan semuanya.
function maket(b, g, x, z) {
  b.kelompok("maket", () => {
    const m = b.grup(g, [x, 0, z], [0, 0, 0]);
    b.kotak(3.4, 0.78, 1.9, W.putih, 0, 0.39, 0, m, undefined, { bevel: 0.01 });
    const atas = 0.78;
    b.kotak(3.3, 0.02, 1.8, W.sage, 0, atas + 0.01, 0, m, undefined, { bevel: 0 });
    b.kotak(1.0, 0.012, 1.6, W.biru, -1.1, atas + 0.026, 0.0, m, undefined, { bevel: 0 });
    b.kotak(0.42, 0.06, 0.16, W.merah, -1.15, atas + 0.062, 0.35, m, undefined, { bevel: 0.005 });
    for (let i = 0; i < 3; i++) b.kotak(0.1, 0.05, 0.08, [W.biru, W.kuning, W.hijau][i], -1.29 + i * 0.12, atas + 0.117, 0.35, m, undefined, { bevel: 0 });
    b.kotak(0.04, 0.42, 0.04, W.kuning, -0.52, atas + 0.23, -0.2, m, undefined, { bevel: 0 });
    b.kotak(0.5, 0.03, 0.04, W.kuning, -0.7, atas + 0.455, -0.2, m, undefined, { bevel: 0 });
    for (let i = 0; i < 6; i++) b.kotak(0.12, 0.06, 0.08, [W.merah, W.biru, W.kuning][i % 3], -0.35 + (i % 3) * 0.13, atas + 0.05 + Math.floor(i / 3) * 0.06, -0.55, m, undefined, { bevel: 0 });
    b.kotak(0.06, 0.006, 1.7, W.abu, 0.0, atas + 0.023, 0, m, undefined, { bevel: 0 });
    b.kotak(0.5, 0.2, 0.35, W.kayu, 0.35, atas + 0.12, 0.45, m, undefined, { bevel: 0.005 });
    for (let i = 0; i < 3; i++) b.kotak(0.14, 0.18 + i * 0.1, 0.14, [W.abu, W.ungu, W.biru][i], 0.3 + i * 0.2, atas + 0.11 + i * 0.05, -0.45, m, undefined, { bevel: 0 });
    b.kotak(1.2, 0.006, 0.16, W.abu, 1.0, atas + 0.023, 0.55, m, undefined, { bevel: 0 });
    b.kotak(0.4, 0.12, 0.26, W.putih, 1.1, atas + 0.08, 0.05, m, undefined, { bevel: 0.005 });
    b.silinder(0.03, 0.3, W.hijau, 1.45, atas + 0.17, -0.25, m);
    b.kotak(0.1, 0.06, 0.1, W.biru, 1.45, atas + 0.35, -0.25, m, undefined, { bevel: 0 });
    // radar bundar di puncak menara bandara: pintu keluar perpindahan "layar" dari studio konten
    b.silinder(RADAR_SETEMPAT.r, 0.006, W.putih, 1.45, atas + 0.383, -0.25, m, undefined, { bahan: "lampu", bayang: false });
    for (const px of [0.75, 1.3]) {
      b.kotak(0.22, 0.03, 0.05, W.putih, px, atas + 0.041, 0.55, m, undefined, { bevel: 0 });
      b.kotak(0.05, 0.012, 0.2, W.putih, px, atas + 0.062, 0.55, m, undefined, { bevel: 0 });
    }
  });
}

// ---- Gedung yang digambar rinci ------------------------------------------------------------------
// Cangkang ketujuh gedung (dinding, atap, lantai) selalu digambar: itulah versi detail rendah gedung
// yang jauh. Isi gedung (zona = id babaknya) hanya bila kamera dalam DEKAT m dari tapaknya, diukur
// juga ke atas dari puncak dinding. Gedung di luar bingkai dibuang frustum culling three.js, karena
// tiap zona punya mesh sendiri (adegan.js).
export const DEKAT = 28;
export function jarakGedung(G, p) {
  const [x, , z] = keSetempat(G, p);
  return Math.hypot(Math.max(0, Math.abs(x) - G.w / 2), Math.max(0, p[1] - TINGGI), Math.max(0, Math.abs(z) - G.d / 2));
}
export function zonaDetail(p) {
  const hasil = new Set(["kampus", "kulit"]);
  for (const G of GEDUNG) if (jarakGedung(G, p) < DEKAT) hasil.add(G.id);
  return hasil;
}
// Kotak bayangan: gedung terdekat (cangkang dan sekelilingnya 4 m), atau seluruh podium bila kamera
// tinggi di atas atap atau jauh dari semua gedung. Kunci dipakai adegan.js untuk menghitung ulang peta
// bayangan hanya saat kotaknya berganti.
export function kotakBayang(p) {
  const G = GEDUNG.reduce((a, g) => (jarakGedung(g, p) < jarakGedung(a, p) ? g : a));
  if (keSetempat(G, p)[1] > TINGGI + 4 || jarakGedung(G, p) > 6) return { kunci: "podium", min: [PODIUM.x0, -0.2, PODIUM.z0], max: [PODIUM.x1, MENARA.tiang + MENARA.suar, PODIUM.z1] };
  const sudut = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) sudut.push(keDuniaGedung(G, [sx * (G.w / 2 + 4), 0, sz * (G.d / 2 + 4)]));
  return { kunci: G.id, min: [Math.min(...sudut.map((q) => q[0])), -0.2, Math.min(...sudut.map((q) => q[2]))], max: [Math.max(...sudut.map((q) => q[0])), G.h + TINGGI + TUTUP.tebal, Math.max(...sudut.map((q) => q[2]))] };
}
