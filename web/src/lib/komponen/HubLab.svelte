<script>
	// Hub System Design Lab (HubLab.jsx, ADR 0027): tiap eksperimen satu loker berpelat nomor, tiap
	// halaman satu laci yang bergeser keluar saat disorot.
	import '../../../../components/lab/lab.css';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { L } from '#lib/lokal.js';

	/** @typedef {{ id: string, en: string }} Teks */
	/**
	 * @type {{ teks: { intro: Teks, kembali: Teks, catatanProyek: Teks }, eksperimen: { slug: string, nomor: string, jalur: Teks, judul: Teks, masalah: Teks, halaman: { kunci: string, judul: Teks, ket: Teks, meta: Teks, href: string }[], proyek: { slug: string, katalog: string } | null }[] }}
	 */
	let { teks, eksperimen } = $props();
</script>

<div class="wadah lab">
	<!-- baris tombol seperti /proyek/[slug]; sekaligus memberi ruang untuk pemutar musik di kanan -->
	<p class="lab__kembali"><a href={localizeHref('/#modul-lab')} class="tombol">{L(teks.kembali)}</a></p>
	<header class="lab__kepala">
		<h1 class="lab__judul">System Design Lab</h1>
		<p class="lab__intro">{L(teks.intro)}</p>
	</header>

	<ul class="lab__rak" role="list">
		{#each eksperimen as e (e.slug)}
			<li>
				<article class="loker" aria-labelledby="loker-{e.slug}">
					<p class="loker__pelat mono"><span class="loker__nomor">{e.nomor}</span><span>{L(e.jalur)}</span></p>
					<h2 id="loker-{e.slug}" class="loker__judul">{L(e.judul)}</h2>
					<p class="loker__masalah">{L(e.masalah)}</p>

					<ul class="loker__laci" role="list">
						{#each e.halaman as h (h.kunci)}
							<li>
								<a class="laci" href={h.href}>
									<span class="laci__gagang" aria-hidden="true"></span>
									<span class="laci__judul">{L(h.judul)}</span>
									<span class="laci__ket">{L(h.ket)}</span>
									<span class="laci__meta mono">{L(h.meta)}</span>
								</a>
							</li>
						{/each}
					</ul>

					{#if e.proyek}
						<p class="loker__proyek">
							<a href={localizeHref(`/proyek/${e.proyek.slug}`)} class="loker__tautan">{L(teks.catatanProyek)}</a>
							<span class="mono loker__katalog">{e.proyek.katalog}</span>
						</p>
					{/if}
				</article>
			</li>
		{/each}
	</ul>
</div>
