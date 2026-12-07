import { buatConfig } from '#lib/admin/config.js';
import { alamatProxy } from '#lib/admin/proxy.js';

export const GET = () => {
	const asal = alamatProxy(process.env.ADMIN_API_ASAL);
	if (!asal) return new Response('ADMIN_API_ASAL kosong atau salah', { status: 503, headers: { 'cache-control': 'no-store' } });
	return new Response(JSON.stringify(buatConfig(asal), null, 2), {
		headers: { 'content-type': 'application/yaml; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' }
	});
};
