// Alat ukur keramaian kampus, dipakai tests/keramaian.test.mjs dan scripts/susun-ramai.mjs (penyusun letak otomatis).
// Semua dihitung dari data (PANGGUNG, RAMAI, katalog, skenario), tanpa GPU.
const kanvasTiruan = () => new Proxy(function () {}, { get: (t, k) => (k === "width" || k === "height" ? 64 : kanvasTiruan()), apply: () => kanvasTiruan(), set: () => true });
globalThis.document ??= { createElement: () => ({ getContext: () => kanvasTiruan(), width: 64, height: 64, style: {} }) };
globalThis.matchMedia ??= () => ({ matches: false });

export const THREE = await import("three");
const L = await import("../components/stasiun/lantai.js");
const { buatObjek } = await import("../components/stasiun/isi/objek3d.js");
const { KATALOG } = await import("../components/stasiun/isi/katalog-gedung.js");
const { SKENARIO } = await import("../components/stasiun/isi/skenario.js");
const { ANCHOR_V5, ruangBidikan, keNdc, poseAnchor } = await import("../components/stasiun/naskah.js");
const { BINGKAI } = await import("./ukur-kamera.mjs");
const { GEDUNG, PANGGUNG, TINGGI, DINDING, keSetempat, dindingGedung } = L;
export { GEDUNG, PANGGUNG, KATALOG };
const BENDA = L.susunLantai();
const KECIL = new Set(["poster", "tanaman", "lampu-gantung", "orang", "kabel", "catatan", "pena", "kertas", "nota", "hp", "gelas", "pot-kecil", "slip-gaji", "kalkulator", "karpet", "tablet", "absen"]);
const TINGGI_TOKOH = 1.75;

