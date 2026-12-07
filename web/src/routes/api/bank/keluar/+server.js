import { keluar } from '#lib/server/bank.js';

export const POST = ({ request }) => keluar(request);
