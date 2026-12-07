<script>
	// Port CeritaKerja.jsx: cerita gulir di antara hero dan rak (ADR 0011, v4 di ADR 0016).
	// Imersif: kamera dunia toko berhenti di satu benda per bab; tiap bab setinggi BOBOT dan teksnya
	// menempel di kiri (atau di bawah pada HP). Ringan: render benda yang sama sebagai gambar yang
	// bergerak pelan mengikuti --p. Gerak dikurangi: teks dan gambar dalam keadaan akhir.
	import '../../../../components/cerita/cerita.css';
	import { gsap } from 'gsap';
	import { ScrollTrigger } from 'gsap/ScrollTrigger';
	import { SplitText } from 'gsap/SplitText';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale, localizeHref } from '#lib/paraglide/runtime.js';
	import { modeKini } from '#lib/mode.svelte.js';
	import Ikon from '#lib/komponen/Ikon.svelte';
	import { PiArrowDownBold } from '#lib/ikon.js';
	import { BAB } from '../../../../content/cerita.js';
	import { PROYEK } from '../imersif/bersama.js';

	// Tinggi tiap blok dalam layar (Imersif): cukup lama untuk momen benda di dunia toko.
	// Babak rilis paling panjang: kotak CD masuk satu per satu.
	/** @type {Record<string, number>} */
	const BOBOT = { pembuka: 0.9, ide: 1.2, rencana: 1, bentuk: 1.4, fondasi: 1.2, bangun: 1.2, progres: 1.2, rapi: 1, andal: 1.2, aman: 1.2, rilis: 2.4 };

	const lokal = /** @type {'id' | 'en'} */ (getLocale());
	/** @param {string} slug */
	const cariProyek = (slug) => PROYEK.find((/** @type {any} */ p) => p.slug === slug) ?? null;

	/** @type {HTMLElement | undefined} */
	let akar = $state();
	let dunia = $state(false);
	let tampil = $state(false);
	let aktif = $state(-1);

	const mode = $derived(modeKini());

	// Seksi di layar: penanda bab muncul, dan pemutar musik menciut ke cakram (event "cerita")
	// supaya tidak menutupi judul bab.
	$effect(() => {
		const el = akar;
		if (!el) return;
		const io = new IntersectionObserver(([e]) => {
			tampil = e.isIntersecting;
			window.dispatchEvent(new CustomEvent('cerita', { detail: { tampil: e.isIntersecting } }));
		});
		io.observe(el);
		return () => {
			io.disconnect();
			window.dispatchEvent(new CustomEvent('cerita', { detail: { tampil: false } }));
		};
	});

	// Tinggi kotak teks tiap bab (--tinggi), supaya posisi tempelnya naik di layar pendek dan
	// kotak yang tinggi tidak terpotong di bawah (cerita.css).
	$effect(() => {
		const el = akar;
		if (!el || !dunia) return;
		const ro = new ResizeObserver((isi) => {
			for (const e of isi) /** @type {HTMLElement} */ (e.target).style.setProperty('--tinggi', `${Math.ceil(e.borderBoxSize[0].blockSize)}px`);
		});
		el.querySelectorAll('.bab__teks').forEach((t) => ro.observe(t));
		return () => ro.disconnect();
	});

	// Bab yang memuat garis tengah layar, untuk titik aktif di penanda bab.
	$effect(() => {
		const el = akar;
		if (!el) return;
		const bab = [...el.querySelectorAll('.bab')];
		const io = new IntersectionObserver(
			(isi) => {
				// Di atas bab pertama (judul seksi dan pembuka) tidak ada bab aktif, dan penanda belum tampil.
				for (const e of isi) {
					const i = bab.indexOf(e.target);
					if (e.isIntersecting) aktif = i;
					else if (aktif === i) aktif = -1;
				}
			},
			{ rootMargin: '-50% 0px -50% 0px' }
		);
		bab.forEach((b) => io.observe(b));
		return () => io.disconnect();
	});

	// Lompat ke bab: ke posisi saat teksnya sudah utuh (Imersif: sekitar 40% bab di garis tengah,
	// seperti naskah membaca progres). Lompatan langsung; kamera menyusul dengan haluskannya sendiri.
	/** @param {number} i */
	const keBab = (i) => {
		const bab = akar?.querySelectorAll('.bab')[i];
		if (!bab) return;
		const r = bab.getBoundingClientRect();
		const y = window.scrollY + r.top + (dunia ? r.height * 0.4 - innerHeight / 2 : -innerHeight * 0.12);
		window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
		/** @type {HTMLElement | null} */ (bab.querySelector('.bab__judul'))?.focus({ preventScroll: true });
	};

	$effect(() => {
		dunia = mode === 'imersif' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
	});

	// Mode Ringan: --p per bab untuk gambar styleframe. Pengganti scroll() dari motion (paket itu
	// tidak ada di web/): 0 saat awal bab menyentuh dasar layar, 1 saat tengah bab di tengah layar.
	$effect(() => {
		const el = akar;
		if (!el || dunia || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		el.dataset.gerak = '1';
		const bab = /** @type {HTMLElement[]} */ ([...el.querySelectorAll('.bab')]);
		let bingkai = 0;
		const hitung = () => {
			bingkai = 0;
			const vh = innerHeight;
			for (const b of bab) {
				const r = b.getBoundingClientRect();
				const p = (vh - r.top) / (vh / 2 + r.height / 2);
				b.style.setProperty('--p', Math.min(1, Math.max(0, p)).toFixed(4));
			}
		};
		const jadwal = () => {
			if (!bingkai) bingkai = requestAnimationFrame(hitung);
		};
		hitung();
		addEventListener('scroll', jadwal, { passive: true });
		addEventListener('resize', jadwal);
		return () => {
			cancelAnimationFrame(bingkai);
			removeEventListener('scroll', jadwal);
			removeEventListener('resize', jadwal);
			delete el.dataset.gerak;
			for (const b of bab) b.style.removeProperty('--p');
		};
	});

	// Teks bab "sampul ditegakkan" (pilihan Farrez 19 Nov 2026, opsi C; rujukan Codrops "Creating
	// 3D Scroll-Driven Text Animations with CSS and GSAP", 2025): tiap baris judul berputar masuk
	// pada sumbu bawahnya seperti CD yang ditegakkan dari bak, nomor babak berputar seperti
	// penghitung pita lalu berhenti di nomornya, isi muncul kata demi kata. Digosok gulir.
	// SplitText memberi aria-label pada judul dan isi; angka nomor yang diacak sudah aria-hidden.
	$effect(() => {
		const el = akar;
		const dunia_ = dunia;
		if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		gsap.registerPlugin(ScrollTrigger, SplitText);
		/** @type {(() => void)[]} */
		const pulih = [];
		const ctx = gsap.context(() => {
			for (const bab of /** @type {HTMLElement[]} */ ([...el.querySelectorAll('.bab')])) {
				const judul = /** @type {HTMLElement} */ (bab.querySelector('.bab__judul'));
				const teks = /** @type {HTMLElement} */ (bab.querySelector('.bab__teks'));
				const pecah = SplitText.create(judul, { type: 'lines', aria: 'auto' });
				const awal = dunia_ ? 'top 58%' : 'top 85%';
				const akhir = dunia_ ? 'top 38%' : 'top 55%';
				gsap.set(judul, { perspective: 600 });
				gsap.from(pecah.lines, {
					rotateX: -88,
					opacity: 0,
					transformOrigin: '50% 100% -20px',
					stagger: 0.09,
					ease: 'back.out(1.4)',
					scrollTrigger: { trigger: dunia_ ? bab : teks, start: awal, end: akhir, scrub: 0.8 }
				});
				// Yang diacak hanya angka yang terlihat (span aria-hidden); kalimat untuk pembaca layar
				// ada di span sr-only di sebelahnya dan tidak disentuh.
				const nomor = bab.querySelector(".bab__nomor [aria-hidden='true']");
				if (nomor) {
					const asli = nomor.textContent ?? '';
					pulih.push(() => (nomor.textContent = asli));
					// Angka acak ditentukan oleh progres, jadi gulir maju dan mundur memberi urutan yang sama.
					const pita = { t: 0 };
					gsap.to(pita, {
						t: 1,
						ease: 'none',
						scrollTrigger: { trigger: dunia_ ? bab : teks, start: awal, end: akhir, scrub: 0.8 },
						onUpdate() {
							const langkah = Math.floor(pita.t * 24);
							const isi = pita.t >= 0.75 || pita.t <= 0 ? asli : asli.replace(/\d/g, (_, i) => String((langkah * 7 + i * 3) % 10));
							// Tulis ke DOM hanya saat angkanya berganti (24 kali sepanjang rentang), bukan tiap
							// bingkai gulir: tiap penulisan textContent memicu tata letak ulang.
							if (nomor.textContent !== isi) nomor.textContent = isi;
						}
					});
				}
				const isi = bab.querySelector('.bab__teks-isi');
				if (isi) {
					const kata = SplitText.create(isi, { type: 'words', aria: 'auto' });
					gsap.from(kata.words, {
						opacity: 0,
						y: 6,
						stagger: 0.012,
						ease: 'power2.out',
						scrollTrigger: { trigger: dunia_ ? bab : teks, start: dunia_ ? 'top 50%' : 'top 80%', end: dunia_ ? 'top 24%' : 'top 46%', scrub: 0.8 }
					});
				}
				if (dunia_)
					gsap.from(teks, {
						opacity: 0,
						y: 48,
						ease: 'power3.out',
						scrollTrigger: { trigger: bab, start: 'top 60%', end: 'top 32%', scrub: 0.8 }
					});
				// Di soundstage, teks bab pergi sebelum teks bab berikutnya datang, jadi dua bab tidak
				// pernah bertumpuk di atas panel. Bab terakhir tetap tinggal dan berganti warna mengikuti
				// layar yang memutih ke rak.
				// Pudar-keluar memakai pembungkus, bukan panel teks yang sama dengan pudar-masuk, supaya
				// dua tween tidak memperebutkan opacity yang sama.
				if (dunia_ && !bab.classList.contains('bab--rilis'))
					gsap.to(bab.querySelector('.bab__isi'), {
						opacity: 0,
						y: -32,
						ease: 'power2.in',
						immediateRender: false,
						scrollTrigger: { trigger: bab, start: 'bottom 92%', end: 'bottom 64%', scrub: 0.8 }
					});
				gsap.from(teks.querySelectorAll('.bab__nomor, .bab__bukti, .bab__keluhan li, .bab__ke-rak'), {
					y: 28,
					opacity: 0,
					stagger: 0.07,
					ease: 'power3.out',
					scrollTrigger: { trigger: dunia_ ? bab : teks, start: dunia_ ? 'top 50%' : 'top 80%', end: dunia_ ? 'top 18%' : 'top 40%', scrub: 0.8 }
				});
			}
			const pembuka = el.querySelector('.cerita-pembuka__judul');
			if (pembuka) {
				const huruf = SplitText.create(pembuka, { type: 'chars,words', mask: 'chars', aria: 'hidden' });
				gsap.from(huruf.chars, {
					yPercent: 120,
					rotate: 8,
					stagger: 0.025,
					ease: 'power4.out',
					scrollTrigger: { trigger: pembuka, start: 'top 85%', end: 'top 35%', scrub: 0.6 }
				});
			}
		}, el);
		const segar = requestAnimationFrame(() => ScrollTrigger.refresh());
		return () => {
			cancelAnimationFrame(segar);
			ctx.revert();
			pulih.forEach((f) => f());
		};
	});
</script>

<section id="cerita" bind:this={akar} class="cerita-kerja {dunia ? 'cerita-kerja--dunia' : ''}" aria-labelledby="cerita-judul">
	<div class="wadah cerita-kerja__kepala">
		<h2 id="cerita-judul" class="mono cerita-kerja__judul">{m.cerita_judul()}</h2>
		<a href="#rak" class="cerita-kerja__lewati">{m.cerita_lewati()}</a>
	</div>

	<nav class="cerita-rel {tampil && aktif >= 0 ? 'is-tampil' : ''}" aria-label={m.cerita_rel()}>
		<ol>
			{#each BAB as b, i (b.id)}
				<li>
					<button
						type="button"
						class="cerita-rel__titik"
						aria-current={i === aktif ? 'step' : undefined}
						aria-label={m.cerita_keBab({ n: i + 1, judul: b.judul[lokal] })}
						title="{i + 1}. {b.judul[lokal]}"
						tabindex={tampil && aktif >= 0 ? 0 : -1}
						onclick={() => keBab(i)}
					></button>
				</li>
			{/each}
		</ol>
	</nav>

	{#if dunia}
		<div class="cerita-pembuka" data-babak="pembuka" style="--bobot: {BOBOT.pembuka}" aria-hidden="true">
			<p class="wadah cerita-pembuka__judul">{m.cerita_judul()}</p>
		</div>
	{/if}

	<ol class="cerita-kerja__daftar">
		{#each BAB as b, i (b.id)}
			<li class="bab bab--{b.id}" aria-labelledby="bab-{b.id}" data-babak={b.id} style={dunia ? `--bobot: ${BOBOT[b.id]}` : undefined}>
				<div class="wadah bab__isi">
					<div class="bab__teks">
						<p class="mono bab__nomor">
							<span class="sr-only">{m.cerita_bab({ n: i + 1, total: BAB.length })}</span>
							<span aria-hidden="true">{`${String(i + 1).padStart(2, '0')} / ${String(BAB.length).padStart(2, '0')}`}</span>
						</p>
						<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
						<h3 id="bab-{b.id}" class="bab__judul" tabindex="-1">{b.judul[lokal]}</h3>
						<p class="bab__teks-isi">{b.isi[lokal]}</p>

						{#if b.keluhan}
							<ul class="bab__keluhan">
								{#each b.keluhan as k, j (k.slug)}
									<li style="--j: {j}">
										{#if cariProyek(k.slug)}<a href={localizeHref(`/proyek/${k.slug}`)}>{k[lokal]}</a>{:else}{k[lokal]}{/if}
									</li>
								{/each}
							</ul>
						{/if}

						{#if b.bukti || b.luar}
							<p class="bab__bukti">
								<span class="mono">{m.cerita_bukti()}:</span>{' '}
								{#each (b.bukti ?? []).filter((/** @type {string} */ slug) => cariProyek(slug)) as slug, j (slug)}
									<span>{#if j > 0}, {/if}<a href={localizeHref(`/proyek/${slug}`)}>{cariProyek(slug).judul[lokal]}</a></span>
								{/each}
								{#each b.luar ?? [] as l, j (l.href)}
									<span>{#if b.bukti?.length || j > 0}, {/if}<a href={l.href} target="_blank" rel="noopener noreferrer">{l.nama}</a></span>
								{/each}
							</p>
						{/if}

						{#if b.id === 'rilis'}
							<a href="#rak" class="tombol tombol--utama bab__ke-rak">{m.cerita_keRak()} <Ikon ikon={PiArrowDownBold} /></a>
						{/if}
					</div>
					{#if !dunia}
						<figure class="bab__gambar">
							<img src="/assets/cerita/{b.id}.webp" alt="" width={1376} height={774} loading="lazy" decoding="async" />
						</figure>
					{/if}
				</div>
			</li>
		{/each}
	</ol>
</section>
