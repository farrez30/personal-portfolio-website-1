/**
 * Alamat proxy login (Rust, ADR 0051) dari env ADMIN_API_ASAL. Hanya https atau localhost; garis
 * miring di akhir dibuang. Kosong atau salah bentuk berarti admin belum tersambung (null).
 * @param {string | undefined} nilai
 */
export function alamatProxy(nilai) {
	const v = (nilai ?? '').trim().replace(/\/+$/, '');
	if (!v) return null;
	try {
		const u = new URL(v);
		const lokal = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
		if (u.protocol !== 'https:' && !(lokal && u.protocol === 'http:')) return null;
		if (u.pathname !== '/' || u.search || u.hash || u.username || u.password) return null;
		return u.origin;
	} catch {
		return null;
	}
}
