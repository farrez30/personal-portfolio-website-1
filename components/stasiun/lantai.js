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

export const LANTAI = { lebar: 40, dalam: 8, tinggi: 3.3 };

// Warna pastel (lembar look-dev, PALET previs sesudah dipetakan dari clay).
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
  const simpul = (m) => ({ m });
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
  const tambahkan = (par, data, pos, rot, skala) => {
    const m = kali(par.m, susun(pos, rot, skala));
    const o = { ...data, m, ...(aktif ? { kel: aktif } : {}) };
    benda.push(o);
    return o;
  };
  const grup = (par, pos, rot, skala) => simpul(kali(par.m, susun(pos, rot, skala)));
  // Benda keras: bevel 10% sisi terpendek, hanya bila sisi itu cukup tebal untuk terlihat (2 cm).
  const bevel = (w, h, d) => {
    const s = Math.min(w, h, d);
    return s >= 0.02 ? +(s * 0.1).toFixed(4) : 0;
  };
  return {
    benda,
    akar,
    grup,
    kelompok,
    kotak: (w, h, d, warna, x = 0, y = 0, z = 0, par = akar, rot, o = {}) =>
      tambahkan(par, { bentuk: "kotak", ukuran: [w, h, d], warna, bevel: o.bevel ?? bevel(w, h, d), bayang: o.bayang ?? true, bahan: o.bahan ?? "toon" }, [x, y, z], rot),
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
      return tambahkan({ m: kali(par.m, m) }, { bentuk: "kapsul", ukuran: [r, pjg], warna, bayang: true, bahan: "toon", rendah: true }, [0, 0, 0]);
    },
    torus: (r, tabung, warna, x = 0, y = 0, z = 0, par = akar, rot) => tambahkan(par, { bentuk: "torus", ukuran: [r, tabung], warna, bayang: true, bahan: "toon" }, [x, y, z], rot),
    // Bidang bergambar dari atlas: `isi` = kunci gambar (dunia.js menggambar atlasnya).
    bidang: (w, h, isi, bahan, x = 0, y = 0, z = 0, par = akar, rot) => tambahkan(par, { bentuk: "bidang", ukuran: [w, h], isi, bahan, bayang: bahan === "kertas", warna: 0xffffff }, [x, y, z], rot),
    // Karpet atau lantai kayu datar: kotak lantai [x0, x1] x [z0, z1], warna zona. Ubinnya dari tekstur
    // berulang (adegan.js menskalakan UV menurut ukuran), jadi satu bahan untuk semua zona.
    karpet: (x0, x1, z0, z1, warna, y = 0.007, bahan = "karpet") =>
      tambahkan(akar, { bentuk: "bidang", ukuran: [x1 - x0, z1 - z0], isi: bahan, bahan, bayang: false, warna }, [(x0 + x1) / 2, y, (z0 + z1) / 2], [-Math.PI / 2, 0, 0]),
    tabung: (titik, r, warna, par = akar) => tambahkan(par, { bentuk: "tabung", titik, ukuran: [r], warna, bayang: true, bahan: "toon" }, [0, 0, 0]),
    tempel: (data, m) => {
      benda.push({ ...data, m, ...(aktif ? { kel: aktif } : {}) });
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
    b.kotak(0.18, 0.012, 0.14, W.gelap, 0, 0.006, 0, g);
    b.kotak(0.03, 0.16, 0.03, W.gelap, 0, 0.09, -0.02, g);
    b.kotak(w + 0.02, h + 0.02, 0.02, W.gelap, 0, 0.17 + h / 2, -0.03, g, undefined, { bevel: 0.004 });
    b.bidang(w, h, isi, "layar", 0, 0.17 + h / 2, -0.019, g);
    });
  // Orang berdiri: telapak di lantai (alas kapsul di y = 0), tinggi sekitar 1,72 m.
  // Orang duduk (menghadap -z, `z` = pusat dudukan kursinya): panggul di atas dudukan, paha mendatar
  // ke depan, betis tegak sampai lantai, punggung di depan sandaran. Ukuran dari tabel antropometri
  // (docs/decisions/0031): dudukan 0,485 m, puncak kepala 1,36 m dari lantai.
  // Badan berwarna baju, kepala berwarna kulit, celana gelap. `o.pose`:
  //   duduk: "ketik" (tangan di meja, 0,5 m di depan dudukan), "diam" (tangan di paha)
  //   berdiri: "diam", "bicara" (tangan kanan memberi isyarat), "laptop" (membawa laptop terbuka),
  //            "papan" (menunjuk ke depan setinggi kepala), "gelas" (memegang gelas kopi)
  // `o.hadap` memutar orangnya di tempat (radian, sumbu y).
  const orang = (par, x, z, duduk = false, warna = W.putih, o = {}) =>
    b.kelompok("orang", () => {
      const g = b.grup(par, [x, 0, z], [0, o.hadap ?? 0, 0]);
      const pose = o.pose ?? (duduk ? "ketik" : "diam");
      const lengan = (bahu, siku, tangan) => {
        b.ruas(bahu, siku, 0.05, warna, g);
        b.ruas(siku, tangan, 0.045, warna, g);
      };
      if (!duduk) {
        b.kapsul(0.17, 1.2, warna, 0, 0.77, 0, g);
        b.bola(0.11, W.kulit, 0, 1.61, 0, g);
        for (const sx of [-1, 1]) {
          const kanan = sx > 0;
          const bahu = [sx * 0.15, 1.33, 0];
          if (pose === "bicara" && kanan) lengan(bahu, [0.2, 1.06, -0.08], [0.17, 1.2, -0.32]);
          else if (pose === "papan" && kanan) lengan(bahu, [0.21, 1.42, -0.22], [0.2, 1.6, -0.44]);
          else if (pose === "laptop") lengan(bahu, [sx * 0.2, 1.04, -0.06], [sx * 0.13, 1.03, -0.32]);
          else if (pose === "gelas" && kanan) {
            lengan(bahu, [0.2, 1.05, -0.04], [0.15, 1.12, -0.28]);
            b.silinder(0.038, 0.09, W.putih, 0.15, 1.12, -0.33, g);
          } else lengan(bahu, [sx * 0.19, 1.05, 0.02], [sx * 0.2, 0.8, 0.03]);
        }
        if (pose === "laptop") {
          b.kotak(0.32, 0.016, 0.22, W.abu, 0, 1.083, -0.27, g, undefined, { bevel: 0 });
          b.kotak(0.32, 0.21, 0.01, W.gelap, 0, 1.19, -0.38, g, [-0.25, 0, 0], { bevel: 0 });
        }
        return;
      }
      b.kapsul(0.15, 0.36, warna, 0, 0.83, -0.03, g);
      b.bola(0.11, W.kulit, 0, 1.25, -0.03, g);
      for (const sx of [-1, 1]) {
        b.kapsul(0.075, 0.3, W.gelap, sx * 0.09, 0.565, -0.23, g, [Math.PI / 2, 0, 0], { rendah: true });
        b.kapsul(0.06, 0.42, W.gelap, sx * 0.09, 0.27, -0.43, g, undefined, { rendah: true });
        const bahu = [sx * 0.13, 1.02, -0.04];
        if (pose === "ketik") lengan(bahu, [sx * 0.19, 0.87, -0.24], [sx * 0.12, 0.8, -0.5]);
        else lengan(bahu, [sx * 0.19, 0.8, -0.1], [sx * 0.11, 0.68, -0.32]);
      }
    });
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

