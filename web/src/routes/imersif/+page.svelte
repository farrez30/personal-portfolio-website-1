<script>
	// Beranda versi Immersive (slice 4, docs/tulis-ulang.md): dunia 3D cerita v5 di belakang hero, babak
	// cerita, dan modul lab, dengan pemutar musik dan petunjuk kapur. Sementara tinggal di route sendiri
	// (/en/imersif) sampai shell dan saklar mode slice 1 ada; sesudah itu beranda memilih susunan
	// Ringan atau Immersive seperti html[data-mode] di situs lama.
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale, localizeHref } from '#lib/paraglide/runtime.js';
	import { JUDUL_V5, PROYEK } from '#lib/imersif/bersama.js';
	import Dunia from '#lib/imersif/Dunia.svelte';
	import Gerbang from '#lib/imersif/Gerbang.svelte';
	import Cerita from '#lib/imersif/Cerita.svelte';
	import ModulLab from '#lib/imersif/ModulLab.svelte';
	import PemutarMusik from '#lib/imersif/PemutarMusik.svelte';
	import Pembuka from '#lib/imersif/Pembuka.svelte';
	import Ikon from '#lib/imersif/Ikon.svelte';

	/** @type {{ data: { cv: string, email: string, whatsapp: string } }} */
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
<main id="isi">
	<Gerbang cv={data.cv} proyek="#modul-lab" {judul} />
	<Cerita {locale} />
	<ModulLab {locale} proyek={PROYEK} />
	<!-- Pengganti sementara untuk Klien dan Contact (slice 1 memporting Contact): jangkar #kontak yang
	     dituju hero dan modul lab, dan ruang gulir sesudah modul lab supaya dunia memudar seperti di situs lama. -->
	<section id="kontak" class="wadah kontak-sementara" aria-labelledby="kontak-judul">
		<h2 id="kontak-judul">{m.kontak_judul()}</h2>
		<p>{m.kontak_teks()}</p>
		<p class="kontak-sementara__jalur">
			<a class="tombol tombol--utama" href="mailto:{data.email}">{m.kontak_email()}</a>
			<a class="tombol" href="https://wa.me/{data.whatsapp}" target="_blank" rel="noopener noreferrer">{m.kontak_whatsapp()}</a>
		</p>
	</section>
	<div class="wadah arsip-cd">
		<a href={localizeHref('/arsip/cd')} class="arsip-cd__kartu">
			<img src="/assets/cerita/rilis.webp" alt="" width="1376" height="774" loading="lazy" decoding="async" class="arsip-cd__gambar" />
			<span class="arsip-cd__teks">
				<span class="mono arsip-cd__label"><Ikon nama="piringan" /> {ARSIP.label[locale]}</span>
				<span class="arsip-cd__judul">{ARSIP.judul[locale]}</span>
				<span class="arsip-cd__sub">{ARSIP.sub[locale]}</span>
			</span>
			<Ikon nama="panahKanan" class="arsip-cd__panah" />
		</a>
	</div>
</main>
<PemutarMusik {locale} mode="imersif" />
<Pembuka {locale} jalur="/" mode="imersif" />

<style>
	.kontak-sementara {
		min-height: 100svh;
		display: grid;
		align-content: center;
		gap: 1rem;
	}
	.kontak-sementara__jalur {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
</style>
