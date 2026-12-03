// Bahasa yang dipangkas di ADR 0002 (de, ja, nl) tetap punya tautan lama di luar sana.
// Situs lama mengalihkannya permanen ke /en dengan sisa path yang sama; situs baru juga.
export const LOKAL_LAMA = ['de', 'ja', 'nl'];

/**
 * @param {URL} url
 * @returns {string | null} tujuan pengalihan, atau null bila bukan path bahasa lama
 */
export function alihLokalLama(url) {
	const m = url.pathname.match(/^\/([a-z]{2})(\/.*)?$/);
	if (!m || !LOKAL_LAMA.includes(m[1])) return null;
	return `/en${m[2] ?? ''}${url.search}`;
}
