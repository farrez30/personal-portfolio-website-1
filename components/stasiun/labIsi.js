// Isi modul lab satelit (ADR 0043, perkayaan stasiun 9 Des 2026) sebagai data tanpa three.js, supaya letak
// benda, tabrakan dengan rel kamera, dan anggaran bisa dites di Node (tests/stasiun-lab-isi.test.mjs).
// labIsi3d.js mengubahnya jadi mesh.
//
// Rujukan bentuk (riset 9 Des 2026, desain/cerita-v5/riset-isi-stasiun.md): rak ISPR 2 x 1,05 m dengan kabel
// antarrak (Wikipedia ISPR), kerucut ujung modul berwarna biru dan putih sebagai penanda arah (Destiny),
// kabin kru seukuran rak (Harmony, ESA), treadmill COLBERT berharness bungee, lampu LED yang warnanya
// bergeser sepanjang hari (NASA SSLA), Cupola berjendela bulat ke bumi, tas kargo kain (CTB).
// Kerangka lokal sama dengan lab.js: x sepanjang lorong, y ke atas (dek -1,2, plafon +1,2), dinding rak z -1,2,
// dinding jendela z +1,2.
import { RUANG, MODUL, NODE, RAK, MUKA_RAK, PERALATAN, JENDELA_LAB, pusatModul } from "./lab.js";

export const W = {
  krem: 0xe9e4da, pasir: 0xd9d2c6, abu: 0xbdb5a8, logam: 0x847e75, tua: 0x4b4a5c, malam: 0x2a2836,
  kuning: 0xf2d27a, koral: 0xe0574b, biru: 0x7fa8e0, biruTua: 0x2f5e9e, hijau: 0x8fe39c, putih: 0xf6efe3, kain: 0xece4d2, kulit: 0xf2b8a0,
};
// Kode warna per modul (Destiny: ujung berwarna penanda arah): modul genap biru dingin, ganjil koral hangat.
export const TEMA = [
  { aksen: W.biru, lampu: [0.88, 0.93, 1.0], nama: "lab" },
  { aksen: W.koral, lampu: [1.0, 0.9, 0.78], nama: "kru" },
];
export const temaModul = (m) => TEMA[m % TEMA.length];

const [Y0, Y1] = RUANG.y;
const [Z0, Z1] = RUANG.z;
const k = (ukuran, pos, warna, rot) => ({ bentuk: "kotak", ukuran, pos, warna, ...(rot ? { rot } : {}) });
const s = (ukuran, pos, sumbu, warna) => ({ bentuk: "silinder", ukuran, pos, sumbu, warna });
const c = (ukuran, pos, sumbu, warna) => ({ bentuk: "cincin", ukuran, pos, sumbu, warna });
// Pita: sabuk pendek di sekeliling pipa (silinder pendek, 32 segitiga) pengganti cincin torus (80 segitiga) untuk penjepit.
const pita = (ukuran, pos, sumbu, warna) => ({ bentuk: "pita", ukuran, pos, sumbu, warna });
const b = (r, pos, warna) => ({ bentuk: "bola", ukuran: [r], pos, warna });

// Sel atlas lukis (papan): nama -> indeks sel 4 x 4, dilukis labIsi3d.js.
export const SEL = { panel: 0, kisi: 1, lantai: 2, papan: 3, tanda: 4, tirai: 5, sabuk: 6, tas: 7, kapsul: 8, palang: 9, plakat: 10, garis: 11, kayu: 12 };
const p = (sel, pos, ukuran, hadap, tint = 0xffffff) => ({ sel, pos, ukuran, hadap, tint });

// Letak rak per modul (sama dengan lab.js LETAK_RAK) dan ceruk kosong di modul terakhir.
const LETAK = [-1.8, -0.6, 0.6, 1.8];
const kosongDi = (S, m) => LETAK.map((dx, i) => ({ x: pusatModul(m) + dx, ada: S.rak.some((r) => r.modul === m && Math.abs(r.x - (pusatModul(m) + dx)) < 1e-6) })).filter((q) => !q.ada).map((q) => q.x);

