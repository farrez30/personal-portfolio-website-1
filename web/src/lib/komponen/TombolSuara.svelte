<script>
	// Saklar suara efek (TombolSuara.jsx). Hanya tampil di mode Imersif, karena hanya di sana ada bunyinya.
	import { m } from '#lib/paraglide/messages.js';
	import { PiSpeakerHighBold, PiSpeakerSlashBold } from '#lib/ikon.js';
	import { modeKini } from '#lib/mode.svelte.js';
	import { suara } from '#lib/imersif/bersama.js';
	import Ikon from './Ikon.svelte';

	/** @type {boolean | null} */
	let bisu = $state(null);
	$effect(() => {
		const s = suara();
		if (!s) return;
		bisu = s.bisu;
		return s.langgan((/** @type {boolean} */ v) => (bisu = v));
	});
</script>

{#if modeKini() === 'imersif' && bisu !== null}
	<button
		type="button"
		class="tema"
		aria-label={m.umum_suara()}
		title={m.umum_suara()}
		aria-pressed={!bisu}
		onclick={() => {
			const s = suara();
			s.buka();
			s.setBisu(!bisu);
		}}
	>
		<Ikon ikon={bisu ? PiSpeakerSlashBold : PiSpeakerHighBold} />
	</button>
{/if}
