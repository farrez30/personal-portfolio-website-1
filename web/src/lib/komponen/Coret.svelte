<script>
	// Coretan kapur (CoretKapur.jsx di situs lama): bentuknya dari $lib/coret.js, warnanya
	// currentColor jadi ikut tema.
	import '../../../../components/pembuka/coret.css';
	import { hidupkan } from '#lib/coret.js';

	/** @type {{ garis: import('#lib/coret.js').Garis[], lebar?: number, tinggi?: number, kotak?: string, class?: string }} */
	let { garis, lebar = undefined, tinggi = undefined, kotak, class: kelas = '' } = $props();
</script>

<svg
	use:hidupkan
	class="coret {kelas}"
	width={lebar}
	height={tinggi}
	viewBox={kotak ?? `0 0 ${lebar} ${tinggi}`}
	data-b="0"
	aria-hidden="true"
>
	{#each garis as g, i (i)}
		<g style="--t: {g.t}ms; --d: {g.d}ms">
			{#each g.varian as d, b (b)}<path class="v{b}" {d} />{/each}
		</g>
	{/each}
</svg>
