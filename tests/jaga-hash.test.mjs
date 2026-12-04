// Tautan /#modul-lab mendarat di seksinya walau tata letak memanjang sesudah router menggulir
// (tombol Back halaman proyek di HP mendarat di meja 4, 5 Des 2026). Jendela tiruan: halaman
// bergulir lewat scrollBy, posisi elemen = atasHalaman - scrollY, dan ResizeObserver dipicu tangan.
import { test } from "node:test";
import assert from "node:assert/strict";
import { jagaHash } from "../components/gulir/jaga.js";

function tiruan({ atas = 4850, tersembunyi = false } = {}) {
  const pengamat = [];
  const dengar = new Map();
  const timer = [];
  const win = {
    scrollY: atas,
    document: { body: {} },
    scrollBy(_x, dy) {
      this.scrollY += dy;
    },
    ResizeObserver: class {
      constructor(f) {
        this.f = f;
        this.aktif = true;
        pengamat.push(this);
      }
      observe() {}
      disconnect() {
        this.aktif = false;
      }
    },
    addEventListener: (e, f) => dengar.set(e, f),
    removeEventListener: (e) => dengar.delete(e),
    setTimeout: (f) => timer.push(f),
    clearTimeout: () => {},
  };
  const el = {
    atasHalaman: atas,
    getClientRects: () => (tersembunyi ? [] : [{}]),
    getBoundingClientRect: () => ({ top: el.atasHalaman - win.scrollY }),
  };
  // tata letak memanjang: seksi di atas bertambah tinggi, lalu ResizeObserver body berbunyi
  const panjangkan = (dy) => {
    el.atasHalaman += dy;
    for (const p of pengamat) if (p.aktif) p.f();
  };
  return { win, el, panjangkan, dengar, timer };
}

test("seksi terdorong ke bawah: gulir ikut sampai seksi tetap di atas layar", () => {
  const t = tiruan();
  jagaHash(t.el, { win: t.win });
  t.panjangkan(8041);
  assert.equal(t.win.scrollY, 12891);
  t.panjangkan(-20);
  assert.equal(t.win.scrollY, 12871);
});

test("berhenti begitu pengunjung menggulir atau menyentuh, dan sesudah batas waktu", () => {
  for (const e of ["wheel", "touchstart", "pointerdown", "keydown"]) {
    const t = tiruan();
    jagaHash(t.el, { win: t.win });
    t.dengar.get(e)();
    t.panjangkan(8041);
    assert.equal(t.win.scrollY, 4850, e);
    assert.equal(t.dengar.size, 0, `${e}: pendengar tidak dilepas`);
  }
  const t = tiruan();
  jagaHash(t.el, { win: t.win });
  t.timer[0]();
  t.panjangkan(8041);
  assert.equal(t.win.scrollY, 4850);
});

test("seksi tersembunyi (mode Ringan) tidak digulir", () => {
  const t = tiruan({ tersembunyi: true });
  jagaHash(t.el, { win: t.win });
  t.panjangkan(8041);
  assert.equal(t.win.scrollY, 4850);
});

test("gulir yang sudah tertinggal saat penjaga dipasang langsung dibetulkan", () => {
  const t = tiruan();
  t.el.atasHalaman = 12891;
  jagaHash(t.el, { win: t.win });
  assert.equal(t.win.scrollY, 12891);
});
