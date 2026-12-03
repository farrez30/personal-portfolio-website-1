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

	/** @type {{children: import('svelte').Snippet}} */
	let { children } = $props();

	// Lenis dipasang sekali untuk seluruh situs dan berdetak di ticker GSAP, seperti GulirHalus
	// di situs lama. Gerak dikurangi: gulir bawaan peramban.
	$effect(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		gsap.registerPlugin(ScrollTrigger);
		const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, anchors: true });
		lenis.on('scroll', ScrollTrigger.update);
		/** @param {number} t */
		const detak = (t) => lenis.raf(t * 1000);
		gsap.ticker.add(detak);
		gsap.ticker.lagSmoothing(0);
		return () => {
			gsap.ticker.remove(detak);
			lenis.destroy();
		};
	});
</script>

{@render children()}

<style>
	:global(:root) {
		--font-schibsted: 'Schibsted Grotesk Variable';
		--font-plex-mono: 'IBM Plex Mono';
	}
</style>
