<script>
	// Port TombolBantuan.jsx: tombol "?" di bilah. Tahu pengunjung sedang di bagian mana:
	// - bagian yang punya petunjuk: tombol berdenyut hangat; klik memutar petunjuk bagian itu di tempat;
	// - bagian tanpa petunjuk: klik membuka pilihan kecil "Mau ke mana?" di bawah tombol (proyek, kontak,
	//   ke atas, dan bagian lain yang punya petunjuk).
	// Tiap kali pengunjung kembali ke puncak setelah menggulir jauh, tombol dicolek: lingkar kapur, panah,
	// dan catatan "Bingung? Petunjuknya di sini." yang memudar sendiri.
	import '../../../../components/pembuka/pembuka.css';
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { deLocalizeHref, getLocale } from '#lib/paraglide/runtime.js';
	import { PiArrowUpBold, PiChatCircleDotsBold, PiLightbulbBold, PiQuestionBold, PiSquaresFourBold } from '#lib/ikon.js';
	import { modeKini } from '#lib/mode.svelte.js';
	import { skenarioHalaman, skenarioAktif, seksiAktif, tujuanHalaman, tataCatatan, VARIAN } from '#lib/imersif/bersama.js';
	import Ikon from './Ikon.svelte';

	const T = {
		label: { id: 'Petunjuk', en: 'Hints' },
		labelAda: { id: 'Petunjuk bagian ini', en: 'Hints for this section' },
		kemana: { id: 'Mau ke mana?', en: 'Where to?' },
		proyek: { id: 'Lihat proyek', en: 'See the work' },
		kontak: { id: 'Ngobrol dengan saya', en: 'Talk to me' },
		atas: { id: 'Ke atas', en: 'To the top' },
		petunjuk: { id: 'Petunjuk', en: 'Hints' },
		colek: { id: 'Bingung? Petunjuknya di sini.', en: 'Lost? Hints live here.' }
	};
	const lokal = getLocale();
	/** @param {any} x */
	const L = (x) => x?.[lokal] ?? x?.en;

	const jalur = $derived(deLocalizeHref(page.url.pathname));
	const daftar = $derived(skenarioHalaman(jalur, modeKini()));
	const idDaftar = $derived(daftar.map((/** @type {any} */ x) => x.id).join(','));
	const tujuan = $derived(tujuanHalaman(jalur, modeKini()));
	/** @type {string | null} */
	let aktif = $state(null);
	let menu = $state(false);
	/** @type {any} */
	let colek = $state(null);
	/** @type {HTMLButtonElement | undefined} */
	let tombol = $state();
	/** @type {HTMLElement | undefined} */
	let panel = $state();
	/** @type {{ top: number, right: number } | null} */
	let posisi = $state(null);
	/** @type {SVGSVGElement | undefined} */
	let svgColek = $state();

	// Bagian aktif, diperiksa saat menggulir (sekali per bingkai) dan berkala untuk bagian yang baru siap.
	$effect(() => {
		void idDaftar;
		const d = untrack(() => daftar);
		if (!d.length) {
			aktif = null;
			return;
		}
		let raf = 0;
		const cek = () => {
			raf = 0;
			aktif = skenarioAktif(d)?.id ?? null;
		};
		const gulir = () => {
			if (!raf) raf = requestAnimationFrame(cek);
		};
		cek();
		addEventListener('scroll', gulir, { passive: true });
		const jam = setInterval(cek, 1000);
		return () => {
			removeEventListener('scroll', gulir);
			clearInterval(jam);
			cancelAnimationFrame(raf);
		};
	});

	// Colekan: tiap kali kembali ke puncak setelah menggulir lebih dari 80% layar.
	$effect(() => {
		void idDaftar;
		if (!untrack(() => daftar.length) && !untrack(() => tujuan)) return;
		let turun = false;
		/** @type {ReturnType<typeof setTimeout> | undefined} */
		let jam;
		const gulir = () => {
			if (scrollY > innerHeight * 0.8) turun = true;
			if (!turun || scrollY > 40) return;
			turun = false;
			if (document.querySelector('.pembuka-tirai') || !tombol) return;
			const r = tombol.getBoundingClientRect();
			const t = tataCatatan({
				vw: innerWidth,
				vh: innerHeight,
				batasAtas: r.bottom - 8,
				sasaran: [{ id: 'bantuan', kotak: { x: r.left, y: r.top, w: r.width, h: r.height }, teks: L(T.colek) }]
			});
			colek = { ...t, teks: L(T.colek) };
			clearTimeout(jam);
			jam = setTimeout(() => (colek = null), 4200);
		};
		addEventListener('scroll', gulir, { passive: true });
		return () => {
			removeEventListener('scroll', gulir);
			clearTimeout(jam);
		};
	});

	// Garis colekan menggambar diri lalu bergetar 10 kali sedetik.
	$effect(() => {
		const s = svgColek;
		if (!colek || !s) return;
		for (const p of /** @type {NodeListOf<SVGPathElement>} */ (s.querySelectorAll('path.v0'))) p.style.setProperty('--panjang', String(Math.ceil(p.getTotalLength()) + 2));
		let b = 0;
		const jam = setInterval(() => s.setAttribute('data-b', String((b = (b + 1) % VARIAN))), 100);
		return () => clearInterval(jam);
	});

	const tutupMenu = () => (menu = false);
	$effect(() => {
		if (!menu) return;
		/** @param {Event} e */
		const luar = (e) => !panel?.contains(/** @type {Node} */ (e.target)) && !tombol?.contains(/** @type {Node} */ (e.target)) && tutupMenu();
		/** @param {KeyboardEvent} e */
		const kunci = (e) => {
			if (e.key !== 'Escape') return;
			tutupMenu();
			tombol?.focus();
		};
		addEventListener('pointerdown', luar, true);
		addEventListener('keydown', kunci);
		addEventListener('scroll', tutupMenu, { passive: true });
		panel?.querySelector('button')?.focus({ preventScroll: true });
		return () => {
			removeEventListener('pointerdown', luar, true);
			removeEventListener('keydown', kunci);
			removeEventListener('scroll', tutupMenu);
		};
	});

	// Pilihan menempel di bawah tombol, rata kanan dengan tombolnya, tidak keluar layar.
	const ukurMenu = () => {
		const r = tombol?.getBoundingClientRect();
		posisi = r ? { top: r.bottom + 10, right: Math.max(12, innerWidth - r.right - 8) } : null;
	};

	const klik = () => {
		colek = null;
		if (aktif) return dispatchEvent(new CustomEvent('petunjuk:buka', { detail: { id: aktif } }));
		if (!menu) ukurMenu();
		menu = !menu;
	};
	/** @param {string} sel @param {any} [lalu] */
	const ke = (sel, lalu) => {
		menu = false;
		if (sel === 'puncak') scrollTo({ top: 0, behavior: 'smooth' });
		else document.querySelector(sel)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
		if (lalu) {
			// Petunjuk bagian tujuan diputar begitu bagian itu aktif.
			const mulai = performance.now();
			const jam = setInterval(() => {
				if (seksiAktif(lalu) || performance.now() - mulai > 3000) {
					clearInterval(jam);
					dispatchEvent(new CustomEvent('petunjuk:buka', { detail: { id: lalu.id } }));
				}
			}, 150);
		}
	};
	const lain = $derived(daftar.filter((/** @type {any} */ x) => x.id !== aktif));
	const label = $derived(aktif ? L(T.labelAda) : L(T.label));
	/** @param {string | undefined} sel */
	const tampil = (sel) => !!sel && !!(/** @type {HTMLElement | null} */ (document.querySelector(sel))?.offsetParent);

	/** @param {HTMLElement} node Setara createPortal ke body. */
	const keBody = (node) => {
		document.body.append(node);
		return { destroy: () => node.remove() };
	};
