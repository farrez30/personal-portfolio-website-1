"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { useLocale } from "next-intl";
import { PiXBold } from "react-icons/pi";
import { kendaliLab } from "@/components/stasiun/kendaliLab";
import { buatStatus, KUNCI_TUTUP, KUNCI_SAPA } from "./status";
import "./coret.css";

// Panel obrolan baru dimuat saat pertama dibuka, supaya muatan awal halaman tidak bertambah.
const Obrolan = dynamic(() => import("./Obrolan"), { ssr: false });

// Coret, maskot robot kapur (ADR 0057, 0061): lapisan SVG di pojok kanan bawah, digerakkan mesin pegas sendiri.
// Peluncur kecil selalu ada; Coret keluar saat dipanggil, atau sekali per kunjungan menyapa sendiri. Keluar dan
// masuknya memakai salah satu dari delapan transisi yang dipilih acak menurut konteks (transisi.js, ADR 0064).
// Diklik, ia membuka obrolan; isi obrolan menggerakkan reaksinya (obrolan/reaksi.js). Mesin gerak, aktivitas, dan
// transisi baru dimuat saat Coret pertama kali keluar.
const LABEL = {
  id: { panggil: "Panggil Coret", tutup: "Sembunyikan Coret", sapa: "Ngobrol dengan Coret" },
  en: { panggil: "Call Coret", tutup: "Hide Coret", sapa: "Chat with Coret" },
};
const KUNCI_TERBUKA = "coret:terbuka"; // sessionStorage: obrolan terbuka saat halaman dimuat ulang
const KUNCI_ARAH = "coret:arah"; // sessionStorage: arah transisi terakhir, supaya tidak berulang

const simpan = (penyimpanan, kunci, nilai = "1") => {
  try {
    penyimpanan.setItem(kunci, nilai);
  } catch {
    /* penyimpanan ditolak: pilihannya hanya berlaku sampai halaman ditutup */
  }
};
const baca = (penyimpanan, kunci) => {
  try {
    return penyimpanan.getItem(kunci);
  } catch {
    return null;
  }
};

