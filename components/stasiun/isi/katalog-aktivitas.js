// SALINAN dari previs studio-divisi (_referensi/portofolio-arah/studio-divisi/previs/katalog-aktivitas.js, diubah 2026-12-07_22:38), putaran 16 gaya B.
// Karya sendiri (sesi studio-divisi), dibawa ke situs lewat prosedur ATM: salinan apa adanya dulu, adaptasi di komit berikutnya.
// Katalog aktivitas tokoh 2D per gedung kampus studio (divisi di dunia.js: personal, situs, kafe, konten, erp, ops, iot)
// ditambah area umum dan interaksi berdua. Tiap aktivitas: pose, langkah (pose, tahan, peralihan, raut, mulut),
// benda kecil di tangan (digambar 2D di papan tokoh), dan objek 3D di ruangan beserta letaknya terhadap tokoh.
// Letak objek: tokoh di (0, 0) menghadap +z (kamera); [jenis, dx, dz, putarY].
import { daftar } from "./tokoh2d.js";

const T = "#25212d";
const garis = (x, w = 4.5, c = T) => { x.lineWidth = w; x.strokeStyle = c; };
const isiGaris = (x, warna) => { x.fillStyle = warna; x.fill(); x.stroke(); };

// ---- gitar 2D per arah (tampak depan ada di benda.gitar) ----
const KAYU = "#c8875a", GELAP = "#3b2a22", LEHER_G = "#6b4a3a";
// leher dan kepala gitar dari pangkal ke ujung (titik di tangan penekan); kepala besar = kepala mendekat ke kamera
function leherGitar(x, dari, ke, { lewat = 10, kepala = 16, lebarK = 12, besar = false, lebarL = 11 } = {}) {
  const ang = Math.atan2(ke[1] - dari[1], ke[0] - dari[0]), pj = Math.hypot(ke[0] - dari[0], ke[1] - dari[1]) + lewat;
  x.save(); x.translate(...dari); x.rotate(ang); garis(x, 4.5);
  x.beginPath(); x.roundRect(0, -lebarL / 2, pj, lebarL, 3); isiGaris(x, LEHER_G);
  x.strokeStyle = "rgba(255,250,240,0.7)"; x.lineWidth = 1.2; for (const sy of [-2, 2]) { x.beginPath(); x.moveTo(0, sy); x.lineTo(pj, sy * 0.8); x.stroke(); }
  garis(x, 4.5);
  if (besar) {
    // kepala mendekat dan agak menghadap kamera: muka kepala dengan dua baris pasak
    x.beginPath(); x.roundRect(pj - 2, -lebarK / 2, kepala, lebarK, 4); isiGaris(x, GELAP);
    for (const dx of [0.3, 0.62, 0.92]) for (const sy of [-1, 1]) { x.beginPath(); x.arc(pj - 2 + kepala * dx, (sy * lebarK) / 2, 3.4, 0, Math.PI * 2); isiGaris(x, "#d9d5cc"); }
  } else {
    x.beginPath(); x.moveTo(pj, -lebarK / 2 + 1); x.lineTo(pj + kepala, -lebarK / 2); x.lineTo(pj + kepala, lebarK / 2); x.lineTo(pj, lebarK / 2 - 1); x.closePath(); isiGaris(x, GELAP);
    for (const dx of [0.4, 0.8]) { x.beginPath(); x.arc(pj + kepala * dx, -lebarK / 2 - 2, 2.8, 0, Math.PI * 2); isiGaris(x, "#d9d5cc"); }
  }
  x.restore();
}
// Tampak samping persis. Proyeksi samping kiri dan kanan sama (cermin), jadi siluetnya satu: badan gitar dilihat dari
// tepinya (pita tegak setebal badan gitar, menempel perut, bertumpu di paha), leher memendek naik ke depan sampai tangan
// penekan, kepala gitar di depan dada. Yang beda urutan lapisnya:
// - gambar dicerminkan (balik) = sisi lengan pemetik: pemetik paling depan, lengan atasnya melewati tepi atas badan
//   gitar dan lengan bawahnya menyilang badan gitar; leher dan tangan penekan di belakang (lengan jauh, berbayang).
// - tidak dicerminkan = sisi lengan penekan: leher mengarah ke kamera (kepala lebih besar, pasak menghadap kamera),
//   lengan penekan paling depan, badan gitar di baliknya, lengan pemetik di belakang badan gitar (lengan bawahnya
//   tertutup, tangan di depan muka gitar tetap terlihat).
// Pemain biasa (keputusan Farrez, putaran 15: "A, pemain biasa"): tangan kiri menekan leher, tangan kanan memetik.
// Tampak depan: leher di kanan gambar. Tampak samping tidak dicerminkan = sisi kanan tokoh = sisi pemetik; dicerminkan
// = sisi penekan. Pose tampak samping (la = lengan dekat di tokoh2d = pemetik, ra = lengan jauh = penekan, sama
// dengan tampak depan) memakai lengan atas yang sama, jadi lengan dekat selalu menutupi lengan atas yang jauh.
function gitarSamping(x, { pinggul, balik, pose, lengan, waktu }) {
  // tokoh2d memanggil benda sekali lagi sesudah kepala bila tangan naik dekat wajah (benda di depan wajah); gitar tidak
  // di depan wajah, jadi panggilan kedua di lukisan yang sama dilewati. Dulu pangkal lengan tergambar di atas dagu.
  if (x.__gitarWaktu === waktu) return true;
  x.__gitarWaktu = waktu;
  const P = pinggul, penekanDekat = balik;
  const tekan = lengan(pose.ra, 1, { ukur: true });
  const tebal = 30, x0 = P[0] + 24, x1 = x0 + tebal, yb = P[1] - 4, ya = P[1] - 92, h = yb - ya;
  // badan dilihat dari tepinya, dengan lekuk: bout bawah menggembung, pinggang menyempit, bout atas sedikit lebih kecil.
  // Sisi pemetik: muka gitar mengintip di depan dengan lubang suara dan jembatan senar (leher diputar ke depan); sisi
  // penekan: punggung gitar yang lebih gelap dengan garis sambungan di tengah. Dulu pita lurus, terbaca seperti balok.
  const badan = () => {
    const pg = ya + h * 0.44, sisi = (xa, arah) => [[xa + arah * 2, ya + h * 0.2], [xa - arah * 3, pg], [xa + arah * 6, ya + h * 0.76]];
    const [d1, d2, d3] = sisi(x1, 1), [b1, b2, b3] = sisi(x0, -1);
    const jalur = new Path2D();
    jalur.moveTo(x0 + 8, ya); jalur.lineTo(x1 - 8, ya); jalur.quadraticCurveTo(d1[0], ya, d1[0], d1[1]);
    jalur.quadraticCurveTo(d1[0], pg - 8, d2[0], d2[1]); jalur.quadraticCurveTo(d3[0], pg + 10, d3[0], d3[1]);
    jalur.quadraticCurveTo(d3[0], yb, x1 - 8, yb); jalur.lineTo(x0 + 8, yb); jalur.quadraticCurveTo(b3[0], yb, b3[0], b3[1]);
    jalur.quadraticCurveTo(b3[0], pg + 10, b2[0], b2[1]); jalur.quadraticCurveTo(b1[0], pg - 8, b1[0], b1[1]);
    jalur.quadraticCurveTo(b1[0], ya, x0 + 8, ya); jalur.closePath();
    x.fillStyle = KAYU; x.fill(jalur);
    x.save(); x.clip(jalur);
    if (penekanDekat) {
      x.fillStyle = "rgba(59,42,34,0.3)"; x.fillRect(x0 - 10, ya - 2, 13, h + 4);
      x.strokeStyle = "rgba(59,42,34,0.45)"; x.lineWidth = 2; x.beginPath(); x.moveTo(x0 + 6, ya + 4); x.quadraticCurveTo(x0 + 3, pg, x0 + 6, yb - 4); x.stroke();
    } else {
      x.fillStyle = "#e3ab7f"; x.fillRect(x1 - 9, ya - 2, 20, h + 4);
      x.fillStyle = GELAP; x.beginPath(); x.ellipse(x1 + 1, ya + h * 0.3, 5, 11, 0, 0, Math.PI * 2); x.fill();
      x.strokeStyle = "rgba(255,248,236,0.8)"; x.lineWidth = 1.5; x.beginPath(); x.ellipse(x1 + 1, ya + h * 0.3, 7, 14, 0, 0, Math.PI * 2); x.stroke();
      x.fillStyle = GELAP; x.fillRect(x1 - 3, ya + h * 0.72, 6, 9);
    }
    x.restore();
    x.strokeStyle = "rgba(59,42,34,0.5)"; x.lineWidth = 2.5; x.beginPath(); x.moveTo(x1 - 10, ya + 5); x.quadraticCurveTo(x1 - 13, pg, x1 - 10, yb - 5); x.stroke();
    garis(x, 4.5); x.stroke(jalur);
  };
  const pangkal = [x1 - 4, ya + 26];
  if (penekanDekat) {
    lengan(pose.la, -1, { gelap: true }); // pemetik jadi lengan jauh: diwarnai seperti lengan di balik badan
    badan(); // menutup lengan bawah pemetik; tangannya di depan muka gitar tetap terlihat
    leherGitar(x, pangkal, tekan, { lewat: 8, kepala: 24, lebarK: 20, besar: true, lebarL: 12 });
    lengan(pose.ra, 1);
  } else {
    // penekan (ra) sudah digambar tokoh2d di balik badan sebagai lengan jauh
    leherGitar(x, pangkal, tekan, { lewat: 10, kepala: 16, lebarK: 12 });
    lengan(pose.ra, 1, { gelap: true, mulai: 0.89 }); // jari penekan di atas papan jari
    badan();
    lengan(pose.la, -1);
  }
  return true;
}
// Tampak belakang: badan gitar tertutup badan pemain (digambar sebelum badan), jadi cukup leher dan kepala gitar yang
// mencuat di sisi tangan penekan. Lengan pemetik menekuk ke depan badan, jadi digambar tokoh2d di balik badan (hanya
// siku yang keluar di sisi). Tangan penekan di posisi pertama sekitar 15 cm di luar garis badan, jadi tetap terlihat.
// Lengan pemetik (la) dari belakang: tokoh2d memakai lengan tampak depan, yang tangannya mencuat sedikit di tepi pinggang
// dan terbaca seperti berkacak pinggang. Untuk lukisan ini saja (pose dibuat ulang tiap bingkai) lengan atasnya dirapatkan
// dan lengan bawahnya menyilang ke dalam, jadi tangan tertutup punggung dan siku hanya mencuat sedikit.
function gitarBelakang(x, { tangan, pinggul, pose }) {
  if (pose) pose.la = [0.42, -1.95];
  if (!tangan) return;
  leherGitar(x, [pinggul[0] - 6, pinggul[1] - 30], [tangan[0] + 4, tangan[1] - 4], { lewat: 26, kepala: 26, lebarK: 20, lebarL: 12 });
}

