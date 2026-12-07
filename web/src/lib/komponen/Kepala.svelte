<script>
	// Judul, deskripsi, dan tautan bahasa lain per halaman (generateMetadata di situs lama).
	import { page } from '$app/state';
	import { deLocalizeHref, getLocale, locales, localizeHref } from '#lib/paraglide/runtime.js';

	/** @type {{ judul: string, deskripsi: string }} */
	let { judul, deskripsi } = $props();
	const jalur = $derived(deLocalizeHref(page.url.pathname));
	const lokal = getLocale();
	// Tanpa garis miring di akhir, seperti canonical situs lama (Paraglide menulis /en/ untuk beranda).
	const alamat = (/** @type {string} */ l) => new URL(localizeHref(jalur, { locale: /** @type {any} */ (l) }), page.url.origin).href.replace(/\/$/, '');
</script>

<svelte:head>
	<title>{judul}</title>
	<meta name="description" content={deskripsi} />
	<meta property="og:title" content={judul} />
	<meta property="og:description" content={deskripsi} />
	<meta property="og:url" content={alamat(lokal)} />
	<meta property="og:site_name" content="Farrez Al Hakim" />
	<meta property="og:locale" content={lokal} />
	<meta property="og:type" content="website" />
	<meta name="twitter:card" content="summary" />
	<meta name="twitter:title" content={judul} />
	<meta name="twitter:description" content={deskripsi} />
	<link rel="canonical" href={alamat(lokal)} />
	<link rel="icon" href="/icon.svg" />
	{#each locales as l (l)}
		<link rel="alternate" hreflang={l} href={alamat(l)} />
	{/each}
	<link rel="alternate" hreflang="x-default" href={alamat('en')} />
</svelte:head>
