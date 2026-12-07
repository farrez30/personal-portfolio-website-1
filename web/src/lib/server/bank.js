// /api/bank/* di situs baru: kode tamu dicek API Rust (ADR 0052, 0060), route di sini hanya
// meneruskan supaya cookie tetap di domain situs dan zona bank-gerak tidak berubah. Sama dengan
// route Next lama tanpa jalur Payload: kode lama (HMAC di Payload) sudah tidak ada, dan pemilik
// dikenali dari login Google di proxy slice 3 (belum ada), jadi /sesi sementara hanya mengenal tamu.
import { asalApi, lokasiAman, teruskanMasuk, tanyaSesi } from '../../../../lib/bank/api.js';
import { asalSama, COOKIE_TAMU } from '../../../../lib/bank/akses.js';

const TEKS = { 'content-type': 'text/plain; charset=utf-8' };
const tanpaCache = { 'cache-control': 'no-store' };
const mati = () => new Response('Layanan kode bank sedang tidak bisa dihubungi. Coba lagi sebentar lagi.', { status: 503, headers: { ...TEKS, 'retry-after': '30' } });

/** Form /bank/masuk. Jawabannya selalu pengalihan 303 supaya form tanpa JavaScript jalan. @param {Request} req @param {{ env?: any, ambil?: typeof fetch }} [o] */
export async function masuk(req, o = {}) {
	if (!asalSama(req)) return new Response('Asal kiriman tidak dikenal.', { status: 403, headers: TEKS });
	const env = o.env ?? process.env;
	if (!asalApi(env)) return mati();
	const r = await teruskanMasuk(req, { env, ambil: o.ambil }).catch(() => null);
	const ke = r && r.status === 303 ? lokasiAman(r.lokasi, '') : null;
	if (!ke) return mati();
	const h = new Headers({ location: ke, ...tanpaCache });
	if (r?.cookie) h.set('set-cookie', r.cookie);
	return new Response(null, { status: 303, headers: h });
}

/** Ditanya zona bank-gerak dengan cookie pengunjung. Hanya peran, tanpa isi akun. @param {Request} req @param {{ env?: any, ambil?: typeof fetch }} [o] */
export async function sesi(req, o = {}) {
	const json = (/** @type {any} */ isi, status = 200) => Response.json(isi, { status, headers: tanpaCache });
	const env = o.env ?? process.env;
	if (!asalApi(env)) return json({ peran: null, galat: 'api' }, 503);
	const r = await tanyaSesi(req, { env, ambil: o.ambil }).catch(() => null);
	if (!r) return json({ peran: null, galat: 'api' }, 503);
	return r.isi?.peran === 'tamu' ? json({ peran: 'tamu', nama: r.isi.nama }) : json({ peran: null }, 401);
}

/** Keluar untuk tamu: cookie dihapus, kembali ke halaman masuk. @param {Request} req */
export function keluar(req) {
	if (!asalSama(req)) return new Response('Asal kiriman tidak dikenal.', { status: 403, headers: TEKS });
	const aman = new URL(req.url).protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
	return new Response(null, {
		status: 303,
		headers: { location: '/bank/masuk', 'set-cookie': `${COOKIE_TAMU}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${aman ? '; Secure' : ''}`, ...tanpaCache }
	});
}
