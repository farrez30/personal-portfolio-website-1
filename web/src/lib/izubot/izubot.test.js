// Izubot (maskot di pojok kanan bawah). Logika murni di gerak.js diuji sebagai fungsi; komponennya
// dirender di server per bahasa. Gerak, seret, transisi, dan panel obrolan dicek di peramban.
import { render } from 'svelte/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { overwriteGetLocale } from '#lib/paraglide/runtime.js';
import { ARAH, pilihArah } from '../../../../components/izubot/transisi.js';
import { DAFTAR_CARA, pilihCara } from '../../../../components/izubot/pulang.js';
import {
	AMBANG_SERET,
	JARAK_DEKAT,
	KUNCI_ARAH,
	KUNCI_PULANG,
	KUNCI_TERBUKA,
	baca,
	labelUntuk,
	melewatiAmbangSeret,
	riwayatBaru,
	riwayatDari,
	simpan,
	tentukanArah,
	tentukanCara
} from './gerak.js';

const { default: Izubot } = await import('./Izubot.svelte');

let bahasa = 'en';
beforeEach(() => overwriteGetLocale(() => /** @type {any} */ (bahasa)));
afterEach(() => {
	bahasa = 'en';
});

/** @param {any} [props] */
const html = (props = {}) => render(Izubot, { props }).body.replace(/<!--.*?-->/g, '');

describe('render server', () => {
	it('memuat peluncur berlabel per bahasa, tanpa tokoh', () => {
		const en = html();
		expect(en).toContain('class="maskot"');
		expect(en).toContain('aria-label="Call Izubot"');
		expect(en).toContain('title="Call Izubot"');
		expect(en).not.toContain('maskot__tokoh');
		bahasa = 'id';
		const id = html();
		expect(id).toContain('aria-label="Panggil Izubot"');
		expect(id).not.toContain('Call Izubot');
	});

	it('bahasa tanpa terjemahan jatuh ke Inggris, dan prop lokal menang atas getLocale', () => {
		bahasa = 'de';
		expect(html()).toContain('aria-label="Call Izubot"');
		expect(html({ lokal: 'id' })).toContain('aria-label="Panggil Izubot"');
	});

	it('tidak melempar dengan atau tanpa kunci situs, dan panel obrolan belum dimuat', () => {
		expect(() => html({ kunciSitus: '1x00000000000000000000AA' })).not.toThrow();
		expect(html({ kunciSitus: 'k' })).not.toContain('obrolan');
	});

	it('peluncur punya muka kotak berantena (SVG 32 px) dan tombolnya type=button', () => {
		const h = html();
		expect(h).toContain('viewBox="0 0 32 32"');
		expect(h).toMatch(/<button type="button" class="maskot__peluncur"/);
	});
});

describe('label dan kunci penyimpanan', () => {
	it('label tiga kata kunci per bahasa', () => {
		expect(labelUntuk('id')).toEqual({ panggil: 'Panggil Izubot', tutup: 'Sembunyikan Izubot', sapa: 'Ngobrol dengan Izubot' });
		expect(labelUntuk('en').panggil).toBe('Call Izubot');
		expect(labelUntuk('ja')).toBe(labelUntuk('en'));
	});

	it('kunci sessionStorage tidak berubah (dibaca juga oleh skrip cek dan sesi lama)', () => {
		expect([KUNCI_TERBUKA, KUNCI_ARAH, KUNCI_PULANG]).toEqual(['izubot:terbuka', 'izubot:arah', 'izubot:pulang']);
	});

	it('simpan dan baca menelan galat penyimpanan yang ditolak', () => {
		const tolak = {
			setItem() {
				throw new Error('kuota');
			},
			getItem() {
				throw new Error('privat');
			}
		};
		expect(() => simpan(tolak, 'k')).not.toThrow();
		expect(baca(tolak, 'k')).toBeNull();
		/** @type {Record<string, string>} */
		const isi = {};
		const ok = { setItem: (/** @type {string} */ k, /** @type {string} */ v) => (isi[k] = v), getItem: (/** @type {string} */ k) => isi[k] ?? null };
		simpan(ok, 'a');
		simpan(ok, 'b', 'x');
		expect([baca(ok, 'a'), baca(ok, 'b'), baca(ok, 'c')]).toEqual(['1', 'x', null]);
	});
});

describe('ambang seret (WCAG 2.5.2)', () => {
	it('8 px', () => expect(AMBANG_SERET).toBe(8));

	it('di bawah ambang tetap klik, tepat di ambang dan lebih sudah seret', () => {
		expect(melewatiAmbangSeret(0, 0)).toBe(false);
		expect(melewatiAmbangSeret(7.99, 0)).toBe(false);
		expect(melewatiAmbangSeret(5, 5)).toBe(false); // 7,07
		expect(melewatiAmbangSeret(8, 0)).toBe(true);
		expect(melewatiAmbangSeret(0, -8)).toBe(true);
		expect(melewatiAmbangSeret(6, 6)).toBe(true); // 8,49
	});
});

