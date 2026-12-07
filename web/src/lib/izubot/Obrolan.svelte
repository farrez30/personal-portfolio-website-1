<script>
	// Port Obrolan.jsx: panel obrolan Izubot (ADR 0045, 0048). Percakapan disimpan di browser 7 hari, server
	// memegang sesi, batas, dan biaya. Peristiwa chat dikirim ke Izubot lewat onReaksi supaya maskotnya ikut
	// berpikir, senang, bingung, atau menunjuk bagian halaman yang dituju. Semua perubahan keadaan ada di
	// obrolan-murni.js (dites di sana); di sini hanya state, DOM, dan jaringan.
	import '../../../../components/izubot/obrolan.css';
	import { untrack } from 'svelte';
	import { browser, dev } from '$app/environment';
	import { teks, formatBiaya, formatMs } from '../../../../components/izubot/obrolan/teks.js';
	import { muat, simpan, hapus as hapusLokal, kosong, jumlahTanya } from '../../../../components/izubot/obrolan/riwayat.js';
	import { labelAksi, jalankan } from '../../../../components/izubot/obrolan/aksi.js';
	import { GalatApi, mulaiSesi, tanya, umpan, kenal, hapusSesi, sesiHeader, tokenTurnstile } from '../../../../components/izubot/obrolan/api.js';
	import Ikon from '#lib/komponen/Ikon.svelte';
	import * as IKON from '#lib/ikon.js';
	import {
		BATAS_TANYA,
		PANJANG_MAKS,
		kunciEfektif,
		idPerangkat,
		konteksHalaman,
		potongPesan,
		sisaTanya,
		tambahTamu,
		reduksiPeristiwa,
		reaksiPeristiwa,
		selesaikanJawaban,
		tambahGalat as galatBaru,
		teksGalat,
		setelahGagal,
		hapusUntukUlang,
		setelahJempol,
		bacaKenal,
		tanyaDenganUlang
	} from './obrolan-murni.js';

	// Ikon yang belum dihasilkan web/scripts/ikon.mjs dibaca lewat nama, bukan impor bernama: impor
	// bernama yang tidak ada mematahkan build, sedangkan di sini tombolnya tetap jalan tanpa ikon.
	/** @param {string} k */
	const ikonDari = (k) => /** @type {any} */ (IKON)[k] ?? null;
	const PiPaperPlaneRightBold = ikonDari('PiPaperPlaneRightBold');
	const PiThumbsUpBold = ikonDari('PiThumbsUpBold');
	const PiThumbsDownBold = ikonDari('PiThumbsDownBold');
	const PiTrashBold = ikonDari('PiTrashBold');
	const PiMinusBold = ikonDari('PiMinusBold');

	/**
	 * @type {{
	 *   bahasaAwal: string,
	 *   terbuka: boolean,
	 *   onTutup?: () => void,
	 *   onReaksi?: (r: any) => void,
	 *   kunciSitus?: string
	 * }}
	 */
	let { bahasaAwal, terbuka, onTutup, onReaksi, kunciSitus = '' } = $props();

	const KUNCI_SITUS = $derived(kunciEfektif(kunciSitus, dev));

	/** @type {any} */
	let data = $state.raw(null);
	let isi = $state('');
	let sibuk = $state(false);
	let siapkan = $state(false);
	let hapusTanya = $state(false);
	// svelte-ignore state_referenced_locally
	let tampil = $state(terbuka);

	// Elemen yang diikat bind:this (mentah, tanpa proksi), dan penjaga yang tidak memicu render: bukan state.
	/** @type {HTMLElement | null} */
	let daftar = $state.raw(null);
	/** @type {HTMLTextAreaElement | null} */
	let kolom = $state.raw(null);
	/** @type {HTMLElement | null} */
	let wadahTs = $state.raw(null);
	/** @type {AbortController | null} */
	let batal = null;
	/** @type {Promise<string> | null} */
	let janjiSesi = null;

	// Di server (render uji, SSR) panel yang terbuka menampilkan keadaan awal kosong; di browser data dimuat
	// dari localStorage oleh efek di bawah, jadi sebelum itu panel belum tampil, sama seperti versi React.
	const lihat = $derived(data ?? (!browser && terbuka ? kosong(bahasaAwal === 'id' ? 'id' : 'en') : null));
	const bahasa = $derived(lihat?.bahasa ?? (bahasaAwal === 'id' ? 'id' : 'en'));
	const T = $derived(teks(bahasa));

	/** @param {(d: any) => any} f */
	const ubah = (f) => {
		if (data) data = f(data);
	};

	// Muat percakapan dari localStorage saat panel pertama kali dibuka.
	$effect(() => {
		if (terbuka && !data) {
			const b = bahasaAwal === 'id' ? 'id' : 'en';
			untrack(() => (data = muat(localStorage, b)));
		}
	});

	// Simpan tiap kali berubah.
	$effect(() => {
		if (data) simpan(localStorage, data);
	});

	// Panel tetap terpasang selama animasi tutup (200 ms), lalu dilepas.
	$effect(() => {
		if (terbuka) {
			tampil = true;
			const id = setTimeout(() => kolom?.focus({ preventScroll: true }), 60);
			return () => clearTimeout(id);
		}
		const id = setTimeout(() => (tampil = false), 220);
		return () => clearTimeout(id);
	});

	$effect(() => () => batal?.abort());

	// Gulir ke pesan terbaru.
	$effect(() => {
		data?.pesan.length;
		data?.pesan.at(-1)?.teks;
		if (daftar) daftar.scrollTop = daftar.scrollHeight;
	});

	// Satu janji sesi bersama: cek Turnstile dimulai begitu panel dibuka (sambil pengunjung mengetik), dan kirim()
	// menunggu janji yang sama, bukan membuat widget kedua.
	/** @param {boolean} [paksaBaru] */
	function ambilSesi(paksaBaru = false) {
		const d = data;
		if (!paksaBaru && sesiHeader(d) && d.kedaluwarsaSesi > Date.now()) return Promise.resolve(/** @type {string} */ (sesiHeader(d)));
		if (!paksaBaru && janjiSesi) return janjiSesi;
		const j = (async () => {
			if (!KUNCI_SITUS) throw new GalatApi('turnstile', 0);
			// Cek Turnstile kadang gagal sekali lalu berhasil di percobaan kedua (7 Des 2026, Chrome di farrez.dev), jadi
			// satu kali diulang diam-diam sebelum pengunjung disuruh menekan Coba lagi.
			const ambilToken = () => tokenTurnstile(wadahTs, KUNCI_SITUS, bahasa);
			const token = await ambilToken()
				.catch(ambilToken)
				.catch(() => {
					throw new GalatApi('turnstile', 0);
				});
			const s = await mulaiSesi({ perangkat: idPerangkat(localStorage), bahasa, turnstile: token });
			ubah((x) => ({ ...x, sesi: s.sesi, token: s.token, kedaluwarsaSesi: Date.parse(s.kedaluwarsa) || Date.now() + 6 * 864e5 }));
			return `${s.sesi}.${s.token}`;
		})();
		janjiSesi = j;
		j.catch(() => {}).finally(() => {
			if (janjiSesi === j) janjiSesi = null;
		});
		return j;
	}

	/** @param {boolean} [paksaBaru] */
	async function pastikanSesi(paksaBaru = false) {
		siapkan = true;
		try {
			return await ambilSesi(paksaBaru);
		} finally {
			siapkan = false;
		}
	}

	// Mulai cek Turnstile saat panel dibuka. Gagal di sini diam saja; kirim() akan mencoba lagi dan menampilkan
	// galatnya. Pemicunya hanya terbuka dan ada-tidaknya data (daftar dependensi efek aslinya), bukan isi data.
	$effect(() => {
		if (terbuka && !!data) untrack(() => ambilSesi().catch(() => {}));
	});

	/** @param {string} teksTanya */
	async function kirim(teksTanya) {
		const pesan = potongPesan(teksTanya);
		if (!pesan || sibuk || !data) return;
		if (jumlahTanya(data) >= BATAS_TANYA) return tambahGalat('batas');
		isi = '';
		sibuk = true;
		const idTamu = `t${Date.now()}`;
		const idIzubot = `c${Date.now()}`;
		ubah((d) => tambahTamu(d, idTamu, pesan));
		onReaksi?.({ jenis: 'memuat' });
		const ac = new AbortController();
		batal = ac;
		const mulai = performance.now();
		/** @param {{ event: string, data: any }} ev */
		const terima = (ev) => {
			ubah((d) => reduksiPeristiwa(d, idIzubot, ev, { mulai, kini: performance.now() }));
			const r = reaksiPeristiwa(ev);
			if (r) onReaksi?.(r);
		};
		try {
			await tanyaDenganUlang({ tanya, pastikanSesi, pesan, bahasa, halaman: () => konteksHalaman(), terima, signal: ac.signal });
			ubah((d) => selesaikanJawaban(d, idIzubot));
		} catch (e) {
			if (/** @type {any} */ (e)?.name === 'AbortError') return;
			const idGalat = `g${Date.now()}`;
			ubah((d) => setelahGagal(d, idIzubot, e, pesan, idGalat));
			onReaksi?.({ jenis: 'galat', kode: e instanceof GalatApi ? e.kode : 'jaringan' });
		} finally {
			sibuk = false;
			batal = null;
		}
	}

	/**
	 * @param {string} kode
	 * @param {string} [ulang]
	 */
	function tambahGalat(kode, ulang) {
		ubah((d) => galatBaru(d, kode, ulang, `g${Date.now()}`));
		onReaksi?.({ jenis: 'galat', kode });
	}

	/**
	 * @param {any} p
	 * @param {number} nilai
	 */
	function beriJempol(p, nilai) {
		ubah((d) => setelahJempol(d, p.id, nilai));
		onReaksi?.({ jenis: 'jempol', nilai });
		const sesi = sesiHeader(data);
		if (sesi && p.idPesan != null) umpan(sesi, p.idPesan, nilai).catch(() => {});
	}

	/** @param {SubmitEvent & { currentTarget: HTMLFormElement }} e */
	function kirimKenal(e) {
		e.preventDefault();
		const isian = bacaKenal(new FormData(e.currentTarget));
		if (!isian) return;
		const sesi = sesiHeader(data);
		ubah((d) => ({ ...d, kenal: isian, tanyaKenal: false }));
		onReaksi?.({ jenis: 'kenal' });
		if (sesi) kenal(sesi, { nama: isian.nama || undefined, perusahaan: isian.perusahaan || undefined, setuju: true, versi: 'izubot-kenal-1' }).catch(() => {});
	}

	async function hapusObrolan() {
		const sesi = sesiHeader(data);
		batal?.abort();
		if (sesi) await hapusSesi(sesi).catch(() => {});
		hapusLokal(localStorage);
		data = kosong(bahasa);
		hapusTanya = false;
		kolom?.focus();
	}

	/** @param {any} p */
	function ulangi(p) {
		ubah((d) => hapusUntukUlang(d, p));
		kirim(p.ulang);
	}

	/** @param {any} p */
	function jalankanAksi(p) {
		const arah = jalankan(p.aksi);
		if (arah) onReaksi?.({ jenis: 'aksi', arah });
		else location.assign(`/${document.documentElement.lang || 'en'}#${p.aksi.target ?? 'kontak'}`);
	}

	// Escape menutup panel dan berhenti di sini (pendengar asli di elemen, bukan delegasi, supaya pendengar
	// jendela di atasnya tidak ikut menerima).
	/** @param {HTMLElement} node */
	function tekanEsc(node) {
		/** @param {KeyboardEvent} e */
		const f = (e) => {
			if (e.key === 'Escape') {
				e.stopPropagation();
				onTutup?.();
			}
		};
		node.addEventListener('keydown', f);
		return { destroy: () => node.removeEventListener('keydown', f) };
	}

	const sisa = $derived(lihat ? sisaTanya(lihat) : BATAS_TANYA);
	const kosongPesan = $derived(!lihat || lihat.pesan.length === 0);
