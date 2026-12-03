<script>
	// Diagram alur yang hidup (JelajahArsitektur.jsx): langkah satu permintaan sebagai simpul, paket
	// cahaya mengalir di sepanjang garis, dan langkah yang sedang dibaca menyala. Menggulir teks
	// memajukan langkah; mengklik simpul membawa teks ke langkahnya. Dengan gerak dikurangi paket dan
	// garis berjalan dimatikan, sorotan tetap berpindah.
	import '../../../../components/arsitektur/arsitektur.css';
	import { m } from '#lib/paraglide/messages.js';
	import { L } from '#lib/lokal.js';
	import { teknologiDari } from '#lib/teknologi.js';
	import Ikon from './Ikon.svelte';
	import { ruas } from './jelajah.js';

	/** @type {{ p: any }} */
	let { p } = $props();
	const alur = $derived(p.arsitektur.alur);

	let aktif = $state(0);
	let diam = $state(false);
	let ukuran = $state({ w: 0, h: 0 });
	/** @type {({ x: number, y: number, r: number } | null)[]} */
	let titik = $state([]);
	/** @type {HTMLElement} */
	let wadah;
	/** @type {HTMLElement[]} */
	const simpul = [];
	/** @type {HTMLElement[]} */
	const langkah = [];

	$effect(() => {
		const mq = matchMedia('(prefers-reduced-motion: reduce)');
		const atur = () => (diam = mq.matches);
		atur();
		mq.addEventListener('change', atur);
		return () => mq.removeEventListener('change', atur);
	});

	// Posisi simpul diukur dari HTML-nya, jadi garis selalu menempel walau tata letak berubah.
	$effect(() => {
		const ukur = () => {
			const r = wadah.getBoundingClientRect();
			ukuran = { w: r.width, h: r.height };
			titik = simpul.map((n) => {
				const b = n?.querySelector('.diagram__bulat')?.getBoundingClientRect();
				return b ? { x: b.left - r.left + b.width / 2, y: b.top - r.top + b.height / 2, r: b.width / 2 } : null;
			});
		};
		ukur();
		const ro = new ResizeObserver(ukur);
		ro.observe(wadah);
		return () => ro.disconnect();
	});

	// Langkah yang paling dekat ke tengah layar menjadi langkah aktif.
	$effect(() => {
		const io = new IntersectionObserver(
			(es) => {
				for (const e of es) if (e.isIntersecting) aktif = Number(/** @type {HTMLElement} */ (e.target).dataset.i);
			},
			{ rootMargin: '-45% 0px -45% 0px' }
		);
		for (const el of langkah) if (el) io.observe(el);
		return () => io.disconnect();
	});

	/** @param {number} i */
	function keLangkah(i) {
		aktif = i;
		langkah[i]?.scrollIntoView({ behavior: diam ? 'auto' : 'smooth', block: 'center' });
	}

	const jalur = $derived(ruas(titik));
	const kelas = (/** @type {number} */ i) => (i === aktif ? 'aktif' : i < aktif ? 'lewat' : '');
</script>

<div class="jelajah">
	<div class="jelajah__panggung">
		<figure class="diagram" class:diagram--diam={diam} bind:this={wadah} aria-label={m.arsitektur_diagram()}>
			<svg class="diagram__garis" width={ukuran.w} height={ukuran.h} aria-hidden="true">
				{#each jalur as d, i (i)}
					{#if d}
						<g class="diagram__ruas" class:diagram__ruas--lewat={i < aktif}>
							<path id="ruas-{p.slug}-{i}" {d} class="diagram__jejak" />
							<path {d} class="diagram__arus" />
							{#if !diam}
								<circle r={i === aktif - 1 ? 4.5 : 3} class="diagram__paket" class:diagram__paket--aktif={i === aktif - 1}>
									<animateMotion dur={i === aktif - 1 ? '1.1s' : '2.6s'} begin="{i * 0.35}s" repeatCount="indefinite">
										<mpath href="#ruas-{p.slug}-{i}" />
									</animateMotion>
								</circle>
							{/if}
						</g>
					{/if}
				{/each}
			</svg>
			<ol class="diagram__simpul">
				{#each alur as l, i (i)}
					{@const utama = teknologiDari(l.teknologi)[0]?.ikon}
					<li bind:this={simpul[i]} class={kelas(i)}>
						<button type="button" onclick={() => keLangkah(i)} aria-current={i === aktif ? 'step' : undefined}>
							<span class="diagram__bulat">{#if utama}<Ikon ikon={utama} />{/if}</span>
							<span class="diagram__nomor mono">{String(i + 1).padStart(2, '0')}</span>
							<span class="diagram__label">{L(l.judul)}</span>
						</button>
					</li>
				{/each}
			</ol>
		</figure>
	</div>

	<ol class="jelajah__langkah">
		{#each alur as l, i (i)}
			<li bind:this={langkah[i]} data-i={i} class={i === aktif ? 'aktif' : ''}>
				<span class="cerita__nomor mono" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
				<h2 class="jelajah__judul">{L(l.judul)}</h2>
				<p class="cerita__rincian">{L(l.rincian)}</p>
				<ul class="cerita__tek" aria-label={m.arsitektur_dipakai()}>
					{#each teknologiDari(l.teknologi) as t (t.kunci)}
						<li><Ikon ikon={t.ikon} /> {L(t.nama)}</li>
					{/each}
				</ul>
			</li>
		{/each}
	</ol>
</div>