describe('riwayat', () => {
	it('mengurai teks penyimpanan', () => {
		expect(riwayatDari(null)).toEqual([]);
		expect(riwayatDari('')).toEqual([]);
		expect(riwayatDari('a,b,,c')).toEqual(['a', 'b', 'c']);
	});

	it('menyimpan empat terakhir', () => {
		expect(riwayatBaru([], 'a')).toBe('a');
		expect(riwayatBaru(['a', 'b', 'c', 'd'], 'e')).toBe('b,c,d,e');
	});
});

describe('tentukanArah', () => {
	const daftar = ['portal', 'kilau', 'pintu'];
	/** @param {string[]} r */
	const pilihPertama = (r) => daftar.find((a) => !r.includes(a)) ?? 'portal';

	it('memilih lewat pilih dan mencatatnya di riwayat', () => {
		const h = tentukanArah({ simpanan: 'portal', daftar, pilih: pilihPertama });
		expect(h).toEqual({ arah: 'kilau', simpanan: 'portal,kilau' });
	});

	it('?izubot-arah menang bila dikenal, diabaikan bila tidak', () => {
		expect(tentukanArah({ simpanan: null, paksa: 'pintu', daftar, pilih: () => 'kilau' }).arah).toBe('pintu');
		expect(tentukanArah({ simpanan: null, paksa: 'ngawur', daftar, pilih: () => 'kilau' }).arah).toBe('kilau');
		expect(tentukanArah({ simpanan: null, paksa: false, daftar, pilih: () => 'kilau' }).arah).toBe('kilau');
	});

	it('dengan pilihArah asli: tidak mengulang dua arah terakhir, di segala sebab, ribuan kali', () => {
		for (const sebab of ['klik', 'sapa', 'tutup']) {
			let simpanan = '';
			/** @type {string[]} */
			const urut = [];
			for (let i = 0; i < 300; i++) {
				const h = tentukanArah({ simpanan, daftar: ARAH, pilih: (r) => pilihArah(sebab, r) });
				const dua = riwayatDari(simpanan).slice(-2);
				expect(dua).not.toContain(h.arah);
				expect(ARAH).toContain(h.arah);
				urut.push(h.arah);
				simpanan = h.simpanan;
			}
			expect(riwayatDari(simpanan)).toHaveLength(4);
			expect(new Set(urut).size).toBeGreaterThan(3); // bukan itu-itu saja
		}
	});
});

describe('tentukanCara', () => {
	const pilih = (/** @type {number} */ jarak, /** @type {string[]} */ riwayat) => pilihCara(jarak, riwayat, () => 0);

	it('ada langkah menunggu dan dekat: selalu kilau; jauh: acak dari kantong jauh', () => {
		expect(tentukanCara({ simpanan: null, daftar: DAFTAR_CARA, jarak: JARAK_DEKAT - 1, adaLalu: true, pilih }).cara).toBe('kilau');
		expect(tentukanCara({ simpanan: null, daftar: DAFTAR_CARA, jarak: JARAK_DEKAT, adaLalu: true, pilih: () => 'karet' }).cara).toBe('karet'); // batas: 160 px sudah jauh
		const jauh = tentukanCara({ simpanan: null, daftar: DAFTAR_CARA, jarak: JARAK_DEKAT, adaLalu: true, pilih });
		expect(DAFTAR_CARA).toContain(jauh.cara);
		expect(jauh.simpanan).toBe(jauh.cara);
	});

	it('tanpa langkah menunggu: jarak diteruskan ke pilih', () => {
		/** @type {number[]} */
		const dilihat = [];
		tentukanCara({ simpanan: null, daftar: DAFTAR_CARA, jarak: 321, adaLalu: false, pilih: (j) => (dilihat.push(j), 'karet') });
		tentukanCara({ simpanan: null, daftar: DAFTAR_CARA, jarak: 321, adaLalu: true, pilih: (j) => (dilihat.push(j), 'karet') });
		expect(dilihat).toEqual([321, 0]);
	});

	it('?izubot-pulang menang bila dikenal, dan riwayat dipotong empat', () => {
		expect(tentukanCara({ simpanan: null, paksa: 'renang', daftar: DAFTAR_CARA, jarak: 0, adaLalu: false, pilih }).cara).toBe('renang');
		const h = tentukanCara({ simpanan: 'a,b,c,d', paksa: 'renang', daftar: DAFTAR_CARA, jarak: 0, adaLalu: false, pilih });
		expect(h.simpanan).toBe('b,c,d,renang');
		expect(tentukanCara({ simpanan: null, paksa: 'ngawur', daftar: DAFTAR_CARA, jarak: 500, adaLalu: false, pilih }).cara).not.toBe('ngawur');
	});
});
