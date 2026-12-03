// Awan serah terima kota ke peta (ADR 0042, masukan Farrez 4 Des 2026) sebagai data tanpa three.js,
// supaya bisa dites di Node (tests/stasiun-awan.test.mjs). Satuan km, relatif ke atap klien: x dan z
// mendatar, y tinggi di atas atap. awan3d.js memakai data yang sama di kota (meter) dan di peta
// (skala serah terima), jadi saat kota ditukar ke peta awannya berimpit dan hanya tanahnya yang berganti.
//
// Cara menembusnya (riset: Atmos/Leeroy 2023, drei Clouds, demo awan mrdoob): kamera naik menghadap
// ke bawah melewati tiga lapis gumpalan 3D sungguhan, jadi tiap lapis membesar, lewat di tepi lensa,
// lalu mengecil di bawah dengan paralaks sendiri. Di sela lapis ada kabut tipis mendatar tepat di
// jalur kamera: saat kamera keluar dari atasnya ia memenuhi layar, lalu menipis dan mengecil.
import { hash } from "./kotaGeo.js";
import { POSE_KOTA } from "./kota.js";

// Ketinggian lapis berjarak kira-kira log (1,5, 2,8, 5 km): tiap lapis dilewati dalam selang gulir
// yang sama. Lapis teratas tetap di bawah kamera saat tukar dimulai di layar tegak (8,3 km).
// jauh: jari-jari lapis; besar: jari-jari gumpal di dekat sumbu (membesar ke tepi); isi: peluang
// titik terisi; pipih: skala tinggi gumpal.
export const LAPIS_AWAN = [
  { tinggi: 1.5, tebal: 0.25, jauh: 11, besar: 0.2, isi: 0.5, pipih: 0.5 },
  { tinggi: 2.8, tebal: 0.2, jauh: 10, besar: 0.24, isi: 0.46, pipih: 0.42 },
  { tinggi: 5.0, tebal: 0.15, jauh: 9, besar: 0.3, isi: 0.5, pipih: 0.34 },
];
// Celah di atas kota: tidak ada gumpal dalam jarak ini dari lorong kamera (dari sumbu ke arah bidikan
// kota sepanjang `lorong`, karena di ketinggian 1 sampai 2 km kamera masih sekitar 1 km di samping
// atap). Tepi celah bergelombang supaya tidak terbaca lingkaran.
export const CELAH = { lubang: 0.62, lorong: 1.05, gelombang: 0.35 };
// Kabut tipis di jalur kamera: tampak saat kamera 0,05 sampai 2 km di atasnya.
export const KABUT_AWAN = { perLapis: 14, tinggi: [1.15, 2.15, 3.8, 5.4], ukuran: [0.35, 0.8], jauh: 0.9, dekat: [0.04, 0.35], hilang: [1.1, 2.2] };
// Kota menggambar awan hanya saat kamera sudah setinggi ini di atas atap (km).
export const AWAN_TAMPAK = 0.9;
// Warna: puncak krem, sisi lilac muda, perut lilac (sama dengan tirai kabut ADR 0037).
export const WARNA_AWAN = { puncak: 0xfffaf0, sisi: 0xe9e1f3, perut: 0xcbbde0 };

const ARAH = (() => {
  const [x, , z] = POSE_KOTA.posisi;
  const j = Math.hypot(x, z);
  return [x / j, z / j];
})();
/** Jarak mendatar (km) titik ke lorong kamera: ruas dari sumbu atap ke arah bidikan kota. */
export function jarakLorong(x, z) {
  const u = Math.min(CELAH.lorong, Math.max(0, x * ARAH[0] + z * ARAH[1]));
  return Math.hypot(x - ARAH[0] * u, z - ARAH[1] * u);
}
// Jari-jari celah di arah sudut a (km): bergelombang halus, tidak pernah lebih sempit dari lubang.
const celahDi = (a, lapis) => CELAH.lubang * (1 + CELAH.gelombang * (0.5 + 0.5 * Math.sin(3 * a + lapis * 1.7) * Math.sin(2 * a + lapis)));

