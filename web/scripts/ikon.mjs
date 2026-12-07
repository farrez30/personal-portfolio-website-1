// Ikon situs lama (react-icons: Phosphor MIT, Simple Icons CC0) diubah jadi data jalur SVG untuk
// web/src/lib/ikon.js, supaya situs Svelte tidak butuh React atau paket ikon. Katalog teknologi
// (components/arsitektur/teknologi.js) ikut diubah ke web/src/lib/teknologi.js. Jalankan dari
// akar repo yang punya node_modules situs lama, lalu commit hasilnya:
//   node web/scripts/ikon.mjs
// tests di web/src/lib/teknologi.test.js menjaga kuncinya tetap sama dengan sumbernya.
import { registerHooks } from 'node:module';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// react-icons/pi dan /si adalah impor folder yang ditolak resolver ESM Node; arahkan ke index.js.
registerHooks({
	resolve: (s, c, n) => n(s.startsWith('react-icons/') && s.split('/').length === 2 ? `${s}/index.js` : s, c)
});
const pi = await import('react-icons/pi');
const { TEKNOLOGI, KELOMPOK, jalurIkon } = await import('../../components/arsitektur/teknologi.js');

const di = dirname(fileURLToPath(import.meta.url));

// Ikon di luar katalog teknologi yang dipakai tata letak dan halaman.
const LAIN = [
	'PiArrowRightBold',
	'PiArrowUpRightBold',
	'PiGithubLogoBold',
	'PiVinylRecordBold',
	'PiWhatsappLogo',
	'PiEnvelopeSimple',
	'PiLinkedinLogo',
	'PiGithubLogo',
	'PiSunBold',
	'PiMoonBold',
	'PiEnvelopeSimpleBold',
	'PiWhatsappLogoBold',
	'PiLinkedinLogoBold',
	// Versi Immersive (slice 4): modul lab, zoom bumi, pemutar musik.
	'PiCaretDownBold',
	'PiCaretLeftBold',
	'PiCaretRightBold',
	'PiCaretUpBold',
	'PiXBold',
	'PiMagnifyingGlassBold',
	'PiMinusBold',
	'PiPlusBold',
	'PiPlayFill',
	'PiPauseFill',
	'PiMusicNotesBold',
	'PiSkipForwardFill',
	'PiPlaylistBold',
	'PiBrainBold',
	'PiCoffeeBold',
	'PiLightningBold',
	'PiMoonStarsBold',
	'PiShuffleBold',
	// Bilah versi Immersive: jeda gerak, suara, tombol bantuan.
	'PiPauseBold',
	'PiPlayBold',
	'PiSpeakerHighBold',
	'PiSpeakerSlashBold',
	'PiQuestionBold',
	'PiArrowUpBold',
	'PiSquaresFourBold',
	'PiChatCircleDotsBold',
	'PiLightbulbBold',
	// Seksi klien versi Immersive.
	'PiHandSwipeLeftBold',
	// Arsip rak CD (slice 8): cerita kerja, pemutar rak, hologram.
	'PiArrowDownBold',
	'PiArrowsDownUpBold',
	'PiArrowsInSimpleBold',
	'PiArrowsOutSimpleBold',
	'PiDesktopBold',
	'PiGlobeBold',
	'PiSkipBackFill',
	// Chat Izubot (slice 9).
	'PiPaperPlaneRightBold',
	'PiThumbsUpBold',
	'PiThumbsDownBold',
	'PiTrashBold'
];

/** @type {Record<string, {viewBox: string, jalur: string[]}>} */
const ikon = {};
/** @param {string} nama @param {any} Ikon */
const tambah = (nama, Ikon) => {
	const { viewBox, jalur } = jalurIkon(Ikon);
	if (!jalur.length) throw new Error(`${nama}: tidak ada jalur`);
	ikon[nama] = { viewBox, jalur };
};
for (const n of LAIN) tambah(n, /** @type {any} */ (pi)[n]);

/** @type {string[]} */
const baris = [];
for (const [k, v] of Object.entries(TEKNOLOGI)) {
	tambah(v.Ikon.name, v.Ikon);
	baris.push(`\t${JSON.stringify(k)}: { nama: ${JSON.stringify(v.nama)}, ikon: IKON.${v.Ikon.name} },`);
}

const kepala = '// Dibuat oleh web/scripts/ikon.mjs dari react-icons; jangan disunting tangan.\n';
writeFileSync(
	join(di, '../src/lib/ikon.js'),
	kepala +
		'// Phosphor (MIT) dan Simple Icons (CC0). Satu ekspor per ikon supaya bundel hanya memuat yang dipakai.\n' +
		Object.entries(ikon)
			.map(([n, v]) => `export const ${n} = ${JSON.stringify(v)};\n`)
			.join('')
);
writeFileSync(
	join(di, '../src/lib/teknologi.js'),
	`${kepala}// Sumber: components/arsitektur/teknologi.js.
import * as IKON from './ikon.js';

/** @type {Record<string, {nama: {id: string, en: string}, ikon: {viewBox: string, jalur: string[]}}>} */
export const TEKNOLOGI = {
${baris.join('\n')}
};

export const KELOMPOK = ${JSON.stringify(KELOMPOK)};

/** Teknologi dalam satu langkah alur, urut sesuai data; kunci tak dikenal dilewati. @param {string[]} [kunci] */
export const teknologiDari = (kunci = []) =>
	kunci.filter((k) => TEKNOLOGI[k]).map((k) => ({ kunci: k, ...TEKNOLOGI[k] }));
`
);
console.log(Object.keys(ikon).length, 'ikon,', baris.length, 'teknologi');