// ---- benda kecil di tangan ----
const benda = {
  ketel: (x, { tangan }) => { garis(x); x.beginPath(); x.roundRect(tangan[0] - 16, tangan[1] - 30, 32, 28, 8); isiGaris(x, "#c9c4bb"); x.beginPath(); x.moveTo(tangan[0] + 14, tangan[1] - 20); x.quadraticCurveTo(tangan[0] + 34, tangan[1] - 20, tangan[0] + 40, tangan[1] - 34); x.stroke(); x.strokeStyle = "rgba(120,150,190,0.6)"; x.lineWidth = 3; x.beginPath(); x.moveTo(tangan[0] + 40, tangan[1] - 32); x.lineTo(tangan[0] + 44, tangan[1] + 6); x.stroke(); },
  nampan: (x, { tangan }) => { garis(x); x.beginPath(); x.ellipse(tangan[0], tangan[1] - 8, 46, 9, 0, 0, Math.PI * 2); isiGaris(x, "#8a6a4f"); for (const dx of [-20, 4, 26]) { x.beginPath(); x.roundRect(tangan[0] + dx - 9, tangan[1] - 32, 18, 22, 3); isiGaris(x, "#f6f3ec"); } },
  lap: (x, { tangan }) => { garis(x, 4); x.beginPath(); x.roundRect(tangan[0] - 14, tangan[1] - 4, 28, 14, 4); isiGaris(x, "#8ea7c0"); },
  pel: (x, { tangan, tanganKiri }) => { const a = tanganKiri ?? tangan; garis(x, 6, "#8a6a4f"); x.beginPath(); x.moveTo(a[0], a[1] - 10); x.lineTo(tangan[0] + 40, 600); x.stroke(); garis(x); x.beginPath(); x.roundRect(tangan[0] + 14, 592, 54, 14, 5); isiGaris(x, "#d9d5cc"); },
  sapu: (x, { tangan, tanganKiri }) => { const a = tanganKiri ?? tangan; garis(x, 6, "#c9a77e"); x.beginPath(); x.moveTo(a[0], a[1] - 12); x.lineTo(tangan[0] + 34, 590); x.stroke(); garis(x); x.beginPath(); x.moveTo(tangan[0] + 14, 588); x.lineTo(tangan[0] + 56, 588); x.lineTo(tangan[0] + 62, 608); x.lineTo(tangan[0] + 8, 608); x.closePath(); isiGaris(x, "#d6a447"); },
  stickyNote: (x, { tangan }) => { garis(x, 3.5); x.beginPath(); x.rect(tangan[0] - 9, tangan[1] - 26, 20, 18); isiGaris(x, "#d6a447"); },
  spidol: (x, { tangan }) => { garis(x, 3.5); x.beginPath(); x.roundRect(tangan[0] - 4, tangan[1] - 30, 8, 26, 3); isiGaris(x, "#3d4f6e"); },
  reflektor: (x, { tengah }) => { garis(x); x.beginPath(); x.ellipse(tengah[0], tengah[1] - 40, 44, 50, 0, 0, Math.PI * 2); isiGaris(x, "#e8dcc4"); },
  clapperBuka: (x, { tengah }) => { garis(x); x.beginPath(); x.rect(tengah[0] - 30, tengah[1] - 34, 60, 34); isiGaris(x, "#2b2733"); x.save(); x.translate(tengah[0] - 30, tengah[1] - 34); x.rotate(-0.45); x.beginPath(); x.rect(0, -12, 62, 12); isiGaris(x, "#f6f3ec"); x.restore(); },
  clapperTutup: (x, { tengah }) => { garis(x); x.beginPath(); x.rect(tengah[0] - 30, tengah[1] - 34, 60, 34); isiGaris(x, "#2b2733"); x.beginPath(); x.rect(tengah[0] - 30, tengah[1] - 46, 60, 12); isiGaris(x, "#f6f3ec"); },
  toa: (x, { tangan }) => { garis(x); x.beginPath(); x.moveTo(tangan[0] - 6, tangan[1] - 10); x.lineTo(tangan[0] + 30, tangan[1] - 28); x.lineTo(tangan[0] + 30, tangan[1] + 8); x.closePath(); isiGaris(x, "#e3695d"); },
  // r15 benda dua sisi: sisi baca menghadap pemegang. Dari depan terlihat punggungnya, dari samping tepinya, dari belakang
  // (digambar di balik badan) sisi bacanya. Dulu sisi baca (tulisan, layar, gambar) terlihat dari semua arah.
  kertas: (x, { tengah, samping, belakang }) => { garis(x, 4); if (samping) { x.beginPath(); x.moveTo(tengah[0] + 6, tengah[1] - 48); x.lineTo(tengah[0] + 10, tengah[1] - 6); x.stroke(); return; } x.beginPath(); x.rect(tengah[0] - 24, tengah[1] - 46, 48, 40); isiGaris(x, "#f6f3ec"); x.strokeStyle = belakang ? "rgba(30,20,50,0.35)" : "rgba(30,20,50,0.08)"; x.lineWidth = 2.5; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(tengah[0] - 16, tengah[1] - 36 + i * 9); x.lineTo(tengah[0] + 16, tengah[1] - 36 + i * 9); x.stroke(); } },
  stempel: (x, { tangan }) => { garis(x, 4); x.beginPath(); x.roundRect(tangan[0] - 7, tangan[1] - 26, 14, 18, 4); isiGaris(x, "#8a6a4f"); x.beginPath(); x.rect(tangan[0] - 12, tangan[1] - 8, 24, 8); isiGaris(x, "#c8775a"); },
  map: (x, { tangan }) => { garis(x, 4); x.beginPath(); x.roundRect(tangan[0] - 8, tangan[1] - 44, 42, 52, 3); isiGaris(x, "#3d4f6e"); },
  clipboard: (x, { tanganKiri, tangan }) => { const b = tanganKiri ?? tangan; garis(x, 4); x.beginPath(); x.roundRect(b[0] - 6, b[1] - 50, 44, 58, 4); isiGaris(x, "#8a6a4f"); x.beginPath(); x.rect(b[0], b[1] - 42, 32, 44); isiGaris(x, "#f6f3ec"); x.beginPath(); x.rect(b[0] + 8, b[1] - 54, 16, 8); isiGaris(x, "#9aa39a"); },
  scanner: (x, { tangan, waktu }) => { garis(x, 4); x.beginPath(); x.roundRect(tangan[0] - 8, tangan[1] - 12, 16, 26, 4); isiGaris(x, "#3a3f55"); x.beginPath(); x.moveTo(tangan[0] - 8, tangan[1] - 12); x.lineTo(tangan[0] + 22, tangan[1] - 24); x.lineTo(tangan[0] + 22, tangan[1] - 6); x.lineTo(tangan[0] + 8, tangan[1] - 4); x.closePath(); isiGaris(x, "#d6a447"); if (waktu % 1.2 < 0.15) { x.strokeStyle = "#e3695d"; x.lineWidth = 3; x.beginPath(); x.moveTo(tangan[0] + 24, tangan[1] - 15); x.lineTo(tangan[0] + 70, tangan[1] - 15); x.stroke(); } },
  solder: (x, { tangan, waktu }) => { garis(x, 4); x.beginPath(); x.roundRect(tangan[0] - 5, tangan[1] - 22, 10, 30, 4); isiGaris(x, "#e3695d"); x.lineWidth = 3; x.beginPath(); x.moveTo(tangan[0], tangan[1] + 8); x.lineTo(tangan[0] - 6, tangan[1] + 22); x.stroke(); x.strokeStyle = "rgba(120,110,130,0.4)"; x.beginPath(); x.moveTo(tangan[0] - 6, tangan[1] + 18); x.quadraticCurveTo(tangan[0] + 4 + Math.sin(waktu * 3) * 6, tangan[1] - 4, tangan[0] - 4, tangan[1] - 26); x.stroke(); },
  multimeter: (x, { tanganKiri, tangan, samping, belakang }) => { const b = tanganKiri ?? tangan; garis(x, 4); x.beginPath(); if (samping) x.roundRect(b[0] - 2, b[1] - 46, 12, 46, 4); else x.roundRect(b[0] - 14, b[1] - 46, 30, 46, 5); isiGaris(x, "#d6a447"); if (belakang) { x.beginPath(); x.rect(b[0] - 8, b[1] - 40, 18, 12); isiGaris(x, "#bfd8ee"); } else if (!samping) { x.strokeStyle = "rgba(30,20,50,0.4)"; x.lineWidth = 2.5; x.beginPath(); x.roundRect(b[0] - 8, b[1] - 30, 18, 22, 3); x.stroke(); } if (tanganKiri) { x.strokeStyle = "#e3695d"; x.lineWidth = 2.5; x.beginPath(); x.moveTo(b[0], b[1] - 2); x.quadraticCurveTo(b[0] + 20, b[1] + 30, tangan[0], tangan[1]); x.stroke(); } },
  remot: (x, { tengah }) => { garis(x, 4); x.beginPath(); x.roundRect(tengah[0] - 26, tengah[1] - 22, 52, 22, 8); isiGaris(x, "#3a3f55"); x.lineWidth = 3; x.beginPath(); x.moveTo(tengah[0] + 16, tengah[1] - 22); x.lineTo(tengah[0] + 22, tengah[1] - 42); x.stroke(); },
  obeng: (x, { tangan }) => { garis(x, 4); x.beginPath(); x.roundRect(tangan[0] - 6, tangan[1] - 20, 12, 22, 4); isiGaris(x, "#e3695d"); x.lineWidth = 3; x.beginPath(); x.moveTo(tangan[0], tangan[1] + 2); x.lineTo(tangan[0], tangan[1] + 24); x.stroke(); },
  // sketsa bergerak: coretan bantu tipis dulu, lalu garis tinta tumbuh menjadi gambar kucing, ditahan, dihapus,
  // diulang tiap 7 detik. Ujung pensil selalu di titik yang sedang digambar.
  sketchbook: (x, { tanganKiri, tangan, waktu, samping, belakang }) => {
    const b = tanganKiri ?? tangan, ox = b[0] - 2, oy = b[1] - 40;
    // dari samping: tepi buku sketsa (sampul tebal, tepi kertas putih); dari depan: sampul belakang, pangkal pensil mengintip
    if (samping) { garis(x, 4); x.beginPath(); x.roundRect(b[0] + 14, b[1] - 46, 9, 48, 2); isiGaris(x, "#6b5a4a"); x.fillStyle = "#f6f3ec"; x.fillRect(b[0] + 17, b[1] - 43, 3, 42); return; }
    if (!belakang) { garis(x, 6, "#d6a447"); x.beginPath(); x.moveTo(tangan[0] + 2, b[1] - 40); x.lineTo(tangan[0] + 8, b[1] - 58 + Math.sin(waktu * 9) * 2); x.stroke(); garis(x, 4); x.beginPath(); x.rect(b[0] - 6, b[1] - 44, 60, 44); isiGaris(x, "#6b5a4a"); x.strokeStyle = "#2f2a33"; x.lineWidth = 3; x.beginPath(); x.moveTo(b[0] + 44, b[1] - 44); x.lineTo(b[0] + 44, b[1]); x.stroke(); return; }
    garis(x, 4); x.beginPath(); x.rect(b[0] - 6, b[1] - 44, 60, 44); isiGaris(x, "#f6f3ec");
    const u = waktu % 7, bantu = Math.min(1, u / 1.6), tinta = Math.max(0, Math.min(1, (u - 1.6) / 3.6)), pudar = u > 6.4 ? 1 - (u - 6.4) / 0.6 : 1;
    const R = (k) => (k / 100);
    // garis bantu: dua lingkaran kasar (kepala dan badan)
    const bantuan = [[26, 18, 13], [26, 32, 9]];
    x.save(); x.globalAlpha = 0.35 * pudar; x.strokeStyle = "#7a7480"; x.lineWidth = 1.6;
    bantuan.forEach(([cx, cy, r], i) => { const f = Math.max(0, Math.min(1, bantu * 2 - i)); if (f > 0) { x.beginPath(); x.ellipse(ox + cx, oy + cy, r, r * 0.8, 0.2, 0, Math.PI * 2 * f); x.stroke(); } });
    x.restore();
    // garis tinta: telinga, kepala, mata, kumis, ekor
    const garisT = [[[16, 12], [18, 4], [23, 9]], [[29, 9], [34, 4], [36, 12]], [[14, 16], [16, 26], [26, 29], [36, 26], [38, 16]], [[21, 17], [21, 19]], [[31, 17], [31, 19]], [[13, 21], [6, 20]], [[13, 23], [6, 25]], [[39, 21], [46, 20]], [[39, 23], [46, 25]], [[36, 34], [46, 30], [48, 22]]];
    const panjang = garisT.map((g) => g.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - g[i][0], q[1] - g[i][1]), 0)), total = panjang.reduce((a, v) => a + v, 0);
    let sisa = tinta * total, ujung = null;
    x.save(); x.globalAlpha = pudar; x.strokeStyle = "#25212d"; x.lineWidth = 2.4; x.lineCap = "round";
    garisT.forEach((g, gi) => { if (sisa <= 0) return; x.beginPath(); x.moveTo(ox + g[0][0], oy + g[0][1]);
      for (let i = 1; i < g.length && sisa > 0; i++) { const a = g[i - 1], q = g[i], l = Math.hypot(q[0] - a[0], q[1] - a[1]), f = Math.min(1, sisa / l); const p = [a[0] + (q[0] - a[0]) * f, a[1] + (q[1] - a[1]) * f]; x.lineTo(ox + p[0], oy + p[1]); sisa -= l; ujung = p; }
      x.stroke(); void gi; });
    x.restore(); void R;
    // pensil: ujung di titik yang sedang digambar (atau di garis bantu), pangkal ke arah tangan kanan
    const tip = ujung && tinta < 1 ? [ox + ujung[0], oy + ujung[1]] : bantu < 1 ? [ox + 26 + Math.cos(bantu * 12) * 12, oy + 22 + Math.sin(bantu * 12) * 9] : [ox + 40, oy + 30 + Math.sin(waktu * 3) * 2];
    const arahP = Math.atan2(tangan[1] - tip[1], tangan[0] - tip[0]), ujungP = [tip[0] + Math.cos(arahP) * 30, tip[1] + Math.sin(arahP) * 30];
    garis(x, 6, "#d6a447"); x.beginPath(); x.moveTo(tip[0] + Math.cos(arahP) * 6, tip[1] + Math.sin(arahP) * 6); x.lineTo(...ujungP); x.stroke();
    garis(x, 2.5); x.beginPath(); x.moveTo(...tip); x.lineTo(tip[0] + Math.cos(arahP) * 6, tip[1] + Math.sin(arahP) * 6); x.stroke();
  },
  // gitar akustik: badan angka delapan di pangkuan, leher ke tangan kiri (tampak depan) atau ke depan (samping).
  // Tangan digambar lagi di atas gitar (tanganDiAtas), jadi jari terlihat di leher dan di lubang suara.
  gitar: (x, c) => {
    const { tangan, tanganKiri, samping, belakang, pinggul, leher } = c;
    const kayu = "#c8875a", gelap = "#3b2a22", leherG = "#6b4a3a";
    // Tampak samping dan belakang menyusun lapisnya sendiri (c.lengan ada di tokoh2d versi ini). Gitar 3D mematikan
    // fungsi ini, jadi cabang di bawah hanya untuk gitar 2D.
    if (samping && c.lengan) return gitarSamping(x, c);
    if (belakang && c.lengan) { gitarBelakang(x, c); return; }
    // Tampak depan pemain biasa: badan gitar di pangkuan kiri gambar (paha kanan tokoh), leher ke tangan penekan (ra,
    // tangan kiri tokoh) di kanan gambar. Cermin dari tampak depan yang dulu disetujui (pemain kidal).
    // Badan gitar di perut, bukan di paha: lubang suara sekitar 24 cm di atas dudukan, tangan pemetik setinggi tampak
    // samping (0,65 m). Dulu lubang suara 6 cm di atas dudukan, jadi gitar melompat 20 cm saat berganti ke samping.
    if (c.lengan) { if (x.__gitarWaktu === c.waktu) return true; x.__gitarWaktu = c.waktu; }
    const pusat = samping ? [pinggul[0] + 52, pinggul[1] - 22] : [pinggul[0] - 28, pinggul[1] - 60];
    const ujung = samping ? [pusat[0] + 70, pusat[1] - 52] /* leher memendek: naik ke depan sambil menjauh */ : belakang ? [pinggul[0] - 120, leher[1] + 10] : tangan ? [tangan[0] + 26, tangan[1] - 20] : [pusat[0] + 110, pusat[1] - 70];
    const ang = Math.atan2(ujung[1] - pusat[1], ujung[0] - pusat[0]), pj = Math.hypot(ujung[0] - pusat[0], ujung[1] - pusat[1]);
    x.save(); x.translate(...pusat); x.rotate(ang); garis(x, 4.5);
    // leher dan kepala gitar dengan pasak
    x.beginPath(); x.roundRect(10, -6, pj - 4, 12, 3); isiGaris(x, leherG);
    x.beginPath(); x.moveTo(pj + 4, -9); x.lineTo(pj + 28, -11); x.lineTo(pj + 28, 11); x.lineTo(pj + 4, 9); x.closePath(); isiGaris(x, gelap);
    for (const dx of [10, 20]) for (const sy of [-1, 1]) { x.beginPath(); x.arc(pj + dx, sy * 14, 3.2, 0, Math.PI * 2); isiGaris(x, "#d9d5cc"); }
    // tampak samping: gitar dilihat dari sisi kanan pemain. Leher diputar ke depan (riset: 30-45 derajat), jadi muka
    // gitar terlihat miring (badan dipipihkan), badan menempel perut, tangan dekat memetik di lubang suara.
    // Dulu badan digambar dari tepi saja (elips tipis) dan tangan dekat memegang leher seperti tongkat.
    if (samping) x.scale(1.25, globalThis.__pipihGitar ?? 0.8);
    {
      x.beginPath(); x.ellipse(-34, 0, 30, 34, 0, 0, Math.PI * 2); x.ellipse(2, 0, 22, 26, 0, 0, Math.PI * 2); x.fillStyle = kayu; x.fill();
      x.beginPath(); x.ellipse(-34, 0, 30, 34, 0, 0, Math.PI * 2); x.stroke(); x.beginPath(); x.ellipse(2, 0, 22, 26, 0, -1.25, 1.25); x.stroke();
      x.fillStyle = kayu; x.fillRect(-14, -20, 18, 40);
      x.beginPath(); x.arc(-8, 0, 10, 0, Math.PI * 2); isiGaris(x, gelap);
      x.beginPath(); x.roundRect(-50, -10, 8, 20, 2); isiGaris(x, gelap);
      x.strokeStyle = "rgba(255,250,240,0.7)"; x.lineWidth = 1.2; for (const sy of [-4, -1.5, 1.5, 4]) { x.beginPath(); x.moveTo(-46, sy); x.lineTo(pj + 4, sy * 0.7); x.stroke(); }
    }
    x.restore();
    // jari di leher dan lengan bawah pemetik di atas badan gitar (dulu digambar tokoh2d lewat tanganDiAtas)
    if (c.lengan) { c.lengan(c.pose.ra, 1, { mulai: 0.78 }); c.lengan(c.pose.la, -1, { mulai: benda.gitar.lenganBawahDiAtas }); return true; }
  },
  hadiah: (x, { tengah }) => { garis(x); x.beginPath(); x.roundRect(tengah[0] - 24, tengah[1] - 40, 48, 38, 4); isiGaris(x, "#b0676a"); x.fillStyle = "#d6a447"; x.fillRect(tengah[0] - 4, tengah[1] - 40, 8, 38); x.fillRect(tengah[0] - 24, tengah[1] - 25, 48, 7); x.beginPath(); x.ellipse(tengah[0] - 9, tengah[1] - 46, 9, 6, -0.4, 0, Math.PI * 2); x.ellipse(tengah[0] + 9, tengah[1] - 46, 9, 6, 0.4, 0, Math.PI * 2); isiGaris(x, "#d6a447"); },
  mapTukar: (x, { tengah }) => { garis(x, 4); x.beginPath(); x.roundRect(tengah[0] - 22, tengah[1] - 44, 44, 52, 3); isiGaris(x, "#3d4f6e"); x.beginPath(); x.rect(tengah[0] - 14, tengah[1] - 34, 28, 10); isiGaris(x, "#f6f3ec"); },
  penyiram: (x, { tangan, waktu }) => { garis(x); x.beginPath(); x.roundRect(tangan[0] - 18, tangan[1] - 26, 34, 28, 6); isiGaris(x, "#8a9a72"); x.beginPath(); x.moveTo(tangan[0] + 14, tangan[1] - 16); x.lineTo(tangan[0] + 44, tangan[1] - 2); x.stroke(); x.strokeStyle = "rgba(120,160,210,0.7)"; x.lineWidth = 2.5; for (let i = 0; i < 3; i++) { const o = ((waktu * 40 + i * 12) % 36); x.beginPath(); x.moveTo(tangan[0] + 46, tangan[1] + o); x.lineTo(tangan[0] + 48, tangan[1] + o + 6); x.stroke(); } },
  hpSelfie: (x, { tangan }) => { garis(x, 4.5); x.beginPath(); x.roundRect(tangan[0] - 12, tangan[1] - 40, 24, 38, 5); isiGaris(x, "#3a3f55"); },
  roti: (x, { tangan }) => { garis(x, 4); x.beginPath(); x.ellipse(tangan[0], tangan[1] - 12, 16, 11, 0, 0, Math.PI * 2); isiGaris(x, "#d6a447"); },
  gelasKopi: (x, { tangan }) => { garis(x, 4); x.beginPath(); x.moveTo(tangan[0] - 11, tangan[1] - 34); x.lineTo(tangan[0] + 11, tangan[1] - 34); x.lineTo(tangan[0] + 8, tangan[1]); x.lineTo(tangan[0] - 8, tangan[1]); x.closePath(); isiGaris(x, "#efe8da"); x.beginPath(); x.rect(tangan[0] - 12, tangan[1] - 40, 24, 6); isiGaris(x, "#3b2a22"); x.fillStyle = "#8a6a4f"; x.fillRect(tangan[0] - 9, tangan[1] - 24, 18, 9); },
};

