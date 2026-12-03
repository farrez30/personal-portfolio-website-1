<script>
	// Port Pembuka.jsx: petunjuk kapur. Skenario per halaman di components/pembuka/skenario.js: adegan
	// diredupkan, lalu catatan berkapur menunjuk sasarannya, garisnya menggambar diri dan bergetar. Tampil
	// sendiri sekali di kunjungan pertama (skenario `otomatis`), dan diputar ulang lewat peristiwa
	// "petunjuk:buka" (tombol "?" di bilah, atau aksi show_hint chatbot, ADR 0045). Gulir, klik, atau
	// tombol apa pun menutupnya.
	import '../../../../components/pembuka/pembuka.css';
	import { tick, untrack } from 'svelte';
	import { VARIAN, tataCatatan, skenarioHalaman, seksiAktif, kunciLihat } from './bersama.js';

	/**
	 * @type {{
	 *   locale: 'id' | 'en',
	 *   jalur: string,
	 *   mode: 'imersif' | 'ringan' | null,
	 *   keRingan?: () => void
	 * }}
	 */
	let { locale, jalur, mode, keRingan } = $props();

	const TUNGGU_SIAP = 25000;

	/** @param {Element | null | undefined} el */
	const rect = (el) => {
		const r = el?.getBoundingClientRect();
		return r && r.width > 0 && r.bottom > 0 && r.top < innerHeight ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
	};
	/** @param {string | (() => Element | null)} cari */
	const ambil = (cari) => (typeof cari === 'function' ? cari() : document.querySelector(cari));
	/** @param {any} x */
	const L = (x) => x?.[locale] ?? x?.en;

	/** @type {any} */
	let skenario = $state(null);
	let keluar = $state(false);
	/** @type {any} */
	let tata = $state(null);
	/** @type {HTMLElement | undefined} */
	let tengah = $state();
	/** @type {SVGSVGElement | undefined} */
	let svg = $state();
	/** @type {HTMLButtonElement | undefined} */
	let tombol = $state();
	const daftar = $derived(skenarioHalaman(jalur, mode));
	const idDaftar = $derived(daftar.map((/** @type {any} */ x) => x.id).join(','));

	/** @param {any} sk */
	const tampilkan = (sk) => {
		keluar = false;
		tata = null;
		skenario = sk;
	};

	// Otomatis: skenario `otomatis` yang belum pernah dilihat, saat bagiannya aktif dan siap. Beranda
	// Imersif juga dilewati bila pengunjung pernah memilih mode sendiri.
	$effect(() => {
		void idDaftar;
		if (skenario || /uji-/.test(location.search)) return;
		const calon = untrack(() => daftar).filter((/** @type {any} */ x) => {
			if (!x.otomatis) return false;
			try {
				if (localStorage.getItem(kunciLihat(x))) return false;
				if (x.id === 'beranda-imersif' && (localStorage.getItem('mode') || scrollY > 40)) return false;
			} catch {}
			return true;
		});
		if (!calon.length) return;
		const mulai = performance.now();
		const jam = setInterval(() => {
			const x = calon.find((/** @type {any} */ c) => seksiAktif(c) && (!c.siap || document.querySelector(c.siap)));
			if (x) {
				clearInterval(jam);
				tampilkan(x);
			} else if (calon.every((/** @type {any} */ c) => c.seksi === 'puncak') && (performance.now() - mulai > TUNGGU_SIAP || scrollY > 40)) clearInterval(jam);
		}, 250);
		return () => clearInterval(jam);
	});

	// Diputar dari tombol "?" untuk bagian yang sedang dilihat, di tempat (tanpa menggulir).
	$effect(() => {
		const d = daftar;
		/** @param {Event} e */
		const buka = (e) => {
			const x = d.find((/** @type {any} */ c) => c.id === /** @type {CustomEvent} */ (e).detail?.id);
			if (x) tampilkan(x);
		};
		addEventListener('petunjuk:buka', buka);
		return () => removeEventListener('petunjuk:buka', buka);
	});

	const tutup = () => {
		try {
			if (skenario) localStorage.setItem(kunciLihat(skenario), '1');
		} catch {}
		keluar = true;
	};

	// Pindah mode atau halaman saat terbuka: tutup.
	$effect(() => {
		if (skenario && !idDaftar.split(',').includes(skenario.id)) untrack(tutup);
	});

	$effect(() => {
		if (!keluar) return;
		const jam = setTimeout(() => {
			skenario = null;
			keluar = false;
			dispatchEvent(new CustomEvent('petunjuk:tutup'));
		}, 480);
		return () => clearTimeout(jam);
	});

	// Judul hero di belakang disembunyikan selama petunjuk beranda terbuka, supaya tidak bertumpuk dengan
	// judul pembuka; muncul lagi setelah pembuka lepas.
	$effect(() => {
		if (!skenario?.sembunyikanHero) return;
		document.documentElement.dataset.pembuka = '';
		return () => delete document.documentElement.dataset.pembuka;
	});

	// Ukur sasaran. Panel musik dikecilkan dulu bila skenarionya menunjuk musik; selama terbuka, letak
	// diperiksa ulang tiap 300 ms (cakram bergerak saat mengecil, layar bisa di-resize).
	$effect(() => {
		const sk = skenario;
		const el = tengah;
		if (!sk || !el) return;
		return untrack(() => {
			if (sk.lipatMusik) dispatchEvent(new CustomEvent('musik:lipat'));
			const sentuh = matchMedia('(pointer: coarse)').matches;
			const bilah = document.querySelector('.bilah')?.getBoundingClientRect().bottom ?? 64;
			let terakhir = '';
			const ukur = () => {
				const sasaran = sk.sasaran
					.map((/** @type {any} */ x) => ({ id: x.id, kotak: rect(ambil(x.cari)), judul: L(x.judul), teks: L((sentuh && x.teksSentuh) || x.teks) }))
					.filter((/** @type {any} */ x) => x.kotak);
				const k = {
					vw: innerWidth,
					vh: innerHeight,
					sasaran,
					tengah: rect(el),
					tetikus: rect(el.querySelector('.pembuka-tetikus')),
					sentuh,
					batasAtas: bilah
				};
				const sidik = JSON.stringify(k, (_, v) => (typeof v === 'number' ? Math.round(v / 4) : v));
				if (sidik === terakhir) return;
				terakhir = sidik;
				// Tombol "Paham" (tanpa blok tengah) pindah ke atas bila ada sasaran di sepertiga bawah layar.
				const bawah = sasaran.some((/** @type {any} */ x) => x.kotak.y + x.kotak.h > innerHeight * 0.66);
				tata = { ...tataCatatan(k), teks: Object.fromEntries(sasaran.map((/** @type {any} */ x) => [x.id, x])), pahamAtas: bawah };
			};
			ukur();
			tombol?.focus({ preventScroll: true });
			const jam = setInterval(ukur, 300);
			addEventListener('resize', ukur);
			return () => {
				clearInterval(jam);
				removeEventListener('resize', ukur);
			};
		});
	});

	// Gulir, sentuh-geser, atau tombol navigasi menutup petunjuk. Dipasang sesudah sedikit jeda supaya
	// gulir ke puncak dari tombol "?" tidak langsung menutupnya.
	$effect(() => {
		if (!skenario || keluar) return;
		const tombolNav = new Set(['Escape', ' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'End', 'Home']);
		/** @param {KeyboardEvent} e */
		const kunci = (e) => tombolNav.has(e.key) && tutup();
		const opsi = { passive: true, capture: true };
		const pasang = setTimeout(() => {
			addEventListener('wheel', tutup, opsi);
			addEventListener('touchmove', tutup, opsi);
			addEventListener('scroll', tutup, opsi);
			addEventListener('keydown', kunci, true);
		}, 400);
		return () => {
			clearTimeout(pasang);
			removeEventListener('wheel', tutup, opsi);
			removeEventListener('touchmove', tutup, opsi);
			removeEventListener('scroll', tutup, opsi);
			removeEventListener('keydown', kunci, true);
		};
	});

	// Getar kapur: setelah semua garis tergambar, varian ditukar 10 kali sedetik selama terbuka.
	const mulaiGetar = $derived(tata?.getar);
	$effect(() => {
		if (mulaiGetar == null || keluar) return;
		let b = 0;
		/** @type {ReturnType<typeof setInterval> | undefined} */
		let jam;
		const awal = setTimeout(() => {
			jam = setInterval(() => {
				b = (b + 1) % VARIAN;
				svg?.setAttribute('data-b', String(b));
			}, 100);
		}, mulaiGetar);
		return () => {
			clearTimeout(awal);
			clearInterval(jam);
		};
	});

	// Panjang tiap garis untuk gambar-sendiri (stroke-dashoffset), diukur dari path-nya, sebelum gambar
	// berikutnya (sama dengan useLayoutEffect).
	$effect(() => {
		if (!tata || !svg) return;
		for (const p of /** @type {NodeListOf<SVGPathElement>} */ (svg.querySelectorAll('path.v0'))) p.style.setProperty('--panjang', String(Math.ceil(p.getTotalLength()) + 2));
	});

	/** @param {HTMLElement} node Setara createPortal ke body. */
	const keBody = (node) => {
		document.body.append(node);
		return { destroy: () => node.remove() };
	};

	const ringan = async () => {
		if (keRingan) return keRingan();
		// Route Immersive belum punya saklar mode (shell slice 1): simpan pilihan, lalu ke beranda Ringan.
		try {
			localStorage.setItem('mode', 'ringan');
		} catch {}
		await tick();
		location.assign(location.pathname.replace(/\/imersif$/, '') || '/');
	};
</script>

{#if skenario}
	{@const k = keluar || undefined}
	{@const t = skenario.tengah}
	<div use:keBody style="display: contents">
		<div class="pembuka-tirai" data-keluar={k} data-tipis={t ? undefined : ''} onclick={tutup} role="presentation"></div>
		<div
			bind:this={tengah}
			class="pembuka-tengah{t ? '' : ' pembuka-tengah--kecil'}{!t && tata?.pahamAtas ? ' pembuka-tengah--atas' : ''}"
			data-keluar={k}
			role="dialog"
			aria-modal="false"
			aria-labelledby={t ? 'pembuka-judul' : undefined}
			aria-label={t ? undefined : locale === 'id' ? 'Petunjuk' : 'Hints'}
		>
			{#if t}
				<h2 id="pembuka-judul" class="pembuka-judul">{L(t.judul)}</h2>
				<p class="pembuka-sub">{L(t.sub)}</p>
			{/if}
			<button bind:this={tombol} type="button" class="tombol tombol--utama pembuka-ayo{t ? '' : ' pembuka-ayo--kecil'}" onclick={tutup}>
				{t ? L(t.ayo) : locale === 'id' ? 'Paham' : 'Got it'}
			</button>
			{#if t}
				<div class="pembuka-gulir" aria-hidden="true">
					<span class="pembuka-tetikus"></span>
					<span class="pembuka-gulir__teks">{L(tata?.sentuh ? t.geser : t.gulir)}</span>
				</div>
			{/if}
			<!-- Isi catatan untuk pembaca layar; catatan yang terlihat aria-hidden. -->
			<ul class="sr-only">
				{#each skenario.sasaran as x (x.id)}
					<li>{L(x.judul)} {L(x.teks)}</li>
				{/each}
			</ul>
			{#if skenario.id === 'beranda-imersif'}
				<button type="button" class="sr-only" onclick={ringan}>{locale === 'id' ? 'Pindah ke mode Ringan' : 'Switch to Light mode'}</button>
			{/if}
		</div>
		{#if tata}
			{#each Object.entries(tata.catatan) as [id, c] (id)}
				<p class="pembuka-catatan" data-keluar={k} style:left="{c.x}px" style:top="{c.y}px" style:width="{c.lebar}px" style:--t="{c.t}ms" aria-hidden="true">
					{#if tata.teks[id]?.judul}<b>{tata.teks[id].judul}</b>{/if}
					{tata.teks[id]?.teks}
				</p>
			{/each}
			<svg bind:this={svg} class="pembuka-coret" data-keluar={k} data-b="0" aria-hidden="true">
				{#each tata.coret as g (g.id)}
					<g
						class={g.id === 'tetikus' ? 'pembuka-g-tetikus' : g.id.startsWith('gulir') ? 'pembuka-g-turun' : undefined}
						style:--t="{g.j.t}ms"
						style:--d="{g.j.d}ms"
					>
						{#each g.varian as d, b (b)}
							<path class="v{b}" {d} />
						{/each}
					</g>
				{/each}
				{#if tata.tetikus}
					<circle
						class={tata.sentuh ? 'pembuka-jari' : 'pembuka-roda'}
						cx={tata.tetikus.x + tata.tetikus.w / 2}
						cy={tata.sentuh ? tata.tetikus.y + tata.tetikus.h - 10 : tata.tetikus.y + 9}
						r={tata.sentuh ? 4 : 2.6}
					/>
				{/if}
			</svg>
		{/if}
	</div>
{/if}
