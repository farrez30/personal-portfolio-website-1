// Bentuk coretan kapur di dalam halaman, sama dengan Senyum, PanahCoret, dan LingkarCoret di
// components/pembuka/CoretKapur.jsx. Geometrinya dari coretan.js yang dipakai bersama (ADR 0050);
// tiap garis punya VARIAN varian yang ditukar 10 kali sedetik (line boil).
import { acak, kurva, lingkar, panah, VARIAN } from '../../../components/pembuka/coretan.js';

export { VARIAN };

/** @typedef {{ varian: string[], t: number, d: number }} Garis */

/** @template T @param {(b: number) => T} f @returns {T[]} */
const tiga = (f) => Array.from({ length: VARIAN }, (_, b) => f(b));

/** Wajah senyum: kepala, dua mata, mulut. @returns {Garis[]} */
export function senyum(u = 52, tunda = 0) {
	const kepala = tiga((b) => lingkar({ x: 6, y: 6, w: u - 12, h: u - 12 }, 11 + b * 13, { pad: 0, goyang: 1.2 }));
	const mata = tiga((b) => {
		const r = acak(21 + b * 5);
		const g = () => (r() - 0.5) * 1.2;
		const ka = [u * 0.38 + g(), u * 0.4 + g()];
		const ki = [u * 0.62 + g(), u * 0.4 + g()];
		return `M${ka[0]} ${ka[1]} l0.5 3 M${ki[0]} ${ki[1]} l0.5 3`;
	});
	const mulut = tiga((b) => {
		const r = acak(31 + b * 7);
		const g = () => (r() - 0.5) * 1.4;
		return kurva([
			[u * 0.32 + g(), u * 0.58 + g()],
			[u * 0.42 + g(), u * 0.68 + g()],
			[u * 0.58 + g(), u * 0.68 + g()],
			[u * 0.7 + g(), u * 0.56 + g()]
		]);
	});
	return [
		{ varian: kepala, t: tunda, d: 650 },
		{ varian: mata, t: tunda + 650, d: 200 },
		{ varian: mulut, t: tunda + 850, d: 350 }
	];
}

/**
 * Panah tangan di kotak lebar x tinggi, dari dan ke dalam pecahan kotak (0 sampai 1).
 * @param {{ lebar?: number, tinggi?: number, dari?: number[], ke?: number[], tekuk?: number, tunda?: number }} o
 * @returns {Garis[]}
 */
export function panahCoret({ lebar = 90, tinggi = 56, dari = [0.05, 0.1], ke = [0.9, 0.85], tekuk = 0.25, tunda = 0 }) {
	const a = [dari[0] * lebar, dari[1] * tinggi];
	const z = [ke[0] * lebar, ke[1] * tinggi];
	const p = tiga((b) => panah(a, z, 41 + b * 9, { tekuk, kepala: 9 }));
	return [
		{ varian: p.map((x) => x.batang), t: tunda, d: 450 },
		{ varian: p.map((x) => x.kepala), t: tunda + 450, d: 150 }
	];
}

/** Lingkar tangan 48x48 di sekeliling ikon tautan. @returns {Garis[]} */
export const lingkarCoret = (benih = 1, tunda = 0) => [
	{ varian: tiga((b) => lingkar({ x: 6, y: 6, w: 36, h: 36 }, benih * 29 + b * 13, { pad: 2, goyang: 1.4 })), t: tunda, d: 550 }
];

/**
 * Action Svelte: garis tersembunyi sampai masuk layar, lalu varian 0 menggambar dirinya dan varian
 * ditukar 10 kali sedetik selama terlihat (tanpa getar bila gerak dikurangi).
 * @param {SVGSVGElement} el
 */
export function hidupkan(el) {
	for (const p of el.querySelectorAll('path.v0')) {
		const garis = /** @type {SVGPathElement} */ (p);
		garis.style.setProperty('--panjang', String(Math.ceil(garis.getTotalLength()) + 2));
	}
	const diam = matchMedia('(prefers-reduced-motion: reduce)').matches;
	/** @type {ReturnType<typeof setInterval> | undefined} */
	let jam;
	let b = 0;
	/** @param {boolean} ya */
	const getar = (ya) => {
		clearInterval(jam);
		jam = ya && !diam ? setInterval(() => el.setAttribute('data-b', String((b = (b + 1) % VARIAN))), 100) : undefined;
	};
	const io = new IntersectionObserver(
		([e]) => {
			if (e.isIntersecting) el.setAttribute('data-tampil', '');
			getar(e.isIntersecting);
		},
		{ rootMargin: '0px 0px -10% 0px' }
	);
	io.observe(el);
	return {
		destroy() {
			io.disconnect();
			clearInterval(jam);
		}
	};
}
