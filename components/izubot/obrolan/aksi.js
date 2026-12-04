// Aksi yang boleh diminta jawaban Izubot (ADR 0045): enum yang dicek di server dan dicek lagi di sini. Injeksi prompt
// dianggap bisa berhasil, jadi yang paling jauh bisa ia lakukan hanya menggulir halaman ini, membuka kontak, atau
// memutar petunjuk kapur. Tidak ada URL, HTML, atau selektor dari model yang dipakai mentah.

export const TARGET = ["atas", "cerita", "kerja", "teknologi", "klien", "kontak"];
// id dari SKENARIO di components/pembuka/skenario.js
export const PETUNJUK = ["beranda-imersif", "imersif-kontak", "ringan-atas", "ringan-kerja", "ringan-kontak", "arsip-rak-imersif", "arsip-rak-ringan"];

export function sahkan(a) {
  if (!a || typeof a !== "object") return null;
  if (a.jenis === "scroll_to" && TARGET.includes(a.target)) return { jenis: "scroll_to", target: a.target };
  if (a.jenis === "open_contact") return { jenis: "open_contact" };
  if (a.jenis === "show_hint" && PETUNJUK.includes(a.id)) return { jenis: "show_hint", id: a.id };
  return null;
}

// Selektor tiap target per mode. Yang pertama terlihat (offsetParent) dipakai: mode Ringan dan Imersif punya
// bagian berbeda di beranda yang sama.
const SELEKTOR = {
  cerita: ["#cerita"],
  kerja: { ringan: ["#kerja"], imersif: ["#cerita", "#kerja"] },
  teknologi: ["#teknologi"],
  klien: ["#klien"],
  kontak: { ringan: ["#kontak-ringan", "#kontak"], imersif: ["#kontak", "#kontak-ringan"] },
};

export function selektor(target, mode = "imersif") {
  const s = SELEKTOR[target];
  if (!s) return [];
  return Array.isArray(s) ? s : (s[mode] ?? s.imersif);
}

// Label tombol aksi (1-3 kata).
export function labelAksi(a, bahasa) {
  const L = {
    en: { atas: "Back to top", cerita: "See the story", kerja: "See the work", teknologi: "See the stack", klien: "See clients", kontak: "Go to contact", open_contact: "Open contact", show_hint: "Show me how" },
    id: { atas: "Ke atas", cerita: "Lihat cerita", kerja: "Lihat karya", teknologi: "Lihat teknologi", klien: "Lihat klien", kontak: "Ke kontak", open_contact: "Buka kontak", show_hint: "Tunjukkan" },
  }[bahasa === "id" ? "id" : "en"];
  if (a.jenis === "scroll_to") return L[a.target];
  return L[a.jenis];
}

// Jalankan aksi di halaman. Mengembalikan arah tunjuk untuk Izubot ("kiri" | "atas" | null), atau false bila
// tujuan tidak ada di halaman ini (lalu pemanggil boleh membawa pengunjung ke beranda).
export function jalankan(a, { dok = document, jendela = window } = {}) {
  const v = sahkan(a);
  if (!v) return false;
  const mode = dok.documentElement.dataset.mode === "ringan" ? "ringan" : "imersif";
  const halus = jendela.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  if (v.jenis === "show_hint") {
    jendela.dispatchEvent(new jendela.CustomEvent("petunjuk:buka", { detail: { id: v.id } }));
    return "kiri";
  }
  const target = v.jenis === "open_contact" ? "kontak" : v.target;
  if (target === "atas") {
    jendela.scrollTo({ top: 0, behavior: halus });
    return "atas";
  }
  const el = selektor(target, mode).map((s) => dok.querySelector(s)).find((e) => e && e.offsetParent !== null);
  if (!el) return false;
  el.scrollIntoView({ behavior: halus, block: "start" });
  if (v.jenis === "open_contact") {
    // fokus ke isian pertama sesudah gulir selesai, tanpa menggulir lagi
    jendela.setTimeout(() => el.querySelector("input, textarea, button")?.focus({ preventScroll: true }), halus === "smooth" ? 700 : 0);
  }
  return el.getBoundingClientRect().top < 0 ? "atas" : "kiri";
}
