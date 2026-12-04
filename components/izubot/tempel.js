// Menempel gambar Izubot (string SVG dari gambar.js) ke <svg> tiap bingkai tanpa mengurai ulang seluruhnya.
// innerHTML tiap bingkai memakan sekitar 0,3 ms untuk 26 elemen (diukur di Chrome, 4 Des 2026). Selama susunan
// elemen dan nama atributnya sama dengan bingkai sebelumnya, yang diganti hanya nilai yang berubah; begitu susunannya
// berbeda (aktivitas berganti, benda muncul), seluruhnya diurai ulang sekali lewat innerHTML.

const TOKEN = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>|([^<]+)/g;
const ATRIBUT = /([\w:-]+)="([^"]*)"/g;
const ENTITAS = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'" };
const lepas = (s) => (s.includes("&") ? s.replace(/&(amp|lt|gt|quot|apos|#39);/g, (_, k) => ENTITAS[k]) : s);

// Susunan (tag, nama atribut, letak teks) sebagai satu string, dan semua nilainya berurutan.
export function urai(s) {
  let tanda = "";
  const nilai = [];
  for (const m of s.matchAll(TOKEN)) {
    if (m[5] !== undefined) {
      tanda += "#";
      nilai.push(lepas(m[5]));
    } else if (m[1]) tanda += `</${m[2]}>`;
    else {
      // m[3] pasti berbentuk ` nama="nilai"` berulang (dijamin TOKEN), jadi dipecah di tanda kutip: lebih murah dari regex
      const p = m[3].split('"');
      tanda += `<${m[2]}`;
      for (let k = 0; k + 1 < p.length; k += 2) {
        tanda += p[k].slice(0, -1);
        nilai.push(lepas(p[k + 1]));
      }
      tanda += m[4] ? "/>" : ">";
    }
  }
  return { tanda, nilai };
}

// Simpul DOM untuk tiap nilai, urut dokumen. null bila hasil urai browser tidak cocok dengan token kita
// (misalnya atribut berkutip tunggal yang tidak tertangkap TOKEN); pemanggil lalu kembali ke innerHTML.
function petakan(akar, s) {
  const sasaran = [];
  const jalan = document.createTreeWalker(akar, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (const m of s.matchAll(TOKEN)) {
    if (m[1]) continue;
    const n = jalan.nextNode();
    if (!n) return null;
    if (m[5] !== undefined) {
      if (n.nodeType !== 3) return null;
      sasaran.push([n, null]);
      continue;
    }
    if (n.nodeType !== 1 || n.localName.toLowerCase() !== m[2].toLowerCase()) return null;
    for (const a of m[3].matchAll(ATRIBUT)) sasaran.push([n, a[1]]);
  }
  return jalan.nextNode() ? null : sasaran;
}

// Tempel s ke akar. ingat: objek kosong per <svg>, menyimpan susunan dan nilai bingkai sebelumnya.
export function tempel(akar, s, ingat) {
  const { tanda, nilai } = urai(s);
  if (tanda !== ingat.tanda || !ingat.sasaran) {
    akar.innerHTML = s;
    ingat.tanda = tanda;
    ingat.nilai = nilai;
    ingat.sasaran = petakan(akar, s);
    if (!ingat.sasaran) ingat.tanda = null; // tidak cocok: bingkai berikutnya diurai ulang lagi
    return;
  }
  const lama = ingat.nilai;
  for (let i = 0; i < nilai.length; i++) {
    if (nilai[i] === lama[i]) continue;
    const [n, nama] = ingat.sasaran[i];
    if (nama) n.setAttribute(nama, nilai[i]);
    else n.data = nilai[i];
  }
  ingat.nilai = nilai;
}

// Penjatah bingkai untuk HP lambat: rata-rata bergerak biaya gambar per bingkai. Di atas `batas` ms, gambar diperbarui
// tiap bingkai kedua (fisika tetap jalan tiap bingkai); turun di bawah `pulih` ms, kembali tiap bingkai.
export function buatPenjatah(batas = 0.8, pulih = 0.6) {
  let rata = 0;
  let hemat = false;
  let lewat = false;
  return {
    get hemat() {
      return hemat;
    },
    // true bila bingkai ini digambar
    boleh() {
      lewat = hemat && !lewat;
      return !lewat;
    },
    catat(ms) {
      rata = rata ? rata * 0.9 + ms * 0.1 : ms;
      if (!hemat && rata > batas) hemat = true;
      else if (hemat && rata < pulih) hemat = false;
    },
  };
}
