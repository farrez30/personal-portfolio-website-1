// Penerus ke API Rust di ayam-pod (slice 2 tulis ulang, ADR 0052). Kode tamu sekarang dicek di sana;
// route Next di /api/bank/* hanya meneruskan, supaya cookie tetap di domain situs dan zona bank-gerak
// tidak perlu berubah. API memercayai IP pengunjung dari x-klien-ip hanya bila kunci proxy cocok;
// tanpa itu semua tamu tampak sebagai IP Vercel dan satu penebak mengunci semuanya.

export const asalApi = (env = process.env) => env.BANK_API_ASAL?.trim().replace(/\/+$/, "") || null;

const BATAS_MS = 8000;

// Di ayam-pod (ADR 0063) situs hanya bisa dicapai lewat Cloudflare Tunnel. Cloudflare menimpa cf-connecting-ip,
// tetapi meneruskan x-real-ip dan awal x-forwarded-for apa adanya dari pengunjung, jadi keduanya tidak dipakai.
export function ipKlien(req, env = process.env) {
  if (env.IP_DARI_CLOUDFLARE === "1") return req.headers.get("cf-connecting-ip")?.trim() || "";
  const real = req.headers.get("x-real-ip")?.trim();
  if (real) return real;
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
}

function kepala(req, env) {
  const h = { "x-portofolio-proxy": env.BANK_API_KUNCI ?? "" };
  const ip = ipKlien(req, env);
  if (ip) h["x-klien-ip"] = ip;
  return h;
}

// Hanya cookie tamu yang dikirim ke API; cookie lain (sesi CMS, analitik) tidak perlu ke sana.
export function cookieTamu(req) {
  const isi = req.headers.get("cookie") ?? "";
  const p = isi.split(";").map((s) => s.trim()).find((s) => s.startsWith("bank-tamu="));
  return p ?? "";
}

/** POST /bank/masuk ke API. Jawabannya pengalihan relatif dan Set-Cookie, diteruskan apa adanya. */
export async function teruskanMasuk(req, { env = process.env, ambil = fetch } = {}) {
  const asal = asalApi(env);
  const r = await ambil(`${asal}/bank/masuk`, {
    method: "POST",
    headers: { ...kepala(req, env), "content-type": "application/x-www-form-urlencoded" },
    body: await req.text(),
    redirect: "manual",
    signal: AbortSignal.timeout(BATAS_MS),
  });
  return { status: r.status, lokasi: r.headers.get("location"), cookie: r.headers.get("set-cookie"), teks: r.status >= 400 ? await r.text() : "" };
}

/** GET /bank/sesi ke API dengan cookie tamu saja. */
export async function tanyaSesi(req, { env = process.env, ambil = fetch } = {}) {
  const asal = asalApi(env);
  const r = await ambil(`${asal}/bank/sesi`, {
    headers: { ...kepala(req, env), cookie: cookieTamu(req) },
    cache: "no-store",
    signal: AbortSignal.timeout(BATAS_MS),
  });
  const isi = await r.json().catch(() => ({ peran: null }));
  return { status: r.status, isi };
}

/** Lokasi dari API selalu jalur relatif; selain itu dianggap rusak, supaya tidak jadi pengalih terbuka. */
export function lokasiAman(lokasi, origin) {
  if (typeof lokasi !== "string" || !lokasi.startsWith("/bank") || lokasi.startsWith("//")) return null;
  return `${origin}${lokasi}`;
}