/**
 * Seluruh isi dari susunan lab. Hasil:
 *  statis: bagian (bentuk) yang digabung ke kulit modul (nol draw call tambahan);
 *  papan: bidang bertekstur lukis (satu mesh);
 *  layar: layar hidup { pos, ukuran, hadap, jenis };
 *  kedip: lampu peringatan { pos, fase, warna };
 *  melayang: benda nol gravitasi { id, pos, ... };
 *  kru: astronot { id, jenis, pos, hadap };
 *  padat: kotak padat untuk tes tabrakan dengan rel kamera.
 */
export function isiLab(S) {
  const statis = [];
  const papan = [];
  const layar = [];
  const kedip = [];
  const cahaya = [];
  const padat = [];
  const solid = (nama, pos, ukuran) => padat.push({ nama, min: pos.map((v, i) => v - ukuran[i] / 2), max: pos.map((v, i) => v + ukuran[i] / 2) });
  const nodeX = (m) => (NODE[0] + NODE[1]) / 2 + pusatModul(m);
  const panjang = MODUL.panjang;

  for (let m = 0; m < S.modul; m++) {
    const cx = pusatModul(m);
    const T = temaModul(m);
    const rakM = S.rak.filter((r) => r.modul === m);

    // ---- Plafon: nampan kabel berusuk, pipa berwarna modul, kisi udara, panel lampu ---------------
    statis.push(k([panjang - 0.7, 0.05, 0.34], [cx, Y1 - 0.06, -0.2], W.tua));
    for (let i = -3; i <= 3; i++) statis.push(k([0.05, 0.08, 0.38], [cx + i * 1.05, Y1 - 0.075, -0.2], W.logam));
    statis.push(s([0.05, panjang - 0.5], [cx, Y1 - 0.1, -0.74], "x", T.aksen));
    statis.push(s([0.034, panjang - 0.5], [cx, Y1 - 0.09, 0.62], "x", W.logam));
    for (let i = 0; i < 6; i++) statis.push(pita([0.055, 0.02], [cx - 3 + i * 1.2, Y1 - 0.1, -0.74], "x", W.kuning));
    for (const [dz, wr] of [[-0.5, W.hijau], [-0.44, W.biru], [-0.38, W.koral]]) statis.push(s([0.013, panjang - 1.0], [cx, Y1 - 0.13, dz + 0.5], "x", wr));
    for (const dx of [-2.4, 0.0, 2.4]) papan.push(p("kisi", [cx + dx, Y1 - 0.004, 0.2], [0.7, 0.34], "-y"));
    // panel lampu LED di plafon: empat per modul, bingkai logam (bidang terangnya dibuat labIsi3d.js)
    for (const dx of [-3, -1, 1, 3]) statis.push(k([1.32, 0.03, 0.42], [cx + dx, Y1 - 0.02, 0], W.logam));
    // genangan cahaya di dek di bawah tiap panel
    for (const dx of [-3, -1, 1, 3]) cahaya.push({ jenis: "genangan", pos: [cx + dx, Y0 + 0.006, 0], ukuran: [2.0, 1.5], hadap: "+y" });
    // bayangan kontak di sambungan plafon dan dek dengan dinding
    cahaya.push({ jenis: "bayang", pos: [cx, Y1 - 0.01, Z0 + 0.14], ukuran: [panjang, 0.42], hadap: "-y" });
    cahaya.push({ jenis: "bayang", pos: [cx, Y0 + 0.01, Z0 + 0.14], ukuran: [panjang, 0.42], hadap: "+y" });
    cahaya.push({ jenis: "bayang", pos: [cx, Y1 - 0.01, Z1 - 0.14], ukuran: [panjang, 0.42], hadap: "-y" });
    cahaya.push({ jenis: "bayang", pos: [cx, Y0 + 0.01, Z1 - 0.14], ukuran: [panjang, 0.42], hadap: "+y" });

    // ---- Dek: lempeng kisi, jalur penanda arah berwarna modul, tali kaki -----------------------------
    for (let i = 0; i < 4; i++) papan.push(p("lantai", [cx - 3.0 + i * 2.0, Y0 + 0.004, -0.15], [1.96, 1.2], "+y"));
    statis.push(k([panjang - 0.4, 0.012, 0.1], [cx, Y0 + 0.012, 0.55], T.aksen));
    for (const dx of [-2.6, 0.2, 2.8]) statis.push(c([0.11, 0.022], [cx + dx, Y0 + 0.07, 0.15], "x", W.kuning));

    // ---- Rak loker: pipa tegak di celah, kabel bungee di jalur tengah, deretan lampu status ----------
    for (const r of rakM) {
      const gx = r.x + RAK.lebar / 2 + 0.075;
      statis.push(s([0.038, Y1 - Y0 - 0.1], [gx, 0, -1.08], "y", r.r % 2 ? T.aksen : W.logam));
      for (const y of [-0.8, 0.0, 0.8]) statis.push(pita([0.05, 0.02], [gx, y, -1.08], "y", W.kuning));
      // jalur tengah antara dua loker (|y| < 0,09): tali bungee dan kancing velcro
      statis.push(k([RAK.lebar * 0.9, 0.012, 0.012], [r.x, 0.045, MUKA_RAK + 0.025], W.kuning));
      statis.push(k([RAK.lebar * 0.9, 0.012, 0.012], [r.x, -0.045, MUKA_RAK + 0.025], W.kuning));
      for (const dx of [-0.38, 0.38]) statis.push(k([0.07, 0.05, 0.02], [r.x + dx, 0, MUKA_RAK + 0.03], W.koral));
      // kepala rak: kisi dan deretan tiga lampu status
      statis.push(k([RAK.lebar * 0.86, 0.045, 0.03], [r.x, 0.955, MUKA_RAK + 0.01], W.malam));
      for (let i = 0; i < 3; i++) kedip.push({ pos: [r.x - 0.2 + i * 0.2, 0.955, MUKA_RAK + 0.03], fase: r.r * 1.3 + i * 0.7, warna: [W.hijau, W.kuning, W.biru][i], ukuran: 0.03 });
      // kaki rak: panel servis dan kabel menjuntai ke dek
      statis.push(k([RAK.lebar * 0.7, 0.05, 0.03], [r.x, -0.955, MUKA_RAK + 0.01], W.logam));
    }
    // kabel yang melintas antarrak di atas loker (port utilitas ISPR): tali tipis berwarna
    for (let i = 0; i + 1 < rakM.length; i++) {
      const a = rakM[i].x + RAK.lebar / 2;
      const bx = rakM[i + 1].x - RAK.lebar / 2;
      for (const [dy, wr] of [[1.0, W.hijau], [1.03, W.biru]]) statis.push(s([0.012, bx - a + 0.2], [(a + bx) / 2, dy, -1.0], "x", wr));
    }
    // ceruk rak kosong: tirai penutup seperti bay Destiny
    for (const x of kosongDi(S, m)) {
      papan.push(p("tirai", [x, 0, MUKA_RAK + 0.02], [RAK.lebar, RAK.tinggi], "+z"));
      statis.push(k([RAK.lebar + 0.04, 0.04, 0.05], [x, RAK.tinggi / 2, MUKA_RAK + 0.02], W.logam));
    }

    // ---- Dinding rak di ujung modul: papan info, pemadam, kotak P3K, jam, tanda palka ---------------
    const kiri = cx - 3.2;
    const kanan = cx + 3.35;
    if (T.nama === "lab") {
      papan.push(p("papan", [kiri, 0.28, Z0 + 0.012], [1.3, 0.95], "+z"));
      statis.push(k([1.36, 0.05, 0.04], [kiri, 0.78, Z0 + 0.025], W.logam));
      statis.push(s([0.075, 0.46], [kiri + 0.95, -0.7, Z0 + 0.12], "y", W.koral));
      statis.push(s([0.035, 0.1], [kiri + 0.95, -0.42, Z0 + 0.12], "y", W.malam));
      papan.push(p("plakat", [kiri + 0.95, -0.2, Z0 + 0.012], [0.3, 0.3], "+z"));
      // pos kerja: konsol berlayar tiga, kursi dengan pijakan kaki
      statis.push(k([1.5, 0.46, 0.5], [kanan, -0.94, Z0 + 0.3], W.pasir));
      statis.push(k([1.54, 0.05, 0.54], [kanan, -0.69, Z0 + 0.3], W.logam));
      solid("konsol", [kanan, -0.94, Z0 + 0.3], [1.5, 0.46, 0.5]);
      for (let i = 0; i < 3; i++) {
        statis.push(k([0.5, 0.34, 0.04], [kanan - 0.52 + i * 0.52, -0.38, Z0 + 0.1], W.tua, [-0.22, 0, 0]));
        layar.push({ pos: [kanan - 0.52 + i * 0.52, -0.38, Z0 + 0.128], ukuran: [0.44, 0.28], hadap: "+z", jenis: i, miring: -0.22 });
      }
      statis.push(k([1.5, 0.45, 0.05], [kanan, 0.1, Z0 + 0.03], W.pasir));
      layar.push({ pos: [kanan, 0.12, Z0 + 0.062], ukuran: [1.3, 0.34], hadap: "+z", jenis: 3 });
      for (const dx of [-0.35, 0.35]) statis.push(c([0.09, 0.02], [kanan + dx, Y0 + 0.07, Z0 + 0.85], "y", W.kuning));
    } else {
      // kapsul tidur bersusun dua, tirai terbuka sedikit
      for (const [dy, nama] of [[-0.55, "bawah"], [0.5, "atas"]]) {
        statis.push(k([1.5, 0.9, 0.46], [kiri - 0.1, dy, Z0 + 0.25], W.pasir));
        papan.push(p("kapsul", [kiri - 0.1, dy, Z0 + 0.482], [1.38, 0.78], "+z", 0xfff1ec));
        statis.push(k([1.38, 0.05, 0.02], [kiri - 0.1, dy - 0.35, Z0 + 0.49], T.aksen));
        solid(`kapsul ${nama}`, [kiri - 0.1, dy, Z0 + 0.25], [1.5, 0.9, 0.46]);
      }
      statis.push(k([1.5, 0.05, 0.46], [kiri - 0.1, 0.0, Z0 + 0.25], W.logam));
      // gym: treadmill COLBERT di dek dengan harness bungee ke langit-langit
      statis.push(k([1.5, 0.12, 0.55], [kanan, Y0 + 0.08, Z0 + 0.35], W.tua));
      papan.push(p("sabuk", [kanan, Y0 + 0.146, Z0 + 0.35], [1.3, 0.48], "+y"));
      solid("treadmill", [kanan, Y0 + 0.1, Z0 + 0.35], [1.5, 0.2, 0.55]);
      for (const dx of [-0.5, 0.5]) statis.push(s([0.012, 1.0], [kanan + dx, Y0 + 0.7, Z0 + 0.35], "y", W.kuning));
      statis.push(k([0.5, 0.06, 0.5], [kanan, Y1 - 0.2, Z0 + 0.35], W.logam));
      papan.push(p("plakat", [kanan - 0.9, 0.35, Z0 + 0.012], [0.4, 0.4], "+z"));
    }
    // dinding jendela: tumpukan tas kargo bersabuk velcro di antara rak peralatan, pegangan tangan panjang
    for (const dx of [3.2]) {
      for (const [dy, dz] of [[-1.0, 0.0], [-0.72, 0.0], [-1.0, -0.4]]) {
        const bx = cx + dx + (dz ? 0.3 : 0);
        statis.push(k([0.56, 0.27, 0.38], [bx, dy, Z1 - 0.2 + dz * 0.1 - 0.12], W.kain));
        papan.push(p("tas", [bx, dy, Z1 - 0.2 + dz * 0.1 + 0.073], [0.5, 0.22], "+z"));
      }
      solid("tas kargo", [cx + dx + 0.15, -0.9, Z1 - 0.32], [0.9, 0.6, 0.5]);
    }
    statis.push(s([0.022, panjang - 0.8], [cx, -0.42, Z1 - 0.28], "x", W.kuning));
    // tanda palka di sekat kedua ujung modul
    for (const sx of [-1, 1]) {
      const x = cx + (sx * panjang) / 2 + (sx > 0 ? -0.05 : 0.05);
      papan.push(p("tanda", [x, 0.92, -0.62], [0.5, 0.2], sx > 0 ? "-x" : "+x"));
      kedip.push({ pos: [x - sx * 0.05, 1.02, 0.5], fase: m * 2 + (sx > 0 ? 1 : 0), warna: W.koral, ukuran: 0.05, peringatan: true });
    }
    // garis kode warna ujung modul (biru di -x, krem di +x, seperti kerucut Destiny)
    statis.push(k([0.02, Y1 - Y0, 0.05], [cx - panjang / 2 + 0.07, 0, Z0 + 0.1], W.biru));
    statis.push(k([0.02, Y1 - Y0, 0.05], [cx + panjang / 2 - 0.07, 0, Z0 + 0.1], W.kuning));
    // layar peralatan di rak jendela (sudah ada layar gelap kecil di lab3d.js; ini yang hidup)
    for (const dx of PERALATAN.letak) {
      const x = cx + dx;
      if (m === 0 && Math.abs(x - JENDELA_LAB.pusat[0]) < 0.9) continue;
      layar.push({ pos: [x, 0.45, Z1 - PERALATAN.dalam - 0.03], ukuran: [0.56, 0.31], hadap: "-z", jenis: (PERALATAN.letak.indexOf(dx) * 2 + m * 3 + 1) % 6 });
      // kisi napas dan pelat servis di badan rak peralatan, supaya dinding jendela tidak hanya kotak abu
      papan.push(p("kisi", [x, -0.5, Z1 - PERALATAN.dalam - 0.008], [0.8, 0.46], "-z"));
      papan.push(p("panel", [x, 0.82, Z1 - PERALATAN.dalam - 0.008], [0.9, 0.26], "-z"));
      statis.push(s([0.014, PERALATAN.tinggi - 0.1], [x + PERALATAN.lebar / 2 - 0.05, 0, Z1 - PERALATAN.dalam - 0.02], "y", T.aksen));
    }
  }

  // ---- Node: kubah Cupola di dek, cahaya bumi ------------------------------------------------------
  for (let m = 0; m + 1 < S.modul; m++) {
    const x = nodeX(m);
    // bingkai Cupola di dek: cincin logam rendah dan enam jendela kecil (dulu geometri sendiri di kulit; menggabungkannya bersama isi diam
    // merusak halo loker di SwiftShader, jadi bingkainya memakai bentuk isi diam yang sama)
    statis.push(c([0.6, 0.05], [x, Y0 + 0.07, 0], "y", W.logam));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      statis.push(k([0.1, 0.07, 0.1], [x + Math.cos(a) * 0.74, Y0 + 0.04, Math.sin(a) * 0.74], W.malam, [0, -a, 0]));
    }
    cahaya.push({ jenis: "bumi", pos: [x, Y0 + 0.012, 0], ukuran: [3.2, 3.2], hadap: "+y" });
    cahaya.push({ jenis: "bumi", pos: [x, Y0 + 0.9, 0], ukuran: [2.2, 2.2], hadap: "+y" });
  }
  // node tunggal bila hanya satu modul tidak ada; Cupola dibuat labIsi3d.js dari nodeX
  return { statis, papan, layar, kedip, cahaya, padat, melayang: melayangSpek(S), kru: kruSpek(S), cupola: Array.from({ length: Math.max(0, S.modul - 1) }, (_, m) => ({ x: nodeX(m), r: 0.55 })) };
}

