<script>
	// Tombol tema (ThemeToggle.jsx dan ThemeProvider.jsx). Skrip di app.html sudah memasang
	// data-theme sebelum gambar pertama; ikon baru dipilih setelah terpasang supaya tidak berbeda
	// dengan atribut itu.
	import '../../../../components/theme/themeToggle.css';
	import { m } from '#lib/paraglide/messages.js';
	import { PiMoonBold, PiSunBold } from '#lib/ikon.js';
	import Ikon from './Ikon.svelte';

	/** @type {'light' | 'dark' | null} */
	let tema = $state(null);
	$effect(() => {
		tema = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
	});
	const terang = $derived(tema === 'light');
	const label = $derived(terang ? m.umum_temaGelap() : m.umum_temaTerang());

	function balik() {
		const baru = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
		document.documentElement.setAttribute('data-theme', baru);
		try {
			localStorage.setItem('theme', baru);
			document.cookie = `theme=${baru}; path=/; max-age=31536000; samesite=lax`;
		} catch {
			// Penyimpanan tidak tersedia: atribut tetap berlaku untuk kunjungan ini.
		}
		tema = baru;
	}
</script>

<button type="button" class="tema" onclick={balik} aria-label={label} title={label}>
	<Ikon ikon={terang ? PiMoonBold : PiSunBold} />
</button>
