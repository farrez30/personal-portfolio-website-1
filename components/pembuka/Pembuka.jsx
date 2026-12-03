"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale } from "next-intl";
import { useMode } from "@/components/mode/ModeProvider";
import { VARIAN } from "./coretan";
import { JADWAL, tataPembuka } from "./tata";
import "./pembuka.css";

// Pembuka kunjungan pertama (varian 1 "dua catatan coretan", dipilih Farrez 3 Des 2026 dari
// _referensi/portofolio-arah/versi-ringan/): begitu dunia 3D siap, adegan diredupkan dan
// dikaburkan, lalu catatan berkapur menunjuk tiga hal: gulir untuk masuk, saklar Ringan, dan
// tombol musik. Gulir, klik, atau tombol apa pun menutupnya; tampil sekali saja.
// Tidak menyentuh components/stasiun: hanya menunggu .stasiun[data-siap].

const TEKS = {
  judul: { id: "Masuk saja.", en: "Step inside." },
  sub: { id: "Kantor, kota, lalu stasiun. Gulir pelan-pelan saja.", en: "The office, the city, then the station. Scroll at your own pace." },
  ayo: { id: "Ayo", en: "Let's go" },
  gulir: { id: "atau langsung gulir", en: "or just scroll" },
  geser: { id: "atau langsung geser", en: "or just swipe" },
  saklarJudul: { id: "Buru-buru?", en: "In a hurry?" },
  saklar: { id: "Mode Ringan isinya sama, tanpa 3D. Bisa ganti lagi kapan saja, di sini.", en: "Light has the same story without the 3D. Switch back anytime, up here." },
  musik: { id: "Musiknya di sini. Putar atau jeda kapan saja.", en: "The soundtrack lives here. Play or pause anytime." },
};

const KUNCI = "pembuka";
const TUNGGU_SIAP = 25000;

const rect = (el) => {
  const r = el?.getBoundingClientRect();
  return r && r.width > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
};

// Tombol musik yang sedang terlihat: cakram kecil (Pembuka mengecilkan panel lebih dulu), atau
// tombol putar bila panelnya masih terbuka.
const cariMusik = () => document.querySelector(".vinyl-reopen.is-shown") ?? document.querySelector(".vinyl-player:not(.is-hidden) .vinyl-btn");

