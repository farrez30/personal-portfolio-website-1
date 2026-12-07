// Panggung dan RakGulir: logika murni (urutan rak, peta gulir, rute hash) dan render server per bahasa.
// Adegan 3D dan gerak dicek di peramban (docs/tulis-ulang.md).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { render } from 'svelte/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { m } from '#lib/paraglide/messages.js';
import { overwriteGetLocale } from '#lib/paraglide/runtime.js';
import { PROYEK, albumMusik } from '../imersif/bersama.js';
import { susunRak, jepitIndeks, topGulir, jarakGulir, posisiRak, hashRute, uraiHash, bacaHash } from './panggung.js';

// Hologram dikerjakan terpisah; tidak pernah dirender di sini (proyeksi hanya muncul sesudah Play di peramban).
vi.mock('./Hologram.svelte', () => ({ default: () => {} }));
const { default: Panggung } = await import('./Panggung.svelte');
const { default: RakGulir } = await import('./RakGulir.svelte');

const folder = dirname(fileURLToPath(import.meta.url));
const rak = susunRak(PROYEK, albumMusik);
const dengan = (/** @type {any} */ x) => rak.find(x);

describe('susunRak', () => {
	it('CD musik selalu di ujung, daftar masukan tidak berubah', () => {
		const daftar = [{ slug: 'a' }, { slug: 'b' }];
		const hasil = susunRak(daftar, { slug: 'musik' });
		expect(hasil.map((x) => x.slug)).toEqual(['a', 'b', 'musik']);
		expect(daftar).toHaveLength(2);
	});
	it('daftar kosong tetap menyisakan CD musik', () => {
		expect(susunRak([], { slug: 'musik' })).toEqual([{ slug: 'musik' }]);
	});
	it('rak situs: semua proyek tampil, lalu albumMusik', () => {
		expect(rak).toHaveLength(PROYEK.length + 1);
		expect(rak.at(-1)).toBe(albumMusik);
		expect(new Set(rak.map((x) => x.slug)).size).toBe(rak.length);
	});
});

describe('jepitIndeks', () => {
	it('di dalam rentang dibiarkan', () => expect(jepitIndeks(2, 5)).toBe(2));
	it('batas: 0 dan n-1 tetap, di luarnya dijepit', () => {
		expect(jepitIndeks(0, 5)).toBe(0);
		expect(jepitIndeks(4, 5)).toBe(4);
		expect(jepitIndeks(-1, 5)).toBe(0);
		expect(jepitIndeks(5, 5)).toBe(4);
		expect(jepitIndeks(99, 5)).toBe(4);
	});
	it('rak kosong, NaN, dan tak terhingga jatuh ke 0', () => {
		expect(jepitIndeks(3, 0)).toBe(0);
		expect(jepitIndeks(Number.NaN, 5)).toBe(0);
		expect(jepitIndeks(Infinity, 5)).toBe(0);
	});
});

describe('topGulir', () => {
	// n = 4 album, bagian mulai di y = 1000, jarak gulir 900: album ke-i di 1000 + i * 300.
	it('memetakan indeks ke posisi gulir sama rata', () => {
		expect([0, 1, 2, 3].map((i) => topGulir(i, 4, 1000, 900))).toEqual([1000, 1300, 1600, 1900]);
	});
	it('indeks di luar rentang dijepit ke album pertama dan terakhir', () => {
		expect(topGulir(-3, 4, 1000, 900)).toBe(1000);
		expect(topGulir(10, 4, 1000, 900)).toBe(1900);
	});
	it('rak satu album tidak membagi nol', () => {
		expect(topGulir(0, 1, 1000, 900)).toBe(1000);
		expect(topGulir(0, 0, 1000, 900)).toBe(1000);
	});
	it('berbalik dengan posisiRak di titik album', () => {
		for (let i = 0; i < 4; i++) expect(posisiRak(topGulir(i, 4, 1000, 900), 1000, 900, 4)).toBeCloseTo(i);
	});
});

describe('jarakGulir dan posisiRak', () => {
	it('jarak = tinggi bagian dikurangi layar, tidak pernah di bawah 1', () => {
		expect(jarakGulir(3000, 800)).toBe(2200);
		expect(jarakGulir(800, 800)).toBe(1);
		expect(jarakGulir(500, 800)).toBe(1);
	});
	it('posisi pecahan di tengah rak', () => expect(posisiRak(1450, 1000, 900, 4)).toBeCloseTo(1.5));
	it('sebelum dan sesudah bagian rak dijepit ke ujung', () => {
		expect(posisiRak(0, 1000, 900, 4)).toBe(0);
		expect(posisiRak(9999, 1000, 900, 4)).toBe(3);
	});
	it('rak satu album selalu 0', () => expect(posisiRak(1500, 1000, 900, 1)).toBe(0));
});

