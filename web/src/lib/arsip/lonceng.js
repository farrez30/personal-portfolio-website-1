// Penempatan tombol ketuk lonceng pintu di dunia toko kaset (arsip /arsip/cd). Dipisah dari
// DuniaCd.svelte supaya bisa diuji tanpa peramban: "kena" disuntikkan.

export const INTERAKTIF = "a, button, input, textarea, select, label, [role='button'], [tabindex]:not([tabindex='-1'])";

/**
 * Pengecek "ada isi halaman yang bisa diklik di titik ini" dari sebuah document. Tombol lonceng
 * sendiri diabaikan supaya hasil tidak berubah-ubah saat tombol sudah terpasang.
 * @param {{ elementsFromPoint: (x: number, y: number) => any[] }} dok
 * @returns {(px: number, py: number) => boolean}
 */
export function buatKena(dok) {
	return (px, py) =>
		dok.elementsFromPoint(px, py).some((e) => !e.classList.contains('dunia-lonceng') && e.closest(INTERAKTIF));
}

/**
 * Sembilan titik uji: tengah, empat sudut, empat tengah sisi.
 * @param {{x: number, y: number}} p
 * @param {number} u ukuran sisi tombol
 * @returns {[number, number][]}
 */
export function titikUji({ x, y }, u) {
	const h = u / 2;
	return [[x, y], [x - h, y - h], [x + h, y - h], [x - h, y + h], [x + h, y + h], [x, y - h], [x, y + h], [x - h, y], [x + h, y]];
}

/**
 * Ukuran tombol dikecilkan (langkah 6px, batas bawah 44px) sampai tidak menyentuh tautan atau
 * kolom di dekatnya; di desktop lonceng berada tepat di atas baris email. Bila 44px pun masih
 * kena, tombol tidak dipasang (null) supaya tidak merebut ketukan dari isi halaman.
 * @param {{x: number, y: number, ukuran: number}} pos
 * @param {(px: number, py: number) => boolean} kena
 * @returns {{x: number, y: number, ukuran: number} | null}
 */
export function muatLonceng({ x, y, ukuran }, kena) {
	for (let u = ukuran; ; u = Math.max(44, u - 6)) {
		if (!titikUji({ x, y }, u).some(([px, py]) => kena(px, py))) return { x, y, ukuran: u };
		if (u <= 44) return null;
	}
}
