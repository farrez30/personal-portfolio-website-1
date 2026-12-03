<script>
	import { page } from '$app/state';
	import { gsap } from 'gsap';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale, locales, localizeHref } from '#lib/paraglide/runtime.js';

	/** @type {HTMLElement} */
	let isi;

	// Kerangka slice 0 (docs/tulis-ulang.md): isi halaman sungguhan datang di slice 1. Pola GSAP
	// yang dipakai semua komponen nanti: gsap.context() di $effect, revert() saat dibongkar.
	$effect(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const ctx = gsap.context(() => {
			gsap.from('[data-masuk]', { y: 16, opacity: 0, duration: 0.6, stagger: 0.08, ease: 'power2.out' });
		}, isi);
		return () => ctx.revert();
	});
</script>

<svelte:head>
	<title>{m.meta_title()}</title>
	<meta name="description" content={m.meta_description()} />
	{#each locales as l (l)}
		<link rel="alternate" hreflang={l} href={new URL(localizeHref('/', { locale: l }), page.url.href).href} />
	{/each}
</svelte:head>

<main class="wadah kerangka" bind:this={isi}>
	<p class="mono" data-masuk>{m.meta_siteName()}</p>
	<h1 data-masuk>{m.meta_title()}</h1>
	<p class="ringkas" data-masuk>{m.meta_description()}</p>
	<nav aria-label="Language" data-masuk>
		{#each locales as l (l)}
			<a
				class="tombol"
				class:tombol--utama={l === getLocale()}
				href={localizeHref('/', { locale: l })}
				hreflang={l}
				aria-current={l === getLocale() ? 'page' : undefined}
				data-sveltekit-reload>{l.toUpperCase()}</a
			>
		{/each}
	</nav>
</main>

<style>
	.kerangka {
		min-height: 100svh;
		display: grid;
		align-content: center;
		gap: 1.25rem;
	}
	h1 {
		font-size: clamp(2rem, 5vw, 3.5rem);
		max-width: 20ch;
	}
	.ringkas {
		color: var(--ink-2);
		max-width: 60ch;
	}
	nav {
		display: flex;
		gap: 0.5rem;
	}
	.mono {
		color: var(--ink-3);
	}
</style>
