"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { useMode } from "@/components/mode/ModeProvider";
import { VARIAN } from "./coretan";
import { tataCatatan } from "./tata";
import { cariSkenario, kunciLihat } from "./skenario";
import "./pembuka.css";

// Petunjuk kapur (Farrez 3 Des 2026; awalnya pembuka beranda, varian 1 di
// _referensi/portofolio-arah/versi-ringan/). Skenario per halaman di skenario.js: adegan diredupkan,
// lalu catatan berkapur menunjuk sasarannya, garisnya menggambar diri dan bergetar. Tampil sendiri
// sekali di kunjungan pertama (skenario `otomatis`), dan diputar ulang lewat tombol "?" di bilah
// (event "petunjuk:buka"). Gulir, klik, atau tombol apa pun menutupnya.
// Tidak menyentuh components/stasiun: hanya menunggu selektor `siap` skenarionya.

const TUNGGU_SIAP = 25000;

const rect = (el) => {
  const r = el?.getBoundingClientRect();
  return r && r.width > 0 && r.bottom > 0 && r.top < innerHeight ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
};
const ambil = (cari) => (typeof cari === "function" ? cari() : document.querySelector(cari));

export default function Pembuka() {
  const locale = useLocale();
  const jalur = usePathname();
  const { mode, setMode } = useMode();
  const [skenario, setSkenario] = useState(null);
  const [keluar, setKeluar] = useState(false);
  const [tata, setTata] = useState(null);
  const tengah = useRef(null);
  const svg = useRef(null);
  const tombol = useRef(null);
  const L = (x) => x?.[locale] ?? x?.en;
  const s = cariSkenario(jalur, mode);

  const tampilkan = useCallback((sk) => {
    setKeluar(false);
    setTata(null);
    setSkenario(sk);
  }, []);

  // Otomatis: belum pernah melihat skenario ini (untuk beranda Imersif: juga belum pernah memilih
  // mode sendiri), bagiannya siap, dan sudah di layar (puncak halaman, atau seksi `ruang`).
  useEffect(() => {
    if (!s?.otomatis || skenario) return;
    let lihat = null;
    let pilihMode = null;
    try {
      lihat = localStorage.getItem(kunciLihat(s));
      pilihMode = localStorage.getItem("mode");
    } catch {}
    if (lihat || /uji-/.test(location.search)) return;
    if (s.id === "beranda-imersif" && (pilihMode || scrollY > 40)) return;
    const mulai = performance.now();
    let jam;
    const cek = () => {
      if (performance.now() - mulai > TUNGGU_SIAP && !s.ruang) return clearInterval(jam);
      if (s.siap && !document.querySelector(s.siap)) return;
      if (s.ruang) {
        const r = document.querySelector(s.ruang)?.getBoundingClientRect();
        if (!r || r.top > 40 || r.bottom < innerHeight) return;
      } else if (scrollY > 40) return clearInterval(jam);
      clearInterval(jam);
      tampilkan(s);
    };
    jam = setInterval(cek, 250);
    return () => clearInterval(jam);
  }, [s, skenario, tampilkan]);

  // Diputar ulang dari tombol "?": ke puncak halaman atau ke seksi `ruang`, lalu tampil.
  useEffect(() => {
    const buka = () => {
      if (!s) return;
      const target = s.ruang ? document.querySelector(s.ruang) : null;
      if (target) target.scrollIntoView({ block: "start" });
      else scrollTo({ top: 0, behavior: "instant" });
      setTimeout(() => tampilkan(s), 450);
    };
    window.addEventListener("petunjuk:buka", buka);
    return () => window.removeEventListener("petunjuk:buka", buka);
  }, [s, tampilkan]);

  const tutup = useCallback(() => {
    try {
      if (skenario) localStorage.setItem(kunciLihat(skenario), "1");
    } catch {}
    setKeluar(true);
  }, [skenario]);

  // Pindah mode atau halaman saat terbuka: tutup.
  useEffect(() => {
    if (skenario && s?.id !== skenario.id) tutup();
  }, [s, skenario, tutup]);

  useEffect(() => {
    if (!keluar) return;
    const jam = setTimeout(() => {
      setSkenario(null);
      setKeluar(false);
      window.dispatchEvent(new CustomEvent("petunjuk:tutup"));
    }, 480);
    return () => clearTimeout(jam);
  }, [keluar]);

  // Judul hero di belakang disembunyikan selama petunjuk beranda terbuka, supaya tidak bertumpuk
  // dengan judul pembuka; muncul lagi setelah pembuka lepas.
  useEffect(() => {
    if (!skenario?.sembunyikanHero) return;
    document.documentElement.dataset.pembuka = "";
    return () => delete document.documentElement.dataset.pembuka;
  }, [skenario]);

  // Ukur sasaran. Panel musik dikecilkan dulu bila skenarionya menunjuk musik; selama terbuka, letak
  // diperiksa ulang tiap 300 ms (cakram bergerak saat mengecil, layar bisa di-resize).
  useLayoutEffect(() => {
    if (!skenario) return;
    if (skenario.lipatMusik) window.dispatchEvent(new CustomEvent("musik:lipat"));
    const sentuh = matchMedia("(pointer: coarse)").matches;
    const bilah = document.querySelector(".bilah")?.getBoundingClientRect().bottom ?? 64;
    let terakhir = "";
    const ukur = () => {
      const sasaran = skenario.sasaran
        .map((x) => ({ id: x.id, kotak: rect(ambil(x.cari)), judul: L(x.judul), teks: L((sentuh && x.teksSentuh) || x.teks) }))
        .filter((x) => x.kotak);
      const k = {
        vw: innerWidth,
        vh: innerHeight,
        sasaran,
        tengah: rect(tengah.current),
        tetikus: rect(tengah.current?.querySelector(".pembuka-tetikus")),
        sentuh,
        batasAtas: bilah,
      };
      const sidik = JSON.stringify(k, (_, v) => (typeof v === "number" ? Math.round(v / 4) : v));
      if (sidik === terakhir) return;
      terakhir = sidik;
      setTata({ ...tataCatatan(k), teks: Object.fromEntries(sasaran.map((x) => [x.id, x])) });
    };
    ukur();
    tombol.current?.focus({ preventScroll: true });
    const jam = setInterval(ukur, 300);
    addEventListener("resize", ukur);
    return () => {
      clearInterval(jam);
      removeEventListener("resize", ukur);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skenario, locale]);

  // Gulir, sentuh-geser, atau tombol navigasi menutup petunjuk. Dipasang sesudah sedikit jeda supaya
  // gulir ke puncak dari tombol "?" tidak langsung menutupnya.
  useEffect(() => {
    if (!skenario || keluar) return;
    const tombolNav = new Set(["Escape", " ", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "End", "Home"]);
    const kunci = (e) => tombolNav.has(e.key) && tutup();
    const opsi = { passive: true, capture: true };
    const pasang = setTimeout(() => {
      addEventListener("wheel", tutup, opsi);
      addEventListener("touchmove", tutup, opsi);
      addEventListener("scroll", tutup, opsi);
      addEventListener("keydown", kunci, true);
    }, 400);
    return () => {
      clearTimeout(pasang);
      removeEventListener("wheel", tutup, opsi);
      removeEventListener("touchmove", tutup, opsi);
      removeEventListener("scroll", tutup, opsi);
      removeEventListener("keydown", kunci, true);
    };
  }, [skenario, keluar, tutup]);

  // Getar kapur: setelah semua garis tergambar, varian ditukar 10 kali sedetik selama terbuka.
  const mulaiGetar = tata?.getar;
  useEffect(() => {
    if (mulaiGetar == null || keluar) return;
    let b = 0;
    let jam;
    const awal = setTimeout(() => {
      jam = setInterval(() => {
        b = (b + 1) % VARIAN;
        svg.current?.setAttribute("data-b", String(b));
      }, 100);
    }, mulaiGetar);
    return () => {
      clearTimeout(awal);
      clearInterval(jam);
    };
  }, [mulaiGetar, keluar]);

  // Panjang tiap garis untuk gambar-sendiri (stroke-dashoffset), diukur dari path-nya.
  useLayoutEffect(() => {
    if (!tata || !svg.current) return;
    for (const p of svg.current.querySelectorAll("path.v0")) p.style.setProperty("--panjang", String(Math.ceil(p.getTotalLength()) + 2));
  }, [tata]);

  if (!skenario) return null;
  const k = keluar || undefined;
  const t = skenario.tengah;

  return createPortal(
    <>
      <div className="pembuka-tirai" data-keluar={k} data-tipis={t ? undefined : ""} onClick={tutup} />
      <div
        ref={tengah}
        className={`pembuka-tengah${t ? "" : " pembuka-tengah--kecil"}`}
        data-keluar={k}
        role="dialog"
        aria-modal="false"
        aria-labelledby={t ? "pembuka-judul" : undefined}
        aria-label={t ? undefined : locale === "id" ? "Petunjuk" : "Hints"}
      >
        {t && (
          <>
            <h2 id="pembuka-judul" className="pembuka-judul">{L(t.judul)}</h2>
            <p className="pembuka-sub">{L(t.sub)}</p>
          </>
        )}
        <button ref={tombol} type="button" className={`tombol tombol--utama pembuka-ayo${t ? "" : " pembuka-ayo--kecil"}`} onClick={tutup}>
          {t ? L(t.ayo) : locale === "id" ? "Paham" : "Got it"}
        </button>
        {t && (
          <div className="pembuka-gulir" aria-hidden="true">
            <span className="pembuka-tetikus" />
            <span className="pembuka-gulir__teks">{L(tata?.sentuh ? t.geser : t.gulir)}</span>
          </div>
        )}
        {/* Isi catatan untuk pembaca layar; catatan yang terlihat aria-hidden. */}
        <ul className="sr-only">
          {skenario.sasaran.map((x) => (
            <li key={x.id}>
              {L(x.judul)} {L(x.teks)}
            </li>
          ))}
        </ul>
        {skenario.id === "beranda-imersif" && (
          <button type="button" className="sr-only" onClick={() => setMode("ringan")}>
            {locale === "id" ? "Pindah ke mode Ringan" : "Switch to Light mode"}
          </button>
        )}
      </div>
      {tata && (
        <>
          {Object.entries(tata.catatan).map(([id, c]) => (
            <p key={id} className="pembuka-catatan" data-keluar={k} style={{ left: c.x, top: c.y, width: c.lebar, "--t": `${c.t}ms` }} aria-hidden="true">
              {tata.teks[id]?.judul && <b>{tata.teks[id].judul}</b>} {tata.teks[id]?.teks}
            </p>
          ))}
          <svg ref={svg} className="pembuka-coret" data-keluar={k} data-b="0" aria-hidden="true">
            {tata.coret.map((g) => (
              <g key={g.id} className={g.id === "tetikus" ? "pembuka-g-tetikus" : g.id.startsWith("gulir") ? "pembuka-g-turun" : undefined} style={{ "--t": `${g.j.t}ms`, "--d": `${g.j.d}ms` }}>
                {g.varian.map((d, b) => (
                  <path key={b} className={`v${b}`} d={d} />
                ))}
              </g>
            ))}
            {tata.tetikus && (
              <circle
                className={tata.sentuh ? "pembuka-jari" : "pembuka-roda"}
                cx={tata.tetikus.x + tata.tetikus.w / 2}
                cy={tata.sentuh ? tata.tetikus.y + tata.tetikus.h - 10 : tata.tetikus.y + 9}
                r={tata.sentuh ? 4 : 2.6}
              />
            )}
          </svg>
        </>
      )}
    </>,
    document.body,
  );
}
