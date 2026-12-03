<script>
	// Port CeritaV5.jsx + KartuBabak.jsx: seksi HTML cerita v5, satu babak satu <li class="bab bab--<id>">,
	// jadi naskah kamera (components/stasiun/naskah.js) bisa menautkan anchornya. Selama `aktif` (mode
	// Imersif), pengendali kartu (kartu.js) memberi tiap babak data-kartu (diam, siap, aktif, keluar),
	// data-varian, dan data-arah, lalu kartu.css yang menggerakkannya. Kartu baru menunggu selama kamera
	// menjalani rantai anchor (ADR 0059). Tanpa JS semua kartu tampil seperti HTML biasa.
	import '../../../../components/cerita/cerita.css';
	import '../../../../components/stasiun/kartu.css';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { BABAK_V5, JUDUL_V5, pemicuAnchorV5, buatPengendali, kendaliLab } from './bersama.js';
	import ZoomGlobe from './ZoomGlobe.svelte';

	/** @type {{ locale: 'id' | 'en', aktif?: boolean }} */
	let { locale, aktif = true } = $props();

	// Tinggi babak dalam layar saat dunia tampil; ruang server dan kebiasaan sedikit lebih panjang.
	/** @type {Record<string, number>} */
	const BOBOT = { data: 1.5, kebiasaan: 1.5 };
	const n = String(BABAK_V5.length).padStart(2, '0');

	/** @type {HTMLElement} */
	let akar;

	$effect(() => {
		if (!aktif) return;
		const babak = /** @type {HTMLElement[]} */ ([...akar.querySelectorAll('.bab')]);
		const kurangiGerak = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const p = buatPengendali({ jumlah: babak.length, kurangiGerak });
		/** @type {any[]} */
		let titik = [];
		/** @type {ReturnType<typeof setTimeout> | undefined} */
		let timer;

		/** @param {string} sel */
		const ukurSeksi = (sel) => {
			const el = document.querySelector(sel);
			if (!el) return null;
			const r = el.getBoundingClientRect();
			return { atas: r.top + scrollY, tinggi: r.height };
		};
		/** @param {{i: number, varian: string, arah: string, fase: string}[]} perubahan */
		const pasang = (perubahan) => {
			for (const c of perubahan) {
				const li = babak[c.i];
				li.dataset.varian = c.varian;
				li.dataset.arah = c.arah;
				if (c.fase === 'masuk') {
					// Pose awal varian dipasang tanpa transisi dulu, baru dilepas ke keadaan aktif.
					li.dataset.kartu = 'siap';
					void li.offsetWidth;
				}
				li.dataset.kartu = c.fase === 'masuk' ? 'aktif' : 'keluar';
			}
			akar.dataset.kartuAktif = String(p.aktif);
		};
		const langkah = () => {
			clearTimeout(timer);
			if (!titik.length) return;
			const r = p.langkah(scrollY, innerHeight, titik, performance.now(), kendaliLab.get().rantai);
			pasang(r.perubahan);
			if (r.tunggu != null) timer = setTimeout(langkah, r.tunggu + 4);
		};
		const ukurUlang = () => {
			titik = pemicuAnchorV5(ukurSeksi);
			langkah();
		};

		akar.style.setProperty('--kartu-keluar', '200ms');
		akar.style.setProperty('--kartu-masuk', '600ms');
		babak.forEach((li) => (li.dataset.kartu = 'diam'));
		const ro = new ResizeObserver(ukurUlang);
		ro.observe(document.body);
		addEventListener('scroll', langkah, { passive: true });
		const lepasKendali = kendaliLab.dengar(langkah);
		ukurUlang();

		return () => {
			clearTimeout(timer);
			ro.disconnect();
			removeEventListener('scroll', langkah);
			lepasKendali();
			babak.forEach((li) => {
				delete li.dataset.kartu;
				delete li.dataset.varian;
				delete li.dataset.arah;
			});
			delete akar.dataset.kartuAktif;
		};
	});
</script>

<section bind:this={akar} id="cerita" class="cerita-kerja" aria-labelledby="cerita-v5-judul">
	<h2 id="cerita-v5-judul" class="sr-only">{JUDUL_V5.sub[locale]}</h2>
	<ol class="cerita-kerja__daftar" style="list-style: none; padding: 0">
		{#each BABAK_V5 as b, i (b.id)}
			<li class="bab bab--{b.id}" aria-labelledby="bab-{b.id}" data-babak={b.id} style:--bobot={BOBOT[b.id] ?? 1.3}>
				<!-- Zona kosong untuk memutar globe (seret.js): di bawah teks, hanya aktif di mode imersif. -->
				{#if b.id === 'penutup'}
					<div class="bab__seret"></div>
					<ZoomGlobe {locale} />
				{/if}
				<div class="wadah bab__isi">
					<div class="bab__teks">
						<!-- Kartu pembuka babak besar (Buat, Sambungkan, Jaga) di meja pertama tiap babak. -->
						{#if b.bab}
							<div class="bab__babak">
								<p class="bab__babak-kata">{b.bab.kata[locale]}</p>
								<p class="bab__babak-garis">{b.bab.garis[locale]}</p>
							</div>
						{/if}
						<p class="mono bab__nomor">
							{b.label[locale]} <span aria-hidden="true">{String(i + 1).padStart(2, '0')} / {n}</span>
						</p>
						<h3 id="bab-{b.id}" class="bab__judul">{b.judul[locale]}</h3>
						<p class="bab__teks-isi">{b.isi[locale]}</p>
						{#if b.bisa}
							<p class="mono bab__bisa">{locale === 'en' ? 'Can also be built' : 'Bisa dibuat juga'}: {b.bisa[locale]}</p>
						{/if}
						{#if b.segera}
							<p class="mono bab__bisa">{locale === 'en' ? 'Coming soon' : 'Segera'}: {b.segera[locale]}</p>
						{/if}
						{#if b.bukti}
							<p class="bab__bukti">
								<a href={localizeHref(`/proyek/${b.bukti}`)}>{locale === 'en' ? 'See the project' : 'Lihat proyeknya'}</a>
							</p>
						{/if}
					</div>
				</div>
			</li>
		{/each}
	</ol>
</section>
