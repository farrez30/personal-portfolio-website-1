// Lalu lintas, lampu lalu lintas, pejalan kaki, dan drone kurir kota babak ramai sebagai data tanpa three.js
// (tes: tests/stasiun-kota-lalin.test.mjs). docs/look-dev/kota-hidup.md memuat riset dan angkanya.
//
// Lampu bersiklus 36 detik per persimpangan (fase tiap persimpangan bergeser): sumbu x hijau 14 s, kuning 2 s;
// sumbu z hijau 14 s sesudah merah semua 2 s. Kendaraan dan pejalan kaki disimulasikan SEKALI saat kota dibangun
// (model pengemudi cerdas, IDM, dengan garis henti di tiap lampu) dan hasilnya jadi tabel posisi per 0,5 detik,
// jadi tiap bingkai hanya membaca tabel, dan jumlah kendaraan yang menunggu di lampu merah ikut aturan lampu
// yang sama dengan yang digambar. Tabel berulang tiap DURASI detik (10 menit); sambungannya disembunyikan oleh skalaBatasTabel.
import { hash } from "./kotaGeo.js";
import { KELAS, TINGGI_LANTAI } from "./kotaTata.js";

export const SIKLUS = 36;
export const DURASI = 600;
const DT = 0.5;
const SIMPAN = 1; // satu sampel tabel tiap SIMPAN langkah
export const DT_TABEL = DT * SIMPAN;

const mod = (a, n) => ((a % n) + n) % n;

/** 0 hijau, 1 kuning, 2 merah untuk kendaraan yang berjalan di sumbu `sumbu` ("x" atau "z"). */
export function faseLampu(offset, t, sumbu) {
  const u = mod(t + offset, SIKLUS);
  if (sumbu === "x") return u < 14 ? 0 : u < 16 ? 1 : 2;
  return u < 18 ? 2 : u < 32 ? 0 : u < 34 ? 1 : 2;
}
/** Pejalan boleh MULAI menyeberang jalan yang kendaraannya berjalan di `sumbu`: tiga detik pertama fase merahnya, supaya
 *  jalan 16 m (sekitar 14 detik) sudah kosong sebelum kendaraan hijau lagi. Yang tiba sesudahnya menunggu satu siklus. */
export function bolehSeberang(offset, t, sumbu) {
  const u = mod(t + offset, SIKLUS);
  return sumbu === "x" ? u >= 18.5 && u < 21 : u >= 0.5 && u < 3.2;
}

// ---- Jenis kendaraan -----------------------------------------------------------------------------
// Skala relatif terhadap MOBIL.ukuran (panjang, tinggi, lebar) di kota.js; bobot = peluang.
export const JENIS = [
  { nama: "hatchback", s: [1, 1, 1], bobot: 0.3 },
  { nama: "suv", s: [1.05, 1.28, 1.1], bobot: 0.17 },
  { nama: "van", s: [1.25, 1.6, 1.12], bobot: 0.1 },
  { nama: "truk", s: [1.7, 1.85, 1.15], bobot: 0.08 },
  { nama: "bus", s: [2.1, 2.0, 1.2], bobot: 0.15 },
  { nama: "taksi", s: [1, 1.02, 1.02], bobot: 0.12, warna: 0xf5c518 },
  { nama: "ambulans", s: [1.3, 1.5, 1.12], bobot: 0.04, warna: 0xfffaf0 },
  { nama: "motor", s: [0.5, 0.62, 0.34], bobot: 0.08 },
];
export const WARNA_BUS = [0xf6c76b, 0xcdb8e8];
const jenisDari = (u) => {
  let a = 0;
  for (let i = 0; i < JENIS.length; i++) if (u < (a += JENIS[i].bobot)) return i;
  return 0;
};

// ---- Lintasan -----------------------------------------------------------------------------------
const cari = (tabel, nilai) => {
  let [a, b] = [0, tabel.length - 1];
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (tabel[m] <= nilai) a = m;
    else b = m;
  }
  return a;
};
/** Titik di lintasan tertutup {titik, kum, panjang} pada panjang busur s: [x, z, sudut y]. */
export function titikDiTrek(trek, s) {
  const w = mod(s, trek.panjang);
  const i = cari(trek.kum, w);
  const [a, b] = [trek.titik[i], trek.titik[i + 1]];
  const u = (w - trek.kum[i]) / (trek.kum[i + 1] - trek.kum[i] || 1);
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, -Math.atan2(b[1] - a[1], b[0] - a[0])];
}
const dariTitik = (titik) => {
  const kum = [0];
  for (let k = 0; k + 1 < titik.length; k++) kum.push(kum[k] + Math.hypot(titik[k + 1][0] - titik[k][0], titik[k + 1][1] - titik[k][1]));
  return { titik, kum, panjang: kum.at(-1) };
};

