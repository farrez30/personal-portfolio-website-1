import { getLocale } from '#lib/paraglide/runtime.js';

/**
 * Teks dua bahasa dari content/ ({ id, en }) menurut bahasa halaman; en bila bahasanya tidak ada.
 * @param {{ id?: string, en?: string } | null | undefined} x
 * @param {string} [lokal]
 */
export const L = (x, lokal = getLocale()) => x?.[/** @type {'id' | 'en'} */ (lokal)] ?? x?.en ?? '';