// ---- Tujuh tempat di lantai ------------------------------------------------------------------
// [id babak, x, z, putar]: x dan z pusat meja di lantai. Baris belakang dan depan berselang
// (ADR 0023, previs tx=campur). Ruang server untuk babak data.
export const TEMPAT = [
  ["dorongan", -17, -3.2, 0],
  ["harga-diam", -14.2, 1.7, Math.PI],
  ["tarikan", -10.4, -3.2, 0],
  ["biaya", -6.8, 1.7, Math.PI],
  ["kelangsungan", -3.4, -3.2, 0],
  ["data", 3.2, -2.4, 0],
  ["kebiasaan", 9.2, 1.7, Math.PI],
];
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
  // Di previs kamera HP mundur sampai 6,6 m, melewati fasad kaca; di sini tetap di dalam gedung
  // dan bidang pandang tegak yang melebar.
  data: { d: [[2.2, 2.3, 5.8], [0.4, 1.3, 1.0]], h: [[2.0, 2.7, 5.9], [0.4, 1.2, 1.0]] },
  kebiasaan: { d: [[0.55, 1.95, 2.7], [0, 1.0, -0.15]], h: [[0.5, 2.1, 3.6], [0, 1.0, -0.15]] },
};
export const FOV = { lebar: 38, tegak: 52 };

const keDunia = (id, p) => {
  const [, x, z, putar] = TEMPAT.find((t) => t[0] === id);
  return terapkan(susun([x, ANGKAT[id] ?? 0, z], [0, putar, 0]), p).map((v) => +v.toFixed(4));
};

// Pose kamera tiap babak di koordinat lantai: { posisi, lihat, fov, tegak: { posisi, lihat, fov } }.
export const POSE = Object.fromEntries(
  TEMPAT.map(([id]) => {
    const k = KAMERA[id];
    return [id, { posisi: keDunia(id, k.d[0]), lihat: keDunia(id, k.d[1]), fov: FOV.lebar, tegak: { posisi: keDunia(id, k.h[0]), lihat: keDunia(id, k.h[1]), fov: FOV.tegak } }];
  }),
);
// Hero: lantai kantor dari ujung lorong, meja pertama di kejauhan kanan bingkai.
POSE.gerbang = {
  posisi: [-19.2, 2.35, 3.2],
  lihat: [-15.6, 0.95, -2.2],
  fov: 44,
  tegak: { posisi: [-19.3, 2.6, 3.4], lihat: [-16.4, 0.9, -2.6], fov: 58 },
};

// Jendela di depan meja kebiasaan [x kiri, x kanan] di fasad (z = 4), antara kusen x = 4 dan x = 12:
// sinar matahari dan debu (dunia.js) masuk lewat sini. Ambang atas 0,9 m, lintel mulai 3,05 m.
export const CELAH_JENDELA = [4.125, 11.875];
export const FASAD = { z: 4, kaca: 4.16, ambang: 0.9, lintel: 3.05 };

