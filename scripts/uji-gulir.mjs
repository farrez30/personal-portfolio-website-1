// Uji gulir dunia cerita v5: gulir dengan banyak cara, rekam tiap bingkai, lalu deteksi hal yang aneh.
//   node scripts/uji-gulir.mjs <url /en> <lebarxtinggi> --keluar <folder> [opsi]
//
// Dua mesin:
//  - jam beku (bawaan): gulir disimulasikan, jam dunia dibekukan dan dimajukan satu langkah per bingkai (50 sampai
//    150 ms), jadi hasilnya sama tiap kali dan tidak bergantung kecepatan mesin. Deteksi: bingkai kosong, kilatan,
//    kamera melompat atau berguling, tahap berganti tanpa silang, babak salah, benda hilang, tirai pembuka.
//  - `--nyata`: input sungguhan lewat CDP (roda, tombol End/Home) dan jam nyata, untuk jalur gulir halus Chrome,
//    kartu teks yang saling menimpa (transisi CSS jalan di jam nyata), macet (bingkai > 250 ms), dan dunia yang memudar.
//    Pakai --gpu supaya waktu bingkainya berarti.
// Opsi: --hanya a,b (skenario), --foto (lembar kontak kontak.html per skenario, tiap --tiap langkah), --kanvas (foto
//   dunia saja), --gpu, --dpr n, --rusak <jenis> (sengaja merusak untuk menguji detektor), --uji-alat (jalankan semua
//   jenis rusak dan pastikan tiap satu terdeteksi), --daftar (cetak skenario), --dari y --ke y --ms n [--langkah n]
//   (gulir lurus antara dua posisi, untuk menyelidiki satu temuan).
// Hasil: <keluar>/gulir.json. Kode keluar 1 bila ada temuan (atau detektor buta pada --uji-alat), 2 bila dunia tak siap.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { luncurkan, tidur } from "./lib/cdp.mjs";
import { deteksi, bandingkanRujukan, ringkas } from "./lib/detektor.mjs";
import { SKENARIO_BEKU, SKENARIO_NYATA, RUSAK, jalur } from "./lib/skenario-gulir.mjs";

const arg = process.argv.slice(2);
const nilai = (k, b) => (arg.includes(k) ? arg[arg.indexOf(k) + 1] : b);
const ada = (k) => arg.includes(k);
const nyata = ada("--nyata");
if (ada("--daftar")) {
  console.log(JSON.stringify({ beku: Object.keys(SKENARIO_BEKU), nyata: Object.keys(SKENARIO_NYATA), rusak: Object.keys(RUSAK) }, null, 1));
  process.exit(0);
}
const url = arg[0];
const [W, H] = (arg[1] ?? "1192x760").split("x").map(Number);
const keluar = resolve(nilai("--keluar", "uji-gulir"));
const foto = ada("--foto");
const tiap = Number(nilai("--tiap", 2));
const hanya = nilai("--hanya", "") ? nilai("--hanya", "").split(",") : null;
const jenisRusak = nilai("--rusak", "");
mkdirSync(keluar, { recursive: true });

const c = await luncurkan({ W, H, dpr: Number(nilai("--dpr", W < 768 ? 2 : 1)), gpu: ada("--gpu") });
let titik;
try {
  titik = await c.buka(url);
} catch (e) {
  console.log(String(e.message));
  process.exit(2);
}
const N = titik.length;
const log = (...a) => ada("--verbose") && console.log(new Date().toISOString().slice(11, 19), ...a);
log("siap", N, "anchor");
const yMaks = await c.js(`document.documentElement.scrollHeight - innerHeight`);
const yAnchor = (i) => Math.max(0, titik[i].y - H / 2 + 40);
// Sama dengan anchorAktif (components/dunia/naskah.js): anchor terakhir yang seksinya melewati garis tengah layar.
const harap = (y) => {
  let i = 0;
  for (let j = 0; j < N; j++) if (titik[j].y <= y + H / 2) i = j;
  return titik[i].nama;
};
const ctx = { H, N, yMaks, yAnchor, titik };