// ---- Garis henti lingkaran mobil -------------------------------------------------------------------
// Tiap lingkaran (kotaTata buatLoop) lewat persimpangan di sisinya; garis henti 1,5 m sebelum tepi jalan yang diseberangi.
// Fungsi mengembalikan [{ s, simp, sumbu }] urut s.
export function gerbangLoop(loop, simpangan) {
  const { xa, xb, za, zb, l, rc } = loop.rect;
  const peta = new Map(simpangan.map((p) => [`${p.x},${p.z}`, p]));
  const xs = [...new Set(simpangan.map((p) => p.x))].sort((p, q) => p - q);
  const zs = [...new Set(simpangan.map((p) => p.z))].sort((p, q) => p - q);
  const [x0, x1, z0, z1] = [xa + l, xb - l, za + l, zb - l];
  const k = loop.kum;
  const jepit = (v, a, b) => Math.min(Math.max(v, a), b);
  const g = [];
  const tambah = (s, p, sumbu) => g.push({ s, simp: p, sumbu });
  for (const xg of xs) {
    if (xg > xa && xg <= xb) {
      const p = peta.get(`${xg},${za}`);
      if (p) tambah(jepit(k[35] + (xg - p.wz / 2 - 1.5 - (x0 + rc)), k[35], k[36]), p, "x");
    }
    if (xg >= xa && xg < xb) {
      const p = peta.get(`${xg},${zb}`);
      if (p) tambah(jepit(k[17] + (x1 - rc - (xg + p.wz / 2 + 1.5)), k[17], k[18]), p, "x");
    }
  }
  for (const zg of zs) {
    if (zg > za && zg <= zb) {
      const p = peta.get(`${xb},${zg}`);
      if (p) tambah(jepit(k[8] + (zg - p.wx / 2 - 1.5 - (z0 + rc)), k[8], k[9]), p, "z");
    }
    if (zg >= za && zg < zb) {
      const p = peta.get(`${xa},${zg}`);
      if (p) tambah(jepit(k[26] + (z1 - rc - (zg + p.wx / 2 + 1.5)), k[26], k[27]), p, "z");
    }
  }
  return g.sort((p, q) => p.s - q.s);
}

function idm(v, v0, jarak, vLawan, a, b, T, s0) {
  const sBintang = s0 + Math.max(0, v * T + (v * (v - vLawan)) / (2 * Math.sqrt(a * b)));
  const r = sBintang / Math.max(0.3, jarak);
  return a * (1 - (v / v0) ** 4 - r * r);
}

