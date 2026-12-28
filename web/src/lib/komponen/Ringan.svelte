<script>
	// Beranda mode Ringan, arah B "Work index" (Ringan.jsx dan RinganHidup.jsx di situs lama):
	// siapa, kerja apa, bukti, dan kontak di layar pertama; lalu satu baris per proyek dengan
	// ilustrasi yang mengikuti kursor (thumbnail kecil di HP), klien, dan ajakan penutup.
	// HTML-nya dari server dan tampil tanpa JS; gerak di bawah hanya tambahan.
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { L } from '#lib/lokal.js';
	import { senyum, panahCoret, lingkarCoret } from '#lib/coret.js';
	import { PiWhatsappLogo, PiEnvelopeSimple, PiLinkedinLogo, PiGithubLogo } from '#lib/ikon.js';
	import { JUDUL_V5 } from '../../../../content/cerita-v5.js';
	import { RINGAN } from '../../../../content/ringan.js';
	import { tahunPendek } from '../../../../components/ringan/susun.js';
	import Ikon from './Ikon.svelte';
	import Coret from './Coret.svelte';
	// Sesudah Coret: aturan warna coretan di berkas ini harus menimpa coret.css, seperti di situs lama.
	import '../../../../components/ringan/ringan.css';
	import SalinEmail from './SalinEmail.svelte';
	import { amatiMuncul, ikutiKursor, PADANAN } from './ringan-hidup.js';

	/** @typedef {{ slug: string, ilustrasi?: string | null, judul: { id: string, en: string }, jenis: { id: string, en: string } | null, periode: string }} BarisProyek */
	/**
	 * @type {{ proyek: BarisProyek[], klien: string[], situs: { email: string, whatsapp: string, cv: string, linkedin: string, github: string } }}
	 */
	let { proyek, klien, situs } = $props();

	const PERAN = {
		id: 'Implementation, business analysis, dan delivery. Jakarta.',
		en: 'Implementation, business analysis, and delivery. Jakarta.'
	};

	const sosial = $derived([
		{ href: `https://wa.me/${situs.whatsapp}`, label: 'WhatsApp', ikon: PiWhatsappLogo },
		{ href: `mailto:${situs.email}`, label: 'Email', ikon: PiEnvelopeSimple },
		{ href: situs.linkedin, label: 'LinkedIn', ikon: PiLinkedinLogo },
		{ href: situs.github, label: 'GitHub', ikon: PiGithubLogo }
	]);

	/** @type {HTMLElement} */
	let akar;
	/** @type {HTMLElement} */
	let pratinjau;

	$effect(() => amatiMuncul(akar));
	$effect(() => ikutiKursor(pratinjau, akar.querySelector('.ringan-kerja__daftar')));

	// Tautan dari halaman lain (/#modul-lab, #kontak) menuju seksi Imersif yang tidak ada di
	// susunan Ringan: arahkan ke padanannya.
	$effect(() => {
		const arahkan = () => {
			const id = PADANAN[location.hash];
			if (id) document.getElementById(id)?.scrollIntoView({ block: 'start' });
		};
		arahkan();
		addEventListener('hashchange', arahkan);
		return () => removeEventListener('hashchange', arahkan);
	});
</script>

