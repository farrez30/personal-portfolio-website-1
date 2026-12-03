import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { tulisSemua, ubahPesan, ubahTeks } from './pesan.mjs';

describe('ubahPesan', () => {
	test('kunci bertingkat jadi satu tingkat dengan garis bawah', () => {
		expect(ubahPesan({ meta: { title: 'Judul' }, cerita: { harga: { atas: 'Over {a}' } } })).toEqual({
			meta_title: 'Judul',
			cerita_harga_atas: 'Over {a}'
		});
	});

	test('tanda hubung di slug jadi garis bawah', () => {
		expect(ubahPesan({ klien: { jenis: { 'company-profile': 'Company profile' } } })).toEqual({
			klien_jenis_company_profile: 'Company profile'
		});
	});

	test('dua kunci yang jadi sama ditolak', () => {
		expect(() => ubahPesan({ a: { 'b-c': 'x', b_c: 'y' } })).toThrow(/sama-sama jadi a_b_c/);
	});

	test('nilai bukan teks ditolak', () => {
		expect(() => ubahPesan({ a: { b: 3 } })).toThrow(/a\.b: bukan teks/);
	});
});

describe('ubahTeks', () => {
	test('placeholder biasa dibiarkan', () => {
		expect(ubahTeks('Chapter {n} of {total}', 'x')).toBe('Chapter {n} of {total}');
	});

	test('plural ICU jadi varian inlang, # jadi nama variabel', () => {
		expect(ubahTeks('{n, plural, one {# brand} other {# brands}}', 'x')).toEqual([
			{
				declarations: ['input n', 'local nPlural = n: plural'],
				selectors: ['nPlural'],
				match: { 'nPlural=one': '{n} brand', 'nPlural=*': '{n} brands' }
			}
		]);
	});

	test.each([
		['{g, select, male {He} other {They}}', /belum didukung/],
		['{n, plural, =0 {none} other {#}}', /=0 belum didukung/],
		['{n, plural, one {# brand}}', /tanpa cabang other/],
		['You have {n, plural, one {#} other {#}} items', /belum didukung/]
	])('%s ditolak', (teks, galat) => {
		expect(() => ubahTeks(teks, 'x')).toThrow(galat);
	});
});

describe('tulisSemua', () => {
	test('menulis berkas inlang per bahasa dari messages situs lama', () => {
		const sumber = mkdtempSync(join(tmpdir(), 'pesan-'));
		const tujuan = join(sumber, 'keluar');
		writeFileSync(join(sumber, 'en.json'), JSON.stringify({ umum: { halo: 'Hi {nama}' } }));
		writeFileSync(join(sumber, 'id.json'), JSON.stringify({ umum: { halo: 'Halo {nama}' } }));
		expect(tulisSemua(sumber, tujuan)).toBe(1);
		expect(JSON.parse(readFileSync(join(tujuan, 'id.json'), 'utf8'))).toEqual({
			$schema: 'https://inlang.com/schema/inlang-message-format',
			umum_halo: 'Halo {nama}'
		});
	});

	test('kunci en dan id yang berbeda ditolak', () => {
		const sumber = mkdtempSync(join(tmpdir(), 'pesan-'));
		writeFileSync(join(sumber, 'en.json'), JSON.stringify({ a: { b: 'x' } }));
		writeFileSync(join(sumber, 'id.json'), JSON.stringify({ a: { c: 'y' } }));
		expect(() => tulisSemua(sumber, join(sumber, 'keluar'))).toThrow(/tidak sama/);
	});

	test('teks situs yang sekarang lolos konversi', () => {
		const sumber = join(import.meta.dirname, '..', '..', 'messages');
		/** @type {(o: object) => number} */
		const hitung = (o) =>
			Object.values(o).reduce((n, v) => n + (typeof v === 'object' ? hitung(v) : 1), 0);
		const daun = hitung(JSON.parse(readFileSync(join(sumber, 'en.json'), 'utf8')));
		expect(tulisSemua(sumber, mkdtempSync(join(tmpdir(), 'pesan-')))).toBe(daun);
	});
});
