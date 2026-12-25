// Perincian kota babak ramai (paket gaya docs/look-dev/kota-hidup.md) sebagai data tanpa three.js:
// trotoar dan bibir jalan, marka (garis putus-putus, zebra, garis henti), fasad berjendela (dekal dari satu atlas),
// atap pelana, perangkat atap, jenis pohon, tiang lampu jalan, tiang dan rumah lampu lalu lintas, halte, bangku taman.
// kota.js memasukkan hasilnya ke mesh gabungan; kota3d.js menggambar dekal (fasad dan marka) dan kepala lampu.
// Semua acak lewat hash() dari kotaGeo.js; koordinat sama dengan kota.js (meter, lantai kantor y = 0).
import { hash } from "./kotaGeo.js";
import { KELAS, TINGGI_LANTAI, KANTOR_TAPAK } from "./kotaTata.js";
import { titikDiTrek, susunKepala } from "./kotaLalin.js";

export const TANAH = 1.4 - TINGGI_LANTAI;
// Kolom atlas fasad (kota3d.js menggambarnya): kantor kaca, apartemen, rumah, menara, empat toko beratap kanopi, lalu satu rupa
// kedua untuk kantor (jendela pita), apartemen (balkon), menara (dinding kaca berkisi), dan rumah (pintu).
export const SEL = { kantor: 0, apartemen: 1, rumah: 2, menara: 3, toko: [4, 5, 6, 7], kantorPita: 8, apartemenBalkon: 9, menaraKisi: 10, rumahPintu: 11, jumlah: 12 };
// Baris atlas marka: putus-putus 5 m dari 12 m, zebra (batang 0,6 m dengan celah 0,6 m), garis penuh.
export const BARIS_MARKA = { putus: 0, zebra: 1, penuh: 2, jumlah: 4 };
export const PERIODE_PUTUS = 12;
export const PERIODE_ZEBRA = 1.2;
export const TINGGI_FASAD = { kecil: 2.8, besar: TINGGI_LANTAI };

const ATAP = [0xe6cfae, 0xdcc4a4, 0xe0a98f, 0xc9b8d6, 0xb8c9a8, 0xd9b88f];
const WARNA = { gelap: 0x4b4a5c, kaca: 0xc8d6ee, lampu: 0xfff1c8, pasir: 0xd8cdbb, trotoar: 0xdccfb6, bibir: 0xf4ead8, kayu: 0xf2d49b, kulit: 0xe6cfae, kuning: 0xf6c76b, abu: 0xa8a39a, putih: 0xfffaf0, hijau: 0xb9dcb0 };
export const WARNA_RINCI = WARNA;
// Pohon: hijau kampus dengan sedikit rona lain supaya hutan kota tidak seragam.
export const WARNA_POHON = [0xb9dcb0, 0xa4d19a, 0xc7e3a8, 0x9fcf9c, 0xb2d9a1, 0xc9e1ae, 0xf2c88a, 0xf2b6c1];
export const warnaPohon = (h) => (h < 0.08 ? WARNA_POHON[6 + (h < 0.04 ? 0 : 1)] : WARNA_POHON[Math.floor(((h - 0.08) / 0.92) * 6)]);
export const JENIS_POHON = { bola: 0, kerucut: 1, tinggi: 2, semak: 3 };
/** Jenis pohon deterministik dari posisinya. */
export function jenisPohon(x, z) {
  const h = hash(Math.round(x * 3), Math.round(z * 3) + 17);
  return h < 0.5 ? JENIS_POHON.bola : h < 0.72 ? JENIS_POHON.kerucut : h < 0.88 ? JENIS_POHON.tinggi : JENIS_POHON.semak;
}

// Variasi nilai warna per gedung: kali 0,93 sampai 1,03 supaya deretan gedung tidak satu cat.
export function variasiWarna(w, h) {
  const f = 0.93 + 0.1 * h;
  const [r, g, b] = [(w >> 16) & 255, (w >> 8) & 255, w & 255].map((c) => Math.min(255, Math.round(c * f)));
  return (r << 16) | (g << 8) | b;
}

