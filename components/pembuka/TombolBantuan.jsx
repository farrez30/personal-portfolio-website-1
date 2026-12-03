"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale } from "next-intl";
import { PiQuestionBold, PiArrowUpBold, PiSquaresFourBold, PiChatCircleDotsBold, PiLightbulbBold } from "react-icons/pi";
import { usePathname } from "@/i18n/navigation";
import { useMode } from "@/components/mode/ModeProvider";
import { skenarioHalaman, skenarioAktif, seksiAktif, tujuanHalaman } from "./skenario";
import { tataCatatan } from "./tata";
import { VARIAN } from "./coretan";

const T = {
  label: { id: "Petunjuk", en: "Hints" },
  labelAda: { id: "Petunjuk bagian ini", en: "Hints for this section" },
  kemana: { id: "Mau ke mana?", en: "Where to?" },
  proyek: { id: "Lihat proyek", en: "See the work" },
  kontak: { id: "Ngobrol dengan saya", en: "Talk to me" },
  atas: { id: "Ke atas", en: "To the top" },
  petunjuk: { id: "Petunjuk", en: "Hints" },
  colek: { id: "Bingung? Petunjuknya di sini.", en: "Lost? Hints live here." },
};

// Tombol "?" di bilah (permintaan Farrez 3 Des 2026). Tahu pengunjung sedang di bagian mana:
// - bagian yang punya petunjuk: tombol berdenyut hangat pelan; klik memutar petunjuk bagian itu di
//   tempat, tanpa menggulir ke mana pun;
// - bagian tanpa petunjuk: klik membuka pilihan kecil "Mau ke mana?" di bawah tombol (proyek, kontak,
//   ke atas, dan bagian lain yang punya petunjuk). Halaman baru bergerak setelah pengunjung memilih.
// Tiap kali pengunjung kembali ke puncak setelah menggulir jauh, tombol dicolek: lingkar kapur,
// panah, dan catatan "Bingung? Petunjuknya di sini." yang memudar sendiri.
export default function TombolBantuan() {
  const locale = useLocale();
  const jalur = usePathname();
  const { mode } = useMode();
  const L = (x) => x?.[locale] ?? x?.en;
  const daftar = skenarioHalaman(jalur, mode);
  const idDaftar = daftar.map((x) => x.id).join(",");
  const tujuan = tujuanHalaman(jalur, mode);
  const [aktif, setAktif] = useState(null);
  const [menu, setMenu] = useState(false);
  const [colek, setColek] = useState(null);
  const tombol = useRef(null);
  const panel = useRef(null);

  // Bagian aktif, diperiksa saat menggulir (sekali per bingkai) dan berkala untuk bagian yang baru siap.
  useEffect(() => {
    if (!daftar.length) return setAktif(null);
    let raf = 0;
    const cek = () => {
      raf = 0;
      setAktif(skenarioAktif(daftar)?.id ?? null);
    };
    const gulir = () => {
      if (!raf) raf = requestAnimationFrame(cek);
    };
    cek();
    addEventListener("scroll", gulir, { passive: true });
    const jam = setInterval(cek, 1000);
    return () => {
      removeEventListener("scroll", gulir);
      clearInterval(jam);
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idDaftar]);

  // Colekan: tiap kali kembali ke puncak setelah menggulir lebih dari 80% layar.
  useEffect(() => {
    if (!daftar.length && !tujuan) return;
    let turun = false;
    let jam;
    const gulir = () => {
      if (scrollY > innerHeight * 0.8) turun = true;
      if (!turun || scrollY > 40) return;
      turun = false;
      if (document.querySelector(".pembuka-tirai") || !tombol.current) return;
      const r = tombol.current.getBoundingClientRect();
      const t = tataCatatan({ vw: innerWidth, vh: innerHeight, batasAtas: r.bottom - 8, sasaran: [{ id: "bantuan", kotak: { x: r.left, y: r.top, w: r.width, h: r.height }, teks: L(T.colek) }] });
      setColek({ ...t, teks: L(T.colek) });
      clearTimeout(jam);
      jam = setTimeout(() => setColek(null), 4200);
    };
    addEventListener("scroll", gulir, { passive: true });
    return () => {
      removeEventListener("scroll", gulir);
      clearTimeout(jam);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idDaftar, locale]);

  const tutupMenu = useCallback(() => setMenu(false), []);
  useEffect(() => {
    if (!menu) return;
    const luar = (e) => !panel.current?.contains(e.target) && !tombol.current?.contains(e.target) && tutupMenu();
    const kunci = (e) => e.key === "Escape" && (tutupMenu(), tombol.current?.focus());
    addEventListener("pointerdown", luar, true);
    addEventListener("keydown", kunci);
    addEventListener("scroll", tutupMenu, { passive: true });
    panel.current?.querySelector("button")?.focus({ preventScroll: true });
    return () => {
      removeEventListener("pointerdown", luar, true);
      removeEventListener("keydown", kunci);
      removeEventListener("scroll", tutupMenu);
    };
  }, [menu, tutupMenu]);

  if (!daftar.length && !tujuan) return null;

  const klik = () => {
    setColek(null);
    if (aktif) return window.dispatchEvent(new CustomEvent("petunjuk:buka", { detail: { id: aktif } }));
    setMenu((m) => !m);
  };
  const ke = (sel, lalu) => {
    setMenu(false);
    const el = sel === "puncak" ? null : document.querySelector(sel);
    if (sel === "puncak") scrollTo({ top: 0, behavior: "smooth" });
    else el?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (lalu) {
      // Petunjuk bagian tujuan diputar begitu bagian itu aktif.
      const mulai = performance.now();
      const jam = setInterval(() => {
        if (seksiAktif(lalu) || performance.now() - mulai > 3000) {
          clearInterval(jam);
          window.dispatchEvent(new CustomEvent("petunjuk:buka", { detail: { id: lalu.id } }));
        }
      }, 150);
    }
  };
  const lain = daftar.filter((x) => x.id !== aktif);
  const label = aktif ? L(T.labelAda) : L(T.label);

  return (
    <>
      <button
        ref={tombol}
        type="button"
        className="tema tombol-bantuan"
        data-ada={aktif ? "" : undefined}
        aria-label={label}
        title={label}
        aria-expanded={aktif ? undefined : menu}
        aria-haspopup={aktif ? undefined : "dialog"}
        onClick={klik}
      >
        <PiQuestionBold aria-hidden="true" />
      </button>
      {menu &&
        createPortal(
          <div ref={panel} className="bantuan-menu" role="dialog" aria-label={L(T.kemana)} style={posisiMenu(tombol.current)}>
            <p className="bantuan-menu__judul">{L(T.kemana)}</p>
            <ul>
              {tujuan?.proyek && document.querySelector(tujuan.proyek)?.offsetParent && (
                <li>
                  <button type="button" onClick={() => ke(tujuan.proyek)}>
                    <PiSquaresFourBold aria-hidden="true" /> {L(T.proyek)}
                  </button>
                </li>
              )}
              {tujuan?.kontak && document.querySelector(tujuan.kontak)?.offsetParent && (
                <li>
                  <button type="button" onClick={() => ke(tujuan.kontak)}>
                    <PiChatCircleDotsBold aria-hidden="true" /> {L(T.kontak)}
                  </button>
                </li>
              )}
              {lain.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => ke(x.seksi, x)}>
                    <PiLightbulbBold aria-hidden="true" /> {L(T.petunjuk)}: {L(x.label)}
                  </button>
                </li>
              ))}
              {typeof window !== "undefined" && scrollY > 40 && (
                <li>
                  <button type="button" onClick={() => ke("puncak")}>
                    <PiArrowUpBold aria-hidden="true" /> {L(T.atas)}
                  </button>
                </li>
              )}
            </ul>
          </div>,
          document.body,
        )}
      {colek && createPortal(<Colek tata={colek} />, document.body)}
    </>
  );
}

