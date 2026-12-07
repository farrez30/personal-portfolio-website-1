// Logika polos panel obrolan Izubot (port Obrolan.jsx): semua perubahan keadaan berupa fungsi murni
// (data lama -> data baru), jadi bisa dites di Node tanpa DOM. Komponen Obrolan.svelte hanya menyambungkannya
// ke state, DOM, dan jaringan. Modul riwayat/api/aksi lama dipakai apa adanya.
import { GalatApi } from '../../../../components/izubot/obrolan/api.js';
import { jumlahTanya, MAKS_PESAN } from '../../../../components/izubot/obrolan/riwayat.js';
import { sahkan } from '../../../../components/izubot/obrolan/aksi.js';

export const KUNCI_UJI = '1x00000000000000000000AA';
export const KUNCI_PERANGKAT = 'izubot:perangkat';
export const BATAS_TANYA = 50;
export const PANJANG_MAKS = 500;
const TEKS_MAKS = 1500;

/**
 * Kunci Turnstile yang dipakai: kunci situs bila ada, di luar produksi kunci uji Cloudflare (selalu lolos),
 * di produksi tanpa kunci berarti Turnstile tidak dipakai (sesi gagal dengan galat "turnstile").
 * @param {string | undefined} kunci
 * @param {boolean} dev
 */
export const kunciEfektif = (kunci, dev) => kunci || (dev ? KUNCI_UJI : '');

/**
 * ID perangkat anonim, dibuat sekali dan disimpan; bila penyimpanan ditolak, ID sementara.
 * @param {Storage} simpanan
 * @param {() => string} [buat]
 */
export function idPerangkat(simpanan, buat = () => crypto.randomUUID()) {
	try {
		let id = simpanan.getItem(KUNCI_PERANGKAT);
		if (!id) {
			id = buat();
			simpanan.setItem(KUNCI_PERANGKAT, id);
		}
		return id;
	} catch {
		return buat();
	}
}

/**
 * Konteks halaman untuk jawaban: mode, bagian yang menutupi tengah layar, dan jalur tanpa awalan bahasa.
 * @param {Document} [dok]
 * @param {Window} [jendela]
 */
export function konteksHalaman(dok = document, jendela = window) {
	const mode = dok.documentElement.dataset.mode === 'ringan' ? 'ringan' : 'imersif';
	const bagian = [...dok.querySelectorAll('main section[id]')].find((el) => {
		const r = el.getBoundingClientRect();
		return r.top <= jendela.innerHeight / 2 && r.bottom >= jendela.innerHeight / 2;
	});
	const jalur = jendela.location.pathname.replace(/^\/(en|id|de|nl|ja)(?=\/|$)/, '') || '/';
	return { mode, bagian: (bagian?.id ?? (jendela.scrollY < 40 ? 'atas' : '')).slice(0, 40), jalur: jalur.slice(0, 100) };
}

/** @param {string} t */
export const potongPesan = (t) => t.trim().slice(0, PANJANG_MAKS);

/** @param {any} d */
export const sisaTanya = (d) => BATAS_TANYA - jumlahTanya(d);

/** Mutasi satu pesan menurut id: f(pesan) mengembalikan bagian yang digabung ke pesan itu. */
export const ubahPesan = (/** @type {any} */ d, /** @type {string} */ id, /** @type {(p: any) => any} */ f) => ({
	...d,
	pesan: d.pesan.map((/** @type {any} */ p) => (p.id === id ? { ...p, ...f(p) } : p))
});

export const tambahTamu = (/** @type {any} */ d, /** @type {string} */ id, /** @type {string} */ pesan) => ({
	...d,
	pesan: [...d.pesan, { id, peran: 'tamu', teks: pesan }].slice(-MAKS_PESAN)
});

/** Peristiwa SSE `teks` yang sah (mengandung potongan string). */
export const adalahTeks = (/** @type {{ event: string, data: any }} */ ev) => ev.event === 'teks' && typeof ev.data?.t === 'string';

/**
 * Terapkan satu peristiwa SSE ke percakapan. Peristiwa tak dikenal atau cacat tidak mengubah apa pun.
 * @param {any} d
 * @param {string} idIzubot
 * @param {{ event: string, data: any }} ev
 * @param {{ mulai: number, kini: number }} waktu
 */
export function reduksiPeristiwa(d, idIzubot, ev, { mulai, kini }) {
	const x = ev.data;
	switch (ev.event) {
		case 'mulai':
			return {
				...d,
				pesan: [...d.pesan, { id: idIzubot, peran: 'izubot', teks: '', tingkat: x?.tingkat, idPesan: x?.id_pesan, sementara: true }]
			};
		case 'teks':
			return adalahTeks(ev) ? ubahPesan(d, idIzubot, (p) => ({ teks: (p.teks + x.t).slice(0, TEKS_MAKS) })) : d;
		case 'aksi': {
			const a = sahkan(x);
			return a ? ubahPesan(d, idIzubot, () => ({ aksi: a })) : d;
		}
		case 'galat':
			return ubahPesan(d, idIzubot, () => ({ galat: x?.kode }));
		case 'selesai':
			return ubahPesan(d, idIzubot, () => ({
				sementara: false,
				jejak: { tingkat: x?.tingkat, ms: x?.ms ?? kini - mulai, biaya: x?.biaya_usd ?? 0, model: x?.model ?? null },
				idPesan: x?.id_pesan,
				sisa: x?.sisa_pesan
			}));
		default:
			return d;
	}
}

