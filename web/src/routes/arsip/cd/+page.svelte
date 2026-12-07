<script>
	// Port app/[locale]/arsip/cd/page.jsx: beranda versi rak CD (sampai 24 Nov 2026), dipertahankan utuh
	// sebagai arsip (ADR 0026, 0056). Susunan sama: dunia toko kaset, gerbang, cerita kerja, rak
	// (kisi HTML di Ringan, rak 3D bergulir di Imersif), klien, kontak.
	import { m } from '#lib/paraglide/messages.js';
	import { modeKini } from '#lib/mode.svelte.js';
	import Kepala from '#lib/komponen/Kepala.svelte';
	import Kontak from '#lib/komponen/Kontak.svelte';
	import Gerbang from '#lib/imersif/Gerbang.svelte';
	import Klien from '#lib/imersif/Klien.svelte';
	import DuniaCd from '#lib/arsip/DuniaCd.svelte';
	import CeritaKerja from '#lib/arsip/CeritaKerja.svelte';
	import Rak from '#lib/arsip/Rak.svelte';
	import RakGulir from '#lib/arsip/RakGulir.svelte';

	/** @type {{ data: import('./$types').PageServerData }} */
	let { data } = $props();
	const imersif = $derived(modeKini() === 'imersif');
</script>

<Kepala judul={m.meta_title()} deskripsi={m.meta_description()} />

<DuniaCd aktif={imersif} />
<Gerbang cv={data.situs.cv} proyek="#rak" />
<CeritaKerja />
{#if imersif}
	<RakGulir />
{:else}
	<Rak />
{/if}
<Klien mode={modeKini()} />
<Kontak situs={data.situs} />
