// Komponen dirender di server (svelte/server) per bahasa: struktur, teks, dan tautan yang dilihat
// pengunjung tanpa JS. Gerak dan klik dicek di peramban (docs/tulis-ulang.md, slice 1).
import { render } from 'svelte/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { overwriteGetLocale } from '#lib/paraglide/runtime.js';
import { proyek, cariProyek, halamanTampil } from '../../../../content/proyek.js';
import { JUDUL_V5 } from '../../../../content/cerita-v5.js';
import { RINGAN } from '../../../../content/ringan.js';

let jalur = '/en';
vi.mock('$app/state', () => ({
	page: {
		get url() {
			return new URL(`https://farrez-web.vercel.app${jalur}`);
		}
	}
}));

const { default: Ringan } = await import('./Ringan.svelte');
const { default: AlbumIsi } = await import('./AlbumIsi.svelte');
const { default: CeritaArsitektur } = await import('./CeritaArsitektur.svelte');
const { default: JelajahArsitektur } = await import('./JelajahArsitektur.svelte');
const { default: HubLab } = await import('./HubLab.svelte');
const { default: Kontak } = await import('./Kontak.svelte');
const { default: Bilah } = await import('./Bilah.svelte');
const { default: Coret } = await import('./Coret.svelte');
const { senyum } = await import('../coret.js');

const situs = {
	email: 'farrezalhakim@gmail.com',
	whatsapp: '6285884061543',
	cv: '/assets/FarrezCV.pdf',
	linkedin: 'https://www.linkedin.com/in/farrez/',
	github: 'https://github.com/farrez30'
};
const baris = [
	{ slug: 'viralytics', ilustrasi: '/assets/ilustrasi/viralytics.webp', judul: { id: 'Viralytics', en: 'Viralytics' }, jenis: { id: 'Sistem agency', en: 'Agency system' }, periode: '2023 – 2026' },
	{ slug: 'jeda', ilustrasi: null, judul: { id: 'Jeda', en: 'Jeda' }, jenis: null, periode: '2025' }
];

let lokal = 'en';
beforeEach(() => overwriteGetLocale(() => /** @type {any} */ (lokal)));
afterEach(() => {
	lokal = 'en';
	jalur = '/en';
});

/** @param {any} K @param {Record<string, any>} props */
// Komentar penanda hidrasi Svelte dibuang supaya yang dicocokkan hanya HTML yang dilihat pengunjung.
const html = (K, props = {}) => render(K, { props }).body.replace(/<!--.*?-->/g, '');

describe.each(['en', 'id'])('Ringan (%s)', (l) => {
	it('layar pertama, daftar kerja, klien, dan penutup dalam bahasa halaman', () => {
		lokal = l;
		const h = html(Ringan, { proyek: baris, klien: ['BNI', 'Jasindo'], situs });
		const L = (/** @type {any} */ x) => x[l];
		expect(h).toContain(`<h1 id="ringan-judul" class="ringan-judul">${L(JUDUL_V5.judul)}</h1>`);
		expect(h).toContain(L(RINGAN.kerja));
		// Tautan proyek berawalan bahasa, tahun dipendekkan, ilustrasi hanya bila ada.
		expect(h).toContain(`href="/${l}/proyek/viralytics"`);
		expect(h).toContain('data-gambar="/assets/ilustrasi/viralytics.webp"');
		expect(h).toContain('2023–26');
		expect(h.match(/class="ringan-baris__gambar"/g)).toHaveLength(1);
		expect(h).toContain('<li>BNI</li><li>Jasindo</li>');
		expect(h).toContain(`href="https://wa.me/${situs.whatsapp}"`);
		expect(h).toContain('href="/assets/FarrezCV.pdf" download');
		// Email muncul dua kali (atas dan penutup), keduanya bisa disalin.
		expect(h.match(/class="mono ringan-surel"/g)).toHaveLength(2);
		expect(h).toContain(`aria-label="${L(RINGAN.salinLabel)}: ${situs.email}"`);
		// Empat ikon sosial berlingkar kapur, plus senyum dan panah.
		expect(h.match(/coret--lingkar/g)).toHaveLength(4);
		expect(h).toContain('ringan-senyum');
	});
});

it('Ringan tanpa klien tidak menulis seksi klien', () => {
	expect(html(Ringan, { proyek: baris, klien: [], situs })).not.toContain('ringan-klien');
});

