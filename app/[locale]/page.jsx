// Beranda: cerita v5, naskah v3 "dari satu orang sampai satu perusahaan" (ADR 0039, 0026). Teks babak tetap HTML hasil server; dunia 3D
// (DuniaV5) di belakangnya hanya di mode Imersif. Mode Ringan memakai susunan sendiri (Ringan, arah B
// "Work index"); html[data-mode] memilih salah satunya lewat CSS. Versi rak CD sebelumnya ada di /arsip/cd.
import { setRequestLocale } from "next-intl/server";
import { PiArrowRightBold, PiVinylRecordBold } from "react-icons/pi";
import { Link } from "@/i18n/navigation";
import Gerbang from "@/components/gerbang/Gerbang";
import Contact from "@/components/contact/Contact";
import Klien from "@/components/klien/Klien";
import Ringan from "@/components/ringan/Ringan";
import CeritaV5 from "@/components/stasiun/CeritaV5";
import DuniaV5 from "@/components/stasiun/DuniaV5";
import JagaHash from "@/components/gulir/JagaHash";
import ModulLab from "@/components/stasiun/ModulLab";
import { ambilIsi } from "@/lib/isi/ambil";
import { JUDUL_V5 } from "@/content/cerita-v5";

const ARSIP = {
  label: { id: "Versi lama", en: "Previous version" },
  judul: { id: "Rak CD", en: "The CD rack" },
  sub: { id: "Toko musik 3D, sepuluh bab, tiga belas album di rak.", en: "A 3D record shop, ten chapters, thirteen albums on the rack." },
};
const L = (x, locale) => x[locale] ?? x.en;

export default async function Beranda({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { situs, proyek, klien } = await ambilIsi();

  return (
    <>
      <DuniaV5 />
      <JagaHash />
      <Ringan locale={locale} proyek={proyek} klien={klien} situs={situs} />
      <div className="hanya-imersif">
        <Gerbang cv={situs.cv} proyek="#modul-lab" judul={{ b: JUDUL_V5.judul[locale], sorot: JUDUL_V5.sorot[locale], sub: JUDUL_V5.sub[locale] }} />
        <CeritaV5 locale={locale} />
        <ModulLab locale={locale} />
        <Klien />
        <Contact />
      </div>
      <div className="wadah arsip-cd">
        <Link href="/arsip/cd" className="arsip-cd__kartu">
          <img src="/assets/cerita/rilis.webp" alt="" width={1376} height={774} loading="lazy" decoding="async" className="arsip-cd__gambar" />
          <span className="arsip-cd__teks">
            <span className="mono arsip-cd__label">
              <PiVinylRecordBold aria-hidden="true" /> {L(ARSIP.label, locale)}
            </span>
            <span className="arsip-cd__judul">{L(ARSIP.judul, locale)}</span>
            <span className="arsip-cd__sub">{L(ARSIP.sub, locale)}</span>
          </span>
          <PiArrowRightBold aria-hidden="true" className="arsip-cd__panah" />
        </Link>
      </div>
    </>
  );
}
