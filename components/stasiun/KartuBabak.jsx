"use client";
import { useEffect } from "react";
import { useMode } from "@/components/mode/ModeProvider";
import { pemicuAnchorV5 } from "./naskah";
import { buatPengendali } from "./kartu";
import { kendaliLab } from "./kendaliLab";
import "./kartu.css";

// Memasang pengendali kartu (kartu.js) ke babak cerita v5: tiap <li class="bab"> mendapat
// data-kartu (diam, siap, aktif, keluar), data-varian, dan data-arah, lalu kartu.css yang
// menggerakkannya. Hanya jalan di mode Imersif, saat dunia 3D tampil; di Ringan teks babak tetap
// HTML biasa di samping gambarnya. Tanpa JS semua kartu tampil seperti HTML biasa.
export default function KartuBabak() {
  const { mode } = useMode();

  useEffect(() => {
    if (mode !== "imersif") return;
    const akar = document.getElementById("cerita");
    if (!akar) return;
    const babak = [...akar.querySelectorAll(".bab")];
    const kurangiGerak = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const p = buatPengendali({ jumlah: babak.length, kurangiGerak });
    let titik = [];
    let timer = 0;

    const ukurSeksi = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { atas: r.top + scrollY, tinggi: r.height };
    };
    const pasang = (perubahan) => {
      for (const c of perubahan) {
        const li = babak[c.i];
        li.dataset.varian = c.varian;
        li.dataset.arah = c.arah;
        if (c.fase === "masuk") {
          // Pose awal varian dipasang tanpa transisi dulu, baru dilepas ke keadaan aktif.
          li.dataset.kartu = "siap";
          void li.offsetWidth;
        }
        li.dataset.kartu = c.fase === "masuk" ? "aktif" : "keluar";
      }
      akar.dataset.kartuAktif = String(p.aktif);
    };
    const langkah = () => {
      clearTimeout(timer);
      if (!titik.length) return;
      const r = p.langkah(scrollY, innerHeight, titik, performance.now(), kendaliLab.get().rantai);
      pasang(r.perubahan);
      if (r.tunggu != null) timer = setTimeout(langkah, r.tunggu + 4);
    };
    const ukurUlang = () => {
      titik = pemicuAnchorV5(ukurSeksi);
      langkah();
    };

    akar.style.setProperty("--kartu-keluar", "200ms");
    akar.style.setProperty("--kartu-masuk", "600ms");
    babak.forEach((li) => (li.dataset.kartu = "diam"));
    const ro = new ResizeObserver(ukurUlang);
    ro.observe(document.body);
    addEventListener("scroll", langkah, { passive: true });
    const lepasKendali = kendaliLab.dengar(langkah);
    ukurUlang();

    return () => {
      clearTimeout(timer);
      ro.disconnect();
      removeEventListener("scroll", langkah);
      lepasKendali();
      babak.forEach((li) => {
        delete li.dataset.kartu;
        delete li.dataset.varian;
        delete li.dataset.arah;
      });
      delete akar.dataset.kartuAktif;
    };
  }, [mode]);

  return null;
}
