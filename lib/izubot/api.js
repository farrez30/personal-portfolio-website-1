// Penerus chat Izubot ke API Rust di ayam-pod (ADR 0052, 0060). Browser bicara ke situs sendiri; route Next
// meneruskan dengan IP pengunjung dan kunci proxy yang sama dengan bank, lalu mengalirkan SSE apa adanya.
import { asalApi, ipKlien } from "../bank/api.js";

export const AKSI = ["sesi", "tanya", "umpan", "kenal", "hapus"];
const BATAS_MS = { sesi: 12000, tanya: 60000, umpan: 8000, kenal: 8000, hapus: 8000 };
const BATAS_BADAN = 4096;

export function kepalaTerus(req, env = process.env) {
  const h = { "content-type": "application/json", "x-portofolio-proxy": env.BANK_API_KUNCI ?? "" };
  const ip = ipKlien(req, env);
  if (ip) h["x-klien-ip"] = ip;
  const sesi = req.headers.get("x-izubot-sesi");
  // hanya bentuk "<uuid>.<token base64url>", supaya header aneh tidak ikut diteruskan
  if (sesi && /^[0-9a-f-]{36}\.[A-Za-z0-9_-]{16,100}$/.test(sesi)) h["x-izubot-sesi"] = sesi;
  if (req.headers.get("accept")?.includes("text/event-stream")) h.accept = "text/event-stream";
  return h;
}

// Kirim ke API. Badan dibatasi 4 KB di sini juga, sebelum sampai ke server.
export async function teruskan(aksi, req, { env = process.env, ambil = fetch, signal } = {}) {
  const asal = asalApi(env);
  if (!asal || !AKSI.includes(aksi)) return null;
  const badan = await req.text();
  if (badan.length > BATAS_BADAN) return new Response(JSON.stringify({ galat: "panjang" }), { status: 413, headers: { "content-type": "application/json" } });
  const batas = AbortSignal.timeout(BATAS_MS[aksi]);
  return ambil(`${asal}/izubot/${aksi}`, {
    method: "POST",
    headers: kepalaTerus(req, env),
    body: badan,
    cache: "no-store",
    signal: signal ? AbortSignal.any([signal, batas]) : batas,
  });
}
