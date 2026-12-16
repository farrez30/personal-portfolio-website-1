// Gulir per bab dan peta lompat (masukan Farrez 16 Des 2026: pindah bab cepat dan tegas, satu gestur satu bab).
// Lapisan di atas Lenis dan kamera berantai (ADR 0058): satu gestur roda atau satu tombol memindahkan gulir ke bab
// berikutnya dalam LAMA_MS, kamera mengikuti lewat jalur gulir yang sudah ada. Sentuh, gerak dikurangi, dan modul
// lab (gulir rel lorong) tetap gulir biasa. Algoritma ambang roda: amplop meluruh seperti penangan satu langkah
// per gestur di galeri discography (ditulis ulang, hanya idenya dipakai): trackpad mengirim puluhan event per usapan.

export const LAMA_MS = 800;
export const LAMA_LOMPAT_MS = 1200;
export const JEDA_GESTUR_MS = 130;
export const TAU_AMPLOP_MS = 550;
export const NAIK_KILAT = 1.2;
export const JEDA_KILAT_MS = 190;
export const DERAU = 4;
// niat arah baru yang datang di bagian akhir transisi ditampung satu, supaya gulir cepat terasa diteruskan
export const TAMPUNG_DARI = 0.6;

/** Easing ease-out kuat (cubic-bezier 0,32 0,72 0 1 didekati ease-out quart): respons langsung terlihat. */
export const easeKeluar = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 4);

/**
 * Penyaring gestur roda: true bila event ini memulai satu langkah bab. Murni, waktu dari pemanggil.
 * Amplop dilacak juga saat terkunci, jadi ekor inersia trackpad tidak menjadi gestur baru.
 */
export function buatPenyaring() {
  let amplop = 0;
  let tLalu = -1e9;
  let tLangkah = -1e9;
  return {
    /** @param {number} ukuran @param {number} t ms @param {boolean} terkunci */
    masuk(ukuran, t, terkunci) {
      const jeda = t - tLalu;
      const luruh = amplop * Math.exp(-jeda / TAU_AMPLOP_MS);
      amplop = Math.max(ukuran, luruh);
      tLalu = t;
      if (terkunci || ukuran < DERAU) return false;
      const baru = jeda >= JEDA_GESTUR_MS;
      const kilat = ukuran > luruh * NAIK_KILAT && t - tLangkah >= JEDA_KILAT_MS;
      if (!baru && !kilat) return false;
      tLangkah = t;
      return true;
    },
    reset() {
      amplop = 0;
      tLalu = -1e9;
      tLangkah = -1e9;
    }
  };
}

/** Ukuran event roda dalam piksel, apa pun deltaMode-nya. */
export const ukuranRoda = (e, tinggi) => Math.abs(e.deltaY) * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? tinggi : 1);

/** Bab tujuan satu langkah, atau -1 bila di luar jangkauan gulir per bab. `labIdx`: anchor modul lab (gulir rel, tetap bebas). */
export function babTujuan(i, arah, labIdx, jumlah) {
  if (i < 0) return -1;
  const ke = i + arah;
  if (ke < 0 || ke >= jumlah) return -1;
  if (i >= labIdx) return arah < 0 ? ke : -1;
  return ke;
}

const TOMBOL = new Set(["PageDown", "PageUp", "ArrowDown", "ArrowUp", "Home", "End", " "]);
const interaktif = (el) => !!el?.closest?.("input, textarea, select, button, a, [contenteditable], [role=button], [role=slider], dialog");

/**
 * Pasang gulir per bab. `api`: { titik(): {id,y}[], indeks(): number, siap(): boolean, labIdx: number,
 * lenis(): objek Lenis atau null, tinggi(): number }. Mengembalikan { lompatKe(i), lepas() }.
 */
