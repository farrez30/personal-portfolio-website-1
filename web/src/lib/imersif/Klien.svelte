<script>
	// Port Klien.jsx: seksi klien dan partner. Cakram cetak tiap klien di cincin yang mekar dari tumpukan
	// lalu berputar satu putaran selama seksi dipin (bentuknya fungsi murni di components/klien/cincin.js).
	// Mode Ringan, layar sempit, dan gerak dikurangi memakai barisan cakram biasa.
	import '../../../../components/klien/klien.css';
	import { untrack } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { PiArrowUpRightBold, PiCaretLeftBold, PiCaretRightBold, PiHandSwipeLeftBold, PiXBold } from '#lib/ikon.js';
	import Ikon from '#lib/komponen/Ikon.svelte';
	import { KELOMPOK, klienKelompok, cakramDepan, kemajuanSeksi, bentukCincin } from './bersama.js';

	/** @type {{ mode: 'imersif' | 'ringan' | null }} */
	let { mode } = $props();

	const lokal = getLocale();
	/** @param {any} x */
	const bahasa = (x) => x[lokal] ?? x.id;
	/** @param {string} k @param {any} [arg] */
	const t = (k, arg) => /** @type {any} */ (m)[`klien_${k.replaceAll('-', '_')}`]?.(arg) ?? k;

	let kelompok = $state('coderoach');
	/** @type {any} */
	let dibuka = $state(null);
	let cincin = $state(false);
	const daftar = $derived(klienKelompok(kelompok));
	const induk = $derived(KELOMPOK.find((/** @type {any} */ k) => k.slug === kelompok));
	/** @param {string} slug */
	const album = (slug) => (mode === 'imersif' ? `#/${slug}/buka` : `/${lokal}/proyek/${slug}`);

	// Cincin hanya di mode Imersif, layar cukup lebar, dan tanpa gerak dikurangi.
	$effect(() => {
		if (mode !== 'imersif') {
			cincin = false;
			return;
		}
		const mq = matchMedia('(prefers-reduced-motion: reduce)');
		const lebar = matchMedia('(min-width: 60rem)');
		const cek = () => (cincin = !mq.matches && lebar.matches);
		cek();
		mq.addEventListener('change', cek);
		lebar.addEventListener('change', cek);
		return () => {
			mq.removeEventListener('change', cek);
			lebar.removeEventListener('change', cek);
		};
	});

	// --- Barisan (HP, Ringan, gerak dikurangi) dengan petunjuk geser: saat barisan pertama kali terlihat
	// di layar sentuh, barisan menyenggol ke kiri sekali dan chip singkat muncul (pilihan Farrez 19 Nov).
	/** @type {HTMLUListElement | undefined} */
	let baris = $state();
	let lebih = $state(false);
	let chip = $state(false);
	let posisi = $state(0);
	$effect(() => {
		const el = baris;
		const n = daftar.length;
		if (!el) return;
		const ukur = () => (lebih = el.scrollWidth > el.clientWidth + 4);
		ukur();
		const ro = new ResizeObserver(ukur);
		ro.observe(el);
		const gulir = () => {
			const jarak = el.scrollWidth - el.clientWidth;
			posisi = jarak > 0 ? Math.round((el.scrollLeft / jarak) * (n - 1)) : 0;
			if (el.scrollLeft > 8) chip = false;
		};
		el.addEventListener('scroll', gulir, { passive: true });
		/** @type {ReturnType<typeof setTimeout> | undefined} */
		let waktu;
		const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const sentuh = matchMedia('(pointer: coarse)').matches;
		const io = new IntersectionObserver(
			([e]) => {
				if (!e.isIntersecting || el.scrollWidth <= el.clientWidth + 4) return;
				io.disconnect();
				if (!sentuh) return;
				chip = true;
				waktu = setTimeout(() => (chip = false), 3000);
				if (!tenang)
					el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-56px)' }, { transform: 'translateX(0)' }], {
						duration: 1100,
						easing: 'ease-in-out',
						delay: 250
					});
			},
			{ threshold: 0.6 }
		);
		io.observe(el);
		return () => {
			ro.disconnect();
			io.disconnect();
			clearTimeout(waktu);
			el.removeEventListener('scroll', gulir);
		};
	});

	// --- Cincin (Imersif, layar lebar).
	/** @type {HTMLElement | undefined} */
	let seksi = $state();
	/** @type {HTMLElement | undefined} */
	let panggung = $state();
	/** @type {HTMLElement[]} */
	const cakram = [];
	let geser = 0; // putaran tambahan dari seretan, tombol, atau ganti tab (0..1 = satu putaran)
	/** @type {{ x: number, awal: number, gerak: boolean, id: number } | null} */
	let tarik = null;
	let depan = $state(0);
	let baruSeret = false;

	const kemajuan = () => kemajuanSeksi(/** @type {HTMLElement} */ (seksi).getBoundingClientRect(), innerHeight);
	// untrack: dipanggil dari effect, dan membaca `depan`; tanpa ini effect ganti tab ikut jalan ulang
	// tiap cakram depan berganti dan memutar cincin kembali ke cakram pertama.
	const gambar = () => untrack(gambarSekarang);
	const gambarSekarang = () => {
		if (!seksi || !panggung) return;
		const n = daftar.length;
		const bentuk = bentukCincin(kemajuan(), n, geser, panggung.clientWidth * 0.4);
		bentuk.cakram.forEach((/** @type {any} */ b, /** @type {number} */ i) => {
			const d = cakram[i];
			if (!d) return;
			d.style.transform = `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, 0) scale(${b.skala.toFixed(3)})`;
			d.style.opacity = b.terang.toFixed(3);
			d.style.zIndex = String(b.lapis);
			d.dataset.depan = String(i === bentuk.depan);
		});
		if (depan !== bentuk.depan) depan = bentuk.depan;
	};
	$effect(() => {
		if (!cincin || !seksi) return;
		void daftar;
		let jalan = 0;
		const minta = () => {
			if (!jalan) jalan = requestAnimationFrame(() => ((jalan = 0), gambar()));
		};
		gambar();
		addEventListener('scroll', minta, { passive: true });
		addEventListener('resize', minta);
		return () => {
			cancelAnimationFrame(jalan);
			removeEventListener('scroll', minta);
			removeEventListener('resize', minta);
		};
	});
	// Ganti tab: putaran dimulai lagi dari cakram pertama kelompok baru.
	$effect(() => {
		void kelompok;
		if (!cincin || !seksi) return;
		const n = daftar.length;
		untrack(() => {
			geser = -bentukCincin(kemajuan(), n, 0, 1).putaran;
			gambar();
		});
	});
	const bentukDasar = () => bentukCincin(kemajuan(), daftar.length, 0, 1).putaran;
	/** @param {number} i */
	const putarKe = (i) => {
		geser = i / daftar.length - bentukDasar();
		gambar();
	};
	/** @param {PointerEvent} e */
	const tekan = (e) => {
		if (e.button !== 0) return;
		tarik = { x: e.clientX, awal: geser, gerak: false, id: e.pointerId };
	};
	/** @param {PointerEvent} e */
	const seret = (e) => {
		if (!tarik || !panggung) return;
		const dx = e.clientX - tarik.x;
		if (!tarik.gerak && Math.abs(dx) > 6) {
			tarik.gerak = true;
			panggung.setPointerCapture?.(tarik.id);
		}
		geser = tarik.awal - dx / (panggung.clientWidth * 1.6);
		gambar();
	};
	const lepas = () => {
		const tr = tarik;
		tarik = null;
		if (!tr?.gerak) return;
		// Klik yang menyusul seretan bukan pilihan cakram.
		baruSeret = true;
		setTimeout(() => (baruSeret = false), 0);
		putarKe(cakramDepan(360 * (geser + bentukDasar()), daftar.length));
	};
	const sorot = $derived(daftar[depan] ?? daftar[0]);

	// --- Detail: dialog bawaan, dibuka dan ditutup mengikuti `dibuka`.
	/** @type {HTMLDialogElement} */
	let dialog;
	$effect(() => {
		if (dibuka && !dialog.open) dialog.showModal();
		if (!dibuka && dialog.open) dialog.close();
	});
	const isiDetail = $derived(dibuka ? (dibuka.anak ?? [dibuka]) : []);
	/** @param {HTMLElement} el @param {number} i */
	const simpanCakram = (el, i) => {
		cakram[i] = el;
	};
