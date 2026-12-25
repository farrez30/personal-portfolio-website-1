import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { cekAnggaran, median, periksa, tabel } from './gerbang-lib.mjs';

const anggaran = { nama: 'x', totalKbMaks: 1000, jsKbMaks: 300, clsMaks: 0.1, permintaanMaks: 50 };
const bagus = { status: 200, totalKb: 800, jsKb: 250, cls: 0.01, permintaan: 40, galat: 0, gagal: 0 };
const tiga = (/** @type {object} */ u = {}) => [bagus, { ...bagus, ...u }, bagus];

describe('median', () => {
	it.each([[[3, 1, 2], 2], [[1, 2, 3, 4], 2.5], [[5], 5], [[1, 100, 2], 2]])('%j → %j', (x, h) => expect(median(x)).toBe(h));
	it('mengabaikan NaN dan Infinity; kosong atau semuanya NaN jadi NaN', () => {
		expect(median([1, NaN, 3, Infinity])).toBe(2);
		expect(median([])).toBeNaN();
		expect(median([NaN, NaN])).toBeNaN();
	});
});

describe('periksa: jalur sah', () => {
	it('semua di bawah batas lolos, tanpa pelanggaran', () => {
		const r = periksa(anggaran, tiga());
		expect(r.lolos).toBe(true);
		expect(r.pelanggaran).toEqual([]);
		expect(r.median.totalKb).toBe(800);
	});
	it('tepat di batas lolos (batas termasuk)', () => {
		expect(periksa(anggaran, [{ ...bagus, totalKb: 1000, jsKb: 300, cls: 0.1, permintaan: 50 }]).lolos).toBe(true);
	});
	it('satu ukuran pencilan tidak menggagalkan karena median', () => {
		expect(periksa(anggaran, tiga({ totalKb: 5000, cls: 0.9 })).lolos).toBe(true);
	});
});

describe('periksa: gerbang tidak buta (kasus sengaja dirusak)', () => {
	it.each([
		['byte melebihi', { totalKb: 1001 }, 'totalKb'],
		['JS melebihi', { jsKb: 301 }, 'jsKb'],
		['CLS melebihi (CLS baseline lama 0,297 pun gagal)', { cls: 0.297 }, 'cls'],
		['permintaan melebihi', { permintaan: 51 }, 'permintaan']
	])('%s gagal bila median ikut naik', (_n, rusak, kunci) => {
		const r = periksa(anggaran, [{ ...bagus, ...rusak }, { ...bagus, ...rusak }, bagus]);
		expect(r.lolos).toBe(false);
		expect(r.pelanggaran.join('\n')).toContain(kunci);
	});
	it('angka hilang, undefined, atau NaN dihitung gagal, bukan lolos', () => {
		for (const rusak of [{ cls: NaN }, { totalKb: /** @type {any} */ (undefined) }, { jsKb: /** @type {any} */ ('300') }]) {
			const r = periksa(anggaran, [{ ...bagus, ...rusak }]);
			expect(r.lolos, JSON.stringify(rusak)).toBe(false);
		}
	});
	it.each([
		['status 404', { status: 404 }],
		['status 500 satu kali saja', { status: 500 }],
		['status 0 (halaman tidak termuat)', { status: 0 }],
		['galat konsol', { galat: 1 }],
		['permintaan gagal', { gagal: 2 }]
	])('%s di satu ukuran saja sudah menggagalkan', (_n, rusak) => {
		expect(periksa(anggaran, tiga(rusak)).lolos).toBe(false);
	});
	it('tidak ada ukuran sama sekali gagal', () => {
		const r = periksa(anggaran, []);
		expect(r.lolos).toBe(false);
		expect(r.pelanggaran[0]).toContain('tidak ada ukuran');
	});
	it('skenario dunia: dunia tidak siap, atau tidak dilaporkan, gagal; siap lolos', () => {
		const a = { ...anggaran, dunia: true };
		expect(periksa(a, tiga({ duniaSiap: true }).map((u) => ({ ...u, duniaSiap: true }))).lolos).toBe(true);
		expect(periksa(a, [{ ...bagus, duniaSiap: false }]).lolos).toBe(false);
		expect(periksa(a, [bagus]).lolos).toBe(false);
	});
	it('skenario non-dunia tidak peduli duniaSiap', () => {
		expect(periksa(anggaran, [{ ...bagus, duniaSiap: false }]).lolos).toBe(true);
	});
});

describe('anggaran.json', () => {
	const berkas = JSON.parse(readFileSync(new URL('./anggaran.json', import.meta.url), 'utf8'));
	it('utuh: tiga skenario baseline dengan semua batas', () => {
		const s = cekAnggaran(berkas);
		expect(s.map((x) => x.nama)).toEqual(['beranda-ringan', 'beranda-imersif', 'proyek-detail']);
		expect(s.find((x) => x.nama === 'beranda-imersif').dunia).toBe(true);
	});
	// beranda-imersif: baseline 569, dinaikkan ke 573 oleh Farrez (26 Des 2026, ADR 0073); catatannya di dokumen itu.
	it('batas sama dengan tabel baseline di docs/tulis-ulang.md', () => {
		const doc = readFileSync(new URL('../../../docs/tulis-ulang.md', import.meta.url), 'utf8');
		for (const [nama, total, js] of [['beranda-ringan', '1,918', '344'], ['beranda-imersif', '714', '573'], ['proyek-detail', '477', '344']]) {
			const s = berkas.skenario.find((/** @type {any} */ x) => x.nama === nama);
			expect(doc, `baseline ${nama}`).toContain(total);
			expect(s.jsKbMaks).toBe(Number(js));
		}
	});
	it.each([
		['kosong', {}],
		['skenario bukan larik', { skenario: 'x' }],
		['batas hilang', { skenario: [{ nama: 'a', jalur: '/en', jsKbMaks: 1, clsMaks: 1, permintaanMaks: 1 }] }],
		['batas nol', { skenario: [{ nama: 'a', jalur: '/en', totalKbMaks: 0, jsKbMaks: 1, clsMaks: 1, permintaanMaks: 1 }] }],
		['batas teks', { skenario: [{ nama: 'a', jalur: '/en', totalKbMaks: '9', jsKbMaks: 1, clsMaks: 1, permintaanMaks: 1 }] }],
		['jalur tanpa garis miring', { skenario: [{ nama: 'a', jalur: 'en', totalKbMaks: 1, jsKbMaks: 1, clsMaks: 1, permintaanMaks: 1 }] }]
	])('berkas rusak (%s) ditolak dengan galat jelas', (_n, b) => expect(() => cekAnggaran(b)).toThrow(/anggaran\.json/));
});

describe('tabel', () => {
	it('memuat nilai terhadap batas dan hasil', () => {
		const hasil = periksa(anggaran, tiga());
		const t = tabel([{ nama: 'x', hasil, anggaran }]);
		expect(t).toContain('| x | 800 / 1000 | 250 / 300 | 0.01 / 0.1 | 40 / 50 | lolos |');
		expect(tabel([{ nama: 'y', hasil: periksa(anggaran, []), anggaran }])).toContain('GAGAL');
		expect(tabel([{ nama: 'y', hasil: periksa(anggaran, []), anggaran }])).toContain('n/a');
	});
});
