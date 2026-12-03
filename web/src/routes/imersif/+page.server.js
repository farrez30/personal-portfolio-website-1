// content/situs.js membaca process.env, jadi dibaca di server saja dan hanya nilai yang dipakai halaman
// yang dikirim ke peramban.
import { situs } from '../../../../content/situs.js';

export function load() {
	return { cv: situs.cv, email: situs.email, whatsapp: situs.whatsapp };
}
