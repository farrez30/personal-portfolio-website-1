import { muatProyek } from '#lib/server/proyek.js';

export const load = ({ params }) => muatProyek(params.slug);
