<script>
	// Port components/imersif/Panggung.jsx: mode Imersif halaman arsip /arsip/cd (ADR 0056). Seluruh layar
	// adalah rak CD 3D; semua yang bisa diklik di 3D punya padanan tombol HTML di sini, jadi tetap bisa
	// dipakai lewat keyboard. Adegan three.js (adegan.js) dimuat terpisah, sesudah komponen terpasang.
	// Perubahan perilaku dibuat di kedua versi (docs/tulis-ulang.md) sampai cut-over.
	import '../../../../components/imersif/panggung.css';
	import { untrack } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import Ikon from '#lib/komponen/Ikon.svelte';
	import * as IKON from '#lib/ikon.js';
	import { PROYEK, albumMusik, suara } from '../imersif/bersama.js';
	import { indeksMendarat } from '../../../../components/imersif/mendarat.js';
	import Hologram from './Hologram.svelte';
	import { susunRak, topGulir, jarakGulir, posisiRak, hashRute, bacaHash, warnaKabut, tungguGulirDiam, bingkaiSenggang } from './panggung.js';

	const { PiPlayFill, PiPauseFill, PiSkipForwardFill, PiArrowUpRightBold, PiCaretLeftBold, PiCaretRightBold } = IKON;
	// Dua ikon ini belum dibuat web/scripts/ikon.mjs; tanpa ikon tombolnya tetap ada dan berlabel.
	const PiSkipBackFill = /** @type {any} */ (IKON)['PiSkipBackFill'];
	const PiArrowsDownUpBold = /** @type {any} */ (IKON)['PiArrowsDownUpBold'];

	/**
	 * `gulir` mengembalikan elemen bagian rak (di React: ref). `keadaanAwal` hanya untuk uji render server.
	 * @type {{ gulir?: (() => HTMLElement | null) | null, keadaanAwal?: Record<string, any> }}
	 */
	let { gulir = null, keadaanAwal = {} } = $props();

	const locale = getLocale();
	/** @param {string} kunci */
	const pesan = (kunci) => /** @type {any} */ (m)[kunci]();
	// Rak imersif: proyek yang tampil (CMS), lalu satu CD musik di ujung.
	const proyek = susunRak(PROYEK, albumMusik);

	/** @type {HTMLElement} */
	let wadah;
	/** @type {HTMLElement} */
	let gelembung;
	/** @type {any} */
	let adegan = null;
	let siap = $state(false);
	let s = $state.raw({ fokus: 0, keadaan: 'rak', aktif: null, terbalik: false, duduk: false, jalan: false, uvTerlihat: false, senter: false, ...untrack(() => keadaanAwal) });
	/** @type {string | null} */
	let hover = $state.raw(null);
	/** @type {{ x: number, y: number, w: number } | null} */
	let sumur = $state.raw(null);
	/** @type {any} */
	let holo = $state.raw(null);
	/** @type {any} */
	let panelHolo = $state.raw(null);

	// Pemicu effect diambil per bidang lewat $derived: s diganti utuh tiap bingkai adegan, tapi effect hanya
	// jalan ulang bila nilai bidang yang dibaca berubah (setara dependensi [s.keadaan] di React).
	const keadaan = $derived(s.keadaan);
	const fokus = $derived(s.fokus);
	const jalan = $derived(s.jalan);
	const duduk = $derived(s.duduk);
	const p = $derived(proyek[fokus]);
	const aktif = $derived(proyek.find((x) => x.slug === s.aktif) ?? p);
	const cdMusik = $derived(s.aktif === albumMusik.slug);
	// Proyeksi baru muncul setelah Play pertama, dan padam pelan saat cakram dikeluarkan.
	const holoNyala = $derived(keadaan === 'putar' && duduk && !!s.pernahMain && !cdMusik);

	// Keadaan panggung diumumkan ke pemutar musik, yang melipat panelnya selama buklet dibaca.
	$effect(() => {
		window.dispatchEvent(new CustomEvent('panggung', { detail: { keadaan } }));
	});
	$effect(() => () => window.dispatchEvent(new CustomEvent('panggung', { detail: { keadaan: 'rak' } })));

	// Selama album terbuka, halaman tidak ikut tergulir. Roda, sentuhan, dan tombol gulir ditahan; overflow
	// tidak diubah karena itu merusak elemen sticky.
	$effect(() => {
		if (keadaan === 'rak') return;
		/** @param {Event} e */
		const tahan = (e) => e.preventDefault();
		/** @param {KeyboardEvent} e */
		const tombol = (e) => {
			if (['PageDown', 'PageUp', 'Home', 'End', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key) && !(/** @type {Element} */ (e.target))?.closest?.('input, textarea')) e.preventDefault();
		};
		window.addEventListener('wheel', tahan, { passive: false });
		window.addEventListener('touchmove', tahan, { passive: false });
		window.addEventListener('keydown', tombol);
		return () => {
			window.removeEventListener('wheel', tahan);
			window.removeEventListener('touchmove', tahan);
			window.removeEventListener('keydown', tombol);
		};
	});

	// Gulir halaman memindah rak: posisi gulir di dalam bagian rak dipetakan ke indeks album.
	const posisiGulir = () => {
		const el = gulir?.();
		if (!el) return null;
		const atas = el.getBoundingClientRect().top + window.scrollY;
		return { atas, jarak: jarakGulir(el.offsetHeight, window.innerHeight) };
	};

	/** @param {number} i @param {boolean} [halus] */
	const keIndeksGulir = (i, halus = true) => {
		const g = posisiGulir();
		if (!g) return;
		window.scrollTo({ top: topGulir(i, proyek.length, g.atas, g.jarak), behavior: halus ? 'smooth' : 'instant' });
	};

	$effect(() => {
		if (!siap) return;
		let diam = 0;
		let lalu = window.scrollY;
		let arah = 0;
		// Arah gulir pendaratan yang sedang berjalan (1/-1), 0 bila tidak ada.
		let mendarat = 0;
		const saatGulir = () => {
			const a = adegan;
			const g = posisiGulir();
			const y = window.scrollY;
			// Arah hanya dari gulir pengguna, bukan dari gulir pendaratan kita sendiri. Gerak berlawanan dengan
			// pendaratan berarti pengguna memutar roda lagi.
			if (mendarat && y !== lalu && Math.sign(y - lalu) !== mendarat) mendarat = 0;
			if (!mendarat && y !== lalu) arah = Math.sign(y - lalu);
			lalu = y;
			if (!a || !g || a.keadaan !== 'rak') return;
			const pos = (y - g.atas) / g.jarak;
			if (pos < -0.02 || pos > 1.02) return;
			a.ikuti(pos);
			// Setelah roda berhenti, halaman mendarat di album searah gulir supaya rak tidak berhenti di antara
			// dua CD.
			clearTimeout(diam);
			diam = /** @type {any} */ (
				setTimeout(() => {
					const x = posisiRak(window.scrollY, g.atas, g.jarak, proyek.length);
					const sisa = x - Math.floor(x);
					mendarat = 0;
					if (a.keadaan !== 'rak' || pos <= 0 || pos >= 1 || sisa < 0.01 || sisa > 0.99) return;
					const ke = indeksMendarat(x, arah);
					mendarat = Math.sign(ke - x) || 0;
					keIndeksGulir(ke);
				}, 140)
			);
		};
		window.addEventListener('scroll', saatGulir, { passive: true });
		return () => {
			clearTimeout(diam);
			window.removeEventListener('scroll', saatGulir);
		};
	});

	// Dipakai padanan keyboard yang datang dari adegan (klik tombol di 3D).
	/** @param {string} nama */
	const tekanTombol = (nama) => {
		const a = adegan;
		if (!a) return;
		if (nama === 'play') a.setJalan(true);
		else if (nama === 'pause') a.setJalan(false);
		else if (nama === 'prev' || nama === 'next') gantiAlbum(nama === 'next' ? 1 : -1);
	};

	// Ganti album dari pemutar: urutannya dijalankan adegan sampai tiap gerak selesai.
	/** @param {number} arah */
	const gantiAlbum = (arah) => adegan?.gantiAlbum(arah);

	// Pembuatan adegan satu kali per pemasangan (di React: dependensi [locale], yang tetap selama halaman hidup;
	// ganti bahasa memuat ulang halaman). Tidak ada state yang dibaca di bagian sinkron effect ini.
	$effect(() => {
		let batal = false;
		/** @type {any} */
		let a = null;
		// Rak baru dibuat saat sudah dekat layar (atau langsung bila tautan menunjuk rak), supaya pengunjung yang
		// masih di hero tidak menanggung renderer, tekstur, dan shadernya.
		let hentiDekat = () => {};
		const dekat = new Promise((/** @type {(v?: any) => void} */ ok) => {
			const io = new IntersectionObserver(
				([e]) => {
					if (!e.isIntersecting) return;
					io.disconnect();
					ok();
				},
				// Jauh di depan: rak dan buklet pertamanya dipanaskan selama sekitar 3,7 s, dan pemeriksaan status shader
				// di ANGLE menahan main thread sampai 630 ms. Dengan 150% atau 300% itu jatuh saat kamera dunia terbang
				// ke rak (terukur 13 Nov 2026); dengan 1000% ia jatuh saat pengunjung masih membaca babak awal cerita,
				// ketika dunia diam.
				{ rootMargin: '1000% 0px' }
			);
			io.observe(wadah);
			hentiDekat = () => io.disconnect();
		});
		// Modul adegan dan lingkungan ikut diunduh sejak pemasangan (seperti dynamic() di React), tapi dijalankan
		// nanti.
		const modulAdegan = import('../../../../components/imersif/adegan.js');
		const modulLingkungan = import('../../../../components/imersif/lingkungan.js');
		Promise.all([dekat, document.fonts.ready]).then(async () => {
			// Tunggu pembaca berhenti menggulir, lalu peramban senggang: pembuatan rak sinkron (sekitar 1 s di HP dengan
			// CPU 4x). Dulu dimulai begitu rak dekat, sering di tengah sapuan jari di babak bentuk, dan gulir tertahan
			// 2 s (terukur 19 Nov 2026).
			if (!location.hash.startsWith('#rak')) await tungguGulirDiam(700, wadah);
			await new Promise((ok) => ('requestIdleCallback' in window ? requestIdleCallback(ok, { timeout: 1500 }) : setTimeout(ok, 300)));
			if (batal) return;
			const { buatAdegan } = await modulAdegan;
			const { muatLingkungan } = await modulLingkungan;
			if (batal) return;
			// Peta pantul dipanggang (lingkungan.js), diurai di luar bingkai sebelum rak dibuat.
			const lingkungan = await muatLingkungan().catch(() => null);
			if (batal) return lingkungan?.dispose();
			const sfx = suara();
			// Tanda waktu tahap rak, dibaca scripts/ukur-dunia.mjs bersama tanda dunia:*.
			performance.mark('rak:mulai');
			a = buatAdegan(wadah, {
				proyek,
				locale,
				kurangiGerak: matchMedia('(prefers-reduced-motion: reduce)').matches,
				onUbah: (/** @type {any} */ x) => (s = x),
				gulirHalaman: true,
				latensiSuara: () => sfx?.latensi ?? 0,
				kabut: warnaKabut(),
				lingkungan
			});
			a.on('klikKotak', (/** @type {string} */ slug) => a.buka(slug));
			a.on('klikCakram', () => (a.keadaan === 'putar' ? a.keluarkan() : a.dengarkan()));
			a.on('tombol', (/** @type {string} */ nama) => tekanTombol(nama));
			a.on('hover', (/** @type {string | null} */ v) => (hover = v));
			a.on('suara', (/** @type {string} */ nama, /** @type {number} */ lama) => sfx?.mainkan(nama, lama));
			a.on('motor', (/** @type {number} */ r) => sfx?.motor(r));
			a.on('proyektor', (/** @type {number} */ k, /** @type {any} */ kedip) => sfx?.proyektor(k, kedip));
			// Tiap bingkai, supaya panel dan sorotnya menempel pada pemutar tanpa tersendat. Hanya diganti bila
			// posisinya bergeser lebih dari 0,1% layar; render ulang tiap bingkai membuat gerak pemutar tersendat
			// saat ganti album.
			a.on('sumur', (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {boolean} */ nyala) => {
				const lalu = sumur;
				if (!nyala) sumur = null;
				else if (!(lalu && Math.abs(lalu.x - x) < 1e-3 && Math.abs(lalu.y - y) < 1e-3 && Math.abs(lalu.w - w) < 1e-3)) sumur = { x, y, w };
			});
			// Selama ganti album, posisi gulir halaman ikut indeks baru tanpa menggeser rak lagi.
			a.on('indeks', (/** @type {number} */ i) => keIndeksGulir(i, false));
			adegan = a;
			performance.mark('rak:dibuat');
			// Cincin memuat tetap tampil sampai shader dan tekstur rak dipanaskan.
			await a.siapkan(() => bingkaiSenggang(wadah));
			performance.mark('rak:hangat');
			if (batal) return;
			bacaHash(proyek, a, false, keIndeksGulir);
			siap = true;
		});
		return () => {
			batal = true;
			hentiDekat();
			// Lup motor dan dengung berhenti saat rak dilepas (misalnya pindah ke mode Ringan).
			suara()?.motor(0);
			suara()?.proyektor(0);
			a?.dispose();
			adegan = null;
		};
	});

	// Play di pemutar: CD proyek menyalakan hologram, CD musik memutar lagu.
	$effect(() => {
		window.dispatchEvent(new CustomEvent('musik', { detail: { jalan: cdMusik && jalan } }));
	});

	// Rute di hash: #/slug, #/slug/buka, #/slug/putar, #/slug/buklet.
	$effect(() => {
		if (!siap) return;
		const hash = hashRute(proyek[fokus].slug, keadaan);
		if (location.hash !== hash) history.replaceState(null, '', hash);
	});

	// Hash yang berubah dari luar (tombol Back, tautan) ikut diterapkan.
	$effect(() => {
		const ubah = () => adegan && bacaHash(proyek, adegan, true, keIndeksGulir);
		window.addEventListener('hashchange', ubah);
		return () => window.removeEventListener('hashchange', ubah);
	});

	// Keyboard ala pemutar: panah, Enter, Spasi, Escape. Dipasang sekali; keadaan dibaca saat tombol ditekan.
	$effect(() => {
		/** @param {KeyboardEvent} e */
		const tekan = (e) => {
			const a = adegan;
			if (!a || (/** @type {Element} */ (e.target))?.closest?.('input, textarea, select, [contenteditable]')) return;
			const kini = s;
			if (e.key === 'Escape') {
				if (kini.keadaan !== 'rak') a.tutup();
			} else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
				const arah = e.key === 'ArrowRight' ? 1 : -1;
				if (kini.keadaan === 'rak') keIndeksGulir(kini.fokus + arah);
				else if (kini.keadaan === 'buklet') a.halaman(arah);
				else return;
				e.preventDefault();
			} else if ((e.key === 'Enter' || e.key === ' ') && (e.target === document.body || e.target === window)) {
				if (kini.keadaan === 'rak') a.buka(proyek[kini.fokus].slug);
				else if (kini.keadaan === 'putar' && kini.duduk) a.setJalan(!kini.jalan);
				else return;
				e.preventDefault();
			}
		};
		window.addEventListener('keydown', tekan);
		return () => window.removeEventListener('keydown', tekan);
	});

	// Kursor gelembung: lingkaran 76 px yang hanya diskalakan. Titik kecil saat diam, membesar di atas benda
	// yang bisa diklik, lebih besar di atas teks (warna dibalik), dan jadi cincin tipis di atas tombol kecil
	// pemutar.
	$effect(() => {
		const el = gelembung;
		if (!el) return;
		let x = -100;
		let y = -100;
		let raf = 0;
		const gambar = () => {
			el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
			raf = 0;
		};
		/** @param {PointerEvent} e */
		const gerak = (e) => {
			if (e.pointerType !== 'mouse') {
				el.dataset.ada = '0';
				return;
			}
			el.dataset.ada = '1';
			x = e.clientX;
			y = e.clientY;
			const teks = /** @type {any} */ (e.target).closest?.('button, a, [data-gelembung]');
			el.dataset.teks = teks && !teks.disabled ? '1' : '0';
			if (!raf) raf = requestAnimationFrame(gambar);
		};
		window.addEventListener('pointermove', gerak);
		return () => {
			window.removeEventListener('pointermove', gerak);
			cancelAnimationFrame(raf);
		};
	});

	// Sorot 3D hanya menyala selama proyeksi berjalan; dijeda atau keluar, ia padam.
	$effect(() => {
		adegan?.setSorot(panelHolo, holoNyala && jalan);
	});
	$effect(() => {
		const a = aktif;
		if (holoNyala) {
			holo = a;
			return;
		}
		const t = setTimeout(() => (holo = null), 420);
		return () => clearTimeout(t);
	});

	const sudutKiri = $derived.by(() => {
		if (keadaan === 'putar') return /** @type {[string, () => void]} */ ([m.panggung_keluarkan(), () => adegan?.keluarkan()]);
		if (keadaan === 'buka' || keadaan === 'buklet') return /** @type {[string, () => void]} */ ([m.panggung_tutup(), () => adegan?.tutup()]);
		return /** @type {[string, () => void]} */ ([m.panggung_tentang(), () => window.scrollTo({ top: 0, behavior: 'smooth' })]);
	});
