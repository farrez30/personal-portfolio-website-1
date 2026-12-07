"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { PiPaperPlaneRightBold, PiThumbsUpBold, PiThumbsDownBold, PiMinusBold, PiTrashBold } from "react-icons/pi";
import { teks, formatBiaya, formatMs } from "./obrolan/teks";
import { muat, simpan, hapus as hapusLokal, kosong, jumlahTanya, MAKS_PESAN } from "./obrolan/riwayat";
import { sahkan, labelAksi, jalankan } from "./obrolan/aksi";
import { GalatApi, mulaiSesi, tanya, umpan, kenal, hapusSesi, sesiHeader, tokenTurnstile } from "./obrolan/api";
import "./obrolan.css";

// Panel obrolan Izubot (ADR 0045, 0048): percakapan disimpan di browser 7 hari, server memegang sesi, batas, dan
// biaya. Peristiwa chat dikirim ke Izubot.jsx lewat onReaksi supaya maskotnya ikut berpikir, senang, bingung,
// atau menunjuk bagian halaman yang dituju.

const KUNCI_SITUS = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || (process.env.NODE_ENV !== "production" ? "1x00000000000000000000AA" : "");
const KUNCI_PERANGKAT = "izubot:perangkat";
const BATAS_TANYA = 50;
const PANJANG_MAKS = 500;

