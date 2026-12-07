// Logika Panggung.svelte yang tidak butuh Svelte: urutan rak, peta gulir ke indeks, rute di hash, dan
// penunggu gulir diam. Dipisah supaya bisa diuji tanpa peramban (ADR 0056). Isinya sama dengan fungsi
// di components/imersif/Panggung.jsx.

/** Rak imersif: proyek yang tampil (CMS), lalu satu CD musik di ujung. Daftar masukan tidak diubah.
 * @param {any[]} daftar @param {any} album */
export const susunRak = (daftar, album) => [...daftar, album];

/** Indeks yang dipegang di dalam 0..n-1; NaN, di luar rentang, dan rak kosong jatuh ke 0.
 * @param {number} i @param {number} n */
export const jepitIndeks = (i, n) => (n > 0 && Number.isFinite(i) ? Math.max(0, Math.min(n - 1, i)) : 0);

/** Posisi gulir halaman (px) tempat album ke-`i` berada. `atas` = posisi mutlak atas bagian rak,
 * `jarak` = tinggi bagian dikurangi tinggi layar. Rak satu album tidak punya jarak untuk dibagi.
 * @param {number} i @param {number} n @param {number} atas @param {number} jarak */
export const topGulir = (i, n, atas, jarak) => {
	if (n < 2) return atas;
	return atas + (jepitIndeks(i, n) / (n - 1)) * jarak;
};

/** Jarak gulir bagian rak: tinggi bagian dikurangi layar, paling kecil 1 (tidak pernah bagi nol).
 * @param {number} tinggiBagian @param {number} tinggiLayar */
export const jarakGulir = (tinggiBagian, tinggiLayar) => Math.max(1, tinggiBagian - tinggiLayar);

/** Posisi pecahan rak (0..n-1) dari posisi gulir `y`; di luar bagian rak dijepit ke ujungnya.
 * @param {number} y @param {number} atas @param {number} jarak @param {number} n */
export const posisiRak = (y, atas, jarak, n) => Math.max(0, Math.min(1, (y - atas) / jarak)) * Math.max(0, n - 1);

/** Awalan rute di hash per keadaan adegan. */
const AKHIR_RUTE = /** @type {Record<string, string>} */ ({ rak: '', buka: '/buka', putar: '/putar', buklet: '/buklet' });

/** Hash rute untuk album dan keadaan: #/slug, #/slug/buka, #/slug/putar, #/slug/buklet.
 * @param {string} slug @param {string} keadaan */
export const hashRute = (slug, keadaan) => `#/${slug}${AKHIR_RUTE[keadaan] ?? ''}`;

/** Uraikan hash rute jadi indeks album dan aksinya; null bila slug tidak ada di rak.
 * @param {string} hash @param {{ slug: string }[]} rak
 * @returns {{ i: number, slug: string, aksi: string | undefined } | null} */
export const uraiHash = (hash, rak) => {
	const [, slug, aksi] = hash.split('/');
	const i = rak.findIndex((p) => p.slug === slug);
	return i < 0 ? null : { i, slug, aksi };
};

/** Terapkan hash ke adegan: pindah album dan, bila ada aksi, buka, putar, atau buka buklet.
 * @param {any[]} rak @param {any} a @param {boolean} dariLuar @param {(i: number, halus?: boolean) => void} [keIndeksGulir] */
export function bacaHash(rak, a, dariLuar, keIndeksGulir) {
	const u = uraiHash(location.hash, rak);
	if (!u) return;
	const { i, slug, aksi } = u;
	if (dariLuar && a.keadaan !== 'rak') a.tutup();
	if (dariLuar) a.fokus(i);
	else a.lompat(i);
	// Tautan langsung ke album: gulir halaman ke posisi rak album itu.
	if (!dariLuar && aksi) keIndeksGulir?.(i, false);
	if (aksi === 'buka' || aksi === 'putar' || aksi === 'buklet') {
		a.buka(slug);
		if (aksi === 'putar') setTimeout(() => a.dengarkan(), 1200);
		if (aksi === 'buklet') setTimeout(() => a.bukaBuklet(), 1200);
	}
}

// Rak di dalam dunia toko kaset (data-dunia di <html>) berkabut warna latar ruangan, bukan krem, supaya
// CD di kejauhan tidak memudar ke warna yang tidak ada di toko.
export function warnaKabut() {
	const html = document.documentElement;
	const dunia = html.dataset.dunia;
	if (!dunia || dunia === 'gagal') return undefined;
	return html.dataset.theme === 'light' ? 0xe6dccd : 0x0f0d0b;
}

// Selesai saat gulir sudah diam `ms` milidetik, atau saat rak tinggal dua layar lagi (pembaca yang terus
// menggulir tetap mendapati raknya siap).
/** @param {number} ms @param {Element | null} el */
export function tungguGulirDiam(ms, el) {
	return new Promise((/** @type {(v?: any) => void} */ ok) => {
		let t = 0;
		const selesai = () => {
			clearTimeout(t);
			removeEventListener('scroll', cek);
			ok();
		};
		const cek = () => {
			if (el && el.getBoundingClientRect().top < 2 * innerHeight) return selesai();
			clearTimeout(t);
			t = /** @type {any} */ (setTimeout(selesai, ms));
		};
		addEventListener('scroll', cek, { passive: true });
		cek();
	});
}

// Bingkai berikut yang tidak sedang digulir (gulir terakhir lebih dari 250 ms lalu), atau langsung saat
// rak tinggal dua layar lagi.
let gulirTerakhir = 0;
if (typeof window !== 'undefined') addEventListener('scroll', () => (gulirTerakhir = performance.now()), { passive: true });
/** @param {Element | null} el */
export async function bingkaiSenggang(el) {
	for (;;) {
		await new Promise((ok) => requestAnimationFrame(() => ok(undefined)));
		if (performance.now() - gulirTerakhir > 250 || !el || el.getBoundingClientRect().top < 2 * innerHeight) return;
	}
}
