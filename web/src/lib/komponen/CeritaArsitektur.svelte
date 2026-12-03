<script>
	// Cerita satu permintaan (CeritaArsitektur.jsx): langkah bernomor dengan ikon teknologinya, lalu
	// teknologi dikelompokkan menurut peran. Tanpa skrip, jadi terbaca tanpa JS dan saat dicetak.
	import '../../../../components/arsitektur/arsitektur.css';
	import { m } from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { L } from '#lib/lokal.js';
	import { PiArrowRightBold } from '#lib/ikon.js';
	import { KELOMPOK, teknologiDari } from '#lib/teknologi.js';
	import Ikon from './Ikon.svelte';

	/** @type {{ p: any, tautanDiagram?: boolean, tanpaLangkah?: boolean }} */
	let { p, tautanDiagram = true, tanpaLangkah = false } = $props();
	const { alur, teknologi } = $derived(p.arsitektur);

	/** @type {Record<string, () => string>} */
	const JUDUL_KELOMPOK = {
		fitur: m.arsitektur_kelompok_fitur,
		stack: m.arsitektur_kelompok_stack,
		infrastruktur: m.arsitektur_kelompok_infrastruktur
	};
</script>

<div class="cerita">
	{#if !tanpaLangkah}
		<ol class="cerita__alur">
			{#each alur as l, i (i)}
				<li class="cerita__langkah">
					<span class="cerita__nomor mono" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
					<div>
						<p class="cerita__judul">{L(l.judul)}</p>
						<p class="cerita__rincian">{L(l.rincian)}</p>
						<ul class="cerita__tek" aria-label={m.arsitektur_dipakai()}>
							{#each teknologiDari(l.teknologi) as t (t.kunci)}
								<li><Ikon ikon={t.ikon} /> {L(t.nama)}</li>
							{/each}
						</ul>
					</div>
				</li>
			{/each}
		</ol>
	{/if}

	<dl class="cerita__kelompok">
		{#each KELOMPOK.filter((k) => teknologi[k].length) as k (k)}
			<div>
				<dt class="mono">{JUDUL_KELOMPOK[k]()}</dt>
				<dd>
					<ul class="cerita__tek">
						{#if k === 'fitur'}
							{#each teknologi.fitur as f (f.en)}<li>{L(f)}</li>{/each}
						{:else}
							{#each teknologiDari(teknologi[k]) as t (t.kunci)}
								<li><Ikon ikon={t.ikon} /> {L(t.nama)}</li>
							{/each}
						{/if}
					</ul>
				</dd>
			</div>
		{/each}
	</dl>

	{#if tautanDiagram}
		<p>
			<a href={localizeHref(`/proyek/${p.slug}/arsitektur`)} class="tombol"
				>{m.arsitektur_lihatDiagram()} <Ikon ikon={PiArrowRightBold} /></a
			>
		</p>
	{/if}
</div>