// ---- pose (tampak depan: lengan atas positif ke luar, lengan bawah negatif menekuk ke dalam/atas) ----
const pose = {
  // kafe
  seduh1: { ra: [0.78, -1.7], la: [0.3, -1.45], kepala: 0.22, badan: 0.06, benda: "ketel" },
  seduh2: { ra: [0.9, -1.45], la: [0.3, -1.45], kepala: 0.26, badan: 0.08, benda: "ketel" },
  giling1: { la: [0.3, -1.5], ra: [0.55, -2.25], kepala: 0.18 },
  giling2: { la: [0.3, -1.5], ra: [0.78, -1.55], kepala: 0.18 },
  // nampan di satu telapak setinggi bahu, siku turun; pose yang sama dari depan, samping, dan belakang
  bawaNampan: { la: [0.35, 2.2], ra: [0.12, 0.06], depanLa: [0.16, 0.02], depanRa: [0.45, 2.4], sisi: 1, bebasSiku: 1, benda: "nampan" },
  nampanLihat: { la: [0.35, 2.2], ra: [0.12, 0.06], depanLa: [0.16, 0.02], depanRa: [0.45, 2.4], sisi: 1, bebasSiku: 1, kepala: -0.12, benda: "nampan" },
  lap1: { badan: 0.24, la: [0.35, -0.9], ra: [0.45, -1.05], kepala: 0.24, benda: "lap" },
  lap2: { badan: 0.24, la: [0.38, -0.85], ra: [0.22, -1.32], kepala: 0.24, benda: "lap" },
  pel1: { badan: 0.12, la: [0.3, -1.45], ra: [0.45, -1.1], benda: "pel", kepala: 0.15 },
  pel2: { badan: 0.12, la: [0.4, -1.25], ra: [0.28, -1.38], benda: "pel", kepala: 0.15 },
  fotoMakanan: { la: [0.5, -1.75], ra: [0.5, -1.75], kepala: 0.32, badan: 0.12, benda: "hpRekam" },
  // situs
  monitorKetik1: { duduk: 1, la: [0.32, -1.75], ra: [0.3, -1.63], kepala: 0.02 },
  monitorKetik2: { duduk: 1, la: [0.3, -1.63], ra: [0.33, -1.77], kepala: 0.02 },
  // menunjuk layar DI DEPAN: dulu ra [1,05, -1,1] mengangkat lengan ke samping, jadi dari belakang tangan melayang
  // ke kanan jauh dari meja. Kini tampak samping lengan lurus ke depan setinggi bahu (ke layar), tampak depan/belakang
  // tangan di depan dada (lengan menjulur ke kamera, memendek), tangan kiri tetap di keyboard.
  monitorTunjuk: { duduk: 1, sisi: 1, bebasSiku: 1, la: [0.1, 1.35], ra: [1.2, 0.18], depanLa: [0.3, -1.5], depanRa: [0.5, -1.85], majuKanan: 0.35, kepala: -0.04 },
  // jangkauan dihitung dari papan (dz 0,45, panel 0,77 sampai 1,45 m): tangan berhenti 0,40 m di depan badan,
  // setinggi dada (1,0 sampai 1,1 m) di semua sudut. Lebih tinggi dari itu tangan masuk ke siluet kepala yang besar
  // (bawah kepala sekitar 1,14 m) dan dari samping terlihat menutup wajah; lebih jauh dari 0,43 m lewat ke balik papan.
  // menulis/menempel di papan: tokoh menghadap papan (papan di depannya), jadi dari kamera galeri terlihat punggung
  // dan lengan terangkat. Tampak samping: lengan depan menjulur ke papan setinggi 1,4 sampai 1,5 m; tampak depan dan
  // belakang: lengan kanan terangkat ke papan di kanan atas bahu (memendek karena menjulur menjauhi kamera), tangan di
  // luar siluet kepala supaya tetap terlihat dari belakang, bukan menyamping keluar papan. Tangan tetap di bidang papan dari sudut mana pun.
  tempel1: { la: [0.7, 1.5], depanRa: [0.45, 1.6], depanLa: [0.16, 0.02], majuKanan: 0.45, bebasSiku: 1, sisi: 1, kepala: -0.16, benda: "stickyNote" },
  tempel2: { la: [0.62, 1.55], depanRa: [0.42, 1.68], depanLa: [0.16, 0.02], majuKanan: 0.45, bebasSiku: 1, sisi: 1, kepala: -0.14, benda: "stickyNote" },
  tulis1: { la: [0.6, 1.56], depanRa: [0.5, 1.5], depanLa: [0.16, 0.02], majuKanan: 0.45, bebasSiku: 1, sisi: 1, kepala: -0.1, benda: "spidol" },
  tulis2: { la: [0.65, 1.5], depanRa: [0.55, 1.42], depanLa: [0.16, 0.02], majuKanan: 0.45, bebasSiku: 1, sisi: 1, kepala: -0.12, benda: "spidol" },
  // menjelaskan: menunjuk tulisan di papan di depannya dengan spidol (lengan tidak lagi menyamping keluar papan)
  jelaskan: { la: [0.5, 1.5], ra: [0.2, 0.05], depanRa: [0.85, 0.35], depanLa: [0.3, -1.6], majuKanan: 0.45, bebasSiku: 1, sisi: 1, kepala: 0.04, benda: "spidol" },
  lambaiLaptop: { duduk: 1, ra: [2.15, -0.9], la: [0.3, -1.5], kepala: 0.04 },
  tepuk1: { la: [0.24, -2.05], ra: [0.24, -2.05], kepala: -0.08 },
  tepuk2: { la: [0.42, -1.55], ra: [0.42, -1.55], kepala: -0.08 },
  frustrasi: { la: [2.1, -2.65], ra: [2.1, -2.65], kepala: 0.16 },
  // konten
  // r15: tangan kiri di lensa setinggi mata, tangan kanan di tangkai pan setinggi pinggang (MediaCollege, tripod)
  operatorKamera: { la: [0.9, -2.9], ra: [0.45, -1.9], depanLa: [0.35, -2.75], depanRa: [0.45, -1.9], kepala: 0.05, badan: 0.04 },
  talent1: { la: [0.5, -1.4], ra: [0.45, -1.9], kepala: 0.06 },
  talent2: { la: [0.75, -1.2], ra: [0.7, -1.15], kepala: -0.06, turun: -3 },
  reflektor: { la: [0.45, -2.1], ra: [0.45, -2.1], benda: "reflektor" },
  podcast1: { duduk: 1, la: [0.3, -1.68], ra: [0.5, -1.53], kepala: 0.06 },
  podcast2: { duduk: 1, la: [0.55, -1.43], ra: [0.32, -1.73], kepala: -0.04 },
  clap1: { la: [0.6, -1.95], ra: [0.6, -1.55], benda: "clapperBuka" },
  clap2: { la: [0.6, -1.95], ra: [0.6, -1.75], benda: "clapperTutup" },
  // r15: siku hanya menekuk ke satu arah (fleksi 0-150 derajat, nyaris tanpa hiperekstensi). Lengan yang bertumpu di monitor
  // dulu [1.4, -0.45]: lengan atas hampir mendatar lalu lengan bawah menukik turun, siku jadi puncak, terbaca patah.
  sutradara: { ra: [1.2, 0.22], la: [0.25, -3.0], benda: "toa", kepala: -0.08 },
  // jeda antara aba-aba: toa diturunkan ke sisi badan, tetap dipegang. Dulu langkah ini memakai lipat (tangan bersilang)
  // dan toa lenyap selama 1,5-2,5 s lalu muncul lagi di mulut.
  toaTurun: { la: [0.14, -0.45], ra: [0.16, 0.02], benda: "toa", kepala: 0.04 },
  // jeda dengan benda tetap di tangan (sapuan r16c: benda lenyap di langkah diam/amati pada enam aktivitas). Tangan
  // pemegang turun ke pinggang, seperti orang yang berhenti sebentar tanpa menaruh barangnya.
  lapRendah: { la: [0.2, -0.9], ra: [0.16, 0.02], depanRa: [0.2, -0.9], depanLa: [0.16, 0.02], benda: "lap" },
  kameraRendah: { la: [0.3, -1.45], ra: [0.3, -1.35], benda: "kamera", kepala: 0.06 },
  clapperRendah: { la: [0.2, -0.9], ra: [0.16, 0.02], depanRa: [0.2, -0.9], depanLa: [0.16, 0.02], benda: "clapperTutup" },
  penyiramRendah: { la: [0.18, -0.25], ra: [0.18, 0.02], depanRa: [0.18, -0.25], depanLa: [0.18, 0.02], benda: "penyiram" },
  hpRendah: { la: [0.3, -1.25], ra: [0.16, 0.02], depanRa: [0.3, -1.25], depanLa: [0.16, 0.02], benda: "hp" },
  amatiDudukSolder: { duduk: 1, badan: 0.07, kepala: 0.12, ra: [0.33, -1.45], la: [0.3, -1.63], benda: "solder" },
  // erp
  periksa1: { la: [0.22, -1.95], ra: [0.22, -1.95], benda: "kertas", kepala: 0.26 },
  periksa2: { la: [0.26, -1.85], ra: [0.3, -1.7], benda: "kertas", kepala: 0.2 },
  stempelAtas: { duduk: 1, ra: [0.35, -2.35], la: [0.3, -1.5], benda: "stempel", kepala: 0.12 },
  stempelBawah: { duduk: 1, ra: [0.32, -1.61], la: [0.3, -1.63], benda: "stempel", kepala: 0.16 },
  hitung1: { duduk: 1, la: [0.3, -1.68], ra: [0.36, -1.58], kepala: 0.18 },
  hitung2: { duduk: 1, la: [0.3, -1.68], ra: [0.32, -1.75], kepala: 0.18 },
  tekanPrinter: { ra: [0.65, -1.0], la: [0.18, 0.02], kepala: 0.16 },
  raihAtas: { ra: [2.35, -0.3], la: [0.2, 0], kepala: -0.25 },
  bawaMap: { ra: [0.3, -1.6], la: [0.16, 0.02], benda: "map" },
  rapatDengar: { duduk: 1, la: [0.3, -1.4], ra: [0.3, -1.4], kepala: 0.1 },
  rapatBicara: { duduk: 1, la: [0.5, -1.4], ra: [0.32, -1.6], kepala: 0.02 },
  // ops
  jongkokRaih: { jongkok: 1, la: [0.3, -0.6], ra: [0.3, -0.6], kepala: 0.3, badan: 0.15 },
  // mendorong troli: tampak samping dua lengan menjulur ke pegangan setinggi pinggang; tampak depan tangan
  // menggenggam pegangan di depan perut, tidak terbuka lebar
  dorongTroli: { la: [0.5, 0.55], ra: [0.46, 0.6], depanLa: [0.28, -0.25], depanRa: [0.28, -0.25], maju: 0.17, sisi: 1, badan: 0.14, kepala: -0.04 },
  scan: { la: [0.75, -1.1], ra: [0.3, -1.6], depanRa: [0.75, -1.1], depanLa: [0.3, -1.6], benda: "scanner", kepala: 0.06 },
  checklist1: { la: [0.2, -1.95], ra: [0.22, -1.75], benda: "clipboard", kepala: 0.22 },
  checklist2: { la: [0.2, -1.95], ra: [0.22, -1.75], benda: "clipboard", kepala: -0.15 },
  sapu1: { la: [0.25, -1.2], ra: [0.4, -0.9], benda: "sapu", badan: 0.1, kepala: 0.15 },
  sapu2: { la: [0.35, -1.0], ra: [0.22, -1.25], benda: "sapu", badan: 0.1, kepala: 0.15 },
  // mengemudikan forklift: duduk, dua tangan di setir, sesekali memutar setir dan menoleh ke belakang
  kemudi1: { duduk: 1, la: [0.42, -1.3], ra: [0.42, -1.3], kepala: 0.04 },
  kemudi2: { duduk: 1, la: [0.55, -1.55], ra: [0.32, -1.05], kepala: -0.06 },
  kemudiToleh: { duduk: 1, la: [0.42, -1.3], ra: [0.6, -0.4], badan: -0.04, kepala: -0.2 },
  // mengangkat kotak ke rak di depan: tampak depan/belakang lengan menjulur ke depan (memendek), tangan di sisi kotak
  // setinggi dagu. Dulu ra/la [1,5/1,3] dipakai juga di depan/belakang, jadi lengan terbentang ke samping seperti T.
  taruhRak: { ra: [1.48, 0.22], la: [1.32, 0.28], depanRa: [0.75, -2.05], depanLa: [0.75, -2.05], maju: 0.2, bebasSiku: 1, benda: "kotak", kepala: -0.1 },
  // iot
  solder1: { duduk: 1, ra: [0.35, -1.68], la: [0.3, -1.63], benda: "solder", kepala: 0.3 },
  solder2: { duduk: 1, ra: [0.38, -1.63], la: [0.32, -1.65], benda: "solder", kepala: 0.32 },
  rakit1: { duduk: 1, la: [0.34, -1.73], ra: [0.3, -1.55], kepala: 0.26 },
  rakit2: { duduk: 1, la: [0.3, -1.58], ra: [0.34, -1.75], kepala: 0.26 },
  ukur: { la: [0.25, -1.9], ra: [0.45, -1.3], benda: "multimeter", kepala: 0.24 },
  remot: { la: [0.3, -1.9], ra: [0.3, -1.9], benda: "remot", kepala: -0.35 },
  obeng1: { duduk: 1, ra: [0.35, -1.73], la: [0.3, -1.63], benda: "obeng", kepala: 0.26 },
  obeng2: { duduk: 1, ra: [0.4, -1.63], la: [0.3, -1.63], benda: "obeng", kepala: 0.26 },
  // personal
  sketsa1: { duduk: 1, la: [0.2, -1.7], ra: [0.25, -1.5], benda: "sketchbook", kepala: 0.3 },
  sketsa2: { duduk: 1, la: [0.2, -1.7], ra: [0.3, -1.42], benda: "sketchbook", kepala: 0.32 },
  // gitar: tampak depan tangan kiri di leher gitar setinggi dada (siku turun, lengan bawah naik keluar; leher gitar
  // miring sekitar 25 derajat, lengan kiri memendek karena menjulur ke depan), tangan kanan memetik di
  // lubang suara di pangkuan kanan; tampak samping lengan depan menjulur ke leher gitar. Tampak depan: siku di atas
  // pundak badan gitar, lengan bawah menyilang badan gitar, tangan menyapu senar di lubang suara (gitar1 atas, gitar2 bawah)
  // Tampak samping (la lengan dekat, ra lengan jauh di balik badan; dipetakan di tokoh2d jadi [a0*0.35, -a1*0.9]):
  // lengan dekat = lengan pemetik, lengan atas sedikit ke depan, lengan bawah bersandar di tepi atas badan gitar
  // dan turun ke depan sampai lubang suara; lengan jauh = lengan penekan senar, siku ke depan, tangan naik ke leher.
  // Dulu lengan dekat menjulur lurus ke leher gitar seperti memegang tongkat. Sumber: riset posisi duduk santai
  // (Dummies, Riffhard, ArtistWorks).
  // Pemain biasa (putaran 15): tampak depan dicerminkan dari versi yang dulu disetujui. depanRa = penekan (tangan kiri
  // tokoh, kanan gambar, memendek karena menjulur: majuKanan), depanLa = pemetik.
  // Tampak samping: kedua lengan atas sama, 0,45 rad ke depan (siku di tepi belakang badan gitar), jadi lengan dekat
  // selalu menutupi lengan atas yang jauh, dari sisi mana pun. Peran sama dengan tampak depan, supaya pegas lengan tidak
  // berayun jauh saat gambar berganti arah: ra = penekan, lengan bawah utuh naik ke leher gitar di depan dada (nilai
  // positif dipakai apa adanya); la = pemetik, lengan bawah memendek (silang: menjauh dari kamera menyusuri muka gitar)
  // dan mendatar ke lubang suara. Angka sudah dikurangi tambahan pose diam tampak samping di tokoh2d (la +0,14 +0,2;
  // ra -0,08 +0,1). la[1] sesudah tambahan harus di antara -2,4 dan -1,2.
  gitar1: { duduk: 1, la: [1.146, -1.867], ra: [0.53, 1.63], silang: 1, depanLa: [1.0, -2.4], depanRa: [0.35, 1.9], majuKanan: 0.3, bebasSiku: 1, benda: "gitar", kepala: 0.14 },
  gitar2: { duduk: 1, la: [1.146, -1.567], ra: [0.53, 1.63], silang: 1, depanLa: [1.0, -2.18], depanRa: [0.36, 1.86], majuKanan: 0.3, bebasSiku: 1, benda: "gitar", kepala: 0.18 },
  siram: { la: [0.82, -1.2], ra: [0.18, 0.02], depanRa: [0.82, -1.2], depanLa: [0.18, 0.02], benda: "penyiram", badan: 0.1, kepala: 0.25 },
  merenung: { la: [0.3, -2.0], ra: [0.32, -2.85], kepala: -0.25, silang: 1 },
  // umum
  ikatTali: { jongkok: 1, la: [0.25, -0.2], ra: [0.25, -0.2], kepala: 0.45, badan: 0.2 },
  bersandar: { badan: -0.03, rl: [-0.12, 0.25], ll: [0.08, 0], la: [0.25, -2.05], ra: [0.28, -2.1], silang: 1 },
  bersandarHp: { badan: -0.03, rl: [-0.12, 0.25], ll: [0.08, 0], la: [0.12, -2.25], ra: [0.14, -2.3], benda: "hp", kepala: 0.2 },
  // swafoto: HP terangkat di depan-atas wajah dengan lengan lurus ke arah kamera HP. Tampak depan/belakang lengan
  // kanan terangkat ke kanan atas dan memendek (menjulur), tangan kiri dekat dagu; tampak samping lengan depan menjulur
  // ke depan-atas. Dulu lengan kanan menyamping lurus dan tangan kiri menyilang dada, lengkungnya aneh dari serong.
  // Putaran 15: lengan terangkat ke atas samping, siku sedikit menekuk, HP setinggi mata dan terlihat dari belakang.
  // Lengan tidak dipendekkan (majuKanan 0): versi pendek membuat HP jatuh setinggi dagu dan lengan tampak melengkung turun.
  selfie: { la: [1.9, 0.25], ra: [0.2, 0.05], depanRa: [2.0, 0.5], depanLa: [0.3, -2.6], sisi: 1, bebasSiku: 1, benda: "hpSelfie", kepala: -0.1 },
  // Benda di satu tangan (r15 interaksi): tampak samping tokoh2d selalu menggambar la sebagai lengan dekat dan menaruh
  // benda di tangan itu, sedangkan ra jadi lengan jauh di balik badan. Jadi lengan pemegang ditulis di la (tampak samping)
  // dan depanRa (tampak depan dan belakang). Dulu gelas, roti, HP telepon, pemindai, dan gembor jatuh ke tangan yang
  // menggantung di tampak samping, sementara tangan jauh terangkat ke mulut tanpa benda.
  makan1: { la: [0.3, -2.9], ra: [0.16, 0.02], depanRa: [0.3, -2.9], depanLa: [0.16, 0.02], benda: "roti", kepala: 0.04 },
  makan2: { la: [0.3, -2.2], ra: [0.16, 0.02], depanRa: [0.3, -2.2], depanLa: [0.16, 0.02], benda: "roti", kepala: 0.1 },
  hpTelinga: { la: [0.5, -3.0], ra: [0.16, 0.02], depanRa: [0.5, -3.0], depanLa: [0.16, 0.02], kepala: -0.12, benda: "hpTelinga" },
  minumKopi: { la: [0.25, -3.0], ra: [0.16, 0.02], depanRa: [0.25, -3.0], depanLa: [0.16, 0.02], benda: "gelasKopi", kepala: -0.2 },
  pegangKopi: { la: [0.3, -2.2], ra: [0.16, 0.02], depanRa: [0.3, -2.2], depanLa: [0.16, 0.02], benda: "gelasKopi" },
  // interaksi berdua (tampak samping: la = lengan depan, positif = ke depan ke arah pasangan)
  salam1: { la: [0.76, 0.52], depanLa: [0.3, -1.3], sisi: 1, kepala: 0.04 },
  salam2: { la: [0.8, 0.62], depanLa: [0.34, -1.2], sisi: 1, kepala: 0.04 },
  tos1: { la: [2.3, 0.25], kepala: -0.08 },
  tos2: { la: [1.75, 0.3], kepala: -0.06, badan: 0.04 },
  sodorHp: { la: [0.75, 0.6], depanLa: [0.3, -1.6], sisi: 1, benda: "hp", kepala: 0.12 },
  lihatHpTeman: { badan: 0.08, kepala: 0.18, la: [0.3, -1.4] },
  serahKotak: { la: [0.72, 0.6], ra: [0.66, 0.62], depanLa: [0.26, -1.5], depanRa: [0.26, -1.5], sisi: 1, badan: 0.05, benda: "kotak" },
  terimaKotak: { la: [0.76, 0.56], ra: [0.7, 0.6], depanLa: [0.3, -1.4], depanRa: [0.3, -1.4], sisi: 1, badan: 0.06 },
  // pelukan: condong, lengan depan melingkar ke punggung pasangan, lengan belakang ke bahunya
  peluk1: { la: [1.45, 0.85], ra: [1.6, 0.7], depanLa: [0.7, -1.5], depanRa: [0.7, -1.5], sisi: 1, bebasSiku: 1, badan: 0.16, kepala: 0.12, turun: 3 },
  peluk2: { la: [1.4, 0.9], ra: [1.55, 0.75], depanLa: [0.75, -1.55], depanRa: [0.68, -1.45], sisi: 1, bebasSiku: 1, badan: 0.2, kepala: 0.18, turun: 4 },
  // jangkauan berpasangan: dua tokoh berjarak 0,96 m (galeri), jadi tiap lengan menjulur sekitar 0,48 m dan
  // tangan bertemu di tengah; dulu lengan menjulur 0,57 m sehingga saling tembus
  // tos tinju: kepalan maju setinggi dada
  tinju1: { la: [0.6, 0.7], depanLa: [0.3, -1.55], sisi: 1, kepala: 0.02 },
  tinju2: { la: [0.82, 0.45], depanLa: [0.36, -1.35], sisi: 1, badan: 0.05, kepala: -0.04 },
  // bertukar barang: masing-masing menyodorkan barang, tangan bertemu, lalu memegang barang pasangan
  sodorHadiah: { la: [0.7, 0.6], ra: [0.64, 0.62], depanLa: [0.26, -1.5], depanRa: [0.26, -1.5], sisi: 1, benda: "hadiah" },
  sodorMap: { la: [0.7, 0.6], ra: [0.64, 0.62], depanLa: [0.26, -1.5], depanRa: [0.26, -1.5], sisi: 1, benda: "mapTukar" },
  tanganBertemu: { la: [0.8, 0.5], ra: [0.74, 0.54], depanLa: [0.3, -1.4], depanRa: [0.3, -1.4], sisi: 1, badan: 0.06 },
  pegangHadiah: { la: [0.45, 0.9], ra: [0.4, 0.95], depanLa: [0.22, -1.6], depanRa: [0.22, -1.6], sisi: 1, benda: "hadiah", kepala: 0.12 },
  pegangMap: { la: [0.45, 0.9], ra: [0.4, 0.95], depanLa: [0.22, -1.6], depanRa: [0.22, -1.6], sisi: 1, benda: "mapTukar", kepala: 0.12 },
  // antara swafoto dan cekFoto: lengan yang masih hampir lurus diturunkan dulu ke samping bawah, baru lengan bawah
  // dilipat ke depan dada. Dulu lewat tarikHp (siku tetap di atas bahu, lengan bawah -2,4): lengan bawah berputar keluar
  // lalu menggantung ke bawah sebelum masuk ke wajah, jadi lengan tampak melengkung ke bawah (lembar gerak 4 Des, detik
  // 2,3-2,6). Orang menurunkan tangan dulu, lalu melihat layar.
  turunHp: { la: [1.0, -0.3], ra: [0.16, 0.02], depanRa: [1.0, -0.3], depanLa: [0.16, 0.02], sisi: 1, bebasSiku: 1, benda: "hpSelfie", kepala: 0.05, halus: 1 },
  // menaruh atau mengambil benda di meja dengan satu tangan: badan condong, lengan menjangkau ke depan-bawah. Dipakai
  // skenario saat benda meluncur antara tangan dan meja (taruh/ambil), jadi tangan memang menuju benda.
  taruhMeja: { la: [0.95, 0.25], ra: [0.2, 0.05], depanRa: [0.4, -1.3], depanLa: [0.16, 0.02], majuKanan: 0.25, sisi: 1, badan: 0.06, kepala: 0.22, halus: 1 },
  // mengamati hasil solderan sambil tetap duduk. Dulu solder memakai amati (pose berdiri): teknisi berdiri di dalam
  // kursinya di tengah aktivitas (alat/periksa-tembus.mjs, iot sel 0).
  amatiDuduk: { duduk: 1, badan: 0.07, kepala: 0.1, la: [0.3, -2.0], ra: [0.32, -2.85], silang: 1 },
  // versi duduk untuk pekerja di kursi (kantor, lab): tetap duduk, satu lengan menjangkau lebih jauh dari pose mengetik
  taruhMejaDuduk: { duduk: 1, la: [0.65, -1.1], ra: [0.3, -1.6], depanRa: [0.45, -1.45], depanLa: [0.3, -1.6], majuKanan: 0.2, kepala: 0.22, halus: 1 },
  // sesudah swafoto: HP turun ke depan perut, layar ke wajah. Dulu tangan di bawah dagu dan HP tertutup kepala.
  cekFoto: { la: [0.45, -1.75], ra: [0.16, 0.02], depanRa: [0.45, -1.75], depanLa: [0.16, 0.02], benda: "hp", kepala: 0.18, halus: 1 },
  fotoBerdua: { la: [2.4, -1.4], ra: [0.3, -1.5], depanRa: [2.4, -1.4], depanLa: [0.3, -1.5], benda: "hpSelfie", kepala: -0.12 },
  gayaFoto: { la: [1.0, -2.4], ra: [0.2, -0.3], kepala: 0.12 },
};

