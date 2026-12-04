import createNextIntlPlugin from "next-intl/plugin";
import { withPayload } from "@payloadcms/next/withPayload";
import { aturanZona } from "./content/lab.js";
import { aturanBank } from "./content/bank.js";

const withNextIntl = createNextIntlPlugin("./i18n/request.js");

// Bahasa yang dipangkas (ADR 0002) dialihkan permanen supaya tautan lama tetap hidup.
const LOKAL_LAMA = ["de", "ja", "nl"];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Hanya build untuk ayam-pod (deploy/situs, ADR 0063); build Vercel tidak berubah.
  ...(process.env.SITUS_MANDIRI ? { output: "standalone" } : {}),
  async redirects() {
    return [
      ...LOKAL_LAMA.flatMap((l) => [
        { source: `/${l}`, destination: "/en", permanent: true },
        { source: `/${l}/:path*`, destination: "/en/:path*", permanent: true },
      ]),
      ...aturanZona().redirects,
    ];
  },
  // Halaman eksperimen System Design Lab disajikan zona Vercel milik repo masing-masing (ADR 0027),
  // katalog bank gerak oleh zona repo privat bank-gerak (ADR 0028).
  async rewrites() {
    return [...aturanZona().rewrites, ...aturanBank().rewrites];
  },
};

// CMS di /admin (ADR 0026).
export default withPayload(withNextIntl(nextConfig));
