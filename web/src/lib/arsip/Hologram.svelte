<script module>
	// Layar hologram yang naik dari sumur pemutar. Play menyalakan proyeksi, Pause membekukannya,
	// Keluarkan mematikannya. Layarnya melayang: sedikit miring mengikuti kursor dan naik turun
	// pelan, dengan bingkai monitor sci-fi retro. Situs proyek tampil langsung hanya di
	// farrez.vercel.app (app-nya hanya mengizinkan domain itu membingkai); di tempat lain memakai
	// tangkapan layar.

	// Derau "semut" layar tabung: satu tekstur 256 px dibuat sekali, lalu digeser lompat-lompat
	// oleh CSS supaya terlihat hidup tanpa menggambar ulang tiap bingkai.
	/** @type {string | null} */
	let semut = null;
	function teksturSemut() {
		if (semut || typeof document === 'undefined') return semut;
		const c = document.createElement('canvas');
		c.width = c.height = 256;
		const g = c.getContext('2d');
		if (!g) return null;
		const d = g.createImageData(256, 256);
		for (let i = 0; i < d.data.length; i += 4) {
			const v = (Math.random() * 256) | 0;
			d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
			d.data[i + 3] = 255;
		}
		g.putImageData(d, 0, 0);
		semut = `url(${c.toDataURL('image/png')})`;
		return semut;
	}
</script>

