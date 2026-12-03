// Seksi HTML cerita v5: satu babak satu <li class="bab bab--<id>">, jadi naskah kamera
// (components/stasiun/naskah.js) bisa menautkan anchornya. Markup dan kelas mengikuti CeritaKerja
// supaya gaya teks sama. Di mode Imersif DuniaV5 menambah kelas cerita-kerja--dunia: tiap babak
// setinggi --bobot layar dan teksnya menempel di atas lantai kantor 3D.
import { Link } from "@/i18n/navigation";
import { BABAK_V5, JUDUL_V5 } from "@/content/cerita-v5";
import KartuBabak from "./KartuBabak";
import ZoomGlobe from "./ZoomGlobe";
import "@/components/cerita/cerita.css";

// Tinggi babak dalam layar saat dunia tampil; ruang server dan kebiasaan sedikit lebih panjang
// karena bingkainya lebih lebar.
const BOBOT = { data: 1.5, kebiasaan: 1.5 };

export default function CeritaV5({ locale }) {
  const n = String(BABAK_V5.length).padStart(2, "0");
  return (
    <section id="cerita" className="cerita-kerja" aria-labelledby="cerita-v5-judul">
      <h2 id="cerita-v5-judul" className="sr-only">{JUDUL_V5.sub[locale]}</h2>
      <KartuBabak />
      <ol className="cerita-kerja__daftar" style={{ listStyle: "none", padding: 0 }}>
        {BABAK_V5.map((b, i) => (
          <li key={b.id} className={`bab bab--${b.id}`} aria-labelledby={`bab-${b.id}`} data-babak={b.id} style={{ "--bobot": BOBOT[b.id] ?? 1.3 }}>
            {/* Zona kosong untuk memutar globe (seret.js): di bawah teks, hanya aktif di mode imersif. */}
            {b.id === "penutup" && <div className="bab__seret" />}
            {b.id === "penutup" && <ZoomGlobe locale={locale} />}
            <div className="wadah bab__isi">
              <div className="bab__teks">
                {/* Kartu pembuka babak besar (Buat, Sambungkan, Jaga) di meja pertama tiap babak. */}
                {b.bab && (
                  <div className="bab__babak">
                    <p className="bab__babak-kata">{b.bab.kata[locale]}</p>
                    <p className="bab__babak-garis">{b.bab.garis[locale]}</p>
                  </div>
                )}
                <p className="mono bab__nomor">
                  {b.label[locale]} <span aria-hidden="true">{String(i + 1).padStart(2, "0")} / {n}</span>
                </p>
                <h3 id={`bab-${b.id}`} className="bab__judul">{b.judul[locale]}</h3>
                <p className="bab__teks-isi">{b.isi[locale]}</p>
                {b.bisa && <p className="mono bab__bisa">{locale === "en" ? "Can also be built" : "Bisa dibuat juga"}: {b.bisa[locale]}</p>}
                {b.segera && <p className="mono bab__bisa">{locale === "en" ? "Coming soon" : "Segera"}: {b.segera[locale]}</p>}
                {b.bukti && (
                  <p className="bab__bukti">
                    <Link href={`/proyek/${b.bukti}`}>{locale === "en" ? "See the project" : "Lihat proyeknya"}</Link>
                  </p>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
