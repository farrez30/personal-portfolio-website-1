import { describe, expect, it, vi } from 'vitest';
import { ruas } from './jelajah.js';
import { PADANAN } from './ringan-hidup.js';
import { ALAMAT_EMAILJS, gabungPesan, kirimEmailJs, kurang, tanpaSkema, tautanWa } from './kontak.js';
import { lingkarCoret, panahCoret, senyum, VARIAN } from '../coret.js';

describe('ruas diagram', () => {
	it('kurva S antartepi simpul, 4 px di luar lingkar', () => {
		const [d] = ruas([{ x: 10, y: 20, r: 6 }, { x: 110, y: 60, r: 6 }]);
		// x1 = 10 + 6 + 4, x2 = 110 - 6 - 4, tengah = 60
		expect(d).toBe('M 20 20 C 60 20, 60 60, 100 60');
	});
	it('simpul yang belum terukur jadi null, jumlah ruas n - 1', () => {
		expect(ruas([{ x: 0, y: 0, r: 1 }, null, { x: 9, y: 0, r: 1 }])).toEqual([null, null]);
		expect(ruas([])).toEqual([]);
	});
});

describe('padanan hash Ringan', () => {
	it('seksi Imersif diarahkan ke daftar kerja atau penutup', () => {
		expect(PADANAN['#modul-lab']).toBe('kerja');
		expect(PADANAN['#kontak']).toBe('kontak-ringan');
		expect(PADANAN['#lain']).toBeUndefined();
	});
});

describe('kontak', () => {
	const isi = { name: 'Rina', email: 'r@contoh.id', subject: 'ERP', message: 'Halo' };

	it('nama, email, dan pesan wajib; subjek tidak', () => {
		expect(kurang(isi)).toBe(false);
		expect(kurang({ ...isi, subject: '' })).toBe(false);
		for (const k of ['name', 'email', 'message']) expect(kurang({ ...isi, [k]: '' }), k).toBe(true);
	});

	it('brief di atas pesan, tetapi pesan kosong tetap kosong', () => {
		expect(gabungPesan('Halo', '- Butuh ERP', 'Brief')).toBe('Brief:\n- Butuh ERP\n\nHalo');
		expect(gabungPesan('Halo', '', 'Brief')).toBe('Halo');
		expect(gabungPesan('', '- Butuh ERP', 'Brief')).toBe('');
	});

	it('tautan WhatsApp memuat subjek tebal, pesan, dan pengirim, ter-encode', () => {
		const url = new URL(tautanWa('6281', isi));
		expect(url.origin + url.pathname).toBe('https://wa.me/6281');
		expect(url.searchParams.get('text')).toBe('*ERP*\n\nHalo\n\nRina (r@contoh.id)');
		expect(new URL(tautanWa('6281', { ...isi, subject: '', email: '' })).searchParams.get('text')).toBe('Halo\n\nRina');
	});

	it('mengirim bentuk REST EmailJS dan melempar saat ditolak', async () => {
		const ambil = vi.fn(async () => new Response('OK', { status: 200 }));
		await kirimEmailJs(isi, ambil);
		const [alamat, opsi] = /** @type {any} */ (ambil.mock.calls[0]);
		expect(alamat).toBe(ALAMAT_EMAILJS);
		const badan = JSON.parse(opsi.body);
		expect(badan).toMatchObject({ service_id: 'service_n9r4x8p', template_id: 'template_s50v8c4', template_params: isi });
		expect(badan.user_id).toBeTruthy();
		await expect(kirimEmailJs(isi, async () => new Response('bad', { status: 400 }))).rejects.toThrow('EmailJS 400');
	});

	it('alamat tampil tanpa skema, www, dan garis miring akhir', () => {
		expect(tanpaSkema('https://www.linkedin.com/in/farrez/')).toBe('linkedin.com/in/farrez');
		expect(tanpaSkema('https://github.com/farrez30')).toBe('github.com/farrez30');
	});
});

describe('bentuk coretan', () => {
	it('tiap garis punya VARIAN varian dan jadwal gambar berurutan', () => {
		const s = senyum(52, 300);
		expect(s.map((g) => [g.t, g.d])).toEqual([[300, 650], [950, 200], [1150, 350]]);
		for (const g of [...s, ...panahCoret({ tunda: 0 }), ...lingkarCoret(2)]) {
			expect(g.varian).toHaveLength(VARIAN);
			expect(new Set(g.varian).size).toBe(VARIAN);
		}
	});
	it('berbenih: hasil sama tiap dihitung', () => {
		expect(lingkarCoret(3)).toEqual(lingkarCoret(3));
	});
});