// ---- Simulasi satu lintasan tertutup ------------------------------------------------------------------
// agen: { s, len, v0, bus? } diurut menaik menurut s. gerbang: [{ s, status(t, agen) -> 0 | 1 | 2, halte? }].
// Hasil: Float32Array agen x sampel berisi panjang busur TAK dibungkus (naik terus; titikDiTrek membungkusnya).
export function jalankan({ panjang, gerbang, batas = () => 1, agen, a = 2.2, b = 3, T = 1.1, s0 = 3, pra = 60 }) {
  const n = agen.length;
  const G = gerbang.length;
  const K = Math.floor(DURASI / DT_TABEL);
  const hasil = new Float32Array(n * K);
  const s = Float64Array.from(agen, (x) => x.s);
  const v = Float64Array.from(agen, (x) => x.v0 * 0.7);
  const sBaru = new Float64Array(n);
  const layani = agen.map(() => new Map());
  const henti = new Float64Array(n).fill(-1);
  // penunjuk gerbang berikutnya per agen: nomor gerbang tak dibungkus (m % G = gerbang, m / G = putaran)
  const posG = (m) => gerbang[m % G].s + Math.floor(m / G) * panjang;
  const gp = new Int32Array(n);
  for (let i = 0; G && i < n; i++) {
    const depan = s[i] + agen[i].len / 2;
    let m = Math.floor(depan / panjang) * G;
    while (posG(m) < depan - 0.3) m++;
    gp[i] = m;
  }
  const langkah = Math.round((DURASI + pra) / DT);
  for (let step = 0; step < langkah; step++) {
    const t = step * DT - pra;
    for (let i = 0; i < n; i++) {
      const ag = agen[i];
      const v0 = ag.v0 * batas(mod(s[i], panjang));
      let acc = a * (1 - (v[i] / v0) ** 4);
      if (n > 1) {
        const j = (i + 1) % n;
        const jarak = mod(s[j] - s[i], panjang) - (ag.len + agen[j].len) / 2;
        acc = Math.min(acc, idm(v[i], v0, jarak, v[j], a, b, T, s0));
      }
      if (G) {
        const depan = s[i] + ag.len / 2;
        while (posG(gp[i]) < depan - 0.3) gp[i]++;
        for (let m = gp[i]; m < gp[i] + 3; m++) {
          const gb = gerbang[m % G];
          const d = posG(m) - depan;
          if (d > 90) break;
          let st;
          if (gb.halte) {
            if (!ag.bus) continue;
            const putaran = Math.floor(m / G);
            if (layani[i].get(m % G) === putaran) continue;
            if (d < 4.5 && v[i] < 0.3) {
              if (henti[i] < 0) henti[i] = t;
              if (t - henti[i] > 6) {
                layani[i].set(m % G, putaran);
                henti[i] = -1;
                continue;
              }
            }
            st = 2;
          } else st = gb.status(t, ag);
          if (st === 0) continue;
          const rem = (v[i] * v[i]) / (2 * (st === 2 ? 6 : 3.5));
          if ((st === 2 && !(d < 8 && rem > d)) || (st === 1 && rem <= d)) acc = Math.min(acc, idm(v[i], v0, d, 0, a, b, T, s0));
          break;
        }
      }
      v[i] = Math.max(0, v[i] + acc * DT);
      sBaru[i] = s[i] + v[i] * DT;
    }
    s.set(sBaru);
    if (t >= -1e-9 && step % SIMPAN === 0) {
      const k = Math.round(t / DT_TABEL);
      if (k < K) for (let i = 0; i < n; i++) hasil[i * K + k] = s[i];
    }
  }
  return { tabel: hasil, K };
}

/** Kendaraan dan pejalan melompat ke awal tiap DURASI (keadaan akhir simulasi tidak sama dengan keadaan awalnya), jadi
 *  mereka mengecil ke nol PUDAR detik sebelum dan sesudah sambungan; pemakai mengalikan skala instance dengan nilai ini (0..1). */
const PUDAR = 1;
export function skalaBatasTabel(t) {
  const d = Math.min(1, Math.min(mod(t, DURASI), DURASI - mod(t, DURASI)) / PUDAR);
  return d * d * (3 - 2 * d);
}

/** Panjang busur agen i pada waktu t dari tabel hasil jalankan (interpolasi, berulang tiap DURASI). */
export function sampel({ tabel, K }, i, t) {
  const u = (mod(t, DURASI) / DT_TABEL);
  const k = Math.min(K - 2, Math.floor(u));
  const f = u - k;
  return tabel[i * K + k] * (1 - f) + tabel[i * K + k + 1] * f;
}

