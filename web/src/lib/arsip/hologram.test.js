// Hologram dan Helix (halaman arsip /arsip/cd). Logika pemilihan isi layar diuji sebagai fungsi
// murni; komponennya dirender di server per bahasa. Gerak, miring kursor, video, dan 3D dicek di
// peramban.
import { render } from 'svelte/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { overwriteGetLocale } from '#lib/paraglide/runtime.js';
import { proyek } from '../../../../content/proyek.js';
import { EXPLAINER } from '../../../../content/demo.js';

// Satu slug khusus berisi klip demo tanpa explainer: semua proyek nyata punya explainer.
vi.mock('../../../../content/demo.js', async (asli) => {
	const a = /** @type {any} */ (await asli());
	return {
		...a,
		demoUntuk: (/** @type {string} */ slug) => (slug === 'uji-demo' ? { desktop: '/d.mp4', hp: '/h.mp4' } : a.demoUntuk(slug))
	};
});

const { default: Hologram } = await import('./Hologram.svelte');
const { default: Helix } = await import('./Helix.svelte');
const { pilihLayar, potonganOrbit, jedaJaring } = await import('./layar.js');

let lokal = 'en';
beforeEach(() => overwriteGetLocale(() => /** @type {any} */ (lokal)));
afterEach(() => {
	lokal = 'en';
});

const sumur = { x: 0.5, y: 0.4, w: 0.3 };
/** @param {any} props */
const html = (props) => render(Hologram, { props: { sumur, jalan: false, ...props } }).body.replace(/<!--.*?-->/g, '');

const dasar = {
	slug: 'uji',
	katalog: 'CR-099',
	judul: { id: 'Proyek Uji', en: 'Test Project' },
	warna: '#123456',
	tautan: {}
};
const denganGambar = { ...dasar, slug: 'uji-gambar', layar: { desktop: '/g/d.webp', hp: '/g/h.webp' } };
const denganDemo = { ...dasar, slug: 'uji-demo', layar: { desktop: '/g/d.webp', hp: '/g/h.webp' } };
const nyata = (/** @type {string} */ slug) => /** @type {any} */ (proyek.find((p) => p.slug === slug));

describe('pilihLayar (murni)', () => {
	const arg = { perangkat: /** @type {const} */ ('desktop'), lokal: 'en', bolehTanam: false, pakaiSitus: false };

	it('explainer bernarasi lebih dulu, berkas per bahasa', () => {
		const p = nyata('viralytics');
		const en = pilihLayar({ p, ...arg });
		expect(en.demo).toBe('/assets/demo/explainer/viralytics-en.mp4');
		expect(en.narasi).toBe(true);
		expect(pilihLayar({ p, ...arg, lokal: 'id' }).demo).toBe('/assets/demo/explainer/viralytics-id.mp4');
		expect(en.isi).toBe('demo:/assets/demo/explainer/viralytics-en.mp4');
	});

	it('tanpa explainer jatuh ke klip demo per perangkat, tanpa narasi', () => {
		const d = pilihLayar({ p: denganDemo, ...arg });
		expect(d).toMatchObject({ demo: '/d.mp4', narasi: false, gambar: '/g/d.webp', explainer: null });
		expect(pilihLayar({ p: denganDemo, ...arg, perangkat: 'hp' }).demo).toBe('/h.mp4');
	});

	it('tanpa demo memakai gambar per perangkat, lalu ilustrasi, lalu kosong (jalur gagal)', () => {
		expect(pilihLayar({ p: denganGambar, ...arg, perangkat: 'hp' })).toMatchObject({ demo: null, gambar: '/g/h.webp', isi: 'gambar:/g/h.webp' });
		const ilus = { ...dasar, slug: 'uji-ilus', ilustrasi: '/i/x.webp' };
		expect(pilihLayar({ p: ilus, ...arg }).isi).toBe('gambar:/i/x.webp');
		expect(pilihLayar({ p: dasar, ...arg })).toMatchObject({ demo: null, gambar: null, isi: 'kosong:uji', tautanKeluar: null });
	});

	it('situs langsung hanya di domain yang boleh, bila proyek menandai tanam dan ada situs', () => {
		const p = { ...denganGambar, tanam: true, tautan: { situs: 'https://x.test' } };
		expect(pilihLayar({ p, ...arg }).langsung).toBe(false);
		const di = pilihLayar({ p, ...arg, bolehTanam: true });
		expect(di).toMatchObject({ langsung: true, bisaLangsung: true, demo: null, isi: 'situs:desktop:https://x.test' });
		expect(pilihLayar({ p: { ...p, tanam: false }, ...arg, bolehTanam: true }).bisaLangsung).toBe(false);
		expect(pilihLayar({ p: { ...p, tautan: {} }, ...arg, bolehTanam: true }).bisaLangsung).toBe(false);
	});

	it('proyek dengan explainer baru pindah ke situs langsung bila pengunjung memilihnya', () => {
		const p = { ...nyata('fifofun'), tanam: true, tautan: { situs: 'https://x.test' } };
		const a = { ...arg, bolehTanam: true };
		expect(pilihLayar({ p, ...a })).toMatchObject({ langsung: false, bisaLangsung: true, narasi: true });
		expect(pilihLayar({ p, ...a, pakaiSitus: true })).toMatchObject({ langsung: true, narasi: false, demo: null });
	});

	it('tautan keluar: situs dulu, kalau tidak ada case study', () => {
		expect(pilihLayar({ p: { ...dasar, tautan: { situs: 'https://s', kasus: 'https://k' } }, ...arg }).tautanKeluar).toBe('https://s');
		expect(pilihLayar({ p: { ...dasar, tautan: { kasus: 'https://k' } }, ...arg }).tautanKeluar).toBe('https://k');
	});

	it('sumber demo dan explainer bisa disuntikkan', () => {
		const r = pilihLayar({ p: dasar, ...arg, demoDari: () => ({ desktop: '/z.mp4' }), explainerDari: () => null });
		expect(r.demo).toBe('/z.mp4');
	});
});

