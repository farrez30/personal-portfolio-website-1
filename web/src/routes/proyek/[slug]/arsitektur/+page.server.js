import { error } from '@sveltejs/kit';
import { muatProyek } from '#lib/server/proyek.js';

export const load = ({ params }) => {
	const isi = muatProyek(params.slug);
	if (!isi.p.arsitektur) error(404);
	return { p: isi.p };
};
