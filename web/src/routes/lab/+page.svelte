<script>
	import { L } from '#lib/lokal.js';
	import HubLab from '#lib/komponen/HubLab.svelte';
	import Kepala from '#lib/komponen/Kepala.svelte';

	/** @type {{ data: import('./$types').PageServerData }} */
	let { data } = $props();
</script>

<Kepala judul="System Design Lab: Farrez Al Hakim" deskripsi={L(data.teks.intro)} />
<HubLab teks={data.teks} eksperimen={data.eksperimen} />
