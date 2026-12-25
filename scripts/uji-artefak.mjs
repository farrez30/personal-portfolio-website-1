// Uji piksel artefak grafis dunia (sungai, jembatan, garis tinta) di Chrome headless.
//   node scripts/uji-artefak.mjs <url /en> [lebarxtinggi] --keluar <folder> [--gpu] [--rusak-lama] [--tanpa-aa]
// Memotret kanal kampus (dari atas, hero) dan sungai kota dari kamera bebas, lalu mengukur lewat scripts/lib/piksel.mjs:
//   - noda di dalam air: bintik tinta hitam dan garis atau celah terang yang menyembul di air harus 0
//     (dulu: sudut kotak yang diputar per segmen dan ruas pita tanpa sambungan miter);
//   - kehalusan garis tinta: nisbah piksel peralihan terhadap piksel tinta dengan sub-piksel nyala harus
//     setidaknya 1,3 kali nisbah dengan sub-piksel mati (aa = 0), yaitu garisnya berbatas halus, bukan tangga.
// --rusak-lama memasang kembali konstruksi kanal lama (kotak air 2 m yang diputar) dan --tanpa-aa mematikan sub-piksel
// untuk kedua pengukuran: skrip harus gagal (kode keluar 1), membuktikan tes ini tidak buta.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { luncurkan, tidur } from "./lib/cdp.mjs";
import { adalahAir, nodaDalamAir, peralihanTinta, bintikDekatAir, lum } from "./lib/piksel.mjs";

const arg = process.argv.slice(2);
const nilai = (k, b) => (arg.includes(k) ? arg[arg.indexOf(k) + 1] : b);
const url = arg[0];
const [W, H] = (arg[1]?.includes("x") ? arg[1] : "1192x760").split("x").map(Number);
const keluar = resolve(nilai("--keluar", "uji-artefak"));
const rusakLama = arg.includes("--rusak-lama");
const tanpaAa = arg.includes("--tanpa-aa");
mkdirSync(keluar, { recursive: true });

const c = await luncurkan({ W, H, dpr: 1, gpu: arg.includes("--gpu") });
let titik;
try {
  titik = await c.buka(url);
} catch (e) {
  console.log(String(e.message));
  process.exit(2);
}
// opasitas kanvas dunia berubah lewat transisi CSS 0,4 detik: dimatikan supaya potret tidak jatuh di tengahnya
await c.js(`(() => { const s = document.createElement("style"); s.textContent = ".stasiun { transition: none !important; }"; document.head.append(s); return true; })()`);
await tidur(2500);
// Dunia selesai dimuat dulu (isi, gedung bake, kota): potret di tengah pemuatan tidak sebanding, bahkan hitam.
for (let i = 0; i < 600 && !(await c.js(`!!window.__stasiunUji.info().panas.selesai?.lab`)); i++) await tidur(500);

// Cahaya netral, angkanya cahaya siang sebelum ADR 0069 (senja): ambang warna di piksel.mjs dibuat untuk siang. Senja membuat air sungai kota ungu
// dan garis tintanya setengah kuat, jadi alatnya buta. Yang diuji geometri air dan tepi garis, bukan warnanya.
const netralkan = () =>
  c.js(`(() => { const u = window.__stasiunUji; u.netral(); u.scene.traverse((o) => {
    if (o.isHemisphereLight) { o.color.set(0xffffff); o.groundColor.set(0xe6dccb); o.intensity = 1; }
    else if (o.isDirectionalLight) { o.color.set(0xffffff); o.intensity = 1.3; }
    else if (o.isPointLight) o.intensity = 0;
  }); return true; })()`);

// Analisis di halaman: gambar PNG diterjemahkan oleh peramban, fungsi piksel.mjs disalin apa adanya.
const FN = `const lum = ${lum}; const adalahAir = ${adalahAir}; const nodaDalamAir = ${nodaDalamAir}; const peralihanTinta = ${peralihanTinta}; const bintikDekatAir = ${bintikDekatAir};`;
const analisis = (png) =>
  c.js(`(async () => { ${FN}
    const bmp = await createImageBitmap(await (await fetch("data:image/png;base64,${png.toString("base64")}")).blob());
    const k = new OffscreenCanvas(bmp.width, bmp.height), x = k.getContext("2d", { willReadFrequently: true });
    x.drawImage(bmp, 0, 0);
    const img = x.getImageData(0, 0, bmp.width, bmp.height);
    return { noda: nodaDalamAir(img), tinta: peralihanTinta(img), bintik: bintikDekatAir(img) };
  })()`);

