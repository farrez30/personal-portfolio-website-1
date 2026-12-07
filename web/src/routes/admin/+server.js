import { halamanAdmin } from '#lib/admin/halaman.js';
import { alamatProxy } from '#lib/admin/proxy.js';

const KEPALA = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' };

export const GET = () => {
	if (!alamatProxy(process.env.ADMIN_API_ASAL)) {
		return new Response('Admin belum tersambung ke proxy login (ADMIN_API_ASAL kosong atau salah).', {
			status: 503,
			headers: { ...KEPALA, 'content-type': 'text/plain; charset=utf-8' }
		});
	}
	return new Response(halamanAdmin(), { headers: { ...KEPALA, 'content-type': 'text/html; charset=utf-8' } });
};
