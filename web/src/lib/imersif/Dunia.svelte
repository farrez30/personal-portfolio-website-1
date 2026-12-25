<script>
	// Port DuniaV5.jsx (situs lama): dunia 3D cerita v5 di belakang seksi beranda, hanya di mode
	// Imersif. Teks babak tetap HTML hasil server, kanvas aria-hidden di belakangnya, gulir memilih
	// anchor dan kamera berpindah dalam waktu. Sekali dibuat, dunia tetap di memori saat `aktif`
	// mati (pindah ke Ringan): hanya disembunyikan. Perubahan perilaku dibuat di kedua versi
	// (docs/tulis-ulang.md) sampai cut-over.
	import '../../../../components/stasiun/stasiun.css';
	import { pasangLompat, buatPeta } from './lompat.js';
	import { untrack } from 'svelte';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import {
		ANCHOR_V5,
		pemicuAnchorV5,
		anchorAktif,
		susunLab,
		buatRel,
		titikLoker,
		lokerGulir,
		kDariGulir,
		kendaliLab,
		pasangSeret,
		TEKS_LAB,
		suara,
		muatAdegan
	} from './bersama.js';

	/** @type {{ aktif?: boolean, proyek: any[] }} */
	let { aktif = true, proyek } = $props();

	let pernah = $state(false);
	$effect(() => {
		if (aktif) pernah = true;
	});

	// Tata letak babak bergulir (teks menempel di kiri atau di bawah) hanya saat dunianya tampil.
	$effect(() => {
		document.getElementById('cerita')?.classList.toggle('cerita-kerja--dunia', aktif);
	});

	/** @type {((v: boolean) => void) | null} */
	let kontrol = null;
	$effect(() => {
		const v = aktif;
		kontrol?.(v);
	});

	$effect(() => {
		if (!pernah) return;
		const bahasa = getLocale();
		// Setara createPortal ke body: kanvas di luar <main>, di belakang semua seksi.
		const wadah = document.createElement('div');
		wadah.className = 'stasiun';
		wadah.setAttribute('aria-hidden', 'true');
		document.body.append(wadah);

		const kurangiGerak = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const uji = location.search.includes('uji-stasiun');
		let batal = false;
		/** @type {any} */
		let d = null;
		let aktifMode = true;
		/** @type {{id: string, y: number}[]} */
		let titik = [];
		let anchorKini = -1;
		let lewat = false;
		/** @type {(() => void) | null} */
		let lepasSeret = null;
		/** @type {(() => void) | null} */
		let lepasZoom = null;
		/** @type {{ lompatKe: (i: number) => void, lepas: () => void } | null} */
		let lompat = null;
		/** @type {ReturnType<typeof buatPeta> | null} */
		let peta = null;
		// Modul lab: loker dari daftar proyek yang sama dengan daftar HTML (ModulLab.svelte).
		const daftar = untrack(() => proyek).map((p) => ({ slug: p.slug, judul: p.judul[bahasa], warna: p.warna }));
		const susunan = susunLab(daftar);
		const jumlahRak = susunan.rak.length;

		/** @param {string} sel */
		const ukurSeksi = (sel) => {
			const el = document.querySelector(sel);
			if (!el) return null;
			const r = el.getBoundingClientRect();
			return { atas: r.top + scrollY, tinggi: r.height };
		};
		const hitungTitik = () => {
			titik = pemicuAnchorV5(ukurSeksi);
			wadah.dataset.titik = titik.map((x) => `${x.id}:${Math.round(x.y)}`).join(' ');
		};
		/** @param {boolean} v */
		const setLewat = (v) => {
			if (v === lewat) return;
			lewat = v;
			wadah.toggleAttribute('data-lewat', v);
			d.setTerlihat(aktifMode && !v);
			peta?.tampil(aktifMode && !v && innerWidth >= 768);
		};
		// Dengung ruang modul (room tone pelan) selama kamera di dalam modul lab.
		let ruangLalu = false;
		/** @param {boolean} v */
		const setRuang = (v) => {
			if (v === ruangLalu) return;
			ruangLalu = v;
			suara()?.ruang(v ? 0.5 : 0);
		};
		const saatGulir = () => {
			if (!d || !titik.length || !aktifMode) return;
			const y = scrollY;
			const i = anchorAktif(y, innerHeight, titik);
			peta?.tampil(!lewat && innerWidth >= 768 && y >= titik[0].y - innerHeight);
			if (i !== anchorKini) {
				anchorKini = i;
				peta?.tandai(i);
				d.keAnchor(i);
				wadah.dataset.anchor = titik[i].id;
				// tombol zoom bumi (ZoomGlobe) hanya tampil di babak penutup
				document.documentElement.dataset.babakDunia = titik[i].id;
				// Babak yang dunianya belum dibangun: kanvas memudar.
				wadah.toggleAttribute('data-kosong', !ANCHOR_V5[i].pose);
			}
			// Modul lab: progres gulir diukur di seksinya sendiri (rel lorong), loker yang menyala karena
			// gulir dikirim ke daftar HTML, dan dunia memudar sesudah seksi lewat (Klien, Kontak).
			if (ANCHOR_V5[i].rel) {
				const el = document.querySelector(ANCHOR_V5[i].seksi[0].sel);
				const r = el?.getBoundingClientRect();
				if (r) {
					const k = kDariGulir(y, innerHeight, r.top + y, r.height);
					d.setGeser(k);
					kendaliLab.set({ gulir: lokerGulir(titikLoker(buatRel(jumlahRak, innerWidth / innerHeight < 0.8), susunan.loker.length), k) });
					setLewat(r.bottom < innerHeight / 2);
					setRuang(!lewat);
					return;
				}
			}
			setLewat(false);
			setRuang(false);
			const awal = titik[i].y;
			const akhir = titik[i + 1]?.y ?? document.documentElement.scrollHeight;
			d.setGeser((y + innerHeight / 2 - awal) / Math.max(1, akhir - awal));
		};
		// Daftar HTML ke loker: nyala, buka atau tutup, jeda gerak.
		let bukaLalu = -1;
		/** @param {any} s */
		const saatKendali = (s) => {
			if (!d) return;
			d.setNyala(kendaliLab.nyala());
			d.setJeda(s.jeda);
			if (s.buka !== bukaLalu) {
				// kait loker terbuka, pintu rapat saat ditutup, klik saat pindah ke loker berikutnya
				suara()?.mainkan(s.buka < 0 ? 'rapat' : bukaLalu >= 0 ? 'tombol' : 'relay');
				if (s.buka >= 0) d.buka(s.buka);
				else d.tutup();
				bukaLalu = s.buka;
			}
		};
		const lepasKendali = kendaliLab.dengar(saatKendali);
		/** @param {number} i */
		kendaliLab.layarLoker = (i) => d?.layarLoker(i) ?? null;

		kontrol = (v) => {
			aktifMode = v;
			wadah.toggleAttribute('hidden', !v);
			d?.setTerlihat(v && !lewat);
			// pindah ke Ringan dari modul lab: dengungnya ikut berhenti (di sana tidak ada tombol suara)
			if (!v) setRuang(false);
			if (v && d) {
				hitungTitik();
				anchorKini = -1;
				saatGulir();
			}
		};

		const ro = new ResizeObserver(() => {
			hitungTitik();
			saatGulir();
		});

		(async () => {
			try {
				const { buatDuniaV5 } = await muatAdegan();
				if (batal) return;
				performance.mark('stasiun:modul');
				d = buatDuniaV5(wadah, {
					kurangiGerak,
					bahasa,
					uji,
					daftar,
					kontak: TEKS_LAB.kontak[bahasa],
					arsip: TEKS_LAB.arsip[bahasa],
					saatMasuk: (/** @type {boolean} */ v) => kendaliLab.set({ masuk: v }),
					saatRantai: (/** @type {boolean} */ v) => kendaliLab.set({ rantai: v })
				});
				// Zona putar globe di seksi penutup: mouse dan geseran mendatar memutar bumi bersama
				// satelitnya. Cubit dua jari, Ctrl atau Cmd + gulir, dan tombol ZoomGlobe mendekatkan atau
				// menjauhkan bumi. Gulir biasa tetap menggulir halaman.
				/** @param {number} f */
				const zoom = (f) => d?.zoom(f) ?? false;
				const zona = document.querySelector('.bab--penutup .bab__seret');
				if (zona) lepasSeret = pasangSeret(zona, d.seret, { zoom });
				/** @param {WheelEvent} e */
				const rodaZoom = (e) => {
					if ((e.ctrlKey || e.metaKey) && zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.004))) e.preventDefault();
				};
				/** @param {Event} e */
				const tombolZoom = (e) => zoom(/** @type {CustomEvent} */ (e).detail);
				addEventListener('wheel', rodaZoom, { passive: false });
				addEventListener('globe-zoom', tombolZoom);
				lepasZoom = () => {
					removeEventListener('wheel', rodaZoom);
					removeEventListener('globe-zoom', tombolZoom);
				};
				lompat = pasangLompat({
					titik: () => titik,
					indeks: () => anchorKini,
					siap: () => !!d && aktifMode && !lewat,
					labIdx: ANCHOR_V5.findIndex((/** @type {any} */ a) => a.rel),
					lenis: () => /** @type {any} */ (globalThis).__lenis ?? null,
					tinggi: () => innerHeight
				});
				saatKendali(kendaliLab.get());
				kendaliLab.set({ dunia: true });
				hitungTitik();
				peta = buatPeta(titik, (i) => lompat?.lompatKe(i), bahasa === 'id' ? 'Peta bab' : 'Chapter map');
				anchorKini = anchorAktif(scrollY, innerHeight, titik);
				d.keAnchor(anchorKini);
				wadah.dataset.anchor = titik[anchorKini].id;
				document.documentElement.dataset.babakDunia = titik[anchorKini].id;
				wadah.toggleAttribute('data-kosong', !ANCHOR_V5[anchorKini].pose);
				await d.siapkan();
				if (batal) return;
				performance.mark('stasiun:siap');
				wadah.setAttribute('data-siap', '');
				ro.observe(document.body);
				addEventListener('scroll', saatGulir, { passive: true });
				saatGulir();
			} catch (e) {
				// WebGL gagal: halaman tetap utuh sebagai HTML biasa.
				console.error(e);
				document.getElementById('cerita')?.classList.remove('cerita-kerja--dunia');
			}
		})();

		return () => {
			batal = true;
			kontrol = null;
			removeEventListener('scroll', saatGulir);
			ro.disconnect();
			lepasKendali();
			lepasSeret?.();
			lepasZoom?.();
			lompat?.lepas();
			peta?.hapus();
			delete document.documentElement.dataset.babakDunia;
			kendaliLab.layarLoker = null;
			kendaliLab.set({ dunia: false, jeda: false, masuk: false, rantai: false });
			setRuang(false);
			d?.dispose();
			wadah.remove();
		};
	});
</script>
