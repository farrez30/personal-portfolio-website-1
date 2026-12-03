import { NextResponse } from "next/server";
import { getPayload } from "payload";
import config from "@payload-config";
import { bacaTiket, COOKIE_TAMU, kodeBerlaku, kunciBank } from "@/lib/bank/akses";
import { asalApi, tanyaSesi } from "@/lib/bank/api";

export const dynamic = "force-dynamic";

// Ditanya server zona bank-gerak dengan cookie pengunjung yang diteruskan. Zona tidak memegang
// rahasia apa pun: pemilik dikenali dari sesi CMS (payload-token), tamu dari tiket bank-tamu.
// Jawabannya hanya peran, tanpa isi akun.
export async function GET(req) {
  const jawab = (isi, status = 200) => NextResponse.json(isi, { status, headers: { "cache-control": "no-store" } });
  const payload = await getPayload({ config });

  const { user } = await payload.auth({ headers: req.headers }).catch(() => ({ user: null }));
  if (user?.collection === "users") return jawab({ peran: "pemilik" });

  // Tamu dicek API Rust bila BANK_API_ASAL diisi (slice 2 tulis ulang); pemilik tetap dari sesi CMS.
  if (asalApi()) {
    const r = await tanyaSesi(req).catch(() => null);
    if (!r) return jawab({ peran: null, galat: "api" }, 503);
    return r.isi?.peran === "tamu" ? jawab({ peran: "tamu", nama: r.isi.nama }) : jawab({ peran: null }, 401);
  }

  const id = bacaTiket(req.cookies.get(COOKIE_TAMU)?.value, kunciBank(payload.secret));
  if (id) {
    const doc = await payload
      .findByID({ collection: "kode-bank", id, depth: 0, overrideAccess: true, disableErrors: true })
      .catch(() => null);
    if (kodeBerlaku(doc)) return jawab({ peran: "tamu", nama: doc.nama });
  }
  return jawab({ peran: null }, 401);
}
