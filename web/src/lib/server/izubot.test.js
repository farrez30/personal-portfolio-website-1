import { describe, expect, it } from 'vitest';
import { izubot } from './izubot.js';

const env = { BANK_API_ASAL: 'https://api.test', BANK_API_KUNCI: 'kunci' };
const SESI = '0123456789abcdef0123456789abcdef0123.abcdefghijklmnopqrstuvwx';
const minta = (/** @type {object} */ h = {}, /** @type {string} */ badan = '{"pesan":"halo"}') =>
	new Request('https://situs.test/api/izubot/tanya', { method: 'POST', body: badan, headers: { origin: 'https://situs.test', host: 'situs.test', 'content-type': 'application/json', ...h } });
/** @param {(u: string, o: any) => Response | Promise<Response>} f */
const palsu = (f) => /** @type {typeof fetch} */ ((u, o) => Promise.resolve(f(String(u), o)));
const sse = (/** @type {string[]} */ bagian) => new Response(new ReadableStream({ start(c) { const e = new TextEncoder(); bagian.forEach((b) => c.enqueue(e.encode(b))); c.close(); } }), { headers: { 'content-type': 'text/event-stream' } });

describe('izubot: jalur sah', () => {
	it('JSON diteruskan ke /izubot/<aksi> dengan kunci proxy dan IP; sesi sah ikut', async () => {
		let lihat = /** @type {any} */ (null);
		const r = await izubot('sesi', minta({ 'x-izubot-sesi': SESI, 'x-real-ip': '9.9.9.9' }), { env, ambil: palsu((u, o) => { lihat = { u, o }; return Response.json({ ok: 1 }); }) });
		expect(r.status).toBe(200);
		expect(await r.json()).toEqual({ ok: 1 });
		expect(lihat.u).toBe('https://api.test/izubot/sesi');
		expect(lihat.o.headers['x-portofolio-proxy']).toBe('kunci');
		expect(lihat.o.headers['x-izubot-sesi']).toBe(SESI);
		expect(r.headers.get('cache-control')).toBe('no-store');
	});
	it('SSE dialirkan utuh, tanpa buffer di proxy', async () => {
		const r = await izubot('tanya', minta({ accept: 'text/event-stream' }), { env, ambil: palsu(() => sse(['data: {"a":1}\n\n', 'data: [selesai]\n\n'])) });
		expect(r.headers.get('content-type')).toBe('text/event-stream');
		expect(r.headers.get('x-accel-buffering')).toBe('no');
		expect(r.headers.get('cache-control')).toBe('no-cache, no-transform');
		expect(await r.text()).toBe('data: {"a":1}\n\ndata: [selesai]\n\n');
	});
	it('retry-after dan status dari API diteruskan; 204 tanpa badan', async () => {
		const r = await izubot('tanya', minta(), { env, ambil: palsu(() => new Response('x', { status: 429, headers: { 'retry-after': '12' } })) });
		expect([r.status, r.headers.get('retry-after')]).toEqual([429, '12']);
		const k = await izubot('hapus', minta(), { env, ambil: palsu(() => new Response(null, { status: 204 })) });
		expect(k.status).toBe(204);
	});
});

describe('izubot: jalur gagal dan edge case', () => {
	it('aksi tak dikenal 404 tanpa memanggil API; asal lain atau tanpa Origin 403', async () => {
		let n = 0;
		const ambil = palsu(() => { n++; return Response.json({}); });
		expect((await izubot('rahasia', minta(), { env, ambil })).status).toBe(404);
		expect((await izubot('tanya', minta({ origin: 'https://jahat.test' }), { env, ambil })).status).toBe(403);
		const tanpa = new Request('https://situs.test/x', { method: 'POST', body: '{}', headers: { host: 'situs.test' } });
		expect((await izubot('tanya', tanpa, { env, ambil })).status).toBe(403);
		expect(n).toBe(0);
	});
	it('badan lebih dari 4 KB ditolak 413 sebelum sampai ke API', async () => {
		let n = 0;
		const r = await izubot('tanya', minta({}, JSON.stringify({ pesan: 'x'.repeat(5000) })), { env, ambil: palsu(() => { n++; return Response.json({}); }) });
		expect(r.status).toBe(413);
		expect(n).toBe(0);
	});
	it('API mati atau BANK_API_ASAL kosong: 503 dengan retry-after', async () => {
		const mati = await izubot('tanya', minta(), { env, ambil: /** @type {any} */ (() => Promise.reject(new Error('x'))) });
		expect([mati.status, mati.headers.get('retry-after')]).toEqual([503, '30']);
		expect((await izubot('tanya', minta(), { env: {}, ambil: palsu(() => Response.json({})) })).status).toBe(503);
	});
	it('header sesi aneh tidak diteruskan', async () => {
		let kepala = /** @type {any} */ (null);
		await izubot('tanya', minta({ 'x-izubot-sesi': 'bukan-bentuk-sah; DROP' }), { env, ambil: palsu((_u, o) => { kepala = o.headers; return Response.json({}); }) });
		expect(kepala['x-izubot-sesi']).toBeUndefined();
	});
});