describe('AlbumIsi', () => {
	const p = /** @type {any} */ (cariProyek('flash-sale-lab'));
	const lab = { halaman: [{ kunci: 'replay', judul: { id: 'Replay uji beban', en: 'Load test replay' }, href: '/lab/flash-sale/replay?bahasa=id' }] };

	it('judul, meta, tautan lab, dan arsitektur dalam bahasa Indonesia', () => {
		lokal = 'id';
		const h = html(AlbumIsi, { p, halaman: halamanTampil(p), lab, judulSebagai: 'h1' });
		expect(h).toContain(`<h1 class="album__judul">${p.judul.id}</h1>`);
		expect(h).toContain('href="/lab/flash-sale/replay?bahasa=id"');
		expect(h).toContain('href="/id/lab"');
		expect(h).toContain(p.ringkas.id);
		expect(h).toContain(`href="/id/proyek/${p.slug}/arsitektur"`);
	});

	it('jenis dan status diterjemahkan, tanpa tautan bila proyek tidak punya', () => {
		const q = /** @type {any} */ (proyek.find((x) => !x.tautan.situs && !x.tautan.repo && !x.tautan.kasus && !x.arsitektur));
		const h = html(AlbumIsi, { p: q, halaman: halamanTampil(q) });
		expect(h).toContain(`<h2 class="album__judul">`);
		expect(h).not.toContain('album__tautan');
		expect(h).not.toContain('-architecture"');
		expect(h).toMatch(/<dd>(Day job|Studio|Personal)<\/dd>/);
	});
});

describe('arsitektur', () => {
	const p = /** @type {any} */ (proyek.find((x) => x.arsitektur));

	it('CeritaArsitektur: langkah bernomor dan kelompok, atau kelompok saja', () => {
		const penuh = html(CeritaArsitektur, { p });
		expect(penuh.match(/class="cerita__langkah"/g)).toHaveLength(p.arsitektur.alur.length);
		expect(penuh).toContain('>01</span>');
		const ringkas = html(CeritaArsitektur, { p, tanpaLangkah: true, tautanDiagram: false });
		expect(ringkas).not.toContain('cerita__alur');
		expect(ringkas).not.toContain('/arsitektur"');
		expect(ringkas).toContain('cerita__kelompok');
	});

	it('JelajahArsitektur: satu simpul dan satu langkah per alur, langkah pertama aktif', () => {
		const h = html(JelajahArsitektur, { p });
		const n = p.arsitektur.alur.length;
		expect(h.match(/<button type="button"/g)).toHaveLength(n);
		expect(h.match(/class="jelajah__judul"/g)).toHaveLength(n);
		expect(h).toContain('aria-current="step"');
		expect(h.match(/aria-current="step"/g)).toHaveLength(1);
	});
});

it('HubLab: loker per eksperimen dengan laci dan catatan proyek', () => {
	lokal = 'id';
	const t = (/** @type {string} */ s) => ({ id: s, en: s });
	const h = html(HubLab, {
		teks: { intro: t('Intro'), kembali: t('Kembali'), catatanProyek: t('Catatan proyeknya') },
		eksperimen: [
			{ slug: 'flash-sale', nomor: 'SDL-01', jalur: t('Trafik'), judul: t('Flash sale'), masalah: t('Ribuan orang'), halaman: [{ kunci: 'replay', judul: t('Replay'), ket: t('114 ribu'), meta: t('42 dtk'), href: '/lab/flash-sale/replay?bahasa=id' }], proyek: { slug: 'flash-sale-lab', katalog: 'FRZ-05' } }
		]
	});
	expect(h).toContain('href="/id/#modul-lab"');
	expect(h).toContain('<h1 class="lab__judul">System Design Lab</h1>');
	expect(h).toContain('href="/lab/flash-sale/replay?bahasa=id"');
	expect(h).toContain('href="/id/proyek/flash-sale-lab"');
	expect(h).toContain('FRZ-05');
});

describe('Kontak', () => {
	it('empat pertanyaan brief, pita anggaran dalam rupiah, tanpa sapaan di server', () => {
		lokal = 'id';
		const h = html(Kontak, { situs });
		expect(h.match(/<fieldset class="kontak__brief">/g)).toHaveLength(4);
		expect(h).toMatch(/Rp\s?10\s?jt/);
		expect(h).toContain('<p class="mono kontak__sapa"></p>');
		expect(h).toContain('role="status"');
		expect(h).toContain('href="https://wa.me/6285884061543"');
		expect(h).toContain('>linkedin.com/in/farrez</span>');
	});
});

describe('Bilah', () => {
	it('tautan bahasa menunjuk halaman yang sama, bahasa aktif ditandai', () => {
		lokal = 'id';
		jalur = '/id/proyek/jeda';
		const h = html(Bilah);
		expect(h).toContain('href="/en/proyek/jeda"');
		expect(h).toMatch(/href="\/id\/proyek\/jeda" aria-current="true"/);
		expect(h).not.toContain('bilah__terbaru');
		// Spasi di awal ekor nama tidak boleh dipangkas ("FARREZ AL HAKIM", bukan "FARREZAL HAKIM").
		expect(h).toContain('FARREZ<span class="bilah__nama-ekor"> AL HAKIM</span>');
	});
	it('di arsip ada tautan versi terbaru', () => {
		jalur = '/en/arsip/cd';
		expect(html(Bilah)).toContain('Latest version');
	});
});

it('Coret: satu kelompok per garis, VARIAN jalur tiap kelompok', () => {
	const h = html(Coret, { garis: senyum(52, 0), lebar: 52, tinggi: 52 });
	expect(h.match(/<g /g)).toHaveLength(3);
	expect(h.match(/<path class="v\d"/g)).toHaveLength(9);
	expect(h).toContain('viewBox="0 0 52 52"');
});
