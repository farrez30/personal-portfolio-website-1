// Gerbang ADR 0055: setiap alamat situs lama dijawab 200 atau dialihkan. Daftar alamat dibaca dari
// pohon app/ situs lama, jadi halaman atau route baru di sana yang belum dipetakan membuat tes ini gagal.
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { basename, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { putuskan } from './zona.js';
import { LOKAL_LAMA } from './lokal-lama.js';

const APP = fileURLToPath(new URL('../../../app/', import.meta.url));
const RUTE = fileURLToPath(new URL('../routes/', import.meta.url));

/** @param {string} d @returns {string[]} */
const berkas = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? berkas(join(d, n)) : [join(d, n)]));

/** Alamat dari pohon app/: page.jsx dan route.js, tanpa grup (x) dan tanpa [locale]. */
const lama = berkas(APP)
	.filter((f) => ['page.jsx', 'route.js'].includes(basename(f)))
	.map((f) => '/' + relative(APP, f).split(sep).slice(0, -1).filter((s) => !/^\(.*\)$/.test(s)).join('/'))
	.map((j) => j.replace(/\/$/, '') || '/');

// Padanan di situs baru. 'rute' = ada di web/src/routes, 'hook' = diurus hooks.server.js (zona.js),
// 'celah' = belum ada, dengan irisan atau alasannya. Alamat baru di situs lama wajib ditambahkan di sini.
/** @type {Record<string, ['rute', string] | ['hook', string] | ['celah', string]>} */
const PETA = {
	'/[locale]': ['rute', '+page.svelte'],
	'/[locale]/lab': ['rute', 'lab/+page.svelte'],
	'/[locale]/proyek/[slug]': ['rute', 'proyek/[slug]/+page.svelte'],
	'/[locale]/proyek/[slug]/arsitektur': ['rute', 'proyek/[slug]/arsitektur/+page.svelte'],
	'/[locale]/v5': ['hook', '/en/v5'],
	'/[locale]/contoh-lapisan': ['hook', '/en/contoh-lapisan'],
	'/[locale]/arsip/cd': ['celah', 'irisan 8: arsip CD dipindah ke Svelte (ADR 0056)'],
	'/admin/[[...segments]]': ['rute', 'admin/+server.js'],
	'/api/bank/keluar': ['rute', 'api/bank/keluar/+server.js'],
	'/api/bank/masuk': ['rute', 'api/bank/masuk/+server.js'],
	'/api/bank/sesi': ['rute', 'api/bank/sesi/+server.js'],
	'/api/google/balik': ['celah', 'login Google Payload pensiun; pemilik masuk lewat proxy Google slice 3'],
	'/api/google/mulai': ['celah', 'login Google Payload pensiun; pemilik masuk lewat proxy Google slice 3'],
	'/api/izubot/[aksi]': ['celah', 'irisan 9: agen obrolan (ADR 0045-0049) di tumpukan baru'],
	'/api/[...slug]': ['celah', 'REST Payload pensiun bersama Payload (ADR 0051)']
};

describe('alamat situs lama', () => {
	it('setiap halaman dan route di app/ situs lama sudah dipetakan', () => {
		expect(lama.length).toBeGreaterThan(10);
		const belum = lama.filter((j) => !(j in PETA));
		expect(belum, `alamat lama belum dipetakan: ${belum.join(', ')}`).toEqual([]);
		const usang = Object.keys(PETA).filter((j) => !lama.includes(j));
		expect(usang, `peta memuat alamat yang sudah tidak ada: ${usang.join(', ')}`).toEqual([]);
	});
	it.each(Object.entries(PETA).filter(([, [j]]) => j === 'rute'))('%s: berkas rute ada', (_j, [, f]) => {
		expect(existsSync(join(RUTE, f)), f).toBe(true);
	});
	it.each(Object.entries(PETA).filter(([, [j]]) => j === 'hook'))('%s: dialihkan hooks', (_j, [, contoh]) => {
		expect(putuskan(new URL(contoh, 'https://situs.test'))?.jenis).toBe('alih');
	});
	it('bahasa lama de, ja, nl dialihkan permanen ke /en dengan sisa jalur', async () => {
		const { alihLokalLama } = await import('./lokal-lama.js');
		for (const l of LOKAL_LAMA) expect(alihLokalLama(new URL(`https://s.test/${l}/proyek/viralytics?a=1`))).toBe('/en/proyek/viralytics?a=1');
	});
	it('celah dicatat dengan alasan, tidak kosong', () => {
		for (const [j, [jenis, alasan]] of Object.entries(PETA)) if (jenis === 'celah') expect(alasan.length, j).toBeGreaterThan(10);
	});
});
