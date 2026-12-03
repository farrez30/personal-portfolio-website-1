"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocale } from "next-intl";
import { PiXBold } from "react-icons/pi";
import { kendaliLab } from "@/components/stasiun/kendaliLab";
import { buatStatus, KUNCI_TUTUP, KUNCI_SAPA } from "./status";
import "./coret.css";

// Coret, maskot robot kapur (ADR 0057, 0061): lapisan SVG di pojok kanan bawah, digerakkan mesin pegas sendiri.
// Peluncur kecil selalu ada; Coret keluar saat dipanggil, atau sekali per kunjungan menyapa sendiri. Mesin gerak dan
// pustaka aktivitas baru dimuat saat Coret pertama kali keluar, jadi tidak membebani muatan awal halaman.
const LABEL = {
  id: { panggil: "Panggil Coret", tutup: "Sembunyikan Coret", sapa: "Sapa Coret" },
  en: { panggil: "Call Coret", tutup: "Hide Coret", sapa: "Say hi to Coret" },
};
const SAPAAN = ["wave", "hop", "salto", "wave"];

const simpan = (penyimpanan, kunci) => {
  try {
    penyimpanan.setItem(kunci, "1");
  } catch {
    /* penyimpanan ditolak: pilihannya hanya berlaku sampai halaman ditutup */
  }
};
const baca = (penyimpanan, kunci) => {
  try {
    return penyimpanan.getItem(kunci) === "1";
  } catch {
    return false;
  }
};

