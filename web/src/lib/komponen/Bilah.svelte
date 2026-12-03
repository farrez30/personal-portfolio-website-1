<script>
	// Bilah atas (Bilah.jsx di situs lama): nama, saklar mode, bahasa, jeda gerak dan suara (hanya
	// Imersif), tombol bantuan "?", dan tema.
	import '../../../../components/bilah/bilah.css';
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import { deLocalizeHref, getLocale, locales, localizeHref } from '#lib/paraglide/runtime.js';
	import TemaToggle from './TemaToggle.svelte';
	import ModeSwitch from './ModeSwitch.svelte';
	import TombolJeda from './TombolJeda.svelte';
	import TombolSuara from './TombolSuara.svelte';
	import TombolBantuan from './TombolBantuan.svelte';

	// Di halaman arsip, tautan teks ke versi terbaru di samping nama (riset 25 Nov 2026, NN/g).
	const TERBARU = { id: 'Versi terbaru', en: 'Latest version' };
	const lokal = getLocale();
	const jalur = $derived(deLocalizeHref(page.url.pathname));
</script>

<header class="bilah">
	<div class="wadah bilah__isi">
		<a href={localizeHref('/')} class="bilah__nama mono" aria-label="Farrez Al Hakim">
			FARREZ<span class="bilah__nama-ekor">{' '}AL HAKIM</span>
		</a>
		{#if jalur.startsWith('/arsip/')}
			<a href={localizeHref('/')} class="bilah__terbaru">{TERBARU[lokal]}</a>
		{/if}
		<div class="bilah__alat">
			<ModeSwitch />
			<nav aria-label={m.umum_bahasa()} class="bilah__bahasa mono">
				{#each locales as l (l)}
					<!-- Ganti bahasa memuat ulang halaman: teks Paraglide dipilih per permintaan. -->
					<a
						href={localizeHref(jalur, { locale: l })}
						aria-current={l === lokal ? 'true' : undefined}
						hreflang={l}
						data-sveltekit-reload>{l.toUpperCase()}</a
					>
				{/each}
			</nav>
			<TombolJeda />
			<TombolSuara />
			<TombolBantuan />
			<TemaToggle />
		</div>
	</div>
</header>
