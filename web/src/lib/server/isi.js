// Isi situs dibaca dari berkas content/ situs lama sampai slice 3 memindahkannya ke JSON (ADR 0051).
// Hanya di server: situs.js dan lab.js membaca process.env.
import { proyek, cariProyek, halamanTampil } from '../../../../content/proyek.js';
import { KLIEN } from '../../../../content/klien.js';
import { situs } from '../../../../content/situs.js';
import { eksperimen, eksperimenUntukProyek, alamatHalaman, TEKS_HUB } from '../../../../content/lab.js';

export { proyek, cariProyek, halamanTampil, KLIEN as klien, situs, eksperimen, eksperimenUntukProyek, alamatHalaman, TEKS_HUB };