export default function Coret() {
  const locale = useLocale();
  const L = LABEL[locale] ?? LABEL.en;
  const jeda = useSyncExternalStore(kendaliLab.dengar, () => kendaliLab.get().jeda, () => false);
  const [keadaan, setKeadaan] = useState(null); // null sampai terpasang, lalu "peluncur" | "keluar" | "pergi"
  const status = useRef(null);
  const svg = useRef(null);
  const mesin = useRef(null);
  const gerak = useRef(null);
  const baruKeluar = useRef(false);
  const akar = useRef(null);
  const pindahFokus = useRef(false); // tombol yang ditekan hilang saat keadaan berganti; fokus dipindah ke penggantinya
  const jamPergi = useRef(0);

  // Status awal dari penyimpanan, lalu hitung detik membaca (tab terlihat, layar pembuka sudah pergi).
  useEffect(() => {
    status.current = buatStatus({ ditutup: baca(localStorage, KUNCI_TUTUP), sudahDisapa: baca(sessionStorage, KUNCI_SAPA) });
    setKeadaan("peluncur");
    let t = 0;
    const id = setInterval(() => {
      if (document.hidden || "pembuka" in document.documentElement.dataset) return;
      const hasil = status.current.detik(++t);
      if (hasil === "sapa") {
        simpan(sessionStorage, KUNCI_SAPA);
        baruKeluar.current = true;
        setKeadaan("keluar");
      } else if (hasil === "pulang") pergi();
    }, 1000);
    return () => {
      clearInterval(id);
      clearTimeout(jamPergi.current);
    };
  }, []);

  useEffect(() => {
    if (!pindahFokus.current || keadaan === "pergi") return;
    pindahFokus.current = false;
    akar.current?.querySelector(keadaan === "keluar" ? ".maskot__tokoh" : ".maskot__peluncur")?.focus();
  }, [keadaan]);

  const catatFokus = () => (pindahFokus.current = !!akar.current?.contains(document.activeElement));

  // Masuk kembali ke peluncur dengan transisi keluar 220 ms (bentuk dan posisi tidak melompat).
  function pergi() {
    clearTimeout(jamPergi.current);
    setKeadaan("pergi");
    jamPergi.current = setTimeout(() => setKeadaan((k) => (k === "pergi" ? "peluncur" : k)), 220);
  }

  function tutup() {
    if (keadaan !== "keluar") return; // klik ganda saat sedang pergi
    catatFokus();
    status.current.tutup();
    simpan(localStorage, KUNCI_TUTUP);
    pergi();
  }

  // Putaran gambar: jalan selama Coret di luar, berhenti saat jeda gerak situs, gerak dikurangi cukup satu pose diam.
  useEffect(() => {
    if (keadaan !== "keluar") return;
    let batal = false;
    let raf = 0;
    let amati = null;
    const kurang = matchMedia("(prefers-reduced-motion: reduce)").matches;
    (async () => {
      if (!mesin.current) {
        const [p, g, t] = await Promise.all([import("./pegas.js"), import("./gambar.js"), import("./tempel.js")]);
        mesin.current = { buatGerak: p.buatGerak, tokoh: g.tokoh, TINTA: g.TINTA, tempel: t.tempel, buatPenjatah: t.buatPenjatah };
      }
      if (batal || !svg.current) return;
      const m = mesin.current;
      gerak.current ??= m.buatGerak({ acak: !kurang, benih: Math.floor(Math.random() * 1e9) });
      const g = gerak.current;
      if (baruKeluar.current && !kurang) g.ke(status.current.sebab === "sapa" ? "wave" : "hop");
      baruKeluar.current = false;
      // versi tinta di tema terang (latar krem), kapur di tema gelap. Svg baru (Coret keluar lagi) mulai tanpa ingatan.
      const ingat = {};
      const gambar = () => {
        const tinta = document.documentElement.dataset.theme === "light";
        m.tempel(svg.current, m.tokoh("coret1930", { ...g.pose(), t: g.waktu, tBoil: kurang ? 0 : g.waktu, warna: tinta ? m.TINTA : undefined }), ingat);
      };
      gambar();
      if (kurang || jeda) {
        amati = new MutationObserver(gambar);
        amati.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
        return;
      }
      let lalu = performance.now();
      const jatah = m.buatPenjatah();
      const langkah = (ms) => {
        if (batal) return;
        // langkah tetap 1/240 s supaya pegas stabil di layar 60 maupun 120 Hz; jeda panjang (tab ditinggal) dipotong
        let sisa = Math.min(1 / 30, (ms - lalu) / 1000);
        lalu = ms;
        while (sisa > 1e-6) {
          const h = Math.min(sisa, 1 / 240);
          g.maju(h);
          sisa -= h;
        }
        if (jatah.boleh()) {
          const a = performance.now();
          gambar();
          jatah.catat(performance.now() - a);
        }
        raf = requestAnimationFrame(langkah);
      };
      raf = requestAnimationFrame(langkah);
    })();
    return () => {
      batal = true;
      cancelAnimationFrame(raf);
      amati?.disconnect();
    };
  }, [keadaan, jeda]);

  // Mata mengikuti kursor. Di luar jendela browser halaman tidak tahu posisi kursor, jadi yang dikirim hanya "keluar".
  useEffect(() => {
    if (keadaan !== "keluar") return;
    const gerakKursor = (e) => {
      const r = svg.current?.getBoundingClientRect();
      if (!r || e.pointerType !== "mouse" || !gerak.current) return;
      gerak.current.penunjuk(-10 + ((e.clientX - r.left) / r.width) * 120, -10 + ((e.clientY - r.top) / r.height) * 120);
    };
    const tinggalkan = () => gerak.current?.penunjuk(null);
    addEventListener("pointermove", gerakKursor, { passive: true });
    document.documentElement.addEventListener("mouseleave", tinggalkan);
    return () => {
      removeEventListener("pointermove", gerakKursor);
      document.documentElement.removeEventListener("mouseleave", tinggalkan);
    };
  }, [keadaan]);

  if (!keadaan) return null;
  const luar = keadaan !== "peluncur";
  return (
    <div ref={akar} className="maskot" data-keadaan={keadaan} onKeyDown={(e) => e.key === "Escape" && tutup()}>
      {luar ? (
        <>
          <button
            type="button"
            className="maskot__tokoh"
            aria-label={L.sapa}
            onClick={() => {
              status.current.sentuh();
              gerak.current?.ke(SAPAAN[Math.floor(Math.random() * SAPAAN.length)]);
            }}
            onPointerEnter={() => status.current.sentuh()}
            onFocus={() => status.current.sentuh()}
          >
            <svg ref={svg} viewBox="-10 -10 120 120" aria-hidden="true" focusable="false" />
          </button>
          <button
            type="button"
            className="maskot__tutup"
            aria-label={L.tutup}
            title={L.tutup}
            onClick={tutup}
          >
            <PiXBold aria-hidden="true" />
          </button>
        </>
      ) : (
        <button
          type="button"
          className="maskot__peluncur"
          aria-label={L.panggil}
          title={L.panggil}
          onClick={() => {
            catatFokus();
            status.current.panggil();
            baruKeluar.current = true;
            setKeadaan("keluar");
          }}
        >
          <IkonCoret />
        </button>
      )}
    </div>
  );
}

// Muka Coret kecil untuk peluncur: kepala kotak, antena, dua mata, senyum. Garis memakai warna teks tema.
function IkonCoret() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d="M16 8.5 V4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="16" cy="3.6" r="1.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <rect x="5.5" y="8.5" width="21" height="19" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="12.4" cy="16.4" r="1.7" fill="currentColor" />
      <circle cx="19.6" cy="16.4" r="1.7" fill="currentColor" />
      <path d="M12.6 21 q3.4 2.6 6.8 0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
