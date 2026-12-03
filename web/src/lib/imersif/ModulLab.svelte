<script>
	// Port ModulLab.jsx (bagian Lorong, mode Imersif): daftar proyek HTML yang menempel di depan modul
	// lab 3D dan menjadi pengendalinya. Hover atau fokus menyalakan loker padanannya, fokus keyboard
	// menggulir kamera ke raknya, klik atau Enter membuka panel proyek sebagai dialog (Escape, Tutup, atau
	// Back browser menutup, fokus kembali ke item daftar). State dibagi dengan dunia 3D lewat kendaliLab.
	// Kisi album mode Ringan (Rak) milik slice 1.
	import '../../../../components/stasiun/lab.css';
	// Tombol tutup panel memakai kelas .tema; di situs lama gayanya ikut termuat lewat tombol tema di bilah.
	import '../../../../components/theme/themeToggle.css';
	import { untrack } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import {
		kendaliLab,
		AWAL,
		susunLab,
		buatRel,
		titikLoker,
		gulirLoker,
		alamatPanel,
		panelDariAlamat,
		hudRuang,
		lokerRuang,
		ruangLain,
		hudTampil,
		seksiDekat,
		BUKA,
		JEDA_RUANG,
		TEKS_LAB,
		teksRuang,
		umumRuang
	} from './bersama.js';
	import Ikon from '#lib/komponen/Ikon.svelte';
	import { PiCaretDownBold, PiCaretLeftBold, PiCaretRightBold, PiCaretUpBold, PiXBold } from '#lib/ikon.js';

	/** @type {{ locale: 'id' | 'en', proyek: any[] }} */
	let { locale, proyek } = $props();

	/** @param {number} i */
	const kode = (i) => `L-${String(i + 1).padStart(2, '0')}`;
	/** @param {string} k */
	const T = (k) => /** @type {any} */ (TEKS_LAB)[k][locale];
	const kurangiGerak = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	const tegak = () => innerWidth / innerHeight < 0.8;
	/** @param {string} k */
	const pesan = (k) => /** @type {any} */ (m)[k]?.() ?? k;

	let st = $state(kendaliLab.get());
	$effect(() => kendaliLab.dengar((/** @type {any} */ s) => (st = s)));
	// st dibaca supaya nyala dihitung ulang tiap kendali berubah (nyala() membaca state kendali).
	const nyala = $derived(st && kendaliLab.nyala());

	/** @type {HTMLElement} */
	let seksi;
	/** @type {HTMLOListElement | undefined} */
	let daftar = $state();
	/** @type {HTMLElement[]} */
	const tombol = [];
	/** @type {HTMLDialogElement} */
	let dialog;
	/** @type {HTMLElement | undefined} */
	let kartu = $state();
	let umum = $state('');

	// Daftar baru muncul sesudah kamera sungguh di dalam modul lab: atas seksi sudah naik ke sepertiga
	// layar DAN adegan melapor zoom dari globe selesai (`masuk`). Bisa diciutkan jadi satu baris, dan di
	// layar tegak mulai dalam keadaan ciut.
	let dekat = $state(false);
	let ciut = $state(typeof window !== 'undefined' && innerWidth / innerHeight < 0.8);
	$effect(() => {
		const cek = () => {
			const r = seksi?.getBoundingClientRect();
			if (r) dekat = seksiDekat(r.top, innerHeight);
		};
		cek();
		addEventListener('scroll', cek, { passive: true });
		addEventListener('resize', cek);
		return () => {
			removeEventListener('scroll', cek);
			removeEventListener('resize', cek);
		};
	});

	const susunan = $derived(susunLab(proyek));
	const n = $derived(susunan.loker.length);
	const p = $derived(st.buka >= 0 ? proyek[st.buka] : null);
	const tampil = $derived(hudTampil({ dunia: st.dunia, masuk: st.masuk, dekat }));

	// Ruang (modul) yang dilihat kamera menentukan isi daftar. Saat berganti, daftar mengerut dulu
	// (JEDA_RUANG), isinya diganti, lalu tumbuh lagi; gerak dikurangi dan daftar yang tersembunyi
	// berganti seketika. Pembaca layar diberi tahu ruang dan jumlah itemnya.
	const hud = $derived(hudRuang(susunan, lokerRuang(st)));
	let ruangTampil = $state(untrack(() => hudRuang(susunLab(proyek), lokerRuang(kendaliLab.get())).ruang));
	let ganti = $state(false);
	let umumRuangKini = $state('');
	$effect(() => {
		const tujuan = hud.ruang;
		if (tujuan === ruangTampil) return;
		if (!tampil || kurangiGerak()) {
			ruangTampil = tujuan;
			return;
		}
		ganti = true;
		const id = setTimeout(() => {
			ruangTampil = tujuan;
			ganti = false;
		}, JEDA_RUANG * 1000);
		return () => clearTimeout(id);
	});
	const loker = $derived(susunan.loker.filter((/** @type {any} */ l) => l.modul === ruangTampil));
	const sebelum = $derived(ruangLain(susunan, ruangTampil, -1));
	const sesudah = $derived(ruangLain(susunan, ruangTampil, 1));
	// Tidak diumumkan saat pertama dipasang, hanya saat ruang benar-benar berganti.
	let ruangDiumumkan = -1;
	$effect(() => {
		const r = ruangTampil;
		if (ruangDiumumkan < 0) {
			ruangDiumumkan = r;
			return;
		}
		if (r === ruangDiumumkan) return;
		ruangDiumumkan = r;
		umumRuangKini = umumRuang(locale, r + 1, susunan.modul, loker.length);
	});

	// Gulir halaman sampai kamera di rak loker ke-i (dipakai saat fokus keyboard).
	/** @param {number} i */
	const keLoker = (i) => {
		if (!seksi) return;
		const r = seksi.getBoundingClientRect();
		const k = titikLoker(buatRel(susunan.rak.length, tegak()), n)[i];
		const y = gulirLoker(k, innerHeight, r.top + scrollY, r.height);
		if (Math.abs(y - scrollY) > 4) scrollTo({ top: y, behavior: kurangiGerak() ? 'auto' : 'smooth' });
	};
	// Loker yang belum terlihat: kamera langsung ke raknya dulu (gulir seketika), baru mendekat.
	/** @param {number} i */
	const gulirKeLoker = (i) => {
		if (!seksi) return;
		const r = seksi.getBoundingClientRect();
		const k = titikLoker(buatRel(susunan.rak.length, tegak()), n)[i];
		const y = gulirLoker(k, innerHeight, r.top + scrollY, r.height);
		if (Math.abs(y - scrollY) > innerHeight * 0.35) scrollTo({ top: y, behavior: 'auto' });
	};
	/** @param {number} i */
	const umumkan = (i) => (umum = `${kode(i)} ${T('dibuka')}: ${proyek[i].judul[locale]}`);
	// Panel punya alamat sendiri (?proyek=<slug>). Membuka dari daftar menambah satu entri riwayat;
	// Berikutnya menggantinya, jadi Back tetap langsung menutup panel.
	/** @param {number} i @param {boolean} [gantiEntri] */
	const bukaPanel = (i, gantiEntri = false) => {
		if (!gantiEntri) gulirKeLoker(i);
		kendaliLab.set({ buka: i });
		const s = { ...history.state, panelLab: proyek[i].slug };
		if (gantiEntri) history.replaceState(s, '', alamatPanel(location.href, proyek[i].slug));
		else history.pushState(s, '', alamatPanel(location.href, proyek[i].slug));
		umumkan(i);
	};
	const tutupPanel = () => {
		if (kendaliLab.get().buka < 0) return;
		if (history.state?.panelLab) history.back();
		else {
			// dibuka dari tautan langsung: tidak ada entri riwayat milik panel untuk dimundurkan
			history.replaceState({ ...history.state, panelLab: undefined }, '', alamatPanel(location.href, null));
			kendaliLab.set({ buka: -1 });
		}
	};

	// Back dan Forward browser mengikuti alamat: panel ditutup atau dibuka lagi.
	$effect(() => {
		const daftarProyek = proyek;
		const saatPop = () => {
			const i = panelDariAlamat(location.href, daftarProyek);
			if (i !== kendaliLab.get().buka) kendaliLab.set({ buka: i });
			if (i >= 0) umumkan(i);
		};
		addEventListener('popstate', saatPop);
		// dibuka lewat tautan ?proyek=<slug>
		const i = panelDariAlamat(location.href, daftarProyek);
		if (i >= 0) {
			gulirKeLoker(i);
			kendaliLab.set({ buka: i });
			umumkan(i);
		}
		return () => removeEventListener('popstate', saatPop);
	});

	// Kartu tumbuh dari posisi loker yang meluncur (layar dari adegan.js), sesudah kamera mendekat.
	// Diukur sebelum showModal, sama dengan urutan useLayoutEffect lalu useEffect di situs lama.
	$effect(() => {
		const buka = st.buka;
		const k = kartu;
		if (!p || !k) return;
		const asal = kendaliLab.layarLoker?.(buka);
		const r = k.getBoundingClientRect();
		const dx = asal ? asal.x - (r.left + r.width / 2) : 0;
		const dy = asal ? asal.y - (r.top + r.height / 2) : 0;
		k.style.setProperty('--dx', `${dx}px`);
		k.style.setProperty('--dy', `${dy}px`);
		// pada dialog, supaya ::backdrop ikut menunggu
		dialog?.style.setProperty('--tunda', asal && !kurangiGerak() ? `${BUKA.kartu}s` : '0s');
	});

	// Dialog bawaan: fokus masuk dan terkunci, Escape lewat oncancel. Saat ditutup fokus kembali ke item
	// daftar yang membukanya.
	let terakhir = -1;
	$effect(() => {
		const buka = st.buka;
		const ada = !!p;
		if (ada && !dialog.open) {
			terakhir = buka;
			dialog.showModal();
		}
		if (!ada && dialog.open) {
			dialog.close();
			tombol[terakhir]?.focus({ preventScroll: true });
			umum = '';
		}
	});

	// Di HP daftar menggulir sendiri: item yang menyala karena gulir tetap terlihat di dalamnya.
	$effect(() => {
		const ol = daftar;
		const li = /** @type {HTMLElement | undefined} */ (ol?.children[loker.findIndex((/** @type {any} */ l) => l.i === nyala)]);
		if (!ol || !li || st.fokus >= 0 || st.hover >= 0) return;
		if (li.offsetTop < ol.scrollTop || li.offsetTop + li.offsetHeight > ol.scrollTop + ol.clientHeight)
			ol.scrollTo({ top: li.offsetTop - ol.clientHeight / 2 + li.offsetHeight / 2 });
	});

	// Keluar dari seksi: hover dan fokus dilepas supaya loker kembali mengikuti gulir.
	$effect(() => () => {
		const s = kendaliLab.get();
		kendaliLab.set({ ...AWAL, jeda: s.jeda, dunia: s.dunia, masuk: s.masuk });
	});

	/** @param {FocusEvent} e @param {number} i */
	const saatFokus = (e, i) => {
		kendaliLab.set({ fokus: i });
		if (/** @type {Element} */ (e.target).matches(':focus-visible')) keLoker(i);
	};
	/** @param {number} i */
	const ikat = (i) => ({
		onfocus: (/** @type {FocusEvent} */ e) => saatFokus(e, i),
		onblur: () => kendaliLab.set({ fokus: -1 }),
		onpointerenter: () => kendaliLab.set({ hover: i }),
		onpointerleave: () => kendaliLab.set({ hover: -1 })
	});
	/** @param {HTMLElement} el @param {number} i */
	const simpanTombol = (el, i) => {
		tombol[i] = el;
	};
