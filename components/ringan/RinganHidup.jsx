"use client";
import { useEffect, useRef } from "react";
import { useMode } from "@/components/mode/ModeProvider";

// Gerak susunan Ringan yang butuh JS: seksi di bawah layar muncul sekali saat masuk layar, dan
// ilustrasi proyek mengikuti kursor di daftar kerja (hanya pointer halus, seperti
// dennissnellenberg.com). Elemen yang sudah terlihat saat dipasang tidak disembunyikan, jadi
// tidak ada kedip; tanpa JS semuanya tampil diam.
export default function RinganHidup() {
  const { mode } = useMode();
  const pratinjau = useRef(null);

  useEffect(() => {
    if (mode !== "ringan") return;
    const akar = document.querySelector(".ringan");
    if (!akar) return;
    const semua = [...akar.querySelectorAll("[data-muncul]")];
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es) {
          if (!e.isIntersecting) continue;
          e.target.setAttribute("data-muncul", "ya");
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    for (const el of semua) {
      if (el.getBoundingClientRect().top > innerHeight * 0.88) {
        el.setAttribute("data-muncul", "tunggu");
        io.observe(el);
      } else el.setAttribute("data-muncul", "");
    }
    return () => {
      io.disconnect();
      for (const el of semua) el.setAttribute("data-muncul", "");
    };
  }, [mode]);

  // Tautan dari halaman lain (/#modul-lab, #kontak) menuju seksi Imersif yang tersembunyi di mode
  // Ringan: arahkan ke padanannya di susunan Ringan.
  useEffect(() => {
    if (mode !== "ringan") return;
    const PADANAN = { "#modul-lab": "kerja", "#cerita": "kerja", "#kontak": "kontak-ringan", "#klien": "kerja" };
    const arahkan = () => {
      const id = PADANAN[location.hash];
      if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
    };
    arahkan();
    addEventListener("hashchange", arahkan);
    return () => removeEventListener("hashchange", arahkan);
  }, [mode]);

  useEffect(() => {
    if (mode !== "ringan") return;
    const halus = matchMedia("(hover: hover) and (pointer: fine)");
    if (!halus.matches) return;
    const kotak = pratinjau.current;
    const img = kotak.querySelector("img");
    const daftar = document.querySelector(".ringan-kerja__daftar");
    if (!daftar) return;
    // Posisi mengejar kursor dengan peluruhan per bingkai, supaya gambar terasa punya berat.
    const sasaran = { x: 0, y: 0 };
    const kini = { x: 0, y: 0 };
    let raf = 0;
    let tampil = false;
    const langkah = () => {
      kini.x += (sasaran.x - kini.x) * 0.2;
      kini.y += (sasaran.y - kini.y) * 0.2;
      kotak.style.translate = `${kini.x}px ${kini.y}px`;
      raf = Math.abs(sasaran.x - kini.x) + Math.abs(sasaran.y - kini.y) > 0.3 || tampil ? requestAnimationFrame(langkah) : 0;
    };
    const gerak = (e) => {
      sasaran.x = e.clientX + 28;
      sasaran.y = e.clientY - kotak.offsetHeight / 2;
      if (!raf) raf = requestAnimationFrame(langkah);
    };
    const masuk = (e) => {
      const a = e.target.closest?.("a[data-gambar]");
      if (!a) return;
      if (!tampil) {
        gerak(e);
        kini.x = sasaran.x;
        kini.y = sasaran.y;
      }
      if (img.getAttribute("src") !== a.dataset.gambar) img.src = a.dataset.gambar;
      tampil = true;
      kotak.dataset.tampil = "";
      if (!raf) raf = requestAnimationFrame(langkah);
    };
    const keluar = (e) => {
      if (e.relatedTarget?.closest?.("a[data-gambar]")) return;
      tampil = false;
      delete kotak.dataset.tampil;
    };
    daftar.addEventListener("pointerover", masuk);
    daftar.addEventListener("pointerout", keluar);
    addEventListener("pointermove", gerak, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      daftar.removeEventListener("pointerover", masuk);
      daftar.removeEventListener("pointerout", keluar);
      removeEventListener("pointermove", gerak);
      delete kotak.dataset.tampil;
    };
  }, [mode]);

  return (
    <div ref={pratinjau} className="ringan-pratinjau" aria-hidden="true">
      <img alt="" />
    </div>
  );
}
