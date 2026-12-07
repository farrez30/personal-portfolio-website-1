import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { render } from 'svelte/server';
import DuniaCd from './DuniaCd.svelte';
import { INTERAKTIF, buatKena, muatLonceng, titikUji } from './lonceng.js';

const folder = dirname(fileURLToPath(import.meta.url));
const sumber = readFileSync(join(folder, 'DuniaCd.svelte'), 'utf8');

describe('DuniaCd.svelte di server', () => {
	test.each([true, false])('aktif=%s: render tidak melempar dan tidak menaruh kanvas atau loader di HTML', (aktif) => {
		const { body } = render(DuniaCd, { props: { aktif } });
		// Semua simpul (dunia, loader, lonceng) dibuat di peramban dan ditempel ke <body>.
		expect(body).not.toMatch(/canvas|dunia-ular|dunia-lonceng|class="dunia"/);
		expect(body.replace(/<!--.*?-->/g, '').trim()).toBe('');
	});

	test('tanpa props sama dengan aktif (bawaan true)', () => {
		expect(() => render(DuniaCd, { props: {} })).not.toThrow();
	});

	test('efek dunia hanya bergantung pada `pernah`: badan dibungkus untrack', () => {
		expect(sumber).toMatch(/if \(!pernah\) return;\s*return untrack\(mulai\);/);
	});

	test('penanda performa dan atribut yang dibaca skrip ukur tetap ada', () => {
		for (const tanda of ['dunia:modul', 'dunia:dibuat', 'dunia:termuat', 'dunia:hangat', 'dunia:cerita']) {
			expect(sumber).toContain(`performance.mark('${tanda}')`);
		}
		for (const atr of ['dataset.titik', 'dataset.anchor', 'dataset.tur', 'dataset.cerita', "'data-dunia'"]) {
			expect(sumber).toContain(atr);
		}
	});
});

// Tiruan document: elementsFromPoint mengembalikan elemen palsu menurut daftar "area interaktif".
/** @param {{x0: number, y0: number, x1: number, y1: number}[]} area */
function dokPalsu(area) {
	return {
		elementsFromPoint: (/** @type {number} */ px, /** @type {number} */ py) =>
			area
				.filter((a) => px >= a.x0 && px <= a.x1 && py >= a.y0 && py <= a.y1)
				.map(() => ({ classList: { contains: () => false }, closest: (/** @type {string} */ s) => (s === INTERAKTIF ? {} : null) }))
	};
}

describe('muatLonceng', () => {
	const pos = { x: 500, y: 400, ukuran: 80 };

	test('tidak ada yang menimpa: ukuran asli dipakai', () => {
		expect(muatLonceng(pos, () => false)).toEqual(pos);
	});

	test('ukuran mengecil 6px per langkah sampai tidak menyentuh tautan', () => {
		// Tautan di y 436 sampai 460. Tepi bawah tombol: 80px di y 440 (kena), 74px di 437 (kena),
		// 68px di 434 (lolos).
		const kena = buatKena(dokPalsu([{ x0: 0, y0: 436, x1: 1000, y1: 460 }]));
		const hasil = muatLonceng(pos, kena);
		expect(hasil).toEqual({ x: 500, y: 400, ukuran: 68 });
	});

	test('batas bawah 44: berhenti di 44 dan lolos bila 44 tidak kena', () => {
		// Tepi bawah tombol 44px ada di y 422; tautan mulai y 423.
		const kena = buatKena(dokPalsu([{ x0: 0, y0: 423, x1: 1000, y1: 460 }]));
		expect(muatLonceng(pos, kena)?.ukuran).toBe(44);
	});

	test('44px pun kena: null (tombol tidak dipasang)', () => {
		const kena = buatKena(dokPalsu([{ x0: 0, y0: 400, x1: 1000, y1: 500 }]));
		expect(muatLonceng(pos, kena)).toBeNull();
	});

	test('semua titik terkena sejak ukuran pertama: null', () => {
		expect(muatLonceng(pos, () => true)).toBeNull();
	});

	test('ukuran awal sudah di bawah 44 dan kena: null, tanpa loop tak berujung', () => {
		expect(muatLonceng({ x: 10, y: 10, ukuran: 30 }, () => true)).toBeNull();
	});

	test('ukuran awal di bawah 44 dan lolos: dikembalikan apa adanya', () => {
		expect(muatLonceng({ x: 10, y: 10, ukuran: 30 }, () => false)?.ukuran).toBe(30);
	});

	test('hanya titik tengah yang kena (kolom kecil di tengah): kecilkan sampai 44 lalu null', () => {
		const kena = buatKena(dokPalsu([{ x0: 499, y0: 399, x1: 501, y1: 401 }]));
		expect(muatLonceng(pos, kena)).toBeNull();
	});

	test('mengirim koordinat dan tidak mengubah masukan', () => {
		const masuk = { x: 7, y: 9, ukuran: 60 };
		const salinan = { ...masuk };
		muatLonceng(masuk, () => false);
		expect(masuk).toEqual(salinan);
	});
});

describe('titikUji dan buatKena', () => {
	test('sembilan titik: tengah, empat sudut, empat sisi', () => {
		const t = titikUji({ x: 100, y: 100 }, 20);
		expect(t).toHaveLength(9);
		expect(t[0]).toEqual([100, 100]);
		expect(t).toContainEqual([90, 90]);
		expect(t).toContainEqual([110, 110]);
		expect(t).toContainEqual([100, 90]);
		expect(t).toContainEqual([110, 100]);
	});

	test('tombol lonceng sendiri diabaikan, elemen non-interaktif tidak dihitung', () => {
		const lonceng = { classList: { contains: (/** @type {string} */ c) => c === 'dunia-lonceng' }, closest: () => ({}) };
		const biasa = { classList: { contains: () => false }, closest: () => null };
		const tautan = { classList: { contains: () => false }, closest: () => ({}) };
		const kena = (/** @type {any[]} */ els) => buatKena({ elementsFromPoint: () => els })(0, 0);
		expect(kena([lonceng])).toBe(false);
		expect(kena([biasa])).toBe(false);
		expect(kena([biasa, tautan])).toBe(true);
		expect(kena([])).toBe(false);
	});
});
