<script>
	// Port Gerbang.jsx untuk beranda v5: hero dengan judul naskah cerita (ADR 0039), jangkar ke modul lab.
	import '../../../../components/gerbang/gerbang.css';
	import { m } from '#lib/paraglide/messages.js';
	import HeadlineGulir from './HeadlineGulir.svelte';

	/** @type {{ cv: string, proyek?: string, judul: { b: string, sorot?: string, sub: string } }} */
	let { cv, proyek = '#modul-lab', judul } = $props();
</script>

<section class="gerbang" aria-labelledby="gerbang-judul" data-gulir>
	<div class="gerbang__tempel">
		<div class="wadah">
			<p class="gerbang__peran mono">{m.gerbang_peran()}</p>
			<HeadlineGulir b={judul.b} sorot={judul.sorot} idJudul="gerbang-judul" />
			<p class="gerbang__sub">{judul.sub}</p>
			<div class="gerbang__aksi">
				<a href={proyek} class="tombol tombol--utama">{m.gerbang_lihatProyek()}</a>
				<a href="#kontak" class="tombol">{m.gerbang_hubungi()}</a>
				<a href={cv} class="tombol" download>{m.gerbang_unduhCV()}</a>
			</div>
		</div>
	</div>
</section>
