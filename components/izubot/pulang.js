// Izubot pulang ke dock (pojok kanan bawah) setelah dijatuhkan di tempat lain. Satu cara dipilih acak dari kantong
// (tanpa tiga cara terakhir), disaring jarak. Katalog dan pagar hak cipta di desain/izubot-transisi/riset-pulang.md:
// motif generik saja, tanpa lambang, kostum, atau suara tokoh terkenal.
//
// Murni: pulang(cara, u, opsi) untuk u = detik sejak mulai. Mengembalikan
//   geser  {x, y} px wadah relatif rumah (y = 0 lantai, y negatif ke atas),
//   ubah   penyesuaian pose (lihat tindih() di seret.js),
//   bawah, atas  SVG properti di koordinat tokoh (viewBox -10..110), di belakang dan di depan tokoh,
//   selesai.
// Properti yang diam di dunia (rel, tali, pintu) dihitung dari koordinat rumah lalu dikurangi geser sekarang.

const jepit = (n, a, b) => Math.max(a, Math.min(b, n));
const lerp = (a, b, t) => a + (b - a) * t;
const halus = (t) => { t = jepit(t, 0, 1); return t * t * (3 - 2 * t); };
const tahap = (u, a, b) => jepit((u - a) / (b - a), 0, 1);
const masukKeluar = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lewat = (t) => { const c = 1.7; t = jepit(t, 0, 1); return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const r1 = (n) => Math.round(n * 10) / 10;
const pt = (p) => `${r1(p[0])} ${r1(p[1])}`;

// Durasi dasar per cara (detik) dan kelompok untuk kantong acak.
export const CARA = {
  renang: { d: 2.4, k: "jalan" }, karet: { d: 1.1, k: "jalan" },
  jubah: { d: 1.8, k: "terbang" }, baling: { d: 2.2, k: "terbang" }, balon: { d: 2.7, k: "terbang" },
  payung: { d: 2.4, k: "terbang" }, pesawat: { d: 2.0, k: "terbang" }, roket: { d: 1.6, k: "terbang" }, burung: { d: 2.5, k: "terbang" },
  mobil: { d: 1.8, k: "kendaraan" }, rel: { d: 2.4, k: "kendaraan" }, permadani: { d: 2.3, k: "kendaraan" },
  ayunanTali: { d: 2.3, k: "tali" }, zipline: { d: 1.6, k: "tali" },
  pintu: { d: 1.7, k: "dunia" }, kilau: { d: 0.9, k: "dunia" },
};
export const DAFTAR_CARA = Object.keys(CARA);

// Kantong acak berbobot jarak: dekat (< 160 px) hanya cara pendek; tiga cara dan dua kelompok terakhir tidak diulang.
export function pilihCara(jarak, riwayat = [], rnd = Math.random) {
  const dekat = ["karet", "kilau", "pintu", "mobil", "renang"];
  let calon = jarak < 160 ? dekat : DAFTAR_CARA;
  const akhir = riwayat.slice(-3), kel = riwayat.slice(-2).map((c) => CARA[c]?.k);
  let saring = calon.filter((c) => !akhir.includes(c) && !kel.includes(CARA[c].k));
  if (!saring.length) saring = calon.filter((c) => !akhir.includes(c));
  if (!saring.length) saring = calon;
  return saring[Math.floor(rnd() * saring.length) % saring.length];
}

// Durasi menyesuaikan jarak: 1 px tambahan = 0,6 ms, dibatasi supaya hiburan tidak lebih dari 3,2 s (NN/g, riset).
export function durasi(cara, jarak) {
  const c = CARA[cara];
  if (cara === "kilau" || cara === "karet") return c.d;
  return jepit(c.d + Math.max(0, jarak - 400) * 0.0006, c.d, 3.2);
}

// Kapur: garis putih tebal, ujung bulat.
const garis = (w, d, tebal = 2.4, extra = "") => `<path d="${d}" fill="none" stroke="${w}" stroke-width="${tebal}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
const bulat = (w, c, r, isi = "none", tebal = 2) => `<circle cx="${r1(c[0])}" cy="${r1(c[1])}" r="${r1(r)}" fill="${isi}" stroke="${w}" stroke-width="${tebal}"/>`;

// Jalur umum: lengkung naik (punuk) dari titik awal ke rumah.
function punuk(dari, s, tinggi) {
  return { x: lerp(dari.x, 0, s), y: lerp(dari.y, 0, s) - Math.sin(Math.PI * s) * tinggi };
}

export function pulang(cara, u, opsi = {}) {
  const { dari = { x: -400, y: 0 }, skala = 1.1, warna = "#f5f0e6", latar = "#1f1e1c" } = opsi;
  const D = opsi.durasi ?? durasi(cara, Math.hypot(dari.x, dari.y));
  const s = jepit(u / D, 0, 1);
  const arah = dari.x < 0 ? 1 : -1; // menuju kanan bila rumah di kanan
  const jarak = Math.hypot(dari.x, dari.y);
  const W = warna;
  let geser = { x: dari.x, y: dari.y }, ubah = {}, bawah = "", atas = "";
  // titik dunia (px dari rumah) ke koordinat tokoh sekarang
  const keTokoh = (px, py) => [(px - geser.x) / skala + 50, (py - geser.y) / skala + 92];
  const condong = (deg) => deg * arah;

  switch (cara) {
    case "renang": {
      // tutup hidung dan menyelam kecil, gaya bebas di udara dengan gelembung kapur, mengibas di akhir
      const a = tahap(s, 0, 0.2), b = tahap(s, 0.2, 0.85), c = tahap(s, 0.85, 1);
      const j = masukKeluar(b);
      geser = punuk(dari, j, Math.min(70, jarak * 0.18) + 30 * Math.sin(Math.PI * a));
      if (a < 1) {
        ubah = { tKa: { x: 52, y: 52 }, tKi: { x: 22, y: 30 }, sy: 1 - 0.12 * Math.sin(Math.PI * a), ekspresi: "kaget", mata: a > 0.5 ? "pejam" : undefined };
      } else if (c === 0) {
        const w = u * 7;
        ubah = {
          miring: condong(55), tKi: { x: 50 + Math.cos(w) * 30, y: 46 + Math.sin(w) * 24 }, tKa: { x: 50 + Math.cos(w + Math.PI) * 30, y: 46 + Math.sin(w + Math.PI) * 24 },
          sudutKakiKi: 12 + Math.sin(u * 16) * 14, sudutKakiKa: 12 - Math.sin(u * 16) * 14, ekspresi: "senang",
        };
        for (let i = 0; i < 4; i++) {
          const f = ((u * 1.6 + i / 4) % 1);
          bawah += bulat(W, [50 - arah * (20 + f * 50), 40 - f * 28 + Math.sin(f * 9 + i) * 4], 2 + f * 3, "none", 1.4).replace("/>", ` opacity="${r1(1 - f)}"/>`);
        }
      } else {
        const g = Math.sin(c * Math.PI * 4) * (1 - c);
        ubah = { miring: g * 14, sx: 1 + g * 0.08, tKi: { x: 12, y: 50 + g * 10 }, tKa: { x: 88, y: 50 - g * 10 }, ekspresi: "senang" };
        for (let i = 0; i < 5; i++) atas += bulat(W, [50 + Math.cos(i * 1.3) * (26 + c * 30), 50 + Math.sin(i * 1.3) * (20 + c * 20)], 1.6, W, 0).replace("/>", ` opacity="${r1(1 - c)}"/>`);
      }
      break;
    }
    case "karet": {
      // tangan meraih rumah, badan memanjang ke arah itu lalu terjepret, goyang jeli
      const a = tahap(s, 0, 0.42), b = tahap(s, 0.42, 0.72), c = tahap(s, 0.72, 1);
      const pos = b * b; // terjepret: makin cepat sampai menabrak dock
      geser = { x: lerp(dari.x, 0, pos), y: lerp(dari.y, 0, pos) };
      const tangan = keTokoh(0, -40);
      if (b === 0) {
        const raih = halus(a);
        const t = [lerp(50 + arah * 30, tangan[0], raih), lerp(58, tangan[1], raih)];
        ubah = { tKa: arah > 0 ? { x: t[0], y: t[1] } : { x: 70, y: 70 }, tKi: arah < 0 ? { x: t[0], y: t[1] } : { x: 30, y: 70 }, miring: condong(-8 * raih), sx: 1 + 0.15 * raih, ekspresi: "jahil" };
        if (raih > 0.98) atas += bulat(W, tangan, 3, W, 0);
      } else if (c === 0) {
        ubah = { sx: 1.5 - 0.3 * b, sy: 0.75, miring: condong(-12), tKa: { x: 50 + arah * 40, y: 58 }, tKi: { x: 50 + arah * 40, y: 62 }, ekspresi: "kaget" };
        for (let i = 0; i < 3; i++) bawah += garis(W, `M${50 - arah * (30 + i * 10)} ${44 + i * 12} h${-arah * 26}`, 1.6);
      } else {
        const g = Math.sin(c * Math.PI * 5) * Math.exp(-c * 4);
        ubah = { sx: 1 + g * 0.25, sy: 1 - g * 0.22, ekspresi: c > 0.5 ? "bangga" : "pusing" };
      }
      break;
    }
    case "jubah": {
      // jubah polos tergambar, jongkok, terbang satu tangan ke depan, mendarat kaki dulu (tanpa lambang dada)
      const a = tahap(s, 0, 0.18), b = tahap(s, 0.18, 0.86), c = tahap(s, 0.86, 1);
      const j = masukKeluar(b);
      geser = punuk(dari, j, Math.min(160, 60 + jarak * 0.2));
      const kibar = (k) => Math.sin(u * 14 + k) * 6;
      const panjang = 40 * halus(a * 1.4);
      const condongTerbang = b > 0 && c === 0 ? condong(55) : 0;
      // jubah menempel di bahu (32,58)-(68,58), ujung tertinggal ke belakang arah terbang
      const bel = -arah;
      const ujung = b > 0 && c === 0 ? [50 + bel * (panjang + 10), 62 + kibar(1)] : [50 + kibar(0) * 0.5, 58 + panjang];
      bawah += `<path d="M34 58 Q ${r1(ujung[0] - bel * 6)} ${r1(ujung[1] - 10 + kibar(2))} ${r1(ujung[0])} ${r1(ujung[1])} Q ${r1(ujung[0] + 8)} ${r1(ujung[1] + 6 + kibar(3))} ${r1((ujung[0] + 66) / 2)} ${r1(ujung[1] - 4)} Q ${r1(ujung[0] - bel * 4)} ${r1(ujung[1] - 18 + kibar(4))} 66 58 Z" fill="${latar}" stroke="${W}" stroke-width="2.2" stroke-linejoin="round"/>`;
      if (b === 0) ubah = { sy: 1 - 0.15 * Math.sin(Math.PI * a), ekspresi: "bangga" };
      else if (c === 0) ubah = { miring: condongTerbang, tKa: { x: 50 + arah * 42, y: 30 }, tKi: { x: 50 - arah * 10, y: 70 }, sudutKakiKi: 4, sudutKakiKa: 4, ekspresi: "bangga" };
      else { const g = Math.sin(c * Math.PI); ubah = { sy: 1 - 0.18 * g, sx: 1 + 0.12 * g, tKi: { x: 18, y: 32 }, tKa: { x: 82, y: 32 }, ekspresi: "senang" }; }
      break;
    }
    case "baling": {
      // baling-baling tumbuh di antena, mesin terbatuk, terbang goyah dengan kaki menjuntai, rotor melambat
      const a = tahap(s, 0, 0.2), b = tahap(s, 0.2, 0.88), c = tahap(s, 0.88, 1);
      const j = masukKeluar(b);
      geser = punuk(dari, j, 120);
      geser.y += Math.sin(u * 5) * 6 * Math.sin(Math.PI * b);
      const putar = (u * (a < 1 ? 6 * a : c > 0 ? 18 * (1 - c) + 2 : 20)) % 1;
      const lebar = 26 * Math.abs(Math.cos(putar * Math.PI * 2)) * halus(a * 2);
      atas += garis(W, `M50 2 V-4`, 2) + garis(W, `M${r1(50 - lebar)} -5 Q50 -9 ${r1(50 + lebar)} -5`, 2.4);
      if (a < 1 && a > 0.4 && Math.sin(u * 40) > 0.6) atas += bulat(W, [62, -10], 4, "none", 1.4);
      ubah = { miring: Math.sin(u * 4) * 8 + condong(10 * Math.sin(Math.PI * b)), tKi: { x: 24, y: 80 }, tKa: { x: 76, y: 80 }, sudutKakiKi: 4 + Math.sin(u * 6) * 6, sudutKakiKa: 4 - Math.sin(u * 6) * 6, lipatKi: 0, lipatKa: 0, ekspresi: b > 0 && c === 0 ? "senang" : "cemas" };
      if (c > 0) ubah.sy = 1 - 0.14 * Math.sin(Math.PI * c);
      break;
    }
    case "balon": {
      // tiga balon tumbuh dari tangan, melayang, balon pecah satu per satu untuk turun
      const a = tahap(s, 0, 0.2), b = tahap(s, 0.2, 0.92), c = tahap(s, 0.92, 1);
      const naik = halus(tahap(s, 0.15, 0.45)), turun = halus(tahap(s, 0.6, 0.95));
      geser = { x: lerp(dari.x, 0, masukKeluar(b)), y: lerp(dari.y, 0, masukKeluar(b)) - 130 * naik * (1 - turun) + Math.sin(u * 2.4) * 5 * Math.sin(Math.PI * b) };
      const pecah = [0.66, 0.76, 0.86];
      const tangan = { x: 50 + arah * 18, y: 32 };
      for (let i = 0; i < 3; i++) {
        const tumbuh = halus(tahap(s, i * 0.05, 0.12 + i * 0.05));
        const ox = (i - 1) * 16 + Math.sin(u * 2 + i) * 3, oy = -48 - (i % 2) * 10;
        const p = [tangan.x + ox, tangan.y + oy];
        if (s < pecah[i]) {
          bawah += garis(W, `M${tangan.x} ${tangan.y} Q ${r1(tangan.x + ox * 0.4)} ${r1(tangan.y + oy * 0.5)} ${r1(p[0])} ${r1(p[1] + 11 * tumbuh)}`, 1.2);
          bawah += `<ellipse cx="${r1(p[0])}" cy="${r1(p[1])}" rx="${r1(9 * tumbuh)}" ry="${r1(11 * tumbuh)}" fill="${latar}" stroke="${W}" stroke-width="2"/>`;
        } else if (s < pecah[i] + 0.04) {
          for (let k = 0; k < 6; k++) { const ang = k * 1.05; atas += garis(W, `M${r1(p[0] + Math.cos(ang) * 6)} ${r1(p[1] + Math.sin(ang) * 6)} l${r1(Math.cos(ang) * 6)} ${r1(Math.sin(ang) * 6)}`, 1.6); }
        }
      }
      ubah = { tKa: arah > 0 ? { x: tangan.x, y: tangan.y } : { x: 74, y: 76 }, tKi: arah < 0 ? { x: tangan.x, y: tangan.y } : { x: 26, y: 76 }, sudutKakiKi: 6, sudutKakiKa: 6, ekspresi: s > pecah[0] && c === 0 ? "kaget" : "senang" };
      if (c > 0) ubah.sy = 1 - 0.12 * Math.sin(Math.PI * c);
      break;
    }
    case "payung": {
      // melompat dengan payung terbuka, angin menangkap, turun berayun, payung dilipat (gagang polos)
      const a = tahap(s, 0, 0.15), b = tahap(s, 0.15, 0.9), c = tahap(s, 0.9, 1);
      const naik = halus(tahap(s, 0.08, 0.3));
      const j = masukKeluar(b);
      geser = { x: lerp(dari.x, 0, j), y: lerp(dari.y, 0, j) - 150 * naik * (1 - halus(tahap(s, 0.3, 0.9))) };
      const ayun = Math.sin(u * 3.2) * 14 * Math.sin(Math.PI * b);
      const buka = halus(a * 1.5) * (1 - halus(c * 2));
      const pegang = [50 + arah * 14, 30];
      const atasP = [pegang[0], pegang[1] - 46];
      bawah += garis(W, `M${pt(pegang)} V${r1(atasP[1])}`, 2) + garis(W, `M${pt(pegang)} q0 6 -5 6`, 2);
      const lb = 36 * buka + 4;
      bawah += `<path d="M${r1(atasP[0] - lb)} ${r1(atasP[1] + 14 * buka)} Q ${r1(atasP[0])} ${r1(atasP[1] - 22 * buka)} ${r1(atasP[0] + lb)} ${r1(atasP[1] + 14 * buka)} q -${r1(lb / 3)} -5 -${r1(lb * 2 / 3)} 0 q -${r1(lb / 3)} -5 -${r1(lb * 2 / 3)} 0 q -${r1(lb / 3)} -5 -${r1(lb * 2 / 3)} 0 Z" fill="${latar}" stroke="${W}" stroke-width="2.2" stroke-linejoin="round"/>`;
      ubah = { miring: ayun, tKa: { x: pegang[0], y: pegang[1] }, tKi: { x: 50 - arah * 26, y: 64 + Math.sin(u * 3) * 6 }, sudutKakiKi: 8 + ayun * 0.5, sudutKakiKa: 8 - ayun * 0.5, ekspresi: "senang" };
      if (c > 0) ubah.sy = 1 - 0.1 * Math.sin(Math.PI * c);
      break;
    }
    case "pesawat": {
      // naik pesawat kertas: pesawat terlipat di bawah kaki, meluncur, berputar sekali bila jauh, mendarat
      const a = tahap(s, 0, 0.18), b = tahap(s, 0.18, 0.9), c = tahap(s, 0.9, 1);
      const j = masukKeluar(b);
      geser = punuk(dari, j, Math.min(150, 50 + jarak * 0.18));
      const loop = jarak > 500 ? tahap(b, 0.4, 0.62) : 0;
      if (loop > 0 && loop < 1) { geser.y -= Math.sin(loop * Math.PI) * 50; geser.x -= arah * Math.sin(loop * Math.PI * 2) * 30; }
      const kemiringan = b > 0 && c === 0 ? condong(-10) - arah * 360 * halus(loop) : 0;
      const lipat = halus(a * 1.3);
      const ekor = 50 - arah * 34 * lipat, hidung = 50 + arah * 38 * lipat;
      bawah += `<path d="M${r1(ekor)} 92 L${r1(hidung)} 100 L${r1(ekor)} 106 L${r1(ekor + arah * 12)} 100 Z" fill="${latar}" stroke="${W}" stroke-width="2" stroke-linejoin="round"/>` + garis(W, `M${r1(ekor + arah * 12)} 100 L${r1(hidung)} 100`, 1.4);
      ubah = { miring: kemiringan, dy: -6 * lipat, tKi: { x: 30, y: 82 }, tKa: { x: 70, y: 82 }, lipatKi: 0.9 * lipat, lipatKa: 0.9 * lipat, ekspresi: loop > 0 && loop < 1 ? "kaget" : "senang" };
      if (c > 0) ubah.sy = 1 - 0.12 * Math.sin(Math.PI * c);
      break;
    }
    case "roket": {
      // hitung mundur, mesin terbatuk, melesat zig-zag berasap, mesin mati, berderak masuk
      const a = tahap(s, 0, 0.3), b = tahap(s, 0.3, 0.88), c = tahap(s, 0.88, 1);
      const j = Math.pow(b, 1.6);
      geser = punuk(dari, j, Math.min(200, 80 + jarak * 0.2));
      geser.x += Math.sin(b * Math.PI * 5) * 24 * Math.sin(Math.PI * b);
      const getar = a < 1 ? Math.sin(u * 60) * 1.5 * a : 0;
      bawah += `<path d="M38 96 L38 112 Q50 120 62 112 L62 96 Z" fill="${latar}" stroke="${W}" stroke-width="2"/>` + garis(W, `M44 96 V90 M56 96 V90`, 2);
      if (a < 1) {
        const angka = 3 - Math.floor(a * 3);
        atas += `<text x="${r1(50 + arah * 34)}" y="-2" fill="${W}" font-size="16" font-family="inherit" text-anchor="middle" opacity="${r1(1 - (a * 3) % 1)}">${angka}</text>`;
      } else if (c === 0) {
        for (let i = 0; i < 5; i++) { const f = (u * 3 + i / 5) % 1; bawah += bulat(W, [50 + Math.sin(i * 2.1 + u * 9) * 6, 118 + f * 34], 3 + f * 6, "none", 1.4).replace("/>", ` opacity="${r1(1 - f)}"/>`); }
        bawah += garis(W, `M44 114 L50 ${r1(128 + Math.sin(u * 50) * 6)} L56 114`, 2);
      }
      ubah = { dx: getar, dy: -16, miring: b > 0 && c === 0 ? condong(30) + Math.cos(b * Math.PI * 5) * 14 : 0, tKi: { x: 20, y: 34 }, tKa: { x: 80, y: 34 }, sudutKakiKi: 2, sudutKakiKa: 2, ekspresi: a < 1 ? "cemas" : c > 0 ? "pusing" : "tertawa" };
      if (c > 0) { ubah.dy = -16 * (1 - c); ubah.sy = 1 - 0.18 * Math.sin(Math.PI * c); }
      break;
    }
    case "burung": {
      // bersiul, burung kapur datang dari atas, menggenggam antena, membawa pulang, menjatuhkan pelan
      const a = tahap(s, 0, 0.25), b = tahap(s, 0.25, 0.85), c = tahap(s, 0.85, 1);
      const j = masukKeluar(b);
      geser = punuk(dari, j, 110);
      const datang = halus(a);
      const pos = c === 0 ? [lerp(50 - arah * 120, 50, datang), lerp(-90, -18, datang)] : [50 + arah * 60 * c, -18 - 80 * c];
      const kepak = Math.sin(u * 16) * 12;
      atas += garis(W, `M${r1(pos[0] - 22)} ${r1(pos[1] + kepak)} Q ${r1(pos[0] - 10)} ${r1(pos[1] - 6)} ${r1(pos[0])} ${r1(pos[1] + 4)} Q ${r1(pos[0] + 10)} ${r1(pos[1] - 6)} ${r1(pos[0] + 22)} ${r1(pos[1] + kepak)}`, 2.4);
      atas += bulat(W, [pos[0] + arah * 6, pos[1] + 4], 3, W, 0);
      if (b > 0 && c === 0) atas += garis(W, `M${r1(pos[0])} ${r1(pos[1] + 6)} L50 6`, 1.6);
      if (a < 1 && a > 0.05) atas += garis(W, `M${50 + arah * 14} 64 q${arah * 6} -4 ${arah * 10} 0 q${arah * 4} 4 ${arah * 8} 0`, 1.4);
      ubah = b > 0 && c === 0
        ? { miring: Math.sin(u * 3) * 10, tKi: { x: 34, y: 92 }, tKa: { x: 66, y: 92 }, sudutKakiKi: 2, sudutKakiKa: 2, ekspresi: "kagum" }
        : { ekspresi: c > 0 ? "senang" : "jahil", tKa: { x: 62, y: 60 }, tKi: { x: 30, y: 76 } };
      if (c > 0) ubah.sy = 1 - 0.1 * Math.sin(Math.PI * c);
      break;
    }
    case "mobil": {
      // mobil kapur mungil tergambar, roda berputar di tempat, melaju, rem berdecit dan debu, mobil dihapus
      const a = tahap(s, 0, 0.22), b = tahap(s, 0.22, 0.85), c = tahap(s, 0.85, 1);
      const j = b < 1 ? Math.pow(b, 2) * (3 - 2 * b) : 1;
      geser = { x: lerp(dari.x, 0, j), y: lerp(dari.y, 0, j) };
      const muncul = halus(a * 1.6) * (1 - halus(tahap(c, 0.4, 1)));
      const putarRoda = (u * (b > 0 && c === 0 ? 40 : a > 0.5 ? 25 : 0)) % (Math.PI * 2);
      const roda = (x) => bulat(W, [x, 106], 7, latar, 2.2) + garis(W, `M${r1(x + Math.cos(putarRoda) * 6)} ${r1(106 + Math.sin(putarRoda) * 6)} L${r1(x - Math.cos(putarRoda) * 6)} ${r1(106 - Math.sin(putarRoda) * 6)}`, 1.6);
      atas += `<g opacity="${r1(muncul)}"><path d="M${50 - arah * 40} 100 L${50 - arah * 40} 82 L${50 - arah * 18} 80 L${50 + arah * 4} 72 L${50 + arah * 26} 76 L${50 + arah * 40} 86 L${50 + arah * 40} 100 Z" fill="${latar}" stroke="${W}" stroke-width="2.2" stroke-linejoin="round"/>${roda(50 - arah * 24)}${roda(50 + arah * 24)}</g>`;
      if (c > 0 && c < 0.6) for (let i = 0; i < 3; i++) atas += bulat(W, [50 - arah * (44 + i * 10 + c * 20), 108 - i * 4], 3 + c * 5, "none", 1.4).replace("/>", ` opacity="${r1(0.8 - c)}"/>`);
      ubah = { dy: -6 * muncul, miring: b > 0 && c === 0 ? condong(-6) : c > 0 && c < 0.4 ? condong(14) * Math.sin(c / 0.4 * Math.PI) : 0, tKi: { x: 36, y: 72 }, tKa: { x: 64, y: 72 }, ekspresi: b > 0 && c === 0 ? "tertawa" : "senang" };
      if (a < 0.5 && muncul > 0.5) ubah.dx = Math.sin(u * 50) * 1.2;
      break;
    }
    case "rel": {
      // lori kecil di rel yang tergambar di depan dan terhapus di belakang, lengkung seperti roller coaster
      const a = tahap(s, 0, 0.14), b = tahap(s, 0.14, 0.92), c = tahap(s, 0.92, 1);
      const H = Math.min(120, 40 + jarak * 0.15);
      const titik = (q) => punuk(dari, q, H);
      const j = masukKeluar(b);
      geser = titik(j);
      const segmen = [];
      for (let k = 0; k <= 24; k++) {
        const q = k / 24;
        if (q < j - 0.25 || q > j + 0.35 * halus(a * 2) + (c > 0 ? 1 : 0)) continue;
        const p = titik(q);
        segmen.push(keTokoh(p.x, p.y + 14));
      }
      if (segmen.length > 1 && c < 1) atas += garis(W, "M" + segmen.map(pt).join(" L"), 2) + garis(W, "M" + segmen.map((p) => pt([p[0], p[1] + 5])).join(" L"), 1.2);
      const kemiringan = (() => { const p0 = titik(Math.max(0, j - 0.02)), p1 = titik(Math.min(1, j + 0.02)); return (Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180) / Math.PI - (arah > 0 ? 0 : 180); })();
      atas += `<path d="M24 86 L76 86 L70 104 L30 104 Z" fill="${latar}" stroke="${W}" stroke-width="2.2" stroke-linejoin="round"/>` + bulat(W, [36, 106], 4, latar, 2) + bulat(W, [64, 106], 4, latar, 2);
      ubah = { miring: b > 0 && c === 0 ? kemiringan : c > 0 ? Math.sin(c * Math.PI * 3) * 8 * (1 - c) : 0, tKi: { x: 18, y: 32 + Math.sin(u * 6) * 4 }, tKa: { x: 82, y: 32 - Math.sin(u * 6) * 4 }, ekspresi: Math.abs(kemiringan) > 20 ? "kaget" : "tertawa" };
      break;
    }
    case "permadani": {
      // duduk bersila di permadani bergelombang sinus, mendarat, permadani menggulung
      const a = tahap(s, 0, 0.18), b = tahap(s, 0.18, 0.88), c = tahap(s, 0.88, 1);
      const j = masukKeluar(b);
      geser = punuk(dari, j, Math.min(110, 50 + jarak * 0.12));
      geser.y += Math.sin(u * 3) * 4 * Math.sin(Math.PI * b);
      const lebar = 42 * halus(a * 1.6) * (1 - halus(c));
      let d = `M${r1(50 - lebar)} 100`;
      for (let k = 0; k <= 8; k++) { const x = 50 - lebar + (k / 8) * lebar * 2; d += ` L${r1(x)} ${r1(100 + Math.sin(u * 8 - k * 0.9 * arah) * 3)}`; }
      for (let k = 8; k >= 0; k--) { const x = 50 - lebar + (k / 8) * lebar * 2; d += ` L${r1(x)} ${r1(108 + Math.sin(u * 8 - k * 0.9 * arah) * 3)}`; }
      if (lebar > 1) atas += `<path d="${d} Z" fill="${latar}" stroke="${W}" stroke-width="2" stroke-linejoin="round"/>` + garis(W, `M${r1(50 - lebar)} 108 l-4 4 M${r1(50 + lebar)} 108 l4 4`, 1.4);
      if (c > 0) atas += bulat(W, [50 + lebar, 104], 4 + 6 * c, latar, 2);
      ubah = { dy: -6 * (lebar / 42), lipatKi: 1, lipatKa: 1, sudutKakiKi: 40, sudutKakiKa: 40, tKi: { x: 34, y: 70 }, tKa: { x: 66, y: 70 }, miring: condong(6) * Math.sin(Math.PI * b), ekspresi: "senang" };
      break;
    }
    case "ayunanTali": {
      // tali turun dari atas, melompat meraihnya, satu busur bandul, lepas di ujung, mendarat (tanpa teriakan khas)
      const d = Math.abs(dari.x);
      const R = Math.max(90, (d / 2) * 1.05), A = R + 10; // titik gantung A px di atas lantai, titik terendah 10 px di atas lantai
      const angkur = { x: dari.x / 2, y: -A };
      const t0 = Math.asin(jepit(d / 2 / R, -1, 1));
      const a = tahap(s, 0, 0.18), b = tahap(s, 0.18, 0.85), c = tahap(s, 0.85, 1);
      const ujungY = -A + Math.cos(t0) * R; // ketinggian titik raih/lepas (negatif = di atas lantai)
      const tali = keTokoh(angkur.x, angkur.y);
      if (b === 0) {
        const lompat = Math.sin(Math.PI * halus(tahap(a, 0.4, 1))) * 0 + halus(tahap(a, 0.4, 1));
        geser = { x: dari.x, y: lerp(dari.y, ujungY + 40, lompat) };
        const turun = halus(tahap(a, 0, 0.5));
        const ujungTali = [lerp(tali[0], 50, turun), lerp(tali[1], 6, turun)];
        atas += garis(W, `M${pt(tali)} L${pt(ujungTali)}`, 1.8);
        ubah = { tKa: { x: 54, y: lompat > 0.5 ? 6 : 30 }, tKi: { x: 46, y: lompat > 0.5 ? 8 : 40 }, sy: 1 - 0.14 * Math.sin(Math.PI * tahap(a, 0.2, 0.45)), ekspresi: "jahil" };
      } else if (c === 0) {
        const th = -arah * t0 * Math.cos(Math.PI * b) * -1; // dari sisi awal ke sisi rumah
        const sudut = lerp(-arah * t0, arah * t0, (1 - Math.cos(Math.PI * b)) / 2);
        geser = { x: angkur.x + Math.sin(sudut) * R, y: angkur.y + Math.cos(sudut) * R + 40 };
        void th;
        atas += garis(W, `M${pt(keTokoh(angkur.x, angkur.y))} L50 6`, 1.8);
        ubah = { miring: (-sudut * 180) / Math.PI, tKa: { x: 54, y: 6 }, tKi: { x: 46, y: 8 }, sudutKakiKi: 6 - sudut * 20, sudutKakiKa: 6 + sudut * 20, ekspresi: "tertawa" };
      } else {
        geser = { x: lerp(angkur.x + Math.sin(arah * t0) * R, 0, c), y: lerp(ujungY + 40, 0, c * c) - Math.sin(Math.PI * c) * 30 };
        ubah = { tKi: { x: 16, y: 34 }, tKa: { x: 84, y: 34 }, sy: c > 0.85 ? 1 - 0.15 * Math.sin(Math.PI * tahap(c, 0.85, 1)) : 1, ekspresi: "bangga" };
      }
      break;
    }
    case "zipline": {
      // tarik garis miring ke dock, melompat menggantung, meluncur makin cepat, membentur dan berayun
      const a = tahap(s, 0, 0.25), b = tahap(s, 0.25, 0.85), c = tahap(s, 0.85, 1);
      const awal = { x: dari.x, y: -150 }, akhir = { x: 0, y: -50 };
      const garisTarik = halus(tahap(a, 0, 0.6));
      const pA = keTokoh(awal.x, awal.y), pB = keTokoh(lerp(awal.x, akhir.x, garisTarik), lerp(awal.y, akhir.y, garisTarik));
      const j = b * b;
      if (b === 0) {
        const lompat = halus(tahap(a, 0.6, 1));
        geser = { x: dari.x, y: lerp(dari.y, awal.y + 92, lompat) };
        ubah = { tKa: { x: 54, y: lompat > 0.5 ? 2 : 20 }, tKi: { x: 30 + arah * 10, y: 30 }, ekspresi: "jahil" };
      } else if (c === 0) {
        geser = { x: lerp(awal.x, akhir.x, j), y: lerp(awal.y, akhir.y, j) + 92 };
        ubah = { tKa: { x: 54, y: 2 }, tKi: { x: 46, y: 4 }, miring: condong(-10 - 20 * b), sudutKakiKi: -10 * arah, sudutKakiKa: -10 * arah, ekspresi: b > 0.5 ? "tertawa" : "senang" };
      } else {
        const ay = Math.sin(c * Math.PI * 3) * (1 - c) * 26;
        geser = { x: 0, y: lerp(akhir.y + 92, 0, halus(tahap(c, 0.5, 1))) };
        ubah = { miring: ay, tKa: { x: 54, y: c < 0.5 ? 2 : 40 }, tKi: { x: 46, y: c < 0.5 ? 4 : 44 }, ekspresi: "pusing" };
      }
      if (c < 0.6) atas += garis(W, `M${pt(pA)} L${pt(b > 0 ? keTokoh(akhir.x, akhir.y) : pB)}`, 1.6).replace("/>", ` opacity="${r1(1 - halus(tahap(c, 0.3, 0.6)))}"/>`);
      break;
    }
    case "pintu": {
      // menggambar pintu, mengetuk, masuk; pintu kedua tergambar di dock, keluar, pintu terhapus
      const a = tahap(s, 0, 0.45), c = tahap(s, 0.5, 1);
      const pintu = (op, buka) => `<g opacity="${r1(op)}"><rect x="58" y="34" width="34" height="66" rx="3" fill="${latar}" stroke="${W}" stroke-width="2.2"/>${buka > 0 ? `<path d="M58 34 L${r1(58 + 34 * (1 - buka))} ${r1(38)} L${r1(58 + 34 * (1 - buka))} 96 L58 100 Z" fill="${latar}" stroke="${W}" stroke-width="2"/>` : bulat(W, [86, 68], 2, W, 0)}</g>`;
      if (s < 0.5) {
        geser = { ...dari };
        const gambar = halus(tahap(a, 0, 0.35)), buka = halus(tahap(a, 0.6, 0.8)), masuk = halus(tahap(a, 0.75, 1));
        bawah += pintu(gambar, buka);
        const ketuk = a > 0.38 && a < 0.6 ? Math.abs(Math.sin(u * 18)) : 0;
        ubah = { dx: 26 * masuk, alpha: 1 - masuk, tKa: { x: 78 - ketuk * 6, y: 56 }, tKi: { x: 28, y: 76 }, ekspresi: buka > 0 ? "senang" : "jahil" };
      } else {
        geser = { x: 0, y: 0 };
        const gambar = 1 - halus(tahap(c, 0.7, 1)), buka = halus(tahap(c, 0.1, 0.3)) * (1 - halus(tahap(c, 0.6, 0.75))), keluar = halus(tahap(c, 0.2, 0.55));
        bawah += pintu(gambar, buka).replace(/x="58"/, 'x="8"').replace(/M58 /g, "M8 ").replace(/L(\d+\.?\d*) /g, (m, x) => `L${r1(+x - 50)} `).replace('cx="86"', 'cx="36"');
        ubah = { dx: -26 * (1 - keluar), alpha: keluar, ekspresi: "bangga", tKi: { x: 18, y: 34 }, tKa: { x: 74, y: 70 } };
      }
      break;
    }
    default: {
      // kilau: mengedip, mengecil jadi titik, garis kilau ke dock, muncul dengan overshoot
      const a = tahap(s, 0, 0.4), b = tahap(s, 0.4, 0.55), c = tahap(s, 0.55, 1);
      if (s < 0.4) {
        geser = { ...dari };
        const kecil = halus(tahap(a, 0.35, 1));
        ubah = { sx: 1 - 0.95 * kecil, sy: 1 - 0.95 * kecil, mata: a < 0.3 ? "pejam" : undefined, ekspresi: "kedip", tKa: { x: 70, y: 40 }, tKi: { x: 28, y: 76 } };
      } else if (s < 0.55) {
        geser = { x: 0, y: 0 };
        const ekor = keTokoh(dari.x, dari.y);
        const kepala = [lerp(ekor[0], 50, b), lerp(ekor[1] - 40, 52, b)];
        atas += garis(W, `M${pt([lerp(ekor[0], 50, Math.max(0, b - 0.4)), lerp(ekor[1] - 40, 52, Math.max(0, b - 0.4))])} L${pt(kepala)}`, 2.4) + bulat(W, kepala, 3, W, 0);
        ubah = { sx: 0.05, sy: 0.05 };
      } else {
        geser = { x: 0, y: 0 };
        const t = lewat(c);
        ubah = { sx: jepit(t, 0.05, 1.2), sy: jepit(t, 0.05, 1.2), ekspresi: "bangga" };
        for (let i = 0; i < 6; i++) { const ang = i * 1.047 + 0.3; const r = 30 + c * 30; atas += garis(W, `M${r1(50 + Math.cos(ang) * r)} ${r1(55 + Math.sin(ang) * r)} l${r1(Math.cos(ang) * 5)} ${r1(Math.sin(ang) * 5)}`, 1.8).replace("/>", ` opacity="${r1(1 - c)}"/>`); }
      }
    }
  }
  return { geser, ubah, bawah, atas, selesai: u >= D, durasi: D };
}