</script>

<div class="panggung panggung--{keadaan}" data-siap={siap ? '1' : '0'}>
	<div bind:this={wadah} class="panggung__kanvas" aria-hidden="true"></div>

	{#if !siap}
		<div class="panggung__muat" role="progressbar" aria-label={m.panggung_memuat()}>
			<span class="panggung__cincin"></span>
		</div>
	{/if}

	<header class="panggung__kepala">
		<button type="button" class="panggung__sudut" onclick={sudutKiri[1]}>{sudutKiri[0]}</button>
		<span></span>
		<button type="button" class="panggung__sudut" onclick={() => document.getElementById('kontak')?.scrollIntoView({ behavior: 'smooth' })} disabled={keadaan !== 'rak'}>{m.panggung_kontak()}</button>
	</header>

	<footer class="panggung__kaki">
		<div class="panggung__pasangan">
			{#if keadaan === 'rak'}
				<button type="button" class="panggung__sudut panggung__panah" onclick={() => keIndeksGulir(fokus - 1)} disabled={fokus === 0} aria-label={m.rak_sebelumnya()}>
					<Ikon ikon={PiCaretLeftBold} />
				</button>
			{/if}
			<!-- Di HP gulir ke bawah yang menggeser album; panah kiri kanan dulu membuat pengunjung mengira harus
			     menggeser ke samping (masukan Farrez 19 Nov). -->
			{#if keadaan === 'rak'}
				<span class="mono panggung__petunjuk">{#if PiArrowsDownUpBold}<Ikon ikon={PiArrowsDownUpBold} />{/if}{m.rak_petunjukGulir()}</span>
			{/if}
			{#if keadaan === 'buka'}
				<button type="button" class="panggung__sudut" onclick={() => adegan?.bukaBuklet()}>{m.panggung_buklet()}</button>
			{/if}
			{#if keadaan === 'buklet'}
				<button type="button" class="panggung__sudut" onclick={() => adegan?.halaman(-1)} aria-label={m.panggung_halamanSebelumnya()}>
					<Ikon ikon={PiCaretLeftBold} />
				</button>
			{/if}
			{#if keadaan === 'putar' && aktif.tautan?.repo}
				<a class="panggung__sudut" href={aktif.tautan.repo} target="_blank" rel="noopener noreferrer">GitHub</a>
			{/if}
		</div>

		<div class="panggung__keterangan">
			{#if keadaan === 'putar' && duduk}
				<div class="panggung__transport" role="group" aria-label={m.panggung_pemutar()}>
					<button type="button" onclick={() => gantiAlbum(-1)} aria-label={m.panggung_sebelumnya()} disabled={fokus === 0}>
						{#if PiSkipBackFill}<Ikon ikon={PiSkipBackFill} />{/if}
					</button>
					<button type="button" onclick={() => adegan?.setJalan(true)} aria-label={m.panggung_putar()} aria-pressed={jalan}>
						<Ikon ikon={PiPlayFill} />
					</button>
					<button type="button" onclick={() => adegan?.setJalan(false)} aria-label={m.panggung_jeda()} aria-pressed={!jalan}>
						<Ikon ikon={PiPauseFill} />
					</button>
					<button type="button" onclick={() => gantiAlbum(1)} aria-label={m.panggung_berikutnya()} disabled={fokus === proyek.length - 1}>
						<Ikon ikon={PiSkipForwardFill} />
					</button>
				</div>
			{/if}
			<button
				type="button"
				class="panggung__judul"
				onclick={() => keadaan === 'rak' && adegan?.buka(p.slug)}
				tabindex={keadaan === 'rak' ? 0 : -1}
				aria-label={keadaan === 'rak' ? `${m.rak_buka()}: ${aktif.judul[locale]}` : undefined}
			>
				{#key fokus}
					<span class="panggung__info mono panggung__pudar">
						{aktif.musik ? aktif.ringkas[locale] : `${pesan(`rak_jenis_${aktif.jenis}`)}, ${aktif.periode}, ${pesan(`rak_status_${aktif.status}`)}`}
					</span>
					<span class="panggung__nama panggung__pudar">{aktif.judul[locale]}</span>
				{/key}
			</button>
			{#if keadaan === 'rak' && s.terbalik}<p class="panggung__ringkas">{aktif.ringkas[locale]}</p>{/if}
			{#if keadaan === 'buklet' && s.uvTerlihat}
				<button type="button" class="senter {s.senter ? 'senter--nyala' : ''}" aria-pressed={s.senter} onclick={() => adegan?.setSenter(!s.senter)}>
					<span class="senter__lampu" aria-hidden="true"></span>{m.panggung_senter()}
				</button>
			{/if}
		</div>

		<div class="panggung__pasangan panggung__pasangan--kanan">
			{#if keadaan === 'rak'}
				<button type="button" class="panggung__sudut panggung__panah" onclick={() => keIndeksGulir(fokus + 1)} disabled={fokus === proyek.length - 1} aria-label={m.rak_berikutnya()}>
					<Ikon ikon={PiCaretRightBold} />
				</button>
			{/if}
			{#if keadaan === 'buka'}
				<button type="button" class="panggung__sudut" onclick={() => adegan?.dengarkan()}>{m.panggung_putarCakram()}</button>
			{/if}
			{#if keadaan === 'buklet'}
				<button type="button" class="panggung__sudut" onclick={() => adegan?.halaman(1)} aria-label={m.panggung_halamanBerikutnya()}>
					<Ikon ikon={PiCaretRightBold} />
				</button>
			{/if}
			{#if keadaan === 'putar' && (aktif.tautan?.situs || aktif.tautan?.kasus)}
				<a class="panggung__sudut" href={aktif.tautan.situs ?? aktif.tautan.kasus} target="_blank" rel="noopener noreferrer">
					{aktif.tautan.situs ? m.panggung_bukaTab() : m.panggung_caseStudy()}
					<Ikon ikon={PiArrowUpRightBold} />
				</a>
			{/if}
		</div>
	</footer>

	{#if holo}
		<Hologram p={holo} {sumur} {jalan} keluar={!holoNyala} onPutar={() => adegan?.setJalan(true)} onPanel={(/** @type {any} */ v) => (panelHolo = v)} />
	{/if}

	<p class="sr-only" aria-live="polite">
		{`${aktif.katalog} ${aktif.judul[locale]}, ${pesan(`panggung_keadaan_${keadaan}`)}`}
	</p>

	<div bind:this={gelembung} class="gelembung" data-ada="0" data-adegan={hover ?? ''} data-senter={s.senter ? '1' : '0'} aria-hidden="true"></div>
</div>