describe('rute hash', () => {
	it('hashRute per keadaan, keadaan tak dikenal tanpa akhiran', () => {
		expect(hashRute('jeda', 'rak')).toBe('#/jeda');
		expect(hashRute('jeda', 'buka')).toBe('#/jeda/buka');
		expect(hashRute('jeda', 'putar')).toBe('#/jeda/putar');
		expect(hashRute('jeda', 'buklet')).toBe('#/jeda/buklet');
		expect(hashRute('jeda', 'aneh')).toBe('#/jeda');
	});
	it('uraiHash menemukan indeks dan aksi, sah untuk CD musik juga', () => {
		const slug = rak[1].slug;
		expect(uraiHash(`#/${slug}/buka`, rak)).toEqual({ i: 1, slug, aksi: 'buka' });
		expect(uraiHash(`#/${slug}`, rak)).toEqual({ i: 1, slug, aksi: undefined });
		expect(uraiHash(`#/${albumMusik.slug}/putar`, rak)?.i).toBe(rak.length - 1);
	});
	it('slug tidak dikenal, hash kosong, dan "#rak" ditolak', () => {
		expect(uraiHash('#/tidak-ada/buka', rak)).toBeNull();
		expect(uraiHash('', rak)).toBeNull();
		expect(uraiHash('#rak', rak)).toBeNull();
		expect(uraiHash('#/jeda', [])).toBeNull();
	});
	it('hashRute lalu uraiHash kembali ke album yang sama untuk semua keadaan', () => {
		for (const x of rak) for (const k of ['rak', 'buka', 'putar', 'buklet']) expect(uraiHash(hashRute(x.slug, k), rak)?.slug).toBe(x.slug);
	});
});

describe('bacaHash', () => {
	/** @param {string} hash */
	const adegan = (hash) => {
		const a = { keadaan: 'rak', tutup: vi.fn(), fokus: vi.fn(), lompat: vi.fn(), buka: vi.fn(), dengarkan: vi.fn(), bukaBuklet: vi.fn() };
		vi.stubGlobal('location', { hash });
		return a;
	};
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.useRealTimers();
	});

	it('hash tak dikenal tidak menyentuh adegan', () => {
		const a = adegan('#/tidak-ada');
		bacaHash(rak, a, false);
		expect(a.lompat).not.toHaveBeenCalled();
		expect(a.fokus).not.toHaveBeenCalled();
	});
	it('muat pertama: lompat ke album, dan gulir halaman hanya bila ada aksi', () => {
		const keGulir = vi.fn();
		const a = adegan(`#/${rak[2].slug}`);
		bacaHash(rak, a, false, keGulir);
		expect(a.lompat).toHaveBeenCalledWith(2);
		expect(keGulir).not.toHaveBeenCalled();
		const b = adegan(`#/${rak[2].slug}/buka`);
		bacaHash(rak, b, false, keGulir);
		expect(keGulir).toHaveBeenCalledWith(2, false);
		expect(b.buka).toHaveBeenCalledWith(rak[2].slug);
	});
	it('dari luar: menutup album yang terbuka, lalu fokus tanpa lompat dan tanpa gulir', () => {
		const keGulir = vi.fn();
		const a = adegan(`#/${rak[1].slug}/buka`);
		a.keadaan = 'buka';
		bacaHash(rak, a, true, keGulir);
		expect(a.tutup).toHaveBeenCalledOnce();
		expect(a.fokus).toHaveBeenCalledWith(1);
		expect(a.lompat).not.toHaveBeenCalled();
		expect(keGulir).not.toHaveBeenCalled();
	});
	it('putar dan buklet menunda 1,2 s; buka tidak', () => {
		vi.useFakeTimers();
		const p = adegan(`#/${rak[0].slug}/putar`);
		bacaHash(rak, p, false);
		expect(p.dengarkan).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1200);
		expect(p.dengarkan).toHaveBeenCalledOnce();
		const b = adegan(`#/${rak[0].slug}/buklet`);
		bacaHash(rak, b, false);
		vi.advanceTimersByTime(1200);
		expect(b.bukaBuklet).toHaveBeenCalledOnce();
		const o = adegan(`#/${rak[0].slug}/buka`);
		bacaHash(rak, o, false);
		vi.advanceTimersByTime(5000);
		expect(o.dengarkan).not.toHaveBeenCalled();
		expect(o.bukaBuklet).not.toHaveBeenCalled();
	});
	it('aksi asing diabaikan', () => {
		const a = adegan(`#/${rak[0].slug}/meledak`);
		bacaHash(rak, a, false);
		expect(a.buka).not.toHaveBeenCalled();
	});
});

