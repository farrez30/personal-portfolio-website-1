<script>
	// Isi satu album sebagai HTML (AlbumIsi.jsx): dipakai halaman /proyek/[slug], dan nanti panel
	// teks di samping adegan 3D. Satu sumber, isi yang sama.
	import '../../../../components/album/album.css';
	import { m } from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { L } from '#lib/lokal.js';
	import { PiArrowUpRightBold, PiGithubLogoBold } from '#lib/ikon.js';
	import Ikon from './Ikon.svelte';
	import CeritaArsitektur from './CeritaArsitektur.svelte';

	/**
	 * `lab`: halaman eksperimen System Design Lab untuk proyek ini (ADR 0027), sudah berisi alamat.
	 * @type {{ p: any, halaman: string[], lab?: { halaman: { kunci: string, judul: { id: string, en: string }, href: string }[] } | null, judulSebagai?: 'h1' | 'h2', idJudul?: string }}
	 */
	let { p, halaman, lab = null, judulSebagai = 'h2', idJudul = undefined } = $props();

	/** @type {Record<string, () => string>} */
	const JENIS = { kerja: m.rak_jenis_kerja, studio: m.rak_jenis_studio, pribadi: m.rak_jenis_pribadi };
	/** @type {Record<string, () => string>} */
	const STATUS = { dipakai: m.rak_status_dipakai, berjalan: m.rak_status_berjalan, pilot: m.rak_status_pilot };
	/** @type {Record<string, () => string>} */
	const JUDUL_HALAMAN = {
		challenge: m.album_halaman_challenge,
		decisions: m.album_halaman_decisions,
		solution: m.album_halaman_solution,
		delivery: m.album_halaman_delivery,
		outcome: m.album_halaman_outcome
	};
</script>

<article class="album" style="--album: {p.warna}">
	<header class="album__kepala">
		<p class="mono album__katalog">{p.katalog}</p>
		<svelte:element this={judulSebagai} id={idJudul} class="album__judul">{L(p.judul)}</svelte:element>
		<dl class="album__meta mono">
			<div>
				<dt>{m.album_jenis()}</dt>
				<dd>{JENIS[p.jenis]?.() ?? p.jenis}</dd>
			</div>
			<div>
				<dt>{m.album_status()}</dt>
				<dd>{STATUS[p.status]?.() ?? p.status}</dd>
			</div>
			<div>
				<dt>{m.album_periode()}</dt>
				<dd>{p.periode}</dd>
			</div>
		</dl>
	</header>

	<section class="album__bagian" aria-labelledby="{p.slug}-overview">
		<h3 id="{p.slug}-overview" class="album__label mono">{m.album_halaman_overview()}</h3>
		<p class="album__ringkas">{L(p.ringkas)}</p>
		{#if p.tautan.situs || p.tautan.repo || p.tautan.kasus || lab}
			<p class="album__tautan">
				{#if lab}
					{#each lab.halaman as h (h.kunci)}<a href={h.href} class="tombol">{L(h.judul)}</a>{/each}
					<a href={localizeHref('/lab')} class="tombol">System Design Lab</a>
				{/if}
				{#if p.tautan.situs}
					<a href={p.tautan.situs} class="tombol" target="_blank" rel="noopener noreferrer"
						>{m.album_bukaSitus()} <Ikon ikon={PiArrowUpRightBold} /></a
					>
				{/if}
				{#if p.tautan.repo}
					<a href={p.tautan.repo} class="tombol" target="_blank" rel="noopener noreferrer"
						><Ikon ikon={PiGithubLogoBold} /> {m.album_lihatRepo()}</a
					>
				{/if}
				{#if p.tautan.kasus}
					<a href={p.tautan.kasus} class="tombol" target="_blank" rel="noopener noreferrer"
						>{m.album_caseStudy()} <Ikon ikon={PiArrowUpRightBold} /></a
					>
				{/if}
			</p>
		{/if}
	</section>

	{#each halaman as h (h)}
		<section class="album__bagian" aria-labelledby="{p.slug}-{h}">
			<h3 id="{p.slug}-{h}" class="album__label mono">{JUDUL_HALAMAN[h]()}</h3>
			<p class="album__judul-halaman">{L(p.buklet[h].judul)}</p>
			<p>{L(p.buklet[h].isi)}</p>
		</section>
	{/each}

	{#if p.arsitektur}
		<section class="album__bagian" aria-labelledby="{p.slug}-architecture">
			<h3 id="{p.slug}-architecture" class="album__label mono">{m.album_halaman_architecture()}</h3>
			<CeritaArsitektur {p} />
		</section>
	{/if}
</article>
