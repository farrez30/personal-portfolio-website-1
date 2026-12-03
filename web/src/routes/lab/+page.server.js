import { getLocale } from '#lib/paraglide/runtime.js';
import { eksperimen, alamatHalaman, cariProyek, TEKS_HUB } from '#lib/server/isi.js';

export const load = () => {
	const lokal = getLocale();
	return {
		teks: TEKS_HUB,
		eksperimen: eksperimen.map((e) => {
			const p = cariProyek(e.proyek);
			return {
				slug: e.slug,
				nomor: e.nomor,
				jalur: e.jalur,
				judul: e.judul,
				masalah: e.masalah,
				halaman: e.halaman.map((h) => ({ kunci: h.kunci, judul: h.judul, ket: h.ket, meta: h.meta, href: alamatHalaman(e, h, lokal) })),
				proyek: p ? { slug: p.slug, katalog: p.katalog } : null
			};
		})
	};
};
