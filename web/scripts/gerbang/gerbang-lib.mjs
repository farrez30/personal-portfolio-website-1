// Logika murni gerbang baseline (ADR 0055, slice 6): median beberapa ukuran dan perbandingan dengan
// anggaran. Tanpa peramban, jadi bisa dites dengan data yang sengaja dirusak.

/** @param {number[]} x */
export function median(x) {
	const s = x.filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
	if (!s.length) return NaN;
	const t = s.length >> 1;
	return s.length % 2 ? s[t] : (s[t - 1] + s[t]) / 2;
}

/**
 * @typedef {{ status: number, totalKb: number, jsKb: number, cls: number, permintaan: number, galat: number, gagal: number, duniaSiap?: boolean }} Ukuran
 * @typedef {{ nama: string, dunia?: boolean, totalKbMaks: number, jsKbMaks: number, clsMaks: number, permintaanMaks: number }} Anggaran
 */

const ANGKA = /** @type {const} */ (['totalKb', 'jsKb', 'cls', 'permintaan']);

/**
 * Bandingkan ukuran satu skenario dengan anggarannya. Median untuk angka; status, galat konsol,
 * permintaan gagal, dan dunia siap harus benar di SETIAP ukuran (satu kali gagal sudah cacat).
 * Angka yang hilang atau bukan angka dihitung gagal, bukan lolos.
 * @param {Anggaran} a @param {Ukuran[]} ukuran
 * @returns {{ lolos: boolean, median: Record<string, number>, pelanggaran: string[] }}
 */
export function periksa(a, ukuran) {
	/** @type {string[]} */ const p = [];
	if (!ukuran.length) return { lolos: false, median: {}, pelanggaran: [`${a.nama}: tidak ada ukuran sama sekali`] };
	const med = Object.fromEntries(ANGKA.map((k) => [k, median(ukuran.map((u) => u[k]))]));
	const batas = { totalKb: a.totalKbMaks, jsKb: a.jsKbMaks, cls: a.clsMaks, permintaan: a.permintaanMaks };
	for (const k of ANGKA) {
		if (!Number.isFinite(med[k])) p.push(`${a.nama}: ${k} tidak terukur`);
		else if (med[k] > batas[k]) p.push(`${a.nama}: ${k} median ${+med[k].toFixed(3)} melebihi ${batas[k]}`);
	}
	ukuran.forEach((u, i) => {
		if (u.status !== 200) p.push(`${a.nama} #${i + 1}: status ${u.status}`);
		if (u.galat > 0) p.push(`${a.nama} #${i + 1}: ${u.galat} galat konsol atau skrip`);
		if (u.gagal > 0) p.push(`${a.nama} #${i + 1}: ${u.gagal} permintaan gagal`);
		if (a.dunia && u.duniaSiap !== true) p.push(`${a.nama} #${i + 1}: dunia 3D tidak siap`);
	});
	return { lolos: p.length === 0, median: med, pelanggaran: p };
}

/** Anggaran harus utuh: setiap skenario punya semua batas berupa angka positif. @param {any} berkas */
export function cekAnggaran(berkas) {
	const s = berkas?.skenario;
	if (!Array.isArray(s) || !s.length) throw new Error('anggaran.json: skenario kosong');
	for (const x of s) {
		if (typeof x.nama !== 'string' || typeof x.jalur !== 'string' || !x.jalur.startsWith('/')) throw new Error(`anggaran.json: skenario rusak ${JSON.stringify(x)}`);
		for (const k of ['totalKbMaks', 'jsKbMaks', 'clsMaks', 'permintaanMaks']) if (!(typeof x[k] === 'number' && x[k] > 0)) throw new Error(`anggaran.json: ${x.nama}.${k} bukan angka positif`);
	}
	return s;
}

/** Tabel markdown untuk ringkasan job. @param {{ nama: string, hasil: ReturnType<typeof periksa>, anggaran: Anggaran }[]} baris */
export function tabel(baris) {
	const f = (/** @type {number} */ n) => (Number.isFinite(n) ? String(+n.toFixed(3)) : 'n/a');
	let t = '| Skenario | Total KB | JS KB | CLS | Permintaan | Hasil |\n|---|---|---|---|---|---|\n';
	for (const { nama, hasil: h, anggaran: a } of baris) {
		t += `| ${nama} | ${f(h.median.totalKb)} / ${a.totalKbMaks} | ${f(h.median.jsKb)} / ${a.jsKbMaks} | ${f(h.median.cls)} / ${a.clsMaks} | ${f(h.median.permintaan)} / ${a.permintaanMaks} | ${h.lolos ? 'lolos' : 'GAGAL'} |\n`;
	}
	return t;
}