</script>

<section bind:this={seksi} id="modul-lab" class="modul-lab" aria-labelledby="modul-lab-judul" style:--bobot={1 + 0.4 * susunan.rak.length}>
	<div class="modul-lab__kendali" data-tampil={tampil ? '1' : '0'} data-ciut={ciut ? '1' : '0'}>
		<div class="modul-lab__kepala">
			<div class="modul-lab__judulwrap">
				<h2 id="modul-lab-judul" class="modul-lab__judul">{T('judul')}</h2>
				<p class="mono modul-lab__ruang" aria-hidden="true">
					{teksRuang(locale, ruangTampil + 1, susunan.modul)}
					<span class="modul-lab__titik">
						{#each { length: susunan.modul } as _, mi (mi)}
							<i data-aktif={mi === ruangTampil ? '' : undefined}></i>
						{/each}
					</span>
				</p>
			</div>
			<div class="modul-lab__tombol">
				{#if susunan.modul > 1}
					<button type="button" class="modul-lab__ciut" aria-disabled={sebelum < 0} aria-label={T('ruangSebelumnya')} onclick={() => sebelum >= 0 && keLoker(sebelum)}>
						<Ikon ikon={PiCaretLeftBold} />
					</button>
					<button type="button" class="modul-lab__ciut" aria-disabled={sesudah < 0} aria-label={T('ruangBerikutnya')} onclick={() => sesudah >= 0 && keLoker(sesudah)}>
						<Ikon ikon={PiCaretRightBold} />
					</button>
				{/if}
				<button
					type="button"
					class="modul-lab__ciut"
					aria-expanded={!ciut}
					aria-controls="modul-lab-daftar"
					aria-label={ciut ? T('bukaDaftar') : T('ciutkan')}
					onclick={() => (ciut = !ciut)}
				>
					<Ikon ikon={ciut ? PiCaretUpBold : PiCaretDownBold} />
				</button>
			</div>
		</div>
		<div class="modul-lab__isi" data-ganti={ganti ? '1' : '0'}>
			<ol bind:this={daftar} id="modul-lab-daftar" class="modul-lab__daftar" hidden={ciut}>
				{#each loker as l (l.i)}
					<li data-nyala={nyala === l.i ? '' : undefined}>
						{#if l.jenis === 'proyek'}
							<button use:simpanTombol={l.i} type="button" class="modul-lab__item" aria-haspopup="dialog" onclick={() => bukaPanel(l.i)} {...ikat(l.i)}>
								<span class="mono modul-lab__kode">{kode(l.i)}</span>
								<span class="modul-lab__nama">{proyek[l.i].judul[locale]}</span>
								<span class="modul-lab__lampu" aria-hidden="true"></span>
							</button>
						{:else if l.jenis === 'arsip'}
							<a href={localizeHref('/arsip/cd')} class="modul-lab__item modul-lab__item--kontak" {...ikat(l.i)}>
								<span class="mono modul-lab__kode">{kode(l.i)}</span>
								<span class="modul-lab__nama">{T('arsip')}</span>
								<span class="modul-lab__lampu" aria-hidden="true"></span>
							</a>
						{:else}
							<a href="#kontak" class="modul-lab__item modul-lab__item--kontak" {...ikat(l.i)}>
								<span class="mono modul-lab__kode">{kode(l.i)}</span>
								<span class="modul-lab__nama">{T('kontak')}</span>
								<span class="modul-lab__lampu" aria-hidden="true"></span>
							</a>
						{/if}
					</li>
				{/each}
			</ol>
		</div>
		<p class="sr-only" role="status">{umumRuangKini}</p>
	</div>

	<dialog
		bind:this={dialog}
		class="modul-lab__panel"
		aria-labelledby="modul-lab-panel-judul"
		oncancel={(e) => {
			e.preventDefault();
			tutupPanel();
		}}
		onclick={(e) => e.target === dialog && tutupPanel()}
	>
		{#if p}
			<div bind:this={kartu} class="modul-lab__kartu">
				<button type="button" class="tema modul-lab__tutup" onclick={tutupPanel} aria-label={m.album_tutup()}><Ikon ikon={PiXBold} /></button>
				<p class="mono modul-lab__kode">{kode(st.buka)}</p>
				<h3 id="modul-lab-panel-judul" class="modul-lab__panel-judul">{p.judul[locale]}</h3>
				<p class="mono modul-lab__meta">{pesan(`rak_jenis_${p.jenis}`)}, {pesan(`rak_status_${p.status}`)}, {p.periode}</p>
				{#if p.ilustrasi}
					<img class="modul-lab__gambar" src={p.ilustrasi} alt="" width="640" height="360" loading="lazy" decoding="async" />
				{/if}
				<p class="modul-lab__ringkas">{p.ringkas[locale]}</p>
				<div class="modul-lab__aksi">
					<a class="modul-lab__lengkap" href={localizeHref(`/proyek/${p.slug}`)}>{T('lengkap')}</a>
					<button type="button" class="modul-lab__berikutnya" onclick={() => bukaPanel((st.buka + 1) % proyek.length, true)}>{T('berikutnya')}</button>
				</div>
			</div>
		{/if}
		<!-- di dalam dialog: di luar dialog modal, isi halaman inert dan pengumumannya bisa tidak dibacakan -->
		<p class="sr-only" aria-live="polite">{umum}</p>
	</dialog>
</section>
