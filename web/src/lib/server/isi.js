// Isi situs: content/*.js situs lama, ditimpa web/content/*.json yang disunting dari /admin
// (Sveltia, ADR 0051; aturan penimpaan di ../konten.js).
// Hanya di server: situs.js dan lab.js membaca process.env.
import { halamanTampil } from '../../../../content/proyek.js';
import { situs as situsDasar } from '../../../../content/situs.js';
import { proyek, KLIEN, gabungSitus } from '../konten.js';
import situsJson from '../../../content/situs.json';
import { eksperimen, eksperimenUntukProyek, alamatHalaman, TEKS_HUB } from '../../../../content/lab.js';

const situs = gabungSitus(situsDasar, situsJson);
/** @param {string} slug */
const cariProyek = (slug) => proyek.find((p) => p.slug === slug) ?? null;

export { proyek, cariProyek, halamanTampil, KLIEN as klien, situs, eksperimen, eksperimenUntukProyek, alamatHalaman, TEKS_HUB };
