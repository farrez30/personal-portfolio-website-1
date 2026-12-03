<script>
	// Saklar mode di bilah (ModeSwitch.jsx). aria-busy sampai mode diketahui di peramban.
	import '../../../../components/mode/mode.css';
	import { m } from '#lib/paraglide/messages.js';
	import { modeKini, setMode } from '#lib/mode.svelte.js';

	const OPSI = /** @type {const} */ ([
		['imersif', m.mode_imersif, m.mode_imersifInfo],
		['ringan', m.mode_ringan, m.mode_ringanInfo]
	]);
</script>

<fieldset class="saklar" aria-busy={modeKini() == null}>
	<legend class="sr-only">{m.mode_label()}</legend>
	{#each OPSI as [nilai, label, info] (nilai)}
		<label class="saklar__opsi" title={info()}>
			<input type="radio" name="mode" value={nilai} checked={modeKini() === nilai} onchange={() => setMode(nilai)} />
			<span>{label()}</span>
		</label>
	{/each}
</fieldset>
