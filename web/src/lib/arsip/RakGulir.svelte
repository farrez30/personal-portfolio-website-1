<script>
	// Port components/imersif/RakGulir.jsx: bagian rak di halaman arsip /arsip/cd. Setinggi beberapa layar,
	// panggungnya menempel, dan gulir di dalam bagian ini memindah album satu per satu. Panggung dimuat
	// terpisah dan hanya di peramban (setara dynamic() dengan ssr: false).
	import '../../../../components/imersif/panggung.css';
	import { PROYEK } from '../imersif/bersama.js';

	/** @type {HTMLElement | null} */
	let bagian = null;
	/** @type {any} */
	let Panggung = $state.raw(null);
	const n = PROYEK.length + 1; // ditambah CD musik

	$effect(() => {
		let batal = false;
		import('./Panggung.svelte').then((mod) => {
			if (!batal) Panggung = mod.default;
		});
		return () => {
			batal = true;
		};
	});
</script>

<section id="rak" bind:this={bagian} class="rak-gulir" style="height: calc({n - 1} * 42vh + 100vh)">
	{#if Panggung}<Panggung gulir={() => bagian} />{/if}
</section>
