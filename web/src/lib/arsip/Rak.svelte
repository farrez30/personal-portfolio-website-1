<script>
	// Port Rak.jsx: rak proyek mode Ringan. Satu tombol per album; album dibuka sebagai <dialog>
	// bawaan (fokus terkunci, Esc menutup) berisi AlbumIsi.
	import '../../../../components/rak/rak.css';
	import { m } from '#lib/paraglide/messages.js';
	import { L } from '#lib/lokal.js';
	import { PiXBold } from '#lib/ikon.js';
	import Ikon from '#lib/komponen/Ikon.svelte';
	import AlbumIsi from '#lib/komponen/AlbumIsi.svelte';
	import { PROYEK } from '../imersif/bersama.js';
	import { halamanTampil } from '../../../../content/proyek.js';
	import Sampul from './Sampul.svelte';

	/**
	 * `lab`: eksperimen System Design Lab per slug proyek (hasil muatProyek di server, alamat sudah
	 * terisi). Situs lama menghitungnya di dalam AlbumIsi; di sini content/lab.js hanya jalan di server.
	 * @type {{ lab?: Record<string, any> }}
	 */
	let { lab = {} } = $props();

	/** @type {Record<string, () => string>} */
	const JENIS = { kerja: m.rak_jenis_kerja, studio: m.rak_jenis_studio, pribadi: m.rak_jenis_pribadi };
	/** @type {Record<string, () => string>} */
	const STATUS = { dipakai: m.rak_status_dipakai, berjalan: m.rak_status_berjalan, pilot: m.rak_status_pilot };

	/** @type {string | null} */
	let aktif = $state(null);
	/** @type {HTMLDialogElement | undefined} */
	let dialog = $state();
	const p = $derived(PROYEK.find((/** @type {any} */ x) => x.slug === aktif) ?? null);

	const tutup = () => (aktif = null);

	$effect(() => {
		const d = dialog;
		if (!d) return;
		if (p && !d.open) d.showModal();
		if (!p && d.open) d.close();
	});
</script>

<section id="rak" class="rak" aria-labelledby="rak-judul">
	<div class="wadah">
		<h2 id="rak-judul" class="rak__judul">{m.rak_judul()}</h2>
	</div>

	<ul class="wadah rak__kisi">
		{#each PROYEK as x (x.slug)}
			<li>
				<button type="button" class="rak__album" onclick={() => (aktif = x.slug)}>
					<Sampul p={x} />
					<span class="rak__keterangan">
						<span class="rak__nama">{L(x.judul)}</span>
						<span class="mono rak__info">{JENIS[x.jenis]?.() ?? x.jenis}, {STATUS[x.status]?.() ?? x.status}</span>
					</span>
				</button>
			</li>
		{/each}
	</ul>

	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
	<dialog bind:this={dialog} class="rak__dialog" aria-labelledby="album-judul" onclose={tutup} onclick={(e) => e.target === dialog && tutup()}>
		{#if p}
			<div class="rak__dialog-isi">
				<button type="button" class="tema rak__tutup" onclick={tutup} aria-label={m.album_tutup()}>
					<Ikon ikon={PiXBold} />
				</button>
				<AlbumIsi {p} halaman={halamanTampil(p)} lab={lab[p.slug] ?? null} idJudul="album-judul" />
			</div>
		{/if}
	</dialog>
</section>