let cache = null;
/** Gumpal: [x, y, z, jari-jari, pipih, urut lebur] dalam km, urut dari lapis terendah. */
export function susunAwan() {
  if (cache) return cache;
  const gumpal = [];
  LAPIS_AWAN.forEach((L, l) => {
    // cincin konsentris; jarak antartitik tumbuh menjauhi sumbu (gumpal jauh lebih besar dan jarang:
    // dari jauh tetap terbaca gumpalan, segitiganya tetap sedikit)
    const s = (d) => 2.6 * L.besar * (1 + d / 2.5);
    // tepi luar lapis bergelombang: saat awan peta melebur dari tepi, sisanya tidak terbaca cakram
    const jauhDi = (a) => L.jauh * (0.68 + 0.32 * (0.5 + 0.5 * Math.sin(5 * a + l) * Math.sin(3 * a - 2 * l)));
    for (let d = CELAH.lubang * 0.8, c = 0; d < L.jauh; d += s(d) * 0.8, c++) {
      const n = Math.max(6, Math.floor((2 * Math.PI * d) / s(d)));
      for (let k = 0; k < n; k++) {
        const id = l * 100000 + c * 1000 + k;
        // gugus: titik yang jatuh di bagian kosong medan gugus dibuang, jadi lapis berpetak seperti kumulus
        const a = ((k + hash(id, 1) * 0.8) / n) * 2 * Math.PI + c * 0.37;
        const medan = 0.5 + 0.25 * Math.sin(Math.cos(a) * d * 0.9 + l * 2.1) + 0.25 * Math.sin(Math.sin(a) * d * 0.7 - l);
        if (d > jauhDi(a) || hash(id, 2) > L.isi * (0.55 + 0.9 * medan)) continue;
        const r0 = 0.55 * s(d) * (0.7 + 0.6 * hash(id, 3));
        // urutan lebur di peta: tersibak dari Jakarta ke luar, diacak supaya tidak serentak. Dulu tepi dulu lalu ke
        // dalam, sehingga tersisa satu gumpal di tengah peta yang hilang sekaligus (masukan Farrez 4 Des 2026).
        const urut = 0.45 * (d / L.jauh) + 0.55 * hash(id, 5);
        const x = Math.cos(a) * d;
        const z = Math.sin(a) * d;
        // satu badan besar dan tiga sampai lima gumpal kecil di tepinya: dari atas terbaca kumulus berlekuk,
        // bukan busa gelembung seukuran
        const anak = 3 + Math.floor(hash(id, 4) * 3);
        for (let i = 0; i <= anak; i++) {
          const b = ((i + 0.6 * hash(id, 10 + i)) / anak) * 2 * Math.PI;
          const jr = i === 0 ? r0 : r0 * (0.3 + 0.25 * hash(id, 20 + i));
          const off = i === 0 ? 0 : r0 * (0.8 + 0.2 * hash(id, 30 + i));
          const [gx, gz] = [x + Math.cos(b) * off, z + Math.sin(b) * off];
          // badan di celah: gugusnya dibuang utuh, supaya tidak tersisa gumpal kecil melayang sendiri
          if (jarakLorong(gx, gz) - jr < celahDi(Math.atan2(gz, gx), l)) {
            if (i === 0) break;
            continue;
          }
          const gy = L.tinggi + (hash(id, 40) - 0.5) * L.tebal + (i === 0 ? 0.2 * jr * L.pipih : -0.15 * jr);
          gumpal.push([gx, gy, gz, jr, L.pipih, Math.min(1, urut + 0.05 * hash(id, 50 + i))]);
        }
      }
    }
  });
  cache = gumpal;
  return gumpal;
}