// Pelataran kampus studio (podium sampai tepi blok depan): tidak ada tiang, pohon jalan, atau bangku di sana.
const PAPAN = [0xc97b6b, 0x2f5d62, 0xf0d58c, 0x7a8a6f, 0xfffaf0];
export const PARKIR = [0xe8e0d0, 0x9fb4c7, 0xc97b6b, 0x7a8a6f, 0x4b4a5c, 0xf0d58c];
const diKampus = (x, z, m = 0) => x > KANTOR_TAPAK.x0 - m && x < KANTOR_TAPAK.x1 + m && z > KANTOR_TAPAK.z0 - m && z < KANTOR_TAPAK.z1 + m;
const kelasDari = (lebar) => Object.values(KELAS).find((k) => k.lebar === lebar) ?? KELAS.K;

export function susunRinci(tata, { sektor, diTapakSektor }) {
  const r = { parkir: [], kotak: [], batang: [], atap: [], prisma: [], pohon: [], datar: [], marka: [], fasad: [], halte: [], jalurTaman: [] };
  const kot = (x, y, z, sx, sy, sz, w) => r.kotak.push([x, y, z, sx, sy, sz, w]);
  const batang = (x, y, z, sx, sy, sz, w) => r.batang.push([x, y, z, sx, sy, sz, w]);
  const flat = (x0, z0, x1, z1, y, w) => r.datar.push([x0, z0, x1, z1, y, w]);
  const PUSAT = [-30, -20];
  const dekat = (x, z, R) => Math.hypot(x - PUSAT[0], z - PUSAT[1]) < R;
  const yJalan = (lebar) => kelasDari(lebar).y - TINGGI_LANTAI + 0.06;

  // ---- Trotoar dan bibir jalan: cincin di tepi tiap pad blok --------------------------------------------
  const lintasanJalan = tata.loop.map((l) => l.titik);
  const jalanBergerak = (x, z) => lintasanJalan.some((t) => { for (let i = 0; i < t.length; i += 2) if (Math.hypot(t[i][0] - x, t[i][1] - z) < 4.2) return true; return false; });
  const diBenda = (x, z) => tata.bangunan.some((b) => x > b.x0 - 3 && x < b.x1 + 3 && z > b.z0 - 3 && z < b.z1 + 3) || tata.pad.some((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1);
  const pads = tata.pad.filter((p) => p.warna === "putih");
  for (const p of pads) {
    const [w, h] = [p.x1 - p.x0, p.z1 - p.z0];
    if (w < 12 || h < 12 || !dekat((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, 400)) continue;
    const t = Math.min(1.7, w / 4, h / 4);
    const y = TANAH + 0.03;
    flat(p.x0, p.z0, p.x1, p.z0 + t, y, WARNA.trotoar);
    flat(p.x0, p.z1 - t, p.x1, p.z1, y, WARNA.trotoar);
    flat(p.x0, p.z0 + t, p.x0 + t, p.z1 - t, y, WARNA.trotoar);
    flat(p.x1 - t, p.z0 + t, p.x1, p.z1 - t, y, WARNA.trotoar);
    // bibir terang 0,35 m di sisi jalan
    const c = 0.35;
    const y2 = TANAH + 0.06;
    flat(p.x0, p.z0, p.x1, p.z0 + c, y2, WARNA.bibir);
    flat(p.x0, p.z1 - c, p.x1, p.z1, y2, WARNA.bibir);
    flat(p.x0, p.z0 + c, p.x0 + c, p.z1 - c, y2, WARNA.bibir);
    flat(p.x1 - c, p.z0 + c, p.x1, p.z1 - c, y2, WARNA.bibir);
    // mobil parkir di lajur tepi: tiap 13 m ada kemungkinan satu; dibuang bila terlalu dekat lintasan mobil yang bergerak
    const sisi = [[p.x0, p.z0 - 2.2, true, w], [p.x0, p.z1 + 2.2, true, w], [p.x0 - 2.2, p.z0, false, h], [p.x1 + 2.2, p.z0, false, h]];
    sisi.forEach(([x, z, alongX, pj], si) => {
      for (let u = 8, n = 0; u < pj - 8; u += 13, n++) {
        if (hash(p.x0 * 3 + p.z0 + si * 17 + n, 61) > 0.2) continue;
        const px = alongX ? x + u : x, pz = alongX ? z : z + u;
        if (jalanBergerak(px, pz) || diKampus(px, pz, 6) || diBenda(px, pz)) continue;
        r.parkir.push({ x: px, z: pz, ry: alongX ? 0 : Math.PI / 2, warna: PARKIR[Math.floor(hash(n + si * 5 + p.z0, 62) * PARKIR.length)] });
      }
    });
  }

  // halaman dalam blok: sebagian rumput, sebagian paving (pad dasarnya putih polos)
  tata.halaman.forEach((h, hi) => {
    if (dekat((h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2, 420)) flat(h.x0, h.z0, h.x1, h.z1, TANAH + 0.03, hash(hi, 28) < 0.6 ? 0xcfe3b0 : WARNA.pasir);
  });

  // ---- Persimpangan: zebra dan garis henti di tiap lengan -----------------------------------------------
  const lebarZ = 3.6;
  for (const p of tata.simpangan) {
    if (p.diag) continue;
    const [hx, hz] = [p.wz / 2, p.wx / 2];
    // lengan: barat, timur (jalan sumbu x), utara, selatan (jalan sumbu z)
    if (p.lengan.barat) {
      const x1 = p.x - hx - 1.2;
      const y = yJalan(p.wx);
      r.marka.push([x1 - lebarZ, p.z - hz + 0.5, x1, p.z + hz - 0.5, y, BARIS_MARKA.zebra, (p.wx - 1) / PERIODE_ZEBRA, "z"]);
      r.marka.push([x1 - lebarZ - 1.2, p.z + 0.4, x1 - lebarZ - 0.6, p.z + hz - 0.5, y, BARIS_MARKA.penuh, 1, "z"]);
    }
    if (p.lengan.timur) {
      const x0 = p.x + hx + 1.2;
      const y = yJalan(p.wx);
      r.marka.push([x0, p.z - hz + 0.5, x0 + lebarZ, p.z + hz - 0.5, y, BARIS_MARKA.zebra, (p.wx - 1) / PERIODE_ZEBRA, "z"]);
      r.marka.push([x0 + lebarZ + 0.6, p.z - hz + 0.5, x0 + lebarZ + 1.2, p.z - 0.4, y, BARIS_MARKA.penuh, 1, "z"]);
    }
    if (p.lengan.utara) {
      const z1 = p.z - hz - 1.2;
      const y = yJalan(p.wz);
      r.marka.push([p.x - hx + 0.5, z1 - lebarZ, p.x + hx - 0.5, z1, y, BARIS_MARKA.zebra, (p.wz - 1) / PERIODE_ZEBRA, "x"]);
      r.marka.push([p.x - hx + 0.5, z1 - lebarZ - 1.2, p.x - 0.4, z1 - lebarZ - 0.6, y, BARIS_MARKA.penuh, 1, "x"]);
    }
    if (p.lengan.selatan) {
      const z0 = p.z + hz + 1.2;
      const y = yJalan(p.wz);
      r.marka.push([p.x - hx + 0.5, z0, p.x + hx - 0.5, z0 + lebarZ, y, BARIS_MARKA.zebra, (p.wz - 1) / PERIODE_ZEBRA, "x"]);
      r.marka.push([p.x + 0.4, z0 + lebarZ + 0.6, p.x + hx - 0.5, z0 + lebarZ + 1.2, y, BARIS_MARKA.penuh, 1, "x"]);
    }
  }

  // ---- Marka tengah jalan antar-persimpangan ---------------------------------------------------------------
  const ujung = lebarZ + 1.2 + 1.2 + 2; // dari tepi jalan yang diseberangi ke awal garis putus-putus
  const garis = (sumbu, tetap, a, b, lebar) => {
    if (b - a < 8) return;
    const y = yJalan(lebar);
    const [A, B] = sumbu === "x" ? [[a, tetap], [b, tetap]] : [[tetap, a], [tetap, b]];
    const sisi = (off, baris, tebal, ulang) => {
      const bt = sumbu === "x" ? [A[0], A[1] + off - tebal / 2, B[0], B[1] + off + tebal / 2] : [A[0] + off - tebal / 2, A[1], B[0] + off + tebal / 2, B[1]];
      r.marka.push([...bt, y, baris, ulang, sumbu]);
    };
    const n = (b - a) / PERIODE_PUTUS;
    if (lebar >= 28) {
      sisi(-0.35, BARIS_MARKA.penuh, 0.3, 1);
      sisi(0.35, BARIS_MARKA.penuh, 0.3, 1);
      sisi(-lebar / 4, BARIS_MARKA.putus, 0.4, n);
      sisi(lebar / 4, BARIS_MARKA.putus, 0.4, n);
    } else sisi(0, BARIS_MARKA.putus, 0.45, n);
  };
  const xs = [...new Set(tata.simpangan.map((p) => p.x))].sort((a, b) => a - b);
  const zs = [...new Set(tata.simpangan.map((p) => p.z))].sort((a, b) => a - b);
  const adaS = new Map(tata.simpangan.map((p) => [`${p.x},${p.z}`, p]));
  for (const z of zs) for (let k = 0; k + 1 < xs.length; k++) {
    const [p, q] = [adaS.get(`${xs[k]},${z}`), adaS.get(`${xs[k + 1]},${z}`)];
    if (!p.lengan.timur || !q.lengan.barat) continue;
    garis("x", z, p.x + p.wz / 2 + ujung, q.x - q.wz / 2 - ujung, p.wx);
  }
  for (const x of xs) for (let k = 0; k + 1 < zs.length; k++) {
    const [p, q] = [adaS.get(`${x},${zs[k]}`), adaS.get(`${x},${zs[k + 1]}`)];
    garis("z", x, p.z + p.wx / 2 + ujung, q.z - q.wx / 2 - ujung, p.wz);
  }

  // ---- Gedung: fasad, atap, perangkat atap ----------------------------------------------------------------
  tata.bangunan.forEach((b, bi) => {
    const [cx, cz, sx, sz] = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, b.x1 - b.x0, b.z1 - b.z0];
    if (diTapakSektor(sektor.tapak, cx, cz)) return;
    const kecil = b.tipe === "rumah" || b.tipe === "ruko";
    const fh = kecil ? TINGGI_FASAD.kecil : TINGGI_FASAD.besar;
    const hh = hash(bi, 31);
    const lantai = Math.max(1, Math.round(b.badan / fh));
    const toko = SEL.toko[Math.floor(hash(bi, 32) * 4)];
    // rupa kedua per gedung (bukan per muka): satu gedung tidak mencampur dua rupa di lantai atasnya
    const rupa = hash(bi, 51);
    const atas = b.tipe === "menara" ? (rupa < 0.4 ? SEL.menaraKisi : SEL.menara)
      : b.tipe === "gedung" ? (hh < 0.5 ? (rupa < 0.6 ? SEL.kantorPita : SEL.kantor) : rupa < 0.3 ? SEL.apartemenBalkon : SEL.apartemen)
      : rupa < 0.4 ? SEL.rumahPintu : SEL.rumah;
    const bawah = b.tipe === "rumah" ? atas : b.tipe === "ruko" || hash(bi, 33) < 0.6 ? toko : SEL.kantor;
    const adaBawah = b.tipe !== "rumah";
    const sisiFasad = [
      ["x", 1, sx, cz + sz / 2 + 0.1, cx],
      ["x", -1, sx, cz - sz / 2 - 0.1, cx],
      ["z", 1, sz, cx + sx / 2 + 0.1, cz],
      ["z", -1, sz, cx - sx / 2 - 0.1, cz],
    ];
    sisiFasad.forEach(([sumbu, arah, lebar, tetap, tengah], si) => {
      const ulangU = Math.max(1, Math.round(lebar / 4));
      const seed = hash(bi * 4 + si, 34);
      const y0 = TANAH;
      if (adaBawah && lantai > 1) {
        r.fasad.push([sumbu === "x" ? tengah : tetap, y0 + fh / 2, sumbu === "x" ? tetap : tengah, lebar * 0.96, fh * 0.98, sumbu, arah, ulangU, 1, bawah, seed]);
        const ulangV = lantai - 1;
        r.fasad.push([sumbu === "x" ? tengah : tetap, y0 + fh + (b.badan - fh) / 2, sumbu === "x" ? tetap : tengah, lebar * 0.96, (b.badan - fh) * 0.98, sumbu, arah, ulangU, ulangV, atas, seed]);
      } else r.fasad.push([sumbu === "x" ? tengah : tetap, y0 + b.badan / 2, sumbu === "x" ? tetap : tengah, lebar * 0.96, b.badan * 0.98, sumbu, arah, ulangU, lantai, adaBawah ? bawah : atas, seed]);
      // papan nama toko di atas pintu: kotak tipis berwarna yang menjorok 0,4 m, hanya di lantai dasar toko dekat pusat
      if (adaBawah && bawah !== SEL.kantor && lebar > 8 && dekat(cx, cz, 200) && hash(bi * 4 + si, 46) < 0.25) {
        const pj = Math.min(lebar * 0.45, 6.5), tp = tetap + arah * 0.3;
        const w = PAPAN[Math.floor(hash(bi * 4 + si, 47) * PAPAN.length)];
        if (sumbu === "x") kot(tengah + (hash(bi, 48) - 0.5) * lebar * 0.3, y0 + fh * 0.86, tp, pj, 0.9, 0.5, w);
        else kot(tp, y0 + fh * 0.86, tengah + (hash(bi, 48) - 0.5) * lebar * 0.3, 0.5, 0.9, pj, w);
      }
    });
    // atap: rumah kadang berpelana (bubungan sepanjang sisi terpanjang), ruko dan gedung berperangkat atap
    if (b.atap) {
      // cerobong bata di salah satu lereng, seperti rumah-rumah di rujukan (Ricks Clips, Cities: Skylines 2)
      if (hash(bi, 43) < 0.7) kot(cx + sx * (hash(bi, 44) - 0.5) * 0.5, TANAH + b.badan + b.atap * 0.55 + 1.3, cz + sz * (hash(bi, 45) - 0.5) * 0.3, 1.6, 2.6, 1.6, 0xd4a08a);
      if (hash(bi, 35) < 0.55) r.prisma.push([cx, TANAH + b.badan + b.atap / 2, cz, sx * 1.12, b.atap, sz * 1.12, ATAP[Math.floor(hash(bi, 36) * ATAP.length)], sx >= sz ? 0 : 1, bi]);
      else r.atap.push([cx, TANAH + b.badan + b.atap / 2, cz, sx * 1.12, b.atap, sz * 1.12, ATAP[Math.floor(hash(bi, 36) * ATAP.length)]]);
    } else if (!b.mahkota) {
      const yAtap = TANAH + b.badan;
      if (hash(bi, 37) < 0.65) {
        const [ox, oz] = [(hash(bi, 38) - 0.5) * sx * 0.4, (hash(bi, 39) - 0.5) * sz * 0.4];
        kot(cx + ox, yAtap + 0.8, cz + oz, Math.min(3.2, sx * 0.3), 1.6, Math.min(2.2, sz * 0.3), WARNA.abu);
      }
      if (b.badan >= 10 && hash(bi, 40) < 0.4) {
        const [ox, oz] = [(hash(bi, 41) - 0.5) * sx * 0.4, (hash(bi, 42) - 0.5) * sz * 0.4];
        // tangki air di kaki: badan tangki dan tutupnya
        kot(cx + ox, yAtap + 2.2, cz + oz, 2.6, 2.6, 2.6, WARNA.kayu);
        kot(cx + ox, yAtap + 0.5, cz + oz, 0.5, 1, 0.5, WARNA.gelap);
      }
    } else {
      kot(cx + sx * 0.12, TANAH + b.badan + b.mahkota + 0.9, cz, Math.min(2.8, sx * 0.25), 1.8, Math.min(2.2, sz * 0.25), WARNA.abu);
    }
  });

  // ---- Pohon jalan, tiang lampu jalan, taman ----------------------------------------------------------------
  const dekatSimpang = (x, z, R) => tata.simpangan.some((p) => Math.abs(x - p.x) < R + p.wz / 2 && Math.abs(z - p.z) < R + p.wx / 2);
  const gelombang = (id) => hash(id, 90);
  pads.forEach((p, pi) => {
    if (!dekat((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, 260)) return;
    const sisi = [
      { a: [p.x0, p.z0 + 0.9], b: [p.x1, p.z0 + 0.9], n: [0, 1] },
      { a: [p.x0, p.z1 - 0.9], b: [p.x1, p.z1 - 0.9], n: [0, -1] },
      { a: [p.x0 + 0.9, p.z0], b: [p.x0 + 0.9, p.z1], n: [1, 0] },
      { a: [p.x1 - 0.9, p.z0], b: [p.x1 - 0.9, p.z1], n: [-1, 0] },
    ];
    sisi.forEach((s, si) => {
      const panjang = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
      const arah = [(s.b[0] - s.a[0]) / panjang, (s.b[1] - s.a[1]) / panjang];
      const id = pi * 4 + si;
      for (let d = 18 + gelombang(id) * 20, k = 0; d < panjang - 18; d += 46, k++) {
        const [x, z] = [s.a[0] + arah[0] * d, s.a[1] + arah[1] * d];
        if (diTapakSektor(sektor.tapak, x, z) || dekatSimpang(x, z, 16) || diKampus(x, z, 4)) continue;
        // tiang lampu jalan: batang dan kepala yang menjorok ke jalan
        batang(x, TANAH + 3.6, z, 0.5, 7.2, 0.5, WARNA.gelap);
        kot(x - s.n[0] * 0.9, TANAH + 7.3, z - s.n[1] * 0.9, s.n[0] ? 2.2 : 1.2, 0.5, s.n[1] ? 2.2 : 1.2, WARNA.lampu);
        // pohon jalan di tengah antara dua tiang
        const [tx, tz] = [x + arah[0] * 23, z + arah[1] * 23];
        if (d + 23 < panjang - 12 && !diTapakSektor(sektor.tapak, tx, tz) && !dekatSimpang(tx, tz, 14) && !diKampus(tx, tz, 6)) r.pohon.push([tx, tz, 6.5, warnaPohon(hash(id * 9 + k, 92)), JENIS_POHON.bola]);
      }
    });
  });
  // taman: jalur silang dan bangku
  for (const t of tata.taman) {
    const [w, h] = [t.x1 - t.x0, t.z1 - t.z0];
    if (w < 40 || h < 40) continue;
    const [cx, cz] = [(t.x0 + t.x1) / 2, (t.z0 + t.z1) / 2];
    r.jalurTaman.push([t.x0, cz - 1.8, t.x1, cz + 1.8], [cx - 1.8, t.z0, cx + 1.8, t.z1]);
    flat(t.x0, cz - 1.8, t.x1, cz + 1.8, TANAH + 0.03, WARNA.pasir);
    flat(cx - 1.8, t.z0, cx + 1.8, t.z1, TANAH + 0.04, WARNA.pasir);
    if (dekat(cx, cz, 320) && !diKampus(cx, cz, 10)) for (const [bx, bz, mx] of [[cx - 10, cz - 3.2, 1], [cx + 10, cz + 3.2, 1], [cx - 3.2, cz + 10, 0], [cx + 3.2, cz - 10, 0]]) {
      kot(bx, TANAH + 0.45, bz, mx ? 2.8 : 0.8, 0.9, mx ? 0.8 : 2.8, WARNA.kayu);
    }
  }

  // ---- Lampu lalu lintas: tiang dan rumah sinyal (lensa digambar kota3d.js) ----------------------------------------
  const kepala = susunKepala(tata).filter((k) => !diKampus(k.tiang[0], k.tiang[1], 0.8));
  r.kepala = kepala;
  for (const k of kepala) {
    const [x, z] = k.tiang;
    batang(x, TANAH + 4.5, z, 0.55, 9, 0.55, WARNA.gelap);
    // rumah sinyal menghadap kendaraan yang datang
    const mx = k.hadap[0] !== 0;
    kot(x + k.hadap[0] * 0.55, TANAH + 8.2, z + k.hadap[1] * 0.55, mx ? 0.9 : 1.3, 3.6, mx ? 1.3 : 0.9, WARNA.gelap);
  }

  return r;
}

/** Mahkota menara dalam empat bentuk (40% satu kotak 0,6, 25% bertingkat, 20% lebar 0,88, 15% ramping dengan antena). Puncaknya selalu
 *  di tengah jejak setinggi `b.mahkota`: hub sinyal dan drone membaca titik itu. Mengembalikan { kotak, batang } di koordinat dunia. */
export function susunMahkota(b, bi, warna) {
  const [cx, cz, sx, sz] = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, b.x1 - b.x0, b.z1 - b.z0];
  const [dasar, m] = [TANAH + b.badan, b.mahkota];
  const tumpuk = (f, y0, tinggi) => [cx, dasar + y0 + tinggi / 2, cz, sx * f, tinggi, sz * f, warna];
  const h = hash(bi, 52);
  if (h < 0.4) return { kotak: [tumpuk(0.6, 0, m)], batang: [] };
  if (h < 0.65) return { kotak: [tumpuk(0.82, 0, m * 0.45), tumpuk(0.5, m * 0.45, m * 0.55)], batang: [] };
  if (h < 0.85) return { kotak: [tumpuk(0.88, 0, m)], batang: [] };
  return { kotak: [tumpuk(0.45, 0, m)], batang: [[cx, dasar + m + 3, cz, 0.4, 6, 0.4, WARNA.abu]] };
}

export const ukuranPohon = (jenis, d) => [[d, d, d], [0.9 * d, 1.5 * d, 0.9 * d], [0.7 * d, 1.45 * d, 0.7 * d], [0.9 * d, 0.55 * d, 0.9 * d]][jenis];

/** Halte bus di tepi blok sebelah lintasan lingkaran: { x, z, sumbu, arah } (arah = sisi blok, +1 atau -1). */
export function susunHalte(tata, lalin) {
  const hasil = [];
  for (const h of lalin.hasilLoop) {
    if (h.halteS === null) continue;
    const { xa, xb, za, zb, l } = h.loop.rect;
    const [x, z] = titikDiTrek(h.loop, h.halteS);
    const [sumbu, arah, garisTetap] = Math.abs(z - (za + l)) < 0.01 ? ["x", 1, za] : Math.abs(z - (zb - l)) < 0.01 ? ["x", -1, zb] : Math.abs(x - (xa + l)) < 0.01 ? ["z", 1, xa] : ["z", -1, xb];
    const mendatar = sumbu === "x";
    const p0 = tata.simpangan.find((p) => (mendatar ? p.z === garisTetap : p.x === garisTetap));
    const jarak = arah * ((mendatar ? p0.wx : p0.wz) / 2 + 0.9);
    const pos = mendatar ? [x, garisTetap + jarak] : [garisTetap + jarak, z];
    const tabrak = tata.bangunan.some((b) => pos[0] > b.x0 - 3 && pos[0] < b.x1 + 3 && pos[1] > b.z0 - 3 && pos[1] < b.z1 + 3);
    if (!tabrak) hasil.push({ x: pos[0], z: pos[1], sumbu, arah });
  }
  return hasil;
}

/** Kotak halte: atap, dinding belakang kaca, bangku, tiang rambu. */
export function kotakHalte(halte) {
  const hasil = [];
  for (const h of halte) {
    const m = h.sumbu === "x";
    const [pj, dl] = m ? [5.2, 1.6] : [1.6, 5.2];
    hasil.push([h.x, TANAH + 3.3, h.z, ...(m ? [5.6, 0.35, 1.9] : [1.9, 0.35, 5.6]), WARNA.kuning]);
    for (const e of [-1, 1]) hasil.push([m ? h.x + e * 2.5 : h.x, TANAH + 1.6, m ? h.z : h.z + e * 2.5, 0.3, 3.2, 0.3, WARNA.gelap]);
    hasil.push([m ? h.x : h.x + h.arah * 0.7, TANAH + 1.5, m ? h.z + h.arah * 0.7 : h.z, m ? pj : 0.15, 2.4, m ? 0.15 : dl, WARNA.kaca]);
    hasil.push([h.x, TANAH + 0.45, h.z, m ? 3.2 : 0.8, 0.9, m ? 0.8 : 3.2, WARNA.kayu]);
    hasil.push([m ? h.x + 3.4 : h.x, TANAH + 3.2, m ? h.z : h.z + 3.4, 0.25, 6.4, 0.25, WARNA.gelap]);
    hasil.push([m ? h.x + 3.4 : h.x, TANAH + 6.1, m ? h.z : h.z + 3.4, 1.8, 1.4, 0.3, WARNA.kuning]);
  }
  return hasil;
}
