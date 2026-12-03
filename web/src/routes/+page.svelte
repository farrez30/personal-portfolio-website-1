<script>
	// Beranda (app/[locale]/page.jsx). Dua susunan dalam satu halaman, dipilih html[data-mode] lewat CSS
	// seperti situs lama: Ringan (arah B, "Work index") dan cerita v5 Imersif (.hanya-imersif) dengan
	// dunia 3D di belakangnya. Tanpa JS atau sebelum skrip mode jalan, susunan Ringan yang tampil.
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale, localizeHref } from '#lib/paraglide/runtime.js';
	import { L } from '#lib/lokal.js';
	import { PiArrowRightBold, PiVinylRecordBold } from '#lib/ikon.js';
	import { modeKini } from '#lib/mode.svelte.js';
	import Ikon from '#lib/komponen/Ikon.svelte';
	import Kepala from '#lib/komponen/Kepala.svelte';
	import Ringan from '#lib/komponen/Ringan.svelte';
	import Kontak from '#lib/komponen/Kontak.svelte';
	import { JUDUL_V5, PROYEK, TEKS_LAB } from '#lib/imersif/bersama.js';
	import Dunia from '#lib/imersif/Dunia.svelte';
	import Gerbang from '#lib/imersif/Gerbang.svelte';
	import Cerita from '#lib/imersif/Cerita.svelte';
	import ModulLab from '#lib/imersif/ModulLab.svelte';
	import Klien from '#lib/imersif/Klien.svelte';
	import './arsip-cd.css';

	/** @type {{ data: import('./$types').PageServerData }} */
	let { data } = $props();

	const lokal = /** @type {'id' | 'en'} */ (getLocale());
	const judul = { b: JUDUL_V5.judul[lokal], sorot: JUDUL_V5.sorot[lokal], sub: JUDUL_V5.sub[lokal] };
	const imersif = $derived(modeKini() === 'imersif');
	const ARSIP = {
		label: { id: 'Versi lama', en: 'Previous version' },
		judul: { id: 'Rak CD', en: 'The CD rack' },
		sub: { id: 'Toko musik 3D, sepuluh bab, tiga belas album di rak.', en: 'A 3D record shop, ten chapters, thirteen albums on the rack.' }
	};
</script>

<Kepala judul={m.meta_title()} deskripsi={m.meta_description()} />

<Dunia aktif={imersif} proyek={PROYEK} />
<Ringan proyek={data.proyek} klien={data.klien} situs={data.situs} />
<div class="hanya-imersif">
	<Gerbang cv={data.situs.cv} proyek="#modul-lab" {judul} />
	<Cerita locale={lokal} aktif={imersif} />
	{#if imersif}
		<ModulLab locale={lokal} proyek={PROYEK} />
	{:else}
		<!-- Kisi album mode Ringan (Rak) tidak dipakai di beranda: susunan ini tersembunyi di mode Ringan. -->
		<section id="modul-lab" aria-label={TEKS_LAB.judul[lokal]}></section>
	{/if}
	<Klien mode={modeKini()} />
	<Kontak situs={data.situs} />
</div>

<div class="wadah arsip-cd">
	<a href={localizeHref('/arsip/cd')} class="arsip-cd__kartu">
		<img src="/assets/cerita/rilis.webp" alt="" width="1376" height="774" loading="lazy" decoding="async" class="arsip-cd__gambar" />
		<span class="arsip-cd__teks">
			<span class="mono arsip-cd__label"><Ikon ikon={PiVinylRecordBold} /> {L(ARSIP.label)}</span>
			<span class="arsip-cd__judul">{L(ARSIP.judul)}</span>
			<span class="arsip-cd__sub">{L(ARSIP.sub)}</span>
		</span>
		<Ikon ikon={PiArrowRightBold} class="arsip-cd__panah" />
	</a>
</div>
