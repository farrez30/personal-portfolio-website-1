// Logika murni Izubot.svelte yang bisa dites di Node: kunci penyimpanan, label, ambang seret, dan pemilihan
// arah transisi atau cara pulang tanpa mengulang. Isinya dipindah apa adanya dari components/izubot/Izubot.jsx.

export const LABEL = {
	id: { panggil: 'Panggil Izubot', tutup: 'Sembunyikan Izubot', sapa: 'Ngobrol dengan Izubot' },
	en: { panggil: 'Call Izubot', tutup: 'Hide Izubot', sapa: 'Chat with Izubot' }
};
export const KUNCI_TERBUKA = 'izubot:terbuka'; // sessionStorage: obrolan terbuka saat halaman dimuat ulang
export const KUNCI_ARAH = 'izubot:arah'; // sessionStorage: arah transisi terakhir, supaya tidak berulang
export const KUNCI_PULANG = 'izubot:pulang'; // sessionStorage: cara pulang terakhir
export const AMBANG_SERET = 8; // px: di bawah ini pointerup tetap dihitung klik (WCAG 2.5.2)
export const DIAM_PULANG = 8; // detik diam di lantai sebelum pulang sendiri
export const JARAK_DEKAT = 160; // px: di bawah ini pulang memakai cara pendek
const MAKS_RIWAYAT = 4;

/** Label untuk bahasa; bahasa tanpa terjemahan (de, nl, ja) jatuh ke Inggris, seperti situs lama. */
export const labelUntuk = (/** @type {string} */ bahasa) => /** @type {Record<string, typeof LABEL.en>} */ (LABEL)[bahasa] ?? LABEL.en;

/** Simpan ke penyimpanan; ditolak (mode privat, kuota) berarti pilihan hanya berlaku sampai halaman ditutup. */
export function simpan(/** @type {Pick<Storage, 'setItem'>} */ penyimpanan, /** @type {string} */ kunci, nilai = '1') {
	try {
		penyimpanan.setItem(kunci, nilai);
	} catch {
		/* penyimpanan ditolak */
	}
}

export function baca(/** @type {Pick<Storage, 'getItem'>} */ penyimpanan, /** @type {string} */ kunci) {
	try {
		return penyimpanan.getItem(kunci);
	} catch {
		return null;
	}
}

/** "a,b,,c" menjadi ["a","b","c"]; null menjadi []. */
export const riwayatDari = (/** @type {string | null | undefined} */ teks) => (teks ?? '').split(',').filter(Boolean);

/** Tambahkan nilai, simpan empat terakhir, kembalikan sebagai teks penyimpanan. */
export const riwayatBaru = (/** @type {string[]} */ riwayat, /** @type {string} */ nilai) => [...riwayat, nilai].slice(-MAKS_RIWAYAT).join(',');

/** Penunjuk sudah bergeser cukup jauh untuk dihitung seret (bukan klik). Tepat di ambang = seret. */
export const melewatiAmbangSeret = (/** @type {number} */ dx, /** @type {number} */ dy) => Math.hypot(dx, dy) >= AMBANG_SERET;

/**
 * Arah transisi berikutnya. `paksa` (?izubot-arah=, hanya dev) menang bila dikenal; selain itu `pilih` memilih
 * acak tanpa dua arah terakhir. Mengembalikan arah dan teks riwayat yang harus disimpan.
 * @param {{ simpanan: string | null, paksa?: string | null | false, daftar: string[], pilih: (riwayat: string[]) => string }} a
 */
export function tentukanArah({ simpanan, paksa, daftar, pilih }) {
	const riwayat = riwayatDari(simpanan);
	const arah = paksa && daftar.includes(paksa) ? paksa : pilih(riwayat);
	return { arah, simpanan: riwayatBaru(riwayat, arah) };
}

/**
 * Cara pulang ke dock. Dengan `lalu` (ada langkah yang menunggu) dan jarak dekat: selalu "kilau", yang paling cepat.
 * @param {{ simpanan: string | null, paksa?: string | null | false, daftar: string[], jarak: number, adaLalu: boolean, pilih: (jarak: number, riwayat: string[]) => string }} a
 */
export function tentukanCara({ simpanan, paksa, daftar, jarak, adaLalu, pilih }) {
	const riwayat = riwayatDari(simpanan);
	const cara =
		paksa && daftar.includes(paksa)
			? paksa
			: adaLalu
				? jarak < JARAK_DEKAT
					? 'kilau'
					: pilih(0, riwayat)
				: pilih(jarak, riwayat);
	return { cara, simpanan: riwayatBaru(riwayat, cara) };
}
