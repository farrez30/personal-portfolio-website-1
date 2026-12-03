import { afterEach, describe, expect, it } from 'vitest';
import { overwriteGetLocale } from '#lib/paraglide/runtime.js';
import { load as beranda } from './+page.server.js';
import { load as lab } from './lab/+page.server.js';
import { load as halamanProyek } from './proyek/[slug]/+page.server.js';
import { load as arsitektur } from './proyek/[slug]/arsitektur/+page.server.js';
import { proyek } from '../../../content/proyek.js';
import { URUTAN_PROYEK } from '../../../content/ringan.js';

afterEach(() => overwriteGetLocale(() => 'en'));
/** @param {any} f @param {any} [a] */
const muat = (f, a) => f(a);

describe('beranda', () => {
	it('proyek urut pilihan, hanya kolom yang dipakai', () => {
		const d = muat(beranda);
		expect(d.proyek.map((/** @type {any} */ p) => p.slug).slice(0, URUTAN_PROYEK.length)).toEqual(URUTAN_PROYEK.filter((s) => proyek.some((p) => p.slug === s)));
		expect(Object.keys(d.proyek[0]).sort()).toEqual(['ilustrasi', 'jenis', 'judul', 'periode', 'slug']);
		expect(d.klien.length).toBeGreaterThan(0);
		expect(d.situs.email).toContain('@');
	});
});

describe('lab', () => {
	it('alamat halaman membawa ?bahasa=id di versi Indonesia', () => {
		overwriteGetLocale(() => 'id');
		const d = muat(lab);
		expect(d.eksperimen[0].halaman.every((/** @type {any} */ h) => h.href.endsWith('?bahasa=id'))).toBe(true);
		overwriteGetLocale(() => 'en');
		expect(muat(lab).eksperimen[0].halaman.some((/** @type {any} */ h) => h.href.includes('?'))).toBe(false);
	});
});

describe('proyek', () => {
	it('slug dikenal memuat album; tak dikenal 404', () => {
		const d = muat(halamanProyek, { params: { slug: 'flash-sale-lab' } });
		expect(d.p.slug).toBe('flash-sale-lab');
		expect(d.lab?.halaman.length).toBeGreaterThan(0);
		expect(() => muat(halamanProyek, { params: { slug: 'tidak-ada' } })).toThrow(expect.objectContaining({ status: 404 }));
	});
	it('halaman arsitektur 404 untuk proyek tanpa arsitektur', () => {
		const tanpa = /** @type {any} */ (proyek.find((p) => !p.arsitektur));
		const dengan = /** @type {any} */ (proyek.find((p) => p.arsitektur));
		expect(() => muat(arsitektur, { params: { slug: tanpa.slug } })).toThrow(expect.objectContaining({ status: 404 }));
		expect(muat(arsitektur, { params: { slug: dengan.slug } }).p.slug).toBe(dengan.slug);
	});
});
