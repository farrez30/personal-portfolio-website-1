// Kemajuan gulir 0 sampai 1 sebuah seksi, setara scroll() motion dengan offset ["start start", "end end"]:
// 0 saat atas seksi menyentuh atas layar, 1 saat bawah seksi menyentuh bawah layar.
// `atas` dari getBoundingClientRect().top (relatif ke layar).
/**
 * @param {number} atas
 * @param {number} tinggi
 * @param {number} tinggiLayar
 */
export function kemajuanGulir(atas, tinggi, tinggiLayar) {
	const jarak = tinggi - tinggiLayar;
	if (jarak <= 0) return atas <= 0 ? 1 : 0;
	return Math.min(1, Math.max(0, -atas / jarak));
}
