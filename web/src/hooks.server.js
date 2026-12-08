import { redirect } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import { getTextDirection } from '#lib/paraglide/runtime.js';
import { paraglideMiddleware } from '#lib/paraglide/server.js';
import { alihLokalLama } from '#lib/lokal-lama.js';
import { putuskan, teruskan, tanpaBahasa } from '#lib/zona.js';

/** @type {import('@sveltejs/kit/hooks').Handle} */
export const lokalLama = ({ event, resolve }) => {
	const tujuan = alihLokalLama(event.url);
	if (tujuan) redirect(308, tujuan);
	return resolve(event);
};

/** @type {import('@sveltejs/kit/hooks').Handle} */
// Alamat situs lama yang tetap hidup (slice 5): zona lab dan /bank diteruskan ke proyek Vercel
// masing-masing, v5 dan contoh-lapisan dialihkan. Sebelum Paraglide, karena zona tidak berbahasa.
/** @type {import('@sveltejs/kit/hooks').Handle} */
export const zonaLama = async ({ event, resolve }) => {
	const p = putuskan(event.url);
	if (!p) return resolve(event);
	if (p.jenis === 'alih') redirect(p.permanen ? 308 : 307, p.ke);
	return teruskan(event.request, p.ke);
};

/** @type {import('@sveltejs/kit/hooks').Handle} */
export const paraglide = ({ event, resolve }) =>
	tanpaBahasa(event.url.pathname) ? resolve(event) : paraglideMiddleware(
		event.request,
		({ request, locale }) =>
			resolve(
				{ ...event, request },
				{
					transformPageChunk: ({ html }) =>
						html.replace('%paraglide.lang%', locale).replace('%paraglide.dir%', getTextDirection(locale))
				}
			),
		{ onRedirect: tanpaGarisAkhir }
	);

// Paraglide 3.2.2 mengalihkan / ke /en/ walau trailingSlash "never": jalur cepat pola URL-nya
// tidak menormalkan garis miring. Tanpa ini, /en/ masih dialihkan sekali lagi oleh SvelteKit.
/** @param {Response} res */
function tanpaGarisAkhir(res) {
	const lokasi = res.headers.get('location');
	if (!lokasi) return;
	const url = new URL(lokasi);
	if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
		url.pathname = url.pathname.replace(/\/+$/, '');
		res.headers.set('location', url.href);
	}
}

// Situs baru noindex di mana pun ia belum jadi alamat resmi (ADR 0055): *.vercel.app, hostname uji, port lokal.
// Alamat resmi menyalakannya dengan INDEKS=1 di env layanan (deploy/web/); header dan meta robots hilang
// bersama-sama. /admin dan halaman bank menetapkan noindex sendiri dan tidak terpengaruh.
export const META_NOINDEX = '<meta name="robots" content="noindex, nofollow" />';
/** @type {import('@sveltejs/kit/hooks').Handle} */
export const noindex = async ({ event, resolve }) => {
	const indeks = process.env.INDEKS === '1';
	const res = await resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%robots%', indeks ? '' : META_NOINDEX)
	});
	if (!indeks) res.headers.set('X-Robots-Tag', 'noindex, nofollow');
	return res;
};

export const urutan = [noindex, lokalLama, zonaLama, paraglide];
export const handle = sequence(...urutan);
