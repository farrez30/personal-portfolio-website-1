// Panel obrolan Izubot (port Obrolan.jsx). Logika keadaan diuji sebagai fungsi murni (obrolan-murni.js);
// aliran SSE diuji lewat fetch palsu berisi ReadableStream (potongan acak, event terbelah, galat di tengah);
// komponennya dirender di server per bahasa. Turnstile nyata, SSE nyata, fokus, dan gulir dicek di peramban.
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { GalatApi, tanya as tanyaAsli } from '../../../../components/izubot/obrolan/api.js';
import { kosong, MAKS_PESAN } from '../../../../components/izubot/obrolan/riwayat.js';
import { teks } from '../../../../components/izubot/obrolan/teks.js';
import {
	BATAS_TANYA,
	PANJANG_MAKS,
	KUNCI_UJI,
	adalahTeks,
	bacaKenal,
	buangJawabanKosong,
	hapusUntukUlang,
	idPerangkat,
	konteksHalaman,
	kodeGalat,
	kunciEfektif,
	potongPesan,
	reaksiPeristiwa,
	reduksiPeristiwa,
	selesaikanJawaban,
	setelahGagal,
	setelahJempol,
	sisaTanya,
	tambahGalat,
	tambahTamu,
	tanyaDenganUlang,
	teksGalat,
	ubahPesan
} from './obrolan-murni.js';

const { default: Obrolan } = await import('./Obrolan.svelte');

/** @param {any} props */
const html = (props) => render(Obrolan, { props: { terbuka: true, ...props } }).body.replace(/<!--.*?-->/g, '');

