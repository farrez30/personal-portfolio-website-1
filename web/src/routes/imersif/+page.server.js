// content/situs.js membaca process.env, jadi dibaca di server saja dan hanya nilai yang dipakai halaman
// yang dikirim ke peramban.
import { situs } from '#lib/server/isi.js';

export const load = () => ({
	situs: { email: situs.email, whatsapp: situs.whatsapp, cv: situs.cv, linkedin: situs.linkedin, github: situs.github }
});
