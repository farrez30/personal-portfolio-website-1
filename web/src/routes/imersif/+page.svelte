<script>
	// Beranda versi Immersive (slice 4, docs/tulis-ulang.md): dunia 3D cerita v5 di belakang hero, babak
	// cerita, dan modul lab, dengan pemutar musik dan petunjuk kapur. Sementara tinggal di route sendiri
	// (/en/imersif) sampai saklar mode ada di Bilah; sesudah itu beranda memilih susunan Ringan atau
	// Immersive seperti html[data-mode] di situs lama. <main id="isi"> datang dari layout.
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale, localizeHref } from '#lib/paraglide/runtime.js';
	import { JUDUL_V5, PROYEK } from '#lib/imersif/bersama.js';
	import Dunia from '#lib/imersif/Dunia.svelte';
	import Gerbang from '#lib/imersif/Gerbang.svelte';
	import Cerita from '#lib/imersif/Cerita.svelte';
	import ModulLab from '#lib/imersif/ModulLab.svelte';
	import PemutarMusik from '#lib/imersif/PemutarMusik.svelte';
	import Pembuka from '#lib/imersif/Pembuka.svelte';
	import Ikon from '#lib/komponen/Ikon.svelte';
	import { PiArrowRightBold, PiVinylRecordBold } from '#lib/ikon.js';
	import Kontak from '#lib/komponen/Kontak.svelte';

	/** @type {{ data: { situs: { email: string, whatsapp: string, cv: string, linkedin: string, github: string } } }} */
	let { data } = $props();

	const locale = /** @type {'id' | 'en'} */ (getLocale());
	const judul = { b: JUDUL_V5.judul[locale], sorot: JUDUL_V5.sorot[locale], sub: JUDUL_V5.sub[locale] };
	const ARSIP = {
		label: { id: 'Versi lama', en: 'Previous version' },
		judul: { id: 'Rak CD', en: 'The CD rack' },
		sub: { id: 'Toko musik 3D, sepuluh bab, tiga belas album di rak.', en: 'A 3D record shop, ten chapters, thirteen albums on the rack.' }
	};

	// Sama dengan skrip TiraiDunia di situs lama, untuk halaman ini saja: data-mode dan data-gerak
	// dipasang sebelum gambar pertama, supaya hero langsung setinggi versi bergerak (gerbang.css).
	const praGambar =
		'<script>(function(){var h=document.documentElement;h.setAttribute("data-mode","imersif");try{if(!matchMedia("(prefers-reduced-motion: reduce)").matches)h.setAttribute("data-gerak","1")}catch(e){}})();</' +
		'script>';
	$effect(() => {
		const h = document.documentElement;
		h.dataset.mode = 'imersif';
		if (!matchMedia('(prefers-reduced-motion: reduce)').matches) h.dataset.gerak = '1';
		return () => {
			delete h.dataset.mode;
			delete h.dataset.gerak;
		};
	});
</script>

<svelte:head>
	<title>{m.meta_title()}</title>
	<meta name="description" content={m.meta_description()} />
	{@html praGambar}
</svelte:head>

<Dunia proyek={PROYEK} />
<Gerbang cv={data.situs.cv} proyek="#modul-lab" {judul} />
<Cerita {locale} />
<ModulLab {locale} proyek={PROYEK} />
<!-- Klien belum diporting (slice 1 tidak memportingnya; tindak lanjut slice 4). -->
<Kontak situs={data.situs} />
<div class="wadah arsip-cd">
	<a href={localizeHref('/arsip/cd')} class="arsip-cd__kartu">
		<img src="/assets/cerita/rilis.webp" alt="" width="1376" height="774" loading="lazy" decoding="async" class="arsip-cd__gambar" />
		<span class="arsip-cd__teks">
			<span class="mono arsip-cd__label"><Ikon ikon={PiVinylRecordBold} /> {ARSIP.label[locale]}</span>
			<span class="arsip-cd__judul">{ARSIP.judul[locale]}</span>
			<span class="arsip-cd__sub">{ARSIP.sub[locale]}</span>
		</span>
		<Ikon ikon={PiArrowRightBold} class="arsip-cd__panah" />
	</a>
</div>
<PemutarMusik {locale} mode="imersif" />
<Pembuka {locale} jalur="/" mode="imersif" />

