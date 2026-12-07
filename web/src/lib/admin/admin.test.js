import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buatConfig, namaKolom } from './config.js';
import { halamanAdmin, SVELTIA } from './halaman.js';
import { alamatProxy } from './proxy.js';

const baca = (/** @type {string} */ n) => JSON.parse(readFileSync(new URL(`../../../content/${n}.json`, import.meta.url), 'utf8'));
const asal = 'https://api.contoh.test';
const berkas = () => /** @type {any[]} */ (buatConfig(asal).collections[0].files);

/**
 * Kunci JSON bertingkat dalam bentuk yang sama dengan namaKolom (daftar tanpa penanda indeks).
 * @param {any} v @param {string} [awalan]
 * @returns {string[]}
 */
function kunci(v, awalan = '') {
	if (Array.isArray(v)) return v.flatMap((/** @type {any} */ e) => kunci(e, awalan));
	if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, x]) => [awalan + k, ...kunci(x, awalan + k + '.')]);
	return [];
}

describe('config Sveltia', () => {
	it('backend GitHub lewat proxy: api_root, base_url, auth_endpoint', () => {
		expect(buatConfig(asal).backend).toEqual({ name: 'github', repo: 'farrez30/personal-portfolio-website-1', branch: 'master', api_root: asal, base_url: asal, auth_endpoint: 'auth' });
	});
	it('bisa diserialisasi ke JSON dan dibaca balik', () => {
		const c = buatConfig(asal);
		expect(JSON.parse(JSON.stringify(c))).toEqual(c);
	});
	it.each([
		['situs', 'situs'],
		['klien', 'klien'],
		['proyek', 'proyek']
	])('kolom koleksi %s sama dengan kunci di web/content/%s.json', (nama, json) => {
		const f = berkas().find((x) => x.name === nama);
		expect(f.file).toBe(`web/content/${json}.json`);
		const dicakup = namaKolom(f.fields).sort();
		const ada = [...new Set(kunci(baca(json)))].sort();
		// setiap kunci di JSON punya kolom di CMS, dan setiap kolom CMS punya kunci di JSON
		expect(dicakup).toEqual(ada);
	});
	it('setiap kolom bernama unik per tingkat dan berwidget dikenal', () => {
		const dikenal = new Set(['string', 'text', 'boolean', 'object', 'list']);
		/** @param {any[]} fs */
		const cek = (fs) => {
			expect(new Set(fs.map((f) => f.name)).size).toBe(fs.length);
			for (const f of fs) {
				expect(dikenal.has(f.widget), f.name).toBe(true);
				if (f.fields) cek(f.fields);
			}
		};
		for (const f of berkas()) cek(f.fields);
	});
	it('semua kolom teks tidak wajib: kosong berarti isi lama', () => {
		/** @param {any[]} fs */
		const cek = (fs) => fs.forEach((f) => { if (f.widget === 'string' || f.widget === 'text') { if (f.name !== 'slug') expect(f.required, f.name).toBe(false); } if (f.fields) cek(f.fields); });
		berkas().forEach((f) => cek(f.fields));
	});
});

describe('halaman /admin', () => {
	it('memuat Sveltia terkunci versi dan hash, config lewat jalur mutlak, noindex', () => {
		const h = halamanAdmin();
		expect(h).toContain(`src="${SVELTIA.url}"`);
		expect(h).toContain(`integrity="${SVELTIA.integritas}"`);
		expect(SVELTIA.url).toContain(`@${SVELTIA.versi}/`);
		expect(SVELTIA.integritas).toMatch(/^sha384-[A-Za-z0-9+/]{64}$/);
		expect(h).toContain('href="/admin/config.yml"');
		expect(h).toContain('noindex');
	});
});

describe('alamatProxy', () => {
	it.each([
		['https://api.contoh.test', 'https://api.contoh.test'],
		['  https://api.contoh.test/  ', 'https://api.contoh.test'],
		['https://x.trycloudflare.com//', 'https://x.trycloudflare.com'],
		['http://localhost:8787', 'http://localhost:8787'],
		['http://127.0.0.1:8787/', 'http://127.0.0.1:8787']
	])('%j diterima', (m, k) => expect(alamatProxy(m)).toBe(k));
	it.each([[undefined], [''], ['  '], ['http://api.contoh.test'], ['ftp://x'], ['api.contoh.test'], ['https://x.test/jalur'], ['https://x.test?a=1'], ['https://u:p@x.test'], ['javascript:alert(1)']])('%j ditolak', (m) => {
		expect(alamatProxy(m)).toBeNull();
	});
});
