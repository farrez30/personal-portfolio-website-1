import { proyek, klien, situs } from '#lib/server/isi.js';
import { susunProyek, namaKlien } from '../../../components/ringan/susun.js';
import { JENIS_PROYEK } from '../../../content/ringan.js';

// Hanya kolom yang dipakai susunan Ringan yang dikirim ke halaman.
export const load = () => ({
	proyek: susunProyek(proyek).map((p) => ({
		slug: p.slug,
		ilustrasi: p.ilustrasi ?? null,
		judul: p.judul,
		jenis: JENIS_PROYEK[/** @type {keyof typeof JENIS_PROYEK} */ (p.slug)] ?? null,
		periode: p.periode
	})),
	klien: namaKlien(klien),
	situs: { email: situs.email, whatsapp: situs.whatsapp, cv: situs.cv, linkedin: situs.linkedin, github: situs.github }
});
