<script>
	// Ikon dari data jalur web/src/lib/ikon.js, digambar seperti react-icons di situs lama:
	// 1em, warna dari teks.
	/** @type {{ ikon: { viewBox: string, jalur: string[] }, class?: string }} */
	let { ikon, class: kelas = undefined } = $props();
</script>

<svg
	class={kelas}
	stroke="currentColor"
	fill="currentColor"
	stroke-width="0"
	viewBox={ikon.viewBox}
	height="1em"
	width="1em"
	aria-hidden="true"
	>{#each ikon.jalur as d (d)}<path {d} />{/each}</svg
>