// ---- Seluruh lalu lintas -----------------------------------------------------------------------------
// Lingkaran mobil memuat kendaraan sebanding panjangnya, lebih padat di dekat kampus; satu bus per lingkaran
// berhenti 6 detik di halte lingkaran itu. Hasil memakai cache.
export const JUMLAH = { mobil: 150, jalan: 160, taman: 60 };
let cache = null;
export function susunLalin(tata) {
  if (cache?.tata === tata) return cache;
  const loops = tata.loop;
  const bobot = loops.map((l) => {
    const [cx, cz] = [(l.rect.xa + l.rect.xb) / 2, (l.rect.za + l.rect.zb) / 2];
    return l.panjang * (1 + 1.5 * Math.exp(-Math.hypot(cx, cz) / 320));
  });
  const jumlah = bobot.map((w) => Math.max(3, Math.round((w / bobot.reduce((a, c) => a + c, 0)) * JUMLAH.mobil)));
  // sesuaikan agar total persis JUMLAH.mobil: kurangi dari lingkaran paling padat
  let selisih = jumlah.reduce((a, c) => a + c, 0) - JUMLAH.mobil;
  for (let g = 0; selisih !== 0 && g < 1000; g++) {
    const idx = selisih > 0 ? jumlah.indexOf(Math.max(...jumlah)) : jumlah.indexOf(Math.min(...jumlah));
    jumlah[idx] += selisih > 0 ? -1 : 1;
    selisih += selisih > 0 ? -1 : 1;
  }
  const kendaraan = [];
  const hasilLoop = loops.map((loop, li) => {
    const gerbangLampu = gerbangLoop(loop, tata.simpangan).map((g) => ({ s: g.s, status: (t) => faseLampu(g.simp.offset, t, g.sumbu) }));
    // halte di tengah ruas terpanjang antara dua garis henti
    const urut = gerbangLampu.map((g) => g.s);
    let [terbaik, sHalte] = [-1, 0];
    for (let k = 0; k < urut.length; k++) {
      const sa = urut[k];
      const sb = k + 1 < urut.length ? urut[k + 1] : urut[0] + loop.panjang;
      if (sb - sa > terbaik) [terbaik, sHalte] = [sb - sa, (sa + sb) / 2];
    }
    const gerbang = [...gerbangLampu, ...(urut.length && terbaik > 90 ? [{ s: mod(sHalte, loop.panjang), halte: true }] : [])].sort((p, q) => p.s - q.s);
    const n = jumlah[li];
    const agen = Array.from({ length: n }, (_, k) => {
      const id = li * 1000 + k;
      let jenis = jenisDari(hash(id, 61));
      // bus hanya satu per lingkaran supaya haltenya terlayani bergiliran
      if (jenis === 4 && k !== 0) jenis = 0;
      if (k === 0 && n >= 5) jenis = 4;
      const panjangKend = 7.5 * JENIS[jenis].s[0];
      return { s: ((k + 0.5 * hash(id, 5)) / n) * loop.panjang, len: panjangKend, v0: (jenis === 4 ? 11 : 13 + 5 * hash(id, 62)), bus: jenis === 4, jenis, id };
    });
    agen.sort((p, q) => p.s - q.s);
    const batas = (sw) => {
      let lambat = 0;
      for (const c of loop.sTikung) lambat = Math.max(lambat, Math.max(0, 1 - Math.min(Math.abs(sw - c), loop.panjang - Math.abs(sw - c)) / 20));
      return 1 - 0.55 * lambat;
    };
    const sim = jalankan({ panjang: loop.panjang, gerbang, batas, agen });
    return { agen, sim, loop, halteS: gerbang.find((g) => g.halte)?.s ?? null };
  });
  // daftar kendaraan berselang-seling antar-lingkaran: j kecil sudah tersebar di seluruh kota
  let sisa = true;
  for (let r = 0; sisa; r++) {
    sisa = false;
    hasilLoop.forEach((h, li) => {
      if (r < h.agen.length) {
        sisa = true;
        const ag = h.agen[r];
        kendaraan.push({ loop: li, idx: r, jenis: ag.jenis, bus: ag.bus, len: ag.len, id: ag.id });
      }
    });
  }
  cache = { tata, kendaraan, hasilLoop };
  return cache;
}

export function posisiKendaraan(lalin, j, t) {
  const kd = lalin.kendaraan[j];
  const h = lalin.hasilLoop[kd.loop];
  const s = sampel(h.sim, kd.idx, t);
  const [x, z, ry] = titikDiTrek(h.loop, s);
  return { x, z, ry };
}

