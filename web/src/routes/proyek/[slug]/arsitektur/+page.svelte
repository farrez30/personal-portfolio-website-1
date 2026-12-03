<script>
	// Satu permintaan pengguna diikuti dari awal sampai akhir, langkah demi langkah.
	import { m } from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { L } from '#lib/lokal.js';
	import CeritaArsitektur from '#lib/komponen/CeritaArsitektur.svelte';
	import JelajahArsitektur from '#lib/komponen/JelajahArsitektur.svelte';
	import Kepala from '#lib/komponen/Kepala.svelte';

	/** @type {{ data: import('./$types').PageServerData }} */
	let { data } = $props();
	const p = $derived(data.p);
	const judul = $derived(m.arsitektur_judulHalaman({ judul: L(p.judul) }));
</script>

<Kepala judul="{judul}: Farrez Al Hakim" deskripsi={p.arsitektur.alur.map((/** @type {any} */ l) => L(l.judul)).join(', ')} />

<div class="wadah" style="padding-block: clamp(2rem, 6vh, 4rem); max-width: 64rem; display: grid; gap: 2rem">
	<p>
		<a href={localizeHref(`/proyek/${p.slug}`)} class="tombol">{m.arsitektur_kembali({ judul: L(p.judul) })}</a>
	</p>
	<header style="display: grid; gap: 0.5rem">
		<p class="mono" style="color: var(--ink-3)">{p.katalog}</p>
		<h1 style="font-size: clamp(1.75rem, 4vw, 2.5rem)">{judul}</h1>
		<p style="max-width: 60ch; color: var(--ink-2)">{L(p.ringkas)}</p>
	</header>
	<JelajahArsitektur {p} />
	<section aria-labelledby="teknologi" style="display: grid; gap: 1rem; border-top: 1px solid var(--line); padding-top: 1.5rem">
		<h2 id="teknologi" class="album__label mono">{m.arsitektur_teknologi()}</h2>
		<CeritaArsitektur {p} tanpaLangkah tautanDiagram={false} />
	</section>
</div>