// Benda nol gravitasi, melayang pelan di lapisan antara kamera dan rak (z -0,35 sampai -0,05, jauh dari rel
// z 0,55): pena, bola air, buku catatan, kantong makanan, kunci pas. Satu mesh, tiap benda satu bagian.
// `bentuk`: pena, bola, buku, kantong, kunci. Gerak: hanyut sinus berbeda fase tiap benda.
function melayangSpek(S) {
  const daftar = [];
  const bentuk = ["pena", "bola", "buku", "kantong", "kunci", "bola", "pena", "buku"];
  // letak di celah antarrak (dx +-0,6 dari pusat rak): laci yang meluncur 0,42 m hanya selebar pintu (+-0,45), jadi
  // celah itu bebas, dan z -0,3 menjauhi lensa rel (z 0,55) sejauh 0,85 m.
  const baris = [[-0.6, 0.55], [0.6, -0.3], [-0.6, -0.55], [0.6, 0.35]];
  S.rak.forEach((r, i) => {
    const [dx, y] = baris[i % baris.length];
    daftar.push({ id: `m${i}`, bentuk: bentuk[i % bentuk.length], pos: [r.x + dx, y, -0.34], fase: i * 1.7 });
  });
  return daftar;
}

// Kru: operator di konsol (modul tema lab), pelari di treadmill (tema kru), pembaca di node, drone servis.
function kruSpek(S) {
  const kru = [];
  for (let m = 0; m < S.modul; m++) {
    const cx = pusatModul(m);
    if (temaModul(m).nama === "lab") kru.push({ id: `operator${m}`, jenis: "ketik", pos: [cx + 3.4, -0.25, Z0 + 0.62], hadap: Math.PI, fase: m });
    else kru.push({ id: `pelari${m}`, jenis: "lari", pos: [cx + 3.35, -0.41, Z0 + 0.42], hadap: Math.PI, fase: m });
  }
  for (let m = 0; m + 1 < S.modul; m++) kru.push({ id: `pembaca${m}`, jenis: "baca", pos: [(NODE[0] + NODE[1]) / 2 + pusatModul(m) + 0.95, -0.72, -0.8], hadap: 0.5, fase: m });
  return kru;
}