{#snippet surel()}
	<SalinEmail email={situs.email} label={L(RINGAN.salinLabel)} tersalin={L(RINGAN.salin)} />
{/snippet}

<div class="ringan" bind:this={akar}>
	<section class="ringan-pahlawan wadah">
		<p class="mono ringan-peran">{L(PERAN)}</p>
		<h1 id="ringan-judul" class="ringan-judul">{L(JUDUL_V5.judul)}</h1>
		<p class="ringan-bukti">{L(RINGAN.bukti)}</p>
		<div class="ringan-aksi">
			<a href="#kerja" class="tombol tombol--utama"><span class="gulir-kata"><span data-kata={L(RINGAN.lihatKerja)}>{L(RINGAN.lihatKerja)}</span></span></a>
			{@render surel()}
		</div>
	</section>

	<section id="kerja" class="ringan-kerja wadah" aria-labelledby="ringan-kerja-judul">
		<div class="ringan-kerja__kepala mono" data-muncul>
			<h2 id="ringan-kerja-judul">{L(RINGAN.kerja)}</h2>
			<span aria-hidden="true">{L(RINGAN.jenis)}</span>
			<span aria-hidden="true">{L(RINGAN.tahun)}</span>
		</div>
		<ul class="ringan-kerja__daftar">
			{#each proyek as p, i (p.slug)}
				<li data-muncul style="--i: {i % 6}">
					<a href={localizeHref(`/proyek/${p.slug}`)} class="ringan-baris" data-gambar={p.ilustrasi ?? undefined}>
						{#if p.ilustrasi}
							<img class="ringan-baris__gambar" src={p.ilustrasi} alt="" width="64" height="64" loading="lazy" decoding="async" />
						{/if}
						<span class="ringan-baris__judul">{L(p.judul)}</span>
						<span class="ringan-baris__jenis mono">{L(p.jenis)}</span>
						<span class="ringan-baris__tahun mono">{tahunPendek(p.periode)}</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>

	{#if klien.length > 0}
		<section class="ringan-klien wadah" aria-labelledby="ringan-klien-judul">
			<h2 id="ringan-klien-judul" class="mono ringan-label" data-muncul>{L(RINGAN.dipakai)}</h2>
			<ul class="ringan-klien__daftar" data-muncul style="--i: 1">
				{#each klien as n (n)}<li>{n}</li>{/each}
			</ul>
		</section>
	{/if}

	<section id="kontak-ringan" class="ringan-penutup wadah" aria-labelledby="ringan-penutup-judul">
		<h2 id="ringan-penutup-judul" class="ringan-penutup__judul" data-muncul>
			{L(RINGAN.penutup)}
			<Coret garis={senyum(52, 300)} lebar={52} tinggi={52} class="ringan-senyum" />
		</h2>
		<div class="ringan-ajak" data-muncul style="--i: 1">
			<!-- Panah di kiri catatan, turun ke tombol WhatsApp tepat di bawahnya. -->
			<Coret
				garis={panahCoret({ lebar: 64, tinggi: 50, dari: [0.95, 0.22], ke: [0.62, 0.96], tekuk: 0.35, tunda: 500 })}
				lebar={64}
				tinggi={50}
				class="ringan-ajak__panah"
			/>
			<p class="ringan-ajak__catatan">{L(RINGAN.ajak)}</p>
		</div>
		<div class="ringan-aksi ringan-aksi--penutup" data-muncul style="--i: 2">
			<a href="https://wa.me/{situs.whatsapp}" class="tombol tombol--utama" target="_blank" rel="noopener noreferrer"
				><span class="gulir-kata"><span data-kata={L(RINGAN.wa)}>{L(RINGAN.wa)}</span></span></a
			>
			{@render surel()}
			<a class="mono ringan-tautan" href={situs.cv} download>CV</a>
		</div>
		<!-- Ikon platform dalam lingkar kapur, sebagai ajakan yang ramah. -->
		<ul class="ringan-sosial" data-muncul style="--i: 3">
			{#each sosial as s, i (s.label)}
				<li>
					<a
						href={s.href}
						class="ringan-sosial__tautan"
						target={s.href.startsWith('http') ? '_blank' : undefined}
						rel="noopener noreferrer"
						aria-label={s.label}
						title={s.label}
					>
						<Ikon ikon={s.ikon} />
						<Coret garis={lingkarCoret(i + 1, 700 + i * 180)} kotak="0 0 48 48" class="coret--lingkar" />
					</a>
				</li>
			{/each}
		</ul>
	</section>

	<div bind:this={pratinjau} class="ringan-pratinjau" aria-hidden="true"><img alt="" /></div>
</div>
