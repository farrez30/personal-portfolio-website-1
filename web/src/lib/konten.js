// Isi situs yang boleh disunting dari /admin (Sveltia, ADR 0051): berkas web/content/*.json menimpa
// isi content/*.js situs lama. Yang tidak ada di JSON, kosong, atau salah bentuk memakai isi lama,
// jadi satu salah ketik di CMS tidak menjatuhkan halaman. Tanpa env dan tanpa import server:
// versi Immersive memakainya di browser lewat imersif/bersama.js.
import { proyek as proyekDasar } from '../../../content/proyek.js';
import { KLIEN as klienDasar } from '../../../content/klien.js';
import klienJson from '../../content/klien.json';
import proyekJson from '../../content/proyek.json';

const LOKAL = ['id', 'en'];

/** @param {unknown} v */
const adaTeks = (v) => typeof v === 'string' && v.trim() !== '';
/** @param {unknown} v @returns {v is Record<string, any>} */
const objek = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Teks dua bahasa: tiap bahasa diganti hanya bila isinya teks tak kosong; bahasa yang hilang
 * tetap memakai isi lama.
 * @param {any} dasar @param {unknown} timpa
 */
export function gabungTeks(dasar, timpa) {
	if (!objek(timpa)) return dasar;
	const hasil = { ...dasar };
	for (const l of LOKAL) if (adaTeks(timpa[l])) hasil[l] = timpa[l].trim();
	return hasil;
}

/** @param {unknown} daftar @returns {Map<string, Record<string, any>>} */
function peta(daftar) {
	const m = new Map();
	if (!Array.isArray(daftar)) return m;
	for (const e of daftar) if (objek(e) && adaTeks(e.slug) && !m.has(e.slug)) m.set(e.slug, e);
	return m;
}

/**
 * @template {{ slug: string }} T
 * @param {T[]} dasar @param {unknown} berkas
 * @param {(d: T, o: Record<string, any>) => T} terapkan
 * @returns {T[]}
 */
function gabungDaftar(dasar, berkas, terapkan) {
	const timpa = peta(objek(berkas) ? berkas.daftar : null);
	return dasar.flatMap((d) => {
		const o = timpa.get(d.slug);
		if (!o) return [d];
		if (o.tampil === false) return [];
		return [terapkan(d, o)];
	});
}

/** @param {any[]} dasar @param {unknown} berkas */
export const gabungKlien = (dasar, berkas) =>
	gabungDaftar(dasar, berkas, (k, o) => ({
		...k,
		nama: adaTeks(o.nama) ? o.nama.trim() : k.nama,
		industri: gabungTeks(k.industri, o.industri),
		kerja: k.kerja ? gabungTeks(k.kerja, o.kerja) : k.kerja
	}));

/** @param {any[]} dasar @param {unknown} berkas */
export const gabungProyek = (dasar, berkas) =>
	gabungDaftar(dasar, berkas, (p, o) => ({
		...p,
		judul: gabungTeks(p.judul, o.judul),
		ringkas: gabungTeks(p.ringkas, o.ringkas),
		status: adaTeks(o.status) ? o.status.trim() : p.status,
		periode: adaTeks(o.periode) ? o.periode.trim() : p.periode
	}));

const URL_ATAU_JALUR = /^(https:\/\/\S+|\/\S*)$/;
/** @type {Record<string, (v: string) => boolean>} */
const CEK_SITUS = {
	cv: (v) => URL_ATAU_JALUR.test(v),
	email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
	whatsapp: (v) => /^\d{8,15}$/.test(v),
	linkedin: (v) => /^https:\/\/\S+$/.test(v),
	github: (v) => /^https:\/\/\S+$/.test(v)
};

/**
 * Tautan pribadi: nilai JSON dipakai hanya bila bentuknya benar (email, nomor tanpa "+", https).
 * @template {Record<string, any>} T
 * @param {T} dasar @param {unknown} berkas
 * @returns {T}
 */
export function gabungSitus(dasar, berkas) {
	if (!objek(berkas)) return dasar;
	const hasil = { ...dasar };
	for (const [kunci, sah] of Object.entries(CEK_SITUS)) {
		const v = berkas[kunci];
		if (adaTeks(v) && sah(v.trim())) /** @type {any} */ (hasil)[kunci] = v.trim();
	}
	return hasil;
}

export const proyek = gabungProyek(proyekDasar, proyekJson);
export const KLIEN = gabungKlien(klienDasar, klienJson);
