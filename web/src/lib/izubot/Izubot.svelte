<script>
	// Izubot, maskot robot kapur (ADR 0057, 0061): lapisan SVG di pojok kanan bawah, digerakkan mesin pegas sendiri.
	// Peluncur kecil selalu ada; Izubot keluar saat dipanggil, atau sekali per kunjungan menyapa sendiri. Keluar dan
	// masuknya memakai salah satu dari delapan transisi yang dipilih acak menurut konteks (transisi.js, ADR 0064).
	// Diklik, ia membuka obrolan; isi obrolan menggerakkan reaksinya (obrolan/reaksi.js). Mesin gerak, aktivitas, dan
	// transisi baru dimuat saat Izubot pertama kali keluar. Port dari components/izubot/Izubot.jsx; modul polos
	// di folder itu dipakai apa adanya.
	import '../../../../components/izubot/izubot.css';
	import { untrack } from 'svelte';
	import { dev } from '$app/environment';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import Ikon from '#lib/komponen/Ikon.svelte';
	import { PiXBold } from '#lib/ikon.js';
	import { kendaliLab } from '../../../../components/stasiun/kendaliLab.js';
	import { buatStatus, KUNCI_TUTUP, KUNCI_SAPA } from '../../../../components/izubot/status.js';
	import {
		DIAM_PULANG,
		KUNCI_ARAH,
		KUNCI_PULANG,
		KUNCI_TERBUKA,
		baca,
		labelUntuk,
		melewatiAmbangSeret,
		simpan,
		tentukanArah,
		tentukanCara
	} from './gerak.js';

	/** @type {{ kunciSitus?: string, lokal?: string }} */
	let { kunciSitus = '', lokal = undefined } = $props();

	// svelte-ignore state_referenced_locally
	const locale = lokal ?? getLocale();
	const L = labelUntuk(locale);

	// Jeda gerak situs (tombol di bilah) dari kendaliLab; di server selalu false.
	let jeda = $state(false);
	// null sampai terpasang, lalu "peluncur" | "keluar" (termasuk selama transisi keluar) | "masuk"
	/** @type {'peluncur' | 'keluar' | 'masuk' | null} */
	let keadaan = $state(null);
	let obrolan = $state(false);
	let pernahObrolan = $state(false);
	let siap = $state(false); // bingkai pertama sudah tergambar, peluncur asli boleh disembunyikan
	let pudarTr = $state(false); // gerak dikurangi atau jeda: keluar-masuk hanya memudar (CSS)
	/** @type {any} */
	let Obrolan = $state(null); // komponen panel, dimuat saat pertama dibuka
	/** @type {HTMLElement | null} */
	let akar = $state(null);
	/** @type {SVGSVGElement | null} */
	let svg = $state(null);
	/** @type {HTMLElement | null} */
	let bebas = $state(null); // pembungkus tokoh dan tombol tutup yang ikut diseret

	// Pengganti useRef: nilai yang tidak memicu gambar ulang.
	/** @type {any} */
	let status = null;
	/** @type {any} */
	let mesin = null;
	/** @type {any} */
	let gerak = null;
	/** @type {any} */
	let tr = null; // transisi berjalan: { arah, fase, mulai, bukaPada }
	let pindahFokus = false;
	/** @type {any} */
	let jamPergi = 0;
	/** @type {any[]} */
	const jamReaksi = [];
	let terakhirAktif = 0;
	/** @type {any} */
	let seret = null; // seret.js
	/** @type {any} */
	let pulang = null; // { cara, dari, mulai, lalu } saat pulang ke dock
	/** @type {any} */
	let tekan = null; // { id, x, y, aktif, rumah } penunjuk yang sedang menekan tokoh
	let abaikanKlik = false;
	let obrolanAktif = false;

	const kurangiGerak = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	const tanpaPutaran = () => kurangiGerak() || kendaliLab.get().jeda;
	const pudar = () => kurangiGerak() || kendaliLab.get().jeda;
	/** @param {string} nama */
	const paramDev = (nama) => dev && new URLSearchParams(location.search).get(nama);

	// Arah transisi: acak berbobot, tanpa dua arah terakhir kunjungan ini.
	/** @param {string} fase @param {string} sebab */
	function mulaiTransisi(fase, sebab) {
		if (pudar() || !mesin) {
			tr = null;
			return 0;
		}
		// ?izubot-arah=portal di mode dev: paksa satu arah untuk cek per bingkai (scripts/cek-izubot.mjs)
		const { arah, simpanan } = tentukanArah({
			simpanan: baca(sessionStorage, KUNCI_ARAH),
			paksa: paramDev('izubot-arah'),
			daftar: mesin.ARAH,
			pilih: (/** @type {string[]} */ riwayat) => mesin.pilihArah(sebab, riwayat)
		});
		simpan(sessionStorage, KUNCI_ARAH, simpanan);
		tr = { arah, fase, mulai: null };
		return mesin.DURASI[arah][fase];
	}

	async function muatMesin() {
		if (mesin) return mesin;
		const [p, g, t, x, s, pl] = await Promise.all([
			import('../../../../components/izubot/pegas.js'),
			import('../../../../components/izubot/gambar.js'),
			import('../../../../components/izubot/tempel.js'),
			import('../../../../components/izubot/transisi.js'),
			import('../../../../components/izubot/seret.js'),
			import('../../../../components/izubot/pulang.js')
		]);
		mesin = {
			buatGerak: p.buatGerak,
			tokoh: g.tokoh,
			TINTA: g.TINTA,
			tempel: t.tempel,
			buatPenjatah: t.buatPenjatah,
			...x,
			buatSeret: s.buatSeret,
			tindih: s.tindih,
			pulang: pl.pulang,
			pilihCara: pl.pilihCara,
			CARA_PULANG: pl.DAFTAR_CARA
		};
		return mesin;
	}

	// Keluar: muat mesin dulu (peluncur asli tetap tampil), lalu transisi. Obrolan dibuka saat Izubot hampir tiba.
	/** @param {string} sebab @param {boolean} bukaObrolan */
	async function keluar(sebab, bukaObrolan) {
		siap = false;
		await muatMesin().catch(() => null);
		const durasi = mulaiTransisi('keluar', sebab);
		pudarTr = !durasi;
		keadaan = 'keluar';
		if (bukaObrolan) {
			pernahObrolan = true;
			// panel dibuka di waktu animasi (bukan jam dinding) saat Izubot sudah tampil: 75% transisi, paling lama 1,2 s
			if (tr) {
				const t = tr;
				t.bukaPada = Math.min(durasi * 0.75, 1.2);
				// cadangan bila putaran gambar tidak jalan (tab tersembunyi)
				setTimeout(() => {
					if (t.bukaPada != null) {
						t.bukaPada = null;
						obrolan = true;
					}
				}, durasi * 1000 + 500);
			} else obrolan = true;
		}
	}

	const catatFokus = () => (pindahFokus = !!akar?.contains(document.activeElement));

	// Masuk kembali ke peluncur: transisi acak, atau pudar 220 ms bila gerak dikurangi.
	function pergi(sebab = 'tutup') {
		clearTimeout(jamPergi);
		obrolan = false;
		const durasi = mulaiTransisi('masuk', sebab);
		pudarTr = !durasi;
		keadaan = 'masuk';
		// cadangan bila putaran gambar tidak jalan (tab tersembunyi): tetap kembali ke peluncur
		jamPergi = setTimeout(() => {
			if (keadaan === 'masuk') keadaan = 'peluncur';
		}, durasi ? durasi * 1000 + 1500 : 220);
	}

	// Izubot sedang di luar dock (diseret): pulang dulu, baru lanjut. kurang: langsung ke dock.
	/** @param {(() => void) | null} lalu */
	function pulangDulu(lalu) {
		const sr = seret;
		if (!sr || sr.diRumah() || !mesin) return false;
		if (pulang) {
			pulang.lalu = lalu;
			return true;
		}
		if (sr.fase !== 'darat' || tanpaPutaran()) {
			sr.setel(0, 0);
			if (bebas) bebas.style.transform = '';
			return false;
		}
		const dari = sr.geser;
		// ?izubot-pulang=renang di mode dev: paksa satu cara untuk cek per bingkai (scripts/cek-izubot.mjs --seret)
		const { cara, simpanan } = tentukanCara({
			simpanan: baca(sessionStorage, KUNCI_PULANG),
			paksa: paramDev('izubot-pulang'),
			daftar: mesin.CARA_PULANG,
			jarak: Math.hypot(dari.x, dari.y),
			adaLalu: !!lalu,
			pilih: (/** @type {number} */ jarak, /** @type {string[]} */ riwayat) => mesin.pilihCara(jarak, riwayat)
		});
		simpan(sessionStorage, KUNCI_PULANG, simpanan);
		pulang = { cara, dari, mulai: null, lalu };
		return true;
	}

	function tutup() {
		if (keadaan !== 'keluar') return;
		if (pulangDulu(() => tutup())) return;
		catatFokus();
		status.tutup();
		simpan(localStorage, KUNCI_TUTUP);
		pergi('tutup');
	}

	// Perintah reaksi dari obrolan ke mesin gerak. Ditunda selama transisi, supaya pose transisi tidak terganggu.
	/** @param {any} peristiwa */
	async function reaksi(peristiwa) {
		terakhirAktif = performance.now();
		if (!gerak || pudar()) return;
		const { reaksi: buat } = await import('../../../../components/izubot/obrolan/reaksi.js');
		for (const [tunda, nama] of buat(peristiwa)) {
			const id = setTimeout(() => {
				if (!tr) gerak?.ke(nama);
			}, tunda * 1000);
			jamReaksi.push(id);
		}
	}

	// Jeda gerak situs: ikuti kendaliLab (pengganti useSyncExternalStore).
	$effect(() => {
		jeda = kendaliLab.get().jeda;
		return kendaliLab.dengar((/** @type {{ jeda: boolean }} */ s) => {
			jeda = s.jeda;
		});
	});

	// Panel obrolan baru dimuat saat pertama dibuka, supaya muatan awal halaman tidak bertambah.
	$effect(() => {
		if (!pernahObrolan) return;
		untrack(() => {
			if (Obrolan) return;
			import('./Obrolan.svelte').then(
				(m) => (Obrolan = m.default),
				() => {}
			);
		});
	});

	// Status awal dari penyimpanan, lalu hitung detik membaca (tab terlihat, layar pembuka sudah pergi).
	$effect(() =>
		untrack(() => {
			status = buatStatus({ ditutup: baca(localStorage, KUNCI_TUTUP) === '1', sudahDisapa: baca(sessionStorage, KUNCI_SAPA) === '1' });
			keadaan = 'peluncur';
			// obrolan terbuka sebelum halaman dimuat ulang: Izubot langsung keluar lagi dan obrolannya dibuka
			if (baca(sessionStorage, KUNCI_TERBUKA) === '1') {
				status.panggil();
				keluar('klik', true);
			}
			let t = 0;
			const id = setInterval(() => {
				if (document.hidden || 'pembuka' in document.documentElement.dataset) return;
				const hasil = status.detik(++t);
				if (hasil === 'sapa') {
					simpan(sessionStorage, KUNCI_SAPA);
					keluar('sapa', false);
				} else if (hasil === 'pulang') pergi('tutup');
			}, 1000);
			return () => {
				clearInterval(id);
				clearTimeout(jamPergi);
				jamReaksi.forEach(clearTimeout);
			};
		})
	);

	// Harus sesudah effect di atas: yang itu membaca KUNCI_TERBUKA sebelum nilai awal "0" ditulis di sini.
	$effect(() => {
		const o = obrolan;
		obrolanAktif = o;
		simpan(sessionStorage, KUNCI_TERBUKA, o ? '1' : '0');
	});

	$effect(() => {
		const k = keadaan;
		untrack(() => {
			if (!pindahFokus || k === 'masuk') return;
			pindahFokus = false;
			/** @type {HTMLElement | null | undefined} */ (akar?.querySelector(k === 'keluar' ? '.maskot__tokoh' : '.maskot__peluncur'))?.focus();
		});
	});

	// Reaksi acak saat obrolan terbuka tapi sepi.
	$effect(() => {
		const o = obrolan;
		const k = keadaan;
		if (!o || k !== 'keluar') return;
		return untrack(() => {
			let batal = false;
			let id = 0;
			terakhirAktif = performance.now();
			(async () => {
				const { jedaDiam } = await import('../../../../components/izubot/obrolan/reaksi.js');
				if (batal) return;
				const jadwal = () => {
					id = /** @type {any} */ (
						setTimeout(() => {
							if (batal) return;
							if (performance.now() - terakhirAktif > 15000) reaksi({ jenis: 'diam' });
							jadwal();
						}, jedaDiam() * 1000)
					);
				};
				jadwal();
			})();
			return () => {
				batal = true;
				clearTimeout(id);
			};
		});
	});

	// Putaran gambar: jalan selama Izubot di luar atau sedang transisi, berhenti saat jeda gerak situs; gerak
	// dikurangi cukup satu pose diam. Pemicunya hanya keadaan dan jeda; sisanya dibaca di dalam untrack.
	$effect(() => {
		const k = keadaan;
		const j = jeda;
		if (k !== 'keluar' && k !== 'masuk') return;
		return untrack(() => putar(k, j));
	});

	/** @param {'keluar' | 'masuk'} k @param {boolean} j */
	function putar(k, j) {
		let batal = false;
		let raf = 0;
		/** @type {MutationObserver | null} */
		let amati = null;
		/** @type {(() => void) | null} */
		let lepasUkur = null;
		const kurang = kurangiGerak();
		(async () => {
			const m = await muatMesin();
			if (batal || !svg) return;
			gerak ??= m.buatGerak({ acak: !kurang, benih: Math.floor(Math.random() * 1e9) });
			const g = gerak;
			const ingat = {};
			// Peluncur tiruan di SVG harus menempel tepat di atas tombol peluncur 44 px, apa pun ukuran kotak Izubot.
			const r = svg.getBoundingClientRect();
			const diamPulang = (dev && Number(new URLSearchParams(location.search).get('izubot-diam'))) || DIAM_PULANG;
			seret ??= m.buatSeret({ skala: r.width ? r.width / 120 : 1.1, kurang });
			const sr = seret;
			// rumah: kotak pembungkus saat di dock; batas seret = tepi layar relatif rumah
			let batas = { kiri: -1e4, atas: -1e4, kanan: 0, bawah: 0 };
			const ukurRumah = () => {
				if (!bebas) return;
				const b = bebas.getBoundingClientRect(),
					gs = sr.geser;
				batas = { kiri: -(b.left - gs.x), atas: -(b.top - gs.y), kanan: innerWidth - (b.right - gs.x), bawah: innerHeight - (b.bottom - gs.y) };
			};
			ukurRumah();
			addEventListener('resize', ukurRumah);
			lepasUkur = () => removeEventListener('resize', ukurRumah);
			const jari = r.width ? 22 / (r.width / 120) : 20;
			const gaya = getComputedStyle(document.documentElement);
			const warnaPeluncur = { latar: gaya.getPropertyValue('--bg-2').trim() || '#1f1e1c', garis: gaya.getPropertyValue('--line').trim() || '#3a3733' };
			const gambar = () => {
				const tinta = document.documentElement.dataset.theme === 'light';
				let hasil = null;
				const t = tr;
				if (t) {
					if (t.mulai == null) t.mulai = g.waktu;
					if (t.bukaPada != null && g.waktu - t.mulai >= t.bukaPada) {
						t.bukaPada = null;
						obrolan = true;
					}
					hasil = m.transisi(t.arah, t.fase, g.waktu - t.mulai, {
						warna: tinta ? m.TINTA : '#f5f0e6',
						...warnaPeluncur,
						id: 'izubot-tr',
						pusat: [110 - jari, 110 - jari],
						jari
					});
					if (hasil.selesai) {
						tr = null;
						if (t.bukaPada != null) obrolan = true;
						if (t.fase === 'masuk') keadaan = 'peluncur';
						else if (status?.sebab === 'sapa') g.ke('wave');
					}
				}
				// diseret, dilempar, atau pulang ke dock
				let geser = sr.geser;
				let ubahBebas = tr ? null : sr.ubah();
				const P = pulang;
				if (P && !tr) {
					if (P.mulai == null) P.mulai = g.waktu;
					const pl = m.pulang(P.cara, g.waktu - P.mulai, { dari: P.dari, skala: r.width ? r.width / 120 : 1.1, warna: tinta ? m.TINTA : '#f5f0e6', latar: warnaPeluncur.latar });
					geser = pl.geser;
					ubahBebas = { ...pl.ubah, bersih: true };
					if (!hasil) hasil = { defs: '', bungkus: '', bawah: pl.bawah, atas: pl.atas };
					if (pl.selesai) {
						pulang = null;
						sr.setel(0, 0);
						geser = { x: 0, y: 0 };
						ubahBebas = null;
						hasil = null;
						g.ke('wave');
						P.lalu?.();
					}
				}
				const pose = m.tindih(m.terapkan(g.pose(), hasil?.ubah), ubahBebas);
				const badan = m.tokoh('izubot1930', { ...pose, t: g.waktu, tBoil: kurang ? 0 : g.waktu, warna: tinta ? m.TINTA : undefined });
				if (svg) m.tempel(svg, m.susun(badan, hasil), ingat);
				if (bebas) bebas.style.transform = Math.abs(geser.x) + Math.abs(geser.y) > 0.3 ? `translate3d(${geser.x.toFixed(1)}px, ${geser.y.toFixed(1)}px, 0)` : '';
			};
			gambar();
			siap = true;
			if (kurang || j) {
				if (k === 'masuk') return; // jamPergi mengembalikan ke peluncur setelah pudar 220 ms
				amati = new MutationObserver(gambar);
				amati.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
				return;
			}
			let lalu = performance.now();
			const jatah = m.buatPenjatah();
			// layar 120 Hz ke atas: 60 sampai 90 gambar per detik cukup selagi tidak ada transisi (sama dengan JEDA_TENANG di mutu.js;
			// ditulis di sini karena impor bersama menambah satu berkas ke beranda)
			let gambarLalu = 0;
			/** @param {number} ms */
			const langkah = (ms) => {
				if (batal) return;
				// langkah tetap 1/240 s supaya pegas stabil di layar 60 maupun 120 Hz; jeda panjang (tab ditinggal) dipotong
				let sisa = Math.min(1 / 30, (ms - lalu) / 1000);
				lalu = ms;
				while (sisa > 1e-6) {
					const h = Math.min(sisa, 1 / 240);
					g.maju(h);
					sr.maju(h, batas);
					sisa -= h;
				}
				// jatuh di lantai lalu diam: pulang sendiri (lebih cepat bila obrolan terbuka)
				if (!pulang && !tr && sr.fase === 'darat' && !tekan && !sr.diRumah() && sr.waktu - sr.diamSejak > (obrolanAktif ? 0.6 : diamPulang)) pulangDulu(null);
				const sibuk = tr || pulang || sr.fase !== 'darat' || sr.ubah() !== null;
				// selama transisi semua bingkai digambar, supaya tidak ada lompatan
				if (sibuk || (ms - gambarLalu >= 10.5 && jatah.boleh())) {
					gambarLalu = ms;
					const a = performance.now();
					gambar();
					jatah.catat(performance.now() - a);
				}
				raf = requestAnimationFrame(langkah);
			};
			raf = requestAnimationFrame(langkah);
		})();
		return () => {
			batal = true;
			cancelAnimationFrame(raf);
			amati?.disconnect();
			lepasUkur?.();
		};
	}

	// Mata mengikuti kursor. Di luar jendela browser halaman tidak tahu posisi kursor, jadi yang dikirim hanya "keluar".
	$effect(() => {
		if (keadaan !== 'keluar') return;
		return untrack(() => {
			/** @param {PointerEvent} e */
			const gerakKursor = (e) => {
				const r = svg?.getBoundingClientRect();
				if (!r || e.pointerType !== 'mouse' || !gerak) return;
				gerak.penunjuk(-10 + ((e.clientX - r.left) / r.width) * 120, -10 + ((e.clientY - r.top) / r.height) * 120);
			};
			const tinggalkan = () => gerak?.penunjuk(null);
			addEventListener('pointermove', gerakKursor, { passive: true });
			document.documentElement.addEventListener('mouseleave', tinggalkan);
			return () => {
				removeEventListener('pointermove', gerakKursor);
				document.documentElement.removeEventListener('mouseleave', tinggalkan);
			};
		});
	});

	// Sebelum terpasang (dan di server) yang tampil peluncur saja, supaya tombolnya ada di HTML awal.
	const luar = $derived(keadaan === 'keluar' || keadaan === 'masuk');
	const tampilPeluncur = $derived(!luar || !siap);

	/** @param {KeyboardEvent} e */
	function saatTombol(e) {
		if (e.key !== 'Escape') return;
		const k = tekan;
		if (k?.aktif) {
			tekan = null;
			seret.batal(k.awal.x, k.awal.y);
			return;
		}
		if (obrolan) {
			obrolan = false;
			/** @type {HTMLElement | null | undefined} */ (akar?.querySelector('.maskot__tokoh'))?.focus();
		} else tutup();
	}

	/** @param {PointerEvent & { currentTarget: HTMLElement }} e */
	function saatTekan(e) {
		abaikanKlik = false;
		if (keadaan !== 'keluar' || tr || pulang || !seret || !bebas || (e.pointerType === 'mouse' && e.button !== 0)) return;
		const g = seret.geser;
		const r = bebas.getBoundingClientRect();
		tekan = { id: e.pointerId, x: e.clientX, y: e.clientY, aktif: false, awal: g, rumah: { left: r.left - g.x, top: r.top - g.y, right: r.right - g.x, bottom: r.bottom - g.y } };
	}

	/** @param {PointerEvent & { currentTarget: HTMLElement }} e */
	function saatGeser(e) {
		const k = tekan;
		if (!k || k.id !== e.pointerId || !svg || !bebas) return;
		const svgR = svg.getBoundingClientRect();
		if (!k.aktif) {
			if (!melewatiAmbangSeret(e.clientX - k.x, e.clientY - k.y)) return;
			k.aktif = true;
			e.currentTarget.setPointerCapture(e.pointerId);
			status.sentuh();
			// antena (50, 12 di koordinat tokoh) melompat ke bawah penunjuk: tokoh terangkat di kepalanya
			k.antena = [svgR.left + (60 / 120) * svgR.width - seret.geser.x, svgR.top + (22 / 120) * svgR.height - seret.geser.y];
			seret.pegang(e.clientX - k.antena[0], e.clientY - k.antena[1]);
			obrolan = false;
			return;
		}
		if (tanpaPutaran()) {
			// gerak dikurangi atau jeda: tanpa ayun dan lempar, Izubot hanya ikut penunjuk
			seret.setel(e.clientX - k.antena[0], e.clientY - k.antena[1]);
			bebas.style.transform = `translate3d(${(e.clientX - k.antena[0]).toFixed(1)}px, ${(e.clientY - k.antena[1]).toFixed(1)}px, 0)`;
		} else seret.gerak(e.clientX - k.antena[0], e.clientY - k.antena[1]);
	}

	/** @param {PointerEvent} e */
	function saatLepas(e) {
		const k = tekan;
		if (!k || k.id !== e.pointerId) return;
		tekan = null;
		if (!k.aktif) return;
		abaikanKlik = true; // pointerup setelah seret bukan klik
		if (tanpaPutaran()) {
			const g = seret.geser;
			seret.batal(g.x, g.y);
		} else seret.lepas();
	}

	function saatBatal() {
		const k = tekan;
		tekan = null;
		if (k?.aktif) seret.lepas();
	}

	function saatKlikTokoh() {
		if (keadaan !== 'keluar' || abaikanKlik) return;
		status.sentuh();
		if (
			pulangDulu(() => {
				pernahObrolan = true;
				obrolan = true;
				reaksi({ jenis: 'buka' });
			})
		)
			return;
		pernahObrolan = true;
		const o = obrolan;
		if (!o) reaksi({ jenis: 'buka' });
		obrolan = !o;
	}

	function saatKlikPeluncur() {
		if (luar || !status) return;
		catatFokus();
		status.panggil();
		keluar('klik', true);
	}
