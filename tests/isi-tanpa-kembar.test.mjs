// Tokoh kembar (revisi Farrez 9 Des 2026: "Karakternya banyak yang transparan"): bangunGedung dipanggil dua kali untuk
// gedung yang sama (antrean() pemanas senggang, bangun(id), dan perbarui()) membangun semua tokoh dan benda dua kali di
// titik yang sama, jadi dua tokoh dengan rupa berbeda bertumpuk dan tampak tembus pandang. Dibangun harus satu kali.
import test from "node:test";
import assert from "node:assert/strict";

const kanvasTiruan = () => new Proxy(function () {}, { get: (t, k) => (k === "width" || k === "height" ? 64 : kanvasTiruan()), apply: () => kanvasTiruan(), set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => kanvasTiruan(), width: 64, height: 64, style: {} }) };
globalThis.matchMedia = () => ({ matches: false });

const THREE = await import("three");
const { buatIsiHidup } = await import("../components/stasiun/isi/isiHidup.js");

function baru() {
  const toon = new THREE.MeshToonMaterial(), lampu = new THREE.MeshBasicMaterial();
  return buatIsiHidup({ scene: new THREE.Scene(), bahan: { toon, lampu }, ramp: new THREE.Texture(), tanpaTepi: [] });
}
// pelanggan kafe yang belum masuk menumpuk di titik masuk sampai gilirannya: bukan kembar
const kembar = (g) => {
  const m = new Map();
  for (const x of g.tokoh) { if (g.G.id === "tarikan") continue; const k = x.o.pos.map((v) => v.toFixed(2)).join(); m.set(k, (m.get(k) ?? 0) + 1); }
  return [...m.values()].filter((v) => v > 1).length;
};

test("bangun(id) dua kali dan antrean() sesudahnya tidak menggandakan tokoh", () => {
  const h = baru();
  const g = h.bangun("dorongan");
  const n = g.tokoh.length, objek = g.objek.children.length;
  h.bangun("dorongan");
  for (const f of h.antrean()) f();
  assert.equal(g.tokoh.length, n);
  assert.equal(g.objek.children.length, objek);
  assert.equal(kembar(g), 0, "tidak ada dua tokoh di titik yang sama");
});

test("antrean() yang diambil sebelum gedung dibangun lalu dijalankan sesudahnya tidak menggandakan (balapan pemanas dan perbarui)", () => {
  const h = baru();
  const tugas = h.antrean(); // diambil dulu, seperti bangunIsi() di adegan.js
  const g = h.bangun("harga-diam"); // lalu perbarui() membangunnya lebih dulu
  const n = g.tokoh.length;
  for (const f of tugas) f();
  for (const x of h.gedung()) assert.equal(kembar(x), 0, `${x.G.id}: tokoh kembar`);
  assert.equal(g.tokoh.length, n);
});