describe('potonganOrbit dan jedaJaring (murni)', () => {
	it('stack lalu infrastruktur, paling banyak enam, kunci tak dikenal dilewati', () => {
		const p = { arsitektur: { teknologi: { stack: ['react', 'typescript', 'nextjs', 'prisma', 'tidak-ada'], infrastruktur: ['docker', 'vercel', 'github'] } } };
		const o = potonganOrbit(p);
		expect(o.map((x) => x.kunci)).toEqual(['react', 'typescript', 'nextjs', 'prisma', 'docker', 'vercel']);
		expect(o[0].ikon.jalur.length).toBeGreaterThan(0);
	});
	it('tanpa arsitektur atau daftar kosong tidak ada keping', () => {
		expect(potonganOrbit({})).toEqual([]);
		expect(potonganOrbit({ arsitektur: { teknologi: {} } })).toEqual([]);
	});
	it('jaring pengaman: 700 ms untuk layar kosong, 8 detik untuk isi lain', () => {
		expect(jedaJaring('kosong:x')).toBe(700);
		expect(jedaJaring('gambar:/a.webp')).toBe(8000);
		expect(jedaJaring('demo:/a.mp4')).toBe(8000);
	});
});

describe.each(['id', 'en'])('Hologram render server (%s)', (l) => {
	const T = {
		id: { desktop: 'Desktop', hp: 'HP', bisukan: 'Bisukan', tampilan: 'Tampilan layar', memuat: 'MENYELARASKAN SINYAL', perbesar: 'Perbesar layar', bukaTab: 'Buka' },
		en: { desktop: 'Desktop', hp: 'Phone', bisukan: 'Mute', tampilan: 'Screen view', memuat: 'TUNING SIGNAL', perbesar: 'Enlarge screen', bukaTab: 'Open' }
	}[/** @type {'id' | 'en'} */ (l)];

	it('proyek dengan explainer: video bernarasi sesuai bahasa, tombol tampilan dan bisukan berlabel', () => {
		lokal = l;
		const p = nyata('viralytics');
		const h = html({ p });
		expect(h).toContain(`src="/assets/demo/explainer/viralytics-${l}.mp4"`);
		expect(h).toContain('class="holo__explainer"');
		expect(h).toContain(`aria-label="${T.tampilan}"`);
		expect(h).toContain(`aria-label="${T.perbesar}"`);
		expect(h).toMatch(new RegExp(`aria-pressed="true"[^>]*>[^<]*(<svg.*?</svg>)?\\s*${T.desktop}`));
		expect(h).toContain(T.hp);
		expect(h).toContain(T.bisukan);
		expect(h).toContain(`${p.katalog} // ${T.memuat}`);
		expect(h).toContain(p.judul[l].toUpperCase());
		expect(h).toContain('holo--beku');
	});

	it('klip demo tanpa explainer: berulang dan tanpa tombol bisukan', () => {
		lokal = l;
		const h = html({ p: denganDemo });
		expect(h).toContain('src="/d.mp4"');
		expect(h).toContain('poster="/g/d.webp"');
		expect(h).toContain('loop');
		expect(h).not.toContain('holo__explainer');
		expect(h).not.toContain(T.bisukan);
	});

	it('tanpa demo: tangkapan layar, tanpa video', () => {
		lokal = l;
		const h = html({ p: denganGambar });
		expect(h).toContain('<img src="/g/d.webp"');
		expect(h).not.toContain('<video');
	});

	it('jalur gagal: tanpa demo, gambar, dan tautan, layar kosong berwarna dengan nama proyek', () => {
		lokal = l;
		const h = html({ p: dasar });
		expect(h).toContain('class="holo__kosong"');
		expect(h).toContain('background: #123456');
		expect(h).toContain(dasar.judul[l]);
		expect(h).not.toContain('<video');
		expect(h).not.toContain('<img');
		expect(h).not.toContain('<a ');
	});

	it('tautan keluar membuka tab baru dan berlabel sesuai asalnya (situs atau case study)', () => {
		lokal = l;
		const situs = html({ p: { ...dasar, tautan: { situs: 'https://s.test' } } });
		expect(situs).toContain('href="https://s.test" target="_blank" rel="noopener noreferrer"');
		expect(situs).toContain(T.bukaTab);
		const kasus = html({ p: { ...dasar, tautan: { kasus: 'https://k.test' } } });
		expect(kasus).toContain('href="https://k.test"');
		expect(kasus).not.toContain(`${T.bukaTab} `);
	});

	it('keping teknologi mengorbit memakai nama sesuai bahasa; status LIVE saat jalan, dan keluar mematikan nyala', () => {
		lokal = l;
		const p = { ...dasar, arsitektur: { teknologi: { stack: ['docker'], infrastruktur: [] } } };
		expect(html({ p })).toContain('Docker');
		const nyala = html({ p, jalan: true });
		expect(nyala).toContain('holo--nyala');
		expect(nyala).toContain('LIVE');
		const keluar = html({ p, jalan: true, keluar: true });
		expect(keluar).toContain('holo--beku');
		expect(keluar).toContain('holo--keluar');
	});

	it('posisi sumur masuk ke variabel CSS', () => {
		lokal = l;
		expect(html({ p: dasar })).toContain('--sx: 50%; --sy: 40%; --syf: 0.4; --sw: 30%');
	});
});

describe('Hologram jalur gagal', () => {
	it('tanpa sumur tidak merender apa-apa', () => {
		expect(html({ p: dasar, sumur: null })).toBe('');
		expect(html({ p: dasar, sumur: undefined })).toBe('');
	});
	it('semua proyek nyata bisa dirender di dua bahasa tanpa melempar', () => {
		for (const l of ['id', 'en']) {
			lokal = l;
			for (const p of proyek) expect(() => html({ p })).not.toThrow();
		}
		expect(proyek.every((p) => EXPLAINER.includes(p.slug))).toBe(true);
	});
});

describe('Helix', () => {
	it('render server tidak melempar dan hanya menaruh wadah tersembunyi untuk pembaca layar', () => {
		const h = render(Helix).body.replace(/<!--.*?-->/g, '');
		expect(h).toBe('<figure class="helix"><div class="helix__panggung" aria-hidden="true"></div></figure>');
	});
});
