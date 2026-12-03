import { paraglideVitePlugin } from '@inlang/paraglide-js';
import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
	// Folder situs lama yang dibaca lewat path sampai cut-over (ADR 0050).
	server: { fs: { allow: ['../app', '../components', '../content'] } },
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter()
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
