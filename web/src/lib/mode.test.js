import { runInNewContext } from 'node:vm';
import { describe, expect, test } from 'vitest';
import { SKRIP_PRA_GAMBAR } from './mode.svelte.js';

// Skrip pra-gambar dijalankan apa adanya di konteks peramban tiruan: atribut yang dipasang di <html>
// harus sama dengan aturan pilihMode.js situs lama.
/** @param {{ simpanan?: string | null, kurangiGerak?: boolean, memori?: number, inti?: number, hemat?: boolean }} o */
function jalankan({ simpanan = null, kurangiGerak = false, memori = 8, inti = 8, hemat = false } = {}) {
	/** @type {Record<string, string>} */
	const attr = {};
	const isi = SKRIP_PRA_GAMBAR.replace(/^<script>/, '').replace(/<\/script>$/, '');
	runInNewContext(isi, {
		localStorage: { getItem: () => simpanan },
		matchMedia: () => ({ matches: kurangiGerak }),
		navigator: { deviceMemory: memori, hardwareConcurrency: inti, connection: { saveData: hemat } },
		document: { documentElement: { setAttribute: (/** @type {string} */ k, /** @type {string} */ v) => (attr[k] = v) } }
	});
	return attr;
}

describe('skrip pra-gambar mode (TiraiDunia di situs lama)', () => {
	test('berbentuk satu tag script', () => {
		expect(SKRIP_PRA_GAMBAR.startsWith('<script>')).toBe(true);
		expect(SKRIP_PRA_GAMBAR.endsWith('</script>')).toBe(true);
	});
	test('perangkat kuat tanpa pilihan: imersif dan data-gerak', () => {
		expect(jalankan()).toEqual({ 'data-mode': 'imersif', 'data-gerak': '1' });
	});
	test('pilihan pengunjung menang', () => {
		expect(jalankan({ simpanan: 'ringan' })['data-mode']).toBe('ringan');
		expect(jalankan({ simpanan: 'imersif', memori: 2 })['data-mode']).toBe('imersif');
	});
	test('perangkat lemah, hemat data, atau gerak dikurangi: ringan', () => {
		expect(jalankan({ memori: 2 })['data-mode']).toBe('ringan');
		expect(jalankan({ inti: 2 })['data-mode']).toBe('ringan');
		expect(jalankan({ hemat: true })['data-mode']).toBe('ringan');
		expect(jalankan({ kurangiGerak: true })).toEqual({ 'data-mode': 'ringan' });
	});
});