let T = 6e7;
const bingkai = async (pos, lihat, far) => {
  await c.js(`(() => { const u = window.__stasiunUji; u.paksa({ posisi: ${JSON.stringify(pos)}, lihat: ${JSON.stringify(lihat)} }); if (${far ?? 0}) { u.camera.far = ${far}; u.camera.updateProjectionMatrix(); } return true; })()`);
  T += 1e5;
  await c.js(`window.__stasiunUji.waktu(${T}); true`);
  await tidur(300);
  await c.js(`window.__stasiunUji.waktu(${T + 50}); true`);
};
const potret = async (nama, aa) => {
  await netralkan();
  await c.js(`window.__stasiunUji.layar.aa.value = ${aa}; window.__stasiunUji.waktu(${(T += 50)}); true`);
  const png = await c.potret(join(keluar, `${nama}${aa ? "" : "-tanpa-aa"}.png`));
  return analisis(png);
};

// Kanal lama dipasang kembali di dalam halaman: kotak air 2 m yang diputar mengikuti kelokan, dengan bahan tak berbayang.
const pasangKanalLama = () =>
  c.js(`(() => {
    const u = window.__stasiunUji, T = u.THREE;
    const kz = (x) => -11 + 0.9 * Math.sin(x / 6);
    const g = new T.Group();
    for (let x = -26; x < 51 - 0.01; x += 2) {
      const [za, zb] = [kz(x), kz(Math.min(51, x + 2))];
      const m = new T.Mesh(new T.BoxGeometry(Math.hypot(2, zb - za) + 0.05, 0.05, 3.6), new T.MeshBasicMaterial({ color: 0x9cc7e6 }));
      m.position.set(x + 1, 0.06, (za + zb) / 2);
      m.rotation.y = -Math.atan2(zb - za, 2);
      g.add(m);
    }
    g.name = "kanal-lama";
    u.scene.add(g);
    return true;
  })()`);

// Benda kecil yang sah di tepi air (perahu, lampu kanal, pejalan) menyumbang beberapa komponen tinta kecil; kanal lama
// (kotak yang diputar) menambahkan puluhan.
const BATAS_BINTIK = Number(nilai("--batas-bintik", 8));
const hasil = { layar: `${W}x${H}`, rusakLama, tanpaAa, tampilan: {}, gagal: [] };
// 1. Kanal kampus dari atas (kamera bebas di babak gerbang)
if (rusakLama) await pasangKanalLama();
await bingkai([12, 45, -2], [12, 0, -11]);
const aaNyala = tanpaAa ? 0 : 1;
hasil.tampilan.kanalAtas = await potret("kanal-atas", aaNyala);
hasil.tampilan.kanalAtasMati = await potret("kanal-atas", 0);
await bingkai([-10, 3.5, -10], [30, 0, -11]);
hasil.tampilan.kanalSejajar = await potret("kanal-sejajar", aaNyala);
// 2. Sungai kota: pindah ke babak kota (anchor 7), kamera bebas di atas sungai
await c.js(`window.__stasiunUji.paksa(null); scrollTo(0, ${Math.max(0, titik[7].y - H / 2 + 40)}); dispatchEvent(new Event("scroll")); true`);
for (let n = 0; n < 120 && (await c.js(`window.__stasiunUji.waktu(null).blend`)); n++) await tidur(500);
await tidur(2000);
await bingkai([100, 45, 20], [132, 0, 70], 900);
hasil.tampilan.sungaiKota = await potret("sungai-kota", aaNyala);

// Penilaian
for (const [nama, t] of Object.entries(hasil.tampilan)) {
  if (nama.endsWith("Mati")) continue;
  if (t.noda.air < 2000) hasil.gagal.push(`${nama}: air tidak tampak (${t.noda.air} piksel), pandangan salah`);
  if (t.noda.gelap > 0) hasil.gagal.push(`${nama}: ${t.noda.gelap} bintik tinta di dalam air`);
  if (t.noda.terang > 0) hasil.gagal.push(`${nama}: ${t.noda.terang} piksel garis atau celah terang di dalam air`);
  if (t.bintik.bintik > BATAS_BINTIK) hasil.gagal.push(`${nama}: ${t.bintik.bintik} bintik tinta kecil di tepi air (dasar benda sah: sampai ${BATAS_BINTIK})`);
}
const [hidup, mati] = [hasil.tampilan.kanalAtas.tinta, hasil.tampilan.kanalAtasMati.tinta];
hasil.garisHalus = { nisbahNyala: +hidup.nisbah.toFixed(3), nisbahMati: +mati.nisbah.toFixed(3), lipat: +(hidup.nisbah / Math.max(1e-6, mati.nisbah)).toFixed(2) };
if (hasil.garisHalus.lipat < 1.3) hasil.gagal.push(`garis tinta tidak lebih halus dengan sub-piksel (${hasil.garisHalus.lipat}x, minimal 1,3x)`);
hasil.galat = c.galat.slice(0, 5);
writeFileSync(join(keluar, "artefak.json"), JSON.stringify(hasil, null, 1));
console.log(JSON.stringify(hasil, null, 1));
c.tutup();
process.exit(hasil.gagal.length ? 1 : 0);