// Pintu kaca geser dua daun di fasad (ADR 0038): bukaan bersih 2,0 x 2,5 m berpusat di x = 7, daun
// bergeser di rel dalam (z = 3,77) ke balik kaca jendela di kiri dan kanannya. Ukurannya di rentang
// pintu geser otomatis dua daun pabrikan (bukaan 1,5 sampai 3 m, tinggi 2,25 sampai 3 m). Jalan
// masuk dan keluar kamera antara babak kebiasaan dan kota.
export const PINTU = { x: 7, lebar: 2.0, tinggi: 2.5, rel: 3.77, daun: 1.05, geser: 1.0 };
// Teras di luar pintu, di atas trotoar: pelat setebal 0,3 m, pagar setinggi 1,1 m.
export const TERAS = { x0: 4.6, x1: 9.4, z0: 4.16, z1: 6.4, pagar: 1.1 };

// Seberapa terbuka pintu (0..1) menurut posisi kamera, seperti sensor pintu otomatis: tertutup bila
// kamera lebih dari 3,8 m dari pintu, terbuka penuh dalam 2,2 m. Bergantung posisi saja, jadi gulir
// mundur membuka dan menutupnya persis terbalik.
export const SENSOR_PINTU = [2.2, 3.8];
export function bukaPintu(posisi) {
  const d = Math.hypot(posisi[0] - PINTU.x, posisi[1] - PINTU.tinggi / 2, posisi[2] - FASAD.z);
  const u = Math.min(1, Math.max(0, (d - SENSOR_PINTU[0]) / (SENSOR_PINTU[1] - SENSOR_PINTU[0])));
  return 1 - u * u * (3 - 2 * u);
}

// Dua daun pintu pada bukaan `buka`: bingkai gelap (toon), kaca, dan pegangan. `daun` = -1 kiri,
// +1 kanan; adegan.js menggambar keduanya tertutup lalu menggeser tiap daun sejauh
// daun * PINTU.geser * buka.
export function daunPintu(buka = 0) {
  const hasil = [];
  const h = PINTU.tinggi - 0.02;
  for (const daun of [-1, 1]) {
    const cx = PINTU.x + daun * (PINTU.lebar / 4) + daun * PINTU.geser * buka;
    const z = PINTU.rel + (daun > 0 ? 0.02 : -0.02);
    const kotak = (w, hh, d, x, y, warna = W.gelap) => hasil.push({ bentuk: "kotak", ukuran: [w, hh, d], warna, bevel: 0, bayang: false, bahan: "toon", daun, kel: `pintu#${daun}`, m: susun([x, y, z]) });
    for (const s of [-1, 1]) kotak(0.05, h, 0.04, cx + s * (PINTU.daun / 2 - 0.025), 0.01 + h / 2);
    kotak(PINTU.daun, 0.06, 0.04, cx, 0.04);
    kotak(PINTU.daun, 0.06, 0.04, cx, h - 0.02);
    // pegangan tegak di tepi yang bertemu di tengah
    kotak(0.025, 0.5, 0.05, cx - daun * (PINTU.daun / 2 - 0.08), 1.05, W.abu);
    hasil.push({ bentuk: "bidang", ukuran: [PINTU.daun - 0.1, h - 0.12], bahan: "kaca", bayang: false, warna: W.putih, daun, m: susun([cx, 0.01 + h / 2, z]) });
  }
  return hasil;
}

// Dua pilar struktur di tengah lorong [x, z].
export const PILAR_LORONG = [[-11.9, -0.6], [-2.0, -0.6]];

// Pilar yang dilewati kamera dari kelangsungan ke ruang server (pemicu perpindahan "pilar").
export const PILAR_LEWAT = (() => {
  const m = lerp3(POSE.kelangsungan.posisi, POSE.data.posisi, 0.5);
  return [+m[0].toFixed(3), +(m[2] - 0.55).toFixed(3)];
})();

// Tablet berlayar sama di meja tarikan dan biaya: pintu masuk dan keluar perpindahan "masuk
// layar" (F3). Di previs tablet melayang di samping titik lihat dan di babak biaya menutupi lembar
// lingkup; di sini tablet berdiri di meja tarikan menghadap kamera dan tergeletak di meja biaya,
// di sisi yang kosong. Isinya ringkasan usaha hari ini, cocok untuk meja usaha kecil dan pemasaran.
function letakTablet(id, lokal, tegak) {
  const c = keDunia(id, lokal);
  const m = tegak ? hadap(c, [POSE[id].posisi[0], c[1], POSE[id].posisi[2]]) : kali(susun(c, [0, TEMPAT.find((t) => t[0] === id)[3], 0]), susun([0, 0, 0], [-Math.PI / 2, 0, 0]));
  return { c, m };
}
export const TABLET = { tarikan: letakTablet("tarikan", [0.5, 0.845, -0.18], true), biaya: letakTablet("biaya", [0.42, 0.012, -0.3], false) };

// Tulisan di dunia per bahasa (SEGERA di papan sensor meja perangkat).
export const LABEL = {
  segera: { id: "SEGERA", en: "SOON" },
};

