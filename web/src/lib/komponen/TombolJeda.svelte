<script>
	// Jeda semua gerak yang berjalan sendiri di dunia cerita v5 (TombolJeda.jsx, WCAG 2.2.2). Hanya
	// tampil di mode Imersif selama dunianya terpasang. Label tetap, keadaannya lewat aria-pressed.
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { PiPauseBold, PiPlayBold } from '#lib/ikon.js';
	import { modeKini } from '#lib/mode.svelte.js';
	import { kendaliLab } from '#lib/imersif/bersama.js';
	import Ikon from './Ikon.svelte';

	const LABEL = { id: 'Jeda gerak', en: 'Pause motion' };
	const label = LABEL[/** @type {'id' | 'en'} */ (getLocale())] ?? LABEL.en;
	let s = $state(kendaliLab.get());
	$effect(() => kendaliLab.dengar((/** @type {any} */ baru) => (s = baru)));
</script>

{#if modeKini() === 'imersif' && s.dunia}
	<button type="button" class="tema" data-jeda aria-label={label} title={label} aria-pressed={s.jeda} onclick={() => kendaliLab.set({ jeda: !s.jeda })}>
		<Ikon ikon={s.jeda ? PiPlayBold : PiPauseBold} />
	</button>
{/if}
