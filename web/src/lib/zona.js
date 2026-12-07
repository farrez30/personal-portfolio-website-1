// URL situs lama yang harus tetap hidup (slice 5, ADR 0055): zona lab dan katalog /bank diteruskan
// ke proyek Vercel masing-masing, dan beberapa alamat lama dialihkan. Aturannya diambil dari
// content/lab.js dan content/bank.js, sumber yang sama dengan next.config.mjs situs lama, jadi
// zona baru cukup ditambah di satu tempat. Situs ini jalan di ayam-pod (bukan Vercel), jadi
// rewrite tidak bisa diserahkan ke vercel.json: ia dikerjakan di hooks.server.js.
import { aturanZona } from '../../../content/lab.js';
import { aturanBank } from '../../../content/bank.js';

const AKHIRAN = /\/:path([+*])$/;

/**
 * Cocokkan satu jalur dengan pola sumber gaya Next (`/x`, `/x/:path+`, `/x/:path*`).
 * @param {string} sumber @param {string} jalur
 * @returns {string | null} sisa jalur ('' bila tanpa sisa), atau null bila tidak cocok
 */
export function cocokkan(sumber, jalur) {
	const m = sumber.match(AKHIRAN);
	if (!m) return jalur === sumber ? '' : null;
	const awal = sumber.slice(0, m.index);
	if (jalur === awal) return m[1] === '*' ? '' : null;
	if (!jalur.startsWith(awal + '/')) return null;
	const sisa = jalur.slice(awal.length + 1);
	return sisa === '' ? null : sisa;
}

/**
 * @typedef {{ source: string, destination: string, permanent?: boolean }} Aturan
 * @typedef {{ redirects: Aturan[], rewrites: Aturan[] }} Aturan2
 */

/**
 * Alamat lama yang dialihkan oleh situs lama sendiri (v5 jadi beranda, ADR 0026) atau yang tidak
 * punya padanan di situs baru dan kembali ke beranda (contoh komponen, bukan bagian cerita).
 * @param {URL} url
 * @returns {{ ke: string, permanen: boolean } | null}
 */
export function alihAlamatLama(url) {
	const m = url.pathname.match(/^\/(en|id)\/(v5|contoh-lapisan)$/);
	if (!m) return null;
	return m[2] === 'v5' ? { ke: `/${m[1]}${url.search}`, permanen: true } : { ke: `/${m[1]}`, permanen: false };
}

/**
 * Putuskan satu permintaan: dialihkan, diteruskan ke zona, atau bukan urusan zona (null).
 * @param {URL} url
 * @param {Aturan2} [aturan]
 * @returns {{ jenis: 'alih', ke: string, permanen: boolean } | { jenis: 'teruskan', ke: string } | null}
 */
export function putuskan(url, aturan = { ...aturanZona(), rewrites: [...aturanZona().rewrites, ...aturanBank().rewrites] }) {
	const lama = alihAlamatLama(url);
	if (lama) return { jenis: 'alih', ...lama };
	for (const r of aturan.redirects) {
		if (cocokkan(r.source, url.pathname) !== null) return { jenis: 'alih', ke: r.destination + url.search, permanen: !!r.permanent };
	}
	for (const r of aturan.rewrites) {
		const sisa = cocokkan(r.source, url.pathname);
		if (sisa === null) continue;
		const tujuan = r.destination.replace(AKHIRAN, sisa ? '/' + sisa : '');
		return { jenis: 'teruskan', ke: tujuan + url.search };
	}
	return null;
}

/**
 * Jalur yang tidak diberi awalan bahasa (sama dengan pengecualian matcher proxy.js situs lama:
 * api, admin, lab/<zona>, bank). /lab sendiri tetap berbahasa.
 * @param {string} jalur
 */
export const tanpaBahasa = (jalur) => /^\/(admin|api|bank)(\/|$)/.test(jalur) || /^\/lab\//.test(jalur);

const HOP = new Set(['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailer', 'transfer-encoding', 'upgrade', 'host', 'content-length']);

/**
 * Teruskan permintaan ke zona dan kembalikan jawabannya apa adanya. Cookie ikut (zona bank-gerak
 * bertanya /api/bank/sesi dengan cookie tamu). fetch sudah membuka kompresi, jadi
 * content-encoding dan content-length dibuang dari jawaban.
 * @param {Request} request @param {string} tujuan
 * @param {typeof fetch} [ambil]
 */
export async function teruskan(request, tujuan, ambil = fetch) {
	const kepala = new Headers();
	for (const [k, v] of request.headers) if (!HOP.has(k)) kepala.set(k, v);
	kepala.set('x-forwarded-host', new URL(request.url).host);
	const ada = request.method !== 'GET' && request.method !== 'HEAD';
	/** @type {RequestInit & { duplex?: string }} */
	const opsi = { method: request.method, headers: kepala, redirect: 'manual', signal: AbortSignal.timeout(15000) };
	if (ada) Object.assign(opsi, { body: request.body, duplex: 'half' });
	let r;
	try {
		r = await ambil(tujuan, opsi);
	} catch {
		return new Response('Halaman ini sedang tidak bisa dihubungi. Coba lagi sebentar lagi.', { status: 502, headers: { 'retry-after': '30', 'content-type': 'text/plain; charset=utf-8' } });
	}
	const jawab = new Headers();
	for (const [k, v] of r.headers) if (!HOP.has(k) && k !== 'content-encoding' && k !== 'set-cookie') jawab.set(k, v);
	for (const c of r.headers.getSetCookie()) jawab.append('set-cookie', c);
	return new Response(r.status === 204 || r.status === 304 ? null : r.body, { status: r.status, statusText: r.statusText, headers: jawab });
}