// perabot lantai dalam kotak setempat gedung (tinggi di atas 0,35 m dan kaki di bawah 2,2 m)
export function perabot(G) {
  const hasil = [];
  for (const o of BENDA) {
    const nama = (o.kel ?? "?").split("#")[0];
    if (o.zona !== G.id || KECIL.has(nama)) continue;
    const b = L.batas(L.luruskan(o, G));
    const s = [b.min, b.max].map((p) => keSetempat({ ...G, ry: 0 }, p));
    const y0 = Math.min(s[0][1], s[1][1]), y1 = Math.max(s[0][1], s[1][1]);
    if (y1 < 0.35 || y0 > 2.2) continue;
    hasil.push({ nama, x0: Math.min(s[0][0], s[1][0]), x1: Math.max(s[0][0], s[1][0]), y0, y1, z0: Math.min(s[0][2], s[1][2]), z1: Math.max(s[0][2], s[1][2]) });
  }
  return hasil;
}
// skenario dijalankan 20 detik tanpa GPU: tokoh, jejaknya, dan kotak benda (setempat gedung)
const _sk = new Map();
function skenario(G, langkah = 400) {
  const k = G.id + ":" + langkah;
  if (!_sk.has(k)) _sk.set(k, skenarioBaru(G, langkah));
  return _sk.get(k);
}
// skenario yang dijalankan `detik` lama (bukan 20 detik): jejak tiap 0,2 detik, untuk uji tembus tokoh (tests/tokoh-tembus.test.mjs)
export const skenarioLama = (G, detik) => skenario(G, Math.round(detik / 0.05));
function skenarioBaru(G, langkah = 400) {
  const P = PANGGUNG[G.id];
  const hasil = { tokoh: [], jejak: [], kotak: [] };
  if (!P.skenario) return hasil;
  const grup = new THREE.Group(), tokoh = [];
  const api = { grup, efek: { transaksi() {} }, kamera: () => new THREE.PerspectiveCamera(), semua: () => tokoh,
    tambahTokoh(o) { const x = { w: { g: new THREE.Group(), titik: () => null, keadaan: () => ({}), perbarui() {}, reaksi() {} }, o }; tokoh.push(x); return x; },
    objek(j, x, z, ry = 0) { const ob = buatObjek(j); ob.position.set(x, 0, z); ob.rotation.y = ry; grup.add(ob); ob.userData.ctx = null; ob.userData.jenis ??= j; return ob; } };
  const sk = SKENARIO[P.skenario].buat(api);
  const jejak = tokoh.map(() => []);
  for (let i = 0; i < langkah; i++) { sk.perbarui(i * 0.05, 0.05); sk.sesudah?.(i * 0.05, 0.05); tokoh.forEach((x, k) => i % 4 === 0 && jejak[k].push([x.o.pos[0] + P.x, x.o.pos[1] + P.z])); }
  grup.updateMatrixWorld(true);
  for (const ob of grup.children) { const bx = new THREE.Box3().setFromObject(ob); if (bx.max.y > 0.3) hasil.kotak.push({ nama: "skenario:" + (ob.userData.jenis ?? "?"), x0: bx.min.x + P.x, x1: bx.max.x + P.x, z0: bx.min.z + P.z, z1: bx.max.z + P.z, y0: bx.min.y, y1: bx.max.y }); }
  hasil.tokoh = tokoh; hasil.jejak = jejak;
  return hasil;
}
// isi tambahan: tokoh (posisi, tinggi dari lantai) dan kotak objek dari satu entri sel
const _sel = new Map();
function selTokoh(G, s) {
  const k = G.id + JSON.stringify(s);
  if (!_sel.has(k)) _sel.set(k, selTokohBaru(G, s));
  return _sel.get(k);
}
function selTokohBaru(G, s) {
  const e = KATALOG[s.divisi ?? G.divisi].isi[s.i];
  const hasil = { tokoh: [], kotak: [], jalur: s.lintas ?? null, e };
  const arah = e.b ? -Math.PI / 2 : (e.jalan || e.lari) ? -Math.PI / 2 : e.arah ?? s.arah ?? Math.PI;
  if (e.b) { const j = e.rapat ? 0.32 : 0.48; hasil.tokoh.push([s.x - j, s.z], [s.x + j, s.z]); } else hasil.tokoh.push([s.x, s.z]);
  const th = Math.atan2(-Math.sin(arah), -Math.cos(arah));
  for (const [jenis, dx, dz, ry, dy] of e.objek ?? []) {
    const ob = buatObjek(jenis); if (!ob) continue;
    ob.position.set(s.x + dx * Math.cos(th) + dz * Math.sin(th), dy, s.z - dx * Math.sin(th) + dz * Math.cos(th));
    ob.rotation.y = ry === "hadap" ? Math.atan2(dx, dz) + th : th + ry;
    const g = new THREE.Group(); g.add(ob); g.updateMatrixWorld(true);
    const bx = new THREE.Box3().setFromObject(g);
    hasil.kotak.push({ nama: "sel:" + jenis, x0: bx.min.x, x1: bx.max.x, z0: bx.min.z, z1: bx.max.z, y0: bx.min.y, y1: bx.max.y });
  }
  return hasil;
}
const jarakKotak = (x, z, k) => Math.hypot(Math.max(k.x0 - x, 0, x - k.x1), Math.max(k.z0 - z, 0, z - k.z1));
const dunia = (G, x, y, z) => { const [c, s] = [Math.cos(G.ry), Math.sin(G.ry)]; return [G.x + x * c + z * s, G.h + y, G.z - x * s + z * c]; };
// segmen kamera ke titik terhadap kotak setempat gedung
function menembus(G, dari, ke, kotak) {
  const a = keSetempat(G, dari), b = keSetempat(G, ke), lo = [kotak.x0, kotak.y0, kotak.z0], hi = [kotak.x1, kotak.y1, kotak.z1];
  let [t0, t1] = [0, 1];
  for (let k = 0; k < 3; k++) {
    const dk = b[k] - a[k];
    if (Math.abs(dk) < 1e-9) { if (a[k] < lo[k] || a[k] > hi[k]) return false; continue; }
    const [u, v] = [(lo[k] - a[k]) / dk, (hi[k] - a[k]) / dk];
    t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
    if (t0 > t1) return false;
  }
  return true;
}
const cangkang = (G) => dindingGedung(G).map(({ nama, kotak: [x0, x1, y0, y1, z0, z1] }) => ({ nama: `dinding ${nama}`, x0, x1, y0, y1, z0, z1 }));