// ---- Pemantau di halaman: potret kecil kanvas dunia di tiap render ke layar -----------------------------------
await c.js(`(() => {
  const u = window.__stasiunUji, r = u.renderer;
  const s = document.createElement("style");
  s.textContent = ".stasiun { transition: none !important; }";
  document.head.append(s);
  const kv = document.createElement("canvas"); kv.width = 16; kv.height = 10;
  const cx = kv.getContext("2d", { willReadFrequently: true });
  const S = (window.__uji = { f: [], rekam: false, thumb: { gb: new Array(160).fill(0), lum: 0, sd: 0 }, rusak: null, loaf: 0, loafs: [] });
  // Bingkai animasi panjang (Long Animation Frame) sejak bingkai terekam sebelumnya: jeda antar render karena dunia diam
  // (tidak digambar ulang) bukan macet; macet sungguhan selalu meninggalkan bingkai animasi yang panjang.
  try { new PerformanceObserver((d) => { for (const e of d.getEntries()) { S.loaf = Math.max(S.loaf, e.duration); if (S.rekam) S.loafs.push([e.startTime, e.duration]); } }).observe({ type: "long-animation-frame" }); S.adaLoaf = true; } catch { S.adaLoaf = false; }
  const bingkai = (t, x) => {
    x = x || u.keadaan();
    u.camera.updateMatrixWorld(true);
    const e = u.camera.matrixWorld.elements, d = new u.THREE.Vector3();
    u.camera.getWorldDirection(d);
    const st = document.querySelector(".stasiun"), tirai = document.querySelector(".pembuka-tirai");
    const kartu = [...document.querySelectorAll(".bab[data-kartu] .bab__teks")].map((el, i) => {
      const o = +getComputedStyle(el).opacity;
      if (!(o > 0.05)) return null;
      const b = el.getBoundingClientRect();
      return [i, +o.toFixed(2), Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)];
    }).filter(Boolean);
    return { t: Math.round(t), y: Math.round(scrollY), a: st.dataset.anchor, tahap: x.tahap, silang: +x.silang || 0, blend: x.blend ? 1 : 0,
      p: u.camera.position.toArray(), l: x.lihat, dir: d.toArray(), roll: Math.asin(Math.max(-1, Math.min(1, e[1]))) * 57.2958,
      tri: r.info.render.triangles, prog: r.info.programs?.length ?? null, tex: r.info.memory.textures, geo: r.info.memory.geometries, kosong: st.hasAttribute("data-kosong"), lewat: st.hasAttribute("data-lewat"), op: +getComputedStyle(st).opacity,
      lum: S.thumb.lum, sd: S.thumb.sd, gb: S.thumb.gb, kartu, pembuka: !!tirai && +getComputedStyle(tirai).opacity > 0.1,
      loaf: S.adaLoaf ? Math.round((() => { const l = S.loaf; S.loaf = 0; return l; })()) : null };
  };
  const asli = r.render.bind(r);
  r.render = (sc, cam) => {
    asli(sc, cam);
    if (r.getRenderTarget() !== null) return;
    // render ke layar (quad tinta): ukur potret 16x10 selagi penyangga gambar masih sah
    if (S.rusak === "kosong") { r.setClearColor(0x000000); r.clear(); }
    if (S.rusak === "kilat") { r.setClearColor(0xffffff); r.clear(); }
    if (S.rusak === "macet") { const t = performance.now(); while (performance.now() - t < 400); S.rusak = null; }
    cx.drawImage(r.domElement, 0, 0, 16, 10);
    const px = cx.getImageData(0, 0, 16, 10).data, gb = [];
    let jum = 0;
    for (let i = 0; i < 160; i++) { const l = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]; gb.push(Math.round(l)); jum += l; }
    const lum = jum / 160;
    S.thumb = { gb, lum, sd: Math.sqrt(gb.reduce((a, v) => a + (v - lum) ** 2, 0) / 160) };
    if (S.rekam) S.f.push(bingkai(performance.now()));
  };
  // satu langkah jam beku: gulir ke y, majukan jam ke T, kembalikan bingkai berlabel waktu tj
  S.langkah = (T, y, tj) => {
    scrollTo(0, y); dispatchEvent(new Event("scroll"));
    // dunia diam tidak digambar ulang: selama ada yang dirusak, paksa gambar tiap langkah supaya kerusakannya sampai ke layar
    if (S.rusak && S.rusak !== "lompat") u.paksa(null);
    const x = u.waktu(T);
    // kamera menggulingkan diri (menguji detektor roll): arah atas tiap bingkai dihitung ulang oleh dunia, jadi diputar sesudah render
    if (S.rusak === "roll") u.camera.rotateZ(0.2);
    return bingkai(tj, x);
  };
  S.ambil = (t) => bingkai(t);
  // sengaja merusak (menguji detektor)
  S.pasang = (jenis) => {
    S.rusak = jenis;
    if (jenis === "lompat") u.paksa({ posisi: [400, 300, 400], lihat: [0, 0, 0] });
    if (jenis === "roll") u.camera.up.set(0.35, 1, 0).normalize();
    if (jenis === "kartu") [...document.querySelectorAll(".bab__teks")].slice(0, 2).forEach((el) => (el.style.cssText = "position:fixed;left:50px;top:80px;width:420px;height:220px;opacity:1;visibility:visible"));
    if (jenis === "tirai") { const d = document.createElement("div"); d.className = "pembuka-tirai"; d.style.cssText = "position:fixed;inset:0;background:#fff;opacity:1;z-index:9"; document.body.append(d); }
    if (jenis === "benda") u.scene.traverse((o) => { if (o.isMesh && o.name !== "") o.visible = false; });
    if (jenis === "babak") document.querySelector(".stasiun").dataset.anchor = "penutup";
  };
  S.cabut = () => {
    S.rusak = null; u.paksa(null); u.camera.up.set(0, 1, 0);
    document.querySelectorAll(".pembuka-tirai[style]").forEach((d) => d.remove());
    document.querySelectorAll(".bab__teks").forEach((el) => el.removeAttribute("style"));
    u.scene.traverse((o) => { if (o.isMesh) o.visible = true; });
  };
  return true;
})()`);

