import { afterEach, describe, expect, test } from 'vitest';
import { urutan } from './hooks.server.js';

/**
 * Jalankan handle seperti SvelteKit untuk satu permintaan dokumen.
 * @param {string} path
 * @param {Record<string, string>} [kepala]
 */
async function minta(path, kepala = {}) {
	const url = new URL(path, 'https://contoh.test');
	const request = new Request(url, { headers: { 'sec-fetch-dest': 'document', ...kepala } });
	/** @type {string[]} */
	const sampai = [];
	const event = /** @type {any} */ ({ url, request });
	/** @type {any} */
	const resolve = async (/** @type {any} */ ev, /** @type {any} */ opts) => {
		sampai.push(new URL(ev.request.url).pathname);
		const html = '<html lang="%paraglide.lang%"><head>%robots%</head>';
		return new Response(opts?.transformPageChunk ? await opts.transformPageChunk({ html, done: true }) : html, { headers: { 'content-type': 'text/html' } });
	};
	// sequence() milik SvelteKit butuh request store internal yang hanya ada di server sungguhan,
	// jadi urutan handle yang sama dirangkai di sini, termasuk transformPageChunk yang ditumpuk.
	/** @type {any} */
	const rantai = urutan.reduceRight(
		(lanjut, h) => (/** @type {any} */ ev, /** @type {any} */ luar) =>
			h({
				event: ev,
				resolve: (/** @type {any} */ e, /** @type {any} */ dalam) =>
					lanjut(e, {
						transformPageChunk: async (/** @type {any} */ c) => {
							let html = c.html;
							if (dalam?.transformPageChunk) html = await dalam.transformPageChunk({ ...c, html });
							if (luar?.transformPageChunk) html = await luar.transformPageChunk({ ...c, html });
							return html;
						}
					})
			}),
		resolve
	);
	try {
		const res = await rantai(event);
		return { status: res.status, lokasi: res.headers.get('location'), robots: res.headers.get('x-robots-tag'), badan: await res.text(), sampai };
	} catch (e) {
		const r = /** @type {{ status: number, location: string }} */ (e);
		return { status: r.status, lokasi: r.location, robots: null, badan: '', sampai };
	}
}

describe('noindex (ADR 0066)', () => {
	afterEach(() => {
		delete process.env.INDEKS;
	});
	test('bawaan: header dan meta noindex ikut, tanpa sisa penanda', async () => {
		const r = await minta('/en');
		expect(r.robots).toBe('noindex, nofollow');
		expect(r.badan).not.toContain('%robots%');
		expect(r.badan).toContain('name="robots"');
	});
	test('INDEKS=1: tanpa header dan tanpa meta, tanpa sisa penanda', async () => {
		process.env.INDEKS = '1';
		const r = await minta('/en');
		expect(r.robots).toBeNull();
		expect(r.badan).not.toContain('robots');
	});
	test('INDEKS selain 1 tidak membuka indeks', async () => {
		process.env.INDEKS = 'true';
		expect((await minta('/en')).robots).toBe('noindex, nofollow');
	});
});

describe('bahasa di URL', () => {
	test.each(['/en', '/id', '/en/proyek/viralytics'])('%s dijawab langsung, noindex', async (path) => {
		const r = await minta(path);
		expect(r.status).toBe(200);
		expect(r.robots).toBe('noindex, nofollow');
	});

	test('awalan bahasa dilepas sebelum sampai ke rute', async () => {
		expect((await minta('/id/proyek/x')).sampai).toEqual(['/proyek/x']);
	});

	test('akar tanpa bahasa dialihkan ke /en', async () => {
		const r = await minta('/');
		expect(r.status).toBe(307);
		expect(new URL(/** @type {string} */ (r.lokasi)).pathname).toBe('/en');
	});

	test('akar dialihkan ke /id bila peramban berbahasa Indonesia', async () => {
		const r = await minta('/', { 'accept-language': 'id-ID,id;q=0.9,en;q=0.8' });
		expect(new URL(/** @type {string} */ (r.lokasi)).pathname).toBe('/id');
	});

	test.each([
		['/de', '/en'],
		['/nl/proyek/viralytics', '/en/proyek/viralytics']
	])('bahasa lama %s dialihkan permanen ke %s', async (dari, ke) => {
		const r = await minta(dari);
		expect(r.status).toBe(308);
		expect(r.lokasi).toBe(ke);
	});
});

describe('/admin', () => {
	test.each(['/admin', '/admin/config.yml'])('%s tidak dialihkan ke bahasa', async (path) => {
		const r = await minta(path);
		expect(r.status).toBe(200);
		expect(r.sampai).toEqual([path]);
		expect(r.robots).toBe('noindex, nofollow');
	});

	test('jalur yang hanya mirip /admin tetap lewat Paraglide', async () => {
		expect((await minta('/administrasi')).status).toBe(307);
	});
});

describe('alamat situs lama', () => {
	test('/en/v5 dialihkan permanen ke /en dengan query', async () => {
		const r = await minta('/en/v5?proyek=x');
		expect(r.status).toBe(308);
		expect(r.lokasi).toBe('/en?proyek=x');
	});
	test('akar zona lab dialihkan ke hub', async () => {
		const r = await minta('/lab/flash-sale');
		expect(r.status).toBe(307);
		expect(r.lokasi).toBe('/lab');
	});
	test('halaman zona diteruskan ke zona, tidak diberi awalan bahasa', async () => {
		const asli = globalThis.fetch;
		/** @type {string[]} */ const dipanggil = [];
		globalThis.fetch = /** @type {any} */ ((/** @type {any} */ u) => { dipanggil.push(String(u)); return Promise.resolve(new Response('zona', { status: 200 })); });
		try {
			const r = await minta('/bank/masuk?galat=salah');
			expect(r.status).toBe(200);
			expect(dipanggil[0]).toMatch(/\/bank\/masuk\?galat=salah$/);
			expect(r.sampai).toEqual([]);
		} finally { globalThis.fetch = asli; }
	});
	test('/api/* tidak dialihkan ke bahasa', async () => {
		const r = await minta('/api/bank/sesi');
		expect(r.status).toBe(200);
		expect(r.sampai).toEqual(['/api/bank/sesi']);
	});
});
