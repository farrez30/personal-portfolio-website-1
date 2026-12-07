// /api/izubot/{sesi,tanya,umpan,kenal,hapus} di situs baru (slice 9): diteruskan ke API Rust di ayam-pod lewat
// lib/izubot/api.js yang sama dengan situs lama. Hanya dari situs ini sendiri (Origin), jawaban SSE dialirkan apa
// adanya, dan pengunjung yang menutup tab membatalkan panggilan ke API.
import { AKSI, teruskan } from '../../../../lib/izubot/api.js';
import { asalSama } from '../../../../lib/bank/akses.js';

const json = (/** @type {any} */ isi, /** @type {number} */ status, /** @type {Record<string,string>} */ kepala = {}) =>
	Response.json(isi, { status, headers: { 'cache-control': 'no-store', ...kepala } });

/**
 * @param {string} aksi @param {Request} req
 * @param {{ env?: any, ambil?: typeof fetch }} [o]
 */
export async function izubot(aksi, req, o = {}) {
	if (!AKSI.includes(aksi)) return json({ galat: 'tidak_ada' }, 404);
	if (!asalSama(req)) return json({ galat: 'asal' }, 403);
	const r = await teruskan(aksi, req, { env: o.env ?? process.env, ambil: o.ambil, signal: req.signal }).catch(() => null);
	if (!r) return json({ galat: 'layanan' }, 503, { 'retry-after': '30' });
	const jenis = r.headers.get('content-type') ?? 'application/json';
	/** @type {Record<string, string>} */
	const kepala = { 'content-type': jenis, 'cache-control': 'no-store' };
	if (jenis.includes('text/event-stream')) Object.assign(kepala, { 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no' });
	const ra = r.headers.get('retry-after');
	if (ra) kepala['retry-after'] = ra;
	return new Response(r.status === 204 ? null : r.body, { status: r.status, headers: kepala });
}
