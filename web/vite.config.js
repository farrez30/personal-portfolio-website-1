import { paraglideVitePlugin } from '@inlang/paraglide-js';
import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
	// Folder situs lama yang dibaca lewat path sampai cut-over (ADR 0050).
	server: { fs: { allow: ['../app', '../components', '../content'] } },
	// Modul dunia di ../components mengimpor three; tanpa dedupe Vite mencarinya dari folder
	// modul itu (node_modules akar repo), yang tidak dipasang di build Vercel (npm ci --prefix web).
	resolve: { dedupe: ['three'] },
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter(),
			// Aset situs lama (tekstur dunia, suara, musik, ilustrasi) disajikan dari public/ yang sama
			// sampai cut-over, bukan disalin (ADR 0050). robots.txt bawaan template ikut hilang: isinya
			// mengizinkan semua, sama dengan tanpa berkas; noindex tetap lewat meta dan header.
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