</script>

{#if daftar.length || tujuan}
	<button
		bind:this={tombol}
		type="button"
		class="tema tombol-bantuan"
		data-ada={aktif ? '' : undefined}
		aria-label={label}
		title={label}
		aria-expanded={aktif ? undefined : menu}
		aria-haspopup={aktif ? undefined : 'dialog'}
		onclick={klik}
	>
		<Ikon ikon={PiQuestionBold} />
	</button>
{/if}
{#if menu}
	<div use:keBody bind:this={panel} class="bantuan-menu" role="dialog" aria-label={L(T.kemana)} style:top="{posisi?.top}px" style:right="{posisi?.right}px">
		<p class="bantuan-menu__judul">{L(T.kemana)}</p>
		<ul>
			{#if tampil(tujuan?.proyek)}
				<li><button type="button" onclick={() => ke(tujuan.proyek)}><Ikon ikon={PiSquaresFourBold} /> {L(T.proyek)}</button></li>
			{/if}
			{#if tampil(tujuan?.kontak)}
				<li><button type="button" onclick={() => ke(tujuan.kontak)}><Ikon ikon={PiChatCircleDotsBold} /> {L(T.kontak)}</button></li>
			{/if}
			{#each lain as x (x.id)}
				<li><button type="button" onclick={() => ke(x.seksi, x)}><Ikon ikon={PiLightbulbBold} /> {L(T.petunjuk)}: {L(x.label)}</button></li>
			{/each}
			{#if scrollY > 40}
				<li><button type="button" onclick={() => ke('puncak')}><Ikon ikon={PiArrowUpBold} /> {L(T.atas)}</button></li>
			{/if}
		</ul>
	</div>
{/if}
{#if colek}
	<!-- Colekan kapur: sama dengan petunjuk, tapi tanpa tirai; jadwalnya dirapatkan supaya selesai dalam satu detik. -->
	<div use:keBody class="colek">
		{#each Object.entries(colek.catatan) as [id, c] (id)}
			<p class="pembuka-catatan colek__catatan" style:left="{c.x}px" style:top="{c.y}px" style:width="{c.lebar}px" style:--t="650ms" aria-hidden="true">
				{id === 'bantuan' ? colek.teks : ''}
			</p>
		{/each}
		<svg bind:this={svgColek} class="pembuka-coret colek__coret" data-b="0" aria-hidden="true">
			{#each colek.coret as g, i (g.id)}
				<g style:--t="{[0, 380, 560][i] ?? 0}ms" style:--d="{[380, 260, 120][i] ?? 200}ms">
					{#each g.varian as d, b (b)}<path class="v{b}" {d} />{/each}
				</g>
			{/each}
		</svg>
	</div>
{/if}
