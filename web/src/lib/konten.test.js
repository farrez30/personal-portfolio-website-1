import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { gabungKlien, gabungProyek, gabungSitus, gabungTeks, proyek, KLIEN } from './konten.js';
import { proyek as proyekDasar } from '../../../content/proyek.js';
import { KLIEN as klienDasar } from '../../../content/klien.js';
import { situs as situsDasar } from '../../../content/situs.js';

const baca = (/** @type {string} */ n) => JSON.parse(readFileSync(new URL(`../../content/${n}.json`, import.meta.url), 'utf8'));

const dasarK = [
	{ slug: 'a', nama: 'A', industri: { id: 'ia', en: 'ie' }, kerja: { id: 'ka', en: 'ke' }, kelompok: 'x' },
	{ slug: 'b', nama: 'B', industri: { id: 'ib', en: 'ib-en' }, kelompok: 'x' }
];
const dasarP = [{ slug: 'p', judul: { id: 'j', en: 'j-en' }, ringkas: { id: 'r', en: 'r-en' }, status: 'dipakai', periode: '2026', buklet: {} }];

describe('gabungTeks', () => {
	it('jalur sah: bahasa yang diisi menimpa, yang lain tetap', () => {
		expect(gabungTeks({ id: 'a', en: 'b' }, { en: ' baru ' })).toEqual({ id: 'a', en: 'baru' });
	});
	it.each([[null], [undefined], ['teks'], [[]], [42], [{}], [{ id: '', en: '   ' }], [{ id: 5, en: null }]])('timpa salah bentuk %j dibiarkan', (t) => {
		expect(gabungTeks({ id: 'a', en: 'b' }, t)).toEqual({ id: 'a', en: 'b' });
	});
	it('bahasa lain yang tidak dikenal diabaikan', () => {
		expect(gabungTeks({ id: 'a', en: 'b' }, { de: 'x' })).toEqual({ id: 'a', en: 'b' });
	});
	it('karakter khusus dan Unicode utuh', () => {
		const t = 'Kopi & "teh" <b>😀</b> \u2013 ü';
		expect(gabungTeks({ id: 'a', en: 'b' }, { id: t }).id).toBe(t);
	});
});

describe('gabungKlien', () => {
	it('tampil:false menyembunyikan, yang lain tetap', () => {
		expect(gabungKlien(dasarK, { daftar: [{ slug: 'a', tampil: false }] }).map((k) => k.slug)).toEqual(['b']);
	});
	it('tampil tidak ada atau bukan false tidak menyembunyikan', () => {
		for (const tampil of [undefined, true, 'false', 0, null]) {
			expect(gabungKlien(dasarK, { daftar: [{ slug: 'a', tampil }] })).toHaveLength(2);
		}
	});
	it('menimpa nama dan teks; urutan dasar terjaga', () => {
		const h = gabungKlien(dasarK, { daftar: [{ slug: 'b', nama: 'Baru', industri: { id: 'x' } }, { slug: 'a', kerja: { en: 'work' } }] });
		expect(h.map((k) => k.slug)).toEqual(['a', 'b']);
		expect(h[1].nama).toBe('Baru');
		expect(h[1].industri).toEqual({ id: 'x', en: 'ib-en' });
		expect(h[0].kerja).toEqual({ id: 'ka', en: 'work' });
	});
	it('kerja tidak ditambahkan bila dasar tidak punya', () => {
		const h = gabungKlien(dasarK, { daftar: [{ slug: 'b', kerja: { id: 'x', en: 'y' } }] });
		expect(h[1].kerja).toBeUndefined();
	});
	it('slug tak dikenal, entri ganda, dan entri rusak diabaikan; yang pertama menang', () => {
		const h = gabungKlien(dasarK, { daftar: [null, 'x', 5, { slug: 'zzz', tampil: false }, { nama: 'tanpa slug' }, { slug: 'a', nama: 'Satu' }, { slug: 'a', nama: 'Dua' }] });
		expect(h.map((k) => k.nama)).toEqual(['Satu', 'B']);
	});
	it.each([[null], [undefined], ['{'], [[]], [{}], [{ daftar: 'x' }], [{ daftar: {} }], [42]])('berkas rusak %j mengembalikan isi lama', (b) => {
		expect(gabungKlien(dasarK, b)).toEqual(dasarK);
	});
	it('tidak mengubah dasar', () => {
		const salin = structuredClone(dasarK);
		gabungKlien(dasarK, { daftar: [{ slug: 'a', nama: 'X', tampil: false }] });
		expect(dasarK).toEqual(salin);
	});
});

