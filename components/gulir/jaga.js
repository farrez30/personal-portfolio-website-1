// Menjaga tautan #seksi tetap mendarat di seksinya selama tata letak beranda masih memanjang.
//
// Router Next menggulir ke #modul-lab tepat saat halaman dirender, sebelum seksi cerita di atasnya
// mendapat tinggi penuhnya. Di HP (375x812) modul lab masih di y 4850 saat itu lalu terdorong ke
// 12891, sehingga tombol Back halaman proyek mendarat di meja 4 (5 Des 2026). Selama `batas`
// milidetik, setiap perubahan ukuran body menggulir ulang ke elemen itu; begitu pengunjung menggulir,
// menyentuh, atau menekan tombol, penjaga berhenti supaya tidak merebut gulirnya.

const SENTUH = ["wheel", "touchstart", "pointerdown", "keydown"];

export function jagaHash(el, { win = globalThis, batas = 2500 } = {}) {
  let henti = false;
  const sesuaikan = () => {
    if (henti) return;
    // seksi yang tersembunyi (mode Ringan) tidak punya kotak; padanannya diurus RinganHidup
    if (!el.getClientRects().length) return;
    const atas = el.getBoundingClientRect().top;
    if (Math.abs(atas) > 1) win.scrollBy(0, atas);
  };
  const ro = new win.ResizeObserver(sesuaikan);
  ro.observe(win.document.body);
  const lepas = () => {
    if (henti) return;
    henti = true;
    ro.disconnect();
    win.clearTimeout(waktu);
    for (const e of SENTUH) win.removeEventListener(e, lepas);
  };
  for (const e of SENTUH) win.addEventListener(e, lepas, { passive: true });
  const waktu = win.setTimeout(lepas, batas);
  sesuaikan();
  return lepas;
}
