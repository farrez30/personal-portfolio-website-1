// Izubot diseret: diangkat di antena, menggantung dan berayun seperti bandul, tungkai lemas atau meronta seperti
// anak kucing yang diangkat, lalu jatuh, dilempar, memantul di tepi layar. Variasi dan dasarnya di
// desain/izubot-transisi/riset-diseret.md (Shimeji Pinched/Resisting/Thrown, refleks tengkuk anak kucing).
//
// Dua lapis koordinat:
//   - geser (px): posisi wadah Izubot relatif terhadap rumahnya di pojok kanan bawah; y = 0 adalah lantai.
//   - ubah (satuan tokoh 0..100): penyesuaian pose seperti transisi.js, digabung lewat terapkan().
// Murni: waktu dan kecepatan masuk sebagai angka, jadi bisa dites di Node dan dipotret per bingkai.

import { Pegas } from "./pegas.js";

const jepit = (n, a, b) => Math.max(a, Math.min(b, n));
const ANTENA = [50, 12]; // titik pegang di koordinat tokoh
const PUSAT_PUTAR = [50, 55]; // pivot rotate() di gambar.js
const GRAVITASI = 2600; // px/s^2

// Sikap selama dipegang (riset-diseret.md V1-V16).
export const SIKAP = ["kaget", "bandul", "pasrah", "meringkuk", "meronta", "menyerah", "kocok", "pusing", "bendera", "tidur", "protes"];

