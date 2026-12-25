import { describe, expect, it } from 'vitest';
import { padatkanGlsl, BERKAS_SHADER } from './padatkan-glsl.js';

describe('padatkan shader', () => {
	it('membuang spasi awal baris dan baris komentar di dalam string shader', () => {
		const kode = 'const f = `\n  uniform float a;\n  // penjelasan\n\t// lagi\n  void main(){}\n`;';
		expect(padatkanGlsl(kode)).toBe('const f = `\nuniform float a;\nvoid main(){}\n`;');
	});

	it('membiarkan garis miring di tengah baris dan komentar yang menutup string', () => {
		expect(padatkanGlsl('a = "https://x.id";\nb = 1; // ujung\n')).toBe('a = "https://x.id";\nb = 1; // ujung\n');
		expect(padatkanGlsl('s = `\n// tutup`;\n')).toBe('s = `\n// tutup`;\n');
	});

	it('membuang tab yang ditulis sebagai escape di string satu baris', () => {
		expect(padatkanGlsl(String.raw`a = "#ifdef X\n\tfoo();\n\t\tbar();\n#endif";`)).toBe(String.raw`a = "#ifdef X\nfoo();\nbar();\n#endif";`);
		expect(padatkanGlsl(String.raw`r = /^[ \t]*#include/;`)).toBe(String.raw`r = /^[ \t]*#include/;`);
	});

	it('hanya menyentuh three dan dunia stasiun', () => {
		for (const id of ['D:/x/node_modules/three/build/three.core.js', 'D:\\x\\components\\stasiun\\adegan.js', 'D:/x/components/stasiun/isi/isiHidup.js', 'D:/x/node_modules/three/examples/jsm/loaders/GLTFLoader.js']) expect(BERKAS_SHADER.test(id), id).toBe(true);
		for (const id of ['D:/x/node_modules/svelte/src/index.js', 'D:/x/web/src/lib/a.js', 'D:/x/components/imersif/adegan.js']) expect(BERKAS_SHADER.test(id), id).toBe(false);
	});
});
