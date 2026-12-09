// Tokoh tidak boleh menembus dinding, perabot, atau tokoh lain (revisi Farrez 9 Des 2026: "banyak karakter tiba-tiba
// menembus dinding, objek, dan lainnya"). Tokoh adalah papan datar yang menghadap kamera, jadi papan yang berdiri
// kurang dari setengah lebarnya dari sebuah dinding memotong dinding itu dan tampak setengah masuk ke dalamnya.
// Simulasi: skenario tiap gedung dijalankan 180 detik (bukan 20), sel aktivitas dan pejalan bolak-balik dihitung tiap
// 0,2 detik, dan tokoh lama (orang() di lantai.js) ikut. Semuanya dihitung dari data tanpa GPU (tests/ramai-ukur.mjs).
// Pengukur diuji dengan tokoh yang sengaja dimasukkan ke dinding, ke perabot, dan ke tokoh lain.
import test from "node:test";
import assert from "node:assert/strict";
import { GEDUNG, PANGGUNG, KATALOG, semuaTokoh, skenarioLama, perabot } from "./ramai-ukur.mjs";
import { susunLantai, keSetempat, menghalangiPose, DINDING } from "../components/stasiun/lantai.js";

const DETIK = 180, LANGKAH = 0.2;
export const JARAK_DINDING = 0.4; // setengah lebar papan tokoh (0,6 m) dibulatkan: papan di dalam jarak ini memotong dinding
export const JARAK_TOKOH = 0.4; // badan selebar sekitar 0,4 m: pusat dua tokoh lebih dekat dari ini berarti bahu bertumpuk
const LAMA = susunLantai().tokoh.filter((t) => PANGGUNG[t.zona]?.lama !== false && !menghalangiPose(t));

// posisi tiap tokoh gedung (setempat gedung) tiap 0,2 detik: { asal, p: [[x, z], ...] }
export function lintasan(G) {
  const sk = skenarioLama(G, DETIK);
  const n = Math.round(DETIK / LANGKAH), hasil = [];
  // pelanggan yang belum masuk menumpuk di titik masuk dan tidak digambar (o.tersembunyi): sampel di titik awal itu dilewati
  sk.jejak.forEach((j, k) => hasil.push({ asal: `skenario ${k}`, p: j.map((q) => (Math.hypot(q[0] - j[0][0], q[1] - j[0][1]) < 0.02 ? null : q)), seri: true }));
  const R = semuaTokoh(G, PANGGUNG[G.id].sel ?? [], 0);
  R.titik.filter((t) => !t.asal.startsWith("skenario")).forEach((t) => {
    const tetap = t.tetap || t.jejak.length < 2;
    if (tetap) return hasil.push({ asal: t.asal, p: [t.jejak[0]], seri: false });
    const [a, c] = [t.jejak[0], t.jejak.at(-1)], panjang = Math.hypot(c[0] - a[0], c[1] - a[1]), laju = 0.95;
    hasil.push({ asal: t.asal, seri: true, p: Array.from({ length: n }, (_, i) => { const s = (i * LANGKAH * laju) % (2 * panjang), u = (s <= panjang ? s : 2 * panjang - s) / panjang; return [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u]; }) });
  });
  LAMA.filter((t) => t.zona === G.id).forEach((t, k) => { const [x, , z] = keSetempat(G, [t.x, t.y ?? 0, t.z]); hasil.push({ asal: `lama ${k}${t.duduk ? " (duduk)" : ""}`, p: [[x, z]], seri: false, duduk: !!t.duduk }); });
  return hasil;
}

// pelanggaran: dinding, tokoh lain. Perabot dicek untuk tokoh berdiri yang bukan pemilik bendanya.
export function periksa(G, tokoh, kotak = perabot(G)) {
  const salah = [], { w, d } = G;
  const [x0, x1, zb] = [-w / 2 + DINDING + JARAK_DINDING, w / 2 - DINDING - JARAK_DINDING, -d / 2 + DINDING + JARAK_DINDING];
  for (const t of tokoh) for (const q of t.p) {
    if (!q) continue;
    const [x, z] = q;
    if (x < x0 || x > x1 || z < zb) salah.push(`${t.asal} (${x.toFixed(2)}, ${z.toFixed(2)}) menembus dinding`);
    if (t.duduk) continue;
    for (const k of kotak) {
      if (k.y1 < 0.35 || /karpet|bangku|kursi|sofa|kabel|lampu/.test(k.nama) || (k.nama.startsWith("sel:") && t.asal.startsWith(k.nama.slice(4)))) continue;
      if (x > k.x0 + 0.05 && x < k.x1 - 0.05 && z > k.z0 + 0.05 && z < k.z1 - 0.05) salah.push(`${t.asal} (${x.toFixed(2)}, ${z.toFixed(2)}) di dalam ${k.nama}`);
    }
  }
  for (let i = 0; i < tokoh.length; i++) for (let j = i + 1; j < tokoh.length; j++) {
    const [a, b] = [tokoh[i], tokoh[j]];
    if (a.asal.split("/")[0] === b.asal.split("/")[0] && a.asal.includes("/")) continue; // anggota satu pasangan sengaja berdekatan
    if (a.duduk && b.duduk) continue;
    const n = Math.max(a.p.length, b.p.length);
    for (let s = 0; s < n; s++) {
      const [pa, pb] = [a.p[Math.min(s, a.p.length - 1)], b.p[Math.min(s, b.p.length - 1)]];
      if (!pa || !pb) continue;
      if (Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) < JARAK_TOKOH) { salah.push(`${a.asal} dan ${b.asal} bertumpuk (${pa[0].toFixed(2)}, ${pa[1].toFixed(2)}) detik ${(s * LANGKAH).toFixed(1)}`); break; }
    }
  }
  return [...new Set(salah)];
}

for (const G of GEDUNG) {
  test(`${G.id}: 180 detik simulasi, tidak ada tokoh menembus dinding, perabot, atau tokoh lain`, () => {
    const L = lintasan(G);
    assert.ok(L.length >= 8, `${G.id}: hanya ${L.length} tokoh`);
    assert.deepEqual(periksa(G, L).slice(0, 400), []);
  });
}

test("pengukur merah bila tokoh dimasukkan ke dinding, ke perabot, atau ke tokoh lain", () => {
  const G = GEDUNG[0], L = lintasan(G);
  assert.ok(periksa(G, [...L, { asal: "uji", p: [[-G.w / 2 + DINDING + 0.1, 0]], seri: false }]).some((s) => s.startsWith("uji") && s.includes("dinding")), "dinding barat");
  assert.ok(periksa(G, [...L, { asal: "uji", p: [[0, -G.d / 2 + DINDING + 0.1]], seri: false }]).some((s) => s.includes("dinding")), "dinding belakang");
  const kotak = perabot(G).find((k) => k.y1 > 0.35 && k.x1 - k.x0 > 0.4 && k.z1 - k.z0 > 0.4 && !/karpet|bangku|kursi|sofa|kabel|lampu/.test(k.nama));
  assert.ok(kotak, "ada perabot untuk diuji");
  assert.ok(periksa(G, [{ asal: "uji", p: [[(kotak.x0 + kotak.x1) / 2, (kotak.z0 + kotak.z1) / 2]], seri: false }]).some((s) => s.includes("di dalam")), "perabot");
  assert.ok(periksa(G, [{ asal: "a", p: [[0, 0]], seri: false }, { asal: "b", p: [[0.2, 0]], seri: false }]).some((s) => s.includes("bertumpuk")), "dua tokoh");
});
