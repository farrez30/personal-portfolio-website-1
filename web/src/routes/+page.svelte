<script>
	// Beranda versi Ringan (app/[locale]/page.jsx). Cerita Imersif dan dunia 3D menyusul di slice 4;
	// sampai itu, beranda baru selalu memakai susunan Ringan.
	import { m } from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { L } from '#lib/lokal.js';
	import { PiArrowRightBold, PiVinylRecordBold } from '#lib/ikon.js';
	import Ikon from '#lib/komponen/Ikon.svelte';
	import Kepala from '#lib/komponen/Kepala.svelte';
	import Ringan from '#lib/komponen/Ringan.svelte';
	import './arsip-cd.css';

	/** @type {{ data: import('./$types').PageServerData }} */
	let { data } = $props();

	const ARSIP = {
		label: { id: 'Versi lama', en: 'Previous version' },
		judul: { id: 'Rak CD', en: 'The CD rack' },
		sub: { id: 'Toko musik 3D, sepuluh bab, tiga belas album di rak.', en: 'A 3D record shop, ten chapters, thirteen albums on the rack.' }
	};
</script>

<Kepala judul={m.meta_title()} deskripsi={m.meta_description()} />

<Ringan proyek={data.proyek} klien={data.klien} situs={data.situs} />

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
