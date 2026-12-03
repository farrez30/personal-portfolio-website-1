// Gerak susunan Ringan yang butuh JS (RinganHidup.jsx di situs lama). Masing-masing mengembalikan
// fungsi bongkar, jadi bisa langsung dipakai sebagai isi $effect.

// Seksi Imersif yang dituju tautan halaman lain, dan padanannya di susunan Ringan.
/** @type {Record<string, string>} */
export const PADANAN = { '#modul-lab': 'kerja', '#cerita': 'kerja', '#kontak': 'kontak-ringan', '#klien': 'kerja' };

/** Elemen di bawah batas ini disembunyikan dulu lalu naik sekali saat masuk layar. */
export const BATAS_MUNCUL = 0.88;

/**
 * Seksi di bawah layar muncul sekali saat masuk layar. Yang sudah terlihat saat dipasang tidak
 * disembunyikan, jadi tidak ada kedip; tanpa JS semuanya tampil diam.
 * @param {HTMLElement} akar
 */
export function amatiMuncul(akar) {
	const semua = [...akar.querySelectorAll('[data-muncul]')];
	const io = new IntersectionObserver(
		(es) => {
			for (const e of es) {
				if (!e.isIntersecting) continue;
				e.target.setAttribute('data-muncul', 'ya');
				io.unobserve(e.target);
			}
		},
		{ rootMargin: '0px 0px -12% 0px' }
	);
	for (const el of semua) {
		if (el.getBoundingClientRect().top > innerHeight * BATAS_MUNCUL) {
			el.setAttribute('data-muncul', 'tunggu');
			io.observe(el);
		} else el.setAttribute('data-muncul', '');
	}
	return () => {
		io.disconnect();
		for (const el of semua) el.setAttribute('data-muncul', '');
	};
}

/**
 * Ilustrasi proyek mengikuti kursor di daftar kerja, hanya untuk pointer halus (seperti
 * dennissnellenberg.com). Posisinya mengejar kursor dengan peluruhan per bingkai supaya terasa
 * punya berat.
 * @param {HTMLElement} kotak
 * @param {Element | null} daftar
 */
export function ikutiKursor(kotak, daftar) {
	if (!daftar || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
	const img = /** @type {HTMLImageElement} */ (kotak.querySelector('img'));
	const sasaran = { x: 0, y: 0 };
	const kini = { x: 0, y: 0 };
	let raf = 0;
	let tampil = false;
	const langkah = () => {
		kini.x += (sasaran.x - kini.x) * 0.2;
		kini.y += (sasaran.y - kini.y) * 0.2;
		kotak.style.translate = `${kini.x}px ${kini.y}px`;
		raf = Math.abs(sasaran.x - kini.x) + Math.abs(sasaran.y - kini.y) > 0.3 || tampil ? requestAnimationFrame(langkah) : 0;
	};
	/** @param {PointerEvent} e */
	const gerak = (e) => {
		sasaran.x = e.clientX + 28;
		sasaran.y = e.clientY - kotak.offsetHeight / 2;
		if (!raf) raf = requestAnimationFrame(langkah);
	};
	/** @param {Event} e */
	const masuk = (e) => {
		const a = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e.target).closest?.('a[data-gambar]'));
		if (!a) return;
		if (!tampil) {
			gerak(/** @type {PointerEvent} */ (e));
			kini.x = sasaran.x;
			kini.y = sasaran.y;
		}
		if (img.getAttribute('src') !== a.dataset.gambar) img.src = /** @type {string} */ (a.dataset.gambar);
		tampil = true;
		kotak.dataset.tampil = '';
		if (!raf) raf = requestAnimationFrame(langkah);
	};
	/** @param {Event} e */
	const keluar = (e) => {
		const ke = /** @type {Element | null} */ (/** @type {PointerEvent} */ (e).relatedTarget);
		if (ke?.closest?.('a[data-gambar]')) return;
		tampil = false;
		delete kotak.dataset.tampil;
	};
	daftar.addEventListener('pointerover', masuk);
	daftar.addEventListener('pointerout', keluar);
	addEventListener('pointermove', gerak, { passive: true });
	return () => {
		cancelAnimationFrame(raf);
		daftar.removeEventListener('pointerover', masuk);
		daftar.removeEventListener('pointerout', keluar);
		removeEventListener('pointermove', gerak);
		delete kotak.dataset.tampil;
	};
}
