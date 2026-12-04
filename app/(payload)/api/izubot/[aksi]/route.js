import { NextResponse } from "next/server";
import { asalSama } from "@/lib/bank/akses";
import { AKSI, teruskan } from "@/lib/izubot/api";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Chat Izubot: /api/izubot/{sesi,tanya,umpan,kenal,hapus} diteruskan ke API Rust di ayam-pod. Hanya dari situs ini
// sendiri (Origin), jawaban SSE dialirkan apa adanya, dan pengunjung yang menutup tab membatalkan panggilan ke API.
export async function POST(req, { params }) {
  const { aksi } = await params;
  if (!AKSI.includes(aksi)) return NextResponse.json({ galat: "tidak_ada" }, { status: 404 });
  if (!asalSama(req)) return NextResponse.json({ galat: "asal" }, { status: 403 });
  const r = await teruskan(aksi, req, { signal: req.signal }).catch(() => null);
  if (!r) return NextResponse.json({ galat: "layanan" }, { status: 503, headers: { "retry-after": "30" } });
  const jenis = r.headers.get("content-type") ?? "application/json";
  const kepala = { "content-type": jenis, "cache-control": "no-store" };
  if (jenis.includes("text/event-stream")) Object.assign(kepala, { "cache-control": "no-cache, no-transform", "x-accel-buffering": "no" });
  const ra = r.headers.get("retry-after");
  if (ra) kepala["retry-after"] = ra;
  return new Response(r.status === 204 ? null : r.body, { status: r.status, headers: kepala });
}
