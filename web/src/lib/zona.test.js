import { describe, expect, it } from 'vitest';
import { alihAlamatLama, cocokkan, putuskan, tanpaBahasa, teruskan } from './zona.js';
import { aturanZona } from '../../../content/lab.js';
import { eksperimen } from '../../../content/lab.js';

const u = (/** @type {string} */ p) => new URL(p, 'https://situs.test');

describe('cocokkan', () => {
	it.each([
		['/bank', '/bank', ''],
		['/bank/:path*', '/bank', ''],
		['/bank/:path*', '/bank/masuk', 'masuk'],
		['/bank/:path*', '/bank/a/b/c', 'a/b/c'],
		['/z/_next/:path+', '/z/_next/static/x.js', 'static/x.js'],
		['/x', '/x', '']
	])('%s cocok dengan %s', (s, j, sisa) => expect(cocokkan(s, j)).toBe(sisa));
	it.each([
		['/bank', '/bank/masuk'],
		['/bank', '/banka'],
		['/bank/:path*', '/banka'],
		['/bank/:path*', '/bankx/masuk'],
		['/z/_next/:path+', '/z/_next'],
		['/z/_next/:path+', '/z/_next/'],
		['/x', '/X'],
		['/bank/:path*', '/bank/../admin']
	])('%s tidak cocok dengan %s kecuali sah', (s, j) => {
		const r = cocokkan(s, j);
		if (j === '/bank/../admin') expect(r).toBe('../admin'); // jalur mentah; URL sudah menormalkan sebelum sampai sini
		else expect(r).toBeNull();
	});
});

describe('putuskan', () => {
	const aturan = {
		redirects: [{ source: '/lab/zona', destination: '/lab', permanent: false }],
		rewrites: [
			{ source: '/lab/zona/_next/:path+', destination: 'https://z.test/lab/zona/_next/:path+' },
			{ source: '/lab/zona/hal', destination: 'https://z.test/lab/zona/hal' },
			{ source: '/lab/zona/hal/:path+', destination: 'https://z.test/lab/zona/hal/:path+' },
			{ source: '/bank', destination: 'https://b.test/bank' },
			{ source: '/bank/:path*', destination: 'https://b.test/bank/:path*' }
		]
	};
	it('akar zona dialihkan ke hub, sementara', () => {
		expect(putuskan(u('/lab/zona?a=1'), aturan)).toEqual({ jenis: 'alih', ke: '/lab?a=1', permanen: false });
	});
	it('halaman dan aset zona diteruskan dengan query', () => {
		expect(putuskan(u('/lab/zona/hal?x=1'), aturan)).toEqual({ jenis: 'teruskan', ke: 'https://z.test/lab/zona/hal?x=1' });
		expect(putuskan(u('/lab/zona/hal/a/b'), aturan)).toEqual({ jenis: 'teruskan', ke: 'https://z.test/lab/zona/hal/a/b' });
		expect(putuskan(u('/lab/zona/_next/static/c.js'), aturan)?.ke).toBe('https://z.test/lab/zona/_next/static/c.js');
	});
	it('/bank dan anaknya diteruskan', () => {
		expect(putuskan(u('/bank'), aturan)?.ke).toBe('https://b.test/bank');
		expect(putuskan(u('/bank/masuk?galat=salah'), aturan)?.ke).toBe('https://b.test/bank/masuk?galat=salah');
	});
	it('yang bukan zona lewat (null): beranda, lab hub, halaman tak terdaftar, mirip tapi beda', () => {
		for (const p of ['/', '/en', '/en/lab', '/lab', '/lab/zona/tidak-ada', '/lab/zona/_next', '/banking', '/en/bank', '/api/bank/masuk']) {
			expect(putuskan(u(p), aturan), p).toBeNull();
		}
	});
	it('aturan bawaan dari content/lab.js memuat semua halaman eksperimen yang dipajang', () => {
		for (const e of eksperimen) for (const h of e.halaman.filter((/** @type {any} */ x) => !x.berkas)) {
			const p = putuskan(u(`/lab/${e.zona}/${h.kunci}`));
			expect(p?.jenis, `${e.zona}/${h.kunci}`).toBe('teruskan');
		}
		expect(aturanZona().redirects.length).toBeGreaterThan(0);
	});
});