function perangkat() {
  try {
    let id = localStorage.getItem(KUNCI_PERANGKAT);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(KUNCI_PERANGKAT, id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

// Konteks halaman untuk jawaban: mode, bagian yang menutupi tengah layar, dan jalur tanpa awalan bahasa.
function konteksHalaman() {
  const mode = document.documentElement.dataset.mode === "ringan" ? "ringan" : "imersif";
  const bagian = [...document.querySelectorAll("main section[id]")].find((el) => {
    const r = el.getBoundingClientRect();
    return r.top <= innerHeight / 2 && r.bottom >= innerHeight / 2;
  });
  const jalur = location.pathname.replace(/^\/(en|id|de|nl|ja)(?=\/|$)/, "") || "/";
  return { mode, bagian: (bagian?.id ?? (scrollY < 40 ? "atas" : "")).slice(0, 40), jalur: jalur.slice(0, 100) };
}

export default function Obrolan({ bahasaAwal, terbuka, onTutup, onReaksi }) {
  const [data, setData] = useState(null);
  const [isi, setIsi] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [siapkan, setSiapkan] = useState(false);
  const [hapusTanya, setHapusTanya] = useState(false);
  const [tampil, setTampil] = useState(terbuka);
  const daftar = useRef(null);
  const kolom = useRef(null);
  const wadahTs = useRef(null);
  const batal = useRef(null);
  const janjiSesi = useRef(null);
  const dataRef = useRef(null);
  dataRef.current = data;

  // Muat percakapan dari localStorage saat panel pertama kali dibuka.
  useEffect(() => {
    if (terbuka && !data) setData(muat(localStorage, bahasaAwal === "id" ? "id" : "en"));
  }, [terbuka, data, bahasaAwal]);

  // Simpan tiap kali berubah.
  useEffect(() => {
    if (data) simpan(localStorage, data);
  }, [data]);

  // Panel tetap terpasang selama animasi tutup (200 ms), lalu dilepas.
  useEffect(() => {
    if (terbuka) {
      setTampil(true);
      const id = setTimeout(() => kolom.current?.focus({ preventScroll: true }), 60);
      return () => clearTimeout(id);
    }
    const id = setTimeout(() => setTampil(false), 220);
    return () => clearTimeout(id);
  }, [terbuka]);

  useEffect(() => () => batal.current?.abort(), []);

  // Gulir ke pesan terbaru.
  useEffect(() => {
    const el = daftar.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [data?.pesan.length, data?.pesan.at(-1)?.teks]);

  const ubah = useCallback((f) => setData((d) => (d ? f(d) : d)), []);
  const ubahPesan = useCallback((id, f) => ubah((d) => ({ ...d, pesan: d.pesan.map((p) => (p.id === id ? { ...p, ...f(p) } : p)) })), [ubah]);

  const bahasa = data?.bahasa ?? (bahasaAwal === "id" ? "id" : "en");
  const T = teks(bahasa);

  // Satu janji sesi bersama: cek Turnstile dimulai begitu panel dibuka (sambil pengunjung mengetik), dan kirim()
  // menunggu janji yang sama, bukan membuat widget kedua.
  function ambilSesi(paksaBaru = false) {
    const d = dataRef.current;
    if (!paksaBaru && sesiHeader(d) && d.kedaluwarsaSesi > Date.now()) return Promise.resolve(sesiHeader(d));
    if (!paksaBaru && janjiSesi.current) return janjiSesi.current;
    const j = (async () => {
      if (!KUNCI_SITUS) throw new GalatApi("turnstile", 0);
      // Cek Turnstile kadang gagal sekali lalu berhasil di percobaan kedua (7 Des 2026, Chrome di farrez.dev), jadi
      // satu kali diulang diam-diam sebelum pengunjung disuruh menekan Coba lagi.
      const ambilToken = () => tokenTurnstile(wadahTs.current, KUNCI_SITUS, bahasa);
      const token = await ambilToken()
        .catch(ambilToken)
        .catch(() => {
          throw new GalatApi("turnstile", 0);
        });
      const s = await mulaiSesi({ perangkat: perangkat(), bahasa, turnstile: token });
      ubah((x) => ({ ...x, sesi: s.sesi, token: s.token, kedaluwarsaSesi: Date.parse(s.kedaluwarsa) || Date.now() + 6 * 864e5 }));
      return `${s.sesi}.${s.token}`;
    })();
    janjiSesi.current = j;
    j.catch(() => {}).finally(() => {
      if (janjiSesi.current === j) janjiSesi.current = null;
    });
    return j;
  }

  async function pastikanSesi(paksaBaru = false) {
    setSiapkan(true);
    try {
      return await ambilSesi(paksaBaru);
    } finally {
      setSiapkan(false);
    }
  }

  // Mulai cek Turnstile saat panel dibuka. Gagal di sini diam saja; kirim() akan mencoba lagi dan menampilkan galatnya.
  useEffect(() => {
    if (terbuka && data) ambilSesi().catch(() => {});
  }, [terbuka, !!data]);

  async function kirim(teksTanya) {
    const pesan = teksTanya.trim().slice(0, PANJANG_MAKS);
    if (!pesan || sibuk || !data) return;
    if (jumlahTanya(data) >= BATAS_TANYA) return tambahGalat("batas");
    setIsi("");
    setSibuk(true);
    const idTamu = `t${Date.now()}`;
    const idIzubot = `c${Date.now()}`;
    ubah((d) => ({ ...d, pesan: [...d.pesan, { id: idTamu, peran: "tamu", teks: pesan }].slice(-MAKS_PESAN) }));
    onReaksi?.({ jenis: "memuat" });
    const ac = new AbortController();
    batal.current = ac;
    const mulai = performance.now();
    let dapatTeks = false;
    const terima = ({ event, data: x }) => {
      if (event === "mulai") ubah((d) => ({ ...d, pesan: [...d.pesan, { id: idIzubot, peran: "izubot", teks: "", tingkat: x.tingkat, idPesan: x.id_pesan, sementara: true }] }));
      else if (event === "teks" && typeof x?.t === "string") {
        dapatTeks = true;
        ubahPesan(idIzubot, (p) => ({ teks: (p.teks + x.t).slice(0, 1500) }));
      } else if (event === "aksi") {
        const a = sahkan(x);
        if (a) ubahPesan(idIzubot, () => ({ aksi: a }));
      } else if (event === "suasana") onReaksi?.({ jenis: "suasana", s: x?.s });
      else if (event === "galat") {
        ubahPesan(idIzubot, () => ({ galat: x?.kode }));
        onReaksi?.({ jenis: "galat", kode: x?.kode });
      } else if (event === "selesai")
        ubahPesan(idIzubot, () => ({ sementara: false, jejak: { tingkat: x.tingkat, ms: x.ms ?? performance.now() - mulai, biaya: x.biaya_usd ?? 0, model: x.model ?? null }, idPesan: x.id_pesan, sisa: x.sisa_pesan }));
    };
    try {
      let sesi = await pastikanSesi();
      try {
        await tanya({ sesi, pesan, bahasa, halaman: konteksHalaman() }, terima, { signal: ac.signal });
      } catch (e) {
        if (!(e instanceof GalatApi && e.kode === "sesi")) throw e;
        sesi = await pastikanSesi(true);
        await tanya({ sesi, pesan, bahasa, halaman: konteksHalaman() }, terima, { signal: ac.signal });
      }
      if (!dapatTeks) throw new GalatApi("layanan", 0);
      ubah((d) => {
        const jawaban = d.pesan.filter((p) => p.peran === "izubot" && !p.galat).length;
        return { ...d, pesan: d.pesan.map((p) => (p.id === idIzubot ? { ...p, sementara: false } : p)), tanyaKenal: d.tanyaKenal || (jawaban >= 2 && !d.kenal) };
      });
    } catch (e) {
      if (e?.name === "AbortError") return;
      ubah((d) => ({ ...d, pesan: d.pesan.filter((p) => !(p.id === idIzubot && !p.teks)) }));
      tambahGalat(e instanceof GalatApi ? e.kode : "jaringan", pesan);
    } finally {
      setSibuk(false);
      batal.current = null;
    }
  }

  function tambahGalat(kode, ulang) {
    ubah((d) => ({ ...d, pesan: [...d.pesan, { id: `g${Date.now()}`, peran: "izubot", galat: kode, teks: "", ulang, sementara: true }] }));
    onReaksi?.({ jenis: "galat", kode });
  }

  async function beriJempol(p, nilai) {
    ubahPesan(p.id, () => ({ nilai }));
    onReaksi?.({ jenis: "jempol", nilai });
    const sesi = sesiHeader(dataRef.current);
    if (sesi && p.idPesan != null) umpan(sesi, p.idPesan, nilai).catch(() => {});
    if (nilai > 0) ubah((d) => ({ ...d, tanyaKenal: d.tanyaKenal || !d.kenal }));
  }

  async function kirimKenal(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const nama = String(f.get("nama") ?? "").trim().slice(0, 80);
    const perusahaan = String(f.get("perusahaan") ?? "").trim().slice(0, 80);
    if (!nama && !perusahaan) return;
    const sesi = sesiHeader(dataRef.current);
    ubah((d) => ({ ...d, kenal: { nama, perusahaan }, tanyaKenal: false }));
    onReaksi?.({ jenis: "kenal" });
    if (sesi) kenal(sesi, { nama: nama || undefined, perusahaan: perusahaan || undefined, setuju: true, versi: "izubot-kenal-1" }).catch(() => {});
  }

  async function hapusObrolan() {
    const sesi = sesiHeader(dataRef.current);
    batal.current?.abort();
    if (sesi) await hapusSesi(sesi).catch(() => {});
    hapusLokal(localStorage);
    setData(kosong(bahasa));
    setHapusTanya(false);
    kolom.current?.focus();
  }

  if (!tampil || !data) return null;
  const sisa = BATAS_TANYA - jumlahTanya(data);
  const kosongPesan = data.pesan.length === 0;

  return (
    <section className="obrolan" data-lenis-prevent data-keadaan={terbuka ? "buka" : "tutup"} aria-label={T.judul} onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), onTutup?.())}>
      <header className="obrolan__kepala">
        <h2 className="obrolan__judul">{T.judul}</h2>
        <div className="obrolan__bahasa" role="group" aria-label={T.bahasa}>
          {["en", "id"].map((b) => (
            <button key={b} type="button" aria-pressed={bahasa === b} onClick={() => ubah((d) => ({ ...d, bahasa: b, bahasaPilih: true }))}>
              {b.toUpperCase()}
            </button>
          ))}
        </div>
        <button type="button" className="obrolan__ikon" aria-label={T.hapus} title={T.hapus} disabled={kosongPesan} onClick={() => setHapusTanya(true)}>
          <PiTrashBold aria-hidden="true" />
        </button>
        <button type="button" className="obrolan__ikon" aria-label={T.tutupObrolan} title={T.tutupObrolan} onClick={onTutup}>
          <PiMinusBold aria-hidden="true" />
        </button>
      </header>

      {hapusTanya && (
        <div className="obrolan__konfirmasi" role="alertdialog" aria-label={T.hapusTanya}>
          <p>{T.hapusTanya}</p>
          <button type="button" className="obrolan__tombol obrolan__tombol--bahaya" onClick={hapusObrolan}>
            {T.hapusYa}
          </button>
          <button type="button" className="obrolan__tombol" onClick={() => setHapusTanya(false)}>
            {T.batal}
          </button>
        </div>
      )}

      <div ref={daftar} className="obrolan__daftar" role="log" aria-live="polite" aria-relevant="additions text">
        <p className="obrolan__pesan obrolan__pesan--izubot">{T.pembuka}</p>
        {kosongPesan && (
          <div className="obrolan__saran">
            {T.saran.map((s) => (
              <button key={s} type="button" className="obrolan__chip" onClick={() => kirim(s)} disabled={sibuk}>
                {s}
              </button>
            ))}
          </div>
        )}
        {data.pesan.map((p) =>
          p.peran === "tamu" ? (
            <p key={p.id} className="obrolan__pesan obrolan__pesan--tamu">
              {p.teks}
            </p>
          ) : (
            <div key={p.id} className="obrolan__pesan obrolan__pesan--izubot" data-galat={p.galat && !p.teks ? "" : undefined}>
              {p.teks ? <p>{p.teks}</p> : null}
              {p.galat && <p className="obrolan__galat">{T.galat[p.galat] ?? T.galat.layanan}</p>}
              {p.galat && p.ulang && !p.teks && (
                <button type="button" className="obrolan__tombol" disabled={sibuk} onClick={() => (ubah((d) => ({ ...d, pesan: d.pesan.filter((x) => x.id !== p.id && !(x.peran === "tamu" && x.teks === p.ulang && x === d.pesan.at(-2))) })), kirim(p.ulang))}>
                  {T.ulangi}
                </button>
              )}
              {p.aksi && !p.sementara && (
                <button
                  type="button"
                  className="obrolan__tombol obrolan__tombol--aksi"
                  onClick={() => {
                    const arah = jalankan(p.aksi);
                    if (arah) onReaksi?.({ jenis: "aksi", arah });
                    else location.assign(`/${document.documentElement.lang || "en"}#${p.aksi.target ?? "kontak"}`);
                  }}
                >
                  {labelAksi(p.aksi, bahasa)}
                </button>
              )}
              {p.jejak && (
                <div className="obrolan__kaki">
                  <span className="obrolan__jejak" title={p.jejak.model ?? undefined}>
                    <span className="sr-only">{T.jejakLabel}: </span>
                    {T.jejak(T.tingkat[p.jejak.tingkat] ?? "", formatMs(p.jejak.ms, bahasa), formatBiaya(p.jejak.biaya, bahasa))}
                  </span>
                  {p.idPesan != null && (
                    <span className="obrolan__jempol">
                      {p.nilai ? (
                        <span role="status">{T.terimaUmpan}</span>
                      ) : (
                        <>
                          <button type="button" aria-label={T.jempolNaik} title={T.jempolNaik} onClick={() => beriJempol(p, 1)}>
                            <PiThumbsUpBold aria-hidden="true" />
                          </button>
                          <button type="button" aria-label={T.jempolTurun} title={T.jempolTurun} onClick={() => beriJempol(p, -1)}>
                            <PiThumbsDownBold aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </span>
                  )}
                </div>
              )}
            </div>
          ),
        )}
        {(sibuk || siapkan) && !data.pesan.at(-1)?.teks?.length && (
          <p className="obrolan__pesan obrolan__pesan--izubot obrolan__memuat" role="status">
            <span>{siapkan ? T.siapkan : T.memuat}</span>
            <span className="obrolan__titik" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </p>
        )}
        {data.tanyaKenal && !data.kenal && (
          <form className="obrolan__kenal" onSubmit={kirimKenal}>
            <p className="obrolan__kenal-judul">{T.kenal.judul}</p>
            <p className="obrolan__kenal-isi">{T.kenal.isi}</p>
            <label>
              <span>{T.kenal.nama}</span>
              <input name="nama" autoComplete="name" maxLength={80} />
            </label>
            <label>
              <span>{T.kenal.perusahaan}</span>
              <input name="perusahaan" autoComplete="organization" maxLength={80} />
            </label>
            <p className="obrolan__setuju">{T.kenal.setuju}</p>
            <div className="obrolan__baris">
              <button type="submit" className="obrolan__tombol obrolan__tombol--aksi">
                {T.kenal.kirim}
              </button>
              <button type="button" className="obrolan__tombol" onClick={() => ubah((d) => ({ ...d, tanyaKenal: false, kenal: { lewati: true } }))}>
                {T.kenal.nanti}
              </button>
            </div>
          </form>
        )}
        {data.kenal && !data.kenal.lewati && data.kenal.nama !== undefined && data.pesan.length > 0 && null}
      </div>

      <form
        className="obrolan__form"
        onSubmit={(e) => {
          e.preventDefault();
          kirim(isi);
        }}
      >
        <label className="sr-only" htmlFor="obrolan-kolom">
          {T.tempat}
        </label>
        <textarea
          id="obrolan-kolom"
          ref={kolom}
          rows={1}
          value={isi}
          maxLength={PANJANG_MAKS}
          placeholder={T.tempat}
          onChange={(e) => {
            setIsi(e.target.value);
            if (e.target.value.length === 1) onReaksi?.({ jenis: "mengetik" });
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              kirim(isi);
            }
          }}
        />
        <button type="submit" className="obrolan__kirim" aria-label={T.kirim} title={T.kirim} disabled={sibuk || siapkan || !isi.trim() || sisa <= 0} aria-busy={sibuk || siapkan}>
          <PiPaperPlaneRightBold aria-hidden="true" />
        </button>
      </form>
      <p className="obrolan__privasi">
        {T.privasi}
        {sisa <= 10 && <span className="obrolan__sisa"> {T.sisa(Math.max(0, sisa))}</span>}
      </p>
      <div ref={wadahTs} className="obrolan__ts" />
    </section>
  );
}
