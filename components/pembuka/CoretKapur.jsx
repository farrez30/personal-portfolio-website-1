"use client";
import { useEffect, useMemo, useRef } from "react";
import { acak, kurva, lingkar, panah, VARIAN } from "./coretan";
import "./coret.css";

// Coretan kapur di dalam halaman (ajakan kontak, permintaan Farrez 3 Des 2026): bentuk yang sama
// dengan petunjuk, digambar sendiri saat pertama masuk layar lalu bergetar 10 kali sedetik selama
// terlihat. Warnanya currentColor, jadi ikut tema terang dan gelap.

function useCoretan() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const diam = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let jam = null;
    let b = 0;
    const getar = (ya) => {
      clearInterval(jam);
      jam = ya && !diam ? setInterval(() => el.setAttribute("data-b", String((b = (b + 1) % VARIAN))), 100) : null;
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) el.setAttribute("data-tampil", "");
      getar(e.isIntersecting);
    }, { rootMargin: "0px 0px -10% 0px" });
    io.observe(el);
    return () => {
      io.disconnect();
      clearInterval(jam);
    };
  }, []);
  return ref;
}

// Panjang garis untuk gambar-sendiri.
function usePanjang(ref, deps) {
  useEffect(() => {
    for (const p of ref.current?.querySelectorAll("path.v0") ?? []) p.style.setProperty("--panjang", String(Math.ceil(p.getTotalLength()) + 2));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

function Garis({ varian, t = 0, d = 600 }) {
  return (
    <g style={{ "--t": `${t}ms`, "--d": `${d}ms` }}>
      {varian.map((x, b) => (
        <path key={b} className={`v${b}`} d={x} />
      ))}
    </g>
  );
}

const tiga = (f) => Array.from({ length: VARIAN }, (_, b) => f(b));

// Wajah senyum: lingkar kepala, dua mata, dan senyum melengkung.
export function Senyum({ ukuran = 52, tunda = 0, className = "" }) {
  const ref = useCoretan();
  const garis = useMemo(() => {
    const u = ukuran;
    const kepala = tiga((b) => lingkar({ x: 6, y: 6, w: u - 12, h: u - 12 }, 11 + b * 13, { pad: 0, goyang: 1.2 }));
    const mata = tiga((b) => {
      const r = acak(21 + b * 5);
      const g = () => (r() - 0.5) * 1.2;
      const ka = [u * 0.38 + g(), u * 0.4 + g()];
      const ki = [u * 0.62 + g(), u * 0.4 + g()];
      return `M${ka[0]} ${ka[1]} l0.5 3 M${ki[0]} ${ki[1]} l0.5 3`;
    });
    const mulut = tiga((b) => {
      const r = acak(31 + b * 7);
      const g = () => (r() - 0.5) * 1.4;
      return kurva([
        [u * 0.32 + g(), u * 0.58 + g()],
        [u * 0.42 + g(), u * 0.68 + g()],
        [u * 0.58 + g(), u * 0.68 + g()],
        [u * 0.7 + g(), u * 0.56 + g()],
      ]);
    });
    return { kepala, mata, mulut };
  }, [ukuran]);
  usePanjang(ref, [garis]);
  return (
    <svg ref={ref} className={`coret ${className}`} width={ukuran} height={ukuran} viewBox={`0 0 ${ukuran} ${ukuran}`} data-b="0" aria-hidden="true">
      <Garis varian={garis.kepala} t={tunda} d={650} />
      <Garis varian={garis.mata} t={tunda + 650} d={200} />
      <Garis varian={garis.mulut} t={tunda + 850} d={350} />
    </svg>
  );
}

// Panah tangan di kotak lebar x tinggi, dari dan ke dalam pecahan kotak (0 sampai 1).
export function PanahCoret({ lebar = 90, tinggi = 56, dari = [0.05, 0.1], ke = [0.9, 0.85], tekuk = 0.25, tunda = 0, className = "" }) {
  const ref = useCoretan();
  const garis = useMemo(() => {
    const a = [dari[0] * lebar, dari[1] * tinggi];
    const z = [ke[0] * lebar, ke[1] * tinggi];
    const p = tiga((b) => panah(a, z, 41 + b * 9, { tekuk, kepala: 9 }));
    return { batang: p.map((x) => x.batang), kepala: p.map((x) => x.kepala) };
  }, [lebar, tinggi, dari, ke, tekuk]);
  usePanjang(ref, [garis]);
  return (
    <svg ref={ref} className={`coret ${className}`} width={lebar} height={tinggi} viewBox={`0 0 ${lebar} ${tinggi}`} data-b="0" aria-hidden="true">
      <Garis varian={garis.batang} t={tunda} d={450} />
      <Garis varian={garis.kepala} t={tunda + 450} d={150} />
    </svg>
  );
}

// Lingkar tangan menutupi induknya (induk harus position: relative), untuk ikon tautan.
export function LingkarCoret({ benih = 1, tunda = 0 }) {
  const ref = useCoretan();
  const garis = useMemo(() => tiga((b) => lingkar({ x: 6, y: 6, w: 36, h: 36 }, benih * 29 + b * 13, { pad: 2, goyang: 1.4 })), [benih]);
  usePanjang(ref, [garis]);
  return (
    <svg ref={ref} className="coret coret--lingkar" viewBox="0 0 48 48" data-b="0" aria-hidden="true">
      <Garis varian={garis} t={tunda} d={550} />
    </svg>
  );
}