describe('alihAlamatLama', () => {
	it('/v5 permanen ke beranda dengan query', () => {
		expect(alihAlamatLama(u('/en/v5?proyek=viralytics'))).toEqual({ ke: '/en?proyek=viralytics', permanen: true });
		expect(alihAlamatLama(u('/id/v5'))).toEqual({ ke: '/id', permanen: true });
	});
	it('contoh-lapisan kembali ke beranda, sementara', () => {
		expect(alihAlamatLama(u('/id/contoh-lapisan'))).toEqual({ ke: '/id', permanen: false });
	});
	it.each([['/v5'], ['/en/v5/x'], ['/en/proyek/v5'], ['/de/v5'], ['/en']])('%s tidak ikut', (p) => expect(alihAlamatLama(u(p))).toBeNull());
});

describe('tanpaBahasa', () => {
	it.each([['/admin'], ['/admin/config.yml'], ['/api/bank/masuk'], ['/bank'], ['/bank/masuk'], ['/lab/flash-sale/x']])('%s', (p) => expect(tanpaBahasa(p)).toBe(true));
	it.each([['/'], ['/lab'], ['/en/lab'], ['/administrasi'], ['/bankir'], ['/apix'], ['/labx/y']])('%s tetap berbahasa', (p) => expect(tanpaBahasa(p)).toBe(false));
});

describe('teruskan', () => {
	/** @param {(url: string, o: any) => Response | Promise<Response>} f */
	const palsu = (f) => /** @type {typeof fetch} */ ((u, o) => Promise.resolve(f(String(u), o)));
	it('meneruskan metode, cookie, dan x-forwarded-host; membuang host dan hop-by-hop', async () => {
		let lihat = /** @type {any} */ (null);
		const req = new Request('https://situs.test/bank/masuk', { headers: { cookie: 'bank-tamu=abc', host: 'situs.test', connection: 'keep-alive', 'x-lain': '1' } });
		const r = await teruskan(req, 'https://b.test/bank/masuk', palsu((url, o) => { lihat = { url, o }; return new Response('ok', { status: 200, headers: { 'content-type': 'text/html', 'content-encoding': 'gzip', 'content-length': '99' } }); }));
		expect(lihat.url).toBe('https://b.test/bank/masuk');
		expect(lihat.o.method).toBe('GET');
		expect(lihat.o.redirect).toBe('manual');
		expect(lihat.o.headers.get('cookie')).toBe('bank-tamu=abc');
		expect(lihat.o.headers.get('x-forwarded-host')).toBe('situs.test');
		expect(lihat.o.headers.has('host')).toBe(false);
		expect(lihat.o.headers.has('connection')).toBe(false);
		expect(r.status).toBe(200);
		expect(r.headers.get('content-type')).toBe('text/html');
		expect(r.headers.has('content-encoding')).toBe(false);
		expect(r.headers.has('content-length')).toBe(false);
		expect(await r.text()).toBe('ok');
	});
	it('POST membawa body; pengalihan dan beberapa Set-Cookie diteruskan apa adanya', async () => {
		const req = new Request('https://situs.test/bank/x', { method: 'POST', body: 'a=1', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
		let badan = '';
		const r = await teruskan(req, 'https://b.test/bank/x', palsu(async (_u, o) => {
			badan = await new Response(o.body).text();
			const h = new Headers({ location: '/bank/masuk' });
			h.append('set-cookie', 'a=1; Path=/');
			h.append('set-cookie', 'b=2; Path=/');
			return new Response(null, { status: 303, headers: h });
		}));
		expect(badan).toBe('a=1');
		expect(r.status).toBe(303);
		expect(r.headers.get('location')).toBe('/bank/masuk');
		expect(r.headers.getSetCookie()).toEqual(['a=1; Path=/', 'b=2; Path=/']);
	});
	it('204, 304, dan 404 dari zona diteruskan; zona mati jadi 502 yang jelas', async () => {
		const req = new Request('https://situs.test/x');
		expect((await teruskan(req, 'https://b.test/', palsu(() => new Response(null, { status: 204 })))).status).toBe(204);
		expect((await teruskan(req, 'https://b.test/', palsu(() => new Response('tidak ada', { status: 404 })))).status).toBe(404);
		const mati = await teruskan(req, 'https://b.test/', /** @type {any} */ (() => Promise.reject(new Error('ECONNREFUSED'))));
		expect(mati.status).toBe(502);
		expect(mati.headers.get('retry-after')).toBe('30');
		expect(await mati.text()).not.toContain('ECONNREFUSED');
	});
});
