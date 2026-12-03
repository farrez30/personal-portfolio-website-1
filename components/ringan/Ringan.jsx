// Beranda mode Ringan, arah B "Work index" (content/ringan.js): layar pertama menjawab siapa, kerja
// apa, bukti, dan kontak; lalu satu baris per proyek dengan ilustrasi yang muncul di samping kursor
// (thumbnail kecil di HP), klien, dan ajakan penutup. Mode Imersif menyembunyikan seksi ini lewat
// html[data-mode] (lihat ringan.css), jadi HTML-nya tetap dari server dan tampil tanpa JS.
import { Link } from "@/i18n/navigation";
import { JUDUL_V5 } from "@/content/cerita-v5";
import { RINGAN, JENIS_PROYEK } from "@/content/ringan";
import { susunProyek, namaKlien, tahunPendek } from "./susun";
import SalinEmail from "./SalinEmail";
import RinganHidup from "./RinganHidup";
import "./ringan.css";

const PERAN = { id: "Implementation, business analysis, dan delivery. Jakarta.", en: "Implementation, business analysis, and delivery. Jakarta." };

export default function Ringan({ locale, proyek, klien, situs }) {
  const L = (x) => x?.[locale] ?? x?.en ?? "";
  const daftar = susunProyek(proyek);
  const nama = namaKlien(klien);
  const surel = <SalinEmail email={situs.email} label={L(RINGAN.salinLabel)} tersalin={L(RINGAN.salin)} />;

  return (
    <div className="ringan">
      <section className="ringan-pahlawan wadah">
        <p className="mono ringan-peran">{L(PERAN)}</p>
        <h1 id="ringan-judul" className="ringan-judul">{L(JUDUL_V5.judul)}</h1>
        <p className="ringan-bukti">{L(RINGAN.bukti)}</p>
        <div className="ringan-aksi">
          <a href="#kerja" className="tombol tombol--utama">{L(RINGAN.lihatKerja)}</a>
          {surel}
        </div>
      </section>

      <section id="kerja" className="ringan-kerja wadah" aria-labelledby="ringan-kerja-judul">
        <div className="ringan-kerja__kepala mono" data-muncul>
          <h2 id="ringan-kerja-judul">{L(RINGAN.kerja)}</h2>
          <span aria-hidden="true">{L(RINGAN.jenis)}</span>
          <span aria-hidden="true">{L(RINGAN.tahun)}</span>
        </div>
        <ul className="ringan-kerja__daftar">
          {daftar.map((p, i) => (
            <li key={p.slug} data-muncul style={{ "--i": i % 6 }}>
              <Link href={`/proyek/${p.slug}`} className="ringan-baris" data-gambar={p.ilustrasi ?? undefined}>
                {p.ilustrasi && <img className="ringan-baris__gambar" src={p.ilustrasi} alt="" width="64" height="64" loading="lazy" decoding="async" />}
                <span className="ringan-baris__judul">{L(p.judul)}</span>
                <span className="ringan-baris__jenis mono">{L(JENIS_PROYEK[p.slug])}</span>
                <span className="ringan-baris__tahun mono">{tahunPendek(p.periode)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {nama.length > 0 && (
        <section className="ringan-klien wadah" aria-labelledby="ringan-klien-judul">
          <h2 id="ringan-klien-judul" className="mono ringan-label" data-muncul>{L(RINGAN.dipakai)}</h2>
          <ul className="ringan-klien__daftar" data-muncul style={{ "--i": 1 }}>
            {nama.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>
      )}

      <section id="kontak-ringan" className="ringan-penutup wadah" aria-labelledby="ringan-penutup-judul">
        <h2 id="ringan-penutup-judul" className="ringan-penutup__judul" data-muncul>{L(RINGAN.penutup)}</h2>
        <div className="ringan-aksi" data-muncul style={{ "--i": 1 }}>
          <a href={`https://wa.me/${situs.whatsapp}`} className="tombol tombol--utama" target="_blank" rel="noopener noreferrer">{L(RINGAN.wa)}</a>
          {surel}
          <a className="mono ringan-tautan" href={situs.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
          <a className="mono ringan-tautan" href={situs.github} target="_blank" rel="noopener noreferrer">GitHub</a>
          <a className="mono ringan-tautan" href={situs.cv} download>CV</a>
        </div>
      </section>
      <RinganHidup />
    </div>
  );
}
