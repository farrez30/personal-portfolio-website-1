// Kunci situs Turnstile untuk chat Izubot. Dibaca saat server jalan (bukan saat build), dari
// TURNSTILE_SITE_KEY atau nama lama NEXT_PUBLIC_TURNSTILE_SITE_KEY. Hanya saat pengembangan lokal
// kunci uji Cloudflare ("selalu lolos") dipakai bila kosong; di produksi kosong berarti chat tanpa
// Turnstile ditolak API (perilaku sama dengan situs lama).
const KUNCI_UJI = '1x00000000000000000000AA';

/** @param {Record<string, string | undefined>} env @param {boolean} dev */
export function kunciTurnstile(env, dev) {
	const v = (env.TURNSTILE_SITE_KEY || env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '').trim();
	if (/^[0-9a-zA-Z_-]{10,64}$/.test(v)) return v;
	return dev ? KUNCI_UJI : '';
}