<script>
	import '../../../../components/imersif/panggung.css';
	import { untrack } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { L } from '#lib/lokal.js';
	import Ikon from '#lib/komponen/Ikon.svelte';
	import * as IKON from '#lib/ikon.js';
	import { PiArrowUpRightBold, PiDeviceMobileBold, PiPauseFill, PiPlayFill, PiSpeakerHighBold, PiSpeakerSlashBold } from '#lib/ikon.js';
	import { DOMAIN_TANAM, jedaJaring, pilihLayar, potonganOrbit } from './layar.js';

	// Ikon yang belum dihasilkan web/scripts/ikon.mjs dibaca lewat nama, bukan impor bernama: impor
	// bernama yang tidak ada mematahkan build, sedangkan di sini tombolnya tetap jalan tanpa ikon.
	/** @param {string} k */
	const ikonDari = (k) => /** @type {any} */ (IKON)[k] ?? null;
	const PiDesktopBold = ikonDari('PiDesktopBold');
	const PiArrowsOutSimpleBold = ikonDari('PiArrowsOutSimpleBold');
	const PiArrowsInSimpleBold = ikonDari('PiArrowsInSimpleBold');
	const PiGlobeBold = ikonDari('PiGlobeBold');

	/**
	 * @type {{
	 *   p: any,
	 *   sumur: { x: number, y: number, w: number } | null | undefined,
	 *   jalan: boolean,
	 *   keluar?: boolean,
	 *   onPutar?: () => void,
	 *   onPanel?: (el: HTMLElement | null) => void
	 * }}
	 */
	let { p, sumur, jalan, keluar = false, onPutar, onPanel } = $props();

	/** @type {'desktop' | 'hp'} */
	let perangkat = $state('desktop');
	let besar = $state(false);
	let bolehTanam = $state(false);
	let pakaiSitus = $state(false);
	let bisu = $state(false);
	let main = $state(false);
	/** @type {string | null} */
	let siapIsi = $state(null);
	let kilas = $state(false);
	let semutUrl = $state('none');
	/** @type {HTMLVideoElement | null} */
	let video = $state(null);
	/** @type {HTMLElement | null} */
	let panel = $state(null);

	// Domain dan tekstur derau hanya ada di peramban; di server layar jatuh ke tangkapan layar.
	$effect(() => {
		bolehTanam = location.hostname === DOMAIN_TANAM;
		semutUrl = teksturSemut() ?? 'none';
	});

	const layar = $derived(pilihLayar({ p, perangkat, lokal: getLocale(), bolehTanam, pakaiSitus }));
	const { explainer, bisaLangsung, langsung, gambar, demo, narasi, isi, tautanKeluar } = $derived(layar);
	const muat = $derived(siapIsi !== isi);
	const potongan = $derived(potonganOrbit(p));
	const bersuara = $derived(narasi && main && !bisu);

	/** @param {string} kunci @param {number} [jeda] */
	const selesai = (kunci, jeda = 700) => setTimeout(() => (siapIsi = kunci), jeda);

	// Klip ikut Play dan Pause pemutar. Klip demo bisu dan tidak diputar sendiri bila gerak
	// dikurangi; explainer bersuara diputar karena pengunjung sendiri yang menekan Play.
	// Pemicu: jalan, keluar, demo, narasi, bisu, dan elemen videonya.
	$effect(() => {
		const v = video;
		const mauJalan = jalan && !keluar;
		const adaNarasi = narasi;
		const kiri = bisu;
		void demo;
		if (!v) return;
		untrack(() => {
			v.muted = !adaNarasi || kiri;
			if (mauJalan && (adaNarasi || !matchMedia('(prefers-reduced-motion: reduce)').matches)) {
				// Peramban menolak suara tanpa gestur: putar bisu dan biarkan pengunjung menyalakannya.
				v.play().catch(() => {
					if (!adaNarasi || v.muted) return;
					v.muted = true;
					bisu = true;
					v.play().catch(() => {});
				});
			} else v.pause();
		});
	});

	// Selama explainer bersuara, musik latar dijeda dan lanjut lagi sesudahnya.
	$effect(() => {
		if (!bersuara) return;
		window.dispatchEvent(new CustomEvent('musik:redam', { detail: { redam: true } }));
		return () => window.dispatchEvent(new CustomEvent('musik:redam', { detail: { redam: false } }));
	});

	// Layar memuat ala terminal retro sampai isi yang sedang tampil selesai dimuat. Jaring
	// pengaman: gambar gagal, situs menolak dibingkai tanpa memicu load, atau event load yang
	// terlewat tidak boleh membuat layar memuat selamanya. Pemicunya hanya isi yang tampil.
	$effect(() => {
		const k = isi;
		const t = selesai(k, jedaJaring(k));
		return () => clearTimeout(t);
	});

	// Saat Play ditekan, ikon putar berkedip sebentar di layar sebelum isinya kembali normal.
	let jalanLalu = untrack(() => jalan);
	$effect(() => {
		const j = jalan;
		if (j && !jalanLalu) {
			kilas = true;
			const t = setTimeout(() => (kilas = false), 700);
			jalanLalu = j;
			return () => {
				clearTimeout(t);
				kilas = false;
			};
		}
		jalanLalu = j;
	});

	// Panel diserahkan ke adegan 3D supaya sorot proyektor berakhir tepat di tepinya.
	$effect(() => {
		const el = panel;
		if (!el) return;
		untrack(() => onPanel?.(el));
		return () => untrack(() => onPanel?.(null));
	});

	// Miring mengikuti kursor dan naik turun pelan; dimatikan bila gerak dikurangi.
	$effect(() => {
		const el = panel;
		if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		let tx = 0;
		let ty = 0;
		let rx = 0;
		let ry = 0;
		let raf = 0;
		/** @param {PointerEvent} e */
		const gerak = (e) => {
			tx = (e.clientY / innerHeight - 0.5) * -8;
			ty = (e.clientX / innerWidth - 0.5) * 10;
		};
		/** @param {number} now */
		const langkah = (now) => {
			rx += (tx - rx) * 0.08;
			ry += (ty - ry) * 0.08;
			const bob = Math.sin(now / 900) * 6;
			el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
			el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
			el.style.setProperty('--bob', `${bob.toFixed(2)}px`);
			raf = requestAnimationFrame(langkah);
		};
		addEventListener('pointermove', gerak);
		raf = requestAnimationFrame(langkah);
		return () => {
			removeEventListener('pointermove', gerak);
			cancelAnimationFrame(raf);
		};
	});
</script>

