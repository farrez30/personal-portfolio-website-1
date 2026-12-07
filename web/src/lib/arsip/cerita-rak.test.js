// CeritaKerja, Rak, dan Sampul dirender di server (svelte/server) per bahasa: struktur, teks, dan
// tautan yang dilihat pengunjung tanpa JS. Gerak GSAP dan klik dicek di peramban.
import { render } from 'svelte/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { overwriteGetLocale } from '#lib/paraglide/runtime.js';
import { BAB } from '../../../../content/cerita.js';
import { PROYEK } from '../imersif/bersama.js';

vi.mock('$app/state', () => ({
	page: { url: new URL('https://farrez-web.vercel.app/en') }
}));

const { default: CeritaKerja } = await import('./CeritaKerja.svelte');
const { default: Rak } = await import('./Rak.svelte');
const { default: Sampul } = await import('./Sampul.svelte');

let lokal = 'en';
beforeEach(() => overwriteGetLocale(() => /** @type {any} */ (lokal)));
afterEach(() => {
	lokal = 'en';
});

/** @param {any} K @param {Record<string, any>} props */
const html = (K, props = {}) => render(K, { props }).body.replace(/<!--.*?-->/g, '');
/** @param {string} s */
const keluarHtml = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

const adaSlug = (/** @type {string} */ s) => PROYEK.some((/** @type {any} */ p) => p.slug === s);

describe.each(/** @type {('en' | 'id')[]} */ (['en', 'id']))('CeritaKerja (%s)', (l) => {
	it('merender semua bab dengan judul, nomor, dan tombol rel', () => {
		lokal = l;
		const h = html(CeritaKerja);
		expect(BAB.length).toBeGreaterThan(0);
		/** @type {any[]} */ (BAB).forEach((b, i) => {
			const nomor = `${String(i + 1).padStart(2, '0')} / ${String(BAB.length).padStart(2, '0')}`;
			expect(h).toContain(`<h3 id="bab-${b.id}" class="bab__judul" tabindex="-1">${b.judul[l]}</h3>`);
			expect(h).toContain(`<span aria-hidden="true">${nomor}</span>`);
			expect(h).toContain(`<li class="bab bab--${b.id}"`);
			// Satu tombol rel per bab, judul bab di label dan title.
			expect(h).toContain(`title="${i + 1}. ${b.judul[l]}"`);
			expect(h).toContain(`/assets/cerita/${b.id}.webp`);
		});
		expect(h.match(/class="cerita-rel__titik"/g)).toHaveLength(BAB.length);
		// Bab terakhir menaut ke rak; tanpa JS susunan Ringan yang tampil (tanpa pembuka dunia).
		expect(h).toContain('class="tombol tombol--utama bab__ke-rak"');
		expect(h).not.toContain('cerita-pembuka');
	});

	it('tautan bukti dan keluhan ke /proyek/<slug> berawalan bahasa', () => {
		lokal = l;
		const h = html(CeritaKerja);
		const slugBukti = [...new Set(BAB.flatMap((b) => [...(b.bukti ?? []), ...(b.keluhan ?? []).map((k) => k.slug)]))].filter(adaSlug);
		expect(slugBukti.length).toBeGreaterThan(0);
		for (const s of slugBukti) expect(h).toContain(`href="/${l}/proyek/${s}"`);
		const luar = BAB.flatMap((b) => b.luar ?? []);
		for (const x of luar) expect(h).toContain(`href="${keluarHtml(x.href)}" target="_blank" rel="noopener noreferrer"`);
	});

	it('proyek yang tidak ada di PROYEK tidak dijadikan tautan', () => {
		lokal = l;
		// Semua slug cerita ada di PROYEK, jadi satu proyek dicabut sementara (array dipakai bersama).
		const i = PROYEK.findIndex((/** @type {any} */ p) => p.slug === 'viralytics');
		expect(i).toBeGreaterThanOrEqual(0);
		const [dicabut] = PROYEK.splice(i, 1);
		try {
			const h = html(CeritaKerja);
			expect(h).not.toContain('/proyek/viralytics"');
			// Keluhan tanpa proyek tetap tampil sebagai teks biasa, tautan proyek lain tetap ada.
			const keluhan = /** @type {any[]} */ (BAB).flatMap((b) => b.keluhan ?? []).find((k) => k.slug === 'viralytics');
			expect(h).toContain(keluhan[l]);
			expect(h).toContain(`href="/${l}/proyek/yiheecam"`);
		} finally {
			PROYEK.splice(i, 0, dicabut);
		}
	});
});

describe.each(['en', 'id'])('Rak dan Sampul (%s)', (l) => {
	it('satu tombol per proyek dengan judul, jenis, dan status berbahasa', () => {
		lokal = l;
		const h = html(Rak);
		expect(h).toContain('id="rak-judul"');
		expect(h.match(/class="rak__album"/g)).toHaveLength(PROYEK.length);
		for (const p of PROYEK) expect(h).toContain(`<span class="rak__nama">${keluarHtml(p.judul[l])}</span>`);
		const JENIS = {
			en: { kerja: 'Day job', studio: 'Studio', pribadi: 'Personal' },
			id: { kerja: 'Kerja kantor', studio: 'Studio', pribadi: 'Pribadi' }
		};
		const STATUS = {
			en: { dipakai: 'In use', berjalan: 'Running', pilot: 'Pilot' },
			id: { dipakai: 'Dipakai', berjalan: 'Sedang berjalan', pilot: 'Pilot' }
		};
		const b = /** @type {Record<string, Record<string, string>>} */ (JENIS)[l];
		const s = /** @type {Record<string, Record<string, string>>} */ (STATUS)[l];
		for (const p of PROYEK) expect(h).toContain(`<span class="mono rak__info">${b[p.jenis]}, ${s[p.status]}</span>`);
		// Dialog tertutup dan kosong sampai sebuah album dipilih.
		expect(h).toContain('<dialog class="rak__dialog"');
		expect(h).not.toContain('rak__dialog-isi');
	});

	it('Sampul dengan ilustrasi memakai pita, tanpa ilustrasi memakai alur', () => {
		lokal = l;
		const dengan = html(Sampul, { p: { warna: '#123456', katalog: 'CR-001', ilustrasi: '/assets/x.webp', judul: { id: 'Judul', en: 'Title' } } });
		expect(dengan).toContain('style="--album: #123456"');
		expect(dengan).toContain('sampul__muka sampul__muka--gambar');
		expect(dengan).toContain('<img class="sampul__gambar" src="/assets/x.webp"');
		expect(dengan).toContain('sampul__pita');
		expect(dengan).toContain(`<span class="sampul__judul">${l === 'en' ? 'Title' : 'Judul'}</span>`);
		expect(dengan).not.toContain('sampul__alur');

		const tanpa = html(Sampul, { p: { warna: '#abcdef', katalog: 'CR-002', ilustrasi: null, judul: { id: 'Polos', en: 'Plain' } } });
		expect(tanpa).not.toContain('sampul__muka--gambar');
		expect(tanpa).not.toContain('<img');
		expect(tanpa).toContain('sampul__alur');
		expect(tanpa).toContain('CR-002');
	});
});
