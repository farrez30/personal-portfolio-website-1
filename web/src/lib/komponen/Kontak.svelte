<script>
	// Seksi kontak dengan wizard brief (Contact.jsx). Di situs lama hanya tampil di versi Imersif;
	// versi Ringan memakai penutup di Ringan.svelte. Bedanya dengan situs lama: kabar terkirim atau
	// gagal muncul di bawah tombol (role="status"), bukan dialog sweetalert2, dan Helix 3D menyusul
	// bersama slice 4.
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { senyum, panahCoret, lingkarCoret } from '#lib/coret.js';
	import { PiEnvelopeSimpleBold, PiWhatsappLogoBold, PiLinkedinLogoBold, PiGithubLogoBold } from '#lib/ikon.js';
	import { PERTANYAAN, labelAnggaran, sapaanUntuk, susunBrief } from '../../../../components/contact/brief.js';
	import Ikon from './Ikon.svelte';
	import Coret from './Coret.svelte';
	// Sesudah Coret: aturan warna coretan di berkas ini harus menimpa coret.css, seperti di situs lama.
	import '../../../../components/contact/contact.css';
	import { gabungPesan, kirimEmailJs, kurang, tanpaSkema, tautanWa } from './kontak.js';

	/** @type {{ situs: { email: string, whatsapp: string, linkedin: string, github: string } }} */
	let { situs } = $props();
	const lokal = getLocale();
	const AJAK = { id: 'Jangan ragu menyapa, ngobrol dulu juga boleh.', en: "Don't hesitate to say hi. A quick chat is fine too." };

	/** @type {HTMLFormElement} */
	let form;
	/** @type {Record<string, string | undefined>} */
	let dipilih = $state({});
	// Sapaan dari jam lokal pengunjung, jadi server merender tanpa sapaan.
	/** @type {string | null} */
	let sapa = $state(null);
	$effect(() => {
		sapa = sapaanUntuk(new Date().getHours());
	});
	/** @type {{ jenis: 'memuat' | 'berhasil' | 'gagal', teks: string } | null} */
	let kabar = $state(null);

	/** @param {string} k */
	const pesan = (k) => /** @type {Record<string, (x?: any) => string>} */ (/** @type {unknown} */ (m))[k];
	/** @param {string} kunci @param {string} v */
	function teksPilihan(kunci, v) {
		if (kunci === 'anggaran') {
			const [k, nilai] = labelAnggaran(v, lokal);
			return pesan(`kontak_${k.replace('.', '_')}`)(nilai);
		}
		return pesan(`kontak_${kunci}_${v}`)();
	}
	/** @param {string} k */
	const judulPertanyaan = (k) => pesan(`kontak_${k}_judul`)();
	/** @param {string} k */
	const teksSapa = (k) => pesan(`kontak_sapa_${k}`)();

	function ambil() {
		const fd = new FormData(form);
		const g = (/** @type {string} */ k) => (fd.get(k) || '').toString().trim();
		const brief = susunBrief(dipilih, (/** @type {string} */ k, /** @type {string} */ v) => `${judulPertanyaan(k)} ${teksPilihan(k, v)}`);
		return { name: g('name'), email: g('email'), subject: g('subject'), message: gabungPesan(g('message'), brief, m.kontak_briefPesan()) };
	}

	/** @param {string} kunci @param {string} v */
	const pilih = (kunci, v) => (dipilih = { ...dipilih, [kunci]: dipilih[kunci] === v ? undefined : v });

	/** @param {SubmitEvent} e */
	async function kirimEmail(e) {
		e.preventDefault();
		const isi = ambil();
		if (kurang(isi)) return (kabar = { jenis: 'gagal', teks: m.kontak_galatJudul() });
		kabar = { jenis: 'memuat', teks: '' };
		try {
			await kirimEmailJs(isi);
			form.reset();
			dipilih = {};
			kabar = { jenis: 'berhasil', teks: m.kontak_terkirim() };
		} catch {
			// Isian tidak dihapus supaya pengunjung bisa mencoba lagi.
			kabar = { jenis: 'gagal', teks: `${m.kontak_galatJudul()} ${m.kontak_galatKirim()}` };
		}
	}

	function kirimWa() {
		const isi = ambil();
		if (kurang(isi)) return (kabar = { jenis: 'gagal', teks: m.kontak_galatJudul() });
		kabar = null;
		window.open(tautanWa(situs.whatsapp, isi), '_blank', 'noopener,noreferrer');
	}

	const jalur = $derived([
		{ href: `mailto:${situs.email}`, label: m.kontak_email(), nilai: situs.email, ikon: PiEnvelopeSimpleBold },
		{ href: `https://wa.me/${situs.whatsapp}`, label: m.kontak_whatsapp(), nilai: `+${situs.whatsapp}`, ikon: PiWhatsappLogoBold },
		{ href: situs.linkedin, label: m.kontak_linkedin(), nilai: tanpaSkema(situs.linkedin), ikon: PiLinkedinLogoBold },
		{ href: situs.github, label: m.kontak_github(), nilai: tanpaSkema(situs.github), ikon: PiGithubLogoBold }
	]);
