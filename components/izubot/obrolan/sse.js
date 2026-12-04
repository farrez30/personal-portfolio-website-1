// Pengurai server-sent events untuk jawaban Izubot. Fetch memberi potongan teks sembarang (bisa memotong di tengah
// baris atau di tengah karakter multibyte), jadi sisa yang belum lengkap disimpan sampai potongan berikutnya.
// Baris komentar (": ping", heartbeat dari server) diabaikan. Modul polos supaya bisa dites di Node dan dipindah ke Svelte.

export function buatPengurai(kirim) {
  let sisa = "";
  let nama = "message";
  let data = [];
  const selesaikan = () => {
    if (data.length) {
      const teks = data.join("\n");
      let isi;
      try {
        isi = JSON.parse(teks);
      } catch {
        isi = teks;
      }
      kirim({ event: nama, data: isi });
    }
    nama = "message";
    data = [];
  };
  return {
    dorong(potongan) {
      sisa += potongan;
      let i;
      while ((i = sisa.search(/\r\n|\n|\r/)) >= 0) {
        const baris = sisa.slice(0, i);
        sisa = sisa.slice(sisa[i] === "\r" && sisa[i + 1] === "\n" ? i + 2 : i + 1);
        if (baris === "") selesaikan();
        else if (baris.startsWith(":")) continue;
        else {
          const titik = baris.indexOf(":");
          const kunci = titik < 0 ? baris : baris.slice(0, titik);
          let nilai = titik < 0 ? "" : baris.slice(titik + 1);
          if (nilai.startsWith(" ")) nilai = nilai.slice(1);
          if (kunci === "event") nama = nilai;
          else if (kunci === "data") data.push(nilai);
        }
      }
    },
    tutup() {
      if (sisa) this.dorong("\n");
      selesaikan();
    },
  };
}

// Baca seluruh badan respons fetch sebagai SSE. Mengembalikan setelah aliran habis atau dibatalkan lewat signal.
export async function bacaAliran(respons, kirim) {
  const pengurai = buatPengurai(kirim);
  const pembaca = respons.body.getReader();
  const dekoder = new TextDecoder();
  for (;;) {
    const { value, done } = await pembaca.read();
    if (done) break;
    pengurai.dorong(dekoder.decode(value, { stream: true }));
  }
  pengurai.dorong(dekoder.decode());
  pengurai.tutup();
}