export function pasangLompat(api) {
  const penyaring = buatPenyaring();
  let tMulai = -1e9;
  let lama = LAMA_MS;
  let tujuan = -1;
  let antre = 0;
  const kini = () => performance.now();
  const sibuk = () => kini() - tMulai < lama;
  // Gulir mendarat di titik tempat kartu teks bab sudah menempel di posisi tempelnya (top sticky). Mendarat di tengah
  // seksi saja membuat kartu yang tinggi (judul babak, "bisa dibangun", tautan) menjorok keluar tepi bawah layar.
  const yBab = (i) => {
    const maks = document.documentElement.scrollHeight - api.tinggi();
    const t = api.titik()[i];
    const bab = document.querySelector(`.bab--${t.id}`);
    const teks = bab?.querySelector(".bab__teks");
    let y = t.y - api.tinggi() / 2 + 40;
    if (bab && teks) {
      const atas = bab.getBoundingClientRect().top + scrollY;
      const pad = parseFloat(getComputedStyle(bab).paddingTop) || 0;
      const tempel = parseFloat(getComputedStyle(teks).top) || 0;
      y = atas + pad - tempel;
    }
    return Math.max(0, Math.min(maks, y));
  };
  const bisa = () => {
    const l = api.lenis();
    return !!l && api.siap() && api.titik().length > 0 && innerWidth >= 768 && !matchMedia("(pointer: coarse)").matches;
  };
  // di atas bab pertama (halaman pembuka) gulir tetap bebas
  const dalamJangkauan = () => scrollY >= yBab(0) - api.tinggi() * 0.6;

  /** @param {number} i @param {number} [ms] */
  const lompatKe = (i, ms = LAMA_MS) => {
    const l = api.lenis();
    if (!l || i < 0 || i >= api.titik().length) return;
    tujuan = i;
    lama = ms;
    tMulai = kini();
    antre = 0;
    l.scrollTo(yBab(i), { duration: ms / 1000, easing: easeKeluar, force: true, lock: false });
  };
  // Di modul lab gulir mengikuti rel lorong: naik satu bab hanya bila gulir masih di awal modul, bukan di tengah rel.
  const diAwalLab = () => scrollY - yBab(api.labIdx) < api.tinggi() * 0.25;
  const tujuanDari = (dari, arah) => (dari >= api.labIdx && arah < 0 && !diAwalLab() && !sibuk() ? -1 : babTujuan(dari, arah, api.labIdx, api.titik().length));
  /** @param {number} arah */
  const langkah = (arah) => {
    const dari = sibuk() && tujuan >= 0 ? tujuan : api.indeks();
    const ke = tujuanDari(dari, arah);
    if (ke >= 0) lompatKe(ke);
  };

  /** @param {WheelEvent} e */
  const roda = (e) => {
    if (e.ctrlKey || e.metaKey || !e.deltaY || !bisa() || !dalamJangkauan()) return;
    const arah = Math.sign(e.deltaY);
    const dari = sibuk() && tujuan >= 0 ? tujuan : api.indeks();
    // di modul lab (gulir rel) dan di luar jangkauan: Lenis dan gulir biasa menangani
    if (tujuanDari(dari, arah) < 0) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const t = kini();
    const terkunci = sibuk();
    if (penyaring.masuk(ukuranRoda(e, api.tinggi()), t, terkunci)) {
      langkah(arah);
    } else if (terkunci && (t - tMulai) / lama >= TAMPUNG_DARI && Math.abs(e.deltaY) >= DERAU) {
      // satu niat arah ditampung di akhir transisi, dijalankan begitu transisi selesai
      if (!antre) setTimeout(() => antre && langkah(antre), Math.max(0, lama - (t - tMulai)) + 20);
      antre = arah;
    }
  };
  /** @param {KeyboardEvent} e */
  const tombol = (e) => {
    if (!TOMBOL.has(e.key) || e.ctrlKey || e.metaKey || e.altKey || interaktif(e.target) || !bisa() || !dalamJangkauan()) return;
    const n = api.titik().length;
    if (e.key === "Home" || e.key === "End") {
      const ke = e.key === "Home" ? 0 : api.labIdx - 1;
      e.preventDefault();
      lompatKe(ke, LAMA_LOMPAT_MS);
      return;
    }
    const arah = e.key === "PageUp" || e.key === "ArrowUp" || (e.key === " " && e.shiftKey) ? -1 : 1;
    const dari = sibuk() && tujuan >= 0 ? tujuan : api.indeks();
    if (tujuanDari(dari, arah) < 0) return;
    e.preventDefault();
    if (!sibuk() || kini() - tMulai > lama * TAMPUNG_DARI) langkah(arah);
  };
  addEventListener("wheel", roda, { passive: false, capture: true });
  addEventListener("keydown", tombol);
  return {
    lompatKe: (i) => lompatKe(i, Math.abs(i - api.indeks()) > 1 ? LAMA_LOMPAT_MS : LAMA_MS),
    lepas() {
      removeEventListener("wheel", roda, { capture: true });
      removeEventListener("keydown", tombol);
    }
  };
}

/**
 * Peta lompat: satu titik per bab di tepi kanan, bab aktif bertanda `aria-current`, klik atau Enter melompat.
 * Label dibaca dari judul bab di halaman (satu sumber teks dengan seksinya).
 * @param {{ id: string }[]} titik @param {(i: number) => void} saatPilih @param {string} nama
 */
export function buatPeta(titik, saatPilih, nama) {
  const nav = document.createElement("nav");
  nav.className = "peta-bab";
  nav.setAttribute("aria-label", nama);
  nav.hidden = true;
  const tombol = titik.map((t, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "peta-bab__titik";
    const judul = document.querySelector(`.bab--${t.id} .bab__judul`)?.textContent?.trim() || t.id.replace(/-/g, " ");
    b.setAttribute("aria-label", `${String(i).padStart(2, "0")} ${judul}`);
    const label = document.createElement("span");
    label.className = "peta-bab__label";
    label.setAttribute("aria-hidden", "true");
    label.textContent = judul;
    b.append(label);
    b.addEventListener("click", () => saatPilih(i));
    nav.append(b);
    return b;
  });
  document.body.append(nav);
  return {
    /** @param {number} i */
    tandai(i) {
      tombol.forEach((b, k) => (k === i ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
    },
    /** @param {boolean} v */
    tampil(v) {
      nav.hidden = !v;
    },
    hapus() {
      nav.remove();
    }
  };
}
