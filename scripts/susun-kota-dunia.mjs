// Menyusun daftar kota kecil di sekitar tiap hub globe (components/stasiun/kotaDunia.js) dari Natural Earth
// "populated places simple" 10m (domain publik). Daftar mentahnya 4,9 MB dan tidak disimpan di repo; hanya
// koordinat dan peringkat yang dipertahankan.
//
//   node scripts/susun-kota-dunia.mjs <ne_10m_populated_places_simple.geojson>
//
// Pilihan: semua ibu kota negara dulu (negara kecil seperti Maladewa, Malta, Fiji ikut), lalu kota terbesar
// yang berjarak minimal JARAK_LUAS dari yang sudah terpilih sampai JUMLAH tercapai. Kota yang berjarak kurang
// dari JARAK_HUB dari hub dibuang karena sudah diwakili hubnya. Hasil deterministik.
import { readFileSync, writeFileSync } from "node:fs";
import { KOTA_DUNIA } from "../components/stasiun/jaringan.js";
import { jarakKm } from "../components/stasiun/jaringan.js";

const JUMLAH = 420;
const JARAK_HUB = 150;
const JARAK_IBU_KOTA = 80;
const JARAK_LUAS = 300;

const sumber = process.argv[2];
if (!sumber) throw new Error("pakai: node scripts/susun-kota-dunia.mjs <ne_10m_populated_places_simple.geojson>");
const tempat = JSON.parse(readFileSync(sumber, "utf8")).features.map((f) => ({
  lon: f.properties.longitude,
  lat: f.properties.latitude,
  pop: f.properties.pop_max,
  ibu: f.properties.adm0cap === 1,
}));

const hub = Object.values(KOTA_DUNIA);
const terpilih = [];
const dekat = (p, daftar, km) => daftar.some((q) => jarakKm([p.lon, p.lat], [q.lon ?? q[0], q.lat ?? q[1]]) < km);
const coba = (p, peringkat, km) => {
  if (dekat(p, hub, JARAK_HUB) || dekat(p, terpilih, km)) return;
  terpilih.push({ lon: p.lon, lat: p.lat, peringkat });
};
for (const p of tempat.filter((t) => t.ibu).sort((a, b) => b.pop - a.pop)) coba(p, 2, JARAK_IBU_KOTA);
for (const p of tempat.filter((t) => !t.ibu).sort((a, b) => b.pop - a.pop)) {
  if (terpilih.length >= JUMLAH) break;
  coba(p, 3, JARAK_LUAS);
}

const bulat = (x) => Math.round(x * 10) / 10;
const baris = [];
for (let i = 0; i < terpilih.length; i += 6) {
  baris.push("  " + terpilih.slice(i, i + 6).map((k) => `${bulat(k.lon)}, ${bulat(k.lat)}, ${k.peringkat}`).join(",  ") + ",");
}
const kepala = `// Kota kecil di sekitar hub globe: bujur, lintang, peringkat (2 ibu kota negara, 3 kota besar lain), ${terpilih.length} kota.
// Dihasilkan scripts/susun-kota-dunia.mjs dari Natural Earth populated places 10m (domain publik, naturalearthdata.com).
// Koordinat dibulatkan 0,1 derajat (sekitar 11 km), cukup untuk titik di globe. Jangan disunting tangan.
export const KOTA_KECIL = [
`;
writeFileSync(new URL("../components/stasiun/kotaDunia.js", import.meta.url), kepala + baris.join("\n") + "\n];\n");
console.log(`${terpilih.length} kota (${terpilih.filter((k) => k.peringkat === 2).length} ibu kota)`);
