<script>
	// Port PemutarMusik.jsx: satu pemutar musik untuk kedua mode, dari rekaman berlisensi bebas di /musik
	// (ADR 0022). Elemen audio dibuat saat musik pertama kali diputar (sendiri di interaksi pertama, atau
	// lewat tombol), jadi sebelum itu tidak ada berkas yang diunduh. Satu lagu dimuat pada satu waktu.
	import '../../../../components/musik/pemutar.css';
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import {
		LAGU,
		albumMusik,
		SUASANA,
		SEMUA_SUASANA,
		SUASANA_LAGU,
		TEKS_PEMUTAR,
		antrianSuasana,
		laguBerikutnya,
		formatDurasi,
		suasanaOtomatis,
		buatPengecil
	} from './bersama.js';
	import Ikon from '#lib/komponen/Ikon.svelte';
	import { PiBrainBold, PiCoffeeBold, PiLightningBold, PiMoonStarsBold, PiMusicNotesBold, PiPauseFill, PiPlayFill, PiPlaylistBold, PiShuffleBold, PiSkipForwardFill, PiXBold } from '#lib/ikon.js';

	/** @type {{ locale: 'id' | 'en', mode?: 'imersif' | 'ringan' | null }} */
	let { locale, mode = 'imersif' } = $props();

	/** @type {Record<string, { viewBox: string, jalur: string[] }>} */
	const IKON = { otak: PiBrainBold, kopi: PiCoffeeBold, petir: PiLightningBold, bulan: PiMoonStarsBold };
	/** @param {string | null} id */
	const suasanaDari = (id) => SUASANA.find((/** @type {any} */ x) => x.id === id) ?? null;
	/** @param {any} x */
	const L = (x) => x?.[locale] ?? x?.en;
	/** @param {() => void} f */
	const aman = (f) => {
		try {
			f();
		} catch {}
	};

	let indeks = $state(0);
	// Suasana yang dipilih di daftar lagu (null = semua); antrean hanya memutar lagu bersuasana itu.
	/** @type {string | null} */
	let suasana = $state(null);
	// Suasana pilihan otomatis dari hari dan jam pengunjung; hilang begitu pengunjung memilih sendiri.
	/** @type {any} */
	let otomatis = $state(null);
	let daftarBuka = $state(false);
	const antrian = $derived(antrianSuasana(LAGU, SUASANA_LAGU, suasana));
	$effect(() => {
		/** @type {string | null} */
		let s = null;
		aman(() => (s = localStorage.getItem('musik-suasana')));
		if (suasanaDari(s)) {
			suasana = s;
			return;
		}
		// Belum pernah memilih: suasana menurut hari dan jam di perangkat pengunjung, dan lagu pertamanya
		// lagu pertama suasana itu (dipakai juga saat musik mulai sendiri).
		const o = suasanaOtomatis(new Date());
		suasana = o.suasana;
		otomatis = o;
		indeks = antrianSuasana(LAGU, SUASANA_LAGU, o.suasana)[0];
	});
	let jalan = $state(false);
	let tersembunyi = $state(false);
	// Dilipat sendiri selama buklet dibaca supaya panel tidak menutupi kolom teksnya; musik tetap jalan.
	let dilipat = $state(false);
	// Selama cerita gulir di layar, dan di HP begitu hero lewat, panel menciut ke cakram supaya tidak
	// menutupi judul dan isi seksi. Membuka cakram tetap boleh, sampai pengunjung pindah zona.
	let diCerita = $state(false);
	let lewatHero = $state(false);
	const lipatOtomatis = $derived(diCerita || lewatHero);
	let dibukaManual = $state(false);
	const sembunyi = $derived(tersembunyi || dilipat || (lipatOtomatis && !dibukaManual));
	// Tempat panel baru diketahui setelah terpasang. Sampai itu panel dan cakram tidak terlihat, supaya
	// tidak tampil di kiri bawah lalu melompat (CLS).
	let siap = $state(false);
	$effect(() => {
		if (mode) siap = true;
	});

	/** @type {HTMLAudioElement | null} */
	let audio = null;
	/** @type {HTMLElement} */
	let panel;
	/** @type {HTMLButtonElement} */
	let tombolBuka;
	/** @type {HTMLButtonElement} */
	let tombolPutar;
	/** @type {HTMLElement} */
	let piringan;
	let fokusKePanel = false;
	let mauPutar = false;
	let gagalBeruntun = 0;
	let dariCd = false;
	const lagu = $derived(LAGU[indeks]);

	// Mengecil jadi cakram (bukan hilang). Fokus yang ada di dalam panel dipindah ke cakram supaya
	// pengguna keyboard tidak kehilangan tempatnya.
	const kecilkan = () => {
		if (panel?.contains(document.activeElement)) tombolBuka?.focus();
		tersembunyi = true;
		dibukaManual = false;
	};
	const pengecil = buatPengecil({ kecilkan });

	// Terbuka: hitung mundur jalan. Mengecil: berhenti. Klik atau fokus di luar panel mengecilkannya.
	$effect(() => {
		if (sembunyi) return pengecil.berhenti();
		pengecil.mulai();
		/** @param {Event} e */
		const luar = (e) => {
			if (!panel?.contains(/** @type {Node} */ (e.target))) pengecil.luar();
		};
		document.addEventListener('pointerdown', luar, true);
		document.addEventListener('focusin', luar, true);
		return () => {
			document.removeEventListener('pointerdown', luar, true);
			document.removeEventListener('focusin', luar, true);
			pengecil.berhenti();
		};
	});

	// Dibuka lewat cakram: fokus ikut pindah ke tombol putar begitu panelnya tidak inert lagi.
	$effect(() => {
		if (sembunyi || !fokusKePanel) return;
		fokusKePanel = false;
		tombolPutar?.focus();
	});

	// Lagu berikutnya di antrean suasana; tanpa suasana sama dengan (i + 1) % LAGU.length.
	const berikutnya = () => (indeks = laguBerikutnya(indeks, antrian));
	const sebelumnya = () => (indeks = laguBerikutnya(indeks, antrian, -1));

	const elemen = () => {
		if (audio) return audio;
		const a = new Audio();
		a.preload = 'none';
		a.addEventListener('play', () => (jalan = true));
		a.addEventListener('pause', () => (jalan = false));
		a.addEventListener('playing', () => (gagalBeruntun = 0));
		a.addEventListener('ended', () => berikutnya());
		// Berkas yang gagal dimuat dilewati, tapi berhenti bila semuanya gagal (misalnya luring).
		a.addEventListener('error', () => {
			gagalBeruntun += 1;
			if (mauPutar && gagalBeruntun < LAGU.length) berikutnya();
			else mauPutar = false;
		});
		audio = a;
		return a;
	};

	const putar = () => {
		mauPutar = true;
		const a = elemen();
		if (!a.getAttribute('src')) a.src = LAGU[indeks].berkas;
		a.play().catch(() => {
			mauPutar = false;
		});
	};
	const jeda = () => {
		mauPutar = false;
		audio?.pause();
	};

	// Musik mulai sendiri di kunjungan pertama (permintaan Farrez 3 Des 2026). Browser menolak audio
	// bersuara sebelum pengunjung mengklik, mengetuk, atau menekan tombol (gulir tidak dihitung), jadi:
	// coba sekali saat terpasang, lalu putar pada interaksi pertama. Pengunjung yang pernah menjeda lewat
	// tombol tidak dipaksa lagi. Klik di pemutar sendiri dibiarkan ke tombolnya.
	$effect(() =>
		untrack(() => {
		/** @type {string | null} */
		let pilihan = null;
		aman(() => (pilihan = localStorage.getItem('musik')));
		if (pilihan === 'jeda') return;
		const coba = () => {
			if (audio && !audio.paused) return;
			putar();
		};
		coba();
		const jenis = ['pointerdown', 'keydown', 'touchend'];
		const lepas = () => jenis.forEach((j) => removeEventListener(j, pertama, true));
		/** @param {Event} e */
		function pertama(e) {
			if (/** @type {Element} */ (e.target)?.closest?.('.vinyl-player, .vinyl-reopen')) return lepas();
			lepas();
			coba();
		}
		jenis.forEach((j) => addEventListener(j, pertama, true));
		return lepas;
		})
	);

	// Pilihan lewat tombol diingat: jeda berarti jangan mulai sendiri di kunjungan berikutnya.
	const putarPengguna = () => {
		aman(() => localStorage.removeItem('musik'));
		putar();
	};
	const jedaPengguna = () => {
		aman(() => localStorage.setItem('musik', 'jeda'));
		jeda();
	};

	// Pilih lagu dari daftar: langsung diputar.
	/** @param {number} i */
	const pilihLagu = (i) => {
		aman(() => localStorage.removeItem('musik'));
		mauPutar = true;
		const a = elemen();
		if (a.getAttribute('src') !== LAGU[i].berkas) a.src = LAGU[i].berkas;
		a.play().catch(() => (mauPutar = false));
		indeks = i;
	};

	// Ganti suasana: lagu yang sedang jalan di luar suasana itu langsung diganti lagu pertamanya.
	/** @param {string | null} s */
	const pilihSuasana = (s) => {
		suasana = s;
		otomatis = null;
		aman(() => {
			if (s) localStorage.setItem('musik-suasana', s);
			else localStorage.removeItem('musik-suasana');
		});
		const baru = antrianSuasana(LAGU, SUASANA_LAGU, s);
		if (!baru.includes(indeks)) pilihLagu(baru[0]);
	};

	// Ganti lagu: hanya bila elemen audio sudah ada; sebelum itu cukup judulnya yang berganti.
	$effect(() => {
		const berkas = LAGU[indeks].berkas;
		const a = audio;
		if (!a) return;
		if (a.getAttribute('src') === berkas) return;
		a.src = berkas;
		if (mauPutar) a.play().catch(() => (mauPutar = false));
	});

	$effect(() => () => {
		audio?.pause();
		audio?.removeAttribute('src');
		audio = null;
	});

	// Kontrol di layar kunci dan notifikasi HP.
	$effect(() => {
		if (!jalan || !('mediaSession' in navigator)) return;
		const ms = navigator.mediaSession;
		ms.metadata = new MediaMetadata({ title: lagu.judul, artist: lagu.artis, album: albumMusik.judul[locale] });
		ms.setActionHandler('play', putar);
		ms.setActionHandler('pause', jeda);
		ms.setActionHandler('nexttrack', berikutnya);
		ms.setActionHandler('previoustrack', sebelumnya);
	});

	// Play dan Pause di pemutar CD saat CD musik ada di dalamnya. Hanya jeda bila putarnya juga datang
	// dari CD, supaya CD proyek tidak mematikan musik latar.
	$effect(() => {
		/** @param {Event} e */
		const dengar = (e) => {
			if (/** @type {CustomEvent} */ (e).detail?.jalan) {
				dariCd = true;
				putar();
			} else if (dariCd) {
				dariCd = false;
				jeda();
			}
		};
		addEventListener('musik', dengar);
		return () => removeEventListener('musik', dengar);
	});

	// Explainer proyek di hologram bersuara: lagu yang sedang jalan dijeda, lalu diputar lagi begitu
	// explainer berhenti, dibisukan, atau CD-nya dikeluarkan.
	let diredam = false;
	$effect(() => {
		/** @param {Event} e */
		const dengar = (e) => {
			if (/** @type {CustomEvent} */ (e).detail?.redam) {
				if (!mauPutar) return;
				diredam = true;
				jeda();
			} else if (diredam) {
				diredam = false;
				putar();
			}
		};
		addEventListener('musik:redam', dengar);
		return () => removeEventListener('musik:redam', dengar);
	});

	// Petunjuk kapur menunjuk tombol musik: panel dikecilkan dulu ke cakram supaya catatannya tidak
	// menimpa panel dan sasarannya tidak berpindah di tengah jalan.
	$effect(() => {
		addEventListener('musik:lipat', kecilkan);
		return () => removeEventListener('musik:lipat', kecilkan);
	});

	$effect(() => {
		/** @param {Event} e */
		const dengar = (e) => (dilipat = /** @type {CustomEvent} */ (e).detail?.keadaan === 'buklet');
		addEventListener('panggung', dengar);
		return () => removeEventListener('panggung', dengar);
	});

	$effect(() => {
		/** @param {Event} e */
		const dengar = (e) => (diCerita = !!(/** @type {CustomEvent} */ (e).detail?.tampil));
		addEventListener('cerita', dengar);
		return () => removeEventListener('cerita', dengar);
	});

	// Pemutar bisa hidup di layout, jadi hero dicari ulang tiap path berganti.
	$effect(() => {
		void page.url.pathname;
		const hp = matchMedia('(max-width: 600px)');
		/** @type {IntersectionObserver | undefined} */
		let io;
		const pasangAmatan = () => {
			io?.disconnect();
			const hero = document.querySelector('.gerbang');
			if (!hero || !hp.matches) return (lewatHero = false);
			// Dibaca langsung: callback pertama IntersectionObserver baru datang sebingkai kemudian.
			lewatHero = hero.getBoundingClientRect().bottom <= 0;
			io = new IntersectionObserver(([e]) => (lewatHero = !e.isIntersecting));
			io.observe(hero);
		};
		pasangAmatan();
		hp.addEventListener('change', pasangAmatan);
		return () => {
			io?.disconnect();
			hp.removeEventListener('change', pasangAmatan);
		};
	});

	$effect(() => {
		void diCerita;
		void lewatHero;
		dibukaManual = false;
	});

	// Cakram saat lagu jalan: ikon not berganti piringan mini yang berputar 33 rpm dan melambat sampai
	// berhenti saat dijeda; tiap lagu baru mulai, beberapa not kecil terbang keluar dari cakram.
	let jalanSebelum = false;
	$effect(() => {
		const kini = jalan;
		const dulu = jalanSebelum;
		jalanSebelum = kini;
		const p = piringan;
		if (!p || kini || !dulu || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const sudut = parseFloat(getComputedStyle(p).rotate) || 0;
		p.dataset.melambat = '';
		const a = p.animate([{ rotate: `${sudut}deg` }, { rotate: `${sudut + 160}deg` }], {
			duration: 1200,
			easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
			fill: 'forwards'
		});
		a.finished.then(
			() => {
				delete p.dataset.melambat;
				a.cancel();
			},
			() => {}
		);
		return () => a.cancel();
	});

	/** @type {number | null} */
	let laguTerakhir = null;
	$effect(() => {
		const i = indeks;
		if (!jalan || laguTerakhir === i) return;
		laguTerakhir = i;
		if (!tombolBuka?.classList.contains('is-shown') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		terbangkanNot(tombolBuka.getBoundingClientRect());
	});

	const labelPutar = $derived(jalan ? m.pemutar_jeda() : m.pemutar_putar());
	const aktifSuasana = $derived(suasanaDari(suasana));
	const pilihan = [
		{ id: null, label: SEMUA_SUASANA.label, ikon: PiShuffleBold },
		...SUASANA.map((/** @type {any} */ x) => ({ id: x.id, label: x.label, ikon: IKON[x.ikon] }))
	];
	const teksDaftar = $derived(TEKS_PEMUTAR.daftar[locale] ?? TEKS_PEMUTAR.daftar.en);

	// Tiga not kecil keluar dari tengah cakram bergantian, melengkung ke atas ke kiri dan kanan, berputar
	// sedikit, lalu memudar (2,4 s). Dibuat langsung di DOM.
	const BENTUK_NOT = [
		'M215.38,22.54a12,12,0,0,0-10.29-2.18l-128,32A12,12,0,0,0,68,64V167.35A40,40,0,1,0,92,204V121.37l104-26v40A40,40,0,1,0,220,172V32A12,12,0,0,0,215.38,22.54ZM52,220a16,16,0,1,1,16-16A16,16,0,0,1,52,220ZM92,96.63V73.37l104-26V70.63ZM180,188a16,16,0,1,1,16-16A16,16,0,0,1,180,188Z',
		'M210.3,56.34l-80-24A8,8,0,0,0,120,40V148.26A48,48,0,1,0,136,184V98.75l69.7,20.91A8,8,0,0,0,216,112V64A8,8,0,0,0,210.3,56.34Z'
	];
	/** @param {DOMRect} kotak */
	function terbangkanNot(kotak) {
		// Naik, kecuali cakram tepat di bawah bilah (ruang di atasnya kurang dari jarak terbang).
		const ke = kotak.top < 140 ? -1 : 1;
		for (let i = 0; i < 3; i++) {
			const n = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
			n.setAttribute('viewBox', '0 0 256 256');
			n.setAttribute('aria-hidden', 'true');
			n.classList.add('vinyl-not-terbang');
			const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
			path.setAttribute('d', BENTUK_NOT[i % 2]);
			n.append(path);
			// Cakram di tepi layar: semua not condong ke arah dalam supaya tidak terpotong.
			const dalam = kotak.left < 120 ? 1 : kotak.right > innerWidth - 120 ? -1 : 0;
			const sisi = dalam || (i % 2 ? 1 : -1);
			n.style.left = `${kotak.left + kotak.width / 2}px`;
			n.style.top = `${kotak.top + kotak.height / 2}px`;
			n.style.setProperty('--x', `${sisi * (dalam ? 14 + i * 22 : 24 + i * 14)}px`);
			n.style.setProperty('--y', `${ke * -(70 + i * 18)}px`);
			n.style.setProperty('--r', `${sisi * (12 + i * 6)}deg`);
			n.style.animationDelay = `${i * 220}ms`;
			n.addEventListener('animationend', () => n.remove());
			document.body.append(n);
		}
	}
</script>

<section
	class="vinyl-player {mode === 'imersif' ? 'vinyl-player--imersif' : ''} {lipatOtomatis ? 'vinyl-player--lipat' : ''} {sembunyi ? 'is-hidden' : ''}"
	bind:this={panel}
	data-siap={siap || undefined}
	onpointerenter={() => pengecil.tahan('pointer', true)}
	onpointerleave={() => pengecil.tahan('pointer', false)}
	onfocusin={() => pengecil.tahan('fokus', true)}
	onfocusout={() => pengecil.tahan('fokus', false)}
	onpointermove={() => pengecil.sentuh()}
	aria-label={m.pemutar_sedangDiputar()}
	aria-hidden={sembunyi}
	inert={sembunyi}
>
	<div class="vinyl-baris">
		<div class="vinyl-stage">
			<span class="tonearm {jalan ? 'tonearm--on' : ''}" aria-hidden="true"></span>
			<div class="vinyl {jalan ? 'playing' : ''}">
				<span class="vinyl__label">
					<span class="vinyl__polos"></span>
					<span class="vinyl__hole"></span>
				</span>
			</div>
		</div>

		<div class="vinyl-meta" aria-live="polite">
			<small class="vinyl-meta__now">{jalan ? m.pemutar_sedangDiputar() : m.pemutar_siap()}</small>
			<strong class="vinyl-meta__title" title={lagu.judul}>{lagu.judul}</strong>
			<!-- Nama pemain dan lisensinya: atribusi CC BY dan BY-SA selama lagu diputar. -->
			<span class="vinyl-meta__artist" title={lagu.artis}>{lagu.artis}</span>
			<a class="vinyl-meta__lisensi" href={lagu.urlLisensi} target="_blank" rel="noopener noreferrer">
				{lagu.lisensi === 'Public domain' ? m.pemutar_domainPublik() : lagu.lisensi}
			</a>
		</div>

		<div class="vinyl-controls">
			<button type="button" bind:this={tombolPutar} class="vinyl-btn" onclick={jalan ? jedaPengguna : putarPengguna} aria-label={labelPutar} title={labelPutar}>
				<Ikon ikon={jalan ? PiPauseFill : PiPlayFill} />
			</button>
			<button
				type="button"
				class="vinyl-btn"
				onclick={() => (daftarBuka = !daftarBuka)}
				aria-expanded={daftarBuka}
				aria-controls="vinyl-daftar"
				aria-label={teksDaftar}
				title={teksDaftar}
			>
				<Ikon ikon={PiPlaylistBold} />
			</button>
			<button type="button" class="vinyl-btn" onclick={berikutnya} aria-label={m.pemutar_berikutnya()} title={m.pemutar_berikutnya()}>
				<Ikon ikon={PiSkipForwardFill} />
			</button>
			<button type="button" class="vinyl-btn" onclick={kecilkan} aria-label={m.pemutar_sembunyi()} title={m.pemutar_sembunyi()}>
				<Ikon ikon={PiXBold} />
			</button>
		</div>
	</div>

	<!-- Daftar lagu: pilihan suasana (dengan satu baris vibe-nya), lalu semua lagu dengan ikon suasananya. -->
	<div id="vinyl-daftar" class="vinyl-daftar" data-buka={daftarBuka || undefined} inert={!daftarBuka}>
		<div class="vinyl-daftar__isi">
			<div class="vinyl-suasana" role="radiogroup" aria-label={L(TEKS_PEMUTAR.suasana)}>
				{#each pilihan as x (x.id ?? 'semua')}
					<button type="button" role="radio" aria-checked={suasana === x.id} class="vinyl-suasana__pil" onclick={() => pilihSuasana(x.id)}>
						<Ikon ikon={x.ikon} />
						{L(x.label)}
					</button>
				{/each}
			</div>
			<p class="vinyl-vibe" aria-live="polite">
				{#if otomatis}<span class="vinyl-vibe__otomatis">{TEKS_PEMUTAR.otomatis[locale === 'id' ? 'id' : 'en'](otomatis.hari, otomatis.bagian)}</span>{/if}
				{L((aktifSuasana ?? SEMUA_SUASANA).vibe)}
			</p>
			<!-- data-lenis-prevent: roda tetikus di atas daftar menggulir daftarnya, bukan halaman. -->
			<ol class="vinyl-lagu" data-lenis-prevent="">
				{#each LAGU as l, i (l.berkas)}
					{@const s = suasanaDari(SUASANA_LAGU[l.berkas])}
					<li data-redup={(suasana && SUASANA_LAGU[l.berkas] !== suasana) || undefined}>
						<button type="button" class="vinyl-lagu__baris" aria-current={i === indeks ? 'true' : undefined} onclick={() => pilihLagu(i)}>
							<span class="vinyl-lagu__ikon" title={s ? L(s.label) : undefined}>
								<Ikon ikon={s ? IKON[s.ikon] : PiMusicNotesBold} />
								<span class="sr-only">{s ? L(s.label) : ''}</span>
							</span>
							<span class="vinyl-lagu__judul">
								{l.judul}
								<small>{l.artis}</small>
							</span>
							<span class="vinyl-lagu__durasi">
								{#if i === indeks && jalan}<Ikon ikon={PiPlayFill} />{:else}{formatDurasi(l.durasi)}{/if}
							</span>
						</button>
					</li>
				{/each}
			</ol>
		</div>
	</div>
</section>

<button
	type="button"
	bind:this={tombolBuka}
	data-siap={siap || undefined}
	class="vinyl-reopen {jalan ? 'vinyl-reopen--putar' : ''} {mode === 'imersif' ? 'vinyl-reopen--imersif' : ''} {lipatOtomatis ? 'vinyl-reopen--lipat' : ''} {sembunyi ? 'is-shown' : ''}"
	onclick={() => {
		tersembunyi = false;
		dilipat = false;
		if (lipatOtomatis) dibukaManual = true;
		fokusKePanel = true;
	}}
	aria-expanded={!sembunyi}
	aria-label={m.pemutar_tampil()}
	title={m.pemutar_tampil()}
	aria-hidden={!sembunyi}
	tabindex={sembunyi ? 0 : -1}
>
	<Ikon ikon={PiMusicNotesBold} class="vinyl-reopen__not" />
	<span bind:this={piringan} class="vinyl-reopen__piringan" aria-hidden="true"></span>
</button>
