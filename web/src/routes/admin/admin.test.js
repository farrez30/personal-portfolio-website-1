import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => delete process.env.ADMIN_API_ASAL);

/** @param {string | undefined} asal */
async function muat(asal) {
	if (asal === undefined) delete process.env.ADMIN_API_ASAL;
	else process.env.ADMIN_API_ASAL = asal;
	const [{ GET: halaman }, { GET: config }] = await Promise.all([import('./+server.js'), import('./config.yml/+server.js')]);
	return { halaman: /** @type {any} */ (halaman)(), config: /** @type {any} */ (config)() };
}

describe('rute /admin', () => {
	it('tersambung: halaman HTML tanpa cache dan config JSON dengan alamat proxy', async () => {
		const { halaman, config } = await muat('https://api.contoh.test/');
		expect(halaman.status).toBe(200);
		expect(halaman.headers.get('content-type')).toContain('text/html');
		expect(halaman.headers.get('cache-control')).toBe('no-store');
		expect(halaman.headers.get('x-robots-tag')).toBe('noindex, nofollow');
		const c = JSON.parse(await config.text());
		expect(c.backend.api_root).toBe('https://api.contoh.test');
		expect(config.headers.get('content-type')).toContain('yaml');
	});
	it.each([[undefined], [''], ['http://tidak-aman.test'], ['bukan url']])('ADMIN_API_ASAL %j: 503 jelas, bukan layar kosong', async (asal) => {
		const { halaman, config } = await muat(asal);
		expect(halaman.status).toBe(503);
		expect(await halaman.text()).toContain('ADMIN_API_ASAL');
		expect(config.status).toBe(503);
	});
});