// Pilihan menempel di bawah tombol, rata kanan dengan tombolnya, tidak keluar layar.
function posisiMenu(el) {
  const r = el?.getBoundingClientRect();
  if (!r) return {};
  return { top: r.bottom + 10, right: Math.max(12, innerWidth - r.right - 8) };
}

// Colekan kapur di sekitar tombol "?": sama dengan petunjuk, tapi tanpa tirai dan memudar sendiri.
function Colek({ tata }) {
  const svg = useRef(null);
  useLayoutEffect(() => {
    for (const p of svg.current?.querySelectorAll("path.v0") ?? []) p.style.setProperty("--panjang", String(Math.ceil(p.getTotalLength()) + 2));
    let b = 0;
    const jam = setInterval(() => svg.current?.setAttribute("data-b", String((b = (b + 1) % VARIAN))), 100);
    return () => clearInterval(jam);
  }, [tata]);
  // Jadwal dirapatkan: colekan harus selesai tergambar dalam satu detik.
  return (
    <div className="colek">
      {Object.entries(tata.catatan).map(([id, c]) => (
        <p key={id} className="pembuka-catatan colek__catatan" style={{ left: c.x, top: c.y, width: c.lebar, "--t": "650ms" }} aria-hidden="true">
          {id === "bantuan" && tata.teks}
        </p>
      ))}
      <svg ref={svg} className="pembuka-coret colek__coret" data-b="0" aria-hidden="true">
        {tata.coret.map((g, i) => (
          <g key={g.id} style={{ "--t": `${[0, 380, 560][i] ?? 0}ms`, "--d": `${[380, 260, 120][i] ?? 200}ms` }}>
            {g.varian.map((d, b) => (
              <path key={b} className={`v${b}`} d={d} />
            ))}
          </g>
        ))}
      </svg>
    </div>
  );
}