</script>

{#if tampil && lihat}
	<section class="obrolan" data-lenis-prevent="true" data-keadaan={terbuka ? 'buka' : 'tutup'} aria-label={T.judul} use:tekanEsc>
		<header class="obrolan__kepala">
			<h2 class="obrolan__judul">{T.judul}</h2>
			<div class="obrolan__bahasa" role="group" aria-label={T.bahasa}>
				{#each ['en', 'id'] as b (b)}
					<button type="button" aria-pressed={bahasa === b} onclick={() => ubah((d) => ({ ...d, bahasa: b, bahasaPilih: true }))}>
						{b.toUpperCase()}
					</button>
				{/each}
			</div>
			<button type="button" class="obrolan__ikon" aria-label={T.hapus} title={T.hapus} disabled={kosongPesan} onclick={() => (hapusTanya = true)}>
				{#if PiTrashBold}<Ikon ikon={PiTrashBold} />{/if}
			</button>
			<button type="button" class="obrolan__ikon" aria-label={T.tutupObrolan} title={T.tutupObrolan} onclick={() => onTutup?.()}>
				{#if PiMinusBold}<Ikon ikon={PiMinusBold} />{/if}
			</button>
		</header>

		{#if hapusTanya}
			<div class="obrolan__konfirmasi" role="alertdialog" aria-label={T.hapusTanya}>
				<p>{T.hapusTanya}</p>
				<button type="button" class="obrolan__tombol obrolan__tombol--bahaya" onclick={hapusObrolan}>
					{T.hapusYa}
				</button>
				<button type="button" class="obrolan__tombol" onclick={() => (hapusTanya = false)}>
					{T.batal}
				</button>
			</div>
		{/if}

		<div bind:this={daftar} class="obrolan__daftar" role="log" aria-live="polite" aria-relevant="additions text">
			<p class="obrolan__pesan obrolan__pesan--izubot">{T.pembuka}</p>
			{#if kosongPesan}
				<div class="obrolan__saran">
					{#each T.saran as s (s)}
						<button type="button" class="obrolan__chip" onclick={() => kirim(s)} disabled={sibuk}>
							{s}
						</button>
					{/each}
				</div>
			{/if}
			{#each lihat.pesan as p (p.id)}
				{#if p.peran === 'tamu'}
					<p class="obrolan__pesan obrolan__pesan--tamu">
						{p.teks}
					</p>
				{:else}
					<div class="obrolan__pesan obrolan__pesan--izubot" data-galat={p.galat && !p.teks ? '' : undefined}>
						{#if p.teks}<p>{p.teks}</p>{/if}
						{#if p.galat}<p class="obrolan__galat">{teksGalat(T, p.galat)}</p>{/if}
						{#if p.galat && p.ulang && !p.teks}
							<button type="button" class="obrolan__tombol" disabled={sibuk} onclick={() => ulangi(p)}>
								{T.ulangi}
							</button>
						{/if}
						{#if p.aksi && !p.sementara}
							<button type="button" class="obrolan__tombol obrolan__tombol--aksi" onclick={() => jalankanAksi(p)}>
								{labelAksi(p.aksi, bahasa)}
							</button>
						{/if}
						{#if p.jejak}
							<div class="obrolan__kaki">
								<span class="obrolan__jejak" title={p.jejak.model ?? undefined}>
									<span class="sr-only">{T.jejakLabel + ': '}</span>
									{T.jejak(T.tingkat[p.jejak.tingkat] ?? '', formatMs(p.jejak.ms, bahasa), formatBiaya(p.jejak.biaya, bahasa))}
								</span>
								{#if p.idPesan != null}
									<span class="obrolan__jempol">
										{#if p.nilai}
											<span role="status">{T.terimaUmpan}</span>
										{:else}
											<button type="button" aria-label={T.jempolNaik} title={T.jempolNaik} onclick={() => beriJempol(p, 1)}>
												{#if PiThumbsUpBold}<Ikon ikon={PiThumbsUpBold} />{/if}
											</button>
											<button type="button" aria-label={T.jempolTurun} title={T.jempolTurun} onclick={() => beriJempol(p, -1)}>
												{#if PiThumbsDownBold}<Ikon ikon={PiThumbsDownBold} />{/if}
											</button>
										{/if}
									</span>
								{/if}
							</div>
						{/if}
					</div>
				{/if}
			{/each}
			{#if (sibuk || siapkan) && !lihat.pesan.at(-1)?.teks?.length}
				<p class="obrolan__pesan obrolan__pesan--izubot obrolan__memuat" role="status">
					<span>{siapkan ? T.siapkan : T.memuat}</span>
					<span class="obrolan__titik" aria-hidden="true">
						<i></i>
						<i></i>
						<i></i>
					</span>
				</p>
			{/if}
			{#if lihat.tanyaKenal && !lihat.kenal}
				<form class="obrolan__kenal" onsubmit={kirimKenal}>
					<p class="obrolan__kenal-judul">{T.kenal.judul}</p>
					<p class="obrolan__kenal-isi">{T.kenal.isi}</p>
					<label>
						<span>{T.kenal.nama}</span>
						<input name="nama" autocomplete="name" maxlength="80" />
					</label>
					<label>
						<span>{T.kenal.perusahaan}</span>
						<input name="perusahaan" autocomplete="organization" maxlength="80" />
					</label>
					<p class="obrolan__setuju">{T.kenal.setuju}</p>
					<div class="obrolan__baris">
						<button type="submit" class="obrolan__tombol obrolan__tombol--aksi">
							{T.kenal.kirim}
						</button>
						<button type="button" class="obrolan__tombol" onclick={() => ubah((d) => ({ ...d, tanyaKenal: false, kenal: { lewati: true } }))}>
							{T.kenal.nanti}
						</button>
					</div>
				</form>
			{/if}
		</div>

		<form
			class="obrolan__form"
			onsubmit={(e) => {
				e.preventDefault();
				kirim(isi);
			}}
		>
			<label class="sr-only" for="obrolan-kolom">
				{T.tempat}
			</label>
			<textarea
				id="obrolan-kolom"
				bind:this={kolom}
				rows="1"
				bind:value={isi}
				maxlength={PANJANG_MAKS}
				placeholder={T.tempat}
				oninput={(e) => {
					if (e.currentTarget.value.length === 1) onReaksi?.({ jenis: 'mengetik' });
				}}
				onkeydown={(e) => {
					if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
						e.preventDefault();
						kirim(isi);
					}
				}}
			></textarea>
			<button type="submit" class="obrolan__kirim" aria-label={T.kirim} title={T.kirim} disabled={sibuk || siapkan || !isi.trim() || sisa <= 0} aria-busy={sibuk || siapkan}>
				{#if PiPaperPlaneRightBold}<Ikon ikon={PiPaperPlaneRightBold} />{/if}
			</button>
		</form>
		<p class="obrolan__privasi">
			{T.privasi}{#if sisa <= 10}<span class="obrolan__sisa">{' ' + T.sisa(Math.max(0, sisa))}</span>{/if}
		</p>
		<div bind:this={wadahTs} class="obrolan__ts"></div>
	</section>
{/if}