// ---- Pembantu ---------------------------------------------------------------------------------------------------
let T0 = 5e7;
const keBawah = (y) => c.js(`scrollTo(0, ${y}); dispatchEvent(new Event("scroll")); true`);
const tunggu = async (fn, ms = 20000) => {
  for (let t = 0; t < ms; t += 250) {
    if (await fn()) return true;
    await tidur(250);
  }
  return false;
};
// Rujukan: bingkai diam di anchor i sesudah digulir langsung dan dibiarkan menetap (kamera sudah selesai berpindah).
// Rujukan diambil di posisi gulir yang sama dengan bingkai akhir (y), bukan di awal babak: modul lab dan babak lain yang
// kameranya ikut gulir di dalam babak berbeda antara awal dan ujung babak, jadi rujukan di awal babak membuat bingkai akhir
// yang benar terbaca "kamera tersangkut" dan "gambar beda" (16 Des 2026).
const rujukan = {};
const rujukanDi = async (nama, y) => {
  const kunci = `${nama}@${y}`;
  if (rujukan[kunci]) return rujukan[kunci];
  await keBawah(y);
  let f;
  if (nyata) {
    await tidur(3500);
    await tunggu(async () => !(await c.js(`window.__stasiunUji.keadaan().blend`)), 30000);
    await tidur(1200);
    f = await c.js(`window.__uji.ambil(0)`);
  } else {
    T0 += 1e6;
    for (let k = 0; k < 120; k++) {
      f = await c.js(`window.__uji.langkah(${T0 + k * 200}, ${y}, ${k * 200})`);
      if (k > 3 && !f.blend) break;
    }
    await c.js(`window.__stasiunUji.waktu(null); true`);
  }
  return (rujukan[kunci] = f);
};
const potret = async (map, t) => {
  const berkas = `t${String(Math.round(t)).padStart(6, "0")}.jpg`;
  await c.potret(join(map, berkas), { format: "jpeg", kanvasSaja: ada("--kanvas"), kualitas: 60 });
  return berkas;
};
const kontak = (map, judul, bingkai, temuan, fotoMap) => {
  const salah = new Set(temuan.map((x) => x.t));
  const sel = bingkai
    .filter((b) => fotoMap.has(b.t))
    .map((b) => `<figure${salah.has(b.t) ? ' class="x"' : ""}><img src="${fotoMap.get(b.t)}"><figcaption>${(b.t / 1000).toFixed(2)} s, y ${b.y}, ${b.a}${b.blend ? ", blend" : ""}${salah.has(b.t) ? ", " + temuan.filter((x) => x.t === b.t).map((x) => x.jenis).join("+") : ""}</figcaption></figure>`)
    .join("");
  writeFileSync(join(map, "kontak.html"), `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#222;font:13px system-ui;color:#eee}h1{font-size:15px;margin:8px}main{display:grid;grid-template-columns:repeat(${W < 768 ? 8 : 5},1fr);gap:3px;padding:3px}figure{margin:0}.x{outline:3px solid #f33}img{width:100%;display:block}figcaption{padding:2px 4px}</style><h1>${judul} ${W}x${H}</h1><main>${sel}</main>`);
};