let cacheKabut = null;
/** Kabut tipis: [x, y, z, ukuran, acak] dalam km, di dekat sumbu dan lorong kamera. */
export function susunKabut() {
  if (cacheKabut) return cacheKabut;
  const kabut = [];
  KABUT_AWAN.tinggi.forEach((t, l) => {
    for (let i = 0; i < KABUT_AWAN.perLapis; i++) {
      const id = 7000 + l * 100 + i;
      const a = hash(id, 1) * 2 * Math.PI;
      const d = KABUT_AWAN.jauh * Math.sqrt(hash(id, 2));
      const u = hash(id, 3) * CELAH.lorong;
      const [x, z] = [Math.cos(a) * d + ARAH[0] * u, Math.sin(a) * d + ARAH[1] * u];
      const ukuran = KABUT_AWAN.ukuran[0] + (KABUT_AWAN.ukuran[1] - KABUT_AWAN.ukuran[0]) * hash(id, 4);
      kabut.push([x, t + (hash(id, 5) - 0.5) * 0.3, z, ukuran, hash(id, 6)]);
    }
  });
  // urut dari terendah: digambar dari yang terjauh di bawah kamera, tanpa urut ulang tiap bingkai
  kabut.sort((p, q) => p[1] - q[1]);
  cacheKabut = kabut;
  return kabut;
}

// Penutup celah (masukan Farrez 4 Des 2026: celah tengah harus perlahan tertutup). Gumpal di dalam celah
// dek 2,8 dan 5 km yang mulai di tepi celah dan hanyut ke tengah saat kamera naik: dek 2,8 km menutup
// sebagian, dek 5 km menutup penuh sebelum kota ditukar ke peta. Penanda merah tetap tampak di atasnya.
// tutupDi: tinggi kamera (km di atas atap) saat hanyut mulai; selesai PENUTUP.panjang km sesudahnya.
export const PENUTUP = { panjang: 2.3, hanyut: 1.0, lapis: [{ tinggi: 2.8, tutupDi: 3.1, isi: 0.55 }, { tinggi: 5.0, tutupDi: 5.3, isi: 1 }] };
const celahLebar = 0.62 * 1.35 + 0.15;
let cachePenutup = null;
/** Penutup: [x, y, z, r, pipih, urut, tutupDi, dx, dz] dalam km; (dx, dz) posisi awal relatif ke akhir. */
export function susunPenutup() {
  if (cachePenutup) return cachePenutup;
  const hasil = [];
  PENUTUP.lapis.forEach((P, l) => {
    const L = LAPIS_AWAN.find((x) => x.tinggi === P.tinggi);
    for (let d = 0, c = 0; d < celahLebar + CELAH.lorong; d += 0.26, c++) {
      const n = Math.max(1, Math.floor((2 * Math.PI * d) / 0.3));
      for (let k = 0; k < n; k++) {
        const id = 90000 + l * 5000 + c * 100 + k;
        const a = ((k + hash(id, 1) * 0.6) / n) * 2 * Math.PI + c;
        const [x, z] = [Math.cos(a) * d, Math.sin(a) * d];
        if (jarakLorong(x, z) > celahDi(Math.atan2(z, x), l + 1) + 0.12 || hash(id, 2) > P.isi) continue;
        const r = 0.2 + 0.09 * hash(id, 3);
        // hanyut dari luar celah ke arah titik terdekat di lorong
        const u = Math.min(CELAH.lorong, Math.max(0, x * ARAH[0] + z * ARAH[1]));
        const [ox, oz] = [x - ARAH[0] * u, z - ARAH[1] * u];
        const j = Math.hypot(ox, oz);
        const arah = j > 0.05 ? [ox / j, oz / j] : [Math.cos(a), Math.sin(a)];
        hasil.push([x, P.tinggi + (hash(id, 4) - 0.5) * 0.1, z, r, L.pipih, 0.1 * hash(id, 5), P.tutupDi + 0.5 * hash(id, 6), arah[0] * PENUTUP.hanyut, arah[1] * PENUTUP.hanyut]);
      }
    }
  });
  cachePenutup = hasil;
  return hasil;
}
const halus = (u) => {
  const v = Math.min(1, Math.max(0, u));
  return v * v * (3 - 2 * v);
};
/** Seberapa jauh penutup sudah hanyut (0 di tepi, 1 di tempatnya) pada tinggi kamera `tinggi` km. Sama dengan shader. */
export const tutupPada = (tinggi, tutupDi) => halus((tinggi - tutupDi) / PENUTUP.panjang);
/** Posisi penutup pada tinggi kamera itu. */
export const posisiPenutup = (g, tinggi) => {
  const w = 1 - tutupPada(tinggi, g[6]);
  return [g[0] + g[7] * w, g[1], g[2] + g[8] * w, g[3], g[4]];
};