// ---- Penyusunan ------------------------------------------------------------------------------
export function susunLantai() {
  const b = penyusun();
  const p = perabot(b);
  const tempat = Object.fromEntries(TEMPAT.map(([id, x, z, putar]) => [id, b.grup(b.akar, [x, ANGKAT[id] ?? 0, z], [0, putar, 0])]));
  // Label menghadap kamera babaknya (bidang datar, satu draw call untuk semua label).
  const label = (par, kunci, x, y, z, tinggi, id) => {
    const posDunia = terapkan(par.m, [x, y, z]);
    const kam = POSE[id].posisi;
    const ke = [kam[0], posDunia[1], kam[2]];
    b.tempel({ bentuk: "bidang", ukuran: [tinggi * 4, tinggi], isi: `label:${kunci}`, bahan: "label", bayang: false, warna: 0xffffff }, hadap(posDunia, ke));
  };

  // Ruangan: karpet ubin, dinding belakang, dinding samping, fasad jendela dengan pintu kaca geser di
  // x = 7 yang membuka ke teras kecil (jalan masuk dan keluar kamera, ADR 0038). Tanpa plafon: crane
  // F3 membukanya seperti rumah boneka.
  b.kelompok("gedung", () => {
    b.kotak(LANTAI.lebar - 0.6, LANTAI.tinggi, 0.05, W.dinding, 0, LANTAI.tinggi / 2, -3.8, b.akar, undefined, { bevel: 0 });
    for (const sx of [-1, 1]) b.kotak(0.3, 3.6, LANTAI.dalam, W.putih, sx * LANTAI.lebar / 2, 1.8, 0, b.akar, undefined, { bevel: 0, bayang: false });
    // ambang jendela, terputus di pintu
    const [kiri, kanan] = [PINTU.x - PINTU.lebar / 2 - 0.25, PINTU.x + PINTU.lebar / 2 + 0.25];
    for (const [a, c] of [[-LANTAI.lebar / 2, kiri], [kanan, LANTAI.lebar / 2]]) b.kotak(c - a, 0.9, 0.3, W.putih, (a + c) / 2, 0.45, 4, b.akar, undefined, { bevel: 0, bayang: false });
    b.kotak(LANTAI.lebar, 0.4, 0.3, W.putih, 0, 3.25, 4, b.akar, undefined, { bevel: 0, bayang: false });
    // kusen 0,32 bukan 0,3: sama tebal dengan fasad membuat mukanya sebidang dan bertarung di y 0,4 sampai 0,9
    for (let x = -20; x <= 20; x += 4) if (Math.abs(x - PINTU.x) > 2) b.kotak(0.25, 2.3, 0.32, W.gelap, x, 1.55, 4, b.akar, undefined, { bevel: 0, bayang: false });
    // kusen pintu dari lantai, ambang atas pintu
    for (const x of [kiri + 0.125, kanan - 0.125]) b.kotak(0.25, PINTU.tinggi + 0.14, 0.32, W.gelap, x, (PINTU.tinggi + 0.14) / 2, 4, b.akar, undefined, { bevel: 0, bayang: false });
    b.kotak(kanan - kiri, 0.14, 0.32, W.gelap, PINTU.x, PINTU.tinggi + 0.07, 4, b.akar, undefined, { bevel: 0, bayang: false });
    // ambang lantai pintu: menutup celah lantai ke teras (tanpanya pita merah fasad lantai 1 terlihat)
    b.kotak(PINTU.lebar, 0.008, 0.46, W.abu, PINTU.x, 0.004, 3.93, b.akar, undefined, { bevel: 0, bayang: false });
    // kaca jendela di kiri dan kanan pintu, dan kaca mati di atas pintu
    for (const [a, c] of [[-LANTAI.lebar / 2, kiri], [kanan, LANTAI.lebar / 2]]) {
      b.tempel({ bentuk: "bidang", ukuran: [c - a, 2.3], bahan: "kaca", bayang: false, warna: W.putih }, susun([(a + c) / 2, 1.55, 4.16]));
    }
    b.tempel({ bentuk: "bidang", ukuran: [PINTU.lebar, FASAD.lintel - PINTU.tinggi - 0.14], bahan: "kaca", bayang: false, warna: W.putih }, susun([PINTU.x, (FASAD.lintel + PINTU.tinggi + 0.14) / 2, 4.16]));
  });

  // Teras di luar pintu: pelat lantai berlantai kayu, pagar kaca berpegangan, dua pot semak di sudut.
  b.kelompok("teras", () => {
    const { x0, x1, z0, z1, pagar } = TERAS;
    const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
    b.kotak(w, 0.3, d, W.putih, cx, -0.15, cz, b.akar, undefined, { bevel: 0 });
    // tiang dan pegangan: depan, kiri, kanan
    const tiang = [];
    for (let i = 0; i <= 4; i++) tiang.push([x0 + 0.05 + ((w - 0.1) * i) / 4, z1 - 0.05]);
    for (const x of [x0 + 0.05, x1 - 0.05]) for (const z of [z0 + 0.25, (z0 + z1) / 2]) tiang.push([x, z]);
    for (const [x, z] of tiang) b.silinder(0.025, pagar - 0.03, W.gelap, x, (pagar - 0.03) / 2, z, b.akar);
    b.kotak(w, 0.03, 0.06, W.gelap, cx, pagar - 0.015, z1 - 0.05, b.akar, undefined, { bevel: 0 });
    for (const x of [x0 + 0.05, x1 - 0.05]) b.kotak(0.06, 0.03, d - 0.2, W.gelap, x, pagar - 0.015, cz + 0.05, b.akar, undefined, { bevel: 0 });
  });
  b.tempel({ bentuk: "bidang", ukuran: [TERAS.x1 - TERAS.x0 - 0.1, 0.9], bahan: "kaca", bayang: false, warna: W.putih }, susun([(TERAS.x0 + TERAS.x1) / 2, 0.55, TERAS.z1 - 0.05]));
  for (const x of [TERAS.x0 + 0.05, TERAS.x1 - 0.05]) b.tempel({ bentuk: "bidang", ukuran: [TERAS.z1 - TERAS.z0 - 0.3, 0.9], bahan: "kaca", bayang: false, warna: W.putih }, susun([x, 0.55, (TERAS.z0 + TERAS.z1) / 2 + 0.1], [0, Math.PI / 2, 0]));
  b.karpet(TERAS.x0 + 0.05, TERAS.x1 - 0.05, TERAS.z0 + 0.02, TERAS.z1 - 0.02, W.kayuLantai, 0.004, "papan");
  for (const x of [TERAS.x0 + 0.42, TERAS.x1 - 0.42]) p.tanaman(b.akar, x, TERAS.z1 - 0.45, "semak");

  // Karpet ubin per zona (riset: satu warna untuk area meja, warna kontras untuk area istirahat dan
  // jalur; Accor Jakarta). Lorong tengah tetap krem dasar: gugus padat, lorong tenang.
  b.karpet(-LANTAI.lebar / 2 + 0.3, LANTAI.lebar / 2 - 0.3, -LANTAI.dalam / 2 + 0.3, LANTAI.dalam / 2 - 0.3, W.karpetDasar, 0.003);
  b.karpet(-19.7, -1.6, -3.77, -1.9, W.karpetKerja);
  b.karpet(-19.3, -2.0, 0.7, 2.6, W.karpetKerja);
  b.karpet(0.45, 5.95, -3.7, 0.65, W.karpetServer);
  b.karpet(-1.4, 2.5, 1.9, 3.82, W.karpetLounge);
  b.karpet(14.05, 19.8, -3.77, -0.05, W.karpetRapat);
  b.karpet(PINTU.x - 0.9, PINTU.x + 0.9, 2.75, 3.82, W.karpetKeset);
  b.karpet(14.05, 19.8, 0.3, 3.82, W.kayuLantai, 0.007, "papan");
  // papan catur 1 m di area resepsionis (Accor Jakarta)
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) if ((i + k) % 2 === 0) b.karpet(10.5 + i, 11.5 + i, 0.75 + k, 1.75 + k, W.karpetCatur);

  // Lorong: dua pilar struktur, pilar yang dilewati kamera, tanaman di kedua ujung, dua rekan kerja.
  // Kedua pilar digeser dari previs (x -12,3 dan -0,4): di sana blend harga-diam ke tarikan dan
  // kelangsungan ke ruang server menembusnya (tes blend tidak menembus benda).
  for (const [x, z] of PILAR_LORONG) b.kotak(0.45, LANTAI.tinggi, 0.45, W.putih, x, LANTAI.tinggi / 2, z, b.akar, undefined, { bevel: 0.03 });
  b.kotak(0.45, LANTAI.tinggi, 0.45, W.pilar, PILAR_LEWAT[0], LANTAI.tinggi / 2, PILAR_LEWAT[1], b.akar, undefined, { bevel: 0.03 });
  for (const x of [-18.6, 7.3]) p.tanaman(b.akar, x, -0.6);
  p.orang(b.akar, -8.6, -0.2, false, W.biru);
  p.orang(b.akar, -5.0, -1.0, false, W.kuning);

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
      for (const z of [-0.26, 0, 0.26]) b.kotak(0.8, 0.09, 0.08, W.kayu, 0, 0.045, z, g, undefined, { bevel: 0.006 });
      b.kotak(0.8, 0.025, 0.6, W.kayu, 0, 0.1025, 0, g, undefined, { bevel: 0.004 });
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
  // ---- Isi kantor di luar meja babak (ADR 0038) ------------------------------------------------
  // Area kerja barat: meja pengisi di sela meja babak, dua-dua dengan sekat kain di antaranya, tanaman
  // di ujung tiap gugus. Kepadatan seluruh lantai sekitar 14 m2 per orang (Arcedior: 12 sampai 19).
  const PENGISI = [
    [-14.5, -3.2, 0, { layar: "lembar", baju: W.hijau, pot: true }],
    [-12.9, -3.2, 0, { layar: "layanan", baju: W.kuning, pena: true, gelas: W.merah }],
    [-7.7, -3.2, 0, { layar: "grafik", baju: W.ungu, kertas: true }],
    [-6.1, -3.2, 0, { baju: W.putih, catatan: W.hijau, pot: true }],
    [-17.6, 1.7, Math.PI, { layar: "stok", baju: W.ungu, pena: true }],
    [-11.4, 1.7, Math.PI, { baju: W.kuning, kertas: true, gelas: W.biru }],
    [-9.8, 1.7, Math.PI, { layar: "lembar", kosong: true, pot: true }],
    [-3.4, 1.7, Math.PI, { layar: "layanan", baju: W.hijau, pena: true }],
  ];
  for (const [x, z, putar, o] of PENGISI) p.mejaKerja(b.akar, x, z, putar, o);
  for (const [x, z] of [[-13.7, -3.2], [-6.9, -3.2], [-10.6, 1.7]]) b.kelompok("sekat", () => b.kotak(0.04, 1.15, 0.7, W.sage, x, 0.575, z, b.akar, undefined, { bevel: 0.01 }));
  for (const [x, z, jenis] of [[-15.7, -3.45, "lidah"], [-11.7, -3.45, "semak"], [-9.0, -3.45, "lidah"], [-4.9, -3.45, "semak"], [-12.75, 2.05, "semak"]]) p.tanaman(b.akar, x, z, jenis);
  // Pot panjang di bawah jendela, berisi semak kecil.
  for (const [a, c] of [[-15.8, -12.8], [-11.0, -7.9], [-5.6, -2.6]]) {
    b.kelompok("pot-panjang", () => {
      b.kotak(c - a, 0.45, 0.3, W.pasir, (a + c) / 2, 0.225, 3.6, b.akar, undefined, { bevel: 0.02 });
      for (let x = a + 0.25; x < c - 0.1; x += 0.42) b.bola(0.17 + ((x * 7) % 3) * 0.02, W.hijau, x, 0.45 + 0.13, 3.6, b.akar, { ikosa: true });
    });
  }
  // Rak buku di dinding kiri dan di dinding belakang dekat pintu.
  for (const [z, benih] of [[-3.0, 1], [-2.05, 2]]) p.rak(b.akar, -19.69, z, Math.PI / 2, 0.9, 1.8, benih);
  for (const [x, benih] of [[7.25, 3], [8.2, 4]]) p.rak(b.akar, x, -3.61, 0, 0.9, 1.8, benih);
  // Dinding belakang: lis bawah berwarna sage di area kerja, poster yang tidak berulang, papan tulis.
  b.kelompok("lis", () => b.kotak(18.2, 1.0, 0.03, W.sage, -10.6, 0.5, -3.76, b.akar, undefined, { bevel: 0 }));
  p.poster(b.akar, -13.7, 1.75, -3.775, 0.8, 0.6, W.biru, [[0.3, 0.6, 0.3, 0.5, W.kuning], [0.68, 0.35, 0.4, 0.3, W.putih]]);
  p.poster(b.akar, -15.7, 1.95, -3.775, 0.4, 0.55, W.kuning, [[0.5, 0.55, 0.6, 0.45, W.merah]]);
  p.papanTulis(b.akar, -6.9, 1.6, -3.775, 1.6, 0.9, 0, 2);
  p.poster(b.akar, 10.6, 1.7, -3.775, 0.7, 0.9, W.hijau, [[0.5, 0.62, 0.7, 0.35, W.putih], [0.5, 0.25, 0.4, 0.15, W.gelap]]);
  p.papanTulis(b.akar, 12.4, 1.55, -3.775, 1.4, 0.9, 0, 5);
  p.tanaman(b.akar, 9.6, -3.3, "besar");

  // Lorong: dua orang berbincang di dekat pilar, satu orang membawa laptop ke lounge.
  p.orang(b.akar, -13.3, -1.35, false, W.ungu, { pose: "bicara", hadap: -Math.PI / 2 });
  p.orang(b.akar, -12.55, -1.35, false, W.hijau, { pose: "gelas", hadap: Math.PI / 2 });
  p.orang(b.akar, -0.9, 0.9, false, W.kuning, { pose: "laptop", hadap: -Math.PI / 2 });

  // Bilik telepon (Framery One Compact: 103 x 100 x 225 cm) di sela meja kelangsungan dan ruang server.
  b.kelompok("bilik", () => {
    const [x, z] = [-0.8, -3.25];
    b.kotak(1.06, 2.25, 0.05, W.sage, x, 1.125, z - 0.47, b.akar, undefined, { bevel: 0 });
    for (const sx of [-1, 1]) b.kotak(0.05, 2.25, 1.0, W.sage, x + sx * 0.505, 1.125, z, b.akar, undefined, { bevel: 0 });
    b.kotak(1.06, 0.05, 1.0, W.sage, x, 2.275, z, b.akar, undefined, { bevel: 0 });
    b.kotak(0.76, 0.03, 0.36, W.kayu, x, 1.02, z - 0.265, b.akar, undefined, { bevel: 0 });
  });
  b.tempel({ bentuk: "bidang", ukuran: [0.96, 2.2], bahan: "kaca", bayang: false, warna: W.putih }, susun([-0.8, 1.1, -2.75]));
  p.orang(b.akar, -0.8, -2.95, false, W.biru, { pose: "bicara" });

  // Lounge di depan jendela: dua sofa, meja rendah, lampu berdiri, dua orang duduk.
  p.sofa(b.akar, 0.6, 3.25, 0, 1.8, W.sage);
  p.sofa(b.akar, -0.85, 2.5, -Math.PI / 2, 1.4, W.ungu);
  p.orang(b.akar, 0.2, 3.3, true, W.putih, { pose: "diam" });
  p.orang(b.akar, 1.0, 3.3, true, W.merah, { pose: "diam" });
  b.kelompok("meja-rendah", () => {
    b.kotak(0.9, 0.04, 0.5, W.kayu, 0.55, 0.38, 2.4, b.akar, undefined, { bevel: 0.006 });
    b.kotak(0.8, 0.36, 0.4, W.gelap, 0.55, 0.18, 2.4, b.akar, undefined, { bevel: 0 });
  });
  p.gelas(b.akar, 0.35, 0.4, 2.35, W.kuning);
  b.kelompok("buku", () => b.kotak(0.22, 0.03, 0.16, W.biru, 0.75, 0.415, 2.45, b.akar, [0, 0.4, 0], { bevel: 0 }));
  b.kelompok("lampu-berdiri", () => {
    b.silinder(0.16, 0.02, W.gelap, 1.85, 0.01, 3.4);
    b.silinder(0.015, 1.4, W.gelap, 1.85, 0.72, 3.4);
    b.silinder(0.16, 0.24, W.kuning, 1.85, 1.54, 3.4);
    b.bola(0.05, W.amber, 1.85, 1.45, 3.4, b.akar, { bahan: "lampu", bayang: false });
  });
  p.tanaman(b.akar, -1.75, 3.35, "besar");

  // Area masuk: resepsionis menghadap pintu, dinding logo pemisah pantry, orang membawa laptop.
  b.kelompok("resepsionis", () => {
    b.kotak(0.6, 1.05, 1.8, W.putih, 12.2, 0.525, 2.3, b.akar, undefined, { bevel: 0.02 });
    b.kotak(0.7, 0.04, 1.9, W.kayu, 12.2, 1.07, 2.3, b.akar, undefined, { bevel: 0.006 });
  });
  p.gelas(b.akar, 12.3, 1.09, 1.6, W.biru);
  p.potKecil(b.akar, 12.25, 1.09, 3.0);
  p.orang(b.akar, 12.85, 2.3, false, W.merah, { pose: "diam", hadap: Math.PI / 2 });
  b.kelompok("dinding-logo", () => {
    b.kotak(0.12, 2.6, 2.6, W.sage, 13.62, 1.3, 2.2, b.akar, undefined, { bevel: 0 });
    b.torus(0.32, 0.06, W.merah, 13.54, 1.7, 2.2, b.akar, [0, Math.PI / 2, 0]);
  });
  p.orang(b.akar, 10.9, 0.3, false, W.biru, { pose: "laptop", hadap: Math.PI / 2 });

  // Ruang rapat kaca (14 sampai 23 m2 untuk 6 sampai 8 orang, Oktra): tiang dan pegangan atas gelap,
  // pita buram setinggi mata supaya kacanya terbaca, meja panjang 3,0 x 1,1 m, papan tulis, layar.
  const RAPAT = { x0: 14.0, x1: 19.85, z0: -3.775, z1: 0 };
  b.kelompok("dinding-kaca", () => {
    const tiang = [[14.0, 0], [15.05, 0], [16.25, 0], [17.45, 0], [18.65, 0], [19.8, 0], [14.0, -1.25], [14.0, -2.5], [14.0, -3.74]];
    for (const [x, z] of tiang) b.kotak(0.05, 2.7, 0.05, W.gelap, x, 1.35, z, b.akar, undefined, { bevel: 0 });
    b.kotak(RAPAT.x1 - RAPAT.x0, 0.06, 0.06, W.gelap, (RAPAT.x0 + RAPAT.x1) / 2, 2.73, 0, b.akar, undefined, { bevel: 0 });
    b.kotak(0.06, 0.06, RAPAT.z1 - RAPAT.z0, W.gelap, 14.0, 2.73, (RAPAT.z0 + RAPAT.z1) / 2, b.akar, undefined, { bevel: 0 });
    b.kotak(19.85 - 15.05, 0.25, 0.006, W.putih, (15.05 + 19.85) / 2, 1.15, 0, b.akar, undefined, { bevel: 0 });
    b.kotak(0.006, 0.25, 3.74, W.putih, 14.0, 1.15, -1.87, b.akar, undefined, { bevel: 0 });
  });
  b.tempel({ bentuk: "bidang", ukuran: [19.85 - 15.05, 2.65], bahan: "kaca", bayang: false, warna: W.putih }, susun([(15.05 + 19.85) / 2, 1.35, 0]));
  b.tempel({ bentuk: "bidang", ukuran: [3.74, 2.65], bahan: "kaca", bayang: false, warna: W.putih }, susun([14.0, 1.35, -1.87], [0, Math.PI / 2, 0]));
  b.kelompok("meja", () => {
    b.kotak(3.0, 0.04, 1.1, W.kayu, 16.9, 0.73, -1.6, b.akar, undefined, { bevel: 0.008 });
    for (const [x, z] of [[-1.35, -0.4], [1.35, -0.4], [-1.35, 0.4], [1.35, 0.4]]) b.kotak(0.05, 0.71, 0.05, W.gelap, 16.9 + x, 0.355, -1.6 + z, b.akar, undefined, { bevel: 0 });
  });
  for (const x of [16.0, 16.9, 17.8]) {
    p.kursi(b.akar, x, -0.8, 0);
    p.kursi(b.akar, x, -2.4, Math.PI);
  }
  p.orang(b.akar, 16.0, -0.8, true, W.kuning, { pose: "ketik" });
  p.laptop(b.akar, 16.0, 0.75, -1.5, 0);
  p.orang(b.akar, 16.9, -2.4, true, W.ungu, { pose: "ketik", hadap: Math.PI });
  p.laptop(b.akar, 16.9, 0.75, -1.7, Math.PI);
  p.orang(b.akar, 17.8, -2.4, true, W.hijau, { pose: "ketik", hadap: Math.PI });
  p.gelas(b.akar, 17.4, 0.75, -1.3, W.putih);
  p.kertas(b.akar, 17.9, 0.75, -1.45, 0.4);
  p.orang(b.akar, 18.9, -3.15, false, W.biru, { pose: "papan", hadap: Math.PI / 2 });
  p.papanTulis(b.akar, 16.6, 1.55, -3.775, 2.0, 1.0, 0, 3);
  b.kelompok("layar-dinding", () => b.kotak(0.05, 0.75, 1.3, W.gelap, 19.825, 1.5, -1.6, b.akar, undefined, { bevel: 0 }));
  b.bidang(1.2, 0.66, "layanan", "layar", 19.795, 1.5, -1.6, b.akar, [0, -Math.PI / 2, 0]);
  for (const x of [16.3, 17.5]) p.lampuGantung(b.akar, x, -1.6);
  p.tanaman(b.akar, 19.4, -0.45, "semak");

  // Pantry berlantai kayu: kulkas, kabinet dengan bak cuci dan mesin kopi, dispenser galon, meja
  // bar dengan bangku tinggi, dua orang mengobrol sambil memegang gelas.
  b.kelompok("kulkas", () => b.kotak(0.7, 1.85, 0.65, W.putih, 19.45, 0.925, 0.75, b.akar, undefined, { bevel: 0.03 }));
  b.kelompok("kabinet", () => {
    b.kotak(0.6, 0.86, 2.4, W.putih, 19.5, 0.43, 2.35, b.akar, undefined, { bevel: 0.01 });
    b.kotak(0.64, 0.04, 2.44, W.kayu, 19.48, 0.88, 2.35, b.akar, undefined, { bevel: 0.005 });
    b.kotak(0.4, 0.02, 0.45, W.abu, 19.5, 0.91, 1.95, b.akar, undefined, { bevel: 0 });
    b.kotak(0.25, 0.35, 0.3, W.gelap, 19.55, 0.9 + 0.175, 2.85, b.akar, undefined, { bevel: 0.01 });
    b.silinder(0.07, 0.18, W.merah, 19.5, 0.9 + 0.09, 3.3);
  });
  b.kelompok("kabinet-atas", () => b.kotak(0.35, 0.7, 2.4, W.sage, 19.675, 1.85, 2.35, b.akar, undefined, { bevel: 0.01 }));
  b.kelompok("dispenser", () => {
    b.kotak(0.32, 1.0, 0.32, W.putih, 18.9, 0.5, 3.6, b.akar, undefined, { bevel: 0.01 });
    b.silinder(0.14, 0.42, W.biru, 18.9, 1.0 + 0.21, 3.6);
  });
  b.kelompok("meja-bar", () => {
    b.kotak(1.6, 0.04, 0.6, W.kayu, 16.6, 1.03, 2.5, b.akar, undefined, { bevel: 0.006 });
    for (const x of [-0.7, 0.7]) b.kotak(0.06, 1.01, 0.5, W.gelap, 16.6 + x, 0.505, 2.5, b.akar);
  });
  for (const x of [16.0, 16.6, 17.2]) {
    b.kelompok("bangku", () => {
      b.silinder(0.2, 0.02, W.gelap, x, 0.01, 3.1);
      b.silinder(0.025, 0.7, W.gelap, x, 0.37, 3.1);
      b.silinder(0.18, 0.05, W.kuning, x, 0.745, 3.1);
    });
  }
  p.gelas(b.akar, 16.3, 1.05, 2.45, W.merah);
  p.potKecil(b.akar, 17.0, 1.05, 2.55);
  p.orang(b.akar, 15.3, 1.5, false, W.ungu, { pose: "gelas", hadap: -Math.PI / 2 });
  p.orang(b.akar, 16.1, 1.5, false, W.kuning, { pose: "bicara", hadap: Math.PI / 2 });
  for (const x of [16.1, 17.1]) p.lampuGantung(b.akar, x, 2.5, 2.2);
  p.tanaman(b.akar, 14.45, 3.5, "lidah");

  // Tablet berlayar sama di meja tarikan dan biaya.
  for (const { m } of Object.values(TABLET)) {
    b.kelompok("tablet", () => {
      b.tempel({ bentuk: "kotak", ukuran: [0.27, 0.19, 0.012], warna: W.gelap, bevel: 0.004, bayang: true, bahan: "toon" }, kali(m, susun([0, 0, -0.008])));
      b.tempel({ bentuk: "bidang", ukuran: [0.24, 0.16], isi: "tablet", bahan: "layar", bayang: false, warna: 0xffffff }, kali(m, susun([0, 0, 0.0002])));
    });
  }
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
