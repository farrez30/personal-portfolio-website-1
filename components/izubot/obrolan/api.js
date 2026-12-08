// Klien API chat Izubot. Browser hanya bicara ke route situs sendiri (/api/izubot/*); route itu meneruskan ke API Rust
// di ayam-pod dengan IP pengunjung dan kunci proxy (sama seperti bank, ADR 0060).
import { bacaAliran } from "./sse.js";

const DASAR = "/api/izubot";

export class GalatApi extends Error {
  constructor(kode, status, cobaLagi = 0) {
    super(kode);
    this.kode = kode;
    this.status = status;
    this.cobaLagi = cobaLagi;
  }
}

async function kirimJson(jalur, isi, { sesi, ambil = fetch, signal } = {}) {
  let r;
  try {
    r = await ambil(`${DASAR}/${jalur}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(sesi ? { "x-izubot-sesi": sesi } : {}) },
      body: JSON.stringify(isi ?? {}),
      signal,
    });
  } catch (e) {
    if (e?.name === "AbortError") throw e;
    throw new GalatApi("jaringan", 0);
  }
  if (r.ok) return r.status === 204 ? null : r.json().catch(() => null);
  const badan = await r.json().catch(() => ({}));
  throw new GalatApi(badan.galat ?? (r.status === 429 ? "laju" : r.status === 401 ? "sesi" : "layanan"), r.status, Number(r.headers.get("retry-after")) || 0);
}

export const sesiHeader = (data) => (data?.sesi && data?.token ? `${data.sesi}.${data.token}` : null);

export function mulaiSesi({ perangkat, bahasa, turnstile }, opsi) {
  return kirimJson("sesi", { perangkat, bahasa, turnstile }, opsi);
}

// Kirim pertanyaan, panggil terima({event, data}) untuk tiap peristiwa SSE.
export async function tanya({ sesi, pesan, bahasa, halaman }, terima, { ambil = fetch, signal } = {}) {
  let r;
  try {
    r = await ambil(`${DASAR}/tanya`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "text/event-stream", "x-izubot-sesi": sesi },
      body: JSON.stringify({ pesan, bahasa, halaman }),
      signal,
    });
  } catch (e) {
    if (e?.name === "AbortError") throw e;
    throw new GalatApi("jaringan", 0);
  }
  if (!r.ok || !r.headers.get("content-type")?.includes("text/event-stream")) {
    const badan = await r.json().catch(() => ({}));
    throw new GalatApi(badan.galat ?? (r.status === 429 ? "laju" : r.status === 401 ? "sesi" : "layanan"), r.status, Number(r.headers.get("retry-after")) || 0);
  }
  await bacaAliran(r, terima);
}

export const umpan = (sesi, id_pesan, nilai, opsi) => kirimJson("umpan", { id_pesan, nilai }, { ...opsi, sesi });
export const kenal = (sesi, isi, opsi) => kirimJson("kenal", isi, { ...opsi, sesi });
export const hapusSesi = (sesi, opsi) => kirimJson("hapus", {}, { ...opsi, sesi });

// Turnstile dimuat hanya saat chat pertama kali dibuka. Token sekali pakai, jadi widget dibuat ulang tiap sesi baru.
let skrip = null;
export function muatTurnstile(dok = document) {
  if (typeof window !== "undefined" && window.turnstile) return Promise.resolve(window.turnstile);
  skrip ??= new Promise((ok, gagal) => {
    const s = dok.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => (window.turnstile ? ok(window.turnstile) : gagal(new Error("turnstile")));
    s.onerror = () => {
      skrip = null;
      gagal(new Error("turnstile"));
    };
    dok.head.append(s);
  });
  return skrip;
}

// Minta satu token Turnstile di wadah tersembunyi (mode managed: kebanyakan pengunjung tidak melihat apa pun).
// Batas batasMs hanya untuk cek tanpa interaksi. Di halaman dunia 3D cek itu bisa lebih dari 20 detik (diukur 7 Des
// 2026 di farrez.dev: tanpa sinyal apa pun selama 20 detik), jadi batasnya 60 detik. Begitu Turnstile minta dicentang, jam itu dihentikan dan kita
// menunggu pengunjung; batasnya ikut Turnstile sendiri (timeout-callback dan expired-callback). Dulu jam 20 detik
// tetap jalan, jadi kotak centang dihapus beberapa detik setelah muncul.
export async function tokenTurnstile(wadah, kunciSitus, bahasa, batasMs = 60000) {
  const ts = await muatTurnstile();
  return new Promise((ok, gagal) => {
    let id = null;
    let selesai = false;
    // Widget yang sudah dihapus bisa dicoba ulang sendiri oleh Turnstile (reset) dan melempar di konsol, jadi hapus tanpa melempar.
    const bersihkan = () => {
      try {
        ts.remove(id);
      } catch {}
    };
    const akhiri = (galat, token) => {
      if (selesai) return;
      selesai = true;
      clearTimeout(jam);
      if (galat && id != null) bersihkan();
      if (galat) gagal(new Error("turnstile"));
      else {
        ok(token);
        setTimeout(bersihkan, 0);
      }
    };
    const jam = setTimeout(() => akhiri(true), batasMs);
    id = ts.render(wadah, {
      sitekey: kunciSitus,
      language: bahasa === "id" ? "id" : "en",
      appearance: "interaction-only",
      callback: (t) => akhiri(false, t),
      "before-interactive-callback": () => clearTimeout(jam),
      // Coba ulang kita sendiri yang atur (satu kali di Obrolan.jsx); true = galat sudah ditangani, tidak dicatat di konsol.
      retry: "never",
      "refresh-expired": "never",
      "refresh-timeout": "never",
      "error-callback": () => (akhiri(true), true),
      "timeout-callback": () => akhiri(true),
      "expired-callback": () => akhiri(true),
    });
    // Galat yang datang sebelum render() kembali belum sempat menghapus widget (id belum ada).
    if (selesai) bersihkan();
  });
}
