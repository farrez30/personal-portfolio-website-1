import { describe, expect, test } from 'vitest';
import { alihLokalLama } from './lokal-lama.js';

const alih = (/** @type {string} */ path) => alihLokalLama(new URL(path, 'https://contoh.test'));

describe('alihLokalLama', () => {
	test.each([
		['/de', '/en'],
		['/ja/', '/en/'],
		['/nl/proyek/viralytics', '/en/proyek/viralytics'],
		['/de/arsip/cd?mode=ringan', '/en/arsip/cd?mode=ringan']
	])('%s ke %s', (dari, ke) => {
		expect(alih(dari)).toBe(ke);
	});

	test.each(['/', '/en', '/id/proyek/x', '/dex', '/design', '/fr', '/assets/de/x.webp'])(
		'%s tidak dialihkan',
		(path) => {
			expect(alih(path)).toBeNull();
		}
	);
});
