// Minifier tidak menyentuh isi string, jadi spasi awal baris dan komentar di dalam shader ikut terkirim ke pengunjung
// (sekitar 1,7 KB terkompresi, sebagian besar dari three). Di berkas yang berisi shader, keduanya dibuang saat build.
// Sumber three menulis shadernya sebagai string satu baris dengan \n dan \t, jadi tab sesudah \n ikut dibuang.
// Hanya build: baris komentar JS biasa toh dibuang minifier, dan spasi awal baris tidak berarti di JS maupun GLSL.
export const BERKAS_SHADER = /[\\/](node_modules[\\/]three[\\/](build|examples[\\/]jsm)|components[\\/]stasiun)[\\/].*\.js$/;

/** @param {string} kode */
export const padatkanGlsl = (kode) => kode.replace(/\n[ \t]+/g, '\n').replace(/\n\/\/[^\n`]*(?=\n)/g, '').replace(/(\\n)(?:\\t)+/g, '$1');

export default function padatkanShader() {
	return {
		name: 'padatkan-glsl',
		apply: /** @type {const} */ ('build'),
		enforce: /** @type {const} */ ('pre'),
		/** @param {string} kode @param {string} id */
		transform(kode, id) {
			return BERKAS_SHADER.test(id) ? { code: padatkanGlsl(kode), map: null } : null;
		}
	};
}
