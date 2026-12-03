<script>
	// Port ZoomGlobe.jsx: tombol zoom bumi di seksi penutup, samar di pojok bawah, terang saat disentuh
	// atau difokus, dan bisa disembunyikan jadi satu tombol kaca pembesar. Tombol mengirim peristiwa
	// "globe-zoom" ke Dunia.svelte, yang meneruskannya ke adegan (faktor > 1 menjauh).
	import Ikon from '#lib/komponen/Ikon.svelte';
	import { PiMagnifyingGlassBold, PiMinusBold, PiPlusBold, PiXBold } from '#lib/ikon.js';

	/** @type {{ locale: string }} */
	let { locale } = $props();

	const TEKS = {
		id: { dekat: 'Perbesar bumi', jauh: 'Perkecil bumi', tutup: 'Sembunyikan tombol zoom', buka: 'Tampilkan tombol zoom' },
		en: { dekat: 'Zoom in on Earth', jauh: 'Zoom out from Earth', tutup: 'Hide zoom buttons', buka: 'Show zoom buttons' }
	};
	const LANGKAH = 1.35;
	const SIMPAN = 'zoom-globe';
	const t = $derived(TEKS[/** @type {'id' | 'en'} */ (locale)] ?? TEKS.en);

	let tampil = $state(true);
	$effect(() => {
		if (localStorage.getItem(SIMPAN) === 'sembunyi') tampil = false;
	});
	/** @param {boolean} v */
	const ubah = (v) => {
		tampil = v;
		localStorage.setItem(SIMPAN, v ? 'tampil' : 'sembunyi');
	};
	/** @param {number} f */
	const zoom = (f) => dispatchEvent(new CustomEvent('globe-zoom', { detail: f }));
</script>

<div class="bab__zoom">
	<div class="bab__zoom-isi" data-tampil={tampil ? '1' : '0'}>
		{#if tampil}
			<button type="button" class="bab__zoom-tombol" aria-label={t.dekat} onclick={() => zoom(1 / LANGKAH)}><Ikon ikon={PiPlusBold} /></button>
			<button type="button" class="bab__zoom-tombol" aria-label={t.jauh} onclick={() => zoom(LANGKAH)}><Ikon ikon={PiMinusBold} /></button>
			<button type="button" class="bab__zoom-tombol" aria-label={t.tutup} onclick={() => ubah(false)}><Ikon ikon={PiXBold} /></button>
		{:else}
			<button type="button" class="bab__zoom-tombol" aria-label={t.buka} onclick={() => ubah(true)}><Ikon ikon={PiMagnifyingGlassBold} /></button>
		{/if}
	</div>
</div>