describe('render server', () => {
	/** @type {'id' | 'en'} */
	let lokal = 'en';
	beforeEach(() => overwriteGetLocale(() => /** @type {any} */ (lokal)));

	const tampil = (/** @type {any} */ props = {}) => render(Panggung, { props: { keadaanAwal: props } }).body;
	const proyekDenganTautan = PROYEK.find((x) => x.tautan?.repo && x.tautan?.situs) ?? PROYEK[0];
	const putar = { keadaan: 'putar', duduk: true, aktif: proyekDenganTautan.slug, fokus: PROYEK.indexOf(proyekDenganTautan) };

	for (const bahasa of /** @type {const} */ (['id', 'en'])) {
		describe(bahasa, () => {
			beforeEach(() => {
				lokal = bahasa;
			});

			it('rak: kontrol berbahasa, panah, petunjuk gulir, dan judul album yang bisa dibuka', () => {
				const h = tampil();
				expect(h).toContain('panggung--rak');
				expect(h).toContain(`>${m.panggung_tentang()}<`);
				expect(h).toContain(m.panggung_kontak());
				expect(h).toContain(`aria-label="${m.rak_sebelumnya()}"`);
				expect(h).toContain(`aria-label="${m.rak_berikutnya()}"`);
				expect(h).toContain(m.rak_petunjukGulir());
				expect(h).toContain(`aria-label="${m.rak_buka()}: ${PROYEK[0].judul[bahasa]}"`);
				expect(h).toContain(`aria-label="${m.panggung_memuat()}"`);
				expect(h).toContain('role="progressbar"');
				expect(h).toContain(`${PROYEK[0].katalog} ${PROYEK[0].judul[bahasa]}, ${m.panggung_keadaan_rak()}`);
			});
			it('rak: panah sebelumnya mati di album pertama, berikutnya hidup', () => {
				const h = tampil();
				expect(h).toMatch(new RegExp(`<button[^>]*disabled[^>]*aria-label="${m.rak_sebelumnya()}"`));
				expect(h).not.toMatch(new RegExp(`<button[^>]*disabled[^>]*aria-label="${m.rak_berikutnya()}"`));
			});
			it('rak: di album terakhir (CD musik) panah berikutnya mati dan teks ringkas musik tampil', () => {
				const h = tampil({ fokus: rak.length - 1 });
				expect(h).toMatch(new RegExp(`<button[^>]*disabled[^>]*aria-label="${m.rak_berikutnya()}"`));
				expect(h).toContain(albumMusik.ringkas[bahasa]);
				expect(h).toContain(`${albumMusik.katalog} ${albumMusik.judul[bahasa]}`);
			});
			it('rak: info proyek memuat jenis, periode, dan status berbahasa', () => {
				const h = tampil();
				const x = PROYEK[0];
				expect(h).toContain(`${/** @type {any} */ (m)[`rak_jenis_${x.jenis}`]()}, ${x.periode}, ${/** @type {any} */ (m)[`rak_status_${x.status}`]()}`);
			});
			it('rak: ringkasan muncul hanya saat CD terbalik', () => {
				expect(tampil()).not.toContain('panggung__ringkas');
				const h = tampil({ terbalik: true });
				expect(h).toContain('panggung__ringkas');
				expect(h).toContain(PROYEK[0].ringkas[bahasa]);
			});
			it('buka: tombol Tutup, Buklet, dan Putar; tanpa panah rak', () => {
				const h = tampil({ keadaan: 'buka', aktif: PROYEK[0].slug });
				expect(h).toContain('panggung--buka');
				expect(h).toContain(`>${m.panggung_tutup()}<`);
				expect(h).toContain(`>${m.panggung_buklet()}<`);
				expect(h).toContain(`>${m.panggung_putarCakram()}<`);
				expect(h).not.toContain(m.rak_petunjukGulir());
				expect(h).not.toContain(`aria-label="${m.rak_berikutnya()}"`);
				expect(h).toContain('tabindex="-1"');
				expect(h).toContain(m.panggung_keadaan_buka());
			});
			it('buklet: halaman sebelumnya dan berikutnya; senter UV hanya bila terlihat', () => {
				const polos = tampil({ keadaan: 'buklet', aktif: PROYEK[0].slug });
				expect(polos).toContain(`aria-label="${m.panggung_halamanSebelumnya()}"`);
				expect(polos).toContain(`aria-label="${m.panggung_halamanBerikutnya()}"`);
				expect(polos).not.toContain('senter__lampu');
				const uv = tampil({ keadaan: 'buklet', aktif: PROYEK[0].slug, uvTerlihat: true });
				expect(uv).toContain(`</span>${m.panggung_senter()}`);
				expect(uv).toContain('aria-pressed="false"');
				expect(tampil({ keadaan: 'buklet', aktif: PROYEK[0].slug, uvTerlihat: true, senter: true })).toContain('senter--nyala');
			});
			it('putar dan duduk: pemutar putar, jeda, sebelumnya, berikutnya, plus tombol Eject', () => {
				const h = tampil(putar);
				expect(h).toContain('panggung--putar');
				expect(h).toContain(`>${m.panggung_keluarkan()}<`);
				expect(h).toContain(`role="group" aria-label="${m.panggung_pemutar()}"`);
				for (const k of [m.panggung_sebelumnya(), m.panggung_putar(), m.panggung_jeda(), m.panggung_berikutnya()]) expect(h).toContain(`aria-label="${k}"`);
				// jeda: belum jalan, jadi Pause yang tertekan
				expect(h).toMatch(new RegExp(`aria-label="${m.panggung_putar()}" aria-pressed="false"`));
				expect(h).toMatch(new RegExp(`aria-label="${m.panggung_jeda()}" aria-pressed="true"`));
			});
			it('putar: tautan GitHub dan tautan situs berbahasa membuka tab baru dengan rel aman', () => {
				const h = tampil(putar);
				expect(h).toContain(`href="${proyekDenganTautan.tautan.repo}" target="_blank" rel="noopener noreferrer">GitHub<`);
				expect(h).toContain(`href="${proyekDenganTautan.tautan.situs}"`);
				expect(h).toContain(m.panggung_bukaTab());
			});
			it('putar tanpa duduk: pemutar belum muncul', () => {
				expect(tampil({ ...putar, duduk: false })).not.toContain('panggung__transport');
			});
			it('putar CD musik: tanpa tautan, tanpa hologram', () => {
				const h = tampil({ keadaan: 'putar', duduk: true, aktif: albumMusik.slug, fokus: rak.length - 1 });
				expect(h).not.toContain('GitHub');
				expect(h).toContain(`aria-label="${m.panggung_putar()}"`);
				expect(h).toContain(albumMusik.judul[bahasa]);
			});
			it('putar: pemutar mati di ujung (sebelumnya di album 0, berikutnya di CD musik)', () => {
				const awal = tampil({ ...putar, fokus: 0 });
				expect(awal).toMatch(new RegExp(`<button[^>]*aria-label="${m.panggung_sebelumnya()}"[^>]*disabled`));
				const akhir = tampil({ keadaan: 'putar', duduk: true, aktif: albumMusik.slug, fokus: rak.length - 1 });
				expect(akhir).toMatch(new RegExp(`<button[^>]*aria-label="${m.panggung_berikutnya()}"[^>]*disabled`));
			});
			it('kursor gelembung dan keadaan tersembunyi dari pembaca layar', () => {
				const h = tampil({ senter: true });
				expect(h).toContain('class="gelembung"');
				expect(h).toContain('data-senter="1"');
				expect(h).toContain('data-adegan=""');
				expect(h).toMatch(/panggung__kanvas" aria-hidden="true"/);
			});
		});
	}

	it('bahasa yang berbeda menghasilkan label yang berbeda', () => {
		lokal = 'id';
		const id = tampil();
		lokal = 'en';
		const en = tampil();
		expect(id).not.toBe(en);
		expect(id).toContain('Tentang');
		expect(en).toContain('About');
	});

	it('RakGulir: bagian #rak setinggi (n-1) * 42vh + 100vh tanpa isi panggung di server', () => {
		const h = render(RakGulir).body;
		expect(h).toContain('id="rak"');
		expect(h).toContain('class="rak-gulir"');
		expect(h).toContain(`height: calc(${rak.length - 1} * 42vh + 100vh)`);
		expect(h).not.toContain('panggung__kanvas');
	});
});

describe('berkas sumber', () => {
	const sumber = readFileSync(join(folder, 'Panggung.svelte'), 'utf8');
	it('adegan three.js dimuat terpisah, tidak diimpor statis', () => {
		expect(sumber).toMatch(/import\('\.\.\/\.\.\/\.\.\/\.\.\/components\/imersif\/adegan\.js'\)/);
		expect(sumber).not.toMatch(/^\s*import .*imersif\/adegan\.js/m);
	});
	it('semua kunci pesan yang dipakai statis ada di kamus', async () => {
		const en = JSON.parse(readFileSync(join(folder, '../../../messages/en.json'), 'utf8'));
		const dipakai = [...sumber.matchAll(/\bm\.([a-zA-Z_]+)\(/g)].map((x) => x[1]);
		expect(dipakai.length).toBeGreaterThan(15);
		expect(dipakai.filter((k) => !(k in en))).toEqual([]);
	});
});