// Cincin lensa: gumpal yang mengelilingi jalur kamera, jadi saat kamera naik melewati lubangnya gumpal
// lewat tepat di depan lensa dan memenuhi tepi layar. Sesudah kamera 0,9 sampai 2 km di atasnya gumpal
// kempis, supaya tidak menutup kota. pusat: titik jalur kamera (km) di ketinggian cincin, rata-rata layar
// lebar dan tegak (tests/stasiun-awan.test.mjs memeriksa kamera tidak menyentuhnya di kedua layar).
// lubang: jari-jari lubang cincin; layar lebar dan tegak lewat sampai 0,14 km terpisah di cincin teratas.
export const LENSA = { runtuh: [0.9, 2.0], cincin: [
  { tinggi: 1.25, pusat: [0.384, 0.851], lubang: 0.17 },
  { tinggi: 2.3, pusat: [0.19, 0.808], lubang: 0.2 },
  { tinggi: 3.9, pusat: [0.025, 0.376], lubang: 0.27 },
] };
let cacheLensa = null;
/** Lensa: [x, y, z, r, pipih] dalam km. */
export function susunLensa() {
  if (cacheLensa) return cacheLensa;
  const hasil = [];
  LENSA.cincin.forEach((C, l) => {
    const n = 8;
    for (let k = 0; k < n; k++) {
      const id = 80000 + l * 100 + k;
      const r = 0.18 + 0.1 * hash(id, 1);
      const a = ((k + 0.4 * hash(id, 2)) / n) * 2 * Math.PI;
      const d = C.lubang + r * (1.05 + 0.3 * hash(id, 3));
      hasil.push([C.pusat[0] + Math.cos(a) * d, C.tinggi + (hash(id, 4) - 0.5) * 0.12, C.pusat[1] + Math.sin(a) * d, r, 0.6]);
    }
  });
  cacheLensa = hasil;
  return hasil;
}
/** Besar gumpal lensa (0..1) menurut tinggi kamera di atasnya (km). Sama dengan shader. */
export const besarLensa = (diAtas) => 1 - halus((diAtas - LENSA.runtuh[0]) / (LENSA.runtuh[1] - LENSA.runtuh[0]));

/** Jarak terdekat titik p (km) ke permukaan gumpal (negatif: di dalam). */
export function jarakAwan(p, gumpal = susunAwan()) {
  let min = Infinity;
  for (const [x, y, z, r, pipih] of gumpal) min = Math.min(min, (Math.hypot(p[0] - x, (p[1] - y) / pipih, p[2] - z) - r) * pipih);
  return min;
}

/** Tahap kikisan gumpal saat awan di peta melebur (lebur 0 utuh, 1 habis; 0 utuh, 1 hilang), menurut
 * urutnya: penutup celah dulu, lalu dari tengah lapis ke tepinya. Sama dengan shader awan3d.js. */
export const tahapLebur = (lebur, urut) => Math.min(1, Math.max(0, (lebur - urut * 0.6) / 0.4));

/** Kuat kabut tipis (0..1) menurut tinggi kamera di atasnya (km). */
export function kuatKabut(diAtas) {
  const s = (x, a, b) => {
    const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  return s(diAtas, ...KABUT_AWAN.dekat) * (1 - s(diAtas, ...KABUT_AWAN.hilang));
}
