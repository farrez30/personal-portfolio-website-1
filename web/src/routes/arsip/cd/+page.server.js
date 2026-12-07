import { situs } from '#lib/server/isi.js';

export const load = () => ({ situs: { cv: situs.cv, email: situs.email, whatsapp: situs.whatsapp, linkedin: situs.linkedin, github: situs.github } });