export function buatSeret({ skala = 1.1, rnd = Math.random, kurang = false } = {}) {
  // skala = px per satuan tokoh (kotak 132 px / 120)
  const p = {
    x: new Pegas(0, 900, 60), y: new Pegas(0, 900, 60), // wadah mengejar penunjuk, cepat tapi tidak melompat
    rot: new Pegas(0, 55, 5.5), // bandul: kurang teredam supaya berayun
    kiX: new Pegas(34, 70, 7), kiY: new Pegas(96, 70, 7), kaX: new Pegas(66, 70, 7), kaY: new Pegas(96, 70, 7),
    sKi: new Pegas(12, 80, 6), sKa: new Pegas(12, 80, 6), lKi: new Pegas(0, 90, 10), lKa: new Pegas(0, 90, 10),
    sq: new Pegas(0, 300, 14), ant: new Pegas(0, 60, 4),
  };
  let fase = "darat"; // "pegang" | "udara" | "darat"
  let t = 0;
  let mulaiPegang = 0, diamSejak = 0, jatuhPada = -99, jumlahPegang = 0, mendaratPada = -99;
  let tujuan = [0, 0]; // geser yang dikejar saat dipegang
  let jejak = []; // [t, x, y] penunjuk 120 ms terakhir
  let vx = 0, vy = 0; // kecepatan penunjuk (px/s) atau badan di udara
  let putar = 0, wPutar = 0; // putaran badan saat dilempar
  let sikap = "bandul", sikapSampai = 0, ronta = 0, rontaBerikut = 2, protes = false;
  let balik = []; // waktu tanda kecepatan mendatar berbalik (deteksi kocok dan ayun)
  let pusingSampai = 0, tempel = null, mendarat = 0;
  let ekspresiDarat = null, ekspresiSampai = 0;

  const kecepatan = () => {
    if (jejak.length < 2) return [0, 0];
    const a = jejak[0], b = jejak[jejak.length - 1], dt = b[0] - a[0];
    return dt > 0.008 ? [(b[1] - a[1]) / dt, (b[2] - a[2]) / dt] : [0, 0];
  };

  return {
    get fase() { return fase; },
    get sikap() { return fase === "pegang" ? sikap : fase; },
    get geser() { return { x: p.x.x, y: p.y.x }; },
    get diamSejak() { return diamSejak; },
    get waktu() { return t; },

    // Penunjuk ditekan di (gx, gy): posisi geser yang membuat antena tepat di bawah penunjuk.
    pegang(gx, gy) {
      protes = t - mendaratPada < 3 || jumlahPegang >= 2;
      jumlahPegang = t - mendaratPada < 6 ? jumlahPegang + 1 : 1;
      fase = "pegang";
      mulaiPegang = t;
      diamSejak = t;
      tujuan = [gx, gy];
      jejak = [[t, gx, gy]];
      balik = [];
      putar = 0; wPutar = 0; tempel = null;
      sikap = kurang ? "pasrah" : protes ? "protes" : "kaget";
      sikapSampai = t + (protes ? 1.5 : 0.28);
      rontaBerikut = t + 1.6 + rnd() * 3;
    },
    gerak(gx, gy) {
      if (fase !== "pegang") return;
      const [lvx] = kecepatan();
      tujuan = [gx, gy];
      jejak.push([t, gx, gy]);
      while (jejak.length > 2 && t - jejak[0][0] > 0.12) jejak.shift();
      const [nvx] = kecepatan();
      if (Math.abs(nvx) > 120 && Math.sign(nvx) !== Math.sign(lvx) && Math.abs(lvx) > 120) balik.push(t);
      if (Math.hypot(...kecepatan()) > 40) diamSejak = t;
    },
    // Dilepas: kecepatan awal = kecepatan penunjuk 120 ms terakhir (Shimeji Thrown memakai dx, dy kursor).
    lepas() {
      if (fase !== "pegang") return;
      [vx, vy] = kurang ? [0, 0] : kecepatan();
      const laju = Math.hypot(vx, vy);
      wPutar = laju > 900 ? jepit(vx * 0.5, -900, 900) : 0;
      if (laju > 900) pusingSampai = t + 99; // pusing setelah mendarat
      fase = "udara";
      jatuhPada = t;
      p.x.x = tujuan[0]; p.y.x = tujuan[1]; p.x.v = 0; p.y.v = 0;
    },

    // batas px relatif rumah: kiri dan atas negatif (tepi layar), kanan dan bawah positif (tepi kanan, lantai layar).
    maju(dt, batas) {
      const kanan = batas.kanan ?? 0, lantai = batas.bawah ?? 0;
      t += dt;
      const [tx, ty] = kecepatan();
      if (fase === "pegang") {
        p.x.t = tujuan[0]; p.y.t = tujuan[1];
        p.x.maju(dt); p.y.maju(dt);
        // pilih sikap
        balik = balik.filter((b) => t - b < 0.6);
        const lama = t - mulaiPegang, diam = t - diamSejak, laju = Math.hypot(tx, ty);
        if (t >= sikapSampai) {
          if (kurang) sikap = "pasrah";
          else if (balik.length >= 3) { sikap = "kocok"; sikapSampai = t + 0.3; pusingSampai = t + 1.6; }
          else if (Math.abs(tx) > 900) sikap = "bendera";
          else if (ronta > t) sikap = "meronta";
          else if (lama > 8 && diam > 0.6) sikap = "menyerah";
          else if (diam > 3 && Math.floor(lama / 4) % 2 === 1) sikap = "meringkuk";
          else if (diam > 0.6) sikap = "pasrah";
          else sikap = "bandul";
          if (sikap !== "kocok" && pusingSampai > t && laju < 200) sikap = "pusing";
        }
        // ledakan meronta acak; makin rapat setelah 5 s, lalu menyerah setelah 8 s
        if (!kurang && !protes && t >= rontaBerikut && t - mulaiPegang < 8.5 && sikap !== "kocok") {
          ronta = t + 0.6 + rnd() * 0.6;
          rontaBerikut = ronta + (t - mulaiPegang > 5 ? 0.6 + rnd() * 1 : 2 + rnd() * 4);
        }
        vx = tx; vy = ty;
      } else if (fase === "udara") {
        vy += GRAVITASI * dt;
        vx *= 1 - 0.4 * dt;
        let x = p.x.x + vx * dt, y = p.y.x + vy * dt;
        putar += wPutar * dt;
        if (tempel) {
          // menempel di dinding lalu merosot
          x = tempel.x; vx = 0;
          if (t < tempel.sampai) { y = tempel.y; vy = 0; } else vy = Math.min(vy, 380);
        } else if (x > kanan || x < batas.kiri) {
          const tepi = x > kanan ? kanan : batas.kiri;
          if (Math.abs(vx) > 700 && !kurang) { tempel = { x: tepi, y, sampai: t + 0.55, sisi: Math.sign(x - tepi) }; p.sq.x = -0.25; }
          else { x = tepi; vx = -vx * 0.4; }
          x = tepi;
        }
        if (y < batas.atas) { y = batas.atas; vy = Math.abs(vy) * 0.3; }
        if (y >= lantai) {
          y = lantai;
          if (vy > 420 && !kurang) { vy = -vy * 0.32; p.sq.x = 0.22; wPutar *= 0.4; }
          else {
            vy = 0; vx = 0; fase = "darat"; mendaratPada = t; diamSejak = t; tempel = null;
            p.sq.x = kurang ? 0 : 0.18;
            // putaran dirapikan ke kelipatan 360 terdekat lewat pegas
            putar = ((putar % 360) + 540) % 360 - 180; p.rot.x = putar; putar = 0; wPutar = 0;
            if (pusingSampai > t) { ekspresiDarat = "pusing"; ekspresiSampai = t + 1.4; pusingSampai = 0; }
            else { ekspresiDarat = ["bangga", "senang", "kaget"][Math.floor(rnd() * 3)]; ekspresiSampai = t + 1.2; }
          }
        }
        p.x.x = x; p.y.x = y; p.x.t = x; p.y.t = y; p.x.v = 0; p.y.v = 0;
      }
      this.sasaran(dt);
      for (const k of ["rot", "kiX", "kiY", "kaX", "kaY", "sKi", "sKa", "lKi", "lKa", "sq", "ant"]) p[k].maju(dt);
    },

    // Sasaran pegas tungkai dan badan menurut fase dan sikap.
    sasaran() {
      const lagX = jepit(-vx * 0.012, -22, 22), lagY = jepit(-vy * 0.008, -18, 18);
      if (fase === "pegang") {
        let rot = jepit(-vx * 0.045, -38, 38);
        let ki = [34 + lagX, 98 + lagY], ka = [66 + lagX, 98 + lagY], sKi = 12 - lagX * 1.6, sKa = 12 + lagX * 1.6, lip = 0;
        const w = t * 9;
        if (sikap === "kaget") { ki = [6, 58]; ka = [94, 58]; sKi = 38; sKa = 38; }
        else if (sikap === "meronta") {
          rot += Math.sin(w) * 14;
          ki = [26 + Math.sin(w * 1.3) * 12, 80 + Math.cos(w * 1.3) * 12]; ka = [74 - Math.sin(w * 1.3 + 1.5) * 12, 80 + Math.cos(w * 1.3 + 1.5) * 12];
          sKi = 25 + Math.sin(w * 1.6) * 30; sKa = 25 + Math.sin(w * 1.6 + Math.PI) * 30; lip = 0.4 + Math.sin(w * 1.6) * 0.3;
        } else if (sikap === "meringkuk") { ki = [42, 66]; ka = [58, 66]; lip = 0.95; sKi = 10; sKa = 10; }
        else if (sikap === "pasrah" || sikap === "menyerah" || sikap === "tidur") { ki = [38, 102]; ka = [62, 102]; sKi = 2; sKa = 2; }
        else if (sikap === "protes") { ki = [30, 104]; ka = [70, 104]; sKi = -6; sKa = -6; rot += Math.sin(t * 2) * 3; }
        else if (sikap === "bendera") { ki = [50 + lagX * 3, 60]; ka = [50 + lagX * 3.4, 66]; sKi = -lagX * 3; sKa = -lagX * 3; }
        else if (sikap === "kocok") { ki = [20 + Math.sin(t * 40) * 16, 70]; ka = [80 - Math.sin(t * 40) * 16, 70]; sKi = Math.sin(t * 40) * 40; sKa = -Math.sin(t * 40) * 40; }
        p.rot.t = rot; p.kiX.t = ki[0]; p.kiY.t = ki[1]; p.kaX.t = ka[0]; p.kaY.t = ka[1];
        p.sKi.t = sKi; p.sKa.t = sKa; p.lKi.t = lip; p.lKa.t = lip;
        p.sq.t = -jepit(-vy * 0.0003, -0.12, 0.22); // ditarik ke atas: memanjang; ke bawah: sedikit gepeng
        p.ant.t = jepit(vx * 0.02, -9, 9) + (sikap === "pasrah" || sikap === "menyerah" ? -5 : 0);
      } else if (fase === "udara") {
        // tungkai melebar di udara, tertinggal dari arah gerak
        p.rot.t = 0; p.kiX.t = 12 + lagX; p.kiY.t = 60 + lagY; p.kaX.t = 88 + lagX; p.kaY.t = 60 + lagY;
        p.sKi.t = 30; p.sKa.t = 30; p.lKi.t = 0.2; p.lKa.t = 0.2; p.sq.t = 0; p.ant.t = jepit(-vy * 0.01, -9, 9);
      } else {
        p.rot.t = 0; p.sq.t = 0; p.ant.t = 0; p.sKi.t = 12; p.sKa.t = 12; p.lKi.t = 0; p.lKa.t = 0;
      }
    },

    // Penyesuaian pose tokoh. null saat di darat dan sudah tenang (mesin gerak biasa yang menggambar).
    ubah() {
      if (fase === "darat") {
        const tenang = Math.abs(p.sq.x) < 0.004 && Math.abs(p.rot.x) < 0.5 && t > ekspresiSampai;
        if (tenang) return null;
        return { sy: 1 - p.sq.x, sx: 1 + p.sq.x * 0.8, miring: p.rot.x, ekspresi: t < ekspresiSampai ? ekspresiDarat : undefined };
      }
      const rot = fase === "udara" ? putar + (tempel ? 0 : 0) : p.rot.x;
      // putar di sekitar antena: geser balik supaya antena tetap di titik pegang
      const a = (rot * Math.PI) / 180;
      const gx = ANTENA[0] - PUSAT_PUTAR[0], gy = ANTENA[1] - PUSAT_PUTAR[1];
      const rx = gx * Math.cos(a) - gy * Math.sin(a), ry = gx * Math.sin(a) + gy * Math.cos(a);
      const kompensasi = fase === "pegang" ? [gx - rx, gy - ry] : [0, 0];
      const sq = tempel && t < tempel.sampai ? -0.25 : p.sq.x;
      const ekspresi = {
        kaget: "kaget", meronta: "marah", pasrah: "bosan", menyerah: "sedih", meringkuk: "malu", kocok: "pusing",
        pusing: "pusing", bendera: "kaget", tidur: "lelap", protes: "marah", bandul: undefined,
      }[sikap];
      return {
        dx: kompensasi[0], dy: kompensasi[1], miring: rot,
        sy: tempel && t < tempel.sampai ? 1.1 : 1 - sq, sx: tempel && t < tempel.sampai ? 0.7 : 1 + sq * 0.8,
        tKi: { x: p.kiX.x, y: p.kiY.x }, tKa: { x: p.kaX.x, y: p.kaY.x },
        sudutKakiKi: p.sKi.x, sudutKakiKa: p.sKa.x, lipatKi: jepit(p.lKi.x, 0, 1.1), lipatKa: jepit(p.lKa.x, 0, 1.1),
        antena: p.ant.x, ekspresi: fase === "pegang" ? ekspresi : "kaget",
        mata: fase === "pegang" && (sikap === "tidur" || sikap === "menyerah") ? "pejam" : undefined,
      };
    },

    // Pulang: geser dikendalikan dari luar (pulang.js) dan kembali ke darat di rumah.
    // Escape saat diseret: kembali ke titik awal tanpa lemparan.
    batal(x, y) { this.setel(x, y); fase = "darat"; mendaratPada = t; diamSejak = t; tempel = null; vx = 0; vy = 0; },
    setel(x, y) { p.x.x = x; p.y.x = y; p.x.t = x; p.y.t = y; p.x.v = 0; p.y.v = 0; },
    diRumah() { return Math.abs(p.x.x) < 0.5 && Math.abs(p.y.x) < 0.5; },
  };
}

