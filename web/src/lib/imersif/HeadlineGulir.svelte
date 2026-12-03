<script>
	// Port HeadlineGulir.jsx: headline yang digerakkan gulir. Bagian pertama tercoret, bagian kedua naik
	// kata demi kata, dan kata kuncinya menyala. Semua lewat satu variabel CSS --p (0 sampai 1), jadi tiap
	// bingkai hanya menulis satu angka. Situs lama memakai scroll() dari motion dengan offset
	// ["start start", "end end"]; di sini rumusnya ditulis sendiri (kemajuan.js) supaya tidak menambah
	// pustaka. Tanpa JS atau dengan gerak dikurangi, keadaan akhir langsung tampil.
	import { kemajuanGulir } from './kemajuan.js';

	/** @type {{ a?: string, b: string, sorot?: string, idJudul: string }} */
	let { a, b, sorot, idJudul } = $props();

	/** @type {HTMLElement} */
	let el;

	$effect(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
			el.style.setProperty('--p', '1');
			return;
		}
		const target = /** @type {HTMLElement | null} */ (el.closest('[data-gulir]'));
		if (!target) return;
		let raf = 0;
		const tulis = () => {
			raf = 0;
			const r = target.getBoundingClientRect();
			el.style.setProperty('--p', kemajuanGulir(r.top, r.height, innerHeight).toFixed(4));
		};
		const minta = () => {
			if (!raf) raf = requestAnimationFrame(tulis);
		};
		tulis();
		addEventListener('scroll', minta, { passive: true });
		addEventListener('resize', minta);
		return () => {
			cancelAnimationFrame(raf);
			removeEventListener('scroll', minta);
			removeEventListener('resize', minta);
		};
	});

	const kata = $derived.by(() => {
		const kataB = b.split(' ');
		const awalSorot = sorot ? b.indexOf(sorot) : -1;
		const jumlahSorot = sorot ? sorot.trim().split(' ').length : 0;
		let pos = 0;
		let urutSorot = 0;
		return kataB.map((k, i) => {
			const mulai = pos;
			pos += k.length + 1;
			const disorot = !!sorot && awalSorot >= 0 && mulai >= awalSorot && mulai < awalSorot + sorot.length;
			const gaya = disorot ? `--i: ${i}; --j: ${urutSorot++}; --m: ${jumlahSorot}` : `--i: ${i}`;
			return { teks: k + (i < kataB.length - 1 ? ' ' : ''), disorot, gaya };
		});
	});
</script>

<h1 id={idJudul} bind:this={el} class={a ? 'hg' : 'hg hg--tunggal'} style:--n={kata.length}>
	<span class="sr-only">{a ? `${a} ${b}` : b}</span>
	{#if a}
		<span class="hg__a" aria-hidden="true"><span class="hg__coret">{a}</span></span>{' '}
	{/if}
	<span class="hg__b" aria-hidden="true">
		{#each kata as k, i (i)}<span class="hg__kata {k.disorot ? 'hg__kata--sorot' : ''}" style={k.gaya}>{k.teks}</span>{/each}
	</span>
</h1>