// ---- Pejalan kaki ------------------------------------------------------------------------------------
// Dua jenis lintasan: (1) cincin menyeberangi keempat zebra sebuah persimpangan berjalan kecil (jalan 16 m ke bawah, bukan arteri)
// dengan gerbang yang menunggu lampu pejalan; (2) cincin di trotoar sekeliling blok tanpa gerbang.
// Trotoar tunggu: sudut cincin sejauh ini dari tepi jalan, cukup untuk antrean empat orang sebelum zebra.
export const TEPI_ORANG = 4.4;
export const WARNA_ORANG = [0xf2b8a0, 0xcdb8e8, 0xa9c4ec, 0xb9dcb0, 0xf6c76b, 0xfffaf0, 0xe6cfae];
let cacheOrang = null;
export function susunOrang(tata, hp = false) {
  if (cacheOrang?.tata === tata && cacheOrang.hp === hp) return cacheOrang;
  const lintasan = [];
  const pusat = [-30, -20];
  // cincin persimpangan
  const calon = tata.simpangan
    .filter((p) => !p.diag && p.wx <= KELAS.K.lebar && p.wz <= KELAS.K.lebar && p.lengan.barat && p.lengan.timur && p.lengan.utara && p.lengan.selatan)
    .map((p) => ({ p, d: Math.hypot(p.x - pusat[0], p.z - pusat[1]) }))
    .sort((a, c) => a.d - c.d)
    .slice(0, hp ? 6 : 12);
  for (const { p } of calon) {
    for (const arah of [1, -1]) {
      const [hx, hz] = [p.wz / 2 + TEPI_ORANG + (arah > 0 ? 0 : 0.9), p.wx / 2 + TEPI_ORANG + (arah > 0 ? 0 : 0.9)];
      // sudut berurutan searah jarum jam (arah 1) atau sebaliknya
      const sudut = arah > 0 ? [[p.x - hx, p.z - hz], [p.x + hx, p.z - hz], [p.x + hx, p.z + hz], [p.x - hx, p.z + hz]] : [[p.x - hx, p.z - hz], [p.x - hx, p.z + hz], [p.x + hx, p.z + hz], [p.x + hx, p.z - hz]];
      const titik = [...sudut, sudut[0]];
      const trek = dariTitik(titik);
      // sisi 0..3: arah 1: atas (menyeberangi jalan sumbu z), kanan (sumbu x), bawah (z), kiri (x). arah -1: kiri(x), bawah(z), kanan(x), atas(z)
      const sumbuSisi = arah > 0 ? ["z", "x", "z", "x"] : ["x", "z", "x", "z"];
      const gerbang = sumbuSisi.map((sb, k) => ({ s: trek.kum[k] + TEPI_ORANG - 0.4, status: (t) => (bolehSeberang(p.offset, t, sb) ? 0 : 2) }));
      lintasan.push({ trek, gerbang, n: hp ? 3 : 4, tipe: "simpang", id: p.i * 100 + p.j + (arah > 0 ? 0 : 50) });
    }
  }
  // cincin trotoar blok dekat kampus (tepi dalam trotoar 1,0 m dari tepi blok)
  const blok = tata.blok.filter((b) => b.jenis === "blok" || b.jenis === "taman");
  blok
    .map((b) => ({ b, d: Math.hypot((b.x0 + b.x1) / 2 - pusat[0], (b.z0 + b.z1) / 2 - pusat[1]) }))
    .sort((a, c) => a.d - c.d)
    .slice(0, hp ? 5 : 10)
    .forEach(({ b }, k) => {
      const m = 1;
      const titik = [[b.x0 + m, b.z0 + m], [b.x1 - m, b.z0 + m], [b.x1 - m, b.z1 - m], [b.x0 + m, b.z1 - m]];
      lintasan.push({ trek: dariTitik([...(k % 2 ? titik : [...titik].reverse()), (k % 2 ? titik : [...titik].reverse())[0]]), gerbang: [], n: hp ? 6 : 10, tipe: "blok", id: 9000 + k });
    });
  const orang = [];
  const hasil = lintasan.map((ls, li) => {
    const agen = Array.from({ length: ls.n }, (_, k) => ({ s: ((k + 0.5 * hash(ls.id, k)) / ls.n) * ls.trek.panjang, len: 1.2, v0: 1.9 + 0.5 * hash(ls.id, k + 20), bus: false }));
    agen.sort((p, q) => p.s - q.s);
    const sim = jalankan({ panjang: ls.trek.panjang, gerbang: ls.gerbang, agen, a: 1.2, b: 2, T: 0.6, s0: 0.5, pra: 30 });
    agen.forEach((_, i) => orang.push({ lintasan: li, idx: i, warna: WARNA_ORANG[Math.floor(hash(ls.id * 7 + i, 3) * WARNA_ORANG.length)], tinggi: 0.92 + 0.16 * hash(ls.id * 7 + i, 4) }));
    return { ...ls, sim };
  });
  cacheOrang = { tata, hp, orang, lintasan: hasil };
  return cacheOrang;
}
export function posisiOrang(ow, j, t) {
  const o = ow.orang[j];
  const ls = ow.lintasan[o.lintasan];
  const s = sampel(ls.sim, o.idx, t);
  const [x, z, ry] = titikDiTrek(ls.trek, s);
  const [x2, z2] = titikDiTrek(ls.trek, s + 0.6);
  const bergerak = Math.hypot(x2 - x, z2 - z) > 0.3 && sampel(ls.sim, o.idx, t + DT_TABEL) - s > 0.02;
  // di cincin persimpangan tiap sisi adalah zebra: di luar TEPI_ORANG dari sudutnya pejalan sudah turun ke aspal (0,5 m peralihan)
  let turun = 0;
  if (ls.tipe === "simpang") {
    const w = mod(s, ls.trek.panjang);
    const k = cari(ls.trek.kum, w);
    const dUjung = Math.min(w - ls.trek.kum[k], ls.trek.kum[k + 1] - w);
    turun = Math.min(1, Math.max(0, (dUjung - TEPI_ORANG) / 0.5));
  }
  return { x, z, ry, bergerak, turun };
}

