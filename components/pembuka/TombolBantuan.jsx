"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { PiQuestionBold } from "react-icons/pi";
import { usePathname } from "@/i18n/navigation";
import { useMode } from "@/components/mode/ModeProvider";
import { cariSkenario } from "./skenario";
import { lingkar } from "./coretan";

const LABEL = { id: "Tampilkan petunjuk", en: "Show hints" };
const KUNCI_COLEK = "petunjuk:colek";

// Tombol "?" di bilah: memutar ulang petunjuk kapur halaman ini (Pembuka.jsx). Hanya tampil di
// halaman yang punya skenario. Colekan sekali seumur kunjungan (pilihan Farrez 3 Des 2026): pertama
// kali pengunjung kembali ke puncak setelah menggulir jauh, tombolnya bergoyang dan dilingkari kapur.
export default function TombolBantuan() {
  const locale = useLocale();
  const jalur = usePathname();
  const { mode } = useMode();
  const ada = Boolean(cariSkenario(jalur, mode));
  const [colek, setColek] = useState(false);
  const tombol = useRef(null);
  const label = LABEL[locale] ?? LABEL.en;
  // Lingkar 44 px ditambah sedikit; satu bentuk cukup karena colekannya hanya 2,6 detik.
  const garis = useMemo(() => lingkar({ x: 4, y: 4, w: 40, h: 40 }, 97, { pad: 2, goyang: 1.4 }), []);

  useEffect(() => {
    if (!ada) return;
    try {
      if (localStorage.getItem(KUNCI_COLEK)) return;
    } catch {}
    let turun = false;
    const gulir = () => {
      if (scrollY > innerHeight * 0.8) turun = true;
      if (!turun || scrollY > 40 || document.querySelector(".pembuka-tirai")) return;
      removeEventListener("scroll", gulir);
      try {
        localStorage.setItem(KUNCI_COLEK, "1");
      } catch {}
      setColek(true);
      setTimeout(() => setColek(false), 2600);
    };
    addEventListener("scroll", gulir, { passive: true });
    return () => removeEventListener("scroll", gulir);
  }, [ada]);

  useEffect(() => {
    const p = tombol.current?.querySelector("path");
    if (p) p.style.setProperty("--panjang", String(Math.ceil(p.getTotalLength()) + 2));
  }, [colek]);

  if (!ada) return null;
  return (
    <button
      ref={tombol}
      type="button"
      className="tema tombol-bantuan"
      data-colek={colek || undefined}
      aria-label={label}
      title={label}
      onClick={() => window.dispatchEvent(new CustomEvent("petunjuk:buka"))}
    >
      <PiQuestionBold aria-hidden="true" />
      {colek && (
        <svg className="tombol-bantuan__kapur" viewBox="0 0 48 48" aria-hidden="true">
          <path d={garis} />
        </svg>
      )}
    </button>
  );
}