</script>

<!-- Escape menutup obrolan atau Izubot dari mana pun fokusnya di dalam maskot (seperti situs lama). -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	bind:this={akar}
	class="maskot"
	data-keadaan={keadaan}
	data-siap={siap ? '' : undefined}
	data-pudar={pudarTr ? '' : undefined}
	onkeydown={saatTombol}
>
	{#if pernahObrolan && Obrolan}
		<Obrolan
			{kunciSitus}
			bahasaAwal={locale}
			terbuka={obrolan && keadaan === 'keluar'}
			onTutup={() => {
				obrolan = false;
				/** @type {HTMLElement | null | undefined} */ (akar?.querySelector('.maskot__tokoh'))?.focus();
			}}
			onReaksi={reaksi}
		/>
	{/if}
	<div class="maskot__tempat">
		{#if luar}
			<div class="maskot__bebas" bind:this={bebas}>
				<button
					type="button"
					class="maskot__tokoh"
					aria-label={L.sapa}
					aria-expanded={obrolan}
					onclick={saatKlikTokoh}
					onpointerenter={() => status?.sentuh()}
					onfocus={() => status?.sentuh()}
					onpointerdown={saatTekan}
					onpointermove={saatGeser}
					onpointerup={saatLepas}
					onpointercancel={saatBatal}
				>
					<svg bind:this={svg} viewBox="-10 -10 120 120" aria-hidden="true" focusable="false"></svg>
				</button>
				{#if keadaan === 'keluar'}
					<button type="button" class="maskot__tutup" aria-label={L.tutup} title={L.tutup} onclick={tutup}>
						<Ikon ikon={PiXBold} />
					</button>
				{/if}
			</div>
		{/if}
		{#if tampilPeluncur}
			<button
				type="button"
				class="maskot__peluncur"
				aria-label={L.panggil}
				title={L.panggil}
				tabindex={luar ? -1 : undefined}
				onpointerenter={() => muatMesin().catch(() => {})}
				onfocus={() => muatMesin().catch(() => {})}
				onclick={saatKlikPeluncur}
			>
				<!-- Muka Izubot kecil untuk peluncur: kepala kotak, antena, dua mata, senyum. Garis memakai warna teks tema. -->
				<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
					<path d="M16 8.5 V4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
					<circle cx="16" cy="3.6" r="1.6" fill="none" stroke="currentColor" stroke-width="1.5" />
					<rect x="5.5" y="8.5" width="21" height="19" rx="5" fill="none" stroke="currentColor" stroke-width="2" />
					<circle cx="12.4" cy="16.4" r="1.7" fill="currentColor" />
					<circle cx="19.6" cy="16.4" r="1.7" fill="currentColor" />
					<path d="M12.6 21 q3.4 2.6 6.8 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
				</svg>
			</button>
		{/if}
	</div>
</div>
