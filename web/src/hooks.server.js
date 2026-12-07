import { redirect } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import { getTextDirection } from '#lib/paraglide/runtime.js';
import { paraglideMiddleware } from '#lib/paraglide/server.js';
import { alihLokalLama } from '#lib/lokal-lama.js';

/** @type {import('@sveltejs/kit/hooks').Handle} */
export const lokalLama = ({ event, resolve }) => {
	const tujuan = alihLokalLama(event.url);
	if (tujuan) redirect(308, tujuan);
	return resolve(event);
};

// /admin (Sveltia, ADR 0051) tidak punya bahasa: tanpa pengecualian ini Paraglide mengalihkannya ke /en/admin.
/** @param {string} jalur */
export const adaJalurAdmin = (jalur) => jalur === '/admin' || jalur.startsWith('/admin/');

/** @type {import('@sveltejs/kit/hooks').Handle} */
export const paraglide = ({ event, resolve }) =>
	adaJalurAdmin(event.url.pathname) ? resolve(event) : paraglideMiddleware(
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

// Situs baru tinggal di *.vercel.app sendiri sampai setara dengan yang lama (ADR 0055), jadi
// semua halamannya noindex (app.html juga memuat meta robots).
/** @type {import('@sveltejs/kit/hooks').Handle} */
export const noindex = async ({ event, resolve }) => {
	const res = await resolve(event);
	res.headers.set('X-Robots-Tag', 'noindex, nofollow');
	return res;
};

export const urutan = [noindex, lokalLama, paraglide];
export const handle = sequence(...urutan);