describe('gabungProyek', () => {
	it('menimpa judul, ringkas, status, periode', () => {
		const [p] = gabungProyek(dasarP, { daftar: [{ slug: 'p', judul: { en: 'T' }, ringkas: { id: 'R' }, status: 'pilot', periode: '2025' }] });
		expect(p.judul).toEqual({ id: 'j', en: 'T' });
		expect(p.ringkas).toEqual({ id: 'R', en: 'r-en' });
		expect([p.status, p.periode]).toEqual(['pilot', '2025']);
		expect(p.buklet).toEqual({});
	});
	it('status dan periode kosong atau bukan teks memakai isi lama', () => {
		const [p] = gabungProyek(dasarP, { daftar: [{ slug: 'p', status: '  ', periode: 2026 }] });
		expect([p.status, p.periode]).toEqual(['dipakai', '2026']);
	});
	it('tampil:false menghapus proyek', () => {
		expect(gabungProyek(dasarP, { daftar: [{ slug: 'p', tampil: false }] })).toEqual([]);
	});
});

describe('gabungSitus', () => {
	const dasar = { cv: '/assets/a.pdf', email: 'a@b.co', whatsapp: '6281', linkedin: 'https://l.in/x', github: 'https://github.com/x' };
	it('jalur sah', () => {
		const h = gabungSitus(dasar, { email: ' baru@contoh.id ', whatsapp: '6285884061543', cv: 'https://x.test/cv.pdf', github: 'https://github.com/y' });
		expect(h).toMatchObject({ email: 'baru@contoh.id', whatsapp: '6285884061543', cv: 'https://x.test/cv.pdf', github: 'https://github.com/y', linkedin: dasar.linkedin });
	});
	it.each([
		['email', 'bukan-email'],
		['email', 'a b@c.d'],
		['whatsapp', '+6285884061543'],
		['whatsapp', '0812-3456'],
		['whatsapp', '123'],
		['linkedin', 'http://l.in/x'],
		['github', 'javascript:alert(1)'],
		['cv', 'javascript:alert(1)'],
		['cv', 'ftp://x/y.pdf'],
		['cv', 123]
	])('%s=%j ditolak, isi lama dipakai', (k, v) => {
		expect(gabungSitus(dasar, { [k]: v })[/** @type {keyof typeof dasar} */ (k)]).toBe(dasar[/** @type {keyof typeof dasar} */ (k)]);
	});
	it('kunci asing tidak ikut; berkas rusak mengembalikan dasar', () => {
		expect(gabungSitus(dasar, { rahasia: 'x' })).toEqual(dasar);
		for (const b of [null, undefined, 'x', [], 7]) expect(gabungSitus(dasar, b)).toBe(dasar);
	});
});

describe('berkas web/content/*.json', () => {
	it('semuanya JSON sah dan berbentuk daftar atau objek', () => {
		for (const f of readdirSync(new URL('../../content/', import.meta.url)).filter((n) => n.endsWith('.json'))) {
			expect(() => JSON.parse(readFileSync(new URL(`../../content/${f}`, import.meta.url), 'utf8')), f).not.toThrow();
		}
		expect(Array.isArray(baca('klien').daftar)).toBe(true);
		expect(Array.isArray(baca('proyek').daftar)).toBe(true);
	});
	it('slug di JSON semuanya dikenal situs lama, tanpa ganda', () => {
		for (const [n, dasar] of /** @type {[string, any[]][]} */ ([['klien', klienDasar], ['proyek', proyekDasar]])) {
			const slug = baca(n).daftar.map((/** @type {any} */ e) => e.slug);
			expect(new Set(slug).size, `${n} ganda`).toBe(slug.length);
			for (const s of slug) expect(dasar.some((/** @type {any} */ d) => d.slug === s), `${n}/${s}`).toBe(true);
		}
	});
	it('isi awal sama dengan isi lama: tidak ada yang berubah atau hilang', () => {
		expect(KLIEN).toEqual(klienDasar);
		expect(proyek).toEqual(proyekDasar);
		const s = baca('situs');
		expect(gabungSitus(situsDasar, s)).toEqual(situsDasar);
	});
	it('satu suntingan sampai ke hasil gabungan memakai berkas sungguhan', () => {
		const k = baca('klien');
		k.daftar[0].nama = 'Nama Uji';
		k.daftar[1].tampil = false;
		const h = gabungKlien(klienDasar, k);
		expect(h[0].nama).toBe('Nama Uji');
		expect(h.some((x) => x.slug === klienDasar[1].slug)).toBe(false);
		expect(h).toHaveLength(klienDasar.length - 1);
	});
});
