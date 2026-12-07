import { describe, expect, it } from 'vitest';
import { keluar, masuk, sesi } from './bank.js';

const env = { BANK_API_ASAL: 'https://api.test', BANK_API_KUNCI: 'kunci' };
const form = (/** @type {Record<string,string>} */ h = {}) =>
	new Request('https://situs.test/api/bank/masuk', { method: 'POST', body: 'kode=abc', headers: { origin: 'https://situs.test', host: 'situs.test', 'content-type': 'application/x-www-form-urlencoded', ...h } });
/** @param {(url: string, o: any) => Response} f */
const palsu = (f) => /** @type {typeof fetch} */ ((u, o) => Promise.resolve(f(String(u), o)));

describe('masuk', () => {
	it('kode benar: 303 ke /bank dengan cookie dari API; IP dan kunci proxy ikut ke API', async () => {
		let lihat = /** @type {any} */ (null);
		const r = await masuk(form({ 'cf-connecting-ip': '1.2.3.4' }), {
			env: { ...env, IP_DARI_CLOUDFLARE: '1' },
			ambil: palsu((u, o) => { lihat = { u, o }; return new Response(null, { status: 303, headers: { location: '/bank', 'set-cookie': 'bank-tamu=t; Path=/; HttpOnly' } }); })
		});
		expect(r.status).toBe(303);
		expect(r.headers.get('location')).toBe('/bank');
		expect(r.headers.get('set-cookie')).toBe('bank-tamu=t; Path=/; HttpOnly');
		expect(lihat.u).toBe('https://api.test/bank/masuk');
		expect(lihat.o.headers['x-klien-ip']).toBe('1.2.3.4');
		expect(lihat.o.headers['x-portofolio-proxy']).toBe('kunci');
	});
	it('kode salah: pengalihan galat dari API diteruskan tanpa cookie', async () => {
		const r = await masuk(form(), { env, ambil: palsu(() => new Response(null, { status: 303, headers: { location: '/bank/masuk?galat=salah' } })) });
		expect(r.headers.get('location')).toBe('/bank/masuk?galat=salah');
		expect(r.headers.has('set-cookie')).toBe(false);
	});
	it('asal kiriman lain atau tanpa Origin ditolak 403 dan API tidak dipanggil', async () => {
		let n = 0;
		const ambil = palsu(() => { n++; return new Response(null, { status: 303, headers: { location: '/bank' } }); });
		expect((await masuk(form({ origin: 'https://jahat.test' }), { env, ambil })).status).toBe(403);
		const tanpa = new Request('https://situs.test/api/bank/masuk', { method: 'POST', body: 'kode=a', headers: { host: 'situs.test' } });
		expect((await masuk(tanpa, { env, ambil })).status).toBe(403);
		expect(n).toBe(0);
	});
	it.each([
		['lokasi dari luar', 'https://jahat.test/'],
		['lokasi protokol-relatif', '//jahat.test'],
		['lokasi bukan /bank', '/admin'],
		['lokasi kosong', '']
	])('pengalih terbuka dicegah: %s jadi 503', async (_n, lokasi) => {
		const r = await masuk(form(), { env, ambil: palsu(() => new Response(null, { status: 303, headers: lokasi ? { location: lokasi } : {} })) });
		expect(r.status).toBe(503);
		expect(r.headers.has('location')).toBe(false);
	});
	it('API mati, 500, atau lambat: 503 dengan retry-after; tanpa BANK_API_ASAL juga 503', async () => {
		expect((await masuk(form(), { env, ambil: /** @type {any} */ (() => Promise.reject(new Error('x'))) })).status).toBe(503);
		expect((await masuk(form(), { env, ambil: palsu(() => new Response('galat', { status: 500 })) })).status).toBe(503);
		const r = await masuk(form(), { env: {}, ambil: palsu(() => new Response(null, { status: 303 })) });
		expect(r.status).toBe(503);
		expect(r.headers.get('retry-after')).toBe('30');
	});
});

describe('sesi', () => {
	const minta = new Request('https://situs.test/api/bank/sesi', { headers: { cookie: 'bank-tamu=t; lain=rahasia' } });
	it('tamu: peran dan nama; hanya cookie bank-tamu yang dikirim ke API', async () => {
		let kuki = '';
		const r = await sesi(minta, { env, ambil: palsu((_u, o) => { kuki = o.headers.cookie; return Response.json({ peran: 'tamu', nama: 'Zidni' }); }) });
		expect(r.status).toBe(200);
		expect(await r.json()).toEqual({ peran: 'tamu', nama: 'Zidni' });
		expect(kuki).toBe('bank-tamu=t');
		expect(r.headers.get('cache-control')).toBe('no-store');
	});
	it('bukan tamu: 401; peran lain dari API tidak dipercaya; isi akun tidak bocor', async () => {
		for (const isi of [{ peran: null }, { peran: 'pemilik' }, {}, { peran: 'tamu-palsu', rahasia: 'x' }]) {
			const r = await sesi(minta, { env, ambil: palsu(() => Response.json(isi)) });
			expect(r.status).toBe(401);
			expect(await r.json()).toEqual({ peran: null });
		}
	});
	it('API mati atau jawabannya bukan JSON: 401 atau 503, bukan galat mentah', async () => {
		expect((await sesi(minta, { env, ambil: /** @type {any} */ (() => Promise.reject(new Error('x'))) })).status).toBe(503);
		expect((await sesi(minta, { env, ambil: palsu(() => new Response('<html>', { status: 502 })) })).status).toBe(401);
		expect((await sesi(minta, { env: {}, ambil: palsu(() => Response.json({})) })).status).toBe(503);
	});
});

describe('keluar', () => {
	it('menghapus cookie tamu dan kembali ke halaman masuk; Secure hanya lewat https', () => {
		const r = keluar(new Request('https://situs.test/api/bank/keluar', { method: 'POST', headers: { origin: 'https://situs.test', host: 'situs.test' } }));
		expect(r.status).toBe(303);
		expect(r.headers.get('location')).toBe('/bank/masuk');
		expect(r.headers.get('set-cookie')).toMatch(/^bank-tamu=; Path=\/; Max-Age=0; HttpOnly; SameSite=Lax; Secure$/);
		const lokal = keluar(new Request('http://localhost/api/bank/keluar', { method: 'POST', headers: { origin: 'http://localhost', host: 'localhost' } }));
		expect(lokal.headers.get('set-cookie')).not.toContain('Secure');
	});
	it('asal lain ditolak', () => {
		expect(keluar(new Request('https://situs.test/x', { method: 'POST', headers: { origin: 'https://jahat.test', host: 'situs.test' } })).status).toBe(403);
	});
});