</script>

{#snippet kepala()}
	<header class="klien__kepala">
		<p class="mono klien__label">{m.klien_label()}</p>
		<h2 id="klien-judul" class="klien__judul">{m.klien_judul()}</h2>
		<p class="klien__pengantar">{m.klien_pengantar()}</p>
		<div class="klien__tab" role="tablist" aria-label={m.klien_label()}>
			{#each KELOMPOK as k (k.slug)}
				<button
					type="button"
					role="tab"
					id="klien-tab-{k.slug}"
					aria-controls="klien-panel"
					aria-selected={k.slug === kelompok}
					class="mono"
					onclick={() => (kelompok = k.slug)}>{t(`tab_${k.slug}`)}</button
				>
			{/each}
		</div>
	</header>
{/snippet}

{#snippet chipJenis(/** @type {string[]} */ jenis)}
	<ul class="klien__chip">
		{#each jenis as j (j)}<li class="mono">{t(`jenis_${j}`)}</li>{/each}
	</ul>
{/snippet}

<!-- Muka cakram; box set memperlihatkan cakram anaknya menyembul di belakang. -->
{#snippet muka(/** @type {any} */ item, besar = false)}
	<span class="muka {besar ? 'muka--besar' : ''}">
		{#each item.anak ?? [] as a, i (a.slug)}
			<img class="muka__anak muka__anak--{i}" src={a.cakram} alt="" loading="lazy" decoding="async" draggable="false" />
		{/each}
		<img
			class="muka__utama"
			src={item.cakram}
			alt=""
			loading="lazy"
			decoding="async"
			draggable="false"
			onload={(e) => (/** @type {HTMLElement} */ (e.currentTarget).dataset.muat = 'selesai')}
		/>
	</span>
{/snippet}

<section id="klien" data-dunia="kasir" class="klien {cincin ? 'klien--cincin' : 'klien--daftar'}" aria-labelledby="klien-judul">
	{#if cincin}
		<div bind:this={seksi} class="klien__gulir">
			<div class="klien__lekat">
				<div class="wadah klien__isi">
					<div class="klien__kiri">
						{@render kepala()}
						{#if sorot}
							<div class="klien__sorot">
								<p class="klien__nama klien__nama--besar">{sorot.nama}</p>
								<p class="mono klien__industri">
									{bahasa(sorot.industri)}{sorot.anak ? `. ${m.klien_set({ n: sorot.anak.length })}` : ''}
								</p>
								{@render chipJenis(sorot.jenis)}
								<div class="klien__aksi">
									<button type="button" class="tombol tombol--utama" aria-label={m.klien_buka({ nama: sorot.nama })} onclick={() => (dibuka = sorot)}>{m.klien_detail()}</button>
									<button type="button" class="klien__panah" aria-label={m.klien_sebelumnya()} onclick={() => putarKe((depan - 1 + daftar.length) % daftar.length)}>
										<Ikon ikon={PiCaretLeftBold} />
									</button>
									<button type="button" class="klien__panah" aria-label={m.klien_berikutnya()} onclick={() => putarKe((depan + 1) % daftar.length)}>
										<Ikon ikon={PiCaretRightBold} />
									</button>
								</div>
							</div>
						{/if}
					</div>
					<div
						bind:this={panggung}
						id="klien-panel"
						class="klien__panggung"
						role="tabpanel"
						tabindex="-1"
						aria-labelledby="klien-tab-{kelompok}"
						onpointerdown={tekan}
						onpointermove={seret}
						onpointerup={lepas}
						onpointercancel={lepas}
					>
						<span class="klien__spindel" aria-hidden="true"><img src={induk.induk} alt="" /></span>
						{#each daftar as x, i (`${kelompok}-${x.slug}`)}
							<button
								use:simpanCakram={i}
								type="button"
								class="klien__cakram"
								aria-label={m.klien_buka({ nama: x.nama })}
								onfocus={() => putarKe(i)}
								onclick={() => (baruSeret ? null : (dibuka = x))}
							>
								{@render muka(x)}
							</button>
						{/each}
					</div>
				</div>
			</div>
		</div>
	{:else}
		<div class="wadah klien__isi">
			{@render kepala()}
			<!-- Markup sama dengan Klien.jsx: barisan cakram adalah panel tab klien. -->
			<!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role -->
			<ul bind:this={baris} id="klien-panel" class="klien__baris" role="tabpanel" aria-labelledby="klien-tab-{kelompok}">
				{#each daftar as item (item.slug)}
					<li>
						<button type="button" class="klien__kartu" onclick={() => (dibuka = item)} aria-label={m.klien_buka({ nama: item.nama })}>
							{@render muka(item)}
							<span class="klien__nama">{item.nama}</span>
							<span class="mono klien__industri">{bahasa(item.industri)}</span>
							{#if item.anak}<span class="mono klien__industri">{m.klien_set({ n: item.anak.length })}</span>{/if}
						</button>
						{@render chipJenis(item.jenis)}
					</li>
				{/each}
			</ul>
			{#if lebih}
				<div class="klien__geser">
					<span class="mono klien__petunjuk" data-tampil={chip ? '1' : ''} aria-hidden={!chip}>
						<Ikon ikon={PiHandSwipeLeftBold} />
						{m.klien_petunjukGeser()}
					</span>
					<span class="klien__titik" aria-hidden="true">
						{#each daftar as x, i (x.slug)}<i data-aktif={i === posisi ? '1' : ''}></i>{/each}
					</span>
				</div>
			{/if}
		</div>
	{/if}

	<dialog bind:this={dialog} class="klien__detail" onclose={() => (dibuka = null)} onclick={(e) => e.target === dialog && (dibuka = null)} aria-labelledby="klien-detail-judul">
		{#if dibuka}
			<div class="klien__detail-isi">
				<div class="klien__detail-kepala">
					<h3 id="klien-detail-judul">{dibuka.nama}</h3>
					<button type="button" class="klien__panah" aria-label={m.klien_tutup()} onclick={() => (dibuka = null)}><Ikon ikon={PiXBold} /></button>
				</div>
				{#if dibuka.anak}<p class="klien__pengantar">{bahasa(dibuka.kerja)}</p>{/if}
				<div class="klien__detail-set {isiDetail.length > 1 ? 'klien__detail-set--dua' : ''}">
					{#each isiDetail as x (x.slug)}
						<article class="klien__detail-kartu">
							{@render muka(x, true)}
							{#if dibuka.anak}<h4 class="klien__nama">{x.nama}</h4>{/if}
							<p class="mono klien__industri">{bahasa(x.industri)}</p>
							{@render chipJenis(x.jenis)}
							{#if x.kerja}<p class="klien__kerja">{bahasa(x.kerja)}</p>{/if}
							{#if x.tautan || x.album}
								<div class="klien__aksi">
									{#if x.album}
										<a
											class="tombol tombol--utama"
											href={album(x.album)}
											onclick={() => {
												dibuka = null;
												// Rute #/slug/buka tidak punya elemen tujuan, jadi gulir ke rak sendiri.
												if (album(x.album).startsWith('#')) document.getElementById('rak')?.scrollIntoView();
											}}>{m.klien_bukaAlbum()}</a
										>
									{/if}
									{#if x.tautan}
										<a class="tombol" href={x.tautan} target="_blank" rel="noopener noreferrer">{m.klien_kasus()} <Ikon ikon={PiArrowUpRightBold} /></a>
									{/if}
								</div>
							{/if}
						</article>
					{/each}
				</div>
			</div>
		{/if}
	</dialog>
</section>
