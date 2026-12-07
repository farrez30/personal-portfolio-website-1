import { describe, expect, it } from 'vitest';
import { jalurIkon, teknologiDari, TEKNOLOGI } from './teknologi-gambar.js';

describe('jalurIkon (adaptor katalog Svelte untuk gambar.js)', () => {
	it('bentuk sama dengan aslinya: viewBox, ukuran dari sisi terpanjang, jalur', () => {
		const r = jalurIkon({ viewBox: '0 0 256 256', jalur: ['M0 0'] });
		expect(r).toEqual({ viewBox: '0 0 256 256', ukuran: 256, jalur: ['M0 0'] });
		expect(jalurIkon({ viewBox: '0 0 24 32', jalur: [] }).ukuran).toBe(32);
	});
	it('tanpa viewBox atau tanpa ikon memakai 24 dan tidak melempar', () => {
		expect(jalurIkon({ jalur: ['M1 1'] })).toEqual({ viewBox: '0 0 24 24', ukuran: 24, jalur: ['M1 1'] });
		expect(jalurIkon(/** @type {any} */ (undefined))).toEqual({ viewBox: '0 0 24 24', ukuran: 24, jalur: [] });
		expect(jalurIkon({ viewBox: 'rusak' }).ukuran).toBe(24);
	});
	it('tidak membagikan larik jalur aslinya (pemanggil bebas mengubah)', () => {
		const asli = { viewBox: '0 0 24 24', jalur: ['a'] };
		jalurIkon(asli).jalur.push('b');
		expect(asli.jalur).toEqual(['a']);
	});
	it('setiap teknologi katalog menghasilkan jalur yang bisa digambar', () => {
		for (const [k, t] of Object.entries(TEKNOLOGI)) {
			const r = jalurIkon(t.ikon);
			expect(r.jalur.length, k).toBeGreaterThan(0);
			expect(r.ukuran, k).toBeGreaterThan(0);
		}
		expect(teknologiDari(['react', 'tidak-ada']).map((x) => x.kunci)).toEqual(['react']);
	});
});
