<script>
	import '@fontsource-variable/schibsted-grotesk';
	import '@fontsource/ibm-plex-mono/400.css';
	import '@fontsource/ibm-plex-mono/500.css';
	// Token dan aturan dasar dibaca dari situs lama sampai cut-over (ADR 0050), bukan disalin.
	import '../../../app/globals.css';
	import 'lenis/dist/lenis.css';
	import { gsap } from 'gsap';
	import { ScrollTrigger } from 'gsap/ScrollTrigger';
	import Lenis from 'lenis';
	import { m } from '#lib/paraglide/messages.js';
	import { page } from '$app/state';
	import { deLocalizeHref, getLocale } from '#lib/paraglide/runtime.js';
	import Bilah from '#lib/komponen/Bilah.svelte';
	import PemutarMusik from '#lib/imersif/PemutarMusik.svelte';
	import Pembuka from '#lib/imersif/Pembuka.svelte';
	import Izubot from '#lib/izubot/Izubot.svelte';
	import { SKRIP_PRA_GAMBAR, modeKini, pasangMode, setMode } from '#lib/mode.svelte.js';

	/** @type {{children: import('svelte').Snippet, data: { turnstile: string }}} */
	let { children, data } = $props();

	const lokal = /** @type {'id' | 'en'} */ (getLocale());
	// Mode dipilih sesudah terpasang (ModeProvider di situs lama); skrip pra-gambar di head sudah
	// mengisi html[data-mode] dengan aturan yang sama.
	$effect(pasangMode);

	// Lenis dipasang sekali untuk seluruh situs dan berdetak di ticker GSAP, seperti GulirHalus
	// di situs lama. Gerak dikurangi: gulir bawaan peramban.
	$effect(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		gsap.registerPlugin(ScrollTrigger);
		const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, anchors: true });
		// gulir per bab dan peta lompat (lompat.js) memakai scrollTo milik Lenis ini
		/** @type {any} */ (globalThis).__lenis = lenis;
		lenis.on('scroll', ScrollTrigger.update);
		/** @param {number} t */
		const detak = (t) => lenis.raf(t * 1000);
		gsap.ticker.add(detak);
		gsap.ticker.lagSmoothing(0);
		return () => {
			delete (/** @type {any} */ (globalThis).__lenis);
			gsap.ticker.remove(detak);
			lenis.destroy();
		};
	});
</script>

<svelte:head>
	<link rel="icon" href="/icon.svg" />
	{@html SKRIP_PRA_GAMBAR}
</svelte:head>

<a class="lewati" href="#isi">{m.umum_lewati()}</a>
<Bilah />
<main id="isi">{@render children()}</main>
<PemutarMusik locale={lokal} mode={modeKini()} />
<Izubot kunciSitus={data.turnstile} />
<Pembuka locale={lokal} jalur={deLocalizeHref(page.url.pathname)} mode={modeKini()} keRingan={() => setMode('ringan')} />

<style>
	:global(:root) {
		--font-schibsted: 'Schibsted Grotesk Variable';
		--font-plex-mono: 'IBM Plex Mono';
	}
</style>