// ---- langkah aktivitas: [pose, tahan min, tahan maks, peralihan, raut, mulut] ----
const L = (pose, t0, t1, cepat, raut = "netral", mulut = "diam") => [pose, t0, t1, cepat, raut, mulut];
const aktivitas = {
  seduh: [L("seduh1", 0.8, 1.4, 0.35, "fokus", "datar"), L("seduh2", 0.8, 1.4, 0.4, "fokus", "datar"), L("seduh1", 0.6, 1.0, 0.35, "senang", "senyum")],
  giling: [L("giling1", 0.18, 0.24, 0.12, "netral", "datar"), L("giling2", 0.18, 0.24, 0.12, "netral", "datar"), L("giling1", 0.18, 0.24, 0.12, "netral", "datar"), L("giling2", 0.18, 0.24, 0.12, "netral", "datar"), L("diam", 0.8, 1.4, 0.3, "senang", "senyum")],
  nampan: [L("bawaNampan", 2, 3.5, 0.3, "senang", "senyum"), L("nampanLihat", 1.2, 2, 0.3, "netral", "datar")],
  lapMeja: [L("lap1", 0.3, 0.4, 0.25), L("lap2", 0.3, 0.4, 0.25), L("lap1", 0.3, 0.4, 0.25), L("lap2", 0.3, 0.4, 0.25), L("lapRendah", 0.8, 1.2, 0.3, "lelah", "datar")],
  pel: [L("pel1", 0.45, 0.6, 0.4), L("pel2", 0.45, 0.6, 0.4)],
  fotoMakanan: [L("fotoMakanan", 1.6, 2.6, 0.35, "fokus", "datar"), L("pegangKopi", 1, 1.8, 0.3, "senang", "senyum")],
  nongkrong: [L("dudukMinum", 1.2, 2, 0.3, "senang", "o"), L("dudukHp", 2.5, 4, 0.35, "netral", "datar"), L("dudukSantai", 2, 3.5, 0.4, "senang", "senyum")],
  koding: [L("monitorKetik1", 0.1, 0.22, 0.06, "fokus", "datar"), L("monitorKetik2", 0.1, 0.22, 0.06, "fokus", "datar"), L("monitorKetik1", 0.1, 0.22, 0.06, "fokus", "datar"), L("monitorKetik2", 0.1, 0.22, 0.06, "fokus", "datar"), L("ketikPikir", 1.2, 2.4, 0.3, "bingung", "miring")],
  standup: [L("bicara1", 1, 1.8, 0.25, "senang", "buka"), L("dengar", 1.5, 2.5, 0.3, "netral", "senyum"), L("saku", 1.2, 2, 0.3, "netral", "diam"), L("bicara3", 1, 1.6, 0.25, "fokus", "buka")],
  kanban: [L("tempel1", 0.8, 1.2, 0.3, "fokus", "datar"), L("tempel2", 0.5, 0.8, 0.2, "senang", "senyum"), L("amati", 1.4, 2.2, 0.35, "mikir", "datar")],
  whiteboard: [L("tulis1", 0.16, 0.24, 0.1, "fokus", "datar"), L("tulis2", 0.16, 0.24, 0.1, "fokus", "datar"), L("tulis1", 0.16, 0.24, 0.1, "fokus", "datar"), L("tulis2", 0.16, 0.24, 0.1, "fokus", "datar"), L("jelaskan", 1.4, 2.4, 0.3, "senang", "buka")],
  pairProgramming: [L("monitorTunjuk", 1.2, 2, 0.3, "fokus", "buka"), L("monitorKetik1", 0.2, 0.3, 0.1, "fokus", "datar"), L("monitorKetik2", 0.2, 0.3, 0.1, "fokus", "datar"), L("ketikPikir", 1.2, 2, 0.3, "heran", "o")],
  videoCall: [L("lambaiLaptop", 0.25, 0.3, 0.15, "senang", "lebar"), L("ketik1", 0.25, 0.3, 0.15, "senang", "buka"), L("ketik2", 1.5, 2.5, 0.3, "senang", "buka"), L("ketikPikir", 1.5, 2.5, 0.3, "netral", "senyum")],
  tepukTangan: [L("tepuk1", 0.11, 0.14, 0.07, "senang", "lebar"), L("tepuk2", 0.11, 0.14, 0.07, "senang", "lebar"), L("tepuk1", 0.11, 0.14, 0.07, "senang", "lebar"), L("tepuk2", 0.11, 0.14, 0.07, "senang", "lebar"), L("diam", 1.4, 2.2, 0.3, "senang", "senyum")],
  frustrasi: [L("frustrasi", 1.4, 2.2, 0.3, "kesal", "cemberut"), L("garuk", 1, 1.6, 0.3, "bingung", "miring"), L("pinggang", 1.2, 2, 0.3, "sedih", "datar")],
  operatorKamera: [L("operatorKamera", 2.5, 4, 0.35, "fokus", "datar"), L("amati", 1, 1.8, 0.35, "senang", "senyum")],
  talent: [L("talent1", 0.9, 1.4, 0.22, "senang", "lebar"), L("talent2", 0.7, 1.2, 0.22, "senang", "buka"), L("bicara2", 0.9, 1.4, 0.22, "heran", "o"), L("talent1", 0.8, 1.2, 0.22, "senang", "senyum")],
  reflektor: [L("reflektor", 3, 5, 0.4, "fokus", "datar"), L("reflektor", 2, 3, 0.4, "lelah", "datar")],
  podcast: [L("podcast1", 1, 1.6, 0.25, "senang", "buka"), L("podcast2", 1, 1.6, 0.25, "senang", "lebar"), L("dudukSantai", 1.5, 2.5, 0.3, "netral", "senyum")],
  editVideo: [L("monitorKetik1", 0.25, 0.4, 0.1, "fokus", "datar"), L("monitorKetik2", 0.25, 0.4, 0.1, "fokus", "datar"), L("ketikPikir", 1.5, 2.5, 0.3, "fokus", "datar")],
  fotoProduk: [L("potret", 1.6, 2.6, 0.35, "fokus", "datar"), L("kameraRendah", 1.2, 1.8, 0.35, "mikir", "datar")],
  clapper: [L("clap1", 1.2, 1.8, 0.25, "fokus", "buka"), L("clap2", 0.5, 0.7, 0.05, "senang", "lebar"), L("clapperRendah", 1.5, 2.5, 0.3, "netral", "diam")],
  sutradara: [L("sutradara", 1.2, 2, 0.25, "kesal", "buka"), L("toaTurun", 1.5, 2.5, 0.35, "fokus", "datar"), L("sutradara", 1, 1.5, 0.25, "senang", "lebar")],
  periksaDokumen: [L("periksa1", 2, 3, 0.35, "fokus", "datar"), L("periksa2", 0.5, 0.8, 0.2, "heran", "o"), L("periksa1", 1.5, 2.5, 0.35, "mikir", "datar")],
  stempel: [L("stempelAtas", 0.3, 0.45, 0.15, "fokus", "datar"), L("stempelBawah", 0.15, 0.2, 0.06, "fokus", "datar"), L("stempelAtas", 0.3, 0.45, 0.15, "fokus", "datar"), L("stempelBawah", 0.15, 0.2, 0.06, "senang", "senyum")],
  hitung: [L("hitung1", 0.14, 0.2, 0.08, "fokus", "datar"), L("hitung2", 0.14, 0.2, 0.08, "fokus", "datar"), L("hitung1", 0.14, 0.2, 0.08, "fokus", "datar"), L("ketikPikir", 1, 1.8, 0.3, "bingung", "miring")],
  fotokopi: [L("tekanPrinter", 0.4, 0.6, 0.2, "netral", "datar"), L("saku", 2, 3, 0.35, "bosan", "datar"), L("lihatJam", 1, 1.6, 0.3, "kesal", "cemberut")],
  arsip: [L("raihAtas", 1, 1.6, 0.35, "fokus", "datar"), L("bawaMap", 1.2, 2, 0.35, "netral", "diam"), L("periksa1", 1.5, 2.4, 0.35, "fokus", "datar")],
  rapat: [L("rapatDengar", 2, 3.5, 0.35, "netral", "diam"), L("rapatBicara", 1, 1.8, 0.25, "senang", "buka"), L("rapatDengar", 1.5, 2.5, 0.35, "mikir", "datar")],
  angkatKotak: [L("jongkokRaih", 0.8, 1.2, 0.4, "fokus", "datar"), L("bawaKotak", 2, 3, 0.45, "lelah", "datar")],
  dorongTroli: [L("dorongTroli", 3, 5, 0.4, "netral", "datar")],
  scanBarcode: [L("scan", 0.9, 1.3, 0.25, "fokus", "datar"), L("scan", 0.9, 1.3, 0.25, "senang", "senyum"), L("checklist1", 1.2, 1.8, 0.3, "fokus", "datar")],
  checklist: [L("checklist1", 1.4, 2.2, 0.3, "fokus", "datar"), L("checklist2", 1.2, 2, 0.3, "mikir", "datar")],
  kemudiForklift: [L("kemudi1", 1.5, 2.5, 0.35, "fokus", "datar"), L("kemudi2", 0.6, 1.0, 0.3, "fokus", "datar"), L("kemudi1", 1.2, 2, 0.35, "netral", "diam"), L("kemudiToleh", 0.8, 1.2, 0.3, "fokus", "datar")],
  sapu: [L("sapu1", 0.35, 0.5, 0.3), L("sapu2", 0.35, 0.5, 0.3)],
  tataRak: [L("jongkokRaih", 0.7, 1, 0.4, "fokus", "datar"), L("bawaKotak", 0.8, 1.2, 0.4, "fokus", "datar"), L("taruhRak", 0.8, 1.2, 0.4, "fokus", "datar"), L("diam", 0.8, 1.4, 0.35, "senang", "senyum")],
  solder: [L("solder1", 0.4, 0.7, 0.2, "fokus", "datar"), L("solder2", 0.4, 0.7, 0.2, "fokus", "datar"), L("amatiDudukSolder", 1, 1.6, 0.35, "mikir", "datar")],
  rakitRobot: [L("rakit1", 0.4, 0.7, 0.2, "fokus", "datar"), L("rakit2", 0.4, 0.7, 0.2, "fokus", "datar"), L("dudukSantai", 1, 1.6, 0.35, "senang", "senyum")],
  ukurMultimeter: [L("ukur", 1.8, 2.8, 0.35, "fokus", "datar"), L("ukur", 1, 1.6, 0.35, "heran", "o")],
  terbangkanDrone: [L("remot", 2.5, 4, 0.35, "fokus", "datar"), L("remot", 1.5, 2.5, 0.35, "senang", "lebar")],
  obeng: [L("obeng1", 0.25, 0.35, 0.15, "fokus", "datar"), L("obeng2", 0.25, 0.35, 0.15, "fokus", "datar")],
  sketsa: [L("sketsa1", 0.3, 0.5, 0.15, "fokus", "datar"), L("sketsa2", 0.3, 0.5, 0.15, "fokus", "datar"), L("sketsa1", 1.2, 2, 0.3, "senang", "senyum")],
  gitar: [L("gitar1", 0.22, 0.3, 0.1, "senang", "senyum"), L("gitar2", 0.22, 0.3, 0.1, "senang", "buka"), L("gitar1", 0.22, 0.3, 0.1, "senang", "o"), L("gitar2", 0.22, 0.3, 0.1, "senang", "buka")],
  siramTanaman: [L("siram", 2, 3, 0.35, "senang", "senyum"), L("penyiramRendah", 1, 1.6, 0.35, "senang", "diam")],
  merenung: [L("merenung", 3, 5, 0.5, "mikir", "datar"), L("saku", 2, 3, 0.45, "netral", "diam")],
  ikatTali: [L("ikatTali", 2.5, 3.5, 0.45, "fokus", "datar"), L("diam", 1.2, 2, 0.45, "senang", "senyum")],
  bersandar: [L("bersandar", 3, 5, 0.45, "bosan", "datar"), L("bersandarHp", 3, 5, 0.4, "netral", "datar")],
  // sesudah swafoto, HP diturunkan ke dada untuk melihat hasilnya; dulu langsung ke diam, lengan terayun mendatar satu bingkai
  taruhMeja: [L("taruhMeja", 1, 1, 0.3, "fokus", "datar")],
  taruhMejaDuduk: [L("taruhMejaDuduk", 1, 1, 0.3, "fokus", "datar")],
  taruhRak: [L("taruhRak", 1, 1, 0.35, "fokus", "datar")], // skenario gudang: kotak meluncur ke slot rak selama lengan menjulur
  selfie: [L("selfie", 1.2, 2, 0.3, "senang", "lebar"), L("turunHp", 0.15, 0.2, 0.4, "senang", "senyum"), L("cekFoto", 1.0, 1.6, 0.45, "senang", "senyum"), L("hpRendah", 0.8, 1.4, 0.35, "senang", "senyum")],
  makan: [L("makan1", 0.5, 0.7, 0.25, "senang", "o"), L("makan2", 1, 1.6, 0.25, "senang", "senyum")],
  ngopi: [L("minumKopi", 0.8, 1.2, 0.3, "senang", "o"), L("pegangKopi", 2, 3, 0.3, "senang", "senyum")],
  menunggu: [L("lihatJam", 1.2, 2, 0.3, "bosan", "cemberut"), L("saku", 2, 3, 0.35, "bosan", "datar"), L("lipat", 2, 3, 0.35, "kesal", "datar")],
  salamanA: [L("salam1", 0.13, 0.16, 0.1, "senang", "lebar"), L("salam2", 0.13, 0.16, 0.1, "senang", "lebar"), L("salam1", 0.13, 0.16, 0.1, "senang", "lebar"), L("salam2", 0.13, 0.16, 0.1, "senang", "lebar"), L("bicara1", 1.5, 2.5, 0.3, "senang", "buka")],
  tosA: [L("tos1", 0.5, 0.6, 0.25, "senang", "lebar"), L("tos2", 0.2, 0.25, 0.05, "senang", "lebar"), L("diam", 1.5, 2.5, 0.35, "senang", "senyum")],
  tunjukkanHp: [L("sodorHp", 2, 3, 0.35, "senang", "buka")],
  lihatHp: [L("lihatHpTeman", 2, 3, 0.35, "heran", "o"), L("tertawa", 0.8, 1.2, 0.2, "senang", "lebar")],
  serahKotak: [L("serahKotak", 2, 3, 0.4, "senang", "senyum"), L("diam", 1, 1.5, 0.35, "senang", "senyum")],
  terimaKotak: [L("terimaKotak", 2, 3, 0.4, "senang", "buka"), L("diam", 1, 1.5, 0.35, "senang", "senyum")],
  fotoBerdua: [L("fotoBerdua", 1.5, 2.5, 0.3, "senang", "lebar")],
  gayaFoto: [L("gayaFoto", 1.5, 2.5, 0.3, "senang", "lebar")],
  // aktivitas berpasangan berjalan di jam bersama (serempak): tahan maks diabaikan, tahan min = lama langkah
  pelukan: [L("diam", 0.8, 0.8, 0.3, "senang", "lebar"), L("peluk1", 0.9, 0.9, 0.35, "senang", "senyum"), L("peluk2", 0.8, 0.8, 0.3, "senang", "senyum"), L("peluk1", 0.8, 0.8, 0.3, "senang", "senyum"), L("diam", 1.4, 1.4, 0.35, "senang", "lebar")],
  tosTinju: [L("diam", 0.9, 0.9, 0.3, "senang", "senyum"), L("tinju1", 0.35, 0.35, 0.2, "fokus", "senyum"), L("tinju2", 0.4, 0.4, 0.06, "senang", "lebar"), L("diam", 1.4, 1.4, 0.3, "senang", "lebar")],
  tukarA: [L("sodorHadiah", 1.4, 1.4, 0.35, "senang", "buka"), L("tanganBertemu", 0.5, 0.5, 0.2, "senang", "senyum"), L("pegangMap", 1.6, 1.6, 0.3, "senang", "senyum"), L("diam", 0.8, 0.8, 0.3, "senang", "senyum")],
  tukarB: [L("sodorMap", 1.4, 1.4, 0.35, "senang", "senyum"), L("tanganBertemu", 0.5, 0.5, 0.2, "senang", "senyum"), L("pegangHadiah", 1.6, 1.6, 0.3, "kaget", "o"), L("diam", 0.8, 0.8, 0.3, "senang", "lebar")],
  beriHadiah: [L("sodorHadiah", 1.6, 1.6, 0.35, "senang", "buka"), L("tanganBertemu", 0.6, 0.6, 0.2, "senang", "senyum"), L("diam", 1.8, 1.8, 0.3, "senang", "lebar")],
  terimaHadiah: [L("diam", 1.0, 1.0, 0.3, "kaget", "o"), L("terimaKotak", 0.6, 0.6, 0.3, "senang", "buka"), L("tanganBertemu", 0.6, 0.6, 0.2, "senang", "senyum"), L("pegangHadiah", 1.8, 1.8, 0.3, "senang", "lebar")],
  salaman: [L("diam", 0.7, 0.7, 0.3, "senang", "senyum"), L("salam1", 0.15, 0.15, 0.2, "senang", "lebar"), L("salam2", 0.15, 0.15, 0.08, "senang", "lebar"), L("salam1", 0.15, 0.15, 0.08, "senang", "lebar"), L("salam2", 0.15, 0.15, 0.08, "senang", "lebar"), L("salam1", 0.4, 0.4, 0.1, "senang", "buka"), L("bicara1", 1.6, 1.6, 0.3, "senang", "buka")],
  tertawaBersama: [L("tertawa", 0.8, 1.2, 0.2, "senang", "lebar"), L("bicara2", 1, 1.6, 0.25, "senang", "buka"), L("dengar", 1, 1.6, 0.3, "senang", "senyum")],
};
// urutan yang tidak boleh dilompati: tanpa turunHp lengan turun dari atas kepala lewat bentuk L; tanpa swafoto HP
// ditarik dari pose diam. Aktivitas lain tetap sesekali melompati satu langkah supaya dua orang tidak seirama.
aktivitas.selfie.urut = 1;
aktivitas.talent.kilau = "cincin"; // menghadap ring light: catchlight berbentuk cincin di pupil (tokoh2d pantul)
benda.gitar.tanganDiAtas = true;
benda.hpSelfie.lenganAtasBelakang = 0.42; // tampak belakang: lengan bawah swafoto di samping kepala (lihat tokoh2d)
benda.gitar.lenganBawahDiAtas = 0.5; // lengan bawah pemetik bersandar di atas badan gitar, dari siku sampai tangan
benda.gitar.lenganSampingDiAtas = 0; // tampak samping: seluruh lengan pemetik bersandar di atas tepi badan gitar
// Seragam kerja menurut aktivitas: gudang memakai helm, rompi reflektif, sepatu safety (Permenaker 8/2010 tentang APD;
// warna helm mengikuti praktik umum: kuning pekerja, putih pengawas); lab elektronika memakai jas lab dan gelang ESD.
const GUDANG = ["angkatKotak", "dorongTroli", "scanBarcode", "checklist", "tataRak", "operasi", "kemudiForklift", "sapu"];
const seragam = Object.fromEntries([...GUDANG.map((a) => [a, "gudang"]), ...["solder", "rakitRobot", "obeng", "ukurMultimeter"].map((a) => [a, "lab"]), ["checklist", "gudangPengawas"]]);
daftar({ pose, aktivitas, benda, serempak: ["pelukan", "tosTinju", "tukarA", "tukarB", "beriHadiah", "terimaHadiah", "salaman"], seragam });

