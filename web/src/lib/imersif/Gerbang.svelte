<script>
	// Port Gerbang.jsx: hero dengan judul naskah cerita (ADR 0039, beranda v5), jangkar ke modul lab. Tanpa
	// `judul` (arsip rak CD) dipakai headline dua bagian dari teks UI, jangkar ke #rak.
	import '../../../../components/gerbang/gerbang.css';
	import { m } from '#lib/paraglide/messages.js';
	import HeadlineGulir from './HeadlineGulir.svelte';

	/** @type {{ cv: string, proyek?: string, judul?: { b: string, sorot?: string, sub: string } }} */
	let { cv, proyek = '#modul-lab', judul } = $props();
</script>

<section class="gerbang" aria-labelledby="gerbang-judul" data-gulir>
	<div class="gerbang__tempel">
		<div class="wadah">
			<p class="gerbang__peran mono">{m.gerbang_peran()}</p>
			{#if judul}
				<HeadlineGulir b={judul.b} sorot={judul.sorot} idJudul="gerbang-judul" />
				<p class="gerbang__sub">{judul.sub}</p>
			{:else}
				<HeadlineGulir a={m.gerbang_headlineA()} b={m.gerbang_headlineB()} sorot={m.gerbang_sorot()} idJudul="gerbang-judul" />
			{/if}
			<div class="gerbang__aksi">
				<a href={proyek} class="tombol tombol--utama"><span class="gulir-kata"><span data-kata={m.gerbang_lihatProyek()}>{m.gerbang_lihatProyek()}</span></span></a>
				<a href="#kontak" class="tombol"><span class="gulir-kata"><span data-kata={m.gerbang_hubungi()}>{m.gerbang_hubungi()}</span></span></a>
				<a href={cv} class="tombol" download>{m.gerbang_unduhCV()}</a>
			</div>
		</div>
	</div>
</section>