// ---- Lampu lalu lintas (kepala sinyal) ---------------------------------------------------------------------
// Satu tiang di tiap sudut persimpangan, kepalanya menghadap kendaraan yang datang dari sisinya. Mengembalikan
// [{ simp, sumbu, tiang: [x, z], hadap: [dx, dz] }]; simp dibaca fasenya lewat faseLampu(simp.offset, t, sumbu).
export function susunKepala(tata) {
  const hasil = [];
  for (const p of tata.simpangan) {
    if (p.diag) continue;
    const [ax, az] = [p.wz / 2 + 0.9, p.wx / 2 + 0.9];
    // dari barat bergerak +x: tiang di sudut barat-daya, menghadap -x; dari utara bergerak +z: barat-laut, menghadap -z;
    // dari timur bergerak -x: timur-laut, menghadap +x; dari selatan bergerak -z: tenggara, menghadap +z
    const sisi = [
      ["x", [p.x - ax, p.z + az], [-1, 0], p.lengan.barat],
      ["z", [p.x - ax, p.z - az], [0, -1], p.lengan.utara],
      ["x", [p.x + ax, p.z - az], [1, 0], p.lengan.timur],
      ["z", [p.x + ax, p.z + az], [0, 1], p.lengan.selatan],
    ];
    for (const [sumbu, tiang, hadap, ada] of sisi) if (ada) hasil.push({ simp: p, sumbu, tiang, hadap });
  }
  return hasil;
}

// ---- Drone kurir --------------------------------------------------------------------------------------
// Bolak-balik antara dua atap gedung dekat kampus dengan paket tergantung; berhenti 1,5 detik di tiap atap.
export function susunDrone(tata, jumlah) {
  const tinggi = tata.bangunan
    .filter((b) => b.badan >= 16)
    .map((b) => ({ x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, y: b.badan + (b.mahkota || 0), d: Math.hypot((b.x0 + b.x1) / 2 + 20, (b.z0 + b.z1) / 2 + 10) }))
    .filter((b) => b.d < 260)
    .sort((a, c) => a.d - c.d);
  return Array.from({ length: jumlah }, (_, i) => {
    const a = tinggi[Math.floor(hash(i, 81) * tinggi.length)];
    let b = tinggi[Math.floor(hash(i, 82) * tinggi.length)];
    if (b === a) b = tinggi[(tinggi.indexOf(a) + 7) % tinggi.length];
    const jarak = Math.hypot(b.x - a.x, b.z - a.z);
    const naik = 12 + 8 * hash(i, 83);
    return { a, b, jarak, tinggiTerbang: Math.max(a.y, b.y) + naik, kec: 9 + 3 * hash(i, 84), fase: hash(i, 85) };
  });
}
export function posisiDrone(r, t, TANAH) {
  const tempuh = r.jarak / r.kec;
  const siklus = 2 * (tempuh + 1.5);
  const u = mod(t + r.fase * siklus, siklus);
  const balik = u >= tempuh + 1.5;
  const w = balik ? u - tempuh - 1.5 : u;
  const f = Math.min(1, w / tempuh);
  const e = f * f * (3 - 2 * f);
  const [dari, ke] = balik ? [r.b, r.a] : [r.a, r.b];
  const lantai = dari.y + (ke.y - dari.y) * e;
  const l = Math.min(1, Math.min(f, 1 - f) / 0.2);
  const naik = l * l * (3 - 2 * l);
  return { x: dari.x + (ke.x - dari.x) * e, y: TANAH + lantai + 1.5 + (r.tinggiTerbang - lantai) * naik, z: dari.z + (ke.z - dari.z) * e, ry: -Math.atan2(ke.z - dari.z, ke.x - dari.x) };
}