export default function Coret() {
  const locale = useLocale();
  const L = LABEL[locale] ?? LABEL.en;
  const jeda = useSyncExternalStore(kendaliLab.dengar, () => kendaliLab.get().jeda, () => false);
  // null sampai terpasang, lalu "peluncur" | "keluar" (termasuk selama transisi keluar) | "masuk"
  const [keadaan, setKeadaan] = useState(null);
  const [obrolan, setObrolan] = useState(false);
  const [pernahObrolan, setPernahObrolan] = useState(false);
  const [siap, setSiap] = useState(false); // bingkai pertama sudah tergambar, peluncur asli boleh disembunyikan
  const [pudarTr, setPudarTr] = useState(false); // gerak dikurangi atau jeda: keluar-masuk hanya memudar (CSS)
  const status = useRef(null);
  const svg = useRef(null);
  const mesin = useRef(null);
  const gerak = useRef(null);
  const tr = useRef(null); // transisi berjalan: { arah, fase, mulai }
  const akar = useRef(null);
  const pindahFokus = useRef(false);
  const jamPergi = useRef(0);
  const jamReaksi = useRef([]);
  const terakhirAktif = useRef(0);

  const pudar = () => matchMedia("(prefers-reduced-motion: reduce)").matches || kendaliLab.get().jeda;

  // Arah transisi: acak berbobot, tanpa dua arah terakhir kunjungan ini.
  const mulaiTransisi = useCallback((fase, sebab) => {
    if (pudar() || !mesin.current) {
      tr.current = null;
      return 0;
    }
    const riwayat = (baca(sessionStorage, KUNCI_ARAH) ?? "").split(",").filter(Boolean);
    const arah = mesin.current.pilihArah(sebab, riwayat);
    simpan(sessionStorage, KUNCI_ARAH, [...riwayat, arah].slice(-4).join(","));
    tr.current = { arah, fase, mulai: null };
    return mesin.current.DURASI[arah][fase];
  }, []);

  const muatMesin = useCallback(async () => {
    if (mesin.current) return mesin.current;
    const [p, g, t, x] = await Promise.all([import("./pegas.js"), import("./gambar.js"), import("./tempel.js"), import("./transisi.js")]);
    mesin.current = { buatGerak: p.buatGerak, tokoh: g.tokoh, TINTA: g.TINTA, tempel: t.tempel, buatPenjatah: t.buatPenjatah, ...x };
    return mesin.current;
  }, []);

  // Keluar: muat mesin dulu (peluncur asli tetap tampil), lalu transisi. Obrolan dibuka saat Coret hampir tiba.
  const keluar = useCallback(
    async (sebab, bukaObrolan) => {
      setSiap(false);
      await muatMesin().catch(() => null);
      const durasi = mulaiTransisi("keluar", sebab);
      setPudarTr(!durasi);
      setKeadaan("keluar");
      if (bukaObrolan) {
        setPernahObrolan(true);
        setTimeout(() => setObrolan(true), Math.min(durasi * 600, 900));
      }
    },
    [muatMesin, mulaiTransisi],
  );

  // Status awal dari penyimpanan, lalu hitung detik membaca (tab terlihat, layar pembuka sudah pergi).
  useEffect(() => {
    status.current = buatStatus({ ditutup: baca(localStorage, KUNCI_TUTUP) === "1", sudahDisapa: baca(sessionStorage, KUNCI_SAPA) === "1" });
    setKeadaan("peluncur");
    // obrolan terbuka sebelum halaman dimuat ulang: Coret langsung keluar lagi dan obrolannya dibuka
    if (baca(sessionStorage, KUNCI_TERBUKA) === "1") {
      status.current.panggil();
      keluar("klik", true);
    }
    let t = 0;
    const id = setInterval(() => {
      if (document.hidden || "pembuka" in document.documentElement.dataset) return;
      const hasil = status.current.detik(++t);
      if (hasil === "sapa") {
        simpan(sessionStorage, KUNCI_SAPA);
        keluar("sapa", false);
      } else if (hasil === "pulang") pergi("tutup");
    }, 1000);
    return () => {
      clearInterval(id);
      clearTimeout(jamPergi.current);
      jamReaksi.current.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    simpan(sessionStorage, KUNCI_TERBUKA, obrolan ? "1" : "0");
  }, [obrolan]);

  useEffect(() => {
    if (!pindahFokus.current || keadaan === "masuk") return;
    pindahFokus.current = false;
    akar.current?.querySelector(keadaan === "keluar" ? ".maskot__tokoh" : ".maskot__peluncur")?.focus();
  }, [keadaan]);

  const catatFokus = () => (pindahFokus.current = !!akar.current?.contains(document.activeElement));

  // Masuk kembali ke peluncur: transisi acak, atau pudar 220 ms bila gerak dikurangi.
  function pergi(sebab = "tutup") {
    clearTimeout(jamPergi.current);
    setObrolan(false);
    const durasi = mulaiTransisi("masuk", sebab);
    setPudarTr(!durasi);
    setKeadaan("masuk");
    // cadangan bila putaran gambar tidak jalan (tab tersembunyi): tetap kembali ke peluncur
    jamPergi.current = setTimeout(() => setKeadaan((k) => (k === "masuk" ? "peluncur" : k)), durasi ? durasi * 1000 + 1500 : 220);
  }

  function tutup() {
    if (keadaan !== "keluar") return;
    catatFokus();
    status.current.tutup();
    simpan(localStorage, KUNCI_TUTUP);
    pergi("tutup");
  }

  // Perintah reaksi dari obrolan ke mesin gerak. Ditunda selama transisi, supaya pose transisi tidak terganggu.
  const reaksi = useCallback(async (peristiwa) => {
    terakhirAktif.current = performance.now();
    if (!gerak.current || pudar()) return;
    const { reaksi: buat } = await import("./obrolan/reaksi.js");
    for (const [jeda, nama] of buat(peristiwa)) {
      const id = setTimeout(() => {
        if (!tr.current) gerak.current?.ke(nama);
      }, jeda * 1000);
      jamReaksi.current.push(id);
    }
  }, []);

  // Reaksi acak saat obrolan terbuka tapi sepi.
  useEffect(() => {
    if (!obrolan || keadaan !== "keluar") return;
    let batal = false;
    let id = 0;
    terakhirAktif.current = performance.now();
    (async () => {
      const { jedaDiam } = await import("./obrolan/reaksi.js");
      const jadwal = () => {
        id = setTimeout(() => {
          if (batal) return;
          if (performance.now() - terakhirAktif.current > 15000) reaksi({ jenis: "diam" });
          jadwal();
        }, jedaDiam() * 1000);
      };
      jadwal();
    })();
    return () => {
      batal = true;
      clearTimeout(id);
    };
  }, [obrolan, keadaan, reaksi]);

  // Putaran gambar: jalan selama Coret di luar atau sedang transisi, berhenti saat jeda gerak situs; gerak
  // dikurangi cukup satu pose diam.
  useEffect(() => {
    if (keadaan !== "keluar" && keadaan !== "masuk") return;
    let batal = false;
    let raf = 0;
    let amati = null;
    const kurang = matchMedia("(prefers-reduced-motion: reduce)").matches;
    (async () => {
      const m = await muatMesin();
      if (batal || !svg.current) return;
      gerak.current ??= m.buatGerak({ acak: !kurang, benih: Math.floor(Math.random() * 1e9) });
      const g = gerak.current;
      const ingat = {};
      // Peluncur tiruan di SVG harus menempel tepat di atas tombol peluncur 44 px, apa pun ukuran kotak Coret.
      const r = svg.current.getBoundingClientRect();
      const jari = r.width ? 22 / (r.width / 120) : 20;
      const gaya = getComputedStyle(document.documentElement);
      const warnaPeluncur = { latar: gaya.getPropertyValue("--bg-2").trim() || "#1f1e1c", garis: gaya.getPropertyValue("--line").trim() || "#3a3733" };
      const gambar = () => {
        const tinta = document.documentElement.dataset.theme === "light";
        let hasil = null;
        const t = tr.current;
        if (t) {
          if (t.mulai == null) t.mulai = g.waktu;
          hasil = m.transisi(t.arah, t.fase, g.waktu - t.mulai, {
            warna: tinta ? m.TINTA : "#f5f0e6",
            ...warnaPeluncur,
            id: "coret-tr",
            pusat: [110 - jari, 110 - jari],
            jari,
          });
          if (hasil.selesai) {
            tr.current = null;
            if (t.fase === "masuk") setKeadaan("peluncur");
            else if (status.current?.sebab === "sapa") g.ke("wave");
          }
        }
        const pose = m.terapkan(g.pose(), hasil?.ubah);
        const badan = m.tokoh("coret1930", { ...pose, t: g.waktu, tBoil: kurang ? 0 : g.waktu, warna: tinta ? m.TINTA : undefined });
        m.tempel(svg.current, m.susun(badan, hasil), ingat);
      };
      gambar();
      setSiap(true);
      if (kurang || jeda) {
        if (keadaan === "masuk") return; // jamPergi mengembalikan ke peluncur setelah pudar 220 ms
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
        // selama transisi semua bingkai digambar, supaya tidak ada lompatan
        if (tr.current || jatah.boleh()) {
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
  }, [keadaan, jeda, muatMesin]);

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
  const tampilPeluncur = !luar || !siap;
  return (
    <div
      ref={akar}
      className="maskot"
      data-keadaan={keadaan}
      data-siap={siap ? "" : undefined}
      data-pudar={pudarTr ? "" : undefined}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        if (obrolan) {
          setObrolan(false);
          akar.current?.querySelector(".maskot__tokoh")?.focus();
        } else tutup();
      }}
    >
      {pernahObrolan && (
        <Obrolan
          bahasaAwal={locale}
          terbuka={obrolan && keadaan === "keluar"}
          onTutup={() => {
            setObrolan(false);
            akar.current?.querySelector(".maskot__tokoh")?.focus();
          }}
          onReaksi={reaksi}
        />
      )}
      <div className="maskot__tempat">
        {luar && (
          <>
            <button
              type="button"
              className="maskot__tokoh"
              aria-label={L.sapa}
              aria-expanded={obrolan}
              onClick={() => {
                if (keadaan !== "keluar") return;
                status.current.sentuh();
                setPernahObrolan(true);
                setObrolan((o) => {
                  if (!o) reaksi({ jenis: "buka" });
                  return !o;
                });
              }}
              onPointerEnter={() => status.current.sentuh()}
              onFocus={() => status.current.sentuh()}
            >
              <svg ref={svg} viewBox="-10 -10 120 120" aria-hidden="true" focusable="false" />
            </button>
            {keadaan === "keluar" && (
              <button type="button" className="maskot__tutup" aria-label={L.tutup} title={L.tutup} onClick={tutup}>
                <PiXBold aria-hidden="true" />
              </button>
            )}
          </>
        )}
        {tampilPeluncur && (
          <button
            type="button"
            className="maskot__peluncur"
            aria-label={L.panggil}
            title={L.panggil}
            tabIndex={luar ? -1 : undefined}
            // mesin dimuat sejak ada niat (kursor mendekat), jadi transisi mulai tanpa jeda saat diklik
            onPointerEnter={() => muatMesin().catch(() => {})}
            onFocus={() => muatMesin().catch(() => {})}
            onClick={() => {
              if (luar) return;
              catatFokus();
              status.current.panggil();
              keluar("klik", true);
            }}
          >
            <IkonCoret />
          </button>
        )}
      </div>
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
