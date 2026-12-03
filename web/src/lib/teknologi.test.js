import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as IKON from './ikon.js';
import { KELOMPOK, TEKNOLOGI, teknologiDari } from './teknologi.js';

// teknologi.js dibuat skrip dari components/arsitektur/teknologi.js; kunci yang ditambah di sana
// tanpa menjalankan ulang web/scripts/ikon.mjs harus ketahuan di sini.
const sumber = readFileSync(new URL('../../../components/arsitektur/teknologi.js', import.meta.url), 'utf8');
const kunciSumber = [...sumber.matchAll(/^ {2}(\w+): \{ nama:/gm)].map((x) => x[1]);

describe('teknologi', () => {
	it('kuncinya sama dengan katalog situs lama', () => {
		expect(kunciSumber.length).toBeGreaterThan(40);
		expect(Object.keys(TEKNOLOGI)).toEqual(kunciSumber);
		expect(KELOMPOK).toEqual(['fitur', 'stack', 'infrastruktur']);
	});

	it('setiap ikon punya viewBox dan jalur', () => {
		for (const [k, v] of Object.entries(TEKNOLOGI)) {
			expect(v.ikon?.viewBox, k).toMatch(/^0 0 \d+ \d+$/);
			expect(v.ikon.jalur.length, k).toBeGreaterThan(0);
		}
		for (const [n, v] of Object.entries(IKON)) expect(v.jalur.every((d) => /^[Mm]/.test(d)), n).toBe(true);
	});

	it('teknologiDari menjaga urutan dan melewati kunci tak dikenal', () => {
		expect(teknologiDari(['react', 'tidak-ada', 'docker']).map((t) => t.kunci)).toEqual(['react', 'docker']);
		expect(teknologiDari()).toEqual([]);
	});
});
