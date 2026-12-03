<script>
	import { IKON } from './ikon.js';

	/** @type {{ nama: keyof typeof IKON, class?: string }} */
	let { nama, class: kelas } = $props();
</script>

<!-- Sama dengan keluaran react-icons: 1em, warna dari teks. -->
<svg class={kelas} viewBox="0 0 256 256" width="1em" height="1em" fill="currentColor" aria-hidden="true">
	<path d={IKON[nama]} />
</svg>
