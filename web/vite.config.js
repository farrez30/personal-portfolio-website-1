import { paraglideVitePlugin } from '@inlang/paraglide-js';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
	// Folder situs lama yang dibaca lewat path sampai cut-over (ADR 0050).
	server: { fs: { allow: ['../app', '../components', '../content', '../lib', '../public'] } },
	// Modul dunia di ../components mengimpor three; tanpa dedupe Vite mencarinya dari folder
	// modul itu (node_modules akar repo), yang tidak dipasang di build Vercel (npm ci --prefix web).
	// Modul rak CD lama di ../components (arsip, ADR 0056) mengimpor lewat alias @/ yang menunjuk akar repo.
	resolve: {
		dedupe: ['three', 'n8ao', 'postprocessing', 'leafthrough'],
		alias: [
			// Katalog teknologi tanpa React untuk gambar.js (src/lib/arsip/teknologi-gambar.js); harus sebelum '@'.
			{ find: '@/components/arsitektur/teknologi', replacement: fileURLToPath(new URL('./src/lib/arsip/teknologi-gambar.js', import.meta.url)) },
			{ find: '@', replacement: fileURLToPath(new URL('..', import.meta.url)) }
		]
	},
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter(),
			// Gambar, CV, dan penjelas lab dibaca dari public/ situs lama sampai cut-over (ADR 0050),
			// jadi tidak ada salinan 200 MB. noindex datang dari meta dan header (hooks.server.js).
			files: { assets: '../public' }
		}),

		paraglideVitePlugin({
			project: './project.inlang',
			outdir: './src/lib/paraglide',
			emitTsDeclarations: true,
			// Kedua bahasa selalu berawalan, sama seperti situs lama (next-intl localePrefix "always").
			// Tanpa awalan, bahasa dipilih dari cookie lalu Accept-Language, lalu en.
			strategy: ['url', 'cookie', 'preferredLanguage', 'baseLocale'],
			trailingSlash: 'never',
			urlPatterns: [
				{
					pattern: '/:path(.*)?',
					localized: [
						['id', '/id/:path(.*)?'],
						['en', '/en/:path(.*)?']
					]
				}
			]
		})
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.js',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}', 'scripts/**/*.test.js'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
