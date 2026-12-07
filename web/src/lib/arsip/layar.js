// Pemilihan isi layar hologram (Hologram.jsx di situs lama), dipisah dari komponen supaya bisa
// diuji tanpa DOM: situs langsung, explainer bernarasi, klip demo, gambar, atau layar kosong.
import { demoUntuk, explainerUntuk } from '../../../../content/demo.js';
import { teknologiDari } from '#lib/teknologi.js';

/** Hanya domain ini yang boleh membingkai situs proyek (app-nya membatasi frame-ancestors). */
export const DOMAIN_TANAM = 'farrez.vercel.app';

/**
 * Isi layar untuk satu proyek. Explainer bernarasi sesuai bahasa tampil lebih dulu; situs langsung
 * hanya bila domainnya boleh membingkai, proyeknya menandai `tanam`, dan pengunjung memilihnya
 * (atau tidak ada explainer). Klip demo dipakai bila tidak langsung; gambar jadi posternya.
 * @param {{
 *   p: any, perangkat: 'desktop' | 'hp', lokal: string, bolehTanam: boolean, pakaiSitus: boolean,
 *   demoDari?: (slug: string) => any, explainerDari?: (slug: string, lokal: string) => string | null
 * }} a
 */
export function pilihLayar({ p, perangkat, lokal, bolehTanam, pakaiSitus, demoDari = demoUntuk, explainerDari = explainerUntuk }) {
	const explainer = explainerDari(p.slug, lokal);
	const bisaLangsung = !!(bolehTanam && p.tanam && p.tautan?.situs);
	const langsung = bisaLangsung && (!explainer || pakaiSitus);
	// Tanpa situs atau tangkapan layar, layar memutar ilustrasi orang yang memakainya.
	const gambar = p.layar?.[perangkat] ?? p.ilustrasi ?? null;
	const demo = langsung ? null : (explainer ?? demoDari(p.slug)?.[perangkat] ?? null);
	const narasi = !langsung && !!explainer;
	// Yang dicatat sebagai "sudah dimuat" adalah isi mana, bukan saklar: HP dan Desktop dengan
	// gambar yang sama tidak memuat ulang elemennya.
	const isi = langsung ? `situs:${perangkat}:${p.tautan.situs}` : demo ? `demo:${demo}` : gambar ? `gambar:${gambar}` : `kosong:${p.slug}`;
	// Situs sendiri lebih dulu; tanpa itu, halaman case study-nya di coderoach.id.
	const tautanKeluar = p.tautan?.situs ?? p.tautan?.kasus ?? null;
	return { explainer, bisaLangsung, langsung, gambar, demo, narasi, isi, tautanKeluar };
}

/** Keping yang mengorbit panel: teknologi proyeknya (stack lalu infrastruktur), paling banyak enam. @param {any} p */
export const potonganOrbit = (p) =>
	p.arsitektur ? teknologiDari([...(p.arsitektur.teknologi?.stack ?? []), ...(p.arsitektur.teknologi?.infrastruktur ?? [])]).slice(0, 6) : [];

/** Jeda jaring pengaman (ms) sebelum layar dianggap siap: pendek untuk layar kosong. @param {string} isi */
export const jedaJaring = (isi) => (isi.startsWith('kosong:') ? 700 : 8000);
