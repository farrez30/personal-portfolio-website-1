<script>
	// Port components/dunia/Dunia.jsx (situs lama): dunia toko kaset 3D di belakang halaman arsip
	// /arsip/cd (ADR 0056), hanya di mode Imersif. Teks seksi tetap HTML hasil server; komponen ini
	// menambah kanvas dunia, loader cakram CD, dan tombol lonceng. Sekali dunia dibuat, ia tetap di
	// memori saat `aktif` mati (pindah ke Ringan): hanya disembunyikan dan berhenti menggambar.
	// Pembuka halaman (TiraiDunia, skrip pra-gambar) ditangani layout, bukan di sini.
	import '../../../../components/dunia/dunia.css';
	import { untrack } from 'svelte';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import * as m from '#lib/paraglide/messages.js';
	import * as naskahCd from '../../../../components/dunia/naskah.js';
	import * as ularCd from '../../../../components/dunia/ular.js';
	import * as suaraBersama from '../../../../components/imersif/suara.js';
	import { buatKena, muatLonceng } from './lonceng.js';

	// Modul polos situs lama berisi JS tanpa JSDoc; tipe tebakannya terlalu sempit, jadi dilonggarkan.
	const { ANCHOR, anchorAktif, pemicuAnchor, bunyiCerita } = /** @type {any} */ (naskahCd);
	const { gabungProgres, kejar, faseLoader, gambarLoader, PUDAR } = /** @type {any} */ (ularCd);
	const suara = /** @type {any} */ (suaraBersama).suara;

	// Bila dunia belum siap setelah sekian detik, loader minggir dan halaman tetap bisa dibaca.
	const BATAS_MUAT = 20000;
	const akar = () => document.documentElement;
	const temaSitus = () => (akar().dataset.theme === 'light' ? 'terang' : 'gelap');

	/** @type {{ aktif?: boolean }} */
	let { aktif = true } = $props();

	let pernah = $state(false);
	$effect(() => {
		if (aktif) pernah = true;
	});

	// Mode Ringan (atau tanpa WebGL2) dari awal: tirai pra-gambar dilepas, halaman tampil biasa.
	$effect(() => {
		if (!pernah && !aktif) akar().removeAttribute('data-dunia');
	});

	/** @type {((v: boolean) => void) | null} */
	let kontrol = null;
	$effect(() => {
		const v = aktif;
		kontrol?.(v);
	});

	// Pemicu satu-satunya: `pernah`. Sisanya dibaca di dalam untrack (aturan repo untuk $effect).
	$effect(() => {
		if (!pernah) return;
		return untrack(mulai);
	});

	function mulai() {
		const bahasa = getLocale();
		const kurangiGerak = matchMedia('(prefers-reduced-motion: reduce)').matches;
		let batal = false;
		/** @type {any} */
		let d = null;
		const keadaan = { modul: false, aset: /** @type {any[]} */ ([]), hangat: 0, gagal: false, siap: false };
		// false selama mode Ringan: dunia dan loader disembunyikan, pemuatan tetap berjalan.
		let aktifMode = true;
		if (!akar().dataset.dunia) akar().setAttribute('data-dunia', 'muat');

		// Setara createPortal ke body: ketiganya di luar <main>, loader di atas bilah dan pemutar
		// musik, kanvas di belakang seluruh isi halaman. Urutan sama dengan versi React.
		const wadah = document.createElement('div');
		wadah.className = 'dunia';
		wadah.setAttribute('aria-hidden', 'true');
		const loader = document.createElement('div');
		loader.className = 'dunia-ular';
		loader.style.setProperty('--pudar', `${PUDAR}s`);
		const kv = document.createElement('canvas');
		kv.className = 'dunia-ular__kanvas';
		kv.setAttribute('aria-hidden', 'true');
		const persen = document.createElement('p');
		persen.className = 'dunia-ular__persen mono';
		persen.setAttribute('role', 'progressbar');
		persen.setAttribute('aria-label', m.dunia_memuat());
		persen.setAttribute('aria-valuemin', '0');
		persen.setAttribute('aria-valuemax', '100');
		persen.setAttribute('aria-valuenow', '0');
		persen.textContent = '0%';
		loader.append(kv, persen);
		document.body.append(wadah, loader);

		// ---- Lonceng pintu bisa diketuk ----------------------------------------------------------
		// Tombol tak terlihat di atas proyeksi layar lonceng, karena kanvas dunia tidak menerima klik.
		// Tidak dipasang bila menimpa tautan, tombol, atau kolom isian (di HP lonceng ada di belakang
		// baris kontak WhatsApp).
		/** @type {{x: number, y: number, ukuran: number} | null} */
		let posLonceng = null;
		/** @type {HTMLButtonElement | null} */
		let tombol = null;
		const kena = buatKena(document);
		const ketuk = () => {
			d?.ketukLonceng();
			suara()?.mainkan('lonceng');
		};
		const perbaruiLonceng = () => {
			const l = posLonceng && aktifMode ? muatLonceng(posLonceng, kena) : null;
			if (!l) {
				tombol?.remove();
				tombol = null;
				return;
			}
			if (!tombol) {
				tombol = document.createElement('button');
				tombol.type = 'button';
				tombol.className = 'dunia-lonceng';
				tombol.setAttribute('aria-label', m.dunia_lonceng());
				tombol.addEventListener('click', ketuk);
				loader.before(tombol);
			}
			tombol.style.left = `${l.x}px`;
			tombol.style.top = `${l.y}px`;
			tombol.style.width = `${l.ukuran}px`;
			tombol.style.height = `${l.ukuran}px`;
		};

		// ---- Loader cakram CD --------------------------------------------------------------------
		const g = /** @type {CanvasRenderingContext2D} */ (kv.getContext('2d'));
		let tampil = 0;
		/** @type {number | null} */
		let tSiap = null;
		let raf = 0;
		const mulaiWaktu = performance.now();
		let lalu = mulaiWaktu;
		let gambarPertama = true;
		const ukurUlar = () => {
			const r = Math.min(devicePixelRatio || 1, 2);
			kv.width = Math.round(innerWidth * r);
			kv.height = Math.round(innerHeight * r);
			g.setTransform(r, 0, 0, r, 0, 0);
		};
		ukurUlar();
		addEventListener('resize', ukurUlar);
		const habisWaktu = setTimeout(() => (keadaan.gagal = true), BATAS_MUAT);

		const selesai = () => {
			cancelAnimationFrame(raf);
			loader.setAttribute('hidden', '');
			akar().setAttribute('data-dunia', keadaan.gagal && !keadaan.siap ? 'gagal' : 'siap');
		};

		/** @param {number} now */
		const putar = (now) => {
			if (!aktifMode) {
				lalu = now;
				raf = requestAnimationFrame(putar);
				return;
			}
			const dt = (now - lalu) / 1000;
			lalu = now;
			const waktu = (now - mulaiWaktu) / 1000;
			const nyata = gabungProgres(keadaan);
			tampil = kejar(tampil, nyata, dt);
			const n = Math.floor(tampil * 100);
			persen.textContent = `${n}%`;
			persen.setAttribute('aria-valuenow', String(n));
			if (tSiap == null && ((tampil >= 1 && keadaan.siap) || keadaan.gagal)) tSiap = waktu;
			// Dunia gagal atau terlalu lama: loader memudar tanpa terkam.
			const fase = faseLoader(tSiap == null ? null : waktu - tSiap, kurangiGerak || keadaan.gagal);
			if (fase.nama === 'selesai') return selesai();
			if (fase.nama === 'pudar') loader.style.opacity = String(1 - fase.u);
			else gambarLoader(g, innerWidth, innerHeight, waktu, { tSiap, progres: tampil, diam: kurangiGerak });
			if (fase.nama !== 'muat') akar().setAttribute('data-dunia', 'portal');
			if (gambarPertama) {
				gambarPertama = false;
				// Kanvas loader sudah menggambar layarnya sendiri: tirai CSS pra-gambar dilepas.
				if (akar().dataset.dunia === 'muat') akar().setAttribute('data-dunia', 'ular');
			}
			raf = requestAnimationFrame(putar);
		};
		raf = requestAnimationFrame(putar);

		// ---- Dunia -------------------------------------------------------------------------------
		/** @param {string} sel */
		const ukurSeksi = (sel) => {
			const el = document.querySelector(sel);
			if (!el) return null;
			const r = el.getBoundingClientRect();
			return { atas: r.top + scrollY, tinggi: r.height };
		};
		/** @type {{id: string, y: number}[]} */
		let titik = [];
		const hitungTitik = () => {
			titik = pemicuAnchor(ukurSeksi);
			// Dicatat di elemen supaya bisa diperiksa dari luar (skrip ukur, devtools).
			wadah.dataset.titik = titik.map((x) => `${x.id}:${Math.round(x.y)}`).join(' ');
		};

		let anchorKini = -1;
		let idle = 0;
		/** @type {any} */
		let gulirLalu = null;
		/** @type {ReturnType<typeof setTimeout> | undefined} */
		let pindah;
		const saatGulir = () => {
			if (!d || !titik.length || !aktifMode) return;
			const y = scrollY;
			const i = anchorAktif(y, innerHeight, titik);
			if (i !== anchorKini) {
				anchorKini = i;
				wadah.dataset.anchor = titik[i].id;
				// Penanda babak cerita untuk CSS (selubung teks dilepas, dunia.css).
				wadah.dataset.tur = ANCHOR.find((/** @type {any} */ a) => a.id === titik[i].id)?.cerita ? '1' : '';
				if (kurangiGerak) {
					// Gerak dikurangi: potong langsung di balik crossfade singkat, tanpa terbang.
					wadah.style.opacity = '0';
					clearTimeout(pindah);
					pindah = setTimeout(() => {
						d?.keAnchor(i);
						wadah.style.opacity = '1';
					}, 160);
				} else d.keAnchor(i);
			}
			const awal = titik[i].y;
			const akhir = titik[i + 1]?.y ?? document.documentElement.scrollHeight;
			const k = (y + innerHeight / 2 - awal) / Math.max(1, akhir - awal);
			d.setGeser(k - 0.5);
			// Bunyi momen babak cerita, mengikuti mesin suara rak (ikut tombol bisu).
			const kini = { id: titik[i].id, u: Math.min(1, Math.max(0, k)) };
			for (const nama of bunyiCerita(gulirLalu, kini)) suara()?.mainkan(nama);
			gulirLalu = kini;
		};

		// Pindah mode: Ringan menyembunyikan dunia dan loader, Imersif memunculkannya lagi. Dunia yang
		// sudah siap langsung tampil tanpa loader; yang masih memuat melanjutkan loader-nya.
		kontrol = (v) => {
			aktifMode = v;
			wadah.toggleAttribute('hidden', !v);
			d?.setTerlihat(v);
			perbaruiLonceng();
			if (!v) {
				loader.setAttribute('hidden', '');
				akar().removeAttribute('data-dunia');
				return;
			}
			if (!keadaan.siap) {
				loader.removeAttribute('hidden');
				akar().setAttribute('data-dunia', 'ular');
				return;
			}
			akar().setAttribute('data-dunia', 'siap');
			hitungTitik();
			anchorKini = -1;
			saatGulir();
		};

		const ro = new ResizeObserver(() => {
			hitungTitik();
			saatGulir();
		});
		const tema = new MutationObserver(() => d?.setTema(temaSitus()));

		(async () => {
			try {
				const mesin = /** @type {any} */ (await import('../../../../components/dunia/mesin.js'));
				const { buatDunia } = mesin;
				if (batal) return;
				keadaan.modul = true;
				// Tanda waktu tiap tahap, dibaca skrip ukur (scripts/ukur-dunia.mjs).
				performance.mark('dunia:modul');
				d = buatDunia(wadah, {
					kurangiGerak,
					tema: temaSitus(),
					bahasa,
					onProgres: (/** @type {{aset: any[]}} */ { aset }) => (keadaan.aset = aset),
					onLonceng: (/** @type {typeof posLonceng} */ p) => {
						posLonceng = p;
						perbaruiLonceng();
					}
				});
				performance.mark('dunia:dibuat');
				await d.muat();
				performance.mark('dunia:termuat');
				if (batal) return;
				hitungTitik();
				anchorKini = anchorAktif(scrollY, innerHeight, titik);
				d.keAnchor(anchorKini);
				await d.siapkan((/** @type {number} */ h) => (keadaan.hangat = h));
				if (batal) return;
				performance.mark('dunia:hangat');
				keadaan.siap = true;
				ro.observe(document.body);
				tema.observe(akar(), { attributes: true, attributeFilter: ['data-theme'] });
				addEventListener('scroll', saatGulir, { passive: true });
				saatGulir();
				// Props cerita dimuat sesudah hero tampil, saat peramban senggang, supaya loader tidak
				// menunggu aset sepuluh babak (mesin.js muatCerita).
				const muatCerita = () => {
					if (batal) return;
					d.muatCerita()
						.then(() => {
							performance.mark('dunia:cerita');
							wadah.dataset.cerita = 'siap';
						})
						.catch((/** @type {unknown} */ e) => console.error(e));
				};
				if ('requestIdleCallback' in window) idle = requestIdleCallback(muatCerita, { timeout: 2500 });
				else idle = /** @type {any} */ (setTimeout(muatCerita, 1200));
			} catch (e) {
				// WebGL gagal dibuat atau aset tidak termuat: halaman tetap utuh tanpa dunia.
				console.error(e);
				keadaan.gagal = true;
			}
		})();

		return () => {
			batal = true;
			kontrol = null;
			cancelAnimationFrame(raf);
			clearTimeout(habisWaktu);
			clearTimeout(pindah);
			if ('cancelIdleCallback' in window) cancelIdleCallback(idle);
			clearTimeout(idle);
			removeEventListener('resize', ukurUlar);
			removeEventListener('scroll', saatGulir);
			ro.disconnect();
			tema.disconnect();
			d?.dispose();
			tombol?.remove();
			wadah.remove();
			loader.remove();
			akar().removeAttribute('data-dunia');
		};
	}
</script>
