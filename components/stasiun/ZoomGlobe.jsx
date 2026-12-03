"use client";
// Tombol zoom bumi di seksi penutup (mode Imersif): samar di pojok bawah, terang saat disentuh atau difokus, dan
// bisa disembunyikan jadi satu tombol kaca pembesar. Tombol mengirim peristiwa "globe-zoom" ke DuniaV5, yang
// meneruskannya ke adegan (faktor > 1 menjauh). Ctrl atau Cmd + gulir dan cubit dua jari jalan tanpa tombol ini.
import { useEffect, useState } from "react";
import { PiMagnifyingGlassBold, PiMinusBold, PiPlusBold, PiXBold } from "react-icons/pi";

const TEKS = {
  id: { dekat: "Perbesar bumi", jauh: "Perkecil bumi", tutup: "Sembunyikan tombol zoom", buka: "Tampilkan tombol zoom" },
  en: { dekat: "Zoom in on Earth", jauh: "Zoom out from Earth", tutup: "Hide zoom buttons", buka: "Show zoom buttons" },
};
const LANGKAH = 1.35;
const SIMPAN = "zoom-globe";

export default function ZoomGlobe({ locale }) {
  const t = TEKS[locale] ?? TEKS.en;
  const [tampil, setTampil] = useState(true);
  useEffect(() => {
    if (localStorage.getItem(SIMPAN) === "sembunyi") setTampil(false);
  }, []);
  const ubah = (v) => {
    setTampil(v);
    localStorage.setItem(SIMPAN, v ? "tampil" : "sembunyi");
  };
  const zoom = (f) => dispatchEvent(new CustomEvent("globe-zoom", { detail: f }));

  return (
    <div className="bab__zoom">
      <div className="bab__zoom-isi" data-tampil={tampil ? "1" : "0"}>
        {tampil ? (
          <>
            <button type="button" className="bab__zoom-tombol" aria-label={t.dekat} onClick={() => zoom(1 / LANGKAH)}>
              <PiPlusBold aria-hidden="true" />
            </button>
            <button type="button" className="bab__zoom-tombol" aria-label={t.jauh} onClick={() => zoom(LANGKAH)}>
              <PiMinusBold aria-hidden="true" />
            </button>
            <button type="button" className="bab__zoom-tombol" aria-label={t.tutup} onClick={() => ubah(false)}>
              <PiXBold aria-hidden="true" />
            </button>
          </>
        ) : (
          <button type="button" className="bab__zoom-tombol" aria-label={t.buka} onClick={() => ubah(true)}>
            <PiMagnifyingGlassBold aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
