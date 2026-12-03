// Pengiriman form kontak tanpa paket @emailjs/browser dan sweetalert2: REST EmailJS yang sama
// dengan yang dipanggil paket itu, dan pesan WhatsApp berisi isi form.

// ID EmailJS memang publik (dipakai dari browser), sama dengan Contact.jsx.
export const EMAILJS = { service: 'service_n9r4x8p', template: 'template_s50v8c4', kunci: 'sHLzgGlimFe2gylV8' };
export const ALAMAT_EMAILJS = 'https://api.emailjs.com/api/v1.0/email/send';

/** @typedef {{ name: string, email: string, subject: string, message: string }} Isi */

/** Nama, email, dan pesan wajib. @param {Isi} isi */
export const kurang = ({ name, email, message }) => !name || !email || !message;

/**
 * Pesan akhir: baris brief dari wizard di atas pesan. Pesan kosong tetap kosong walau ada brief,
 * supaya pemeriksaan wajib isi tetap berlaku.
 * @param {string} pesan @param {string} brief @param {string} judulBrief
 */
export const gabungPesan = (pesan, brief, judulBrief) => (brief && pesan ? `${judulBrief}:\n${brief}\n\n${pesan}` : pesan);

/**
 * @param {Isi} isi
 * @param {typeof fetch} [ambil]
 */
export async function kirimEmailJs(isi, ambil = fetch) {
	const res = await ambil(ALAMAT_EMAILJS, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ service_id: EMAILJS.service, template_id: EMAILJS.template, user_id: EMAILJS.kunci, template_params: isi })
	});
	if (!res.ok) throw new Error(`EmailJS ${res.status}`);
}

/** Tautan WhatsApp berisi subjek tebal, pesan, lalu nama dan email. @param {string} nomor @param {Isi} isi */
export function tautanWa(nomor, { name, email, subject, message }) {
	const teks = [subject ? `*${subject}*` : null, message, `${name}${email ? ` (${email})` : ''}`].filter(Boolean).join('\n\n');
	return `https://wa.me/${nomor}?text=${encodeURIComponent(teks)}`;
}

/** Alamat yang ditampilkan dari tautan, tanpa https:// dan www. @param {string} u */
export const tanpaSkema = (u) => String(u).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