/**
 * Peristiwa untuk maskot (onReaksi) yang menyertai peristiwa SSE, atau null.
 * @param {{ event: string, data: any }} ev
 */
export function reaksiPeristiwa(ev) {
	if (ev.event === 'suasana') return { jenis: 'suasana', s: ev.data?.s };
	if (ev.event === 'galat') return { jenis: 'galat', kode: ev.data?.kode };
	return null;
}

/** Jawaban selesai tanpa galat di tengah: lepas tanda sementara, dan tawarkan kenalan sesudah dua jawaban. */
export function selesaikanJawaban(/** @type {any} */ d, /** @type {string} */ idIzubot) {
	const jawaban = d.pesan.filter((/** @type {any} */ p) => p.peran === 'izubot' && !p.galat).length;
	return {
		...d,
		pesan: d.pesan.map((/** @type {any} */ p) => (p.id === idIzubot ? { ...p, sementara: false } : p)),
		tanyaKenal: d.tanyaKenal || (jawaban >= 2 && !d.kenal)
	};
}

/** Buang gelembung jawaban yang masih kosong (galat sebelum ada teks). Yang sudah berisi dibiarkan. */
export const buangJawabanKosong = (/** @type {any} */ d, /** @type {string} */ idIzubot) => ({
	...d,
	pesan: d.pesan.filter((/** @type {any} */ p) => !(p.id === idIzubot && !p.teks))
});

/** Gelembung galat dari Izubot; `ulang` = teks tanya yang bisa dikirim ulang. */
export const tambahGalat = (/** @type {any} */ d, /** @type {string} */ kode, /** @type {string | undefined} */ ulang, /** @type {string} */ id) => ({
	...d,
	pesan: [...d.pesan, { id, peran: 'izubot', galat: kode, teks: '', ulang, sementara: true }]
});

/** Kode galat untuk ditampilkan: GalatApi membawa kodenya, apa pun yang lain dianggap masalah jaringan. */
export const kodeGalat = (/** @type {any} */ e) => (e instanceof GalatApi ? e.kode : 'jaringan');

/** Kalimat galat per bahasa; kode tak dikenal jatuh ke galat layanan. */
export const teksGalat = (/** @type {any} */ T, /** @type {string} */ kode) => T.galat[kode] ?? T.galat.layanan;

/**
 * Keadaan sesudah gagal: gelembung jawaban kosong dibuang, lalu galat ditambahkan.
 * @param {any} d
 * @param {string} idIzubot
 * @param {any} e
 * @param {string} pesan
 * @param {string} idGalat
 */
export const setelahGagal = (d, idIzubot, e, pesan, idGalat) => tambahGalat(buangJawabanKosong(d, idIzubot), kodeGalat(e), pesan, idGalat);

/** Coba lagi: buang gelembung galat itu dan pertanyaan tamu yang mendahuluinya (tepat di urutan kedua dari akhir). */
export const hapusUntukUlang = (/** @type {any} */ d, /** @type {any} */ p) => ({
	...d,
	pesan: d.pesan.filter((/** @type {any} */ x) => x.id !== p.id && !(x.peran === 'tamu' && x.teks === p.ulang && x === d.pesan.at(-2)))
});

/** Jempol: simpan nilainya; jempol naik juga memancing tawaran kenalan bila belum kenal. */
export const setelahJempol = (/** @type {any} */ d, /** @type {string} */ idPesan, /** @type {number} */ nilai) => {
	const b = ubahPesan(d, idPesan, () => ({ nilai }));
	return nilai > 0 ? { ...b, tanyaKenal: b.tanyaKenal || !b.kenal } : b;
};

/**
 * Isian kenalan dari FormData; null bila nama dan perusahaan sama-sama kosong.
 * @param {{ get: (k: string) => any }} f
 */
export function bacaKenal(f) {
	const nama = String(f.get('nama') ?? '').trim().slice(0, 80);
	const perusahaan = String(f.get('perusahaan') ?? '').trim().slice(0, 80);
	return nama || perusahaan ? { nama, perusahaan } : null;
}

/**
 * Kirim pertanyaan, dan sekali saja ulangi dengan sesi baru bila server menjawab "sesi" (kedaluwarsa).
 * Aliran yang selesai tanpa satu pun potongan teks dianggap gagal ("layanan"), bukan jawaban kosong.
 * @param {{
 *   tanya: (a: any, terima: (ev: any) => void, o: any) => Promise<void>,
 *   pastikanSesi: (paksaBaru?: boolean) => Promise<string>,
 *   pesan: string, bahasa: string, halaman: () => any,
 *   terima: (ev: { event: string, data: any }) => void,
 *   signal?: AbortSignal
 * }} a
 */
export async function tanyaDenganUlang({ tanya, pastikanSesi, pesan, bahasa, halaman, terima, signal }) {
	let dapatTeks = false;
	/** @param {{ event: string, data: any }} ev */
	const pantau = (ev) => {
		if (adalahTeks(ev)) dapatTeks = true;
		terima(ev);
	};
	const sekali = (/** @type {string} */ sesi) => tanya({ sesi, pesan, bahasa, halaman: halaman() }, pantau, { signal });
	let sesi = await pastikanSesi();
	try {
		await sekali(sesi);
	} catch (e) {
		if (!(e instanceof GalatApi && e.kode === 'sesi')) throw e;
		sesi = await pastikanSesi(true);
		await sekali(sesi);
	}
	if (!dapatTeks) throw new GalatApi('layanan', 0);
}