// ---- Satu skenario ----------------------------------------------------------------------------------------------
async function jalankanBeku(nama, def, rusakDi) {
  const { langkah = 50 } = def;
  log("mulai", nama);
  const rencana = def.rencana(ctx);
  const akhirMs = rencana.akhir;
  await c.js(`window.__uji.cabut(); true`);
  // menetap di posisi awal dengan jam beku (tidak menunggu jam nyata: kamera selesai berpindah dalam beberapa langkah)
  T0 += 1e6;
  for (let k = 0; k < 80; k++) {
    const f = await c.js(`window.__uji.langkah(${T0 + k * 250}, ${rencana.y(0)}, 0)`);
    if (k > 2 && !f.blend) break;
  }
  T0 += 1e6;
  log("menetap", nama);
  const map = join(keluar, `${nama}-${W}`);
  if (foto) mkdirSync(map, { recursive: true });
  const bingkai = [];
  const fotoMap = new Map();
  let rusakAktif = 0;
  for (let t = 0, k = 0; t <= akhirMs + 8000; t += langkah, k++) {
    const y = rencana.y(Math.min(t, akhirMs));
    if (rusakDi && k === Math.round(rusakDi.langkah)) {
      await c.js(`window.__uji.pasang(${JSON.stringify(rusakDi.jenis ?? jenisRusak)}); true`);
      rusakAktif = rusakDi.lama ?? 3;
    } else if (rusakAktif && --rusakAktif === 0) await c.js(`window.__uji.cabut(); true`);
    const f = await c.js(`window.__uji.langkah(${T0 + t}, ${y}, ${t})`);
    if (k % 10 === 0) log(nama, "langkah", k, "t", t, "y", Math.round(y), f.a, f.tahap);
    bingkai.push(f);
    if (foto && k % tiap === 0) fotoMap.set(f.t, await potret(map, t));
    if (t > akhirMs && !f.blend && ++rencana.diam >= 4) break;
  }
  return { bingkai, fotoMap, map, langkah };
}

// Gambar ulang satu langkah di posisi bingkai terakhir (kerusakan yang baru dipasang harus sampai ke layar).
const gambarRusak = async (akhir) => {
  T0 += 1e6;
  return c.js(`window.__uji.langkah(${T0}, ${akhir.y}, ${akhir.t})`);
};

