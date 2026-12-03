"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { PiPlayFill, PiPauseFill, PiXBold, PiMusicNotesBold, PiSkipForwardFill, PiPlaylistBold, PiBrainBold, PiCoffeeBold, PiLightningBold, PiMoonStarsBold, PiShuffleBold } from "react-icons/pi";
import { useMode } from "@/components/mode/ModeProvider";
import { LAGU, albumMusik, SUASANA, SEMUA_SUASANA, SUASANA_LAGU, TEKS_PEMUTAR } from "@/content/musik";
import { antrianSuasana, laguBerikutnya, formatDurasi, suasanaOtomatis } from "./daftarLagu.js";
import { buatPengecil } from "./pengecil.js";
import "./pemutar.css";

const IKON = { otak: PiBrainBold, kopi: PiCoffeeBold, petir: PiLightningBold, bulan: PiMoonStarsBold };
const suasanaDari = (id) => SUASANA.find((x) => x.id === id) ?? null;

// Satu pemutar musik untuk kedua mode, dari rekaman berlisensi bebas di /musik (ADR 0022).
// Elemen audio dibuat saat musik pertama kali diputar (sendiri di interaksi pertama, atau lewat
// tombol), jadi sebelum itu tidak ada berkas yang diunduh. Satu lagu dimuat pada satu waktu, lalu lanjut ke lagu berikutnya.

