// Semua modul polos situs lama yang dipakai versi Immersive, di satu tempat (ADR 0050). Diimpor lewat
// path dan tidak diubah di sini; saat cut-over (ADR 0055) foldernya pindah ke web/ dan cukup berkas
// ini yang disesuaikan. Modul itu JS tanpa JSDoc, jadi tipe yang ditebak TypeScript darinya terlalu
// sempit (objek opsi bertipe never[], peta bertipe literal); di sini semuanya dilonggarkan ke any.
import * as naskahV5 from '../../../../components/stasiun/naskah.js';
import * as naskahLama from '../../../../components/dunia/naskah.js';
import * as lab from '../../../../components/stasiun/lab.js';
import * as kendali from '../../../../components/stasiun/kendaliLab.js';
import * as seret from '../../../../components/stasiun/seret.js';
import * as teksLab from '../../../../components/stasiun/teksLab.js';
import * as kartu from '../../../../components/stasiun/kartu.js';
import * as suaraBersama from '../../../../components/imersif/suara.js';
import * as cerita from '../../../../content/cerita-v5.js';
import { proyek as proyekGabung, KLIEN as klienGabung } from '../konten.js';
import * as musik from '../../../../content/musik.js';
import * as daftarLagu from '../../../../components/musik/daftarLagu.js';
import * as pengecil from '../../../../components/musik/pengecil.js';
import * as mulaiMusik from '../../../../components/musik/mulai.js';
import * as coretan from '../../../../components/pembuka/coretan.js';
import * as tata from '../../../../components/pembuka/tata.js';
import * as skenario from '../../../../components/pembuka/skenario.js';
import * as klien from '../../../../content/klien.js';
import * as cincin from '../../../../components/klien/cincin.js';

/** @type {any} */ const N = naskahV5;
/** @type {any} */ const NL = naskahLama;
/** @type {any} */ const LB = lab;
/** @type {any} */ const KL = kendali;
/** @type {any} */ const C = cerita;
/** @type {any} */ const MS = musik;
/** @type {any} */ const DL = daftarLagu;
/** @type {any} */ const PK = pengecil;
/** @type {any} */ const SK = skenario;

export const ANCHOR_V5 = N.ANCHOR_V5;
export const pemicuAnchorV5 = N.pemicuAnchorV5;
export const anchorAktif = NL.anchorAktif;
export const {
	susunLab,
	buatRel,
	titikLoker,
	lokerGulir,
	kDariGulir,
	gulirLoker,
	alamatPanel,
	panelDariAlamat,
	hudRuang,
	lokerRuang,
	ruangLain,
	hudTampil,
	seksiDekat,
	BUKA,
	JEDA_RUANG
} = LB;
export const kendaliLab = KL.kendaliLab;
export const AWAL = KL.AWAL;
export const pasangSeret = /** @type {any} */ (seret).pasangSeret;
export const { TEKS_LAB, teksRuang, umumRuang } = /** @type {any} */ (teksLab);
export const buatPengendali = /** @type {any} */ (kartu).buatPengendali;
export const suara = /** @type {any} */ (suaraBersama).suara;
export const BABAK_V5 = C.BABAK_V5;
export const JUDUL_V5 = C.JUDUL_V5;
/** @type {any[]} */
// Proyek dan klien dari ../konten.js: isi lama ditimpa JSON dari /admin.
export const PROYEK = /** @type {any} */ (proyekGabung);
export const { LAGU, albumMusik, SUASANA, SEMUA_SUASANA, SUASANA_LAGU, TEKS_PEMUTAR } = MS;
export const { antrianSuasana, laguBerikutnya, formatDurasi, suasanaOtomatis } = DL;
export const buatPengecil = PK.buatPengecil;
export const { buatPemutar, mulaiSaatGestur } = /** @type {any} */ (mulaiMusik);
export const VARIAN = /** @type {any} */ (coretan).VARIAN;
export const tataCatatan = /** @type {any} */ (tata).tataCatatan;
export const { skenarioHalaman, seksiAktif, kunciLihat, skenarioAktif, tujuanHalaman } = SK;

export const { KELOMPOK, cakramDepan } = /** @type {any} */ (klien);
export const KLIEN = /** @type {any} */ (klienGabung);
/** @param {string} k @param {any[]} [daftar] */
export const klienKelompok = (k, daftar = KLIEN) => daftar.filter((x) => x.kelompok === k);
export const { kemajuanSeksi, bentukCincin } = /** @type {any} */ (cincin);

// Adegan three.js dimuat terpisah, sesudah halaman tampil (sama dengan import() di DuniaV5.jsx).
/** @returns {Promise<any>} */
export const muatAdegan = () => import('../../../../components/stasiun/adegan.js');