async function jalankanNyata(nama, def) {
  const rencana = def.rencana(ctx);
  await c.js(`window.__uji.cabut(); window.__uji.rekam = false; true`);
  await keBawah(rencana.mulai ?? 0);
  await tidur(3500);
  await tunggu(async () => !(await c.js(`window.__stasiunUji.keadaan().blend`)), 30000);
  await c.js(`window.__uji.f.length = 0; window.__uji.loafs.length = 0; window.__uji.rekam = true; true`);
  // --rusak di jam nyata: kerusakan dipasang 1,2 detik sesudah gulir mulai (macet: satu render ditahan 400 ms). Tanpa ini
  // --nyata --rusak macet tidak merusak apa pun dan detektor macet tidak pernah teruji (16 Des 2026).
  if (jenisRusak) await c.js(`setTimeout(() => window.__uji.pasang(${JSON.stringify(jenisRusak)}), 1200); true`);
  await def.jalan(c, ctx);
  // tunggu kamera berhenti dan gulir diam
  await tidur(800);
  await tunggu(async () => !(await c.js(`window.__stasiunUji.keadaan().blend`)), 30000);
  await tidur(1500);
  const bingkai = await c.js(`(() => { window.__uji.rekam = false; return window.__uji.f.splice(0); })()`);
  const t0 = bingkai[0]?.t ?? 0;
  bingkai.forEach((b) => (b.t -= t0));
  // laporan bingkai animasi panjang tiba terlambat (beberapa bingkai sesudahnya), jadi dicocokkan dengan jeda lewat waktunya
  const loaf = await c.js(`window.__uji.adaLoaf ? window.__uji.loafs.splice(0) : null`);
  loaf?.forEach((l) => (l[0] -= t0));
  const map = join(keluar, `${nama}-${W}`);
  const fotoMap = new Map();
  if (foto) {
    mkdirSync(map, { recursive: true });
    const akhir = await c.js(`window.__uji.ambil(0)`);
    fotoMap.set(akhir.t, await potret(map, 99999));
  }
  return { bingkai, fotoMap, map, langkah: 50, loaf, akhir: await c.js(`window.__uji.ambil(0)`) };
}

// ---- Jalankan ---------------------------------------------------------------------------------------------------
const hasil = { layar: `${W}x${H}`, mesin: nyata ? "nyata" : "beku", rusak: jenisRusak || null, skenario: [], galat: c.galat };
let daftar = nyata ? SKENARIO_NYATA : SKENARIO_BEKU;
// Penyelidikan: --dari <y> --ke <y> --ms <durasi> [--langkah n] menggulir lurus antara dua posisi dan hanya itu.
if (ada("--dari") && !nyata) daftar = { linier: { langkah: Number(nilai("--langkah", 50)), rencana: () => jalur([[0, Number(nilai("--dari"))], [Number(nilai("--ms", 2000)), Number(nilai("--ke"))]]) } };

if (ada("--uji-alat")) {
  // Tiap jenis rusak disuntikkan ke skenario pendek di dunia sungguhan, dan harus muncul sebagai temuan.
  const harapan = { kosong: "bingkai-kosong", kilat: "kilat", lompat: "kamera-lompat", roll: "roll", kartu: "kartu-tumpang", tirai: "tirai-pembuka", babak: "babak-salah", benda: "benda-hilang" };
  const pendek = SKENARIO_BEKU["alat-pendek"];
  let buta = 0;
  // skenario yang sama tanpa kerusakan dijalankan lebih dulu: tidak boleh ada temuan
  const bersih = await jalankanBeku("alat-bersih", pendek, null);
  const tb = deteksi(bersih.bingkai, { langkah: pendek.langkah });
  hasil.bersih = ringkas(tb);
  console.log(`bersih: ${tb.length ? JSON.stringify(hasil.bersih) : "tanpa temuan"}`);
  for (const [jenis, harapJenis] of Object.entries(harapan)) {
    const r = await jalankanBeku("alat-" + jenis, pendek, jenis === "babak" || jenis === "benda" ? null : { langkah: 6, lama: 3, jenis });
    const sk = { nama: "alat-" + jenis, jenis, harapan: harapJenis };
    let temuan = deteksi(r.bingkai, { langkah: pendek.langkah });
    if (jenis === "babak" || jenis === "benda") {
      // dipasang tepat sebelum bingkai akhir: dibandingkan dengan rujukan seperti skenario biasa
      const awal = r.bingkai.at(-1);
      await c.js(`window.__uji.pasang(${JSON.stringify(jenis)}); true`);
      const akhir = await gambarRusak(awal);
      const rj = await rujukanDi(harap(akhir.y), akhir.y);
      temuan = temuan.concat(bandingkanRujukan(akhir, rj, harap(akhir.y)));
      await c.js(`window.__uji.cabut(); true`);
    }
    sk.terdeteksi = temuan.some((x) => x.jenis === harapJenis);
    sk.ringkas = ringkas(temuan);
    if (!sk.terdeteksi) buta++;
    hasil.skenario.push(sk);
    console.log(`${jenis}: ${sk.terdeteksi ? "terdeteksi" : "LOLOS (alat buta)"} ${JSON.stringify(sk.ringkas)}`);
    // bersih: skenario yang sama tanpa rusak harus tanpa temuan itu (di bawah)
  }
  hasil.buta = buta;
  writeFileSync(join(keluar, "gulir.json"), JSON.stringify(hasil, null, 1));
  console.log(JSON.stringify({ layar: hasil.layar, tiapJenis: hasil.skenario.map((s) => `${s.jenis}: ${s.terdeteksi ? "terdeteksi" : "LOLOS (alat buta)"} ${JSON.stringify(s.ringkas)}`), skenarioBersih: hasil.bersih }, null, 1));
  c.tutup();
  process.exit(buta || tb.length ? 1 : 0);
}

