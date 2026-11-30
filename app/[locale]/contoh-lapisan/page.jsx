// Contoh komponen set stiker (ADR 0029). Bukan bagian cerita situs: tidak diindeks.
import ContohLapisan from "../../../components/lapisan/ContohLapisan";

export const metadata = { title: "Layer set example", robots: { index: false, follow: false } };

export default function Halaman() {
  return <ContohLapisan />;
}
