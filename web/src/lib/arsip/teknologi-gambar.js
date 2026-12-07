// Katalog teknologi untuk modul 3D lama (components/imersif/gambar.js dan adegan.js), yang mengimpor
// "@/components/arsitektur/teknologi" dan memanggil jalurIkon(komponen react-icons). Di build web/
// alias di vite.config.js mengarahkan impor itu ke sini: katalog Svelte sudah berisi data jalur SVG,
// jadi React dan react-icons tidak ikut ke bundel. Bentuk jalurIkon sama dengan aslinya.
export { TEKNOLOGI, KELOMPOK, teknologiDari } from '../teknologi.js';

/** @param {{ viewBox?: string, jalur?: string[] }} ikon */
export function jalurIkon(ikon) {
	const viewBox = ikon?.viewBox ?? '0 0 24 24';
	const [, , w, h] = viewBox.split(/\s+/).map(Number);
	return { viewBox, ukuran: Math.max(w || 24, h || 24), jalur: [...(ikon?.jalur ?? [])] };
}