export default function PemutarMusik() {
  const t = useTranslations("pemutar");
  const locale = useLocale();
  const pathname = usePathname();
  const { mode } = useMode();

  const [indeks, setIndeks] = useState(0);
  // Suasana yang dipilih di daftar lagu (null = semua); antrean hanya memutar lagu bersuasana itu.
  const [suasana, setSuasana] = useState(null);
  // Suasana pilihan otomatis dari hari dan jam pengunjung; hilang begitu pengunjung memilih sendiri.
  const [otomatis, setOtomatis] = useState(null);
  const [daftarBuka, setDaftarBuka] = useState(false);
  const antrian = useMemo(() => antrianSuasana(LAGU, SUASANA_LAGU, suasana), [suasana]);
  useEffect(() => {
    let s = null;
    try {
      s = localStorage.getItem("musik-suasana");
    } catch {}
    if (suasanaDari(s)) return setSuasana(s);
    // Belum pernah memilih: suasana menurut hari dan jam di perangkat pengunjung, dan lagu pertamanya
    // lagu pertama suasana itu (dipakai juga saat musik mulai sendiri).
    const o = suasanaOtomatis(new Date());
    setSuasana(o.suasana);
    setOtomatis(o);
    setIndeks(antrianSuasana(LAGU, SUASANA_LAGU, o.suasana)[0]);
  }, []);
  const [jalan, setJalan] = useState(false);
  const [tersembunyi, setTersembunyi] = useState(false);
  // Dilipat sendiri selama buklet dibaca supaya panel tidak menutupi kolom teksnya;
  // musik tetap jalan. Terpisah dari pilihan pengguna, jadi kembali sendiri saat ditutup.
  const [dilipat, setDilipat] = useState(false);
  // Selama cerita gulir di layar, dan di HP begitu hero lewat (rak, klien, kontak), panel
  // menciut ke cakram supaya tidak menutupi judul dan isi seksi (terukur di HP 390 px).
  // Membuka cakram tetap boleh, sampai pengunjung pindah zona.
  const [diCerita, setDiCerita] = useState(false);
  const [lewatHero, setLewatHero] = useState(false);
  const lipatOtomatis = diCerita || lewatHero;
  const [dibukaManual, setDibukaManual] = useState(false);
  const sembunyi = tersembunyi || dilipat || (lipatOtomatis && !dibukaManual);
  // Tempat panel baru diketahui setelah terpasang (mode, hero di HP). Sampai itu panel dan cakram
  // tidak terlihat, supaya tidak tampil di kiri bawah lalu melompat (CLS 0,3 sampai 0,7).
  const [siap, setSiap] = useState(false);
  useEffect(() => {
    if (mode) setSiap(true);
  }, [mode]);

  const audio = useRef(null);
  const panel = useRef(null);
  const tombolBuka = useRef(null);
  const tombolPutar = useRef(null);
  const fokusKePanel = useRef(false);
  const mauPutar = useRef(false);
  const gagalBeruntun = useRef(0);
  const dariCd = useRef(false);
  const lagu = LAGU[indeks];

  // Mengecil jadi cakram (bukan hilang). Fokus yang ada di dalam panel dipindah ke cakram
  // supaya pengguna keyboard tidak kehilangan tempatnya.
  const kecilkan = useCallback(() => {
    if (panel.current?.contains(document.activeElement)) tombolBuka.current?.focus();
    setTersembunyi(true);
    setDibukaManual(false);
  }, []);
  const pengecil = useMemo(() => buatPengecil({ kecilkan }), [kecilkan]);

  // Terbuka: hitung mundur jalan. Mengecil: berhenti. Klik atau fokus di luar panel
  // mengecilkannya; di dalam (pointer atau fokus) menahan.
  useEffect(() => {
    if (sembunyi) return pengecil.berhenti();
    pengecil.mulai();
    const luar = (e) => {
      if (!panel.current?.contains(e.target)) pengecil.luar();
    };
    document.addEventListener("pointerdown", luar, true);
    document.addEventListener("focusin", luar, true);
    return () => {
      document.removeEventListener("pointerdown", luar, true);
      document.removeEventListener("focusin", luar, true);
      pengecil.berhenti();
    };
  }, [sembunyi, pengecil]);

  // Dibuka lewat cakram: fokus ikut pindah ke tombol putar begitu panelnya tidak inert lagi.
  useEffect(() => {
    if (sembunyi || !fokusKePanel.current) return;
    fokusKePanel.current = false;
    tombolPutar.current?.focus();
  }, [sembunyi]);

  // Lagu berikutnya di antrean suasana; tanpa suasana sama dengan (i + 1) % LAGU.length.
  const berikutnya = useCallback(() => setIndeks((i) => laguBerikutnya(i, antrian)), [antrian]);
  const sebelumnya = useCallback(() => setIndeks((i) => laguBerikutnya(i, antrian, -1)), [antrian]);

  const berikutnyaRef = useRef(berikutnya);
  berikutnyaRef.current = berikutnya;
  const elemen = useCallback(() => {
    if (audio.current) return audio.current;
    const a = new Audio();
    a.preload = "none";
    a.addEventListener("play", () => setJalan(true));
    a.addEventListener("pause", () => setJalan(false));
    a.addEventListener("playing", () => (gagalBeruntun.current = 0));
    a.addEventListener("ended", () => berikutnyaRef.current());
    // Berkas yang gagal dimuat dilewati, tapi berhenti bila semuanya gagal (misalnya luring).
    a.addEventListener("error", () => {
      gagalBeruntun.current += 1;
      if (mauPutar.current && gagalBeruntun.current < LAGU.length) berikutnyaRef.current();
      else mauPutar.current = false;
    });
    audio.current = a;
    return a;
  }, []);

  const putar = useCallback(() => {
    mauPutar.current = true;
    const a = elemen();
    if (!a.getAttribute("src")) a.src = LAGU[indeks].berkas;
    a.play().catch(() => {
      mauPutar.current = false;
    });
  }, [elemen, indeks]);

  const jeda = useCallback(() => {
    mauPutar.current = false;
    audio.current?.pause();
  }, []);

  // Musik mulai sendiri di kunjungan pertama (permintaan Farrez 3 Des 2026). Browser menolak audio
  // bersuara sebelum pengunjung mengklik, mengetuk, atau menekan tombol (gulir tidak dihitung), jadi:
  // coba sekali saat terpasang, lalu putar pada interaksi pertama. Pengunjung yang pernah menjeda
  // lewat tombol tidak dipaksa lagi. Klik di pemutar sendiri dibiarkan ke tombolnya.
  const putarRef = useRef(putar);
  putarRef.current = putar;
  useEffect(() => {
    let pilihan = null;
    try {
      pilihan = localStorage.getItem("musik");
    } catch {}
    if (pilihan === "jeda") return;
    const coba = () => {
      if (audio.current && !audio.current.paused) return;
      putarRef.current();
    };
    coba();
    const pertama = (e) => {
      if (e.target?.closest?.(".vinyl-player, .vinyl-reopen")) return lepas();
      lepas();
      coba();
    };
    const jenis = ["pointerdown", "keydown", "touchend"];
    const lepas = () => jenis.forEach((j) => removeEventListener(j, pertama, true));
    jenis.forEach((j) => addEventListener(j, pertama, true));
    return lepas;
  }, []);

  // Pilihan lewat tombol diingat: jeda berarti jangan mulai sendiri di kunjungan berikutnya.
  const putarPengguna = useCallback(() => {
    try {
      localStorage.removeItem("musik");
    } catch {}
    putar();
  }, [putar]);
  const jedaPengguna = useCallback(() => {
    try {
      localStorage.setItem("musik", "jeda");
    } catch {}
    jeda();
  }, [jeda]);

  // Pilih lagu dari daftar: langsung diputar.
  const pilihLagu = useCallback((i) => {
    try {
      localStorage.removeItem("musik");
    } catch {}
    mauPutar.current = true;
    const a = elemen();
    if (a.getAttribute("src") !== LAGU[i].berkas) a.src = LAGU[i].berkas;
    a.play().catch(() => (mauPutar.current = false));
    setIndeks(i);
  }, [elemen]);

  // Ganti suasana: lagu yang sedang jalan di luar suasana itu langsung diganti lagu pertamanya.
  const pilihSuasana = useCallback(
    (s) => {
      setSuasana(s);
      setOtomatis(null);
      try {
        if (s) localStorage.setItem("musik-suasana", s);
        else localStorage.removeItem("musik-suasana");
      } catch {}
      const baru = antrianSuasana(LAGU, SUASANA_LAGU, s);
      if (!baru.includes(indeks)) pilihLagu(baru[0]);
    },
    [indeks, pilihLagu],
  );

  // Ganti lagu: hanya bila elemen audio sudah ada; sebelum itu cukup judulnya yang berganti.
  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    if (a.getAttribute("src") === LAGU[indeks].berkas) return;
    a.src = LAGU[indeks].berkas;
    if (mauPutar.current) a.play().catch(() => (mauPutar.current = false));
  }, [indeks]);

  useEffect(
    () => () => {
      audio.current?.pause();
      audio.current?.removeAttribute("src");
      audio.current = null;
    },
    [],
  );

  // Kontrol di layar kunci dan notifikasi HP.
  useEffect(() => {
    if (!jalan || typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    ms.metadata = new MediaMetadata({ title: lagu.judul, artist: lagu.artis, album: albumMusik.judul[locale] });
    ms.setActionHandler("play", putar);
    ms.setActionHandler("pause", jeda);
    ms.setActionHandler("nexttrack", berikutnya);
    ms.setActionHandler("previoustrack", sebelumnya);
  }, [jalan, lagu, locale, putar, jeda, berikutnya, sebelumnya]);

  // Play dan Pause di pemutar CD (mode Imersif) saat CD musik ada di dalamnya. Hanya jeda
  // bila putarnya juga datang dari CD, supaya CD proyek tidak mematikan musik latar.
  useEffect(() => {
    const dengar = (e) => {
      if (e.detail?.jalan) {
        dariCd.current = true;
        putar();
      } else if (dariCd.current) {
        dariCd.current = false;
        jeda();
      }
    };
    window.addEventListener("musik", dengar);
    return () => window.removeEventListener("musik", dengar);
  }, [putar, jeda]);

  // Explainer proyek di hologram bersuara: lagu yang sedang jalan dijeda, lalu diputar
  // lagi begitu explainer berhenti, dibisukan, atau CD-nya dikeluarkan.
  const diredam = useRef(false);
  useEffect(() => {
    const dengar = (e) => {
      if (e.detail?.redam) {
        if (!mauPutar.current) return;
        diredam.current = true;
        jeda();
      } else if (diredam.current) {
        diredam.current = false;
        putar();
      }
    };
    window.addEventListener("musik:redam", dengar);
    return () => window.removeEventListener("musik:redam", dengar);
  }, [putar, jeda]);

  // Pembuka kunjungan pertama menunjuk tombol musik: panel dikecilkan dulu ke cakram supaya
  // catatannya tidak menimpa panel dan sasarannya tidak berpindah di tengah jalan.
  useEffect(() => {
    window.addEventListener("musik:lipat", kecilkan);
    return () => window.removeEventListener("musik:lipat", kecilkan);
  }, [kecilkan]);

  useEffect(() => {
    const dengar = (e) => setDilipat(e.detail?.keadaan === "buklet");
    window.addEventListener("panggung", dengar);
    return () => window.removeEventListener("panggung", dengar);
  }, []);

  useEffect(() => {
    const dengar = (e) => setDiCerita(!!e.detail?.tampil);
    window.addEventListener("cerita", dengar);
    return () => window.removeEventListener("cerita", dengar);
  }, []);

  // Pemutar hidup di layout, jadi hero dicari ulang tiap path berganti.
  useEffect(() => {
    const hp = matchMedia("(max-width: 600px)");
    let io;
    const pasangAmatan = () => {
      io?.disconnect();
      const hero = document.querySelector(".gerbang");
      if (!hero || !hp.matches) return setLewatHero(false);
      // Dibaca langsung: callback pertama IntersectionObserver baru datang sebingkai kemudian.
      // Di mode Ringan .gerbang tidak ditampilkan, jadi bottom-nya 0.
      setLewatHero(hero.getBoundingClientRect().bottom <= 0);
      io = new IntersectionObserver(([e]) => setLewatHero(!e.isIntersecting));
      io.observe(hero);
    };
    pasangAmatan();
    hp.addEventListener("change", pasangAmatan);
    return () => {
      io?.disconnect();
      hp.removeEventListener("change", pasangAmatan);
    };
  }, [pathname]);

  useEffect(() => setDibukaManual(false), [diCerita, lewatHero]);

  // Cakram saat lagu jalan (pilihan Farrez 3 Des 2026 dari _referensi/portofolio-arah/versi-ringan/
  // indikator.html, varian 2 + 1): ikon not berganti piringan mini yang berputar 33 rpm dan melambat
  // sampai berhenti saat dijeda; tiap lagu baru mulai, beberapa not kecil terbang keluar dari cakram.
  const piringan = useRef(null);
  const jalanSebelum = useRef(false);
  useEffect(() => {
    const p = piringan.current;
    const dulu = jalanSebelum.current;
    jalanSebelum.current = jalan;
    if (!p || jalan || !dulu || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const sudut = parseFloat(getComputedStyle(p).rotate) || 0;
    p.dataset.melambat = "";
    const a = p.animate([{ rotate: `${sudut}deg` }, { rotate: `${sudut + 160}deg` }], { duration: 1200, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" });
    a.finished.then(
      () => {
        delete p.dataset.melambat;
        a.cancel();
      },
      () => {},
    );
    return () => a.cancel();
  }, [jalan]);

  const laguTerakhir = useRef(null);
  useEffect(() => {
    if (!jalan || laguTerakhir.current === indeks) return;
    laguTerakhir.current = indeks;
    const cakram = tombolBuka.current;
    if (!cakram?.classList.contains("is-shown") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    terbangkanNot(cakram.getBoundingClientRect());
  }, [jalan, indeks]);

  const labelPutar = jalan ? t("jeda") : t("putar");

  return (
    <>
      <section
        className={`vinyl-player ${mode === "imersif" ? "vinyl-player--imersif" : ""} ${lipatOtomatis ? "vinyl-player--lipat" : ""} ${sembunyi ? "is-hidden" : ""}`}
        ref={panel}
        data-siap={siap || undefined}
        onPointerEnter={() => pengecil.tahan("pointer", true)}
        onPointerLeave={() => pengecil.tahan("pointer", false)}
        onFocus={() => pengecil.tahan("fokus", true)}
        onBlur={() => pengecil.tahan("fokus", false)}
        onPointerMove={() => pengecil.sentuh()}
        aria-label={t("sedangDiputar")}
        aria-hidden={sembunyi}
        inert={sembunyi ? true : undefined}
      >
        <div className="vinyl-baris">
          <div className="vinyl-stage">
            <span className={`tonearm ${jalan ? "tonearm--on" : ""}`} aria-hidden="true" />
            <div className={`vinyl ${jalan ? "playing" : ""}`}>
              <span className="vinyl__label">
                <span className="vinyl__polos" />
                <span className="vinyl__hole" />
              </span>
            </div>
          </div>

          <div className="vinyl-meta" aria-live="polite">
            <small className="vinyl-meta__now">{jalan ? t("sedangDiputar") : t("siap")}</small>
            <strong className="vinyl-meta__title" title={lagu.judul}>{lagu.judul}</strong>
            {/* Nama pemain dan lisensinya: atribusi CC BY dan BY-SA selama lagu diputar. Lisensi
                di baris sendiri supaya tidak ikut terpotong saat nama pemainnya panjang. */}
            <span className="vinyl-meta__artist" title={lagu.artis}>{lagu.artis}</span>
            <a className="vinyl-meta__lisensi" href={lagu.urlLisensi} target="_blank" rel="noopener noreferrer">
              {lagu.lisensi === "Public domain" ? t("domainPublik") : lagu.lisensi}
            </a>
          </div>

          <div className="vinyl-controls">
            <button type="button" ref={tombolPutar} className="vinyl-btn" onClick={jalan ? jedaPengguna : putarPengguna} aria-label={labelPutar} title={labelPutar}>
              {jalan ? <PiPauseFill aria-hidden="true" /> : <PiPlayFill aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="vinyl-btn"
              onClick={() => setDaftarBuka((b) => !b)}
              aria-expanded={daftarBuka}
              aria-controls="vinyl-daftar"
              aria-label={TEKS_PEMUTAR.daftar[locale] ?? TEKS_PEMUTAR.daftar.en}
              title={TEKS_PEMUTAR.daftar[locale] ?? TEKS_PEMUTAR.daftar.en}
            >
              <PiPlaylistBold aria-hidden="true" />
            </button>
            <button type="button" className="vinyl-btn" onClick={berikutnya} aria-label={t("berikutnya")} title={t("berikutnya")}>
              <PiSkipForwardFill aria-hidden="true" />
            </button>
            <button type="button" className="vinyl-btn" onClick={kecilkan} aria-label={t("sembunyi")} title={t("sembunyi")}>
              <PiXBold aria-hidden="true" />
            </button>
          </div>
        </div>

        <DaftarLagu buka={daftarBuka} locale={locale} indeks={indeks} jalan={jalan} suasana={suasana} otomatis={otomatis} pilihSuasana={pilihSuasana} pilihLagu={pilihLagu} />
      </section>

      <button
        type="button"
        ref={tombolBuka}
        data-siap={siap || undefined}
        className={`vinyl-reopen ${jalan ? "vinyl-reopen--putar" : ""} ${mode === "imersif" ? "vinyl-reopen--imersif" : ""} ${lipatOtomatis ? "vinyl-reopen--lipat" : ""} ${sembunyi ? "is-shown" : ""}`}
        onClick={() => {
          setTersembunyi(false);
          setDilipat(false);
          if (lipatOtomatis) setDibukaManual(true);
          fokusKePanel.current = true;
        }}
        aria-expanded={!sembunyi}
        aria-label={t("tampil")}
        title={t("tampil")}
        aria-hidden={!sembunyi}
        tabIndex={sembunyi ? 0 : -1}
      >
        <PiMusicNotesBold className="vinyl-reopen__not" aria-hidden="true" />
        <span ref={piringan} className="vinyl-reopen__piringan" aria-hidden="true" />
      </button>
    </>
  );
}

// Daftar lagu di dalam panel: pilihan suasana (dengan satu baris vibe-nya), lalu semua lagu dengan
// ikon suasananya. Membuka dan menutup dengan tinggi yang mengalir (grid 0fr ke 1fr).
function DaftarLagu({ buka, locale, indeks, jalan, suasana, otomatis, pilihSuasana, pilihLagu }) {
  const L = (x) => x?.[locale] ?? x?.en;
  const aktif = suasanaDari(suasana);
  const pilihan = [{ id: null, label: SEMUA_SUASANA.label, Ikon: PiShuffleBold }, ...SUASANA.map((x) => ({ id: x.id, label: x.label, Ikon: IKON[x.ikon] }))];
  return (
    <div id="vinyl-daftar" className="vinyl-daftar" data-buka={buka || undefined} inert={buka ? undefined : true}>
      <div className="vinyl-daftar__isi">
        <div className="vinyl-suasana" role="radiogroup" aria-label={L(TEKS_PEMUTAR.suasana)}>
          {pilihan.map(({ id, label, Ikon }) => (
            <button key={id ?? "semua"} type="button" role="radio" aria-checked={suasana === id} className="vinyl-suasana__pil" onClick={() => pilihSuasana(id)}>
              <Ikon aria-hidden="true" />
              {L(label)}
            </button>
          ))}
        </div>
        <p className="vinyl-vibe" aria-live="polite">
          {otomatis && <span className="vinyl-vibe__otomatis">{TEKS_PEMUTAR.otomatis[locale === "id" ? "id" : "en"](otomatis.hari, otomatis.bagian)}</span>}
          {L((aktif ?? SEMUA_SUASANA).vibe)}
        </p>
        {/* data-lenis-prevent: roda tetikus di atas daftar menggulir daftarnya, bukan halaman (Lenis
            menangkap roda untuk seluruh halaman). */}
        <ol className="vinyl-lagu" data-lenis-prevent="">
          {LAGU.map((l, i) => {
            const s = suasanaDari(SUASANA_LAGU[l.berkas]);
            const Ikon = s ? IKON[s.ikon] : PiMusicNotesBold;
            const redup = suasana && SUASANA_LAGU[l.berkas] !== suasana;
            return (
              <li key={l.berkas} data-redup={redup || undefined}>
                <button type="button" className="vinyl-lagu__baris" aria-current={i === indeks ? "true" : undefined} onClick={() => pilihLagu(i)}>
                  <span className="vinyl-lagu__ikon" title={s ? L(s.label) : undefined}>
                    <Ikon aria-hidden="true" />
                    <span className="sr-only">{s ? L(s.label) : ""}</span>
                  </span>
                  <span className="vinyl-lagu__judul">
                    {l.judul}
                    <small>{l.artis}</small>
                  </span>
                  <span className="vinyl-lagu__durasi">{i === indeks && jalan ? <PiPlayFill aria-hidden="true" /> : formatDurasi(l.durasi)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

// Tiga not kecil keluar dari tengah cakram bergantian, melengkung ke atas ke kiri dan kanan,
// berputar sedikit, lalu memudar (2,4 s). Dibuat langsung di DOM supaya tidak memicu render React.
const BENTUK_NOT = [
  "M215.38,22.54a12,12,0,0,0-10.29-2.18l-128,32A12,12,0,0,0,68,64V167.35A40,40,0,1,0,92,204V121.37l104-26v40A40,40,0,1,0,220,172V32A12,12,0,0,0,215.38,22.54ZM52,220a16,16,0,1,1,16-16A16,16,0,0,1,52,220ZM92,96.63V73.37l104-26V70.63ZM180,188a16,16,0,1,1,16-16A16,16,0,0,1,180,188Z",
  "M210.3,56.34l-80-24A8,8,0,0,0,120,40V148.26A48,48,0,1,0,136,184V98.75l69.7,20.91A8,8,0,0,0,216,112V64A8,8,0,0,0,210.3,56.34Z",
];
function terbangkanNot(kotak) {
  // Naik, kecuali cakram tepat di bawah bilah (ruang di atasnya kurang dari jarak terbang).
  const ke = kotak.top < 140 ? -1 : 1;
  for (let i = 0; i < 3; i++) {
    const n = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    n.setAttribute("viewBox", "0 0 256 256");
    n.setAttribute("aria-hidden", "true");
    n.classList.add("vinyl-not-terbang");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", BENTUK_NOT[i % 2]);
    n.append(path);
    // Cakram di tepi layar: semua not condong ke arah dalam supaya tidak terpotong.
    const dalam = kotak.left < 120 ? 1 : kotak.right > innerWidth - 120 ? -1 : 0;
    const sisi = dalam || (i % 2 ? 1 : -1);
    n.style.left = `${kotak.left + kotak.width / 2}px`;
    n.style.top = `${kotak.top + kotak.height / 2}px`;
    n.style.setProperty("--x", `${sisi * (dalam ? 14 + i * 22 : 24 + i * 14)}px`);
    n.style.setProperty("--y", `${ke * -(70 + i * 18)}px`);
    n.style.setProperty("--r", `${sisi * (12 + i * 6)}deg`);
    n.style.animationDelay = `${i * 220}ms`;
    n.addEventListener("animationend", () => n.remove());
    document.body.append(n);
  }
}