for (const [nama, def] of Object.entries(daftar)) {
  if (hanya && !hanya.includes(nama)) continue;
  const r = nyata ? await jalankanNyata(nama, def) : await jalankanBeku(nama, def, jenisRusak ? { langkah: Math.round(def.rusakLangkah ?? 12), lama: 3 } : null);
  const { bingkai } = r;
  let temuan = deteksi(bingkai, { langkah: r.langkah, nyata, batas: def.batas, loaf: r.loaf });
  // bingkai terakhir (kamera sudah diam) dibandingkan dengan rujukan di anchor yang seharusnya
  const akhir = nyata ? r.akhir : bingkai.at(-1);
  if (akhir) {
    if (jenisRusak === "babak" || jenisRusak === "benda") {
      await c.js(`window.__uji.pasang(${JSON.stringify(jenisRusak)}); true`);
      Object.assign(akhir, nyata ? await c.js(`window.__uji.ambil(${akhir.t})`) : await gambarRusak(akhir));
    }
    const h = harap(akhir.y);
    temuan = temuan.concat(bandingkanRujukan(akhir, await rujukanDi(h, akhir.y), h));
    if (jenisRusak) await c.js(`window.__uji.cabut(); true`);
  }
  if (foto) kontak(r.map, `${nama} (${hasil.mesin})`, bingkai, temuan, r.fotoMap);
  // --simpan-bingkai: semua bingkai terekam ke berkas sendiri, supaya sebab temuan bisa dibaca dari datanya
  if (ada("--simpan-bingkai")) writeFileSync(join(keluar, `bingkai-${nama}.json`), JSON.stringify(bingkai.map(({ gb, ...f }) => f)));
  hasil.skenario.push({ nama, bingkai: bingkai.length, selesaiMs: bingkai.at(-1)?.t, temuan, ringkas: ringkas(temuan), akhir: akhir && { a: akhir.a, y: akhir.y, tahap: akhir.tahap, tri: akhir.tri } });
  console.log(`${nama}: ${bingkai.length} bingkai, ${temuan.length ? JSON.stringify(ringkas(temuan)) : "bersih"}`);
  // contoh temuan pertama per jenis (waktu, posisi gulir, anchor) dan hasil sementara ke berkas, supaya terlihat sebelum semua skenario selesai
  const contoh = {};
  for (const x of temuan) (contoh[x.jenis] ??= []).length < 2 && contoh[x.jenis].push(x);
  if (temuan.length) console.log("  contoh:", JSON.stringify(contoh));
  writeFileSync(join(keluar, "gulir.json"), JSON.stringify({ ...hasil, skenario: hasil.skenario.map((q) => ({ ...q, temuan: q.temuan?.slice(0, 60) })) }, null, 1));
}
writeFileSync(join(keluar, "gulir.json"), JSON.stringify({ ...hasil, skenario: hasil.skenario.map((s) => ({ ...s, temuan: s.temuan?.slice(0, 40) })) }, null, 1));
const jumlah = hasil.skenario.reduce((a, s) => a + (s.temuan?.length ?? 0), 0);
console.log(JSON.stringify({ layar: hasil.layar, mesin: hasil.mesin, galat: c.galat.slice(0, 5), temuan: jumlah }, null, 1));
c.tutup();
process.exit(jumlah ? 1 : 0);
