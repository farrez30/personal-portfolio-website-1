import { dev } from '$app/environment';
import { kunciTurnstile } from '#lib/server/turnstile.js';

export const load = () => ({ turnstile: kunciTurnstile(process.env, dev) });