describe('render server', () => {
	it.each([
		['id', { pembuka: 'Halo! Aku Izubot.', tempat: 'Tanya Izubot', kirim: 'Kirim', saran: 'Farrez bikin apa saja?', judul: 'Ngobrol dengan Izubot', privasi: 'Obrolan disimpan 7 hari.' }],
		['en', { pembuka: "Hi! I'm Izubot.", tempat: 'Ask Izubot something', kirim: 'Send', saran: 'What has Farrez built?', judul: 'Chat with Izubot', privasi: 'Chats are kept for 7 days.' }]
	])('keadaan awal %s: kolom ketik, tombol kirim berlabel, saran, privasi', (bahasa, w) => {
		const h = html({ bahasaAwal: bahasa });
		expect(h).toContain('<textarea');
		expect(h).toContain('id="obrolan-kolom"');
		expect(h).toContain(`placeholder="${w.tempat}"`);
		expect(h).toMatch(new RegExp(`<button[^>]*type="submit"[^>]*aria-label="${w.kirim}"`));
		expect(h).toContain(w.pembuka);
		expect(h).toContain(w.saran);
		expect(h).toContain(w.judul);
		expect(h).toContain(w.privasi);
		expect(h).toContain('role="log"');
		expect(h).toContain('aria-live="polite"');
		expect(h).toContain('data-lenis-prevent="true"');
		expect(h).toContain('data-keadaan="buka"');
	});

	it('keadaan awal: kirim nonaktif (kolom kosong), hapus nonaktif, tanpa kartu kenalan atau konfirmasi', () => {
		const h = html({ bahasaAwal: 'en' });
		expect(h).toMatch(/obrolan__kirim"[^>]*disabled/);
		expect(h).toMatch(/obrolan__ikon"[^>]*aria-label="Clear chat"[^>]*disabled/);
		expect(h).not.toContain('obrolan__kenal');
		expect(h).not.toContain('alertdialog');
		expect(h).not.toContain('obrolan__sisa');
		expect(h).toContain('obrolan__ts');
	});

	it('bahasa selain id jatuh ke en', () => {
		expect(html({ bahasaAwal: 'de' })).toContain('Chat with Izubot');
	});

	it('tertutup dan belum pernah dibuka: tidak ada panel', () => {
		expect(html({ bahasaAwal: 'en', terbuka: false })).not.toContain('obrolan');
	});
});

describe('kunciEfektif', () => {
	it('kunci situs menang, kunci uji hanya di luar produksi, kosong di produksi', () => {
		expect(kunciEfektif('0xabc', false)).toBe('0xabc');
		expect(kunciEfektif('0xabc', true)).toBe('0xabc');
		expect(kunciEfektif('', true)).toBe(KUNCI_UJI);
		expect(kunciEfektif(undefined, true)).toBe(KUNCI_UJI);
		expect(kunciEfektif('', false)).toBe('');
	});
});

describe('potongPesan dan batas', () => {
	it('kosong dan spasi saja menjadi kosong', () => {
		expect(potongPesan('')).toBe('');
		expect(potongPesan('   \n\t ')).toBe('');
	});
	it('di-trim, panjang tepat 500 utuh, 501 dipotong', () => {
		expect(potongPesan('  halo  ')).toBe('halo');
		expect(potongPesan('a'.repeat(PANJANG_MAKS))).toHaveLength(PANJANG_MAKS);
		expect(potongPesan('a'.repeat(PANJANG_MAKS + 1))).toHaveLength(PANJANG_MAKS);
		expect(potongPesan('a'.repeat(900))).toBe('a'.repeat(PANJANG_MAKS));
	});
	it('sisaTanya menghitung hanya pesan tamu; 50 tanya = habis', () => {
		let d = kosong('en');
		expect(sisaTanya(d)).toBe(BATAS_TANYA);
		for (let i = 0; i < 49; i++) d = tambahTamu(d, `t${i}`, 'x');
		expect(sisaTanya(d)).toBe(1);
		d = tambahTamu(d, 't49', 'x');
		expect(sisaTanya(d)).toBe(0);
		d = { ...d, pesan: [...d.pesan, { id: 'c', peran: 'izubot', teks: 'j' }] };
		expect(sisaTanya(d)).toBe(0);
	});
});

describe('riwayat penuh', () => {
	it('tambahTamu memotong ke 50 pesan terakhir', () => {
		let d = kosong('en');
		for (let i = 0; i < MAKS_PESAN + 5; i++) d = tambahTamu(d, `t${i}`, `p${i}`);
		expect(d.pesan).toHaveLength(MAKS_PESAN);
		expect(d.pesan[0].id).toBe('t5');
		expect(d.pesan.at(-1).id).toBe(`t${MAKS_PESAN + 4}`);
	});
	it('ubahPesan hanya menyentuh id yang cocok dan tidak mengubah objek lama', () => {
		const d = { ...kosong('en'), pesan: [{ id: 'a', teks: '1' }, { id: 'b', teks: '2' }] };
		const e = ubahPesan(d, 'b', () => ({ teks: '3' }));
		expect(e.pesan.map((p) => p.teks)).toEqual(['1', '3']);
		expect(d.pesan[1].teks).toBe('2');
		expect(ubahPesan(d, 'zzz', () => ({ teks: 'x' })).pesan).toEqual(d.pesan);
	});
});

describe('reduksiPeristiwa', () => {
	const w = { mulai: 1000, kini: 1250 };
	const ev = (/** @type {string} */ event, /** @type {any} */ data) => ({ event, data });
	const awal = () => tambahTamu(kosong('en'), 't1', 'tanya');
	const mulai = () => reduksiPeristiwa(awal(), 'c1', ev('mulai', { tingkat: 2, id_pesan: 9 }), w);

	it('mulai menambah gelembung sementara', () => {
		const p = mulai().pesan.at(-1);
		expect(p).toMatchObject({ id: 'c1', peran: 'izubot', teks: '', tingkat: 2, idPesan: 9, sementara: true });
	});

	it('teks menyambung dan dipotong 1500', () => {
		let d = mulai();
		d = reduksiPeristiwa(d, 'c1', ev('teks', { t: 'Ha' }), w);
		d = reduksiPeristiwa(d, 'c1', ev('teks', { t: 'lo' }), w);
		expect(d.pesan.at(-1).teks).toBe('Halo');
		d = reduksiPeristiwa(d, 'c1', ev('teks', { t: 'x'.repeat(2000) }), w);
		expect(d.pesan.at(-1).teks).toHaveLength(1500);
	});

	it('teks cacat (bukan string, null, string mentah) tidak mengubah apa pun', () => {
		const d = mulai();
		expect(reduksiPeristiwa(d, 'c1', ev('teks', { t: 5 }), w)).toBe(d);
		expect(reduksiPeristiwa(d, 'c1', ev('teks', null), w)).toBe(d);
		expect(reduksiPeristiwa(d, 'c1', ev('teks', '{"t":"ab'), w)).toBe(d);
		expect(adalahTeks(ev('teks', { t: '' }))).toBe(true);
		expect(adalahTeks(ev('selesai', { t: 'a' }))).toBe(false);
	});

	it('aksi hanya yang sah; aksi liar dibuang', () => {
		const d = mulai();
		expect(reduksiPeristiwa(d, 'c1', ev('aksi', { jenis: 'scroll_to', target: 'kerja' }), w).pesan.at(-1).aksi).toEqual({ jenis: 'scroll_to', target: 'kerja' });
		expect(reduksiPeristiwa(d, 'c1', ev('aksi', { jenis: 'scroll_to', target: '#x" onclick=' }), w)).toBe(d);
		expect(reduksiPeristiwa(d, 'c1', ev('aksi', { jenis: 'navigate', url: 'https://x.test' }), w)).toBe(d);
		expect(reduksiPeristiwa(d, 'c1', ev('aksi', null), w)).toBe(d);
	});

	it('selesai membawa jejak; ms bawaan = kini - mulai; biaya bawaan 0', () => {
		const d = reduksiPeristiwa(mulai(), 'c1', ev('selesai', { tingkat: 1, id_pesan: 9, sisa_pesan: 40 }), w);
		expect(d.pesan.at(-1)).toMatchObject({ sementara: false, idPesan: 9, sisa: 40, jejak: { tingkat: 1, ms: 250, biaya: 0, model: null } });
		const e = reduksiPeristiwa(mulai(), 'c1', ev('selesai', { tingkat: 3, ms: 77, biaya_usd: 0.002, model: 'm' }), w);
		expect(e.pesan.at(-1).jejak).toEqual({ tingkat: 3, ms: 77, biaya: 0.002, model: 'm' });
	});

	it('galat dari server menandai gelembung; peristiwa tak dikenal diabaikan', () => {
		const d = reduksiPeristiwa(mulai(), 'c1', ev('galat', { kode: 'plafon' }), w);
		expect(d.pesan.at(-1).galat).toBe('plafon');
		expect(reduksiPeristiwa(d, 'c1', ev('aneh', {}), w)).toBe(d);
	});

	it('reaksi untuk maskot: suasana dan galat saja', () => {
		expect(reaksiPeristiwa(ev('suasana', { s: 'senang' }))).toEqual({ jenis: 'suasana', s: 'senang' });
		expect(reaksiPeristiwa(ev('galat', { kode: 'sibuk' }))).toEqual({ jenis: 'galat', kode: 'sibuk' });
		expect(reaksiPeristiwa(ev('teks', { t: 'a' }))).toBeNull();
		expect(reaksiPeristiwa(ev('suasana', null))).toEqual({ jenis: 'suasana', s: undefined });
	});
});

describe('selesaikanJawaban, galat, ulang, jempol, kenal', () => {
	const jawab = (/** @type {string} */ id, /** @type {any} */ x = {}) => ({ id, peran: 'izubot', teks: 'j', sementara: true, ...x });

	it('tawarkan kenalan baru sesudah dua jawaban tanpa galat, tidak bila sudah kenal', () => {
		const satu = { ...kosong('en'), pesan: [jawab('c1')] };
		expect(selesaikanJawaban(satu, 'c1').tanyaKenal).toBe(false);
		const dua = { ...kosong('en'), pesan: [jawab('c0', { sementara: false }), jawab('c1')] };
		const s = selesaikanJawaban(dua, 'c1');
		expect(s.tanyaKenal).toBe(true);
		expect(s.pesan.at(-1).sementara).toBe(false);
		expect(selesaikanJawaban({ ...dua, kenal: { nama: 'A', perusahaan: '' } }, 'c1').tanyaKenal).toBe(false);
		const denganGalat = { ...kosong('en'), pesan: [jawab('c0', { galat: 'llm' }), jawab('c1')] };
		expect(selesaikanJawaban(denganGalat, 'c1').tanyaKenal).toBe(false);
	});

	it('kode galat: GalatApi membawa kodenya, selain itu jaringan; kode asing jatuh ke layanan', () => {
		expect(kodeGalat(new GalatApi('laju', 429))).toBe('laju');
		expect(kodeGalat(new TypeError('x'))).toBe('jaringan');
		expect(kodeGalat(undefined)).toBe('jaringan');
		for (const b of ['en', 'id']) {
			const T = teks(b);
			expect(teksGalat(T, 'plafon')).toBe(T.galat.plafon);
			expect(teksGalat(T, 'tidak-ada')).toBe(T.galat.layanan);
		}
	});

	it('setelahGagal membuang gelembung kosong, mempertahankan yang sudah berisi', () => {
		const kosongnya = { ...kosong('en'), pesan: [{ id: 't1', peran: 'tamu', teks: 'q' }, jawab('c1', { teks: '' })] };
		const a = setelahGagal(kosongnya, 'c1', new TypeError('x'), 'q', 'g1');
		expect(a.pesan.map((p) => p.id)).toEqual(['t1', 'g1']);
		expect(a.pesan.at(-1)).toMatchObject({ galat: 'jaringan', ulang: 'q', teks: '' });
		const berisi = { ...kosongnya, pesan: [kosongnya.pesan[0], jawab('c1', { teks: 'sebagian' })] };
		const b = setelahGagal(berisi, 'c1', new GalatApi('layanan', 503), 'q', 'g1');
		expect(b.pesan.map((p) => p.id)).toEqual(['t1', 'c1', 'g1']);
		expect(buangJawabanKosong(berisi, 'c1').pesan).toHaveLength(2);
	});

	it('hapusUntukUlang membuang gelembung galat dan tanya tamu tepat sebelumnya, bukan tanya sama yang lama', () => {
		let d = { ...kosong('en'), pesan: [{ id: 't0', peran: 'tamu', teks: 'sama' }, jawab('c0', { sementara: false }), { id: 't1', peran: 'tamu', teks: 'sama' }] };
		d = tambahGalat(d, 'jaringan', 'sama', 'g1');
		const e = hapusUntukUlang(d, d.pesan.at(-1));
		expect(e.pesan.map((p) => p.id)).toEqual(['t0', 'c0']);
	});

	it('jempol naik memancing kenalan bila belum kenal; turun tidak', () => {
		const d = { ...kosong('en'), pesan: [jawab('c1', { sementara: false, idPesan: 3 })] };
		const naik = setelahJempol(d, 'c1', 1);
		expect(naik.pesan[0].nilai).toBe(1);
		expect(naik.tanyaKenal).toBe(true);
		expect(setelahJempol(d, 'c1', -1).tanyaKenal).toBe(false);
		expect(setelahJempol({ ...d, kenal: { nama: 'A' } }, 'c1', 1).tanyaKenal).toBe(false);
	});

	it('bacaKenal: kosong semua = null, dipotong 80, salah satu cukup', () => {
		const f = (/** @type {any} */ o) => ({ get: (/** @type {string} */ k) => o[k] ?? null });
		expect(bacaKenal(f({}))).toBeNull();
		expect(bacaKenal(f({ nama: '  ', perusahaan: '\n' }))).toBeNull();
		expect(bacaKenal(f({ nama: ' Ani ' }))).toEqual({ nama: 'Ani', perusahaan: '' });
		expect(bacaKenal(f({ nama: 'n'.repeat(120), perusahaan: 'p'.repeat(81) }))).toEqual({ nama: 'n'.repeat(80), perusahaan: 'p'.repeat(80) });
	});
});

describe('idPerangkat dan konteksHalaman', () => {
	it('ID dibuat sekali lalu dipakai ulang', () => {
		/** @type {Record<string, string>} */
		const isi = {};
		const s = /** @type {any} */ ({ getItem: (/** @type {string} */ k) => isi[k] ?? null, setItem: (/** @type {string} */ k, /** @type {string} */ v) => (isi[k] = v) });
		let n = 0;
		const buat = () => `id-${++n}`;
		expect(idPerangkat(s, buat)).toBe('id-1');
		expect(idPerangkat(s, buat)).toBe('id-1');
	});
	it('penyimpanan yang menolak menghasilkan ID sementara', () => {
		const s = /** @type {any} */ ({
			getItem: () => {
				throw new Error('ditolak');
			}
		});
		expect(idPerangkat(s, () => 'sementara')).toBe('sementara');
	});

	/** @param {{ mode?: string, path: string, y?: number, bagian?: { id: string, top: number, bottom: number }[] }} o */
	const dunia = ({ mode, path, y = 0, bagian = [] }) => {
		const dok = /** @type {any} */ ({
			documentElement: { dataset: mode ? { mode } : {} },
			querySelectorAll: () => bagian.map((b) => ({ id: b.id, getBoundingClientRect: () => ({ top: b.top, bottom: b.bottom }) }))
		});
		const jendela = /** @type {any} */ ({ innerHeight: 800, scrollY: y, location: { pathname: path } });
		return konteksHalaman(dok, jendela);
	};
	it('mode, bagian di tengah layar, dan jalur tanpa awalan bahasa', () => {
		expect(dunia({ mode: 'ringan', path: '/id/proyek/x', y: 900, bagian: [{ id: 'a', top: -900, bottom: 100 }, { id: 'kerja', top: 300, bottom: 1200 }] })).toEqual({ mode: 'ringan', bagian: 'kerja', jalur: '/proyek/x' });
	});
	it('di atas halaman tanpa bagian = "atas"; mode asing = imersif; beranda = "/"', () => {
		expect(dunia({ mode: 'aneh', path: '/en', y: 0 })).toEqual({ mode: 'imersif', bagian: 'atas', jalur: '/' });
		expect(dunia({ path: '/en/', y: 500 })).toMatchObject({ bagian: '', jalur: '/' });
	});
	it('id bagian dan jalur dipotong (40 dan 100)', () => {
		const r = dunia({ path: '/' + 'j'.repeat(200), bagian: [{ id: 'b'.repeat(80), top: 0, bottom: 800 }] });
		expect(r.bagian).toHaveLength(40);
		expect(r.jalur).toHaveLength(100);
	});
});

// ---- Aliran SSE lewat fetch palsu ----

/** @param {number} seed */
function acak(seed) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/**
 * ReadableStream dari teks, dipotong di posisi byte acak (termasuk di tengah karakter multibyte).
 * @param {string} s
 * @param {{ seed?: number, galatSetelah?: number }} [o]
 */
function aliran(s, { seed = 1, galatSetelah } = {}) {
	const bytes = new TextEncoder().encode(s);
	const r = acak(seed);
	/** @type {Uint8Array[]} */
	const potongan = [];
	for (let i = 0; i < bytes.length; ) {
		const n = 1 + Math.floor(r() * 9);
		potongan.push(bytes.slice(i, i + n));
		i += n;
	}
	let i = 0;
	return new ReadableStream({
		pull(c) {
			if (galatSetelah != null && i >= galatSetelah) return c.error(new TypeError('network error'));
			if (i >= potongan.length) return c.close();
			c.enqueue(potongan[i++]);
		}
	});
}

/** @param {any} body @param {{ status?: number, tipe?: string | null, json?: any, tunda?: string | null }} [o] */
const respons = (body, { status = 200, tipe = 'text/event-stream', json = {}, tunda = null } = {}) => ({
	ok: status >= 200 && status < 300,
	status,
	headers: { get: (/** @type {string} */ k) => (k.toLowerCase() === 'content-type' ? tipe : k.toLowerCase() === 'retry-after' ? tunda : null) },
	body,
	json: async () => json
});

const SSE = [
	'event: mulai\ndata: {"tingkat":2,"id_pesan":7}\n\n',
	': ping\n\n',
	'event: suasana\ndata: {"s":"senang"}\n\n',
	'event: teks\ndata: {"t":"Halo "}\n\n',
	'event: teks\ndata: {"t":"dunia é 🙂 日本"}\n\n',
	'event: aksi\ndata: {"jenis":"scroll_to","target":"kerja"}\n\n',
	'event: selesai\ndata: {"tingkat":2,"ms":120,"biaya_usd":0.0012,"model":"m","id_pesan":7,"sisa_pesan":40}\n\n'
].join('');

/**
 * Jalankan satu giliran penuh seperti kirim() di komponen, dengan fetch palsu per percobaan.
 * @param {(() => any)[]} jawaban fungsi yang menghasilkan respons (atau melempar) per panggilan fetch
 */
async function giliran(jawaban, { pesan = 'tanya' } = {}) {
	let d = tambahTamu(kosong('en'), 't1', pesan);
	/** @type {any[]} */
	const reaksi = [];
	const sesiDiminta = /** @type {(boolean | undefined)[]} */ ([]);
	const header = /** @type {string[]} */ ([]);
	let n = 0;
	const ambil = async (/** @type {string} */ _u, /** @type {any} */ o) => {
		header.push(o.headers['x-izubot-sesi']);
		return jawaban[Math.min(n++, jawaban.length - 1)]();
	};
	const terima = (/** @type {any} */ e) => {
		d = reduksiPeristiwa(d, 'c1', e, { mulai: 0, kini: 5 });
		const r = reaksiPeristiwa(e);
		if (r) reaksi.push(r);
	};
	let galat = null;
	try {
		await tanyaDenganUlang({
			tanya: (a, t, o) => tanyaAsli(a, t, { ...o, ambil }),
			pastikanSesi: async (paksa) => (sesiDiminta.push(paksa), paksa ? 'sesi2.tok2' : 'sesi1.tok1'),
			pesan,
			bahasa: 'en',
			halaman: () => ({ mode: 'imersif', bagian: 'atas', jalur: '/' }),
			terima
		});
		d = selesaikanJawaban(d, 'c1');
	} catch (e) {
		galat = e;
		d = setelahGagal(d, 'c1', e, pesan, 'g1');
	}
	return { d, galat, reaksi, sesiDiminta, header, panggilan: n };
}

describe('aliran SSE', () => {
	it('hasil sama untuk 40 pola potongan acak (event terbelah di tengah, byte multibyte terbelah)', async () => {
		const acuan = await giliran([() => respons(aliran(SSE, { seed: 1000 }))]);
		const j = acuan.d.pesan.at(-1);
		expect(j).toMatchObject({ teks: 'Halo dunia é 🙂 日本', sementara: false, aksi: { jenis: 'scroll_to', target: 'kerja' }, idPesan: 7, sisa: 40, jejak: { ms: 120, biaya: 0.0012, model: 'm' } });
		expect(acuan.reaksi).toEqual([{ jenis: 'suasana', s: 'senang' }]);
		for (let seed = 1; seed <= 40; seed++) {
			const r = await giliran([() => respons(aliran(SSE, { seed }))]);
			expect(r.galat).toBeNull();
			expect(r.d.pesan).toEqual(acuan.d.pesan);
		}
	});

	/** Aliran dengan potongan yang ditentukan sendiri. @param {string[]} bagian */
	const potonganManual = (bagian) => {
		const enc = new TextEncoder();
		return new ReadableStream({
			start(c) {
				for (const b of bagian) c.enqueue(enc.encode(b));
				c.close();
			}
		});
	};

	it('CRLF dan CR sebagai pemisah baris (dalam satu potongan)', async () => {
		const r = await giliran([() => respons(potonganManual([SSE.replaceAll('\n', '\r\n')]))]);
		expect(r.d.pesan.at(-1).teks).toBe('Halo dunia é 🙂 日本');
		const cr = await giliran([() => respons(potonganManual([SSE.replaceAll('\n', '\r')]))]);
		expect(cr.d.pesan.at(-1).teks).toBe('Halo dunia é 🙂 日本');
	});

	// Batas yang diketahui di sse.js (modul lama, tidak diubah di port ini): CR di ujung potongan dan LF di awal
	// potongan berikutnya dibaca sebagai dua pemisah, jadi event terpecah. Server Izubot memakai LF, jadi tidak
	// kena. it.fails: bila sse.js diperbaiki, tes ini gagal dan harus diubah jadi tes biasa.
	it.fails('CRLF yang terbelah tepat di antara CR dan LF masih utuh', async () => {
		const r = await giliran([() => respons(potonganManual(['event: mulai\r\ndata: {"tingkat":1}\r\n\r', '\nevent: teks\r', '\ndata: {"t":"a"}\r\n\r\n']))]);
		expect(r.d.pesan.at(-1).teks).toBe('a');
	});

	it('mengirim sesi, pesan, dan konteks halaman ke server', async () => {
		let badan = '';
		const ambil = async (/** @type {string} */ u, /** @type {any} */ o) => {
			badan = o.body;
			expect(u).toBe('/api/izubot/tanya');
			expect(o.method).toBe('POST');
			expect(o.headers.accept).toBe('text/event-stream');
			expect(o.headers['x-izubot-sesi']).toBe('s.t');
			return respons(aliran(SSE));
		};
		await tanyaAsli({ sesi: 's.t', pesan: 'hai', bahasa: 'id', halaman: { mode: 'ringan', bagian: 'kerja', jalur: '/' } }, () => {}, { ambil });
		expect(JSON.parse(badan)).toEqual({ pesan: 'hai', bahasa: 'id', halaman: { mode: 'ringan', bagian: 'kerja', jalur: '/' } });
	});

	it('galat di tengah aliran sesudah ada teks: teks sebagian dipertahankan, ditambah galat jaringan yang bisa diulang', async () => {
		const sebagian = SSE.slice(0, SSE.indexOf('event: aksi'));
		const r = await giliran([() => respons(aliran(sebagian, { seed: 5, galatSetelah: 30 }))]);
		expect(r.galat).toBeInstanceOf(TypeError);
		const ids = r.d.pesan.map((/** @type {any} */ p) => p.id);
		expect(ids).toEqual(['t1', 'c1', 'g1']);
		expect(r.d.pesan[1].teks.length).toBeGreaterThan(0);
		expect(r.d.pesan[1].teks.length).toBeLessThanOrEqual('Halo dunia é 🙂 日本'.length + 'Halo '.length);
		expect(r.d.pesan[1].sementara).toBe(true);
		expect(r.d.pesan[2]).toMatchObject({ galat: 'jaringan', ulang: 'tanya' });
	});

	it('galat sebelum ada teks: gelembung kosong dibuang, hanya galat', async () => {
		const r = await giliran([() => respons(aliran('event: mulai\ndata: {"tingkat":1,"id_pesan":2}\n\n', { seed: 6, galatSetelah: 100 }))]);
		// aliran habis tanpa teks (bukan galat jaringan): layanan
		expect(r.galat).toBeInstanceOf(GalatApi);
		expect(r.d.pesan.map((/** @type {any} */ p) => p.id)).toEqual(['t1', 'g1']);
		expect(r.d.pesan.at(-1).galat).toBe('layanan');
		const s = await giliran([() => respons(aliran('event: mulai\ndata: {"tingkat":1}\n\n', { seed: 7, galatSetelah: 1 }))]);
		expect(s.d.pesan.map((/** @type {any} */ p) => p.id)).toEqual(['t1', 'g1']);
		expect(s.d.pesan.at(-1).galat).toBe('jaringan');
	});

	it('aliran terpotong di tengah event: yang utuh dipakai, JSON separuh = tidak ada teks = layanan', async () => {
		const utuhTanpaAkhir = 'event: mulai\ndata: {"tingkat":1,"id_pesan":4}\n\nevent: teks\ndata: {"t":"ab"}';
		const a = await giliran([() => respons(aliran(utuhTanpaAkhir, { seed: 8 }))]);
		expect(a.galat).toBeNull();
		expect(a.d.pesan.at(-1)).toMatchObject({ teks: 'ab', sementara: false });
		const separuh = 'event: mulai\ndata: {"tingkat":1}\n\nevent: teks\ndata: {"t":"ab';
		const b = await giliran([() => respons(aliran(separuh, { seed: 9 }))]);
		expect(b.d.pesan.at(-1).galat).toBe('layanan');
		expect(b.d.pesan.map((/** @type {any} */ p) => p.id)).toEqual(['t1', 'g1']);
	});

	it('server mengirim event galat di tengah jawaban: teks tetap, gelembung ditandai, maskot diberi tahu', async () => {
		const s = 'event: mulai\ndata: {"tingkat":3}\n\nevent: teks\ndata: {"t":"sebagian"}\n\nevent: galat\ndata: {"kode":"llm"}\n\n';
		const r = await giliran([() => respons(aliran(s, { seed: 10 }))]);
		expect(r.galat).toBeNull();
		expect(r.d.pesan.at(-1)).toMatchObject({ teks: 'sebagian', galat: 'llm' });
		expect(r.reaksi).toEqual([{ jenis: 'galat', kode: 'llm' }]);
	});

	it('aliran kosong sama sekali = layanan', async () => {
		const r = await giliran([() => respons(aliran('', { seed: 1 }))]);
		expect(r.d.pesan.at(-1).galat).toBe('layanan');
	});
});

describe('galat HTTP dan sesi', () => {
	const json = (/** @type {number} */ status, /** @type {any} */ isi = {}, tunda = null) => () => respons(null, { status, tipe: 'application/json', json: isi, tunda });

	it('429 = laju; 503 dan 413 tanpa kode = layanan; badan galat dipakai bila ada', async () => {
		expect((await giliran([json(429)])).d.pesan.at(-1).galat).toBe('laju');
		expect((await giliran([json(503)])).d.pesan.at(-1).galat).toBe('layanan');
		expect((await giliran([json(413)])).d.pesan.at(-1).galat).toBe('layanan');
		expect((await giliran([json(503, { galat: 'sibuk' })])).d.pesan.at(-1).galat).toBe('sibuk');
		expect((await giliran([json(429, { galat: 'plafon' })])).d.pesan.at(-1).galat).toBe('plafon');
	});

	it('badan galat bukan JSON tetap menghasilkan kode dari status', async () => {
		const rusak = () => ({ ...respons(null, { status: 502, tipe: 'text/html' }), json: async () => Promise.reject(new SyntaxError('x')) });
		expect((await giliran([rusak])).d.pesan.at(-1).galat).toBe('layanan');
	});

	it('200 tapi bukan event-stream dianggap galat layanan', async () => {
		const r = await giliran([() => respons(aliran(SSE), { tipe: 'text/html' })]);
		expect(r.d.pesan.at(-1).galat).toBe('layanan');
	});

	it('fetch menolak (offline) = jaringan', async () => {
		const r = await giliran([
			() => {
				throw new TypeError('Failed to fetch');
			}
		]);
		expect(r.d.pesan.at(-1).galat).toBe('jaringan');
		expect(r.d.pesan.at(-1).ulang).toBe('tanya');
	});

	it('AbortError dilempar apa adanya (komponen diam saja)', async () => {
		const r = await giliran([
			() => {
				throw new DOMException('batal', 'AbortError');
			}
		]);
		expect(/** @type {any} */ (r.galat).name).toBe('AbortError');
	});

	it('401 sesi: minta sesi baru satu kali lalu ulangi dengan sesi baru', async () => {
		const r = await giliran([json(401), () => respons(aliran(SSE, { seed: 11 }))]);
		expect(r.galat).toBeNull();
		expect(r.sesiDiminta).toEqual([undefined, true]);
		expect(r.header).toEqual(['sesi1.tok1', 'sesi2.tok2']);
		expect(r.d.pesan.at(-1).teks).toBe('Halo dunia é 🙂 日本');
		expect(r.panggilan).toBe(2);
	});

	it('401 dua kali: menyerah dengan galat sesi, tidak mengulang tanpa batas', async () => {
		const r = await giliran([json(401), json(401)]);
		expect(r.panggilan).toBe(2);
		expect(r.d.pesan.at(-1).galat).toBe('sesi');
	});

	it('galat selain sesi tidak memicu sesi baru', async () => {
		const r = await giliran([json(429), () => respons(aliran(SSE))]);
		expect(r.panggilan).toBe(1);
		expect(r.sesiDiminta).toEqual([undefined]);
	});
});
