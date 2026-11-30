// Tarikan globe dengan penunjuk (mouse, sentuh, pena) pada zona kosong di seksi penutup (ADR 0031). Zona memakai
// touch-action: pan-y (stasiun.css), jadi di layar sentuh gulir vertikal tetap milik peramban dan hanya geseran
// mendatar yang sampai ke sini; kemiringan hanya dari mouse atau pena karena sumbu tegaknya dipakai gulir.
// `seret` = { mulai() => boolean, geser(dx, dy, dtDetik), lepas(diamDetik) } dari adegan.js (piksel layar).
const AMBANG_SENTUH = 6; // px mendatar sebelum geseran sentuh dianggap tarikan globe
const AMBANG_GULIR = 8; // px tegak lebih dulu: ini gulir halaman, bukan tarikan

export function pasangSeret(zona, seret, { sekarang = () => performance.now() } = {}) {
  let id = null;
  let sentuh = false;
  let jalan = false; // tarikan sudah dimulai di adegan
  let x0 = 0, y0 = 0, x = 0, y = 0, t = 0, tGerak = 0;

  const mulai = () => {
    if (!seret.mulai()) return false;
    jalan = true;
    zona.setAttribute("data-seret", "");
    return true;
  };
  const akhir = (e) => {
    if (id == null || (e && e.pointerId !== id)) return;
    id = null;
    if (jalan) {
      jalan = false;
      zona.removeAttribute("data-seret");
      seret.lepas((sekarang() - tGerak) / 1000);
    }
  };
  const turun = (e) => {
    if (id != null || e.isPrimary === false || (e.pointerType === "mouse" && e.button !== 0)) return;
    sentuh = e.pointerType === "touch";
    id = e.pointerId;
    x0 = x = e.clientX;
    y0 = y = e.clientY;
    t = tGerak = sekarang();
    if (!sentuh && !mulai()) {
      id = null;
      return;
    }
    // penangkapan boleh gagal (penunjuk sudah tidak aktif): tarikan tetap jalan, hanya kehilangan gerakan di luar zona
    try {
      zona.setPointerCapture?.(id);
    } catch {}
  };
  const gerak = (e) => {
    if (e.pointerId !== id) return;
    if (!jalan) {
      // sentuh: tunggu niat. Tegak dulu = gulir halaman, jadi lepaskan tanpa menyentuh globe.
      const [dx, dy] = [e.clientX - x0, e.clientY - y0];
      if (Math.abs(dy) > AMBANG_GULIR && Math.abs(dy) > Math.abs(dx)) {
        id = null;
        return;
      }
      if (Math.abs(dx) > AMBANG_SENTUH && Math.abs(dx) > Math.abs(dy) && mulai()) {
        x = x0;
        t = tGerak = sekarang();
      } else return;
    }
    const n = sekarang();
    const [dx, dy] = [e.clientX - x, sentuh ? 0 : e.clientY - y];
    seret.geser(dx, dy, (n - t) / 1000);
    if (dx !== 0 || dy !== 0) tGerak = n;
    x = e.clientX;
    y = e.clientY;
    t = n;
  };

  zona.addEventListener("pointerdown", turun);
  zona.addEventListener("pointermove", gerak);
  zona.addEventListener("pointerup", akhir);
  zona.addEventListener("pointercancel", akhir);
  zona.addEventListener("lostpointercapture", akhir);
  zona.setAttribute("data-putar", "");
  return () => {
    akhir(null);
    zona.removeAttribute("data-putar");
    for (const [n, f] of [["pointerdown", turun], ["pointermove", gerak], ["pointerup", akhir], ["pointercancel", akhir], ["lostpointercapture", akhir]]) zona.removeEventListener(n, f);
  };
}