// Gabung penyesuaian seret ke pose mesin gerak. Berbeda dengan terapkan() di transisi.js, tungkai dan wajah ditimpa.
export function tindih(pose, u) {
  if (!u) return pose;
  const h = { ...pose, dx: (pose.dx ?? 0) + (u.dx ?? 0), dy: (pose.dy ?? 0) + (u.dy ?? 0), sx: (pose.sx ?? 1) * (u.sx ?? 1), sy: (pose.sy ?? 1) * (u.sy ?? 1), miring: (pose.miring ?? 0) + (u.miring ?? 0) };
  if (u.tKi || u.bersih) Object.assign(h, { benda: null, bendaTengah: null, bendaBelakang: null, bendaLuar: null, latar: null, depanLayar: null, sila: false });
  if (u.tKi) Object.assign(h, { tKi: u.tKi, tKa: u.tKa ?? h.tKa, bentukKi: "buka", bentukKa: "buka", sikuKi: 0.6, sikuKa: 0.6 });
  else if (u.tKa) Object.assign(h, { tKa: u.tKa, bentukKa: "buka", sikuKa: 0.6 });
  if (u.alpha !== undefined) h.alpha = (pose.alpha ?? 1) * u.alpha;
  for (const k of ["sudutKakiKi", "sudutKakiKa", "lipatKi", "lipatKa", "antena", "ekspresi", "mata"]) if (u[k] !== undefined) h[k] = u[k];
  return h;
}