export default function Pembuka() {
  const locale = useLocale();
  const { mode, setMode } = useMode();
  const [tampil, setTampil] = useState(false);
  const [keluar, setKeluar] = useState(false);
  const [tata, setTata] = useState(null);
  const tengah = useRef(null);
  const svg = useRef(null);
  const tombol = useRef(null);
  const L = (x) => x[locale] ?? x.en;

  // Syarat tampil: mode Imersif pilihan otomatis (pengunjung belum pernah memilih), belum pernah
  // melihat pembuka, di puncak halaman, dan dunia siap sebelum batas waktu.
  useEffect(() => {
    if (mode !== "imersif" || tampil) return;
    let simpan = {};
    try {
      simpan = { mode: localStorage.getItem("mode"), lihat: localStorage.getItem(KUNCI) };
    } catch {}
    if (simpan.mode || simpan.lihat || /uji-/.test(location.search) || scrollY > 40) return;
    let mo;
    const mulai = performance.now();
    const cek = () => {
      if (document.querySelector(".stasiun[data-siap]")) {
        mo?.disconnect();
        if (scrollY <= 40 && performance.now() - mulai < TUNGGU_SIAP) setTampil(true);
        return true;
      }
      return false;
    };
    if (cek()) return;
    mo = new MutationObserver(cek);
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-siap"] });
    const batas = setTimeout(() => mo.disconnect(), TUNGGU_SIAP);
    return () => {
      mo.disconnect();
      clearTimeout(batas);
    };
  }, [mode, tampil]);

  const tutup = useCallback(() => {
    try {
      localStorage.setItem(KUNCI, "1");
    } catch {}
    setKeluar(true);
  }, []);

  // Selama pembuka terbuka, judul hero di belakangnya disembunyikan supaya tidak ada dua judul
  // yang bertumpuk; judul baru memudar masuk setelah pembuka selesai memudar keluar.
  useEffect(() => {
    if (!tampil) return;
    document.documentElement.dataset.pembuka = "";
    return () => delete document.documentElement.dataset.pembuka;
  }, [tampil]);

  // Setelah memudar (pembuka.css, 450 ms), lepas dari DOM.
  useEffect(() => {
    if (!keluar) return;
    const jam = setTimeout(() => setTampil(false), 480);
    return () => clearTimeout(jam);
  }, [keluar]);

  // Pindah ke Ringan lewat saklar juga menutup pembuka.
  useEffect(() => {
    if (tampil && mode === "ringan") tutup();
  }, [mode, tampil, tutup]);

  // Ukur letak saklar, tombol musik, dan blok tengah; ulangi saat ukuran layar berubah.
  // Ukur letak saklar, tombol musik, dan ikon tetikus. Panel musik dikecilkan dulu; selama terbuka,
  // letak diperiksa ulang tiap 300 ms (cakram musik bergerak saat mengecil, layar bisa di-resize).
  useLayoutEffect(() => {
    if (!tampil) return;
    window.dispatchEvent(new CustomEvent("musik:lipat"));
    const sentuh = matchMedia("(pointer: coarse)").matches;
    let terakhir = "";
    const ukur = () => {
      const k = {
        vw: innerWidth,
        vh: innerHeight,
        saklar: rect(document.querySelector(".saklar")),
        musik: rect(cariMusik()),
        tetikus: rect(tengah.current?.querySelector(".pembuka-tetikus")),
        tengah: rect(tengah.current),
        sentuh,
      };
      const sidik = JSON.stringify(k, (_, v) => (typeof v === "number" ? Math.round(v / 4) : v));
      if (sidik === terakhir) return;
      terakhir = sidik;
      setTata(tataPembuka(k));
    };
    ukur();
    tombol.current?.focus({ preventScroll: true });
    const jam = setInterval(ukur, 300);
    addEventListener("resize", ukur);
    return () => {
      clearInterval(jam);
      removeEventListener("resize", ukur);
    };
  }, [tampil]);

  // Gulir, sentuh-geser, atau tombol navigasi menutup pembuka.
  useEffect(() => {
    if (!tampil || keluar) return;
    const tombolNav = new Set(["Escape", " ", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "End", "Home"]);
    const kunci = (e) => tombolNav.has(e.key) && tutup();
    const opsi = { passive: true, capture: true };
    addEventListener("wheel", tutup, opsi);
    addEventListener("touchmove", tutup, opsi);
    addEventListener("scroll", tutup, opsi);
    addEventListener("keydown", kunci, true);
    return () => {
      removeEventListener("wheel", tutup, opsi);
      removeEventListener("touchmove", tutup, opsi);
      removeEventListener("scroll", tutup, opsi);
      removeEventListener("keydown", kunci, true);
    };
  }, [tampil, keluar, tutup]);

  // Getar kapur: setelah semua garis tergambar, varian ditukar 10 kali sedetik selama pembuka terbuka.
  useEffect(() => {
    if (!tata || keluar) return;
    let b = 0;
    let jam;
    const awal = setTimeout(() => {
      jam = setInterval(() => {
        b = (b + 1) % VARIAN;
        svg.current?.setAttribute("data-b", String(b));
      }, 100);
    }, JADWAL.getar);
    return () => {
      clearTimeout(awal);
      clearInterval(jam);
    };
  }, [tata, keluar]);

  // Panjang tiap garis untuk gambar-sendiri (stroke-dashoffset), diukur dari path-nya.
  useLayoutEffect(() => {
    if (!tata || !svg.current) return;
    for (const p of svg.current.querySelectorAll("path.v0")) p.style.setProperty("--panjang", String(Math.ceil(p.getTotalLength()) + 2));
  }, [tata]);

  if (!tampil) return null;
  const c = tata?.catatan ?? {};

  const k = keluar || undefined;
  return createPortal(
    <>
      <div
        className="pembuka-tirai"
        data-keluar={k}
        onClick={tutup}
      />
      <div ref={tengah} className="pembuka-tengah" data-keluar={k} role="dialog" aria-modal="false" aria-labelledby="pembuka-judul">
        <h2 id="pembuka-judul" className="pembuka-judul">{L(TEKS.judul)}</h2>
        <p className="pembuka-sub">{L(TEKS.sub)}</p>
        <button ref={tombol} type="button" className="tombol tombol--utama pembuka-ayo" onClick={tutup}>
          {L(TEKS.ayo)}
        </button>
        <div className="pembuka-gulir" aria-hidden="true">
          <span className="pembuka-tetikus" />
          <span className="pembuka-gulir__teks">{L(tata?.sentuh ? TEKS.geser : TEKS.gulir)}</span>
        </div>
        <button type="button" className="sr-only" onClick={() => setMode("ringan")}>
          {L(TEKS.saklarJudul)} {L(TEKS.saklar)}
        </button>
      </div>
      {tata && (
        <>
          {c.saklar && (
            <p className="pembuka-catatan" data-keluar={k} style={{ left: c.saklar.x, top: c.saklar.y, width: c.saklar.lebar, "--t": `${JADWAL.catatanSaklar}ms` }} aria-hidden="true">
              <b>{L(TEKS.saklarJudul)}</b> {L(TEKS.saklar)}
            </p>
          )}
          {c.musik && (
            <p className="pembuka-catatan" data-keluar={k} style={{ left: c.musik.x, top: c.musik.y, width: c.musik.lebar, "--t": `${JADWAL.catatanMusik}ms` }} aria-hidden="true">
              {L(TEKS.musik)}
            </p>
          )}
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
