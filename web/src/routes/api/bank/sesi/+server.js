import { sesi } from '#lib/server/bank.js';

export const GET = ({ request }) => sesi(request);