/** Gerak drone servis (kubus berhidung biru, pita kuning) pada t detik: bolak-balik di bawah plafon. */
export function gerakDrone(t, S) {
  const akhir = pusatModul(S.modul - 1) + 3;
  const u = (Math.sin(t * 0.09) + 1) / 2;
  return { pos: [-3.2 + (akhir + 3.2) * u, 0.92 + 0.05 * Math.sin(t * 0.8), -0.38 + 0.12 * Math.sin(t * 0.31)], putar: Math.cos(t * 0.09) > 0 ? -Math.PI / 2 : Math.PI / 2 };
}

/** Warna lampu LED plafon pada t detik: bergeser pelan antara putih-dingin dan krem hangat (siklus 24 jam NASA, dipercepat). */
export function warnaLampu(m, t) {
  const [r, g, bl] = temaModul(m).lampu;
  const u = 0.5 + 0.5 * Math.sin(t * 0.05 + m);
  return [0.92 + (r - 0.92) * u, 0.93 + (g - 0.93) * u, 0.95 + (bl - 0.95) * u];
}

/** Kotak padat isi modul untuk bendaLab (tes tembus rel kamera). */
export const padatIsi = (S) => isiLab(S).padat;
export { Z0 as DINDING_RAK, Z1 as DINDING_JENDELA };