// seluruh tokoh gedung (skenario, sel lama, sel baru) dan kotak bendanya
export function semuaTokoh(G, sel = PANGGUNG[G.id].sel ?? [], baruDari = Infinity) {
  const sk = skenario(G);
  const titik = [];
  sk.tokoh.forEach((_, k) => titik.push({ asal: `skenario ${k}`, jejak: sk.jejak[k], tetap: false, baru: false }));
  const kotak = [...perabot(G), ...sk.kotak];
  const pasangan = [];
  sel.forEach((s, n) => {
    const r = selTokoh(G, s);
    kotak.push(...r.kotak);
    if (r.e.b) pasangan.push(r.tokoh);
    r.tokoh.forEach((p, k) => titik.push({ asal: `${s.divisi ?? G.divisi}#${s.i}${r.e.b ? "/" + k : ""}`, jejak: r.jalur ? [r.jalur[0], [(r.jalur[0][0] + r.jalur[1][0]) / 2, (r.jalur[0][1] + r.jalur[1][1]) / 2], r.jalur[1]] : [p], tetap: !r.jalur, baru: n >= baruDari }));
  });
  return { titik, kotak, pasangan, sk };
}

// masalah satu gedung: tokoh baru harus di inti isi, di dalam kedua bingkai, tidak tertutup; semuanya tidak menembus
export function masalah(G, R) {
  const salah = [];
  const bidikan = BINGKAI.map(([nm, bingkai]) => ({ nm, bingkai, p: poseAnchor(ANCHOR_V5.findIndex((a) => a.id === G.id), bingkai.tegak), Rr: ruangBidikan(bingkai.tegak) }));
  const tinggiKotak = R.kotak.filter((q) => q.y1 - q.y0 > 0.9 && q.y1 > 1.2);
  for (const t of R.titik.filter((q) => q.baru)) for (const [x, z] of t.jejak) {
    if (Math.abs(x) > G.w / 2 - 1.0 || Math.abs(z) > G.d / 2 - 0.7) salah.push(`${t.asal} (${x.toFixed(1)}, ${z.toFixed(1)}) terlalu dekat dinding`);
    for (const { nm, bingkai, p, Rr } of bidikan) {
      if (!bingkai.tegak) for (const y of [0, TINGGI_TOKOH]) { // layar tegak membidik inti aktor saja: tepinya boleh terpotong (ringkasTegak)
        const [nx, ny, nz] = keNdc(dunia(G, x, y, z), p.posisi, p.lihat, p.fov, bingkai.aspek);
        if (!(nz > 0 && nx >= Rr.x[0] && nx <= Rr.x[1] && ny >= Rr.y[0] && ny <= Rr.y[1])) salah.push(`${t.asal} ${nm} di luar bingkai (${nx.toFixed(2)}, ${ny.toFixed(2)})`);
      }
      const kepala = dunia(G, x, 1.5, z);
      for (const k of cangkang(G)) if (menembus(G, p.posisi, kepala, k)) salah.push(`${t.asal} ${nm} tertutup ${k.nama}`);
      for (const k of tinggiKotak) if (menembus(G, p.posisi, kepala, { ...k, y0: 0, y1: Math.min(k.y1, 1.4) }) && jarakKotak(x, z, k) > 0.05) salah.push(`${t.asal} ${nm} tertutup ${k.nama}`);
    }
  }
  for (const t of R.titik) for (const [x, z] of t.jejak) for (const k of R.kotak) {
    if (k.nama.startsWith("sel:") && t.asal.startsWith(k.nama.slice(4))) continue; // benda milik tokoh itu sendiri
    if (jarakKotak(x, z, k) < 0.22 && k.y1 > 0.3 && !/karpet|bangku|kursi|sofa/.test(k.nama) && (t.baru || k.nama.startsWith("sel:"))) salah.push(`${t.asal} (${x.toFixed(1)}, ${z.toFixed(1)}) menempel ${k.nama}`);
  }
  const seli = R.kotak.filter((k) => k.nama.startsWith("sel:")), lain = R.kotak.filter((k) => !k.nama.startsWith("sel:"));
  for (const a of seli) for (const b of [...lain, ...seli]) if (a !== b && a.x0 < b.x1 - 0.03 && a.x1 > b.x0 + 0.03 && a.z0 < b.z1 - 0.03 && a.z1 > b.z0 + 0.03 && a.y1 > 0.1 && b.y1 > 0.1 && !/karpet/.test(b.nama + a.nama)) salah.push(`${a.nama} menumpuk ${b.nama}`);
  for (let i = 0; i < R.titik.length; i++) for (let j = i + 1; j < R.titik.length; j++) {
    const [a, b] = [R.titik[i], R.titik[j]];
    if (a.asal.split("/")[0] === b.asal.split("/")[0] && a.asal.includes("/")) continue; // dua anggota satu pasangan sengaja berdekatan
    if (!(a.baru || b.baru)) continue;
    for (const pa of a.jejak) for (const pb of b.jejak) if (Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) < 0.75 && (a.tetap || b.tetap)) salah.push(`${a.asal} dan ${b.asal} berimpit`);
  }
  return [...new Set(salah)];
}

