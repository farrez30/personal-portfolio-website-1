// Konfigurasi Sveltia CMS untuk /admin (ADR 0051). Disajikan sebagai JSON, yang juga YAML sah,
// jadi satu objek ini sumbernya dan tesnya bisa mencocokkan nama kolom dengan web/content/*.json.

const REPO = 'farrez30/personal-portfolio-website-1';
const CABANG = 'master';

/** @param {string} nama @param {string} label @param {boolean} [panjang] */
const teks = (nama, label, panjang = false) => ({
	name: nama,
	label,
	widget: panjang ? 'text' : 'string',
	required: false
});

/** Teks dua bahasa; kosong berarti memakai isi lama. @param {string} nama @param {string} label @param {boolean} [panjang] */
const duaBahasa = (nama, label, panjang = false) => ({
	name: nama,
	label,
	widget: 'object',
	required: false,
	collapsed: true,
	fields: [teks('id', 'Bahasa Indonesia', panjang), teks('en', 'English', panjang)]
});

const slug = { name: 'slug', label: 'Kode (jangan diubah)', widget: 'string', pattern: ['^[a-z0-9-]+$', 'Huruf kecil, angka, dan tanda hubung'] };
const tampil = { name: 'tampil', label: 'Tampil di situs', widget: 'boolean', default: true };

/** @param {string} asal alamat proxy login, tanpa garis miring di akhir */
export function buatConfig(asal) {
	return {
		backend: { name: 'github', repo: REPO, branch: CABANG, api_root: asal, base_url: asal, auth_endpoint: 'auth' },
		media_folder: 'public/assets/unggahan',
		public_folder: '/assets/unggahan',
		collections: [
			{
				name: 'isi',
				label: 'Isi situs',
				format: 'json',
				files: [
					{
						name: 'situs',
						label: 'Tautan pribadi',
						file: 'web/content/situs.json',
						fields: [
							{ ...teks('cv', 'CV (jalur atau https)'), hint: 'Contoh: /assets/FarrezCV.pdf' },
							{ ...teks('email', 'Email'), widget: 'string' },
							{ ...teks('whatsapp', 'Nomor WhatsApp'), hint: 'Angka saja, dengan kode negara, tanpa +' },
							teks('linkedin', 'LinkedIn (https)'),
							teks('github', 'GitHub (https)')
						]
					},
					{
						name: 'klien',
						label: 'Klien',
						file: 'web/content/klien.json',
						fields: [
							{
								name: 'daftar',
								label: 'Klien',
								widget: 'list',
								summary: '{{fields.nama}}',
								fields: [slug, tampil, teks('nama', 'Nama'), duaBahasa('industri', 'Industri'), duaBahasa('kerja', 'Pekerjaan', true)]
							}
						]
					},
					{
						name: 'proyek',
						label: 'Proyek',
						file: 'web/content/proyek.json',
						fields: [
							{
								name: 'daftar',
								label: 'Proyek',
								widget: 'list',
								summary: '{{fields.slug}}',
								fields: [
									slug,
									tampil,
									duaBahasa('judul', 'Judul'),
									teks('status', 'Status'),
									teks('periode', 'Periode'),
									duaBahasa('ringkas', 'Ringkasan', true)
								]
							}
						]
					}
				]
			}
		]
	};
}

/** Nama kolom bertingkat dari satu koleksi file, untuk dicocokkan dengan kunci JSON. @param {any[]} fields @returns {string[]} */
export function namaKolom(fields, awalan = '') {
	return fields.flatMap((f) => {
		const jalur = awalan + f.name;
		return f.fields ? [jalur, ...namaKolom(f.fields, jalur + '.')] : [jalur];
	});
}
