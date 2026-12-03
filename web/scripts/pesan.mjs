// Teks situs lama (messages/<lokal>.json di akar repo, format next-intl) diubah ke format pesan
// inlang yang dibaca Paraglide (ADR 0054). Hasilnya web/messages/<lokal>.json, tidak di-commit:
// sumbernya tetap satu, dan setiap dev, build, dan tes menjalankan skrip ini dulu.
//
// - Kunci bertingkat jadi satu tingkat dengan "_": meta.title -> meta_title. Tanda "-" di slug
//   ikut jadi "_" supaya kuncinya bisa dipanggil sebagai m.klien_jenis_company_profile().
// - Placeholder {nama} sama di kedua format, jadi dibiarkan.
// - Plural ICU satu pesan penuh ({n, plural, one {# merek} other {# merek}}) jadi varian inlang.
//   ICU lain (select, plural bersarang, =0) ditolak supaya tidak lolos diam-diam sebagai teks.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const LOKAL = ['en', 'id'];

/** @param {string} kunci */
const rapikan = (kunci) => kunci.replaceAll('-', '_');

/**
 * @param {Record<string, unknown>} bertingkat
 * @returns {Record<string, unknown>}
 */
export function ubahPesan(bertingkat) {
	/** @type {Record<string, unknown>} */
	const hasil = {};
	/** @type {Record<string, string>} */
	const asal = {};
	/**
	 * @param {Record<string, unknown>} obj
	 * @param {string[]} jalur
	 */
	const jalan = (obj, jalur) => {
		for (const [k, v] of Object.entries(obj)) {
			const kini = [...jalur, k];
			if (v && typeof v === 'object') {
				jalan(/** @type {Record<string, unknown>} */ (v), kini);
				continue;
			}
			if (typeof v !== 'string') throw new Error(`${kini.join('.')}: bukan teks`);
			const kunci = kini.map(rapikan).join('_');
			if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(kunci)) throw new Error(`${kini.join('.')}: kunci tidak sah`);
			if (asal[kunci]) throw new Error(`${kini.join('.')} dan ${asal[kunci]} sama-sama jadi ${kunci}`);
			asal[kunci] = kini.join('.');
			hasil[kunci] = ubahTeks(v, kini.join('.'));
		}
	};
	jalan(bertingkat, []);
	return hasil;
}

const PLURAL = /^\{\s*([A-Za-z_]\w*)\s*,\s*plural\s*,(.*)\}$/s;

/**
 * @param {string} teks
 * @param {string} nama
 */
export function ubahTeks(teks, nama) {
	const plural = teks.match(PLURAL);
	if (plural) return ubahPlural(plural[1], plural[2], nama);
	if (/\{[^{}]*,/.test(teks)) throw new Error(`${nama}: bentuk ICU belum didukung: ${teks}`);
	return teks;
}

/**
 * @param {string} variabel
 * @param {string} isi
 * @param {string} nama
 */
function ubahPlural(variabel, isi, nama) {
	const pilih = `${variabel}Plural`;
	/** @type {Record<string, string>} */
	const match = {};
	const cabang = /\s*([a-z]+|=\d+)\s*\{([^{}]*)\}/gy;
	let m;
	let akhir = 0;
	while ((m = cabang.exec(isi))) {
		if (m[1].startsWith('=')) throw new Error(`${nama}: plural ${m[1]} belum didukung`);
		const kategori = m[1] === 'other' ? '*' : m[1];
		match[`${pilih}=${kategori}`] = m[2].replaceAll('#', `{${variabel}}`);
		akhir = cabang.lastIndex;
	}
	if (isi.slice(akhir).trim() || !match[`${pilih}=*`]) {
		throw new Error(`${nama}: plural tidak terbaca atau tanpa cabang other`);
	}
	return [
		{
			declarations: [`input ${variabel}`, `local ${pilih} = ${variabel}: plural`],
			selectors: [pilih],
			match
		}
	];
}

/**
 * @param {string} sumber folder messages situs lama
 * @param {string} tujuan folder messages Paraglide
 */
export function tulisSemua(sumber, tujuan) {
	mkdirSync(tujuan, { recursive: true });
	const kunci = [];
	for (const lokal of LOKAL) {
		const pesan = ubahPesan(JSON.parse(readFileSync(join(sumber, `${lokal}.json`), 'utf8')));
		kunci.push(Object.keys(pesan).sort().join());
		const isi = { $schema: 'https://inlang.com/schema/inlang-message-format', ...pesan };
		writeFileSync(join(tujuan, `${lokal}.json`), JSON.stringify(isi, null, '\t') + '\n');
	}
	if (new Set(kunci).size !== 1) throw new Error('Kunci pesan en dan id tidak sama');
	return kunci[0].split(',').length;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
	const web = join(dirname(fileURLToPath(import.meta.url)), '..');
	const n = tulisSemua(join(web, '..', 'messages'), join(web, 'messages'));
	console.log(`pesan: ${n} kunci x ${LOKAL.length} bahasa`);
}
