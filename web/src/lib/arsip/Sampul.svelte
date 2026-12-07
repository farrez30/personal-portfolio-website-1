<script>
	// Sampul album versi HTML (Sampul.jsx): kotak CD dengan punggung, ilustrasi proyek di atas kertas,
	// dan pita bawah berwarna proyek berisi judul. Versi 3D (imersif/gambar.js) bersusunan sama.
	import { L } from '#lib/lokal.js';

	/** @type {{ p: any }} */
	let { p } = $props();
</script>

<span class="sampul" style="--album: {p.warna}" aria-hidden="true">
	<span class="sampul__punggung mono">{p.katalog}</span>
	<span class="sampul__muka {p.ilustrasi ? 'sampul__muka--gambar' : ''}">
		{#if p.ilustrasi}
			<img class="sampul__gambar" src={p.ilustrasi} alt="" loading="lazy" decoding="async" />
			<span class="sampul__pita">
				<span class="sampul__judul">{L(p.judul)}</span>
				<span class="sampul__katalog mono">{p.katalog}</span>
			</span>
		{:else}
			<span class="sampul__judul">{L(p.judul)}</span>
			<span class="sampul__alur"></span>
			<span class="sampul__katalog mono">{p.katalog}</span>
		{/if}
	</span>
</span>
