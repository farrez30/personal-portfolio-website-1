<script>
	// Judul, deskripsi, dan tautan bahasa lain per halaman (generateMetadata di situs lama).
	import { page } from '$app/state';
	import { deLocalizeHref, locales, localizeHref } from '#lib/paraglide/runtime.js';

	/** @type {{ judul: string, deskripsi: string }} */
	let { judul, deskripsi } = $props();
	const jalur = $derived(deLocalizeHref(page.url.pathname));
</script>

<svelte:head>
	<title>{judul}</title>
	<meta name="description" content={deskripsi} />
	<meta property="og:title" content={judul} />
	<meta property="og:description" content={deskripsi} />
	{#each locales as l (l)}
		<link rel="alternate" hreflang={l} href={new URL(localizeHref(jalur, { locale: l }), page.url.origin).href} />
	{/each}
</svelte:head>