{#if sumur}
	<div
		class="holo {jalan && !keluar ? 'holo--nyala' : 'holo--beku'} {besar ? 'holo--besar' : ''} {keluar ? 'holo--keluar' : ''}"
		data-perangkat={perangkat}
		style="--sx: {sumur.x * 100}%; --sy: {sumur.y * 100}%; --syf: {sumur.y}; --sw: {sumur.w * 100}%; --semut: {semutUrl}"
	>
		<div class="holo__orbit" aria-hidden="true">
			{#each potongan as { kunci, nama, ikon }, i (kunci)}
				<span class="holo__keping mono" style="--i: {i}; --n: {potongan.length}"><Ikon {ikon} /> {L(nama)}</span>
			{/each}
		</div>
		<div class="holo__panel" bind:this={panel}>
			<div class="holo__bingkai">
				<div class="holo__kepala mono" aria-hidden="true">
					<span>{p.katalog}</span>
					<span>{L(p.judul).toUpperCase()}</span>
					<span class="holo__status">{jalan ? 'LIVE' : 'PAUSE'}</span>
				</div>
				<button
					type="button"
					class="holo__ukuran"
					onclick={() => (besar = !besar)}
					aria-pressed={besar}
					aria-label={besar ? m.panggung_layar_perkecil() : m.panggung_layar_perbesar()}
					title={besar ? m.panggung_layar_perkecil() : m.panggung_layar_perbesar()}
				>
					{#if besar ? PiArrowsInSimpleBold : PiArrowsOutSimpleBold}<Ikon ikon={besar ? PiArrowsInSimpleBold : PiArrowsOutSimpleBold} />{/if}
				</button>
				<div class="holo__layar">
					{#if langsung}
						{#key perangkat}
							<iframe
								src={p.tautan.situs}
								title={L(p.judul)}
								loading="lazy"
								referrerpolicy="strict-origin-when-cross-origin"
								sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
								onload={() => selesai(isi, 0)}
							></iframe>
						{/key}
					{:else if demo}
						{#key demo}
							<!-- svelte-ignore a11y_media_has_caption -->
							<video
								bind:this={video}
								src={demo}
								poster={gambar ?? undefined}
								class={narasi ? 'holo__explainer' : undefined}
								muted
								loop={!narasi}
								playsinline
								preload="metadata"
								aria-label={L(p.judul)}
								onplay={() => (main = true)}
								onpause={() => (main = false)}
								onended={() => (main = false)}
								onloadeddata={() => selesai(isi)}
								onerror={() => selesai(isi, 0)}
							></video>
						{/key}
					{:else if gambar}
						{#key gambar}
							<img src={gambar} alt="" onload={() => selesai(isi)} onerror={() => selesai(isi, 0)} />
						{/key}
					{:else}
						<div class="holo__kosong" style="background: {p.warna}">
							<span class="mono">{p.katalog}</span>
							<span>{L(p.judul)}</span>
						</div>
					{/if}
					<span class="holo__semut" aria-hidden="true"></span>
					{#if !jalan && !muat}
						<button type="button" class="holo__jeda" onclick={() => onPutar?.()} aria-label={m.panggung_layar_lanjutkan()}>
							<Ikon ikon={PiPauseFill} />
							<span class="mono">{m.panggung_layar_dijeda()}</span>
						</button>
					{/if}
					{#if kilas}
						<div class="holo__kilas" aria-hidden="true">
							<Ikon ikon={PiPlayFill} />
						</div>
					{/if}
					{#if muat}
						<div class="holo__muat mono" role="status">
							<span>{p.katalog} // {m.panggung_layar_memuat()}</span>
							<span class="holo__bilah" aria-hidden="true">
								{#each Array(16) as _, i (i)}
									<i style="--i: {i}"></i>
								{/each}
							</span>
						</div>
					{/if}
				</div>
				<div class="holo__alat" role="toolbar" aria-label={m.panggung_layar_tampilan()}>
					<button type="button" aria-pressed={perangkat === 'desktop'} onclick={() => (perangkat = 'desktop')}>
						{#if PiDesktopBold}<Ikon ikon={PiDesktopBold} />{/if} {m.panggung_layar_desktop()}
					</button>
					<button type="button" aria-pressed={perangkat === 'hp'} onclick={() => (perangkat = 'hp')}>
						<Ikon ikon={PiDeviceMobileBold} /> {m.panggung_layar_hp()}
					</button>
					{#if narasi}
						<button type="button" aria-pressed={bisu} onclick={() => (bisu = !bisu)}>
							<Ikon ikon={bisu ? PiSpeakerSlashBold : PiSpeakerHighBold} />
							{bisu ? m.panggung_layar_bunyikan() : m.panggung_layar_bisukan()}
						</button>
					{/if}
					{#if bisaLangsung && explainer}
						<button type="button" aria-pressed={pakaiSitus} onclick={() => (pakaiSitus = !pakaiSitus)}>
							{#if PiGlobeBold}<Ikon ikon={PiGlobeBold} />{/if} {m.panggung_layar_situsLangsung()}
						</button>
					{/if}
					{#if tautanKeluar}
						<a href={tautanKeluar} target="_blank" rel="noopener noreferrer">
							{p.tautan.situs ? m.panggung_layar_bukaTab() : m.panggung_layar_caseStudy()}
							<Ikon ikon={PiArrowUpRightBold} />
						</a>
					{/if}
				</div>
			</div>
		</div>
	</div>
{/if}