// Tokoh yang kepalanya tampak dari bidikan babak tetapi dadanya tertutup dinding gedung terbaca "kepala menyembul di atas
// dinding" (keluhan Farrez 16 Des 2026, bab Company ERP: dinding samping sisi kamera menutupi badan). Diperiksa untuk semua
// tokoh dan semua titik jejaknya, lebar dan tegak. `dinding` bisa diganti untuk menguji pemeriksanya dengan cangkang rusak.
export function kepalaMenyembul(G, R, dinding = cangkang) {
  const salah = [];
  for (const [nm, bingkai] of BINGKAI) {
    const p = poseAnchor(ANCHOR_V5.findIndex((a) => a.id === G.id), bingkai.tegak);
    const tutup = (x, y, z) => dinding(G).some((k) => menembus(G, p.posisi, dunia(G, x, y, z), k));
    for (const t of R.titik) for (const [x, z] of t.jejak) if (!tutup(x, 1.6, z) && (tutup(x, 1.0, z) || tutup(x, 0.6, z))) salah.push(`${t.asal} ${nm} (${x.toFixed(1)}, ${z.toFixed(1)})`);
  }
  return [...new Set(salah)];
}
// Cangkang lama (dinding samping sisi kamera setinggi penuh): hanya untuk menguji pemeriksa di atas.
export const cangkangPenuh = (G) => cangkang(G).map((k) => ({ ...k, y1: TINGGI }));

// layar tegak: berapa tokoh dan pasangan yang ada di dalam bingkai bidikan (kaki dan kepala), dan setinggi berapa persen bingkai
export function ringkasTegak(G, R) {
  const [nm, bingkai] = BINGKAI.find(([, b]) => b.tegak);
  const p = poseAnchor(ANCHOR_V5.findIndex((a) => a.id === G.id), true), Rr = ruangBidikan(true);
  const dalam = (x, z) => [0, TINGGI_TOKOH].every((y) => { const [nx, ny, nz] = keNdc(dunia(G, x, y, z), p.posisi, p.lihat, p.fov, bingkai.aspek); return nz > 0 && nx >= Rr.x[0] && nx <= Rr.x[1] && ny >= Rr.y[0] && ny <= Rr.y[1]; });
  const posisi = (t) => t.jejak.at(-1);
  const tokoh = R.titik.filter((t) => dalam(...posisi(t)));
  const pasangan = R.pasangan.filter((ps) => ps.every(([x, z]) => dalam(x, z)));
  const persen = (keNdc(dunia(G, 0, TINGGI_TOKOH, 0), p.posisi, p.lihat, p.fov, bingkai.aspek)[1] - keNdc(dunia(G, 0, 0, 0), p.posisi, p.lihat, p.fov, bingkai.aspek)[1]) / 2;
  return { nama: nm, tokoh: tokoh.length, pasangan: pasangan.length, persen };
}
