// Tag <head> yang ada di produksi (situs lama) dan dipakai mesin pencari serta pratinjau tautan:
// canonical, hreflang termasuk x-default, Open Graph, Twitter, ikon. Dicek per bahasa dan per asal.
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { overwriteGetLocale } from '#lib/paraglide/runtime.js';

let alamat = 'https://farrez.dev/en/proyek/viralytics';
vi.mock('$app/state', () => ({ page: { get url() { return new URL(alamat); } } }));
const { default: Kepala } = await import('./Kepala.svelte');
afterEach(() => overwriteGetLocale(() => 'en'));

/** @param {string} lokal @param {string} url @param {{ judul?: string, deskripsi?: string }} [p] */
function kepala(lokal, url, p = {}) {
	overwriteGetLocale(() => /** @type {any} */ (lokal));
	alamat = url;
	return render(Kepala, { props: { judul: p.judul ?? 'Judul', deskripsi: p.deskripsi ?? 'Deskripsi' } }).head;
}

describe('Kepala', () => {
	it('versi en: canonical, alternate id/en/x-default, og dan twitter, ikon', () => {
		const h = kepala('en', 'https://farrez.dev/en/proyek/viralytics');
		expect(h).toContain('<link rel="canonical" href="https://farrez.dev/en/proyek/viralytics"');
		expect(h).toContain('hreflang="id" href="https://farrez.dev/id/proyek/viralytics"');
		expect(h).toContain('hreflang="en" href="https://farrez.dev/en/proyek/viralytics"');
		expect(h).toContain('hreflang="x-default" href="https://farrez.dev/en/proyek/viralytics"');
		expect(h).toContain('property="og:url" content="https://farrez.dev/en/proyek/viralytics"');
		for (const t of ['og:site_name" content="Farrez Al Hakim"', 'og:locale" content="en"', 'og:type" content="website"', 'twitter:card" content="summary"', 'twitter:title" content="Judul"', 'twitter:description" content="Deskripsi"', 'rel="icon" href="/icon.svg"']) expect(h, t).toContain(t);
	});
	it('versi id: canonical dan og:url ke /id, x-default tetap ke /en', () => {
		const h = kepala('id', 'https://farrez.dev/id');
		expect(h).toContain('rel="canonical" href="https://farrez.dev/id"');
		expect(h).toContain('og:locale" content="id"');
		expect(h).toContain('hreflang="x-default" href="https://farrez.dev/en"');
	});
	it('asal mengikuti host yang melayani (uji di subdomain tidak menunjuk ke produksi)', () => {
		const h = kepala('en', 'https://baru.farrez.dev/en');
		expect(h).toContain('rel="canonical" href="https://baru.farrez.dev/en"');
		expect(h).not.toContain('https://farrez.dev/');
	});
	it('karakter khusus di judul dan deskripsi di-escape, tidak merusak atribut', () => {
		const h = kepala('en', 'https://farrez.dev/en', { judul: 'A "b" <c> & d', deskripsi: "x' <y>" });
		expect(h).toContain('og:title" content="A &quot;b&quot; &lt;c> &amp; d"');
		expect(h).toContain("twitter:description\" content=\"x' &lt;y>\"");
		expect(h).not.toContain('content="A "b"');
	});
});
