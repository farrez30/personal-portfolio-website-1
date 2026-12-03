import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import * as bersama from './bersama.js';
import * as IKON from '#lib/ikon.js';
import { kemajuanGulir } from './kemajuan.js';

const folder = dirname(fileURLToPath(import.meta.url));
const svelte = readdirSync(folder)
	.filter((n) => n.endsWith('.svelte'))
	.map((n) => [n, readFileSync(join(folder, n), 'utf8')]);

describe('kemajuanGulir (pengganti scroll() motion, offset start start sampai end end)', () => {
	test('0 sebelum atas seksi sampai di atas layar', () => {
		expect(kemajuanGulir(120, 2000, 800)).toBe(0);
		expect(kemajuanGulir(0, 2000, 800)).toBe(0);
	});
	test('naik lurus sampai bawah seksi menyentuh bawah layar', () => {
		expect(kemajuanGulir(-600, 2000, 800)).toBeCloseTo(0.5);
		expect(kemajuanGulir(-1200, 2000, 800)).toBe(1);
		expect(kemajuanGulir(-5000, 2000, 800)).toBe(1);
	});
	test('seksi yang tidak lebih tinggi dari layar: lompat 0 ke 1, tanpa bagi nol', () => {
		expect(kemajuanGulir(10, 800, 800)).toBe(0);
		expect(kemajuanGulir(0, 600, 800)).toBe(1);
	});
});

describe('modul bersama yang dipakai lewat path (ADR 0050)', () => {
	// Ganti nama atau hapus ekspor di components/ atau content/ mematahkan versi Immersive tanpa galat
	// build (namespace import), jadi tiap nama yang diekspor ulang dicek ada.
	test('setiap ekspor ulang terisi', () => {
		const kosong = Object.entries(bersama)
			.filter(([, v]) => v === undefined)
			.map(([k]) => k);
		expect(kosong).toEqual([]);
	});
	test('kendaliLab satu objek bersama, bukan salinan', async () => {
		const asli = await import('../../../../components/stasiun/kendaliLab.js');
		expect(bersama.kendaliLab).toBe(asli.kendaliLab);
	});
	test('adegan dimuat terpisah dan menyediakan buatDuniaV5', () => {
		const src = readFileSync(join(folder, 'bersama.js'), 'utf8');
		expect(src).toMatch(/import\('\.\.\/\.\.\/\.\.\/\.\.\/components\/stasiun\/adegan\.js'\)/);
		expect(src).not.toMatch(/^import .*adegan\.js/m);
	});
});

describe('komponen Svelte', () => {
	test('setiap ikon yang diimpor dari #lib/ikon.js ada di sana', () => {
		const rute = readFileSync(join(folder, '../../routes/imersif/+page.svelte'), 'utf8');
		const dipakai = [...svelte.map(([, s]) => s), rute].flatMap((s) =>
			[...s.matchAll(/import \{([^}]+)\} from '#lib\/ikon\.js'/g)].flatMap((m) => m[1].split(',').map((x) => x.trim()))
		);
		expect(dipakai.length).toBeGreaterThan(5);
		expect(dipakai.filter((n) => !(n in IKON))).toEqual([]);
	});
	test('tidak ada impor React, Next, atau alias @/', () => {
		for (const [n, s] of svelte) expect(s, n).not.toMatch(/from ['"](react|react-dom|next|@\/)/);
	});
	test('Pembuka mendengar petunjuk:buka dan mengirim petunjuk:tutup (API petunjuk chatbot)', () => {
		const s = svelte.find(([n]) => n === 'Pembuka.svelte')?.[1] ?? '';
		expect(s).toMatch(/addEventListener\('petunjuk:buka'/);
		expect(s).toMatch(/new CustomEvent\('petunjuk:tutup'\)/);
	});
	test('kartu teks menunggu rantai kamera (ADR 0059)', () => {
		const s = svelte.find(([n]) => n === 'Cerita.svelte')?.[1] ?? '';
		expect(s).toMatch(/p\.langkah\(scrollY, innerHeight, titik, performance\.now\(\), kendaliLab\.get\(\)\.rantai\)/);
		const d = svelte.find(([n]) => n === 'Dunia.svelte')?.[1] ?? '';
		expect(d).toMatch(/saatRantai: .*kendaliLab\.set\(\{ rantai: v \}\)/);
	});
	test('dunia menandai stasiun:modul dan stasiun:siap (ukuran baseline)', () => {
		const d = svelte.find(([n]) => n === 'Dunia.svelte')?.[1] ?? '';
		expect(d).toMatch(/performance\.mark\('stasiun:modul'\)/);
		expect(d).toMatch(/performance\.mark\('stasiun:siap'\)/);
	});
});
