import { NextResponse } from "next/server";
import { getPayload } from "payload";
import config from "@payload-config";
import { asalSama, buatPenahan, buatTiket, COOKIE_TAMU, kodeBerlaku, kunciBank, sidikKode, UMUR_TIKET } from "@/lib/bank/akses";
import { asalApi, lokasiAman, teruskanMasuk } from "@/lib/bank/api";

export const dynamic = "force-dynamic";

const penahan = buatPenahan();

// Form di /bank/masuk (zona bank-gerak) mengirim kodenya ke sini. Jawabannya selalu pengalihan,
// supaya form biasa tanpa JavaScript tetap jalan.
export async function POST(req) {
  const url = new URL(req.url);
  const ke = (jalur) => NextResponse.redirect(`${url.origin}${jalur}`, 303);
  if (!asalSama(req)) return new NextResponse("Asal kiriman tidak dikenal.", { status: 403 });
  if (asalApi()) return lewatApi(req, url);

  const alamat = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "tanpa-alamat";
  if (penahan.tertahan(alamat)) return ke("/bank/masuk?galat=tahan");

  const form = await req.formData().catch(() => null);
  const kode = form?.get("kode");
  if (typeof kode !== "string" || !kode.trim()) return ke("/bank/masuk?galat=kosong");

  const payload = await getPayload({ config });
  const kunci = kunciBank(payload.secret);
  const { docs } = await payload.find({
    collection: "kode-bank",
    where: { sidik: { equals: sidikKode(kode, kunci) } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    showHiddenFields: true,
  });
  const doc = docs[0];
  if (!kodeBerlaku(doc)) {
    penahan.gagal(alamat);
    return ke("/bank/masuk?galat=salah");
  }

  await payload.update({
    collection: "kode-bank",
    id: doc.id,
    data: { terakhirMasuk: new Date().toISOString() },
    overrideAccess: true,
    depth: 0,
  });
  const r = ke("/bank");
  r.cookies.set(COOKIE_TAMU, buatTiket({ id: doc.id }, kunci), {
    httpOnly: true,
    secure: url.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: UMUR_TIKET,
  });
  return r;
}

// Sejak slice 2 tulis ulang: kode dicek API Rust bila BANK_API_ASAL diisi. Penahan tebakan ada di
// sana (database, per IP pengunjung), jadi penahan di memori di atas tidak dipakai di jalur ini.
async function lewatApi(req, url) {
  const r = await teruskanMasuk(req).catch(() => null);
  const ke = r && r.status === 303 ? lokasiAman(r.lokasi, url.origin) : null;
  if (!ke) {
    return new NextResponse("Layanan kode bank sedang tidak bisa dihubungi. Coba lagi sebentar lagi.", {
      status: 503,
      headers: { "retry-after": "30" },
    });
  }
  const jawab = NextResponse.redirect(ke, 303);
  if (r.cookie) jawab.headers.set("set-cookie", r.cookie);
  return jawab;
}