</script>

<section id="kontak" class="kontak" aria-labelledby="kontak-judul">
	<div class="wadah kontak__isi">
		<div class="kontak__kiri">
			<p class="mono kontak__sapa">{sapa ? `${teksSapa(sapa)} ${m.kontak_bantu()}` : ''}</p>
			<h2 id="kontak-judul" class="kontak__judul">
				{m.kontak_judul()}
				<Coret garis={senyum(52, 300)} lebar={52} tinggi={52} class="kontak__senyum" />
			</h2>
			<p class="kontak__teks">{m.kontak_teks()}</p>
			<div class="kontak__ajak">
				<p>{AJAK[lokal] ?? AJAK.en}</p>
				<Coret garis={panahCoret({ lebar: 64, tinggi: 48, dari: [0.1, 0.1], ke: [0.45, 0.95], tekuk: 0.3, tunda: 500 })} lebar={64} tinggi={48} />
			</div>
			<ul class="kontak__jalur">
				{#each jalur as j, i (j.label)}
					<li>
						<a href={j.href} target={j.href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer">
							<span class="kontak__ikon">
								<Ikon ikon={j.ikon} />
								<Coret garis={lingkarCoret(i + 1, 700 + i * 180)} kotak="0 0 48 48" class="coret--lingkar" />
							</span>
							<span class="mono kontak__label">{j.label}</span>
							<span>{j.nilai}</span>
						</a>
					</li>
				{/each}
			</ul>
		</div>

		<form bind:this={form} class="kontak__form" onsubmit={kirimEmail} aria-busy={kabar?.jenis === 'memuat'}>
			<h3 class="mono kontak__label">{m.kontak_briefJudul()}</h3>
			{#each PERTANYAAN as q (q.kunci)}
				<fieldset class="kontak__brief">
					<legend>{judulPertanyaan(q.kunci)}</legend>
					<div class="kontak__chip-baris">
						{#each q.pilihan as v (v)}
							<label class="kontak__chip">
								<input
									type="radio"
									name="brief-{q.kunci}"
									value={v}
									checked={dipilih[q.kunci] === v}
									onclick={() => pilih(q.kunci, v)}
								/>
								<span>{teksPilihan(q.kunci, v)}</span>
							</label>
						{/each}
					</div>
				</fieldset>
			{/each}
			<h3 class="mono kontak__label">{m.kontak_formJudul()}</h3>
			<label><span>{m.kontak_nama()}</span><input type="text" name="name" autocomplete="name" required /></label>
			<label><span>{m.kontak_emailAnda()}</span><input type="email" name="email" autocomplete="email" required /></label>
			<label><span>{m.kontak_subjek()}</span><input type="text" name="subject" value={m.kontak_subjekIsi()} /></label>
			<label><span>{m.kontak_pesan()}</span><textarea name="message" rows="6" required>{m.kontak_pesanIsi()}</textarea></label>
			<div class="kontak__tombol">
				<button type="submit" class="tombol tombol--utama" disabled={kabar?.jenis === 'memuat'}>
					<Ikon ikon={PiEnvelopeSimpleBold} />
					{kabar?.jenis === 'memuat' ? `${m.kontak_kirimEmail()}…` : m.kontak_kirimEmail()}
				</button>
				<button type="button" class="tombol" onclick={kirimWa}><Ikon ikon={PiWhatsappLogoBold} /> {m.kontak_kirimWa()}</button>
			</div>
			<p class="kontak__kabar" role="status" data-jenis={kabar?.jenis}>{kabar?.teks ?? ''}</p>
		</form>
	</div>
</section>

<style>
	.kontak__kabar {
		min-height: 1.6em;
		font-size: 0.9375rem;
		color: var(--ink-2);
	}
	.kontak__kabar[data-jenis='gagal'] {
		color: var(--aksen);
	}
</style>
