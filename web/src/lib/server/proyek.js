import { error } from '@sveltejs/kit';
import { getLocale } from '#lib/paraglide/runtime.js';
import { cariProyek, halamanTampil, eksperimenUntukProyek, alamatHalaman } from './isi.js';

/**
 * Proyek untuk halaman /proyek/[slug] dan arsitekturnya; slug tak dikenal jadi 404.
 * @param {string} slug
 */
export function muatProyek(slug) {
	const p = cariProyek(slug);
	if (!p) error(404);
	// Proyek yang punya eksperimen di System Design Lab membuka halamannya dari album (ADR 0027).
	const e = eksperimenUntukProyek(slug);
	const lokal = getLocale();
	return {
		p,
		halaman: halamanTampil(p),
		lab: e ? { halaman: e.halaman.map((h) => ({ kunci: h.kunci, judul: h.judul, href: alamatHalaman(e, h, lokal) })) } : null
	};
}
