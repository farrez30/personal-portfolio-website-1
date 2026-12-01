// Ukur serah terima antarskala (kota ke peta, peta ke globe) per bingkai 60 fps, per lapis tahap:
// laju zoom (dekade jejak bingkai per detik), apakah jejaknya pernah mengecil, titik fokus di layar,
// dan saat silang perbandingan besar tampak inti kota dan titik Jakarta (kota ke peta) atau jarak
// titik Jakarta di kedua lapis (peta ke globe). Angka sebelum dan sesudah ADR 0037.
//   node scripts/ukur-skala.mjs [--naskah components/stasiun/<salinan naskah lama>.js]
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { ukurSerah, BINGKAI_UKUR } from "../tests/ukur-skala-alat.mjs";

const arg = process.argv.slice(2);
const N = arg.includes("--naskah") ? await import(pathToFileURL(resolve(arg[arg.indexOf("--naskah") + 1])).href) : await import("../components/stasiun/naskah.js");
for (const id of ["ramai", "langkah-kecil"]) {
  const i = N.ANCHOR_V5.findIndex((a) => a.id === id);
  for (const b of BINGKAI_UKUR) {
    const u = ukurSerah(i, b, N);
    const lapis = Object.entries(u.lapis)
      .map(([t, l]) => `${t}: laju ${l.lajuMin.toFixed(2)} sampai ${l.lajuMaks.toFixed(2)} dek/s, lonjakan ${l.lonjakan.toFixed(2)} dek/s antarbingkai, mengecil ${l.mengecil}, fokus terjauh ${l.fokusMaks.toFixed(3)} NDC`)
      .join("\n    ");
    const tambah = [u.rasioSilang && `besar inti kota per titik Jakarta di silang ${u.rasioSilang.map((x) => x.toFixed(2)).join(" sampai ")}`, u.geserSilang != null && `kota peta di kedua lapis terpisah paling jauh ${u.geserSilang.toFixed(3)} NDC`].filter(Boolean);
    console.log(`${u.jenis} ${b[0]}: ${u.detik} s, ${u.dekade.toFixed(2)} dekade, silang ${u.silangDetik.toFixed(2)} s${tambah.length ? ", " + tambah.join(", ") : ""}\n    ${lapis}`);
  }
}
