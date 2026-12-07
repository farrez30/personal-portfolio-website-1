import { izubot } from '#lib/server/izubot.js';

export const POST = ({ request, params }) => izubot(params.aksi, request);
