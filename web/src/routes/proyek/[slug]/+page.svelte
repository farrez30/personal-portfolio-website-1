<script>
	// Halaman per proyek: tautan yang bisa dibagikan, dibaca Google, dan sama isinya dengan album.
	import { m } from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { L } from '#lib/lokal.js';
	import AlbumIsi from '#lib/komponen/AlbumIsi.svelte';
	import Kepala from '#lib/komponen/Kepala.svelte';

	/** @type {{ data: import('./$types').PageServerData }} */
	let { data } = $props();
</script>

<Kepala judul="{L(data.p.judul)}: Farrez Al Hakim" deskripsi={L(data.p.ringkas)} />

<div class="wadah" style="padding-block: clamp(2rem, 6vh, 4rem); max-width: 52rem">
	<p style="margin-bottom: 2rem"><a href={localizeHref('/#modul-lab')} class="tombol">{m.album_kembali()}</a></p>
	<AlbumIsi p={data.p} halaman={data.halaman} lab={data.lab} judulSebagai="h1" />
</div>
