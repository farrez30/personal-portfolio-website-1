// Teks panel obrolan Izubot, EN dan ID (label lokal seperti tombol jeda, ADR 0061). Izubot bicara sebagai "aku";
// pengunjung disapa "Anda" mengikuti teks situs, dan sebisanya tanpa kata ganti.

export const TEKS = {
  en: {
    judul: "Chat with Izubot",
    tutupObrolan: "Close chat",
    bahasa: "Language",
    pembuka: "Hi! I'm Izubot. Ask me about Farrez, his work, or how to get around this site.",
    saran: ["What has Farrez built?", "How do I contact him?", "Who are you?"],
    tempat: "Ask Izubot something",
    kirim: "Send",
    sisa: (n) => `${n} left`,
    memuat: "Izubot is thinking",
    siapkan: "Getting the chalk ready",
    galat: {
      jaringan: "My chalk line got cut. Check the connection and try again.",
      llm: "I lost my train of thought. Here's what I know for sure.",
      sibuk: "Lots of visitors right now. Give me a few seconds.",
      plafon: "I've used up today's chalk. The quick answers still work, and the contact form always does.",
      batas: "That's 50 questions for this chat. Farrez is happy to answer the rest himself.",
      laju: "Slow down a little, I'm still writing.",
      turnstile: "I couldn't check this browser. Reload the page and try again.",
      sesi: "This chat expired. Starting a fresh one.",
      layanan: "Izubot's home server is napping. Try again in a minute, or use the contact form.",
    },
    ulangi: "Try again",
    jempolNaik: "Helpful",
    jempolTurun: "Not helpful",
    terimaUmpan: "Thanks",
    tingkat: ["Rule", "Lookup", "Small model", "Big model"],
    jejak: (tingkat, ms, biaya) => `${tingkat}, ${ms} ms, ${biaya}`,
    jejakLabel: "How this was answered",
    kenal: {
      judul: "Mind telling me who you are?",
      isi: "So Farrez knows who stopped by. Optional.",
      nama: "Name",
      perusahaan: "Company",
      setuju: "Farrez may keep this with this chat for 7 days.",
      kirim: "Send",
      nanti: "Not now",
      terima: "Nice to meet you!",
    },
    hapus: "Clear chat",
    hapusTanya: "Clear this chat here and on the server?",
    hapusYa: "Clear",
    batal: "Cancel",
    privasi: "Chats are kept for 7 days. No account, no ads.",
  },
  id: {
    judul: "Ngobrol dengan Izubot",
    tutupObrolan: "Tutup obrolan",
    bahasa: "Bahasa",
    pembuka: "Halo! Aku Izubot. Tanya saja soal Farrez, karyanya, atau cara jalan-jalan di situs ini.",
    saran: ["Farrez bikin apa saja?", "Cara menghubungi Farrez?", "Kamu siapa?"],
    tempat: "Tanya Izubot",
    kirim: "Kirim",
    sisa: (n) => `sisa ${n}`,
    memuat: "Izubot sedang berpikir",
    siapkan: "Menyiapkan kapur",
    galat: {
      jaringan: "Garis kapurku putus. Cek koneksinya, lalu coba lagi.",
      llm: "Aku lupa mau bilang apa. Ini yang aku tahu pasti.",
      sibuk: "Lagi ramai. Tunggu beberapa detik, ya.",
      plafon: "Kapurku untuk hari ini sudah habis. Jawaban cepat tetap jalan, formulir kontak juga.",
      batas: "Sudah 50 pertanyaan di obrolan ini. Sisanya Farrez sendiri yang jawab.",
      laju: "Pelan-pelan, aku masih menulis.",
      turnstile: "Browser ini gagal dicek. Muat ulang halaman, lalu coba lagi.",
      sesi: "Obrolan ini sudah kedaluwarsa. Aku mulai yang baru.",
      layanan: "Server rumahku sedang tidur. Coba lagi semenit lagi, atau lewat formulir kontak.",
    },
    ulangi: "Coba lagi",
    jempolNaik: "Membantu",
    jempolTurun: "Kurang membantu",
    terimaUmpan: "Makasih",
    tingkat: ["Aturan", "Pencarian", "Model kecil", "Model besar"],
    jejak: (tingkat, ms, biaya) => `${tingkat}, ${ms} ms, ${biaya}`,
    jejakLabel: "Cara jawaban ini dibuat",
    kenal: {
      judul: "Boleh kenalan?",
      isi: "Biar Farrez tahu siapa yang mampir. Boleh dilewati.",
      nama: "Nama",
      perusahaan: "Perusahaan",
      setuju: "Farrez boleh menyimpan ini bersama obrolan selama 7 hari.",
      kirim: "Kirim",
      nanti: "Lain kali",
      terima: "Senang kenalan!",
    },
    hapus: "Hapus obrolan",
    hapusTanya: "Hapus obrolan ini di sini dan di server?",
    hapusYa: "Hapus",
    batal: "Batal",
    privasi: "Obrolan disimpan 7 hari. Tanpa akun, tanpa iklan.",
  },
};

export const teks = (bahasa) => TEKS[bahasa === "id" ? "id" : "en"];

// Biaya dalam dolar dengan pemisah sesuai bahasa; di bawah sepersejuta sen ditulis "$0".
export function formatBiaya(usd, bahasa) {
  const loc = bahasa === "id" ? "id-ID" : "en-US";
  if (!(usd > 0)) return "$0";
  return "$" + new Intl.NumberFormat(loc, { maximumSignificantDigits: 2 }).format(usd);
}
export const formatMs = (ms, bahasa) => new Intl.NumberFormat(bahasa === "id" ? "id-ID" : "en-US").format(Math.round(ms));
