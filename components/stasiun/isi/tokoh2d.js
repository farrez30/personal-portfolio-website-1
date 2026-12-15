// SALINAN dari previs studio-divisi (_referensi/portofolio-arah/studio-divisi/previs/tokoh2d.js, diubah 2026-12-07_22:46), putaran 16 gaya B.
// Karya sendiri (sesi studio-divisi), dibawa ke situs lewat prosedur ATM: salinan apa adanya dulu, adaptasi di komit berikutnya.
// Tokoh 2D murni ala Ricks Clips, putaran 2. Tiap tokoh = papan datar di dunia 3D yang menghadap kamera,
// dilukis ulang tiap bingkai dari kerangka 2D. Desain: kepala bulat putih besar dengan rambut yang
// menumpuk di atas garis kepala (bukan dipotong lingkaran), baju bentuk kaus dengan lengan keluar dari
// sisi bahu, celana, sepatu. Tokoh dibangkitkan dari benih: rambut, aksesori, baju, bentuk badan.
// Ekspresi: alis, mata (lirik, senang, kaget, bosan, kedip), mulut. Bukan kode situs.
import * as THREE from "three";

const TINTA = "#25212d";
const hex = (c) => (typeof c === "string" ? c : "#" + c.toString(16).padStart(6, "0"));
const lerp = (a, b, t) => a + (b - a) * t;
const lewat = (t) => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
// pose bertanda halus (mis. HP diturunkan sesudah swafoto): masuk dan keluar pelan tanpa lonjakan di awal; pantulan
// kecil diserahkan ke pegas lengan, seperti gerak maskot Coret. lewat menempuh sekitar 41% gerak di 10% pertama.
const kurvaPose = (pose, t) => (pose.halus ? halus(t) : lewat(t));
const halus = (t) => t * t * (3 - 2 * t);

// ---------- pembangkit tokoh ----------
// Lemari pakaian kasual masa kini: atasan + luaran terbuka + bawahan + sepatu + aksesori.
// Palet: netral (oat, krem, batu, arang) dan warna tanah (sage, olive, terakota, mustard, navy, biru pudar).
const NETRAL = ["#efe8da", "#e3dccd", "#c9bfae", "#2f3036", "#3f4148", "#f6f3ec", "#a8a39a"];
const WARNA = ["#8a9a72", "#a9b9a2", "#c8775a", "#d6a447", "#3d4f6e", "#8ea7c0", "#b0676a", "#e5c7b2", "#5f735d", "#7b6a8f", "#d98c6a"];
const DENIM = ["#4d6c91", "#6f8db0", "#33435e", "#93abc6"];
const BAWAH_WARNA = ["#2f3036", "#3d3f47", "#5a5f52", "#c3b59a", "#6e6152", "#3d4f6e", "#8a8174"];
const RAMBUT = ["#2b2733", "#3d2f2a", "#6b4a3a", "#8a5a3a", "#c9a06a", "#1f1d26", "#9b9aa3", "#b5503c"];
// riset 3 Des 2026 (Floyd's 2025, Kumparan, Fimela, Popmama, Antara): comma/two block, crop fade, mullet modern,
// wolf cut, belah samping licin, coily alami, bob rahang, bob ujung membalik, panjang berlapis + curtain bangs,
// sanggul rendah kantor, hime cut
const RAMBUT_PRIA = ["koma", "cropFade", "mullet", "belahLicin", "coily", "wolf"], RAMBUT_WANITA = ["bobRata", "bobFlip", "layerPanjang", "sanggulRendah", "hime", "wolf", "coily"];
const GAYA_RAMBUT = ["pendek", "poni", "bob", "panjang", "kuncir", "sanggul", "keriting", "jabrik", "botak", "belah",
  "buzz", "quiff", "belahTengah", "ikal", "kepang", "cepolDua", "afroPuff", "hijab", "hijab", "quiff", "belahTengah", ...RAMBUT_PRIA, ...RAMBUT_WANITA];
const WARNA_HIJAB = ["#c9b8a6", "#8a9a72", "#3d4f6e", "#b0676a", "#e5c7b2", "#2f3036", "#d6a447", "#7b6a8f", "#efe8da"];
const ATASAN = ["kaus", "kaus", "kausOversize", "sweatshirt", "hoodie", "polo", "kemeja", "turtleneck"];
const LUARAN = [null, null, null, "overshirt", "bomber", "denim", "rompiPuffer", "cardigan", "blazer"];
const BAWAHAN = ["jeans", "jeans", "chino", "celanaLebar", "kargo", "jogger", "rokMidi", "rokLipit"];
const SEPATU = ["sneakerPutih", "sneakerPutih", "sneakerChunky", "boots", "loafer"];
// a = karet (lengan tanpa siku, sarung tangan putih), b = minimal rapi, c = bongsor (badan besar, kaki pendek)
let GAYA = "b";
export const aturGaya = (g) => { if (["a", "b", "c"].includes(g)) GAYA = g; };
export const gayaKini = () => GAYA;
let HZ_TOKOH = 24, UNGGAH_CEPAT = true, KANVAS_CPU = false;
// Kanvas tokoh di GPU (16 Des 2026). Kanvas 2D di memori CPU (willReadFrequently) dirasterisasi perangkat lunak saat
// diunggah: profil bab kampus pertama 63% di texSubImage2D, sekitar 6 ms per tokoh (2,7 ms di kanvas setengah). Kanvas
// di GPU dilukis GPU dan diunggah GPU ke GPU (premultiplied, tanpa flipY: UNGGAH_CEPAT): kerja per bingkai bab kampus
// turun dari 13 sampai 15 ms ke 6,6 sampai 9,8 ms. Catatan lama menyebut macet sekitar 90 ms di jalur GPU; dengan unggah
// cepat itu tidak muncul di uji gulir nyata (scripts/uji-gulir.mjs, temuan macet mencatat program dan tekstur baru).
export const aturKanvas = (cpu) => { KANVAS_CPU = cpu; };
const anggaran = { waktu: -1, sisa: 3 };
export const aturUnggah = (cepat) => { UNGGAH_CEPAT = cepat; };
export const aturHz = (n) => { if (n > 0) HZ_TOKOH = n; };
// Tinggi target warna dalam piksel (adegan.js, saat ukuran berubah): dipakai memilih resolusi kanvas tokoh.
let TINGGI_LAYAR = 900;
export const aturTinggiLayar = (px) => { if (px > 0) TINGGI_LAYAR = px; };
// Resolusi kanvas tokoh mengikuti tinggi papan di layar (16 Des 2026). Mengunggah kanvas 420 x 640 menghabiskan sekitar
// 6 ms CPU tiap unggahan di Chrome (texSubImage2D, profil bab kampus pertama): tiga unggahan per bingkai = 18 ms, jadi
// bab itu turun ke sekitar 40 fps. Papan yang di layar lebih pendek dari SKALA_KECIL piksel digambar di kanvas setengah
// ukuran (seperempat data, unggahan sekitar 5 kali lebih cepat), dan kembali penuh di atas SKALA_PENUH (jeda supaya tidak
// berganti-ganti). Tokoh yang memegang benda berkanvas lengan sendiri (gitar) selalu penuh: kanvas lengannya tetap 420 x 640.
export const SKALA_KECIL = 240, SKALA_PENUH = 300;
// Tokoh di luar bingkai kamera tidak dilukis ulang (16 Des 2026): di bab kampus pertama hanya 19 dari 32 tokoh yang tampak
// ada di bingkai, di bab ERP 20 dari 59, tetapi semuanya berebut jatah tiga lukisan per bingkai. Frustum dihitung sekali per
// bingkai (kunci: waktu dunia dan kamera). Bola 1,6 m di sekitar dada papan, jadi tokoh di tepi bingkai tetap dilukis.
const frustum = { waktu: NaN, kamera: null, f: new THREE.Frustum(), m: new THREE.Matrix4(), bola: new THREE.Sphere(new THREE.Vector3(), 1.6) };
export function diBingkai(kamera, benda, waktu) {
  if (frustum.waktu !== waktu || frustum.kamera !== kamera) {
    frustum.waktu = waktu; frustum.kamera = kamera;
    kamera.updateMatrixWorld();
    frustum.f.setFromProjectionMatrix(frustum.m.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse));
  }
  benda.getWorldPosition(frustum.bola.center).y += 1;
  return frustum.f.intersectsSphere(frustum.bola);
}
export function skalaKanvas(tinggiPx, kini = 1) {
  if (tinggiPx < SKALA_KECIL) return 0.5;
  if (tinggiPx > SKALA_PENUH) return 1;
  return kini;
}
const LAMA = { kaus: "kaus", kemeja: "kemeja", hoodie: "hoodie", jaket: "kaus", rok: "kaus" };
export function bangkitTokoh(benih, paksa = {}) {
  let a = (benih * 7919 + 104729) % 2147483647; const r = () => ((a = (a * 16807) % 2147483647) / 2147483647);
  const pilih = (arr) => arr[Math.floor(r() * arr.length)];
  const peluang = (p) => r() < p;
  // Gaya berpakaian menentukan kombinasi yang masuk akal (riset 3 Des 2026: kasual pintar oversize, kantor kasual,
  // batik hari Jumat, muslimah dengan tunik/gamis/kulot, kreatif, streetwear, formal tanpa dasi).
  const gayaBaju = paksa.gayaBaju ?? pilih(["kasual", "kasual", "kantor", "kantor", "kreatif", "muslimah", "muslimah", "jumat", "street", "formal"]);
  const PAKAIAN = {
    // sepatu per konteks (riset 3 Des 2026): pump/kitten heel dan mary jane untuk kantor, chelsea untuk kreatif,
    // slip-on untuk kasual; busana kerja perempuan: blus berpita, rok pensil, rok plisket, vest rajut, dress kerja
    kasual: { atasan: ["kaus", "kaus", "kausOversize", "sweatshirt", "polo", "hoodie"], luaran: [null, null, null, "overshirt", "flanel", "denim", "cardigan"], bawahan: ["jeans", "jeans", "chino", "celanaLebar", "rokMidi", "rokLipit"], sepatu: ["sneakerPutih", "sneakerPutih", "sneakerChunky", "flat", "slipOn", "maryJane"] },
    kantor: { atasan: ["kemeja", "kemeja", "polo", "turtleneck", "blus", "blus"], luaran: [null, null, "cardigan", "blazer", "vestRajut"], bawahan: ["chino", "slacks", "slacks", "kulot", "rokMidi", "rokPensil", "rokPlisket"], sepatu: ["loafer", "pantofel", "sneakerPutih", "flat", "pump", "maryJane", "slipOn"] },
    kreatif: { atasan: ["kausOversize", "kausOversize", "hoodie", "sweatshirt", "kaus"], luaran: [null, "overshirt", "bomber", "rompiPuffer", "flanel"], bawahan: ["kargo", "celanaLebar", "jeans", "jogger"], sepatu: ["sneakerChunky", "sneakerChunky", "sneakerPutih", "boots", "chelsea", "slipOn"] },
    muslimah: { atasan: ["tunik", "tunik", "kemeja", "sweatshirt", "kaus", "blus"], luaran: [null, null, "cardigan", "blazer", "denim", "vestRajut"], bawahan: ["kulot", "kulot", "rokMidi", "gamis", "gamis", "celanaLebar", "rokPlisket"], sepatu: ["flat", "sneakerPutih", "loafer", "sneakerChunky", "pump", "slipOn"] },
    jumat: { atasan: ["batik", "batik", "koko"], luaran: [null], bawahan: ["slacks", "chino", "kulot", "rokMidi", "rokPensil"], sepatu: ["pantofel", "loafer", "flat", "pump"] },
    street: { atasan: ["kausOversize", "hoodie", "kaus"], luaran: [null, "bomber", "denim", "rompiPuffer"], bawahan: ["kargo", "jogger", "jeans", "celanaLebar"], sepatu: ["sneakerChunky", "sneakerPutih", "boots", "slipOn"] },
    formal: { atasan: ["kemeja", "kemeja", "turtleneck", "blus"], luaran: ["jas", "jas", "blazer"], bawahan: ["slacks", "slacks", "rokMidi", "kulot", "rokPensil"], sepatu: ["pantofel", "pantofel", "loafer", "flat", "pump"] },
  }[gayaBaju];
  const muslimah = gayaBaju === "muslimah";
  let atasan = pilih(PAKAIAN.atasan), luaran = pilih(PAKAIAN.luaran), bawahan = pilih(PAKAIAN.bawahan), sepatuJenis = pilih(PAKAIAN.sepatu);
  if (bawahan === "gamis") { atasan = "tunik"; if (luaran === "denim" || luaran === "vestRajut") luaran = null; } // gamis + blazer: busana kantor muslimah
  const sepatuGelap = sepatuJenis === "boots" || sepatuJenis === "chelsea" ? pilih(["#5a3e2b", "#2f3036", "#8a5a3a"]) : ["loafer", "pantofel"].includes(sepatuJenis) ? pilih(["#3b2a22", "#2f3036", "#1f1d26"]) : sepatuJenis === "flat" || sepatuJenis === "maryJane" ? pilih(["#2f3036", "#c9b8a6", "#8a5a3a", "#6b2f3a"]) : sepatuJenis === "pump" ? pilih(["#2f3036", "#d8b8a0", "#6b2f3a", "#3d4f6e"]) : null;
  const warnaFormal = ["#2f3036", "#3d4f6e", "#5a5f52", "#6e6152", "#8a8174"];
  const t = {
    gayaBaju, rambut: pilih(GAYA_RAMBUT), warnaRambut: pilih(RAMBUT),
    atasan, luaran, bawahan, sepatuJenis,
    baju: atasan === "batik" ? pilih(["#7a4a2b", "#2f4a6e", "#6b2f3a", "#3f3a34"]) : atasan === "koko" ? pilih(["#f6f3ec", "#e3dccd", "#a9b9a2", "#3d4f6e"]) : atasan === "kemeja" ? pilih(["#f6f3ec", "#cfe0f0", "#efe8da", "#a9b9a2", "#e5c7b2"]) : r() < 0.55 ? pilih(NETRAL) : pilih(WARNA),
    baju2: luaran === "denim" ? pilih(DENIM) : luaran === "jas" ? pilih(warnaFormal) : luaran === "flanel" ? pilih(["#a8443a", "#3f6b52", "#2f4a6e", "#6b4a3a"]) : luaran === "rompiPuffer" ? pilih(["#2f3036", "#5f735d", "#c8775a", "#3d4f6e"]) : pilih([...WARNA, ...NETRAL.slice(2, 5)]),
    celana: bawahan === "jeans" ? pilih(DENIM) : ["slacks", "kulot"].includes(bawahan) ? pilih(warnaFormal) : pilih(BAWAH_WARNA),
    lenganPendek: ["kaus", "kausOversize", "polo", "batik", "koko"].includes(atasan) && peluang(muslimah ? 0 : 0.55),
    cetak: ["kaus", "kausOversize"].includes(atasan) ? pilih([null, "logo", "garis", "grafis", null]) : null,
    lipatKelim: peluang(0.5),
    sepatu: sepatuGelap ?? pilih(["#f6f3ec", "#f6f3ec", "#e8e2d4", "#2f3036"]),
    sol: sepatuGelap ? "#2b2730" : pilih(["#f6f3ec", "#e6d6b8", "#2f3036"]),
    aksenSepatu: pilih(WARNA),
    aksesori: pilih([null, null, "tasSelempang", "totebag", gayaBaju === "kreatif" || gayaBaju === "street" ? "ransel" : "totebag", "ransel"]), warnaTas: pilih(["#2f3036", "#c9bfae", "#8a9a72", "#c8775a", "#efe8da"]),
    topi: peluang(0.14) ? pilih(["topi", "kupluk", "bucket"]) : null,
    kacamata: peluang(0.26), kumis: peluang(0.12), jenggot: peluang(0.07), pipi: peluang(0.3),
    tinggi: 0.92 + r() * 0.16, lebar: 0.88 + r() * 0.3, celemek: null,
  };
  if (t.rambut === "botak" && peluang(0.5)) t.topi = "topi";
  t.bentuk = pilih(["pir", "kotak", "segitiga", "kotak"]);
  t.warnaHijab = pilih(WARNA_HIJAB);
  t.jam = peluang(0.4);
  // ciri wajah pembeda (riset: ciri luar dan siluet kepala paling terbaca; alis, hidung, rona, rambut wajah menyusul)
  t.hidung = pilih([null, null, "titik", "kancing", "kait", "lebar"]);
  // gaya mulut ala anime: gigi atas saat tertawa, mulut kucing, bibir berisi, tawa lebar dengan lidah
  t.gayaMulut = pilih(["biasa", "biasa", "gigi", "gigi", "kucing", "bibir", "tawa"]);
  t.alis = pilih(["biasa", "biasa", "tipis", "tebal", "tebal", "menyatu"]);
  t.mata = pilih(["biasa", "biasa", "besar", "sipit", "bulu", "kecil"]);
  t.bintik = peluang(0.12); t.tahiLalat = peluang(0.15) ? [pilih([-1, 1]) * (20 + r() * 30), 18 + r() * 34] : null;
  t.lesung = peluang(0.25); t.dagu = peluang(0.15); t.brewok = peluang(0.12);
  t.kacamataJenis = pilih(["bulat", "bulat", "kotak", "kotak", "hitam"]);
  t.telinga = pilih([null, null, null, "anting", "tws1", "tws2", "headphone", "headphoneLeher"]);
  t.kalung = peluang(0.22); t.lanyard = ["kantor", "formal"].includes(gayaBaju) ? peluang(0.5) : peluang(0.06);
  t.hijab = pilih(["segiEmpat", "segiEmpat", "pashmina", "pashmina", "bergo", "bergo", "khimar", "turban", "sport"]);
  t.ciput = pilih(["#2f3036", "#efe8da", null]);
  t.peci = atasan === "koko" && peluang(0.5);
  // jenis kelamin menentukan rambut, busana, rambut wajah, dan riasan supaya tidak ada perempuan berkumis
  t.perempuan = muslimah ? true : paksa.perempuan ?? peluang(0.5);
  if (t.perempuan) {
    t.kumis = t.jenggot = t.brewok = false; t.peci = false;
    if (t.hidung === "lebar") t.hidung = pilih([null, "titik", "kancing"]);
    if (t.atasan === "koko") t.atasan = "tunik";
    if (["botak", "buzz", "jabrik", "koma", "cropFade", "mullet", "belahLicin"].includes(t.rambut) && peluang(0.85)) t.rambut = pilih(["bob", "panjang", "kuncir", "sanggul", "ikal", "cepolDua", "kepang", "poni", "belahTengah", ...RAMBUT_WANITA]);
    // riasan: lipstik, perona mata, bulu mata, perona pipi, anting
    t.lipstik = peluang(0.65) ? pilih(["#c24d5a", "#b5566e", "#9e4a4a", "#d9897f", "#a3405a"]) : null;
    t.eyeshadow = peluang(0.3) ? pilih(["#c9a07a", "#b98aa0", "#8a9a72", "#a37a5a"]) : null;
    if (peluang(0.45)) t.mata = "bulu";
    t.pipi = peluang(0.65);
    if (t.telinga === null && peluang(0.3)) t.telinga = "anting";
  } else {
    if (["rokMidi", "rokLipit", "gamis", "rokPensil", "rokPlisket"].includes(t.bawahan)) t.bawahan = pilih(["chino", "jeans", "slacks"]);
    if (t.bawahan === "kulot" && peluang(0.8)) t.bawahan = "slacks";
    if (t.atasan === "tunik" || t.atasan === "blus") t.atasan = "kemeja";
    if (["pump", "maryJane"].includes(t.sepatuJenis)) { t.sepatuJenis = pilih(["loafer", "pantofel"]); t.sepatu = pilih(["#3b2a22", "#2f3036"]); t.sol = "#2b2730"; }
    if (t.rambut === "hijab" || (["panjang", "kuncir", "sanggul", "cepolDua", "kepang", "ikal", "bob", "bobRata", "bobFlip", "layerPanjang", "sanggulRendah", "hime"].includes(t.rambut) && peluang(0.85))) t.rambut = pilih(["pendek", "poni", "quiff", "buzz", "jabrik", "belah", "keriting", "belahTengah", "botak", ...RAMBUT_PRIA]);
    if (t.telinga === "anting" && peluang(0.7)) t.telinga = null;
    t.lipstik = null; t.eyeshadow = null; if (t.mata === "bulu") t.mata = "biasa";
  }
  if (muslimah) { t.rambut = "hijab"; t.kumis = t.jenggot = t.brewok = false; }
  else if (t.rambut === "hijab" && peluang(0.6)) t.rambut = pilih(["bob", "panjang", "kuncir", "ikal"]);
  if (t.rambut === "hijab" || t.peci) t.topi = null;
  if (t.rambut === "hijab" && ["anting", "tws1", "tws2"].includes(t.telinga)) t.telinga = pilih([null, null, "headphone", "headphoneLeher"]);
  if (["rokMidi", "rokLipit", "gamis", "rokPensil", "rokPlisket"].includes(t.bawahan)) t.kumis = t.jenggot = t.brewok = false;
  // dress kerja: atasan dan rok satu warna dengan sabuk; setelan: blazer atau jas sewarna dengan bawahan
  if (t.perempuan && !muslimah && (gayaBaju === "kantor" || gayaBaju === "formal") && peluang(0.2)) { t.atasan = "dressKerja"; t.bawahan = pilih(["rokPensil", "rokMidi"]); t.celana = t.baju = pilih(["#3d4f6e", "#6b2f3a", "#2f3036", "#8a9a72", "#c8775a"]); t.luaran = pilih([null, null, "blazer", "cardigan"]); }
  if ((t.luaran === "blazer" || t.luaran === "jas") && peluang(0.45)) t.baju2 = t.celana;
  // paksaan bergaya lama (jenisBaju) dipetakan ke lemari baru
  if (paksa.jenisBaju && !paksa.atasan) { t.atasan = LAMA[paksa.jenisBaju] ?? "kaus"; t.luaran = null; t.bawahan = paksa.jenisBaju === "rok" ? "rokMidi" : "chino"; t.lenganPendek = false; t.aksesori = null; t.telinga = null; t.lanyard = false; t.kalung = false; t.rambut = t.rambut === "hijab" ? "pendek" : t.rambut; }
  const hasil = { ...t, ...paksa };
  if (paksa.seragam) pakaiSeragam(hasil, paksa.seragam);
  hasil.jenisBaju = ["rokMidi", "rokLipit", "rokPensil", "rokPlisket"].includes(hasil.bawahan) ? "rok" : hasil.luaran ? "jaket" : hasil.atasan === "hoodie" ? "hoodie" : ["kemeja", "polo"].includes(hasil.atasan) ? "kemeja" : "kaus";
  return hasil;
}

// Seragam kerja dipasang menurut aktivitas (gudang, pengawas gudang, lab). Helm di atas hijab dibiarkan: itu praktik
// nyata, dan kain hijab menyesuaikan helm. Rok dan gamis diganti celana karena gudang memakai sepatu safety dan tangga.
export function pakaiSeragam(t, jenis) {
  t.seragam = jenis;
  if (jenis === "lab") { t.luaran = "jasLab"; t.baju2 = "#f6f3ec"; t.lenganPendek = false; t.kacamata = true; t.kacamataJenis = "kotak"; t.aksesori = null; return t; }
  const pengawas = jenis === "gudangPengawas";
  t.topi = "helm"; t.warnaTopi = pengawas ? "#f6f3ec" : "#e8b923"; t.rompi = pengawas ? "#f07a2a" : "#c9e03a";
  t.sepatuJenis = "safety"; t.sepatu = pengawas ? "#5a3e2b" : "#2f3036"; t.sol = "#2b2730"; t.aksesori = null;
  if (t.telinga === "headphone") t.telinga = null;
  if (["rokMidi", "rokLipit", "rokPensil", "rokPlisket", "gamis"].includes(t.bawahan)) { if (t.bawahan === "gamis") t.atasan = "tunik"; t.bawahan = pilihTetap(["kargo", "celanaLebar", "jogger"], t); t.celana = "#3d3f47"; }
  t.jenisBaju = "kaus"; t.peci = false;
  return t;
}
const pilihTetap = (arr, t) => arr[Math.abs([...(t.gayaBaju + t.warnaRambut)].reduce((a, c) => a + c.charCodeAt(0), 0)) % arr.length];

// ---------- kepala ----------
const KS = 460, KR = 100, KX = KS / 2, KY = 236; // kanvas kepala 460 px: tepi lebar untuk kuncir, kepang, cepol, dan hijab
function pathRambutAtas(x, t, sisi) {
  // tudung rambut di atas kepala, sedikit lebih besar dari lingkaran supaya menumpuk di garis kepala
  const R = KR + 7, dx = sisi * 18;
  x.beginPath();
  if (t.rambut === "jabrik") {
    // jabrik: tudung rambut dengan 5 ujung runcing pendek di ubun-ubun
    x.moveTo(KX - R, KY - 4);
    x.arc(KX, KY, R, Math.PI * 1.02, Math.PI * 1.22);
    const n = 5; for (let i = 0; i < n; i++) { const a0 = Math.PI * (1.22 + (i / n) * 0.56), a1 = Math.PI * (1.22 + ((i + 0.5) / n) * 0.56), a2 = Math.PI * (1.22 + ((i + 1) / n) * 0.56);
      x.lineTo(KX + Math.cos(a1) * (R + 20) + dx * 0.2, KY + Math.sin(a1) * (R + 20)); x.lineTo(KX + Math.cos(a2) * R, KY + Math.sin(a2) * R); void a0; }
    x.arc(KX, KY, R, Math.PI * 1.78, Math.PI * 1.98);
    x.quadraticCurveTo(KX + R * 0.4 + dx, KY - KR * 0.42, KX + dx * 0.5, KY - KR * 0.3);
    x.quadraticCurveTo(KX - R * 0.4 + dx, KY - KR * 0.42, KX - R, KY - 4);
  } else if (t.rambut === "buzz") {
    // cukur pendek: tudung tipis mengikuti kepala, garis dahi tinggi
    x.moveTo(KX - KR - 2, KY - 18); x.arc(KX, KY, KR + 3, Math.PI * 1.08, Math.PI * 1.92);
    x.quadraticCurveTo(KX + dx * 0.5, KY - KR * 0.62, KX - KR - 2, KY - 18); x.closePath();
  } else if (t.rambut === "quiff") {
    // quiff: sisi pendek, bagian depan disisir naik membentuk gelombang di atas dahi
    x.moveTo(KX - R, KY - 8); x.arc(KX, KY, R, Math.PI * 1.04, Math.PI * 1.3);
    x.bezierCurveTo(KX - R * 0.5 + dx, KY - R * 1.55, KX + R * 0.45 + dx, KY - R * 1.6, KX + R * 0.78 + dx, KY - R * 1.05);
    x.arc(KX, KY, R, Math.PI * 1.75, Math.PI * 1.96);
    x.quadraticCurveTo(KX + R * 0.4 + dx, KY - KR * 0.5, KX + dx * 0.3, KY - KR * 0.44);
    x.quadraticCurveTo(KX - R * 0.45 + dx, KY - KR * 0.3, KX - R, KY - 8); x.closePath();
  } else if (["belahTengah", "layerPanjang", "bobRata", "sanggulRendah"].includes(t.rambut)) {
    // belah tengah (curtain): dua tirai dari belahan di tengah, turun ke pelipis
    x.moveTo(KX - R, KY + 6); x.arc(KX, KY, R, Math.PI * 1.0, Math.PI * 2.0);
    x.lineTo(KX + R, KY + 6); x.quadraticCurveTo(KX + R * 0.55, KY - KR * 0.18, KX + R * 0.12 + dx * 0.3, KY - KR * 0.6);
    x.lineTo(KX - R * 0.12 + dx * 0.3, KY - KR * 0.6); x.quadraticCurveTo(KX - R * 0.55, KY - KR * 0.18, KX - R, KY + 6); x.closePath();
  } else if (t.rambut === "afroPuff") {
    x.moveTo(KX - R, KY - 10); x.arc(KX, KY, R, Math.PI * 1.04, Math.PI * 1.96);
    x.quadraticCurveTo(KX + dx * 0.4, KY - KR * 0.5, KX - R, KY - 10); x.closePath();
  } else if (t.rambut === "keriting" || t.rambut === "coily") {
    // keriting: satu siluet awan bergelombang (bukan bola-bola terpisah); coily: lebih rapat dan pendek
    const n = t.rambut === "coily" ? 16 : 11; const r2 = R + (t.rambut === "coily" ? 4 : 8);
    const titik = (k) => { const a = Math.PI * (0.92 + (k / n) * 1.16); return [KX + Math.cos(a) * r2, KY + Math.sin(a) * r2]; };
    x.moveTo(...titik(0));
    for (let k = 0; k < n; k++) { const [x0, y0] = titik(k), [x1, y1] = titik(k + 1); const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; const nx = mx - KX, ny = my - KY, nl = Math.hypot(nx, ny); x.quadraticCurveTo(mx + (nx / nl) * 22, my + (ny / nl) * 22, x1, y1); }
    x.quadraticCurveTo(KX + R * 0.5 + dx, KY - KR * 0.2, KX + dx * 0.3, KY - KR * 0.32);
    x.quadraticCurveTo(KX - R * 0.5 + dx, KY - KR * 0.2, ...titik(0));
  } else {
    const poni = t.rambut === "poni" || t.rambut === "hime" ? -0.16 : t.rambut === "cropFade" ? -0.36 : -0.3;
    const panjang = ["bob", "panjang", "ikal", "bobFlip", "hime", "wolf"].includes(t.rambut);
    x.moveTo(KX - R, KY + (panjang ? 10 : -6));
    x.arc(KX, KY, R, Math.PI * (panjang ? 0.98 : 1.04), Math.PI * (panjang ? 2.02 : 1.96));
    // garis poni bergelombang di dahi, condong ke arah toleh
    const yP = KY + KR * poni;
    x.quadraticCurveTo(KX + R * 0.55 + dx, yP - 6, KX + R * 0.25 + dx, yP);
    if (t.rambut === "belah" || t.rambut === "belahLicin") { x.quadraticCurveTo(KX + dx * 0.8, yP - 34, KX - R * 0.1 + dx, yP + 4); }
    x.quadraticCurveTo(KX - R * 0.3 + dx, yP + 10, KX - R * 0.62 + dx, yP - 2);
    x.closePath();
  }
}
// hiasan rambut depan untuk gaya hasil riset: ikal koma di dahi, poni crop rata dengan sisi tipis, garis belahan
// licin, panel hime di samping pipi, poni wolf bergerigi
function hiasanRambutDepan(x, t, sisi, isi, rb) {
  const g = t.rambut, dx = sisi * 18;
  if (g === "koma") { x.beginPath(); x.moveTo(KX + dx + 30, KY - KR * 0.5); x.bezierCurveTo(KX + dx + 62, KY - KR * 0.3, KX + dx + 44, KY - KR * 0.02, KX + dx + 28, KY - KR * 0.12); x.bezierCurveTo(KX + dx + 40, KY - KR * 0.18, KX + dx + 42, KY - KR * 0.32, KX + dx + 18, KY - KR * 0.4); x.closePath(); isi(rb); }
  if (g === "cropFade") { x.save(); x.globalAlpha = 0.45; x.fillStyle = rb; x.beginPath(); x.arc(KX, KY, KR + 2, Math.PI * 0.9, Math.PI * 1.05); x.lineTo(KX - KR * 0.7, KY - KR * 0.2); x.closePath(); x.fill(); x.beginPath(); x.arc(KX, KY, KR + 2, Math.PI * 1.95, Math.PI * 2.1); x.lineTo(KX + KR * 0.7, KY - KR * 0.2); x.closePath(); x.fill(); x.restore();
    x.save(); x.strokeStyle = "rgba(255,255,255,0.25)"; x.lineWidth = 4; for (let i = -2; i <= 2; i++) { x.beginPath(); x.moveTo(KX + dx * 0.4 + i * 18, KY - KR * 0.9); x.lineTo(KX + dx * 0.5 + i * 18, KY - KR * 0.5); x.stroke(); } x.restore(); }
  if (g === "belahLicin") { x.save(); x.strokeStyle = "rgba(255,255,255,0.35)"; x.lineWidth = 5; x.beginPath(); x.moveTo(KX - KR * 0.3 + dx, KY - KR * 1.02); x.quadraticCurveTo(KX - KR * 0.36 + dx, KY - KR * 0.75, KX - KR * 0.4 + dx, KY - KR * 0.5); x.stroke(); x.lineWidth = 8; x.beginPath(); x.arc(KX + 12, KY - 6, KR * 0.72, Math.PI * 1.3, Math.PI * 1.65); x.stroke(); x.restore(); }
  if (g === "hime") for (const s2 of [-1, 1]) { if (Math.abs(sisi) > 0.6 && s2 === Math.sign(sisi)) continue; const xx = KX + s2 * KR * 0.88 + sisi * 10; x.beginPath(); x.roundRect(xx - 13, KY - KR * 0.35, 26, KR * 0.75, 4); isi(rb); }
  if (g === "wolf") { x.beginPath(); const y0 = KY - KR * 0.32; x.moveTo(KX - KR * 0.6 + dx, y0 - 6); for (let i = 0; i <= 6; i++) x.lineTo(KX - KR * 0.6 + dx + i * KR * 0.2, y0 + (i % 2 ? 14 : -4)); x.lineTo(KX + KR * 0.6 + dx, y0 - 10); x.closePath(); isi(rb); }
}
// rambut di balik kepala (tampak depan/samping) untuk gaya hasil riset
function rambutBalikKepala(x, t, sisi, isi, rb) {
  const g = t.rambut;
  if (g === "bobFlip") for (const s2 of [-1, 1]) { x.beginPath(); x.ellipse(KX + s2 * (KR + 14) - sisi * 20, KY + KR * 0.52, 20, 12, s2 * -0.5, 0, Math.PI * 2); isi(rb); }
  if (g === "wolf" || g === "mullet") { const bawah = KY + KR * (g === "mullet" ? 1.0 : 0.9), lb = g === "mullet" ? KR * 0.72 : KR + 12;
    x.beginPath(); x.moveTo(KX - lb - sisi * 18, KY - 20);
    for (let i = 0; i <= 6; i++) x.lineTo(KX - lb + (i * lb * 2) / 6 - sisi * 18, bawah + (i % 2 ? -14 : 6));
    x.lineTo(KX + lb - sisi * 18, KY - 20); x.closePath(); isi(rb); }
  if (g === "sanggulRendah" && Math.abs(sisi) > 0.3) { x.beginPath(); x.arc(KX - Math.sign(sisi) * KR * 0.82, KY + KR * 0.42, 28, 0, Math.PI * 2); isi(rb); }
}
// Rambut tampak belakang per gaya. Dulu semua gaya jadi satu bola rambut yang sama; sekarang siluetnya beda:
// tudung pendek dengan tengkuk terlihat, bob rata sebatas rahang, panjang sampai punggung, kuncir, sanggul, kepang,
// cepol, keriting bergelombang, jabrik runcing, buzz tipis.
function lukisRambutBelakang(x, t, isi, rb) {
  const g = t.rambut;
  // tudung: busur dari garis rambut kanan, lewat ubun-ubun, ke garis rambut kiri, ditutup lengkung tengkuk
  const tudung = (R0, h, lekuk = 10, runcing = 0) => {
    const a = Math.asin(Math.min(0.95, (h * KR) / R0)); x.beginPath(); x.arc(KX, KY, R0, a, Math.PI - a, true);
    const yb = KY + Math.sin(a) * R0, xb = Math.cos(a) * R0;
    if (runcing) { x.quadraticCurveTo(KX - xb * 0.4, yb + lekuk, KX, yb + lekuk + runcing); x.quadraticCurveTo(KX + xb * 0.4, yb + lekuk, KX + xb, yb); }
    else x.quadraticCurveTo(KX, yb + lekuk * 2, KX + xb, yb);
    x.closePath();
  };
  const helai = (pts, w = 3.5) => { x.save(); x.strokeStyle = "rgba(20,15,30,0.35)"; x.lineWidth = w; x.beginPath(); pts.forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q))); x.stroke(); x.restore(); };
  if (g === "botak") return;
  if (g === "buzz") { x.save(); x.globalAlpha = 0.55; tudung(KR + 2, 0.5, 6); x.fillStyle = rb; x.fill(); x.restore(); x.lineWidth = 7; x.beginPath(); x.arc(KX, KY, KR, 0, Math.PI * 2); x.stroke(); return; }
  if (g === "cropFade" || g === "belahLicin" || g === "koma") {
    // sisi dan tengkuk tipis (fade) di bawah atap rambut yang lebih tebal
    x.save(); x.globalAlpha = 0.5; tudung(KR + 2, 0.55, 6); x.fillStyle = rb; x.fill(); x.restore();
    tudung(KR + (g === "koma" ? 9 : 6), g === "koma" ? 0.18 : 0.08, 4); isi(rb);
    helai([[KX - 20, KY - KR * 0.6], [KX - 14, KY - KR * 0.1]]); helai([[KX + 24, KY - KR * 0.55], [KX + 18, KY - KR * 0.05]]);
  }
  else if (g === "mullet" || g === "wolf") {
    tudung(KR + 6, 0.4, 6); isi(rb);
    const bawah = KY + KR * (g === "mullet" ? 1.05 : 0.92), lb = g === "mullet" ? KR * 0.74 : KR + 10;
    x.beginPath(); x.moveTo(KX - lb, KY); for (let i = 0; i <= 6; i++) x.lineTo(KX - lb + (i * lb * 2) / 6, bawah + (i % 2 ? -16 : 4)); x.lineTo(KX + lb, KY); x.closePath(); isi(rb);
    helai([[KX - 14, KY + 4], [KX - 18, bawah - 18]]); helai([[KX + 16, KY + 4], [KX + 20, bawah - 18]]);
  }
  else if (g === "sanggulRendah") {
    tudung(KR + 5, 0.42, 5); isi(rb); helai([[KX, KY - KR * 0.9], [KX, KY + KR * 0.2]]);
    x.beginPath(); x.arc(KX, KY + KR * 0.5, 32, 0, Math.PI * 2); isi(rb);
    x.save(); x.strokeStyle = "rgba(20,15,30,0.35)"; x.lineWidth = 3.5; x.beginPath(); x.arc(KX, KY + KR * 0.5, 18, 0.3, Math.PI * 1.7); x.stroke(); x.restore();
  }
  else if (["pendek", "poni", "belah", "belahTengah", "quiff"].includes(g)) {
    if (g === "quiff") { x.beginPath(); x.ellipse(KX + 6, KY - KR - 2, KR * 0.62, 26, 0.08, Math.PI, 0); isi(rb); }
    tudung(KR + 6, g === "belahTengah" ? 0.62 : 0.5, 8, 12); isi(rb);
    helai([[KX - 18, KY - KR * 0.2], [KX - 12, KY + KR * 0.4]]); helai([[KX + 22, KY - KR * 0.1], [KX + 16, KY + KR * 0.45]]);
  }
  else if (g === "jabrik") {
    x.beginPath(); const n = 7;
    for (let i = 0; i <= n; i++) { const a = Math.PI * (1.08 + (i / n) * 0.84), a2 = Math.PI * (1.08 + ((i + 0.5) / n) * 0.84);
      const p0 = [KX + Math.cos(a) * (KR + 4), KY + Math.sin(a) * (KR + 4)]; if (i === 0) x.moveTo(...p0); else x.lineTo(...p0);
      if (i < n) x.lineTo(KX + Math.cos(a2) * (KR + 30), KY + Math.sin(a2) * (KR + 30)); }
    x.closePath(); isi(rb); tudung(KR + 5, 0.45, 6, 10); isi(rb);
  }
  else if (g === "keriting" || g === "coily") {
    const n = g === "coily" ? 22 : 16, r2 = KR + (g === "coily" ? 8 : 14), a0 = 0.2, a1 = Math.PI - 0.2; x.beginPath();
    const titik = (k) => { const a = a0 - ((k / n) * (Math.PI * 2 - (a1 - a0))); return [KX + Math.cos(a) * r2, KY + Math.sin(a) * r2]; };
    x.moveTo(...titik(0));
    for (let k = 0; k < n; k++) { const [x0, y0] = titik(k), [x1, y1] = titik(k + 1), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, nx = mx - KX, ny = my - KY, nl = Math.hypot(nx, ny); x.quadraticCurveTo(mx + (nx / nl) * 20, my + (ny / nl) * 20, x1, y1); }
    const [xa, ya] = titik(n), [xb, yb] = titik(0);
    x.quadraticCurveTo((xa + xb) / 2 - 20, ya + 26, (xa + xb) / 2, ya + 14); x.quadraticCurveTo((xa + xb) / 2 + 20, yb + 26, xb, yb); x.closePath(); isi(rb);
  }
  else if (["bob", "panjang", "ikal", "bobRata", "bobFlip", "layerPanjang", "hime"].includes(g)) {
    const pendekB = ["bob", "bobRata", "bobFlip"].includes(g), bawah = pendekB ? KY + KR * 0.62 : KY + KR * 1.5, lebar = pendekB ? KR + 18 : KR + 12;
    x.beginPath(); x.moveTo(KX - lebar, bawah - 8); x.lineTo(KX - KR - 8, KY);
    x.arc(KX, KY, KR + 8, Math.PI, Math.PI * 2); x.lineTo(KX + lebar, bawah - 8);
    if (g === "ikal") { for (let i = 0; i <= 6; i++) { const xx = KX + lebar - (i * lebar * 2) / 6; x.quadraticCurveTo(xx + lebar / 6, bawah + (i % 2 ? 14 : -2), xx, bawah); } }
    else if (g === "layerPanjang") { x.lineTo(KX + lebar - 10, bawah - 10); x.lineTo(KX, bawah + 18); x.lineTo(KX - lebar + 10, bawah - 10); } // ujung V lembut
    else if (g === "panjang" || g === "hime") { x.quadraticCurveTo(KX + lebar - 4, bawah + 10, KX + lebar - 26, bawah + 10); x.lineTo(KX - lebar + 26, bawah + 10); x.quadraticCurveTo(KX - lebar + 4, bawah + 10, KX - lebar, bawah - 8); }
    else { x.lineTo(KX + lebar - 2, bawah + 4); x.lineTo(KX - lebar + 2, bawah + 4); }
    x.closePath(); isi(rb);
    if (g === "bobFlip") for (const s2 of [-1, 1]) { x.beginPath(); x.ellipse(KX + s2 * (lebar + 6), bawah - 2, 22, 12, s2 * -0.5, 0, Math.PI * 2); isi(rb); }
    helai([[KX, KY - KR * 0.7], [KX - 2, bawah - 6]]); helai([[KX - KR * 0.5, KY - KR * 0.3], [KX - KR * 0.6, bawah - 10]]); helai([[KX + KR * 0.5, KY - KR * 0.3], [KX + KR * 0.62, bawah - 10]]);
  }
  else if (g === "kuncir" || g === "kepang") {
    tudung(KR + 5, 0.38, 6); isi(rb);
    if (g === "kuncir") { x.beginPath(); x.moveTo(KX - 12, KY + 4); x.bezierCurveTo(KX - 34, KY + KR * 0.6, KX - 18, KY + KR * 1.3, KX + 4, KY + KR * 1.45); x.bezierCurveTo(KX + 20, KY + KR * 1.1, KX + 28, KY + KR * 0.5, KX + 12, KY + 4); x.closePath(); isi(rb); helai([[KX, KY + 16], [KX - 4, KY + KR * 1.2]]); }
    else { for (let i = 0; i < 6; i++) { x.beginPath(); x.ellipse(KX, KY + KR * 0.3 + i * 23, 17 - i, 15, 0, 0, Math.PI * 2); isi(rb); } x.fillStyle = "#c8775a"; x.beginPath(); x.roundRect(KX - 10, KY + KR * 0.3 + 6 * 23 - 12, 20, 9, 3); x.fill(); x.stroke(); }
    x.fillStyle = "#c8775a"; x.beginPath(); x.roundRect(KX - 13, KY - 6, 26, 12, 5); x.fill(); x.stroke();
  }
  else if (g === "sanggul") {
    tudung(KR + 5, 0.4, 6); isi(rb);
    x.beginPath(); x.arc(KX, KY - KR * 0.32, 38, 0, Math.PI * 2); isi(rb);
    x.save(); x.strokeStyle = "rgba(20,15,30,0.35)"; x.lineWidth = 3.5; x.beginPath(); x.arc(KX, KY - KR * 0.32, 22, 0.3, Math.PI * 1.7); x.stroke(); x.restore();
  }
  else if (g === "cepolDua" || g === "afroPuff") {
    tudung(KR + 4, 0.35, 5); isi(rb);
    if (g === "cepolDua") for (const s2 of [-1, 1]) { x.beginPath(); x.arc(KX + s2 * KR * 0.62, KY - KR * 0.92, 30, 0, Math.PI * 2); isi(rb); }
    else { x.beginPath(); x.arc(KX, KY - KR - 18, 54, 0, Math.PI * 2); isi(rb); x.fillStyle = "#c8775a"; x.beginPath(); x.roundRect(KX - 24, KY - KR - 2, 48, 11, 5); x.fill(); x.stroke(); }
  }
  else { tudung(KR + 5, 0.5, 8); isi(rb); }
  // kilap rambut
  x.save(); x.strokeStyle = "rgba(255,255,255,0.22)"; x.lineWidth = 9; x.beginPath(); x.arc(KX - 8, KY - 4, KR * 0.62, Math.PI * 1.12, Math.PI * 1.42); x.stroke(); x.restore();
}
// xb: kanvas terpisah untuk rambut di balik kepala. Kanvas itu digambar di balik badan, jadi rambut panjang tidak
// lagi menutupi tangan atau benda yang dipegang di depan dada (dulu ikut tergambar bersama kepala, paling depan).
export function lukisKepala(x, t, { lirik = 0, lirikY = 0, ekspresi = "netral", mulut = "diam", kedip = false, pandang = "depan", sisi = 0, kilau = "titik" }, xb = null) {
  x.clearRect(0, 0, KS, KS); x.lineCap = x.lineJoin = "round"; x.strokeStyle = TINTA; x.lineWidth = 7;
  const rb = hex(t.warnaRambut);
  const isi = (warna) => { x.fillStyle = warna; x.fill(); x.stroke(); };
  // rambut belakang (di balik kepala)
  if (xb) xb.clearRect(0, 0, KS, KS);
  if (pandang !== "belakang") {
    const xUtama = x; if (xb) { x = xb; x.lineCap = x.lineJoin = "round"; x.strokeStyle = TINTA; x.lineWidth = 7; }
    if (t.rambut === "kuncir") { x.beginPath(); x.ellipse(KX - sisi * 40 + (sisi >= 0 ? -KR * 0.98 : KR * 0.98), KY + 6, 26, 60, sisi >= 0 ? 0.45 : -0.45, 0, Math.PI * 2); isi(rb); }
    if (["bob", "panjang", "bobRata", "bobFlip", "layerPanjang", "hime"].includes(t.rambut)) { const bawah = ["panjang", "layerPanjang", "hime"].includes(t.rambut) ? KY + KR * 1.3 : KY + KR * 0.5; x.beginPath(); x.moveTo(KX - KR - 4, KY - 30); x.bezierCurveTo(KX - KR - 22, KY + 10, KX - KR - 14, bawah, KX - KR + 20, bawah + 6); x.lineTo(KX + KR - 20, bawah + 6); x.bezierCurveTo(KX + KR + 14, bawah, KX + KR + 22, KY + 10, KX + KR + 4, KY - 30); x.closePath(); isi(rb); }
    if (t.rambut === "sanggul") { x.beginPath(); x.arc(KX + sisi * 20, KY - KR - 18, 34, 0, Math.PI * 2); isi(rb); }
    rambutBalikKepala(x, t, sisi, isi, rb);
    if (t.rambut === "ikal") { // ikal panjang: tepi bergelombang sampai bahu
      const bawah = KY + KR * 1.25; x.beginPath(); x.moveTo(KX - KR - 4, KY - 30);
      for (let i = 0; i <= 5; i++) { const y = KY - 20 + ((bawah - KY + 20) * i) / 5; x.quadraticCurveTo(KX - KR - 30 + (i % 2) * 14, y - 10, KX - KR - 16 + (i % 2) * 8, y); }
      x.lineTo(KX + KR + 16, bawah); for (let i = 5; i >= 0; i--) { const y = KY - 20 + ((bawah - KY + 20) * i) / 5; x.quadraticCurveTo(KX + KR + 30 - (i % 2) * 14, y + 10, KX + KR + 16 - (i % 2) * 8, y); }
      x.lineTo(KX + KR + 4, KY - 30); x.closePath(); isi(rb);
    }
    if (t.rambut === "kepang") { // kepang: rangkaian ruas di balik kepala, keluar di satu sisi
      const arah = sisi >= 0 ? -1 : 1, x0 = KX + arah * (KR * 0.86) - sisi * 30;
      for (let i = 4; i >= 0; i--) { x.beginPath(); x.ellipse(x0 + arah * i * 5, KY + 20 + i * 26, 17 - i * 1.5, 18, arah * 0.2, 0, Math.PI * 2); isi(rb); }
      x.fillStyle = "#c8775a"; x.beginPath(); x.roundRect(x0 + arah * 25 - 9, KY + 20 + 5 * 26 - 14, 18, 9, 3); x.fill(); x.stroke();
    }
    if (t.rambut === "cepolDua") for (const s2 of [-1, 1]) { x.beginPath(); x.arc(KX + s2 * KR * 0.62 + sisi * 12, KY - KR * 0.92, 30, 0, Math.PI * 2); isi(rb); }
    if (t.rambut === "afroPuff") { x.beginPath(); const n = 12, r0 = 50, cx = KX + sisi * 14, cy = KY - KR - 22;
      for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2, a2 = ((k - 0.5) / n) * Math.PI * 2; if (k === 0) x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); else x.quadraticCurveTo(cx + Math.cos(a2) * (r0 + 14), cy + Math.sin(a2) * (r0 + 14), cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); }
      isi(rb); }
    x = xUtama;
  }
  // kepala
  x.beginPath(); x.arc(KX, KY, KR, 0, Math.PI * 2); isi("#ffffff");
  if (pandang === "belakang") {
    if (t.rambut === "hijab") {
      const wh = hex(t.warnaHijab);
      if (t.hijab === "turban") { lukisTurban(x, t, 0); aksesoriKepala(x, t, 0, true); return; }
      x.beginPath(); x.arc(KX, KY, KR + 12, 0, Math.PI * 2); isi(wh);
      if (t.topi) lukisTopi(x, t, 0, true);
      aksesoriKepala(x, t, 0, true);
      x.save(); x.strokeStyle = "rgba(30,20,50,0.18)"; x.lineWidth = 4; x.beginPath(); x.arc(KX, KY + 20, KR * 0.75, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); x.restore();
      return;
    }
    lukisRambutBelakang(x, t, isi, rb);
    if (t.topi) lukisTopi(x, t, 0, true);
    aksesoriKepala(x, t, 0, true);
    return;
  }
  if (t.rambut === "hijab" && t.hijab === "turban") { lukisTurban(x, t, sisi); }
  else if (t.rambut === "hijab") {
    const wh = hex(t.warnaHijab);
    x.beginPath(); x.arc(KX, KY, KR + 12, 0, Math.PI * 2); isi(wh);
    x.beginPath(); x.ellipse(KX + sisi * 26, KY + 14, KR * 0.74, KR * 0.84, 0, 0, Math.PI * 2); isi("#ffffff");
    // ciput: pita warna tipis di tepi dahi; bergo: dahi lebih rata karena busa
    if (t.ciput && t.hijab !== "bergo" && t.hijab !== "sport") { x.save(); x.strokeStyle = t.ciput; x.lineWidth = 6; x.beginPath(); x.ellipse(KX + sisi * 26, KY + 14, KR * 0.74 - 4, KR * 0.84 - 4, 0, Math.PI * 1.22, Math.PI * 1.78); x.stroke(); x.restore(); }
    if (t.hijab === "bergo") { x.save(); x.strokeStyle = "rgba(30,20,50,0.25)"; x.lineWidth = 3.5; x.beginPath(); x.moveTo(KX + sisi * 26 - 40, KY - KR * 0.6); x.quadraticCurveTo(KX + sisi * 26, KY - KR * 0.74, KX + sisi * 26 + 40, KY - KR * 0.6); x.stroke(); x.restore(); }
    x.save(); x.strokeStyle = "rgba(30,20,50,0.18)"; x.lineWidth = 4; x.beginPath(); x.arc(KX + sisi * 20, KY + 14, KR * 0.98, Math.PI * 1.2, Math.PI * 1.8); x.stroke(); x.restore();
  } else if (t.rambut !== "botak") { pathRambutAtas(x, t, sisi); isi(rb); hiasanRambutDepan(x, t, sisi, isi, rb); }
  // wajah
  const fx = KX + sisi * 34, fy = KY + 6;
  if (t.pipi) { x.fillStyle = "rgba(240,120,130,0.35)"; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(fx + s * 46, fy + 28, 15, 9, 0, 0, Math.PI * 2); x.fill(); } }
  x.fillStyle = TINTA;
  const jarakMata = 34 - Math.abs(sisi) * 6, alisMenyatu = [];
  for (const s of [-1, 1]) {
    const ex = fx + s * jarakMata, ey = fy - 6;
    // alis
    x.lineWidth = 6; x.beginPath();
    // alis menurut FACS: [ujung dalam, ujung luar], negatif = naik. Marah = V (dalam turun), sedih = dalam naik.
    const alis = { netral: [0, 0], senang: [-4, -2], kaget: [-13, -10], bosan: [5, 3], mikir: s < 0 ? [-11, -8] : [4, 4], kesal: [10, -4], sedih: [-10, 5], fokus: [5, 2], heran: [-12, -9], lelah: [-5, 5], bingung: s < 0 ? [-14, -10] : [6, 2] }[ekspresi] ?? [0, 0];
    const dalamX = s < 0 ? ex + 13 : ex - 13, luarX = s < 0 ? ex - 14 : ex + 14;
    // alis menyatu: dua alis dicatat lalu digambar sebagai satu garis bersambung sesudah putaran ini. Dulu jembatan
    // di tengah tidak ikut naik-turun raut, jadi saat kaget atau kesal alis terbaca tiga potong.
    if (t.alis === "menyatu") alisMenyatu.push([luarX, ey - 28 + alis[1] * 1.5], [dalamX + (s < 0 ? 4 : -4), ey - 28 + alis[0] * 1.5]);
    else { x.lineWidth = { tipis: 5, tebal: 11 }[t.alis] ?? 7.5; x.moveTo(luarX, ey - 28 + alis[1] * 1.5); x.lineTo(dalamX, ey - 28 + alis[0] * 1.5); x.stroke(); }
    x.lineWidth = 7;
    // perona mata tipis di kelopak atas
    if (t.eyeshadow && !kedip) { x.save(); x.globalAlpha = 0.5; x.fillStyle = t.eyeshadow; x.beginPath(); x.ellipse(ex, ey - 9, 14, 7, 0, Math.PI, 0); x.fill(); x.restore(); x.fillStyle = TINTA; }
    // catchlight: pantulan lampu di pupil, di sisi kanan atas untuk kedua mata (satu sumber cahaya). Ring light
    // memantul sebagai cincin (kilau "cincin", aktivitas talent). Mata sipit, lelah, bosan, setengah kedip, dan
    // senang (lengkung) tidak diberi: kelopaknya menutup bagian atas pupil.
    const pantul = (cx, cy, r) => { x.save(); x.fillStyle = x.strokeStyle = "#fff";
      if (kilau === "cincin") { x.lineWidth = Math.max(1.3, r * 0.17); x.beginPath(); x.arc(cx + r * 0.08, cy - r * 0.36, r * 0.34, 0, Math.PI * 2); x.stroke(); }
      else { x.beginPath(); x.arc(cx + r * 0.32, cy - r * 0.38, Math.max(1.6, r * 0.32), 0, Math.PI * 2); x.fill(); x.globalAlpha = 0.8; x.beginPath(); x.arc(cx - r * 0.3, cy + r * 0.4, Math.max(0.9, r * 0.13), 0, Math.PI * 2); x.fill(); }
      x.restore(); };
    // mata
    if (kedip === "setengah") { x.beginPath(); x.ellipse(ex + lirik * 4, ey + 4, 7, 4.5, 0, 0, Math.PI * 2); x.fill(); x.beginPath(); x.moveTo(ex - 10, ey); x.lineTo(ex + 10, ey); x.stroke(); }
    else if (kedip) { x.beginPath(); x.moveTo(ex - 9, ey + 2); x.lineTo(ex + 9, ey + 2); x.stroke(); }
    else if (ekspresi === "senang") { x.beginPath(); x.arc(ex, ey + 6, 9, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); }
    else if (ekspresi === "kaget") { x.fillStyle = "#fff"; x.beginPath(); x.arc(ex, ey, 12, 0, Math.PI * 2); x.fill(); x.stroke(); x.fillStyle = TINTA; x.beginPath(); x.arc(ex + lirik * 4, ey + lirikY * 4, 5, 0, Math.PI * 2); x.fill(); pantul(ex + lirik * 4, ey + lirikY * 4, 5); }
    else if (ekspresi === "lelah") { x.beginPath(); x.ellipse(ex + lirik * 4, ey + 5, 7, 4.5, 0, 0, Math.PI * 2); x.fill(); x.beginPath(); x.moveTo(ex - 10, ey + 1); x.lineTo(ex + 10, ey + 1); x.stroke(); }
    else if (ekspresi === "fokus") { x.beginPath(); x.ellipse(ex + lirik * 5, ey + 2 + lirikY * 4, 6.5, 8, 0, 0, Math.PI * 2); x.fill(); pantul(ex + lirik * 5, ey + 2 + lirikY * 4, 7); }
    else if (ekspresi === "heran") { x.beginPath(); x.ellipse(ex + lirik * 5, ey - 2, 8, 11, 0, 0, Math.PI * 2); x.fill(); pantul(ex + lirik * 5, ey - 2, 9); }
    else if (ekspresi === "bosan") { x.beginPath(); x.ellipse(ex + lirik * 4, ey + 3, 7, 6, 0, 0, Math.PI * 2); x.fill(); x.beginPath(); x.moveTo(ex - 11, ey - 3); x.lineTo(ex + 11, ey - 3); x.stroke(); }
    else if (t.mata === "sipit") { x.beginPath(); x.ellipse(ex + lirik * 4, ey + 2 + lirikY * 3, 8.5, 4.5, 0, 0, Math.PI * 2); x.fill(); }
    else if (t.mata === "besar") { x.beginPath(); x.ellipse(ex + lirik * 5, ey + lirikY * 4, 9.5, 12.5, 0, 0, Math.PI * 2); x.fill(); pantul(ex + lirik * 5, ey + lirikY * 4, 10.5); }
    else if (t.mata === "kecil") { x.beginPath(); x.ellipse(ex + lirik * 5, ey + lirikY * 4, 5.5, 7, 0, 0, Math.PI * 2); x.fill(); pantul(ex + lirik * 5, ey + lirikY * 4, 6); }
    else { x.beginPath(); x.ellipse(ex + lirik * 5, ey + lirikY * 4, 7.5, 10, 0, 0, Math.PI * 2); x.fill(); pantul(ex + lirik * 5, ey + lirikY * 4, 8.5);
      if (t.mata === "bulu") { x.lineWidth = 3.5; x.beginPath(); const lx = s < 0 ? ex - 7 : ex + 7; x.moveTo(lx, ey - 7); x.lineTo(lx + (s < 0 ? -6 : 6), ey - 12); x.stroke(); x.lineWidth = 7; } }
  }
  if (alisMenyatu.length === 4) {
    // urutan: luar kiri, dalam kiri, dalam kanan, luar kanan; pangkal hidung sedikit lebih rendah dari ujung dalam
    const [lk, dk, ld, dd] = alisMenyatu, tengah = [(dk[0] + dd[0]) / 2, Math.max(dk[1], dd[1]) + 2];
    x.lineWidth = 10; x.beginPath(); x.moveTo(...lk); x.lineTo(...dk); x.quadraticCurveTo(tengah[0], tengah[1], ...dd); x.lineTo(...ld); x.stroke(); x.lineWidth = 7;
  }
  // hidung
  { const hx = fx + sisi * 12, hy = fy + 18, arahH = sisi >= 0 ? 1 : -1;
    x.lineWidth = 5; x.fillStyle = TINTA;
    if (t.hidung === "titik") { x.beginPath(); x.arc(hx, hy, 3.8, 0, Math.PI * 2); x.fill(); }
    // hidung bulat: rona tanpa garis keliling, hanya lengkung bawah. Dulu lingkaran bergaris tebal di atas mulut
    // terbaca sebagai mulut kedua (hidung badut), apalagi saat mulut sedang terbuka "o".
    else if (t.hidung === "kancing") { x.fillStyle = "rgba(226,150,140,0.55)"; x.beginPath(); x.ellipse(hx, hy - 2, 7, 5, 0, 0, Math.PI * 2); x.fill(); x.lineWidth = 3.5; x.beginPath(); x.arc(hx, hy - 4, 6, 0.2 * Math.PI, 0.8 * Math.PI); x.stroke(); }
    else if (t.hidung === "kait") { x.beginPath(); x.moveTo(hx - arahH * 2, hy - 12); x.quadraticCurveTo(hx + arahH * 12, hy + 4, hx - arahH * 3, hy + 6); x.stroke(); }
    else if (t.hidung === "lebar") { x.beginPath(); x.moveTo(hx - 9, hy + 2); x.quadraticCurveTo(hx, hy + 9, hx + 9, hy + 2); x.stroke(); }
    x.lineWidth = 7; }
  // bintik dan tahi lalat
  if (t.bintik) { x.fillStyle = "rgba(150,90,60,0.55)"; for (const s2 of [-1, 1]) for (const [ox, oy] of [[-6, 0], [4, -4], [6, 6]]) { x.beginPath(); x.arc(fx + s2 * 44 + ox, fy + 20 + oy, 2.6, 0, Math.PI * 2); x.fill(); } }
  if (t.tahiLalat) { x.fillStyle = TINTA; x.beginPath(); x.arc(fx + t.tahiLalat[0], fy + t.tahiLalat[1], 3.2, 0, Math.PI * 2); x.fill(); }
  // brewok tipis di rahang
  if (t.brewok) { x.save(); x.strokeStyle = "rgba(60,50,60,0.16)"; x.lineWidth = 24; x.beginPath(); x.arc(KX + sisi * 12, KY + 4, KR - 14, 0.2 * Math.PI, 0.8 * Math.PI); x.stroke(); x.restore(); }
  // kacamata: bulat, kotak, atau hitam
  if (t.kacamata) {
    x.lineWidth = 5; x.strokeStyle = TINTA;
    for (const s2 of [-1, 1]) { const cx = fx + s2 * jarakMata, cy = fy - 4; x.beginPath();
      if (t.kacamataJenis === "kotak") x.roundRect(cx - 20, cy - 15, 40, 30, 6); else x.arc(cx, cy, t.kacamataJenis === "hitam" ? 20 : 19, 0, Math.PI * 2);
      if (t.kacamataJenis === "hitam") { x.fillStyle = "#2b2733"; x.fill(); x.save(); x.strokeStyle = "rgba(255,255,255,0.35)"; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - 8, cy - 8); x.lineTo(cx + 2, cy - 12); x.stroke(); x.restore(); x.beginPath(); x.arc(cx, cy, 20, 0, Math.PI * 2); }
      x.stroke(); }
    x.beginPath(); x.moveTo(fx - jarakMata + 19, fy - 6); x.lineTo(fx + jarakMata - 19, fy - 6); x.stroke(); x.lineWidth = 7;
  }
  // mulut
  const mx = fx + sisi * 4, my = fy + 40;
  x.fillStyle = "#7a3b46";
  if (t.lipstik) { x.strokeStyle = t.lipstik; x.lineWidth = 8.5; }
  const gm = t.gayaMulut ?? "biasa", warnaBibir = t.lipstik ?? "#c97b7b";
  // gigi atas: pita putih yang dipotong bentuk mulut
  const gigi = (jalur, yAtas, tebal) => { x.save(); x.clip(jalur); x.fillStyle = "#ffffff"; x.fillRect(mx - 30, yAtas, 60, tebal); x.restore(); };
  // lidah di dasar mulut terbuka
  const lidah = (jalur, yBawah) => { x.save(); x.clip(jalur); x.fillStyle = "#e07a86"; x.beginPath(); x.ellipse(mx + 2, yBawah, 12, 8, 0, 0, Math.PI * 2); x.fill(); x.restore(); };
  if (mulut === "buka") { const j = new Path2D(); j.ellipse(mx, my, 13, 11, 0, 0, Math.PI * 2); x.fill(j); if (gm === "gigi") gigi(j, my - 12, 6); if (gm === "tawa") lidah(j, my + 9); x.stroke(j); }
  else if (mulut === "lebar") {
    const w = gm === "tawa" ? 25 : 20, d = gm === "tawa" ? 34 : 26, j = new Path2D();
    j.moveTo(mx - w, my - 6); j.quadraticCurveTo(mx, my + d, mx + w, my - 6); j.closePath(); x.fill(j);
    if (gm === "gigi" || gm === "tawa") gigi(j, my - 8, 7); if (gm !== "kucing") lidah(j, my + d * 0.42); x.stroke(j);
  }
  else if (mulut === "o") { x.beginPath(); x.ellipse(mx, my, 8, 10, 0, 0, Math.PI * 2); x.fill(); x.stroke(); }
  else if (mulut === "senyum" && gm === "kucing") { x.beginPath(); x.arc(mx - 8, my - 4, 8, 0.1 * Math.PI, 0.95 * Math.PI); x.moveTo(mx + 16, my - 4); x.arc(mx + 8, my - 4, 8, 0.05 * Math.PI, 0.9 * Math.PI); x.stroke(); }
  else if (mulut === "senyum" && gm === "bibir") { x.fillStyle = warnaBibir; x.beginPath(); x.moveTo(mx - 16, my - 4); x.quadraticCurveTo(mx, my + 10, mx + 16, my - 4); x.quadraticCurveTo(mx, my + 2, mx - 16, my - 4); x.fill(); x.lineWidth = 4.5; x.stroke(); }
  else if (mulut === "senyum") { x.beginPath(); x.arc(mx, my - 14, 19, 0.22 * Math.PI, 0.78 * Math.PI); x.stroke(); }
  else if (mulut === "datar") { x.beginPath(); x.moveTo(mx - 12, my); x.lineTo(mx + 12, my); x.stroke(); }
  else if (mulut === "miring") { x.beginPath(); x.moveTo(mx - 12, my + 2); x.quadraticCurveTo(mx + 4, my + 2, mx + 14, my - 6); x.stroke(); }
  else if (mulut === "cemberut") { x.beginPath(); x.arc(mx, my + 14, 15, 1.2 * Math.PI, 1.8 * Math.PI); x.stroke(); }
  else if (gm === "bibir") { x.fillStyle = warnaBibir; x.beginPath(); x.ellipse(mx, my, 9, 5, 0, 0, Math.PI * 2); x.fill(); x.lineWidth = 4; x.stroke(); }
  else if (gm === "kucing") { x.beginPath(); x.arc(mx - 6, my - 2, 6, 0.1 * Math.PI, 0.95 * Math.PI); x.moveTo(mx + 12, my - 2); x.arc(mx + 6, my - 2, 6, 0.05 * Math.PI, 0.9 * Math.PI); x.stroke(); }
  else { x.beginPath(); x.moveTo(mx - 13, my); x.quadraticCurveTo(mx, my + 5, mx + 13, my); x.stroke(); }
  x.strokeStyle = TINTA; x.lineWidth = 7;
  if (t.kumis) { x.fillStyle = TINTA; x.globalAlpha = 0.85; x.beginPath(); x.ellipse(mx - 9, my - 15, 10, 4.5, 0.25, 0, Math.PI * 2); x.ellipse(mx + 9, my - 15, 10, 4.5, -0.25, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1; }
  if (t.jenggot) { x.fillStyle = hex(t.warnaRambut); x.lineWidth = 6; x.beginPath(); x.moveTo(mx - 26, my + 16); x.quadraticCurveTo(mx, my + 52, mx + 26, my + 16); x.quadraticCurveTo(mx, my + 28, mx - 26, my + 16); x.fill(); x.stroke(); x.lineWidth = 7; }
  if (t.lesung && (mulut === "senyum" || mulut === "lebar")) { x.lineWidth = 3.5; for (const s2 of [-1, 1]) { x.beginPath(); x.arc(mx + s2 * 26, my - 4, 4, 0, Math.PI); x.stroke(); } x.lineWidth = 7; }
  if (t.dagu) { x.lineWidth = 3.5; x.beginPath(); x.moveTo(mx - 4, KY + KR * 0.9); x.quadraticCurveTo(mx, KY + KR * 0.84, mx + 4, KY + KR * 0.9); x.stroke(); x.lineWidth = 7; }
  if (t.topi) lukisTopi(x, t, sisi);
  if (t.peci) lukisPeci(x, sisi);
  aksesoriKepala(x, t, sisi, false);
}
// Telinga tidak digambar; anting, TWS, dan headphone ditempel di titik telinga. Tampak depan telinga di tepi kepala.
// Makin menoleh, telinga yang menjauhi wajah bergeser ke tengah kepala (tampak samping: sedikit di belakang tengah),
// telinga di sisi wajah hilang di balik kepala. Dulu tampak samping memakai satu titik tetap yang jatuh di pipi.
function titikTelinga(sisi, belakang, hijab) {
  const s = belakang ? 0 : Math.min(1, Math.abs(sisi)), arah = sisi >= 0 ? 1 : -1, r = hijab ? KR + 10 : KR * 0.97, y = KY + 12;
  // tampak samping: telinga 0,4 jari-jari di belakang tengah, supaya tidak menimpa mata belakang atau bukaan wajah hijab
  const jauh = [KX - arah * r * (1 - (hijab ? 0.45 : 0.6) * s), y];
  if (s > 0.6) return [jauh];
  if (s < 0.05) return [[KX - r, y], [KX + r, y]];
  return s < 0.3 ? [jauh, [KX + arah * r, y]] : [jauh];
}
function aksesoriKepala(x, t, sisi, belakang) {
  const hijab = t.rambut === "hijab", titik = titikTelinga(sisi, belakang, hijab), arah = sisi >= 0 ? 1 : -1;
  const samping = !belakang && Math.abs(sisi) > 0.6;
  // rambut panjang menutup telinga dari belakang; anting dan TWS tidak pernah tampak di luar hijab
  const tertutup = hijab || (belakang && ["bob", "panjang", "ikal"].includes(t.rambut));
  x.strokeStyle = TINTA; x.lineWidth = 4.5;
  if (t.telinga === "anting" && !tertutup) for (const [ax, ay] of titik) {
    x.lineWidth = 3; x.beginPath(); x.moveTo(ax, ay + 2); x.lineTo(ax, ay + 10); x.stroke(); x.lineWidth = 4.5;
    x.fillStyle = "#d9b45a"; x.beginPath(); x.arc(ax, ay + 17, 6.5, 0, Math.PI * 2); x.fill(); x.stroke();
  }
  if ((t.telinga === "tws1" || t.telinga === "tws2") && !tertutup) for (const [i, [ax, ay]] of titik.entries()) {
    if (t.telinga === "tws1" && titik.length > 1 && i === 0) continue;
    x.fillStyle = "#f6f3ec"; x.beginPath(); x.arc(ax, ay, 8, 0, Math.PI * 2); x.fill(); x.stroke();
    x.beginPath(); x.roundRect(ax - 4, ay + 2, 8, 20, 4); x.fill(); x.stroke();
  }
  if (t.telinga === "headphone") {
    const atas = KR + (hijab ? 24 : 14);
    x.lineCap = "round";
    const bando = () => { x.beginPath();
      if (samping) { const [ax, ay] = titik[0]; x.moveTo(ax, ay - 20); x.quadraticCurveTo(ax - arah * 10, KY - KR * 0.75, ax + arah * 8, KY - atas); }
      else if (titik.length === 2) x.arc(KX, KY, atas, Math.PI * 1.06, Math.PI * 1.94);
      else { const [ax, ay] = titik[0]; x.moveTo(ax, ay - 20); x.quadraticCurveTo(ax - arah * 6, KY - KR * 1.05, KX + arah * KR * 0.5, KY - atas + 4); }
    };
    bando(); x.lineWidth = 14; x.strokeStyle = TINTA; x.stroke(); x.lineWidth = 7; x.strokeStyle = "#4a4652"; x.stroke();
    x.strokeStyle = TINTA; x.lineWidth = 5;
    for (const [ax, ay] of titik) { const lb = samping ? 34 : 26; x.fillStyle = "#3f3a48"; x.beginPath(); x.roundRect(ax - lb / 2, ay - 24, lb, 44, 12); x.fill(); x.stroke();
      if (!belakang) { x.fillStyle = "#d6a447"; x.beginPath(); x.arc(ax, ay - 2, 4, 0, Math.PI * 2); x.fill(); } }
  }
}
function lukisTurban(x, t, sisi) {
  // turban: kain melilit kepala dengan simpul di atas dahi; dahi, telinga, dan leher terbuka
  const wh = hex(t.warnaHijab); x.strokeStyle = TINTA; x.lineWidth = 7;
  x.fillStyle = wh; x.beginPath(); x.moveTo(KX - KR - 6, KY - 4); x.bezierCurveTo(KX - KR - 10, KY - KR * 1.5, KX + KR + 10, KY - KR * 1.5, KX + KR + 6, KY - 4);
  x.quadraticCurveTo(KX + sisi * 20, KY - KR * 0.5, KX - KR - 6, KY - 4); x.closePath(); x.fill(); x.stroke();
  x.fillStyle = hex(t.warnaHijab); x.beginPath(); x.ellipse(KX + sisi * 20, KY - KR * 0.66, 22, 16, 0, 0, Math.PI * 2); x.fill(); x.stroke();
  x.save(); x.strokeStyle = "rgba(30,20,50,0.25)"; x.lineWidth = 4; x.beginPath(); x.moveTo(KX - KR * 0.8, KY - KR * 0.5); x.quadraticCurveTo(KX, KY - KR * 1.1, KX + KR * 0.8, KY - KR * 0.5); x.stroke(); x.restore();
}
function lukisPeci(x, sisi) {
  x.fillStyle = "#1f1d26"; x.strokeStyle = TINTA; x.lineWidth = 6;
  x.beginPath(); x.roundRect(KX - KR * 0.64 + sisi * 8, KY - KR * 1.18, KR * 1.28, 50, 8); x.fill(); x.stroke();
  x.save(); x.strokeStyle = "rgba(255,255,255,0.25)"; x.lineWidth = 3; x.beginPath(); x.moveTo(KX - KR * 0.5 + sisi * 8, KY - KR * 1.08); x.lineTo(KX + KR * 0.5 + sisi * 8, KY - KR * 1.08); x.stroke(); x.restore();
}
function lukisTopi(x, t, sisi, belakang = false) {
  x.lineWidth = 7; x.strokeStyle = TINTA; x.fillStyle = hex(t.warnaTopi ?? t.baju2);
  if (t.topi === "helm") {
    // helm safety: kubah dengan rusuk tengah dan pinggiran keliling; di atas hijab ukurannya ikut kain
    const r = t.rambut === "hijab" ? KR + 12 : KR + 4, y0 = KY - KR * 0.34, d = belakang ? 0 : sisi * 14;
    x.beginPath(); x.moveTo(KX - r, y0); x.bezierCurveTo(KX - r * 1.02, KY - r * 1.45, KX + r * 1.02, KY - r * 1.45, KX + r, y0); x.closePath(); x.fill(); x.stroke();
    x.save(); x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 9; x.beginPath(); x.moveTo(KX + d, KY - r * 1.08); x.quadraticCurveTo(KX + d * 1.3, KY - r * 0.75, KX + d * 1.4, y0 - 4); x.stroke(); x.restore();
    x.beginPath(); x.roundRect(KX - r * 1.1 + (belakang ? 0 : sisi * 10), y0 - 6, r * 2.2 + (belakang ? 0 : Math.abs(sisi) * 16), 14, 7); x.fill(); x.stroke();
    return;
  }
  if (t.topi === "kupluk") { const y0 = KY - KR * 0.42; x.beginPath(); x.moveTo(KX - KR * 0.98, y0); x.bezierCurveTo(KX - KR, KY - KR * 1.4, KX + KR, KY - KR * 1.4, KX + KR * 0.98, y0); x.closePath(); x.fill(); x.stroke(); x.beginPath(); x.roundRect(KX - KR - 4, y0 - 6, KR * 2 + 8, 24, 10); x.fill(); x.stroke(); x.beginPath(); x.arc(KX, KY - KR * 1.12, 14, 0, Math.PI * 2); x.fill(); x.stroke(); }
  else if (t.topi === "bucket") { const y0 = KY - KR * 0.42; x.beginPath(); x.moveTo(KX - KR * 0.78, y0 - 14); x.bezierCurveTo(KX - KR * 0.8, KY - KR * 1.3, KX + KR * 0.8, KY - KR * 1.3, KX + KR * 0.78, y0 - 14); x.closePath(); x.fill(); x.stroke(); x.beginPath(); x.moveTo(KX - KR * 0.82, y0 - 16); x.lineTo(KX + KR * 0.82, y0 - 16); x.lineTo(KX + KR * 1.18, y0 + 10); x.quadraticCurveTo(KX, y0 + 20, KX - KR * 1.18, y0 + 10); x.closePath(); x.fill(); x.stroke(); }
  else if (t.topi === "barista") { x.beginPath(); x.ellipse(KX + sisi * 10, KY - KR * 0.55, KR * 1.12, 16, 0, 0, Math.PI * 2); x.fill(); x.stroke(); x.beginPath(); x.arc(KX, KY - KR * 0.55, KR * 0.78, Math.PI, Math.PI * 2); x.closePath(); x.fill(); x.stroke(); }
  else { const y0 = KY - KR * 0.48; x.beginPath(); x.moveTo(KX - KR * 0.9, y0); x.bezierCurveTo(KX - KR * 0.95, KY - KR * 1.28, KX + KR * 0.95, KY - KR * 1.28, KX + KR * 0.9, y0); x.closePath(); x.fill(); x.stroke(); if (belakang) { x.beginPath(); x.roundRect(KX - 22, y0 - 4, 44, 12, 6); x.fill(); x.stroke(); return; } x.beginPath(); x.ellipse(KX + (sisi >= 0 ? 1 : -1) * (48 + Math.abs(sisi) * 26), y0 + 2, 58, 11, (sisi >= 0 ? 1 : -1) * 0.05, 0, Math.PI * 2); x.fill(); x.stroke(); }
}

// ---------- pose ----------
// Sudut radian, 0 = lurus ke bawah. Tampak depan: lengan/kaki positif = keluar dari badan, negatif = ke tengah.
// Tampak samping: positif = ke depan (arah hadap). la/ra = [lengan atas, lengan bawah relatif], ll/rl = [paha, lutut].
// Siku dinormalkan ke (-pi, pi]: garuk dulu ditulis -4,6 rad (sama dengan +1,68), jadi saat berpindah pose lengan
// bawah berputar hampir satu lingkaran melewati dada, terlihat seperti tangan menggulung ke tengah.
const sikuWajar = (a) => (a ? [a[0], ((((a[1] + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI] : a);
const P = (o) => { const p = { badan: 0, kepala: 0, turun: 0, la: [0.16, 0.02], ra: [0.16, 0.02], ll: [0.05, 0], rl: [0.05, 0], angkatL: 0, angkatR: 0, benda: null, duduk: 0, jongkok: 0, meja: null, papan: 0, panel: 0, prop: null, depanLa: null, depanRa: null, silang: 0, sisi: 0, bebasSiku: 0, maju: 0, majuKanan: 0, majuKiri: 0, ...o };
  for (const k of ["la", "ra", "depanLa", "depanRa"]) p[k] = sikuWajar(p[k]); return p; };
// Katalog aktivitas di berkas lain mendaftarkan pose, langkah aktivitas, benda di tangan, dan properti lantai lewat daftar().
export const BENDA = {}, PROP = {}, SEREMPAK = new Set(), SERAGAM = {};
export function daftar({ pose = {}, aktivitas = {}, benda = {}, prop = {}, serempak = [], seragam = {} }) {
  for (const n of serempak) SEREMPAK.add(n); Object.assign(SERAGAM, seragam);
  for (const [n, d] of Object.entries(pose)) POSE[n] = P(d);
  Object.assign(AKTIVITAS, aktivitas); Object.assign(BENDA, benda); Object.assign(PROP, prop);
}
export const POSE = {
  diam: P({}),
  geserKiri: P({ badan: -0.04, kepala: 0.05, ll: [0.1, 0], rl: [0.0, 0.08], turun: 2 }),
  geserKanan: P({ badan: 0.04, kepala: -0.05, rl: [0.1, 0], ll: [0.0, 0.08], turun: 2 }),
  lipat: P({ la: [0.25, -2.05], ra: [0.28, -2.1], kepala: 0.04, silang: 1 }),
  pinggang: P({ la: [0.85, -2.0], ra: [0.18, 0.02], badan: -0.04, kepala: 0.08 }),
  pinggangDua: P({ la: [0.85, -2.0], ra: [0.85, -2.0], kepala: -0.04 }),
  hp: P({ la: [0.12, -2.45], ra: [0.14, -2.5], kepala: 0.2, benda: "hp" }),
  hpTelinga: P({ ra: [0.5, -3.0], kepala: -0.12, benda: "hpTelinga" }),
  tunjuk: P({ ra: [2.2, 0.15], kepala: -0.1, badan: -0.04 }),
  garuk: P({ ra: [1.9, -4.6], kepala: 0.12 }),
  dagu: P({ ra: [0.35, -2.8], la: [0.3, -2.0], kepala: 0.1, silang: 1 }),
  lambai: P({ ra: [2.5, -0.5], kepala: -0.08 }),
  // menyapa: telapak terbuka melambai kiri-kanan di samping kepala
  // (lengan atas terangkat ke samping, lengan bawah tegak berayun keluar-masuk; dulu lengan bawah menekuk ke dalam
  // sehingga tangan menyapu di atas kepala dan lengkungnya terlihat patah dari sudut serong)
  sapa1: P({ ra: [1.85, 0.95], bebasSiku: 1, kepala: -0.08, badan: -0.02 }),
  sapa2: P({ ra: [1.85, 0.45], bebasSiku: 1, kepala: -0.1, badan: -0.03 }),
  // duduk (kaki diatur di lukisBadan); lengan di pangkuan, di meja, atau memegang sesuatu
  dudukSantai: P({ duduk: 1, la: [0.1, -0.9], ra: [0.12, -0.8], badan: -0.05, kepala: 0.04 }),
  dudukHp: P({ duduk: 1, la: [0.12, -2.2], ra: [0.14, -2.3], kepala: 0.2, benda: "hp" }),
  dudukMinum: P({ duduk: 1, la: [0.1, -0.9], ra: [0.3, -2.2], benda: "gelas" }),
  dudukBersandar: P({ duduk: 1, la: [0.3, -0.6], ra: [0.32, -0.6], badan: -0.12, kepala: -0.06 }),
  ketik1: P({ duduk: 1, meja: "laptop", la: [0.32, -1.75], ra: [0.3, -1.63], kepala: 0.12, badan: 0.04 }),
  ketik2: P({ duduk: 1, meja: "laptop", la: [0.3, -1.63], ra: [0.33, -1.77], kepala: 0.12, badan: 0.04 }),
  ketikPikir: P({ duduk: 1, meja: "laptop", la: [0.3, -1.55], ra: [0.32, -2.75], kepala: 0.06 }),
  // presentasi: menunjuk papan di samping kanan, lalu bicara ke penonton
  tunjukPapan: P({ papan: 1, ra: [1.55, 0.02], kepala: -0.12, badan: 0.03 }),
  tunjukPapan2: P({ papan: 1, ra: [1.85, -0.2], kepala: -0.16, badan: 0.04 }),
  presentasiBicara: P({ papan: 1, la: [0.3, -1.6], ra: [0.28, -1.9], kepala: 0.04 }),
  // mencatat: buku di tangan kiri, pena di kanan
  catat1: P({ la: [0.22, -1.95], ra: [0.2, -1.75], kepala: 0.22, benda: "buku" }),
  catat2: P({ la: [0.22, -1.95], ra: [0.24, -1.85], kepala: 0.22, benda: "buku" }),
  catatLihat: P({ la: [0.22, -1.95], ra: [0.12, -0.3], kepala: -0.06, benda: "buku" }),
  // merekam dengan HP mendatar dan memotret dengan kamera: dua tangan di depan dada atau wajah
  rekam: P({ la: [0.42, -2.4], ra: [0.42, -2.4], kepala: 0.02, benda: "hpRekam" }),
  rekamGeser: P({ la: [0.48, -2.3], ra: [0.38, -2.5], kepala: -0.04, badan: 0.04, benda: "hpRekam" }),
  // memotret: siku terangkat ke samping supaya dari belakang pun terbaca sedang memegang kamera di mata
  potret: P({ la: [0.92, -3.0], ra: [0.92, -3.0], kepala: 0.04, benda: "kamera" }),
  baca: P({ la: [0.24, -2.1], ra: [0.24, -2.1], kepala: 0.24, benda: "bukuBuka" }),
  bacaBalik: P({ la: [0.26, -2.2], ra: [0.4, -1.4], kepala: 0.2, benda: "bukuBuka" }),
  // mengoperasikan panel: dua tangan maju bergantian menekan
  operasi1: P({ panel: 1, la: [0.62, -1.42], ra: [0.5, -1.2], kepala: 0.18, badan: 0.06 }),
  operasi2: P({ panel: 1, la: [0.5, -1.2], ra: [0.64, -1.45], kepala: 0.18, badan: 0.06 }),
  // mengamati: condong, tangan di dagu, atau tangan di pinggang sambil memiringkan kepala
  amati: P({ badan: 0.07, kepala: 0.1, la: [0.3, -2.0], ra: [0.32, -2.85], silang: 1 }),
  amatiPinggang: P({ badan: 0.03, kepala: -0.12, la: [0.85, -2.0], ra: [0.85, -2.0] }),
  bawaKotak: P({ la: [0.3, -1.35], ra: [0.3, -1.35], benda: "kotak" }),
  minum1: P({ ra: [0.3, -2.2], benda: "gelas" }),
  minum2: P({ ra: [0.25, -3.0], kepala: -0.25, benda: "gelasMinum" }),
  bicara1: P({ la: [0.22, -1.75], kepala: 0.06 }),
  bicara2: P({ la: [0.3, -1.55], ra: [0.26, -1.95], kepala: -0.05, badan: 0.03 }),
  bicara3: P({ ra: [0.24, -1.6], kepala: 0.1 }),
  bicara4: P({ la: [0.2, -2.0], ra: [0.2, -2.0], kepala: -0.08, turun: 3 }),
  angkatBahu: P({ la: [0.45, -1.35], ra: [0.45, -1.35], kepala: 0.1, turun: -4 }),
  ketuk1: P({ ra: [0.3, -2.25], kepala: 0.15 }),
  ketuk2: P({ ra: [0.32, -1.95], kepala: 0.15 }),
  lihatJam: P({ la: [0.25, -2.3], ra: [0.3, -2.0], kepala: 0.22 }),
  regang: P({ la: [2.7, 0.3], ra: [2.7, 0.3], kepala: -0.15, turun: -6 }),
  saku: P({ la: [0.08, -0.32], ra: [0.08, -0.32], badan: 0.02 }),
  condong: P({ badan: -0.08, kepala: -0.1, ll: [0.14, 0], rl: [-0.02, 0.1], la: [0.3, -0.2], ra: [0.1, 0.02] }),
  tanganBelakang: P({ la: [-0.15, 0.5], ra: [-0.15, 0.5], kepala: 0.06 }),
  dengar: P({ kepala: 0.14, la: [0.12, 0.02], ra: [0.3, -2.0] }),
  tertawa: P({ badan: 0.06, kepala: -0.2, la: [0.4, -1.9], ra: [0.5, -0.6], turun: 4 }),
  ambil1: P({ turun: 18, badan: 0.15, ra: [0.45, -0.5], kepala: 0.12 }),
  ambil2: P({ ra: [0.25, -2.6], kepala: -0.06, benda: "gelas" }),
  // jalan tampak depan/belakang: lutut naik bergantian, lengan mengayun kecil
  jdA: P({ angkatL: 1, la: [0.12, -0.18], ra: [0.14, 0.06], turun: -3, badan: 0.015 }),
  jdB: P({ turun: 3 }),
  jdC: P({ angkatR: 1, ra: [0.12, -0.18], la: [0.14, 0.06], turun: -3, badan: -0.015 }),
  // jalan tampak samping: empat kunci klasik (kontak, turun, lewat, naik)
  jsKontak: P({ ll: [0.42, 0.05], rl: [-0.38, 0.12], la: [-0.42, 0.25], ra: [0.42, 0.3], badan: 0.05 }),
  jsTurun: P({ turun: 9, ll: [0.24, 0.22], rl: [-0.22, 0.5], la: [-0.25, 0.25], ra: [0.25, 0.3], badan: 0.07 }),
  jsLewat: P({ ll: [0.0, 0.04], rl: [0.18, 1.05], la: [0, 0.2], ra: [0, 0.2], badan: 0.05 }),
  jsNaik: P({ turun: -7, ll: [-0.24, 0.02], rl: [0.38, 0.5], la: [0.3, 0.3], ra: [-0.3, 0.2], badan: 0.04 }),
};
const tukar = (p) => ({ ...p, ll: p.rl, rl: p.ll, la: p.ra, ra: p.la, angkatL: p.angkatR, angkatR: p.angkatL });
POSE.lsKontak = P({ ll: [0.62, 0.15], rl: [-0.55, 0.85], la: [-0.55, 1.45], ra: [0.55, 1.35], badan: 0.2, turun: 4 });
POSE.lsTurun = P({ ll: [0.2, 0.35], rl: [-0.2, 1.4], la: [-0.25, 1.5], ra: [0.25, 1.4], badan: 0.22, turun: 12 });
POSE.lsLewat = P({ ll: [-0.1, 0.25], rl: [0.6, 1.6], la: [0.1, 1.5], ra: [-0.1, 1.5], badan: 0.22, turun: 2 });
POSE.lsTerbang = P({ ll: [-0.45, 0.7], rl: [0.85, 1.1], la: [0.45, 1.45], ra: [-0.45, 1.45], badan: 0.2, turun: -14 });
// Lari tampak depan. Lengan berayun maju-mundur, bukan ke samping, jadi dari depan yang terlihat hanya memendeknya:
// lengan yang maju (berlawanan dengan lutut yang naik) menekuk sekitar 75 derajat, tangan setinggi dada bawah dan
// tidak menyeberangi garis tengah; lengan yang mundur hampir lurus ke bawah, tangan di samping pinggul. Lutut yang
// naik memendek ke arah kamera, kaki menapak dekat garis tengah. Badan paling tinggi saat melayang (A, C) dan
// paling rendah saat menapak (B). Rujukan: Outside Run dan Canadian Running (tangan tidak menyeberang garis tengah),
// Yegian 2019 (siku menekuk saat lari), Adobe run cycle (urutan kontak, turun, lewat, naik).
const LENGAN_MAJU = [0.15, -1.95], LENGAN_MUNDUR = [0.3, -0.25];
POSE.ldA = P({ angkatL: 4.5, ll: [-0.03, 0], ra: LENGAN_MAJU, majuKanan: 0.35, la: LENGAN_MUNDUR, majuKiri: 0.25, turun: -10, badan: 0.03 });
POSE.ldB = P({ turun: 8, la: [0.35, -0.8], ra: [0.35, -0.8], maju: 0.3 }); // kedua tangan lewat di sisi badan, tidak bertemu di tengah
POSE.ldC = P({ angkatR: 4.5, rl: [-0.03, 0], la: LENGAN_MAJU, majuKiri: 0.35, ra: LENGAN_MUNDUR, majuKanan: 0.25, turun: -10, badan: -0.03 });
const LARI_SAMPING = ["lsKontak", "lsTurun", "lsLewat", "lsTerbang"], LARI_DEPAN = ["ldA", "ldB", "ldC", "ldB"];
const SAMPING = ["jsKontak", "jsTurun", "jsLewat", "jsNaik"];
const DEPAN = ["jdA", "jdB", "jdC", "jdB"];
function campurPose(a, b, t) {
  const o = {};
  // lengan khusus tampak depan/belakang (depanLa, depanRa): pose yang tidak punya diisi lengan biasanya
  const isi = (p, k) => p[k] ?? (k === "depanLa" ? p.la : k === "depanRa" ? p.ra : p[k]);
  for (const k of Object.keys(a)) {
    if ((k === "depanLa" || k === "depanRa") && (a[k] || b[k])) { const pa = isi(a, k), pb = isi(b, k); o[k] = pa.map((v, i) => lerp(v, pb[i], t)); }
    else if (Array.isArray(a[k]) && Array.isArray(b[k])) o[k] = a[k].map((v, i) => lerp(v, b[k][i], t));
    else if (typeof a[k] === "number") o[k] = lerp(a[k], b[k], t);
    else o[k] = t < 0.5 ? a[k] : b[k];
  }
  return o;
}

// ---------- tabung anggota badan ----------
// Jalur bahu-siku-tangan (atau pangkal-lutut-tumit) dengan sendi dibulatkan, lalu diberi lebar yang meruncing.
function jalurSendi(a, b, c, bulat = 0.35) {
  const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
  const r = Math.min(l1, l2) * bulat;
  const p1 = [b[0] + ((a[0] - b[0]) * r) / (l1 || 1), b[1] + ((a[1] - b[1]) * r) / (l1 || 1)];
  const p2 = [b[0] + ((c[0] - b[0]) * r) / (l2 || 1), b[1] + ((c[1] - b[1]) * r) / (l2 || 1)];
  const pts = [];
  for (let i = 0; i <= 6; i++) pts.push([lerp(a[0], p1[0], i / 6), lerp(a[1], p1[1], i / 6)]);
  for (let i = 1; i <= 8; i++) { const u = i / 8, v = 1 - u; pts.push([v * v * p1[0] + 2 * v * u * b[0] + u * u * p2[0], v * v * p1[1] + 2 * v * u * b[1] + u * u * p2[1]]); }
  for (let i = 1; i <= 6; i++) pts.push([lerp(p2[0], c[0], i / 6), lerp(p2[1], c[1], i / 6)]);
  const d = [0]; for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = d[d.length - 1] || 1;
  return pts.map((q, i) => ({ x: q[0], y: q[1], t: d[i] / L }));
}
function potongJalur(j, t0, t1) {
  const di = (t) => { for (let i = 1; i < j.length; i++) if (j[i].t >= t) { const a = j[i - 1], b = j[i], u = (t - a.t) / (b.t - a.t || 1); return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), t }; } return j[j.length - 1]; };
  return [di(t0), ...j.filter((q) => q.t > t0 && q.t < t1), di(t1)];
}
// lebar(t) dalam piksel; tutup bulat di kedua ujung; isi warna lalu garis tinta
function tabung(x, j, lebar, warna, garis = 5.5, tutupAkhir = true, tutupAwal = true, garisAwal = true) {
  const n = j.length, kiri = [], kanan = [];
  for (let i = 0; i < n; i++) {
    const a = j[Math.max(0, i - 1)], b = j[Math.min(n - 1, i + 1)];
    let tx = b.x - a.x, ty = b.y - a.y; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const w = lebar(j[i].t) / 2; j[i].nx = -ty; j[i].ny = tx; j[i].w = w;
    kiri.push([j[i].x - ty * w, j[i].y + tx * w]); kanan.push([j[i].x + ty * w, j[i].y - tx * w]);
  }
  const tutup = (q, dari) => { const out = []; const a0 = Math.atan2(q.ny, q.nx); for (let k = 0; k <= 8; k++) { const ang = a0 + (dari ? Math.PI - (Math.PI * k) / 8 : -(Math.PI * k) / 8); out.push([q.x + Math.cos(ang) * q.w, q.y + Math.sin(ang) * q.w]); } return out; };
  const path = new Path2D();
  kiri.forEach((q, i) => (i ? path.lineTo(...q) : path.moveTo(...q)));
  if (tutupAkhir) tutup(j[n - 1], false).forEach((q) => path.lineTo(...q)); else path.lineTo(...kanan[n - 1]);
  for (let i = n - 1; i >= 0; i--) path.lineTo(...kanan[i]);
  if (tutupAwal) tutup(j[0], true).forEach((q) => path.lineTo(...q));
  path.closePath();
  x.fillStyle = warna; x.fill(path);
  if (garis) {
    x.lineWidth = garis; x.strokeStyle = TINTA;
    if (tutupAwal && garisAwal) x.stroke(path);
    else { // garis tepi tanpa sisi potongan di awal
      const g = new Path2D(); kiri.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
      if (tutupAkhir) tutup(j[n - 1], false).forEach((q) => g.lineTo(...q)); else g.lineTo(...kanan[n - 1]);
      for (let i = n - 1; i >= 0; i--) g.lineTo(...kanan[i]); x.stroke(g);
    }
  }
  return j;
}

// ---------- badan ----------
const CW = 420, CH = 640, TANAH = 612, SOL = 18; // SOL: tumit ke dasar sepatu (pusat +5, jari 10, garis 3)
function lukisBadan(x, t, p, pandang, balik, kepala, napas, waktu, kepalaBelakang = null) {
  x.clearRect(0, 0, CW, CH); x.save();
  if (balik) { x.translate(CW, 0); x.scale(-1, 1); }
  x.lineCap = x.lineJoin = "round"; x.strokeStyle = TINTA;
  const samping = pandang === "samping", belakang = pandang === "belakang", depan = !samping && !belakang;
  const tg = t.tinggi, lb = t.lebar;
  const G = GAYA, karet = G === "a", bongsor = G === "c";
  const KAKI = 150 * tg * (bongsor ? 0.72 : karet ? 1.04 : 1), PAHA = KAKI * 0.5, BETIS = KAKI * 0.5;
  const mB = { pir: [0.92, 1.3], kotak: [1, 1.05], segitiga: [1.12, 0.8] }[karet ? "pir" : t.bentuk ?? "kotak"];
  const kuat = bongsor || karet ? 1 : 0.45, bahuK = 1 + (mB[0] - 1) * kuat, bawahK = 1 + (mB[1] - 1) * kuat;
  if (p.sq) { x.translate(CW / 2, TANAH); x.scale(1 + p.sq * 0.8, 1 - p.sq); x.translate(-CW / 2, -TANAH); }
  const pinggul = [CW / 2, TANAH - KAKI + p.turun];
  const tinggiKaki = (q, ang) => Math.cos(q[0]) * PAHA * (1 - ang * 0.06) + Math.cos(q[0] - q[1]) * BETIS * (1 - ang * 0.1);
  const lebih = pinggul[1] + Math.max(tinggiKaki(p.ll, samping ? 0 : p.angkatL), tinggiKaki(p.rl, samping ? 0 : p.angkatR)) - TANAH;
  // dF: seberapa duduk (0 berdiri, 1 duduk), dibatasi lajunya di pembaruan pose. Pinggul turun dan kaki menekuk
  // bertahap; gambar kursi, kain, dan tempurung lutut tetap mengikuti setengah jalan (duduk).  Dulu pinggul dan kaki
  // berpindah dalam satu bingkai begitu campuran pose melewati 0,5.
  const dF = Math.max(0, Math.min(1, p.duduk ?? 0)), dH = dF * dF * (3 - 2 * dF), duduk = dF > 0.5, TINGGI_DUDUK = BETIS + 12;
  const jongkok = (p.jongkok ?? 0) > 0.5;
  const yBerdiri = pinggul[1] - Math.max(0, lebih);
  if (jongkok && !dF) pinggul[1] = TANAH - BETIS * 0.78 + p.turun * 0.3;
  else pinggul[1] = yBerdiri + (TANAH - TINGGI_DUDUK + p.turun * 0.3 - yBerdiri) * dH;
  const longgar = t.atasan === "kausOversize" || t.atasan === "hoodie" || t.luaran === "rompiPuffer" ? 1.08 : 1;
  const tinggiBaju = 118 * tg * napas * (bongsor ? 1.06 : 1), lebarBaju = (samping ? 54 : 78) * lb * longgar * (bongsor ? 1.45 : karet ? 1.08 : 1);
  const leher = [pinggul[0] + Math.sin(p.badan) * tinggiBaju, pinggul[1] - Math.cos(p.badan) * tinggiBaju];
  const ke = (o, a, pj) => [o[0] + Math.sin(a) * pj, o[1] + Math.cos(a) * pj];
  const shade = (c, f0 = 0.78) => { const v = parseInt(c.slice(1), 16); const f = (s) => Math.round(((v >> s) & 255) * f0); return `rgb(${f(16)},${f(8)},${f(0)})`; };
  const terang = (c, k = 0.35) => { const v = parseInt(c.slice(1), 16); const f = (s) => Math.round(((v >> s) & 255) + (255 - ((v >> s) & 255)) * k); return `rgb(${f(16)},${f(8)},${f(0)})`; };
  const rok = ["rokMidi", "rokLipit", "gamis", "rokPensil", "rokPlisket"].includes(t.bawahan);
  const gamis = t.bawahan === "gamis", tunik = t.atasan === "tunik";
  const warnaAtas = hex(t.baju), warnaLuar = t.luaran ? hex(t.baju2) : null, warnaBawah = hex(t.celana);
  const lututDepan = [];
  const garisTipis = (pts, w = 3, warna = "rgba(30,20,50,0.28)") => { x.strokeStyle = warna; x.lineWidth = w; x.beginPath(); pts.forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q))); x.stroke(); };

  // ---- kaki: sepatu dulu, lalu celana berkelim datar di atasnya ----
  const kaki = (a, sisi, angkat, gelap) => {
    const k = samping ? 1 : sisi, pang = [pinggul[0] + (samping ? 0 : sisi * (bongsor ? 24 : 15) * lb), pinggul[1]];
    const aPaha = a[0] * k, aBetis = (a[0] - a[1]) * k;
    let lutut = ke(pang, aPaha, PAHA * (1 - angkat * 0.06)), tumit = ke(lutut, aBetis, BETIS * (1 - angkat * 0.1));
    if (jongkok) {
      // jongkok: tampak samping lutut naik ke depan dan tumit di bawah pinggul; tampak depan lutut membuka ke samping
      if (samping) { lutut = [pang[0] + PAHA * 0.8, pang[1] - 14]; tumit = [pang[0] + (gelap ? 4 : 14), TANAH]; }
      else { lutut = [pang[0] + sisi * 34, pang[1] + 4]; tumit = [pang[0] + sisi * 16, TANAH]; }
    }
    if (dF > 0) {
      const lutS = ke([pang[0], yBerdiri], aPaha, PAHA * (1 - angkat * 0.06)), tumS = ke(lutS, aBetis, BETIS * (1 - angkat * 0.1));
      // duduk: tampak samping paha mendatar ke depan dan betis tegak; tampak depan paha memendek ke arah kamera
      if (samping) { lutut = [pang[0] + PAHA * 0.95, pang[1] + 6]; tumit = [lutut[0] + (gelap ? -6 : 4), TANAH]; }
      else {
        // tampak depan/belakang: paha mengarah ke kamera jadi nyaris tak terlihat; lutut sedikit di bawah pinggul,
        // tulang kering tegak. Tampak depan diberi tempurung lutut (digambar sesudah panggul) supaya terbaca duduk.
        // Dengan rok/gamis lutut dirapatkan (4 px, bukan 21): dulu kaki duduk membuka keluar dari sisi rok seperti rok
        // robek; kini kaki tetap di dalam lebar kain dan betis keluar dari BAWAH ujung rok.
        const buka = rok || gamis ? 4 : 21;
        lutut = [pang[0] + sisi * buka, pang[1] + 16]; tumit = [lutut[0] + sisi * (rok || gamis ? 1 : 5), TANAH];
        if (duduk && depan && !rok && !gamis) lututDepan.push({ lutut, sisi });
      }
      // peralihan: kaki berdiri (telapak tetap di lantai) ke kaki duduk
      if (dH < 1) { lutut = lutS.map((v, i) => v + (lutut[i] - v) * dH); tumit = tumS.map((v, i) => v + (tumit[i] - v) * dH); }
    }
    const jk = jalurSendi(pang, lutut, tumit, karet ? 1 : 0.45);
    // sepatu
    const jenisS = t.sepatuJenis, tebalSol = { sneakerChunky: 9, boots: 7, loafer: 4, pantofel: 3, flat: 2, safety: 10, chelsea: 6, slipOn: 5, maryJane: 3, pump: 3 }[jenisS] ?? 6;
    const tinggiAtas = { boots: 20, loafer: 5, pantofel: 6, flat: 3, safety: 17, chelsea: 22, slipOn: 6, maryJane: 4, pump: 2 }[jenisS] ?? 8;
    const runcing = jenisS === "pump" ? 6 : 0, lebarS = jenisS === "safety" ? 1.18 : jenisS === "pump" ? 0.78 : jenisS === "maryJane" || jenisS === "flat" ? 0.86 : 1;
    const bS = karet ? 1.3 : bongsor ? 1.2 : 1, yb = tumit[1] + 15, yt = tumit[1] - tinggiAtas * bS;
    const sp = new Path2D();
    if (samping) {
      const hl = tumit[0] - 11 * bS, tj = tumit[0] + (t.sepatuJenis === "pantofel" ? 34 : jenisS === "safety" ? 31 : 28) * bS + runcing;
      sp.moveTo(hl + 3, yb); sp.lineTo(tj - 7, yb); sp.quadraticCurveTo(tj + 3, yb, tj, yb - 10 * bS);
      sp.quadraticCurveTo(tj - 6, yt + 6, tumit[0] + 6, yt); sp.lineTo(hl + 1, yt); sp.quadraticCurveTo(hl - 3, yt, hl - 3, yb - 7); sp.quadraticCurveTo(hl - 3, yb, hl + 3, yb);
    } else {
      const cx = tumit[0] + sisi * 4, rx = 17 * bS * lebarS, x0 = cx - rx, x1 = cx + rx;
      sp.moveTo(x0 + 5, yb); sp.lineTo(x1 - 5, yb); sp.quadraticCurveTo(x1 + 2, yb, x1, yb - 8);
      sp.bezierCurveTo(x1 - 1, yt, x0 + 1, yt, x0, yb - 8); sp.quadraticCurveTo(x0 - 2, yb, x0 + 5, yb);
    }
    x.fillStyle = hex(t.sepatu); x.fill(sp);
    x.save(); x.clip(sp);
    x.fillStyle = hex(t.sol); x.fillRect(tumit[0] - 60, yb - tebalSol, 120, tebalSol + 4);
    // detail per jenis: tali mary jane, panel karet chelsea, pelindung ujung sepatu safety, punggung kaki pump
    x.strokeStyle = TINTA;
    if (jenisS === "maryJane") { x.lineWidth = 4; x.beginPath(); x.moveTo(tumit[0] - 12, yt + 5); x.lineTo(tumit[0] + 12, yt + 5); x.stroke(); }
    if (jenisS === "chelsea") { x.fillStyle = "rgba(20,15,30,0.45)"; x.fillRect(tumit[0] - (samping ? 4 : 7), yt, samping ? 12 : 14, 16); }
    if (jenisS === "safety") { x.strokeStyle = "rgba(255,255,255,0.3)"; x.lineWidth = 3; x.beginPath(); if (samping) x.arc(tumit[0] + 22, yb - 6, 12, Math.PI * 1.1, Math.PI * 1.7); else x.arc(tumit[0], yb - 4, 13, Math.PI * 1.15, Math.PI * 1.85); x.stroke();
      x.fillStyle = "#d6a447"; x.fillRect(tumit[0] - 60, yb - tebalSol - 2, 120, 3); }
    if (jenisS === "pump" && !samping) { x.fillStyle = "#ffffff"; x.beginPath(); x.ellipse(tumit[0] + sisi * 4, yt + 1, 8, 5, 0, 0, Math.PI * 2); x.fill(); }
    if (t.sepatuJenis === "pantofel") { x.strokeStyle = "rgba(255,255,255,0.45)"; x.lineWidth = 3; x.beginPath(); x.moveTo(tumit[0] + (samping ? 8 : -6), yt + 4); x.lineTo(tumit[0] + (samping ? 18 : 4), yt + 3); x.stroke(); }
    if (t.sepatuJenis.startsWith("sneaker")) { // garis aksen samping sepatu
      x.strokeStyle = hex(t.aksenSepatu); x.lineWidth = 4; x.beginPath();
      if (samping) { x.moveTo(tumit[0] - 4, yb - tebalSol - 2); x.quadraticCurveTo(tumit[0] + 8, yb - tebalSol - 12, tumit[0] + 18, yb - tebalSol - 4); }
      else { x.moveTo(tumit[0] - 10, yb - tebalSol - 3); x.lineTo(tumit[0] + 10, yb - tebalSol - 3); }
      x.stroke();
    }
    x.restore();
    x.lineWidth = 5.5; x.strokeStyle = TINTA; x.stroke(sp);
    if (jenisS === "pump" && samping) { x.fillStyle = hex(t.sepatu); x.beginPath(); x.moveTo(tumit[0] - 10 * bS, yb - 3); x.lineTo(tumit[0] - 4 * bS, yb - 3); x.lineTo(tumit[0] - 6 * bS, yb + 5); x.lineTo(tumit[0] - 10 * bS, yb + 5); x.closePath(); x.fill(); x.lineWidth = 4; x.stroke(); }
    x.lineWidth = 2.5; x.beginPath(); x.moveTo(tumit[0] - 22, yb - tebalSol); x.lineTo(tumit[0] + 30, yb - tebalSol); x.save(); x.clip(sp); x.stroke(); x.restore();
    // celana atau kaki di bawah rok
    // di bawah rok: kulit, kecuali muslimah (celana panjang atau kaus kaki gelap di bawah rok/gamis)
    if (rok) { tabung(x, jk, (u) => (bongsor ? 20 : 13) - u * 3, t.rambut === "hijab" ? (gelap ? "#2c2833" : "#3f3a48") : "#ffffff", 5.5, false); return; }
    const warna = gelap ? shade(warnaBawah, 0.72) : warnaBawah;
    const lebarC = {
      jeans: (u) => (26 - u * 4) * lb, chino: (u) => (25 - u * 7) * lb, celanaLebar: (u) => (27 + u * 7) * lb,
      kulot: (u) => (31 + u * 11) * lb, slacks: (u) => (25 - u * 3) * lb,
      kargo: (u) => (28 - u * 5) * lb, jogger: (u) => (27 - u * 9) * lb,
    }[t.bawahan] ?? ((u) => (26 - u * 6) * lb);
    const lebarK = bongsor ? (u) => lebarC(u) * 1.6 : karet ? () => 17 * lb : lebarC;
    const ujung = t.bawahan === "jogger" ? 0.9 : 1;
    tabung(x, ujung < 1 ? potongJalur(jk, 0, ujung) : jk, lebarK, warna, 5.5, false);
    if (t.bawahan === "jogger") tabung(x, potongJalur(jk, 0.89, 1), () => lebarK(0.95) * 0.82, shade(warna, 0.85), 4.5, false);
    if (t.bawahan === "jeans" && t.lipatKelim) tabung(x, potongJalur(jk, 0.9, 1), () => lebarK(1) + 2, terang(warnaBawah, 0.3), 4.5, false);
    // lipatan lutut dan kantong samping kargo
    const lk = jk[Math.floor(jk.length * 0.5)];
    garisTipis([[lk.x - lk.nx * 4, lk.y - lk.ny * 4], [lk.x + lk.nx * 6 + 3, lk.y + lk.ny * 6 + 3]]);
    if (t.bawahan === "kargo" && !gelap) {
      const q = jk[Math.floor(jk.length * 0.32)], sx = samping ? 0 : sisi * 4;
      x.fillStyle = shade(warna, 0.9); x.strokeStyle = TINTA; x.lineWidth = 3.5; x.beginPath(); x.roundRect(q.x - 9 + sx, q.y - 6, 18, 22, 3); x.fill(); x.stroke();
      garisTipis([[q.x - 9 + sx, q.y], [q.x + 9 + sx, q.y]], 3, TINTA);
    }
    if (t.bawahan === "slacks" && !gelap) garisTipis(jk.slice(3, -2).map((q) => [q.x, q.y]), 2, "rgba(255,255,255,0.22)");
    if (t.bawahan === "jeans" && !gelap) garisTipis(jk.slice(2, -2).map((q) => [q.x + q.nx * q.w * 0.55, q.y + q.ny * q.w * 0.55]), 2, "rgba(255,255,255,0.35)");
  };

  // ---- lengan: satu tabung di depan badan; tutup pangkal tanpa garis, tersembunyi di dalam bahu badan ----
  const lenganBaju = t.luaran && t.luaran !== "rompiPuffer" && t.luaran !== "vestRajut" ? t.luaran : null;
  const warnaLengan = lenganBaju ? warnaLuar : warnaAtas;
  const pendek = !lenganBaju && t.lenganPendek;
  const lebarLengan = (lenganBaju === "rompiPuffer" ? 22 : lenganBaju ? 24 : t.atasan === "kausOversize" ? 25 : 22) * (bongsor ? 1.45 : 1);
  const rL = lebarLengan / 2;
  // mulai/sampai: gambar sebagian lengan saja (lengan atas di atas punggung, atau lengan bawah di depan kepala)
  const dx0 = (q, sisi) => sisi * (q[0] - leher[0]);
  const lengan = (a, sisi, sisiBelakang, mulai = 0, sampai = 1, ukur = false) => {
    const k = samping ? 1 : sisi;
    const wb = (lebarBaju / 2) * bahuK;
    const atasBadan = leher[1] - 4;
    const bahu = [leher[0] + (samping ? 0 : sisi * (wb * 0.94 - rL - 1)), atasBadan + rL + (t.atasan === "kausOversize" ? 14 : 8)];
    const pjA = bongsor ? 0.8 : karet ? 1.08 : 1;
    // tampak samping: siku hanya menekuk ke depan. Pose tampak depan yang lengan bawahnya ke dalam (nilai negatif)
    // dibaca sebagai lengan bawah yang terangkat ke depan, bukan siku yang patah ke belakang.
    // pose bertanda sisi (interaksi berdua, mendorong troli) sudah ditulis untuk tampak samping, jadi tidak dipetakan
    // lengan terlipat (silang) yang menyilang di depan perut: dari samping lengan bawahnya melintang badan, menjauh dari
    // kamera, jadi memendek; tangan berhenti di depan perut. Dulu lengan bawah utuh menjulur ke depan seperti meraih.
    // Lengan yang terlipat penuh ke wajah (dagu, nilai <= -2,4) tetap utuh.
    const lipatSamping = samping && p.silang > 0.5 && a[1] < -1.2 && a[1] > -2.4;
    if (samping && a[1] < 0 && !(p.sisi > 0.5)) a = [a[0] * 0.35, -a[1] * 0.9];
    if (!samping && a[0] < 1.2 && !(p.bebasSiku > 0.5)) a = [a[0], Math.min(a[1], 0.04)]; // tanpa siku terbalik (lengan bawah membuka ke luar)
    // maju: lengan yang menjulur ke arah kamera tampak memendek di tampak depan/belakang (pegangan troli, setir)
    const pendekMaju = samping ? 1 : 1 - (p.maju ?? 0) - (sisi === 1 ? p.majuKanan ?? 0 : p.majuKiri ?? 0); // majuKanan/majuKiri: satu lengan saja (papan, swafoto, leher gitar)
    const LB = 70 * tg * pjA * pendekMaju * (lipatSamping ? 0.42 : 1), siku = ke(bahu, a[0] * k, 74 * tg * pjA * pendekMaju);
    let tangan = ke(siku, (a[0] + a[1]) * k, LB);
    // tampak depan/belakang: tangan berhenti di garis tengah badan. Badan yang ramping membuat pose lama
    // (pegang HP, tepuk) menyilang jadi X; pose melipat lengan (p.silang) boleh menyilang.
    if (!samping && !(p.silang > 0.5)) {
      // tinggi tangan dipertahankan, lengan bawah dianggap menjulur ke kamera (memendek). Dulu lengan bawah diputar
      // di siku sampai tangan di garis tengah, sehingga tangan mengetik turun di bawah daun meja.
      const batas = 3, dx = sisi * (tangan[0] - leher[0]);
      if (dx < -batas) tangan = [leher[0] - sisi * batas, tangan[1]];
    } else if (!samping && dx0(tangan, sisi) < -34) tangan = [leher[0] - sisi * 34, tangan[1]]; // lengan terlipat: tangan terselip di balik siku lengan lain, tidak menembus keluar
    // tampak belakang: lengan bawah yang menekuk ke dalam (memegang kamera, HP, setir, keyboard) ada di DEPAN badan,
    // jadi lengan ini digambar sebelum badan: dari belakang hanya siku dan lengan atas yang keluar di sisi badan, tangan
    // dan benda tertutup punggung. Dulu lengan dipendekkan lalu digambar di atas punggung, jadi tangan terlihat di
    // pinggang atau di atas hijab seolah memegang benda di belakang badan. Tangan yang terangkat di atas kepala tetap utuh.
    const kedepan = belakang && sisi * (tangan[0] - siku[0]) < -6 && tangan[1] > leher[1] - 110;
    if (ukur) { tangan.kedepan = kedepan; return tangan; }
    const wBaju = sisiBelakang ? shade(warnaLengan) : warnaLengan;
    const jl = jalurSendi(bahu, siku, tangan, karet ? 1 : 0.4);
    const bagian = (t0, t1, lebar, warnaB, garis = 5.5, garisAwal = false) => tabung(x, potongJalur(jl, t0, t1), lebar, warnaB, garis, true, true, garisAwal);
    if (karet) { bagian(mulai, sampai, () => 10, TINTA, 0); if (mulai < 0.22) bagian(mulai, 0.22, (u) => 27 - u * 4, wBaju); }
    else if (pendek) {
      bagian(Math.max(0.25, mulai), sampai, (u) => (bongsor ? 22 : 14) - u * 4, "#ffffff", 5.5, true);
      if (mulai < 0.38) bagian(mulai, Math.min(0.38, sampai), (u) => lebarLengan + 2 - u * 3, wBaju);
    } else bagian(mulai, Math.min(0.9, sampai), (u) => lebarLengan - u * 8, wBaju);
    if (sampai < 1) return tangan;
    // tangan mitten searah ujung lengan
    const ujungA = jl[jl.length - 3], arahT = Math.atan2(tangan[1] - ujungA.y, tangan[0] - ujungA.x);
    x.save(); x.translate(tangan[0], tangan[1]); x.rotate(arahT - Math.PI / 2);
    x.fillStyle = "#ffffff"; x.lineWidth = 5.5; x.strokeStyle = TINTA;
    const bt = karet ? 1.45 : bongsor ? 1.3 : 1;
    x.beginPath(); x.ellipse(-sisi * 7 * bt, -2 + (bt - 1) * 6, 5 * bt, 7 * bt, -sisi * 0.6, 0, Math.PI * 2); x.fill(); x.stroke();
    x.beginPath(); x.ellipse(0, 4 * bt, 9.5 * bt, 12 * bt, 0, 0, Math.PI * 2); x.fill(); x.stroke();
    x.restore();
    // jam tangan di lengan kiri
    if (t.jam && sisi === -1 && !sisiBelakang && mulai === 0) {
      const pj = potongJalur(jl, pendek ? 0.86 : 0.91, pendek ? 0.92 : 0.96);
      tabung(x, pj, () => 15, "#3b3442", 3);
      const m = pj[Math.floor(pj.length / 2)]; x.fillStyle = "#e8dcc4"; x.strokeStyle = TINTA; x.lineWidth = 3; x.beginPath(); x.arc(m.x, m.y, 6, 0, Math.PI * 2); x.fill(); x.stroke();
    }
    return tangan;
  };

  const konteksProp = { pinggul, TANAH, samping, belakang, waktu, lebarBaju, PAHA, BETIS, TINTA, hex, t };
  if (p.prop && PROP[p.prop] && PROP[p.prop].lapis === "belakang" && !p.tanpaProp) { x.save(); PROP[p.prop].lukis(x, konteksProp); x.restore(); }
  // ---- kursi di balik badan saat duduk ----
  if (duduk && !(p.tanpaProp)) {
    x.fillStyle = "#8a6a4f"; x.strokeStyle = TINTA; x.lineWidth = 5;
    const ky = pinggul[1] + 6;
    if (samping) {
      x.beginPath(); x.roundRect(pinggul[0] - 30, ky, PAHA + 34, 12, 4); x.fill(); x.stroke();
      x.beginPath(); x.roundRect(pinggul[0] - 36, ky - 90, 12, 102, 4); x.fill(); x.stroke();
      for (const lx of [pinggul[0] - 26, pinggul[0] + PAHA]) { x.beginPath(); x.roundRect(lx, ky + 12, 8, TANAH - ky - 10, 3); x.fill(); x.stroke(); }
    } else {
      x.beginPath(); x.roundRect(pinggul[0] - lebarBaju * 0.75, ky - 120, lebarBaju * 1.5, 70, 10); x.fill(); x.stroke();
      x.beginPath(); x.roundRect(pinggul[0] - lebarBaju * 0.8, ky - 4, lebarBaju * 1.6, 16, 5); x.fill(); x.stroke();
      for (const sx of [-1, 1]) { x.beginPath(); x.roundRect(pinggul[0] + sx * lebarBaju * 0.7 - 4, ky + 12, 8, TANAH - ky - 10, 3); x.fill(); x.stroke(); }
    }
  }
  // ---- papan presentasi di sisi kanan tokoh ----
  if (p.papan && !p.tanpaProp) {
    const bx = samping ? pinggul[0] + 70 : pinggul[0] + 118, by = TANAH - 330;
    x.strokeStyle = TINTA; x.lineWidth = 5; x.fillStyle = "#6b5a4a";
    x.beginPath(); x.moveTo(bx + 40, by + 150); x.lineTo(bx + 22, TANAH); x.moveTo(bx + 40, by + 150); x.lineTo(bx + 58, TANAH); x.stroke();
    x.fillStyle = "#f8f5ee"; x.beginPath(); x.roundRect(bx, by, 84, 150, 4); x.fill(); x.stroke();
    x.fillStyle = "#c8775a"; x.fillRect(bx + 12, by + 96, 12, 40); x.fillStyle = "#8a9a72"; x.fillRect(bx + 30, by + 76, 12, 60); x.fillStyle = "#3d4f6e"; x.fillRect(bx + 48, by + 56, 12, 80);
    x.strokeStyle = "rgba(30,20,50,0.45)"; x.lineWidth = 3; x.beginPath(); x.moveTo(bx + 12, by + 22); x.lineTo(bx + 70, by + 22); x.moveTo(bx + 12, by + 36); x.lineTo(bx + 52, by + 36); x.stroke();
  }
  // ---- urutan: anggota belakang, badan, anggota depan ----
  if (samping) { lengan(p.ra, 1, true); kaki(p.rl, 1, 0, true); kaki(p.ll, -1, 0, false); }
  else { kaki(p.ll, -1, p.angkatL, false); kaki(p.rl, 1, p.angkatR, false); }
  // tampak belakang: posisi tangan diukur dulu supaya benda yang dipegang di depan dada tergambar di balik punggung;
  // lengan yang menekuk ke depan badan digambar di sini juga (di balik badan); lengan lain digambar sesudah badan.
  let tanganB = null, tanganKiriB = null;
  if (belakang) {
    tanganKiriB = lengan(p.la, -1, false, 0, 1, true); tanganB = lengan(p.ra, 1, false, 0, 1, true); if (p.benda) gambarBenda(tanganB, tanganKiriB);
    if (tanganKiriB.kedepan) lengan(p.la, -1, false); if (tanganB.kedepan) lengan(p.ra, 1, false);
  }
  // tas totebag tergantung di sisi belakang badan (tampak samping) atau di sisi kanan (depan)
  const tas = (didepan) => {
    if (!t.aksesori || !["tasSelempang", "totebag"].includes(t.aksesori)) return;
    const sl = t.aksesori === "tasSelempang";
    const tx = samping ? pinggul[0] + (didepan ? 14 : -26) : pinggul[0] + (sl ? -1 : 1) * lebarBaju * 0.5, ty = pinggul[1] - (sl ? 8 : 0);
    if (didepan !== (samping ? sl : true)) return;
    x.fillStyle = hex(t.warnaTas); x.strokeStyle = TINTA; x.lineWidth = 4.5; x.beginPath();
    if (sl) x.roundRect(tx - 14, ty - 8, 28, 22, 6); else x.roundRect(tx - 15, ty - 18, 30, 38, 4);
    x.fill(); x.stroke();
    if (sl) garisTipis([[tx - 14, ty], [tx + 14, ty]], 3, TINTA);
  };
  // panggul: ban pinggang, sabuk, atau rok
  x.save(); x.translate(pinggul[0], pinggul[1]); x.rotate(p.badan * 0.5);
  x.lineWidth = 6; x.strokeStyle = TINTA; x.fillStyle = warnaBawah;
  const lp = lebarBaju * 0.44 * Math.max(1, bawahK);
  // duduk dengan rok/gamis: kain menutup paha sampai lutut lalu menjuntai di depan tulang kering. Dulu rok tetap
  // berbentuk rok berdiri, jadi kaki yang menjulur ke depan keluar dari bawahnya (rok terlihat tersingkap).
  const panjangDuduk = { rokMidi: 0.55, rokLipit: 0.18, gamis: 0.92, rokPensil: 0.28, rokPlisket: 0.62 }[t.bawahan];
  if (rok && duduk && samping) {
    // tepi bawah kain di bawah paha berhenti di permukaan dudukan (sekitar 16 px di bawah pinggul); dulu turun
    // ke bawahnya, jadi dudukan kursi 3D di depan papan menutup kain dan rok tampak tenggelam ke kursi
    const kx = PAHA * 0.95, ky = 6, hem = ky + BETIS * panjangDuduk, wR = 17;
    x.fillStyle = gamis ? warnaAtas : warnaBawah; x.beginPath();
    x.moveTo(-lp, -14); x.lineTo(lp * 0.6, -14); x.quadraticCurveTo(lp + 6, -14, lp + 10, ky - wR + 2);
    x.lineTo(kx + 4, ky - wR); x.quadraticCurveTo(kx + wR + 8, ky - wR, kx + wR + 6, ky + 6);
    x.lineTo(kx + wR + 4 + panjangDuduk * 6, hem); x.quadraticCurveTo(kx + 2, hem + 5, kx - wR + 2, hem);
    x.lineTo(kx - wR + 6, ky + 10); x.lineTo(-lp + 6, ky + 10); x.quadraticCurveTo(-lp - 8, ky + 8, -lp - 6, 0); x.closePath(); x.fill(); x.stroke();
    garisTipis([[lp, ky - 4], [kx - 6, ky - 2]], 2.5); garisTipis([[kx + 6, ky + 12], [kx + 8, hem - 6]], 2.5);
    if (t.bawahan === "rokLipit" || t.bawahan === "rokPlisket") for (let i = 0; i < 3; i++) garisTipis([[kx - 8 + i * 9, ky + wR - 2], [kx - 10 + i * 10, hem - 2]], 2.5);
  }
  else if (rok && duduk) {
    // tampak depan/belakang: dari pinggang melebar menutup dua lutut, lalu turun lurus
    // lebar kain selalu menutup kaki di bawahnya (pangkal kaki + rapat lutut + setengah tebal kaki + tepi 6 px)
    const lk = Math.max(34, (bongsor ? 24 : 15) * lb + 5 + (bongsor ? 10 : 6.5) + 6), hem = belakang ? 22 : 14 + BETIS * panjangDuduk;
    // tampak belakang: kain berhenti di bawah dudukan (juntaian depan tertutup), supaya tidak tampak menembus kursi
    if (!gamis) { x.beginPath(); x.moveTo(-lp, -14); x.lineTo(lp, -14); x.quadraticCurveTo(lk + 2, -2, lk, 18); x.lineTo(lk + 3, hem); x.quadraticCurveTo(0, hem + 6, -lk - 3, hem); x.lineTo(-lk, 18); x.quadraticCurveTo(-lk - 2, -2, -lp, -14); x.closePath(); x.fill(); x.stroke();
      if (depan) garisTipis([[-lk + 4, 18], [lk - 4, 18]], 2.5); if (t.bawahan === "rokLipit" || t.bawahan === "rokPlisket") for (let i = -2; i <= 2; i++) garisTipis([[i * 12, 20], [i * 13, hem - 2]], 2.5); }
  }
  else if (rok && jongkok) {
    // jongkok: kain dari pinggang menutup lutut yang terangkat lalu jatuh ke lantai; rok pendek berhenti di lutut.
    // Dulu rok berdiri ikut turun bersama pinggul dan tenggelam di lantai, kaki keluar dari bawahnya.
    const g = TANAH - pinggul[1], pendekR = t.bawahan === "rokLipit" || t.bawahan === "rokPensil", hem = pendekR ? 16 : g - 6;
    x.fillStyle = gamis ? warnaAtas : warnaBawah; x.beginPath();
    if (samping) { const kx = PAHA * 0.8;
      x.moveTo(-lp, -14); x.lineTo(lp * 0.6, -14); x.quadraticCurveTo(kx * 0.6, -34, kx + 4, -32); x.quadraticCurveTo(kx + 22, -30, kx + 20, -10);
      x.lineTo(kx + 16 + (pendekR ? 0 : 4), hem); x.lineTo(pendekR ? 0 : -lp - 10, hem); x.quadraticCurveTo(-lp - 10, hem * 0.5, -lp, -14); }
    else { x.moveTo(-lp, -14); x.lineTo(lp, -14); x.quadraticCurveTo(46, -10, 46, 10); x.lineTo(42, hem); x.quadraticCurveTo(0, hem + 5, -42, hem); x.lineTo(-46, 10); x.quadraticCurveTo(-46, -10, -lp, -14); }
    x.closePath(); x.fill(); x.stroke();
    if (t.bawahan === "rokLipit" || t.bawahan === "rokPlisket") for (let i = -2; i <= 2; i++) garisTipis([[i * 10, 0], [i * 13, hem - 3]], 2.5);
    else garisTipis([[samping ? PAHA * 0.5 : -20, -4], [samping ? PAHA * 0.7 : -26, hem - 6]], 2.5);
  }
  else if (gamis) { /* gamis: badan memanjang sampai mata kaki, digambar bersama atasan */ }
  else if (rok) {
    const panjang = { rokMidi: PAHA * 1.45, rokPensil: PAHA * 1.2, rokPlisket: PAHA * 1.55 }[t.bawahan] ?? PAHA * 1.05, lebarB = { rokMidi: 0.66, rokPensil: 0.47, rokPlisket: 0.74 }[t.bawahan] ?? 0.72;
    x.beginPath(); x.moveTo(-lp, -14); x.lineTo(lp, -14); x.quadraticCurveTo(lebarBaju * lebarB, panjang * 0.5, lebarBaju * lebarB, panjang); x.quadraticCurveTo(0, panjang + 6, -lebarBaju * lebarB, panjang); x.quadraticCurveTo(-lebarBaju * lebarB, panjang * 0.5, -lp, -14); x.closePath(); x.fill(); x.stroke();
    if (t.bawahan === "rokLipit" || t.bawahan === "rokPlisket") for (let i = -2; i <= 2; i++) garisTipis([[i * lp * 0.32, -4], [i * lebarBaju * lebarB * 0.36, panjang - 2]], 2.5);
    if (t.bawahan === "rokPensil" && !samping) garisTipis([[lebarBaju * lebarB * 0.4, panjang * 0.7], [lebarBaju * lebarB * 0.4, panjang - 2]], 3, TINTA); // belahan kecil
  } else {
    x.beginPath(); x.roundRect(-lp, -14, lp * 2, 36, 8); x.fill(); x.stroke();
    if (t.bawahan === "jogger") garisTipis([[-4, -6], [-7, 12]], 2.5, "#f4f0e8"), garisTipis([[4, -6], [7, 12]], 2.5, "#f4f0e8");
    else if (!samping) { x.fillStyle = "#2b2730"; x.fillRect(-lp + 3, -9, lp * 2 - 6, 7); x.fillStyle = "#c9b48a"; x.fillRect(-6, -10, 12, 9); }
    if (!samping) garisTipis([[0, -2], [0, 18]], 2.5);
  }
  x.restore();
  // tempurung lutut tampak depan saat duduk: paha memendek ke arah kamera, lutut jadi tonjolan di depan pangkuan
  if (lututDepan.length === 2) {
    // pangkuan: permukaan atas dua paha yang mengarah ke kamera, dari ban pinggang sampai lutut
    const [a, b] = lututDepan, y0 = pinggul[1] + 6, w = 15 * lb;
    x.fillStyle = warnaBawah; x.strokeStyle = TINTA; x.lineWidth = 5.5; x.beginPath();
    x.moveTo(pinggul[0] - lp * 0.95, y0); x.lineTo(pinggul[0] + lp * 0.95, y0); x.quadraticCurveTo(b.lutut[0] + w + 4, y0 + 4, b.lutut[0] + w, b.lutut[1]);
    x.lineTo(a.lutut[0] - w, a.lutut[1]); x.quadraticCurveTo(a.lutut[0] - w - 4, y0 + 4, pinggul[0] - lp * 0.95, y0); x.closePath(); x.fill(); x.stroke();
    garisTipis([[pinggul[0], y0 + 2], [pinggul[0], (a.lutut[1] + y0) / 2 + 6]], 2.5);
  }
  for (const { lutut, sisi } of lututDepan) {
    const w = (t.bawahan === "kulot" || t.bawahan === "celanaLebar" ? 33 : 30) * lb * (bongsor ? 1.4 : 1);
    x.fillStyle = warnaBawah; x.strokeStyle = TINTA; x.lineWidth = 5.5;
    x.beginPath(); x.ellipse(lutut[0] + sisi * 1, lutut[1] - 2, w / 2, w * 0.42, 0, 0, Math.PI * 2); x.fill(); x.stroke();
    garisTipis([[lutut[0] - w * 0.22, lutut[1] + 6], [lutut[0] + w * 0.22, lutut[1] + 6]], 2.5);
  }

  // kepala: ukuran dan letak dihitung sekali untuk rambut di balik badan dan untuk kepala sendiri
  const R = 80 * Math.min(1.08, Math.max(0.94, tg)) * (bongsor ? 0.86 : karet ? 1.04 : 1);
  const gambarKepala = (kanvas) => {
    x.save(); x.translate(leher[0], leher[1] - R * 0.8 + (p.kepalaY ?? 0)); x.rotate(p.kepala);
    const sq = p.kepalaSq ?? 0; x.translate(0, R); x.scale(1 + sq * 0.5, 1 - sq); x.translate(0, -R);
    const s = (R * 2) / (KR * 2); x.drawImage(kanvas, -KX * s, -KY * s, KS * s, KS * s); x.restore();
  };
  if (kepalaBelakang && !belakang) gambarKepala(kepalaBelakang);

  // ---- badan: atasan, lalu luaran terbuka di atasnya ----
  x.save(); x.translate(pinggul[0], pinggul[1] + 4); x.rotate(p.badan);
  const w2 = lebarBaju / 2, h = tinggiBaju + 8 + (t.atasan === "kausOversize" ? 10 : 0);
  const wb = w2 * bahuK, wk = w2 * bawahK * (t.luaran === "rompiPuffer" ? 1.04 : 1);
  // tunik sampai paha tengah, gamis sampai mata kaki; keliman melebar
  const turunBawah = jongkok && (gamis || tunik) ? PAHA * 0.22 : duduk && samping ? (gamis || tunik ? PAHA * 0.22 : 0) : gamis ? (duduk ? (belakang ? 20 : 14 + BETIS * 0.92) : TANAH - pinggul[1] - 22) : tunik ? PAHA * (duduk ? 0.3 : 0.62) : 0, lebarBawah = gamis ? (duduk && belakang ? 1.02 : 1.55) : tunik ? 1.14 : 1;
  // gamis duduk tampak belakang: kain berhenti tepat di bawah dudukan, selebar pinggul; di bawah dudukan hanya betis
  // dan sepatu yang terlihat. Dulu keliman melebar 1,55 kali sampai lantai, lebih lebar dari kursi, dan kain tampak
  // menembus dudukan dan sandaran kursi dari belakang.
  const jalurBadan = (skala = 1) => {
    const b = new Path2D(), sb = wb * skala, sk = wk * skala * lebarBawah;
    b.moveTo(-sb * 0.94, -h + 26); b.bezierCurveTo(-sb * 0.94, -h + 8, -sb * 0.7, -h + 2, -sb * 0.32, -h); b.lineTo(sb * 0.32, -h); b.bezierCurveTo(sb * 0.7, -h + 2, sb * 0.94, -h + 8, sb * 0.94, -h + 26);
    b.quadraticCurveTo(sk * (turunBawah ? 0.75 : 1.08), -h * 0.45, sk, -6 + turunBawah); b.quadraticCurveTo(0, 2 + turunBawah, -sk, -6 + turunBawah); b.quadraticCurveTo(-sk * (turunBawah ? 0.75 : 1.08), -h * 0.45, -sb * 0.94, -h + 26); b.closePath();
    return b;
  };
  const baju = jalurBadan();
  const rompi = () => {
    // rompi keselamatan: kain fluoresen dengan dua strip reflektif melingkar dan dua strip di bahu (pola EN ISO 20471)
    const celah = depan ? w2 * 0.16 : 0, kiri = -wb * 1.3, lebarP = wb * 1.3 - celah;
    x.fillStyle = t.rompi; x.fillRect(kiri, -h + 6, lebarP, h + 4); x.fillRect(celah, -h + 6, lebarP, h + 4);
    x.fillStyle = "#dfe3e6"; for (const y of [-h * 0.48, -h * 0.2]) { x.fillRect(kiri, y, lebarP, 9); x.fillRect(celah, y, lebarP, 9); }
    if (!samping) for (const sx of [-1, 1]) x.fillRect(sx * w2 * 0.5 - 4.5, -h + 6, 9, h * 0.52);
    if (depan) for (const sx of [-1, 1]) garisTipis([[sx * celah, -h + 6], [sx * celah, 6]], 3.5, TINTA);
  };

  x.fillStyle = belakang && warnaLuar ? warnaLuar : warnaAtas; x.fill(baju);
  x.save(); x.clip(baju);
  if (belakang) {
    // tampak belakang: luaran menutup seluruh punggung, garis kuk di atas
    if (warnaLuar) garisTipis([[-wb, -h + 30], [wb, -h + 30]], 3);
    if (["sweatshirt", "hoodie"].includes(t.atasan) && !t.luaran) { x.fillStyle = shade(warnaAtas, 0.85); x.fillRect(-wk * 1.2, -20, wk * 2.4, 16); }
  } else if (samping) {
    if (warnaLuar) { x.fillStyle = warnaLuar; x.fillRect(-w2 * 1.3, -h, w2 * 1.75, h + 10); garisTipis([[w2 * 0.45, -h], [w2 * 0.45, 0]], 4, TINTA); }
  } else {
    // ---- detail atasan (tampak depan) ----
    const a = t.atasan;
    if (a === "kaus" || a === "kausOversize") {
      x.fillStyle = shade(warnaAtas, 0.84); x.beginPath(); x.moveTo(-w2 * 0.36, -h); x.quadraticCurveTo(0, -h + 26, w2 * 0.36, -h); x.lineTo(w2 * 0.28, -h); x.quadraticCurveTo(0, -h + 18, -w2 * 0.28, -h); x.closePath(); x.fill();
      if (t.cetak === "logo") { x.fillStyle = hex(t.aksenSepatu); x.beginPath(); x.roundRect(w2 * 0.18, -h + 34, 16, 12, 3); x.fill(); }
      if (t.cetak === "garis") { x.fillStyle = terang(warnaAtas, 0.55); x.fillRect(-w2 * 1.2, -h * 0.55, w2 * 2.4, 9); x.fillRect(-w2 * 1.2, -h * 0.55 + 16, w2 * 2.4, 9); }
      if (t.cetak === "grafis") { x.fillStyle = terang(warnaAtas, 0.6); x.beginPath(); x.arc(0, -h * 0.55, 16, 0, Math.PI * 2); x.fill(); x.fillStyle = shade(warnaAtas, 0.7); x.beginPath(); x.arc(0, -h * 0.55, 7, 0, Math.PI * 2); x.fill(); }
    }
    if (a === "sweatshirt" || a === "hoodie") {
      x.fillStyle = shade(warnaAtas, 0.82); x.fillRect(-wk * 1.2, -20, wk * 2.4, 16); // rib keliman
      for (let i = -6; i <= 6; i++) garisTipis([[i * wk * 0.16, -19], [i * wk * 0.16, -6]], 1.5, "rgba(30,20,50,0.2)");
      if (a === "sweatshirt") { x.fillStyle = shade(warnaAtas, 0.82); x.beginPath(); x.moveTo(-w2 * 0.34, -h); x.quadraticCurveTo(0, -h + 22, w2 * 0.34, -h); x.lineTo(w2 * 0.26, -h); x.quadraticCurveTo(0, -h + 14, -w2 * 0.26, -h); x.closePath(); x.fill(); }
      if (a === "hoodie") { // kantong kanguru
        x.fillStyle = shade(warnaAtas, 0.9); x.strokeStyle = TINTA; x.lineWidth = 4; x.beginPath(); x.moveTo(-w2 * 0.55, -22); x.lineTo(-w2 * 0.38, -h * 0.42); x.lineTo(w2 * 0.38, -h * 0.42); x.lineTo(w2 * 0.55, -22); x.closePath(); x.fill(); x.stroke();
      }
    }
    if (a === "batik") { // motif kawung: empat oval berulang
      x.fillStyle = terang(warnaAtas, 0.42);
      for (let gy = -h + 30; gy < -4 + turunBawah; gy += 30) for (let gx = -w2 * 1.2; gx < w2 * 1.2; gx += 30) for (const [ox, oy] of [[0, -6], [0, 6], [-6, 0], [6, 0]]) { x.beginPath(); x.ellipse(gx + ox + ((gy / 30) % 2 ? 15 : 0), gy + oy, ox ? 6 : 3.5, ox ? 3.5 : 6, 0, 0, Math.PI * 2); x.fill(); }
      garisTipis([[0, -h + 6], [0, -16]], 3.5, TINTA);
    }
    if (a === "koko") { x.fillStyle = shade(warnaAtas, 0.88); x.fillRect(-9, -h + 4, 18, h * 0.55); x.strokeStyle = terang(warnaAtas, 0.6); x.lineWidth = 2.5; x.beginPath(); for (let i = 0; i < 6; i++) { x.moveTo(-6, -h + 12 + i * 10); x.lineTo(6, -h + 17 + i * 10); } x.stroke(); }
    if (a === "tunik") { x.fillStyle = shade(warnaAtas, 0.86); x.beginPath(); x.moveTo(-w2 * 0.32, -h); x.quadraticCurveTo(0, -h + 20, w2 * 0.32, -h); x.closePath(); x.fill(); garisTipis([[0, -h + 12], [0, -h + 44]], 3, TINTA); if (gamis) garisTipis([[-wk * 0.95, -4], [wk * 0.95, -4]], 3); }
    if (a === "polo" || a === "kemeja") {
      garisTipis([[0, -h + 6], [0, a === "polo" ? -h + 40 : -16]], 3.5, TINTA);
      x.fillStyle = TINTA; const nb = a === "polo" ? 2 : 4; for (let i = 0; i < nb; i++) { x.beginPath(); x.arc(5, -h + 16 + i * (a === "polo" ? 16 : h / 4.6), 2.6, 0, Math.PI * 2); x.fill(); }
      if (a === "kemeja") { x.strokeStyle = TINTA; x.lineWidth = 3.5; x.strokeRect(-w2 * 0.66, -h + 36, 18, 18); }
    }
    if (a === "turtleneck") for (let i = 0; i < 6; i++) garisTipis([[-w2 * 0.9, -h + 30 + i * 18], [w2 * 0.9, -h + 30 + i * 18]], 1.5, "rgba(30,20,50,0.12)");
    // ---- luaran terbuka ----
    if (a === "blus") { // blus berpita di leher
      x.fillStyle = shade(warnaAtas, 0.86); x.strokeStyle = TINTA; x.lineWidth = 3.5;
      for (const sx of [-1, 1]) { x.beginPath(); x.ellipse(sx * 13, -h + 18, 12, 7, sx * 0.3, 0, Math.PI * 2); x.fill(); x.stroke(); x.beginPath(); x.moveTo(sx * 2, -h + 20); x.quadraticCurveTo(sx * 9, -h + 36, sx * 6, -h + 48); x.lineTo(sx * 12, -h + 46); x.quadraticCurveTo(sx * 12, -h + 32, sx * 4, -h + 19); x.closePath(); x.fill(); x.stroke(); }
      x.beginPath(); x.arc(0, -h + 19, 5.5, 0, Math.PI * 2); x.fill(); x.stroke();
    }
    if (a === "dressKerja") { x.fillStyle = "#2b2730"; x.fillRect(-wk * 1.3, -17, wk * 2.6, 9); x.fillStyle = "#c9b48a"; x.fillRect(-6, -19, 12, 13); garisTipis([[-w2 * 0.3, -h], [0, -h + 24], [w2 * 0.3, -h]], 3, TINTA); }
    const L = t.luaran;
    if (L === "vestRajut") { // vest rajut berkerah V di atas kemeja
      x.fillStyle = warnaLuar; x.beginPath(); x.moveTo(-wb * 1.3, -h - 2); x.lineTo(-w2 * 0.34, -h - 2); x.lineTo(0, -h * 0.48); x.lineTo(w2 * 0.34, -h - 2); x.lineTo(wb * 1.3, -h - 2); x.lineTo(wk * 1.3, 4); x.lineTo(-wk * 1.3, 4); x.closePath(); x.fill();
      x.fillStyle = shade(warnaLuar, 0.82); x.fillRect(-wk * 1.3, -15, wk * 2.6, 13);
      x.strokeStyle = shade(warnaLuar, 0.78); x.lineWidth = 5; x.beginPath(); x.moveTo(-w2 * 0.34, -h); x.lineTo(0, -h * 0.48); x.lineTo(w2 * 0.34, -h); x.stroke();
      for (let i = -3; i <= 3; i++) garisTipis([[i * wk * 0.3, -h * 0.4], [i * wk * 0.3, -18]], 1.5, "rgba(30,20,50,0.18)");
    }
    else if (L) {
      const buka = L === "blazer" || L === "jas" || L === "jasLab" ? 0.2 : L === "cardigan" ? 0.12 : 0.3; // setengah lebar celah depan
      x.fillStyle = warnaLuar;
      x.beginPath(); x.moveTo(-wb * 1.3, -h - 2); x.lineTo(-w2 * buka, -h - 2); x.lineTo(-w2 * buka * (L === "blazer" || L === "jas" || L === "cardigan" ? 0.2 : 1), 4); x.lineTo(-wk * 1.3, 4); x.closePath(); x.fill();
      x.beginPath(); x.moveTo(wb * 1.3, -h - 2); x.lineTo(w2 * buka, -h - 2); x.lineTo(w2 * buka * (L === "blazer" || L === "jas" || L === "cardigan" ? 0.2 : 1), 4); x.lineTo(wk * 1.3, 4); x.closePath(); x.fill();
      x.strokeStyle = TINTA; x.lineWidth = 4.5;
      for (const sx of [-1, 1]) { x.beginPath(); x.moveTo(sx * w2 * buka, -h - 2); x.lineTo(sx * w2 * buka * (L === "blazer" || L === "jas" || L === "cardigan" ? 0.2 : 1), 4); x.stroke(); }
      if (L === "bomber") { x.fillStyle = shade(warnaLuar, 0.78); x.fillRect(-wk * 1.3, -18, wk * 2.6, 16); x.fillStyle = warnaAtas; x.fillRect(-w2 * buka + 2, -18, w2 * buka * 2 - 4, 16); garisTipis([[-w2 * buka, -18], [w2 * buka, -18]], 0.1); for (const sx of [-1, 1]) garisTipis([[sx * w2 * buka, -18], [sx * w2 * buka, -2]], 4.5, TINTA); }
      if (L === "flanel") { // motif kotak di dua panel
        x.save(); x.beginPath(); x.rect(-wb * 1.3, -h - 2, wb * 1.3 - w2 * 0.3, h + 8); x.rect(w2 * 0.3, -h - 2, wb * 1.3, h + 8); x.clip();
        x.strokeStyle = shade(warnaLuar, 0.65); x.lineWidth = 5; for (let gy = -h + 14; gy < 0; gy += 22) { x.beginPath(); x.moveTo(-wb * 1.3, gy); x.lineTo(wb * 1.3, gy); x.stroke(); }
        for (let gx = -wb * 1.2; gx < wb * 1.3; gx += 22) { x.beginPath(); x.moveTo(gx, -h); x.lineTo(gx, 4); x.stroke(); }
        x.strokeStyle = terang(warnaLuar, 0.35); x.lineWidth = 2; for (let gy = -h + 24; gy < 0; gy += 22) { x.beginPath(); x.moveTo(-wb * 1.3, gy); x.lineTo(wb * 1.3, gy); x.stroke(); }
        x.restore();
      }
      if (L === "overshirt" || L === "denim" || L === "flanel") for (const sx of [-1, 1]) {
        x.fillStyle = shade(warnaLuar, 0.88); x.strokeStyle = TINTA; x.lineWidth = 3.5; x.beginPath(); x.roundRect(sx * w2 * 0.62 - 11, -h + 32, 22, 20, 3); x.fill(); x.stroke(); garisTipis([[sx * w2 * 0.62 - 11, -h + 39], [sx * w2 * 0.62 + 11, -h + 39]], 3, TINTA);
        if (L === "denim") garisTipis([[sx * w2 * 0.95, -h + 26], [sx * w2 * 0.35, -h + 26]], 2, "rgba(255,240,210,0.55)");
      }
      if (L === "rompiPuffer") for (let i = 1; i < 5; i++) for (const sx of [-1, 1]) garisTipis([[sx * wb * 1.2, -h + i * h / 5], [sx * w2 * buka, -h + i * h / 5 + 2]], 3, "rgba(30,20,50,0.3)");
      if (L === "cardigan") { x.fillStyle = TINTA; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(-w2 * 0.12 - 6, -h * 0.55 + i * h * 0.13, 2.8, 0, Math.PI * 2); x.fill(); } x.fillStyle = shade(warnaLuar, 0.84); x.fillRect(-wk * 1.3, -16, wk * 2.6, 14); }
      // kerah luaran
      x.fillStyle = L === "denim" || L === "overshirt" ? shade(warnaLuar, 0.9) : warnaLuar; x.strokeStyle = TINTA; x.lineWidth = 4.5;
      if (L === "jas") { x.fillStyle = "#f6f3ec"; x.beginPath(); x.moveTo(w2 * 0.5, -h + 44); x.lineTo(w2 * 0.74, -h + 44); x.lineTo(w2 * 0.66, -h + 52); x.closePath(); x.fill(); }
      if (L === "jasLab") for (const sx of [-1, 1]) { x.fillStyle = shade(warnaLuar, 0.92); x.strokeStyle = TINTA; x.lineWidth = 3.5; x.beginPath(); x.roundRect(sx * w2 * 0.62 - 10, -h * 0.42, 20, 18, 3); x.fill(); x.stroke(); }
      if (L === "blazer" || L === "jas" || L === "jasLab") for (const sx of [-1, 1]) { x.beginPath(); x.moveTo(sx * w2 * 0.22, -h - 1); x.lineTo(sx * w2 * 0.6, -h + 2); x.lineTo(sx * w2 * 0.5, -h + 20); x.lineTo(sx * w2 * 0.62, -h + 26); x.lineTo(sx * w2 * 0.06, -h * 0.4); x.closePath(); x.fill(); x.stroke(); }
      else if (L === "overshirt" || L === "denim") for (const sx of [-1, 1]) { x.beginPath(); x.moveTo(sx * w2 * buka, -h - 1); x.lineTo(sx * w2 * 0.7, -h + 1); x.lineTo(sx * w2 * 0.46, -h + 26); x.closePath(); x.fill(); x.stroke(); }
      else if (L === "bomber") { x.fillStyle = shade(warnaLuar, 0.78); x.beginPath(); x.roundRect(-w2 * 0.62, -h - 4, w2 * 0.32, 12, 5); x.roundRect(w2 * 0.3, -h - 4, w2 * 0.32, 12, 5); x.fill(); }
    }
    // sisi bayangan
    x.fillStyle = "rgba(30,20,50,0.12)"; x.fillRect(wb * 0.42, -h, w2 * 1.2, h + 10 + turunBawah);
  }
  if (t.celemek && !belakang) { x.fillStyle = hex(t.celemek); x.fillRect(-w2 * 0.7, -h * 0.62, w2 * 1.4, h * 0.66); x.lineWidth = 5; x.strokeStyle = TINTA; x.strokeRect(-w2 * 0.7, -h * 0.62, w2 * 1.4, h * 0.66); }
  x.restore();
  x.lineWidth = 6.5; x.strokeStyle = TINTA; x.stroke(baju);
  if (t.luaran === "jasLab" && !duduk) { // jas lab sampai paha: dua panel di depan, satu panel berbelah di belakang
    // panel menyambung ke badan jas: tepi atas tidak bergaris, jadi tidak terbaca sebagai celana pendek
    const pj = PAHA * 0.7, panel = (a, b) => { const lb2 = b + (b > 0 ? 6 : -6), la2 = a + (Math.abs(a) > Math.abs(b) ? (a > 0 ? 6 : -6) : 0);
      x.beginPath(); x.moveTo(a, -14); x.lineTo(b, -14); x.lineTo(lb2, pj); x.lineTo(la2, pj); x.closePath(); x.fillStyle = warnaLuar; x.fill();
      x.lineWidth = 5; x.strokeStyle = TINTA; x.beginPath(); x.moveTo(b, -6); x.lineTo(lb2, pj); x.lineTo(la2, pj); x.lineTo(a, -6); x.stroke(); };
    if (depan) { panel(-w2 * 0.18, -wk * 1.06); panel(w2 * 0.18, wk * 1.06); }
    else if (belakang) { panel(-wk * 1.06, wk * 1.06); garisTipis([[0, pj * 0.4], [0, pj]], 3, TINTA); }
    else panel(-w2 * 0.95, w2 * 0.7);
  }
  // kain hijab menutup leher, bahu, dan dada (riset gaya hijab Indonesia); turban tidak berkain
  if (t.rambut === "hijab" && t.hijab !== "turban") {
    const wh = hex(t.warnaHijab), W = (samping ? 0.7 : 1) * w2, top = -h + 6, dalam = { segiEmpat: 96, pashmina: 72, bergo: 80, khimar: 150, sport: 36 }[t.hijab] * (belakang ? 1.15 : 1);
    x.fillStyle = wh; x.strokeStyle = TINTA; x.lineWidth = 5.5; x.beginPath();
    if (t.hijab === "segiEmpat" || t.hijab === "pashmina") { x.moveTo(-W * 1.08, top); x.quadraticCurveTo(-W * 1.12, top + dalam * 0.45, 0, top + dalam); x.quadraticCurveTo(W * 1.12, top + dalam * 0.45, W * 1.08, top); x.closePath(); }
    else { const lebarK = t.hijab === "khimar" ? 1.38 : t.hijab === "sport" ? 0.82 : 1.06; x.ellipse(0, top, W * lebarK, dalam, 0, 0, Math.PI); x.closePath(); }
    x.fill(); x.stroke();
    if (t.hijab === "pashmina" && !belakang) { // satu ujung panjang menjuntai di bahu
      x.beginPath(); x.moveTo(W * 0.46, top + 4); x.quadraticCurveTo(W * 0.95, top + 60, W * 0.82, top + 128); x.lineTo(W * 0.52, top + 124); x.quadraticCurveTo(W * 0.62, top + 60, W * 0.2, top + 10); x.closePath(); x.fill(); x.stroke();
    }
    if (t.hijab !== "sport") garisTipis([[-W * 0.5, top + 14], [0, top + dalam * 0.6]], 3, "rgba(30,20,50,0.18)");
  }
  // rompi dipakai di atas kain hijab supaya strip reflektifnya tetap terlihat dari depan
  if (t.rompi) { x.save(); x.clip(baju); rompi(); x.restore(); x.lineWidth = 6.5; x.strokeStyle = TINTA; x.stroke(baju); }
  // lanyard dengan kartu nama, kalung (tidak terlihat di balik hijab atau turtleneck)
  if (t.lanyard && depan) { garisTipis([[-12, -h + 2], [-3, -h + 66]], 3.5, "#3d4f6e"); garisTipis([[12, -h + 2], [3, -h + 66]], 3.5, "#3d4f6e"); x.fillStyle = "#f6f3ec"; x.strokeStyle = TINTA; x.lineWidth = 3.5; x.beginPath(); x.roundRect(-11, -h + 64, 22, 30, 3); x.fill(); x.stroke(); x.fillStyle = "#3d4f6e"; x.fillRect(-9, -h + 67, 18, 7); }
  if (t.kalung && depan && t.rambut !== "hijab" && t.atasan !== "turtleneck") { x.strokeStyle = "#c9a35a"; x.lineWidth = 3; x.beginPath(); x.moveTo(-15, -h + 2); x.quadraticCurveTo(0, -h + 26, 15, -h + 2); x.stroke(); x.fillStyle = "#d9b45a"; x.strokeStyle = TINTA; x.lineWidth = 2.5; x.beginPath(); x.arc(0, -h + 17, 4.5, 0, Math.PI * 2); x.fill(); x.stroke(); }
  // ransel: tali di bahu (depan), tas di punggung (belakang dan samping)
  if (t.aksesori === "ransel") {
    x.strokeStyle = TINTA; x.lineWidth = 4;
    if (depan) for (const sx of [-1, 1]) { x.fillStyle = hex(t.warnaTas); x.beginPath(); x.roundRect(sx * wb * 0.58 - 6, -h + 2, 12, h * 0.62, 5); x.fill(); x.stroke(); }
    else { const bx = samping ? -w2 * 1.0 - 26 : -w2 * 0.66, bw = samping ? 30 : w2 * 1.32; x.fillStyle = hex(t.warnaTas); x.beginPath(); x.roundRect(bx, -h * 0.86, bw, h * 0.68, 10); x.fill(); x.stroke(); x.fillStyle = shade(hex(t.warnaTas), 0.85); x.beginPath(); x.roundRect(bx + 4, -h * 0.5, bw - 8, h * 0.26, 6); x.fill(); x.stroke(); }
  }
  // tali tas selempang menyilang badan
  if (t.aksesori === "tasSelempang" && !samping) { x.strokeStyle = TINTA; x.lineWidth = 8; x.beginPath(); x.moveTo(wb * 0.55, -h + 8); x.lineTo(-wk * 0.9, -14); x.stroke(); x.strokeStyle = hex(t.warnaTas); x.lineWidth = 4.5; x.stroke(); }
  if (t.atasan === "hoodie" && depan) { garisTipis([[-9, -h + 4], [-11, -h + 42]], 3.5, "#f4f0e8"); garisTipis([[9, -h + 4], [11, -h + 42]], 3.5, "#f4f0e8"); }
  x.restore();
  tas(true);

  // ---- lengan depan dan benda ----
  // tampak belakang: tangan yang menekuk ke depan badan (lengan bawah ke dalam) tersembunyi; yang terlihat lengan menggantung
  // tampak belakang: lengan atas menempel di sisi punggung; lengan yang terangkat terlihat utuh
  let tangan, tanganKiri = null;
  // satu tabung utuh (dulu lengan atas di depan dan lengan bawah gelap di belakang terlihat dua potong)
  if (belakang) { if (!tanganKiriB.kedepan) lengan(p.la, -1, false); if (!tanganB.kedepan) lengan(p.ra, 1, false); }
  else if (samping) tangan = lengan(p.la, -1, false);
  else { tanganKiri = lengan(p.la, -1, false); tangan = lengan(p.ra, 1, false); }
  if (p.prop && PROP[p.prop] && PROP[p.prop].lapis !== "belakang" && !p.tanpaProp) { x.save(); PROP[p.prop].lukis(x, { ...konteksProp, tangan, tanganKiri }); x.restore(); }
  if ((p.meja || p.panel) && !p.tanpaProp) {
    x.strokeStyle = TINTA; x.lineWidth = 5;
    if (p.meja) {
      const my = pinggul[1] - 22;
      if (samping) {
        const mx = pinggul[0] + PAHA + 18;
        x.fillStyle = "#c9a77e"; x.beginPath(); x.roundRect(mx - 20, my, 130, 12, 3); x.fill(); x.stroke();
        x.fillStyle = "#a88a66"; x.beginPath(); x.roundRect(mx + 80, my + 12, 10, TANAH - my - 10, 3); x.fill(); x.stroke();
        x.fillStyle = "#3a3f55"; x.beginPath(); x.moveTo(mx - 4, my); x.lineTo(mx + 44, my); x.lineTo(mx + 56, my - 50); x.lineTo(mx + 48, my - 52); x.closePath(); x.fill(); x.stroke();
      } else {
        x.fillStyle = "#c9a77e"; x.beginPath(); x.roundRect(pinggul[0] - 120, my, 240, 14, 3); x.fill(); x.stroke();
        x.fillStyle = "#a88a66"; for (const sx of [-1, 1]) { x.beginPath(); x.roundRect(pinggul[0] + sx * 104 - 5, my + 14, 10, TANAH - my - 12, 3); x.fill(); x.stroke(); }
        // tutup laptop menghadap kamera (layarnya menghadap tokoh)
        x.fillStyle = "#c9c4bb"; x.beginPath(); x.roundRect(pinggul[0] - 46, my - 58, 92, 58, 5); x.fill(); x.stroke();
        x.fillStyle = "#f6f3ec"; x.beginPath(); x.arc(pinggul[0], my - 30, 6, 0, Math.PI * 2); x.fill();
      }
    }
    if (p.panel) {
      const py = pinggul[1] - 40, px = samping ? pinggul[0] + 64 : pinggul[0];
      x.fillStyle = "#9aa39a"; x.beginPath(); x.roundRect(px - (samping ? 10 : 80), py, samping ? 60 : 160, TANAH - py, 6); x.fill(); x.stroke();
      x.fillStyle = "#3a3f55"; x.beginPath(); x.roundRect(px - (samping ? 4 : 66), py + 10, samping ? 40 : 70, 34, 4); x.fill(); x.stroke();
      x.fillStyle = Math.floor(waktu * 2) % 2 ? "#8fcf94" : "#d6a447"; x.beginPath(); x.arc(px + (samping ? 20 : 30), py + 26, 7, 0, Math.PI * 2); x.fill(); x.stroke();
      x.fillStyle = "#c8775a"; x.beginPath(); x.arc(px + (samping ? 20 : 56), py + 26, 7, 0, Math.PI * 2); x.fill(); x.stroke();
    }
  }
  if (tangan && p.benda) gambarBenda(tangan, tanganKiri);
  function gambarBenda(tangan, tanganKiri) {
    x.lineWidth = 5; x.strokeStyle = TINTA;
    const tengah = tanganKiri ? [(tangan[0] + tanganKiri[0]) / 2, (tangan[1] + tanganKiri[1]) / 2] : tangan;
    // balik, pose, dan lengan untuk benda yang menyusun lapisnya sendiri per arah (gitar 2D): benda yang menggambar
    // lengannya sendiri mengembalikan true, jadi lengan tidak digambar ulang di bawah
    const lenganBenda = (a, sisi, o = {}) => lengan(a, sisi, !!o.gelap, o.mulai ?? 0, o.sampai ?? 1, !!o.ukur);
    if (BENDA[p.benda]) { x.save(); const sendiri = BENDA[p.benda](x, { tangan, tanganKiri, tengah, waktu, samping, belakang, pinggul, leher, TINTA, hex, t, balik, pose: p, lengan: lenganBenda }); x.restore();
      // benda yang dipeluk badan (gitar): tangan digambar lagi di atasnya supaya jari ada di leher dan lubang suara
      if (BENDA[p.benda].tanganDiAtas && !belakang && !sendiri) {
        // kanvasLengan: benda 3D (gitar 3D) menutupi papan, jadi lengan yang memeluknya digambar ke kanvas
        // sendiri dengan transformasi yang sama, lalu dipasang sebagai papan kedua di depan benda itu
        const kl = BENDA[p.benda].kanvasLengan?.(), x0 = x;
        if (kl) { kl.setTransform(x0.getTransform()); x = kl; }
        // lenganSamping: benda memilih lengan mana yang di depan benda per sisi (gitar 3D: sisi penekan atau pemetik)
        if (samping && BENDA[p.benda].lenganSamping) BENDA[p.benda].lenganSamping({ x, leher, balik, pose: p, lengan: lenganBenda, kepala: [leher[0], leher[1] - R * 0.8 + (p.kepalaY ?? 0), R] });
        else if (samping) lengan(p.la, -1, false, kl ? 0 : BENDA[p.benda].lenganSampingDiAtas ?? 0.78); else { lengan(p.la, -1, false, kl ? 0.45 : 0.78); lengan(p.ra, 1, false, kl ? 0.45 : BENDA[p.benda].lenganBawahDiAtas ?? 0.78); } // kanvasLengan digambar di atas kepala: mulai dekat siku, dulu pangkal lengan menimpa dagu
        x = x0;
      } }
    else if (p.benda === "hpRekam") { x.fillStyle = "#3a3f55"; x.beginPath(); x.roundRect(tengah[0] - 30, tengah[1] - 34, 60, 34, 5); x.fill(); x.stroke(); x.fillStyle = Math.floor(waktu * 1.5) % 2 ? "#e3695d" : "#3a3f55"; x.beginPath(); x.arc(tengah[0] + 20, tengah[1] - 26, 4, 0, Math.PI * 2); x.fill(); }
    else if (p.benda === "kamera") { x.fillStyle = "#2f3036"; x.beginPath(); x.roundRect(tengah[0] - 32, tengah[1] - 38, 64, 40, 6); x.fill(); x.stroke(); x.fillStyle = "#5a5f6a"; x.beginPath(); x.arc(tengah[0], tengah[1] - 18, 14, 0, Math.PI * 2); x.fill(); x.stroke(); x.fillStyle = "#9fd0ff"; x.beginPath(); x.arc(tengah[0], tengah[1] - 18, 6, 0, Math.PI * 2); x.fill(); }
    // r15 buku: benda yang dibaca menghadap pemegangnya. Kamera di depan pemegang melihat sampul, dari samping melihat
    // punggung buku dan tepi halaman, dari belakang (digambar di balik badan) sampul belakang. Dulu halaman putih dari semua arah.
    else if (p.benda === "buku") { const b = tanganKiri ?? tangan, SAMPUL = "#c8775a"; if (samping) { x.fillStyle = SAMPUL; x.beginPath(); x.roundRect(b[0] - 2, b[1] - 46, 16, 58, 3); x.fill(); x.stroke(); x.fillStyle = "#f6f3ec"; x.fillRect(b[0] + 9, b[1] - 42, 3, 50); } else { x.fillStyle = SAMPUL; x.beginPath(); x.roundRect(b[0] - 8, b[1] - 46, 48, 58, 4); x.fill(); x.stroke(); if (!belakang) { x.fillStyle = "#f3e3c4"; x.fillRect(b[0] - 1, b[1] - 36, 34, 14); x.fillStyle = "#8a4a33"; x.fillRect(b[0] + 3, b[1] - 32, 26, 3); x.fillRect(b[0] + 3, b[1] - 27, 18, 2); } x.strokeStyle = "rgba(30,20,50,0.3)"; x.lineWidth = 2.5; x.beginPath(); x.moveTo(b[0] - 2, b[1] - 44); x.lineTo(b[0] - 2, b[1] + 10); x.stroke(); } x.strokeStyle = TINTA; x.lineWidth = 4; x.beginPath(); x.moveTo(tangan[0], tangan[1]); x.lineTo(tangan[0] - 10, tangan[1] - 24); x.stroke(); }
    else if (p.benda === "bukuBuka") { const T = tengah, SAMPUL = "#b0676a";
      if (samping) { // dari samping: buku terbuka terlihat dari tepinya, sampul tipis di luar dan tepi halaman putih di dalam
        x.save(); x.translate(T[0] + 8, T[1] - 30); x.rotate(-0.18); x.fillStyle = SAMPUL; x.beginPath(); x.roundRect(-6, -26, 12, 52, 3); x.fill(); x.stroke(); x.fillStyle = "#f6f3ec"; x.fillRect(-4, -22, 5, 44); x.restore();
      } else if (!belakang) { // dari depan: sampul belakang di kiri gambar, sampul depan berjudul di kanan, tepi halaman mengintip di atas
        x.fillStyle = "#f6f3ec"; x.beginPath(); x.moveTo(T[0] - 42, T[1] - 54); x.lineTo(T[0], T[1] - 50); x.lineTo(T[0] + 42, T[1] - 54); x.lineTo(T[0] + 42, T[1] - 50); x.lineTo(T[0], T[1] - 46); x.lineTo(T[0] - 42, T[1] - 50); x.closePath(); x.fill(); x.stroke();
        x.fillStyle = SAMPUL; x.beginPath(); x.moveTo(T[0], T[1] - 6); x.lineTo(T[0] - 46, T[1] - 14); x.lineTo(T[0] - 46, T[1] - 52); x.lineTo(T[0], T[1] - 46); x.lineTo(T[0] + 46, T[1] - 52); x.lineTo(T[0] + 46, T[1] - 14); x.closePath(); x.fill(); x.stroke();
        x.fillStyle = "#f3e3c4"; x.beginPath(); x.moveTo(T[0] + 10, T[1] - 40); x.lineTo(T[0] + 38, T[1] - 44); x.lineTo(T[0] + 38, T[1] - 32); x.lineTo(T[0] + 10, T[1] - 28); x.closePath(); x.fill();
        x.fillStyle = "#7a3f3c"; x.fillRect(T[0] + 14, T[1] - 37, 20, 2.5); x.fillRect(T[0] + 14, T[1] - 33, 13, 2);
        x.strokeStyle = "rgba(30,20,50,0.4)"; x.lineWidth = 3; x.beginPath(); x.moveTo(T[0], T[1] - 46); x.lineTo(T[0], T[1] - 6); x.stroke();
      } else { // dari belakang: halaman yang sedang dibaca (sebagian besar tertutup badan)
        x.fillStyle = "#f6f3ec"; x.beginPath(); x.moveTo(T[0], T[1] - 6); x.lineTo(T[0] - 44, T[1] - 14); x.lineTo(T[0] - 44, T[1] - 56); x.lineTo(T[0], T[1] - 48); x.lineTo(T[0] + 44, T[1] - 56); x.lineTo(T[0] + 44, T[1] - 14); x.closePath(); x.fill(); x.stroke(); x.beginPath(); x.moveTo(T[0], T[1] - 48); x.lineTo(T[0], T[1] - 6); x.stroke();
      } }
    else if (p.benda === "kotak") { x.fillStyle = "#c9a77e"; x.beginPath(); x.roundRect(tengah[0] - 40, tengah[1] - 46, 80, 58, 4); x.fill(); x.stroke(); x.strokeStyle = "#8a6a4f"; x.lineWidth = 4; x.beginPath(); x.moveTo(tengah[0] - 40, tengah[1] - 30); x.lineTo(tengah[0] + 40, tengah[1] - 30); x.stroke(); }
    else if (p.benda === "hp" || p.benda === "hpTelinga") { x.fillStyle = "#3a3f55"; x.beginPath(); x.roundRect(tangan[0] - 13, tangan[1] - 42, 26, 40, 5); x.fill(); x.stroke(); x.fillStyle = "#9fd0ff"; x.fillRect(tangan[0] - 8, tangan[1] - 37, 16, 26); }
    else { x.fillStyle = "#ffffff"; x.beginPath(); x.moveTo(tangan[0] - 13, tangan[1] - 36); x.lineTo(tangan[0] + 13, tangan[1] - 36); x.lineTo(tangan[0] + 10, tangan[1] - 4); x.lineTo(tangan[0] - 10, tangan[1] - 4); x.closePath(); x.fill(); x.stroke(); x.fillStyle = "#b07a52"; x.fillRect(tangan[0] - 12, tangan[1] - 27, 24, 8); if (waktu % 2 < 1.4) { x.strokeStyle = "rgba(60,50,70,0.35)"; x.lineWidth = 3; x.beginPath(); x.moveTo(tangan[0] - 3, tangan[1] - 44); x.quadraticCurveTo(tangan[0] + 6, tangan[1] - 54, tangan[0], tangan[1] - 64); x.stroke(); } }
  }
  if (t.telinga === "headphoneLeher" && !belakang) { x.strokeStyle = TINTA; x.lineWidth = 10; x.beginPath(); x.arc(leher[0], leher[1] - 4, 26, 0.1 * Math.PI, 0.9 * Math.PI); x.stroke(); x.strokeStyle = "#4a4652"; x.lineWidth = 5; x.stroke(); x.fillStyle = "#3f3a48"; x.strokeStyle = TINTA; x.lineWidth = 4.5; for (const sx of samping ? [1] : [-1, 1]) { x.beginPath(); x.roundRect(leher[0] + sx * 24 - 11, leher[1] - 6, 22, 30, 9); x.fill(); x.stroke(); } }
  // kerah di leher: tudung hoodie, turtleneck, atau rib bomber
  if (t.atasan === "hoodie" && !samping && !t.luaran) { x.fillStyle = shade(warnaAtas, 0.86); x.lineWidth = 5.5; x.strokeStyle = TINTA; x.beginPath(); x.ellipse(leher[0], leher[1] + 2, lebarBaju * 0.4, 14, p.badan, 0, Math.PI * 2); x.fill(); x.stroke(); }
  x.fillStyle = "#ffffff"; x.lineWidth = 5; x.strokeStyle = TINTA; x.beginPath(); x.roundRect(leher[0] - 9, leher[1] - 16, 18, 20, 6); x.fill(); x.stroke();
  if (t.atasan === "turtleneck") { x.fillStyle = shade(warnaAtas, 0.9); x.beginPath(); x.roundRect(leher[0] - 15, leher[1] - 14, 30, 20, 8); x.fill(); x.stroke(); }
  if (t.atasan === "polo" && depan) for (const sx of [-1, 1]) { x.fillStyle = warnaAtas; x.beginPath(); x.moveTo(leher[0], leher[1] + 6); x.lineTo(leher[0] + sx * 20, leher[1] - 2); x.lineTo(leher[0] + sx * 14, leher[1] + 14); x.closePath(); x.fill(); x.stroke(); }
  if (t.atasan === "koko" && !belakang) { x.fillStyle = warnaAtas; x.strokeStyle = TINTA; x.lineWidth = 5; x.beginPath(); x.roundRect(leher[0] - 16, leher[1] - 6, 32, 14, 6); x.fill(); x.stroke(); }
  if (t.atasan === "batik" && depan) for (const sx of [-1, 1]) { x.fillStyle = warnaAtas; x.strokeStyle = TINTA; x.lineWidth = 5; x.beginPath(); x.moveTo(leher[0], leher[1] + 8); x.lineTo(leher[0] + sx * 22, leher[1] - 3); x.lineTo(leher[0] + sx * 14, leher[1] + 16); x.closePath(); x.fill(); x.stroke(); }
  if (t.atasan === "kemeja" && depan && !t.luaran) for (const sx of [-1, 1]) { x.fillStyle = terang(warnaAtas, 0.4); x.beginPath(); x.moveTo(leher[0], leher[1] + 8); x.lineTo(leher[0] + sx * 22, leher[1] - 3); x.lineTo(leher[0] + sx * 14, leher[1] + 16); x.closePath(); x.fill(); x.stroke(); }
  // r15: tampak belakang, lengan yang terangkat ke samping kepala (swafoto) digambar lagi dari siku ke tangan di atas badan,
  // sebelum kepala. Dulu seluruh lengan tertutup punggung dan kepala, padahal dari belakang lengan itu terlihat terangkat.
  if (belakang && p.benda && BENDA[p.benda]?.lenganAtasBelakang) lengan(p.ra, 1, false, BENDA[p.benda].lenganAtasBelakang);
  // kepala
  gambarKepala(kepala);
  // tangan dan benda di depan wajah (HP di telinga, minum, kamera di mata, garuk kepala) digambar lagi di atas
  // kepala. Dulu kepala menutupi semuanya, jadi tangan dan kamera tampak tembus ke belakang kepala atau leher.
  if (!belakang) {
    const diAtas = (q, batas) => q && q[1] < leher[1] + batas;
    if (samping) { if (diAtas(tangan, 24)) lengan(p.la, -1, false, 0.48); }
    else { if (diAtas(tanganKiri, 24)) lengan(p.la, -1, false, 0.48); if (diAtas(tangan, 24)) lengan(p.ra, 1, false, 0.48); }
    if (p.benda && (diAtas(tangan, 64) || diAtas(tanganKiri, 64))) gambarBenda(tangan, tanganKiri);
  }
  x.restore();
  // titik jangkar di kanvas (sebelum dibalik) untuk benda 3D di tangan dan efek di atas kepala
  // tanganB/tanganKiriB: tangan tampak belakang (diukur sebelum badan) untuk benda 3D yang mencuat di luar punggung
  return { tangan, tanganKiri, tanganB, tanganKiriB, kepala: [leher[0], leher[1] - R * 0.8], atasKepala: [leher[0], leher[1] - R * 1.9], leher, pinggul: [...pinggul], balik, pandang };
}

// ---------- tokoh di dunia 3D ----------
// Aktivitas di ruangan lain. Tiap langkah: [pose, tahan min, tahan maks, peralihan, raut, mulut].
// Raut dan mulut boleh daftar (dipilih acak). Pola ritme kerja: banyak gerak kecil cepat, sesekali jeda panjang.
const AKTIVITAS = {
  ketik: [["ketik1", 0.1, 0.22, 0.06, "fokus", "datar"], ["ketik2", 0.1, 0.22, 0.06, "fokus", "datar"], ["ketik1", 0.1, 0.2, 0.06, "fokus", "datar"], ["ketik2", 0.1, 0.2, 0.06, "fokus", "datar"], ["ketikPikir", 1.2, 2.6, 0.25, ["mikir", "bingung"], ["miring", "datar"]]],
  presentasi: [["tunjukPapan", 1.2, 2.2, 0.22, "senang", "buka"], ["presentasiBicara", 1.4, 2.6, 0.25, ["senang", "netral"], ["buka", "senyum", "lebar"]], ["tunjukPapan2", 0.9, 1.6, 0.2, "heran", "o"], ["presentasiBicara", 1.2, 2.2, 0.25, "senang", "lebar"]],
  catat: [["catat1", 0.18, 0.3, 0.1, "fokus", "datar"], ["catat2", 0.18, 0.3, 0.1, "fokus", "datar"], ["catat1", 0.18, 0.3, 0.1, "fokus", "datar"], ["catatLihat", 1.0, 2.0, 0.25, ["mikir", "heran"], ["datar", "miring"]]],
  rekam: [["rekam", 2.2, 4.0, 0.3, "fokus", "datar"], ["rekamGeser", 1.6, 2.6, 0.6, "fokus", "senyum"], ["rekam", 1.5, 3.0, 0.5, "senang", "senyum"]],
  potret: [["potret", 1.6, 3.0, 0.3, "fokus", "datar"], ["amati", 1.2, 2.2, 0.3, "senang", "senyum"]],
  baca: [["baca", 2.5, 4.5, 0.3, "fokus", "datar"], ["bacaBalik", 0.35, 0.5, 0.18, "netral", "datar"], ["baca", 2.5, 4.0, 0.3, ["fokus", "heran"], ["datar", "o"]]],
  operasi: [["operasi1", 0.25, 0.55, 0.12, "fokus", "datar"], ["operasi2", 0.25, 0.55, 0.12, "fokus", "datar"], ["amatiPinggang", 1.2, 2.2, 0.3, ["mikir", "bingung"], ["miring", "datar"]]],
  amati: [["amati", 2.0, 3.6, 0.35, ["mikir", "heran"], ["datar", "o"]], ["amatiPinggang", 1.6, 2.8, 0.35, ["bingung", "fokus"], ["miring", "datar"]], ["saku", 1.4, 2.4, 0.35, "netral", "diam"]],
  duduk: [["dudukSantai", 2.5, 5, 0.4, ["senang", "netral"], ["senyum", "diam"]], ["dudukHp", 2.5, 5, 0.35, ["netral", "senang", "heran"], ["datar", "senyum", "o"]], ["dudukMinum", 1.2, 2, 0.3, "senang", "o"], ["dudukBersandar", 2.5, 4.5, 0.45, ["lelah", "senang"], ["datar", "senyum"]]],
  sapa: [["sapa1", 0.16, 0.2, 0.12, "senang", "lebar"], ["sapa2", 0.16, 0.2, 0.12, "senang", "lebar"], ["sapa1", 0.16, 0.2, 0.12, "senang", "lebar"], ["sapa2", 0.16, 0.2, 0.12, "senang", "lebar"], ["diam", 1.4, 2.6, 0.3, "senang", "senyum"]],
  telepon: [["hpTelinga", 2.0, 4.0, 0.3, ["netral", "senang", "heran", "kesal"], ["buka", "senyum", "o"]], ["pinggang", 1.4, 2.4, 0.3, ["mikir", "kesal"], ["buka", "datar"]]],
  bawaKotak: [["bawaKotak", 3, 6, 0.3, ["lelah", "fokus"], ["datar", "miring"]]],
};
const POOL_DIAM = ["diam", "geserKiri", "geserKanan", "lipat", "pinggang", "pinggangDua", "hp", "dagu", "lihatJam", "saku", "condong", "diam", "saku", "amati", "tanganBelakang", "catatLihat"];
const BESAR = new Set(["regang", "tunjuk", "lambai", "tertawa", "garuk"]);
const RAUT = { lipat: ["bosan", "datar"], pinggang: ["kesal", "miring"], pinggangDua: ["bosan", "datar"], tunjuk: ["senang", "buka"], garuk: ["mikir", "miring"], dagu: ["mikir", "datar"], hp: ["netral", "datar"], lihatJam: ["bosan", "cemberut"], regang: ["senang", "o"], saku: ["netral", "diam"], condong: ["netral", "senyum"], tanganBelakang: ["senang", "senyum"], amati: ["heran", "o"], catatLihat: ["mikir", "datar"] };
// Gerak besar dibatasi supaya tidak banyak tokoh "memuncak" bersamaan (riset: 1 sampai 3 sekaligus).
const panggung = { besar: new Map() };
const besarAktif = (waktu) => { let n = 0; for (const [, sampai] of panggung.besar) if (sampai > waktu) n++; return n; };

// Tiap tokoh punya watak: tempo, energi, kesabaran, kegelisahan, pose kesukaan, napas, dan fase sendiri.
// Jeda dan urutan pose diacak ulang setiap ganti aksi, jadi tidak ada dua tokoh yang serempak.
export function buatTokoh2d(tokoh, benih = 1, peran = null) {
  const t = typeof tokoh === "number" ? bangkitTokoh(tokoh) : tokoh;
  const kanvas = document.createElement("canvas"); kanvas.width = CW; kanvas.height = CH; const kx = kanvas.getContext("2d", { willReadFrequently: KANVAS_CPU });
  const kk = document.createElement("canvas"); kk.width = kk.height = KS; const kkx = kk.getContext("2d", { willReadFrequently: KANVAS_CPU });
  const kb = document.createElement("canvas"); kb.width = kb.height = KS; const kbx = kb.getContext("2d", { willReadFrequently: KANVAS_CPU });
  const tex = new THREE.CanvasTexture(kanvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  // unggah cepat: kanvas 2D sudah premultiplied dan tidak perlu dibalik, jadi Chrome bisa menyalin GPU ke GPU
  // tanpa membaca balik ke CPU (flipY dan unpremultiply memaksa jalur lambat). UV papan dibalik sebagai gantinya.
  if (UNGGAH_CEPAT) { tex.premultiplyAlpha = true; tex.flipY = false; }
  const tinggi = 2.7 * (GAYA === "c" ? 1.13 : 1), lebar = (tinggi * CW) / CH; // gaya bongsor berkaki pendek: papan diperbesar supaya tetap setinggi orang dewasa // tokoh sekitar 1,75 m, bahu sekitar 1,3 m: di balik konter 1,06 m bahu masih terlihat
  const papan = new THREE.Mesh(new THREE.PlaneGeometry(lebar, tinggi).translate(0, tinggi / 2 - tinggi * (CH - TANAH - SOL) / CH, 0), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.05, premultipliedAlpha: UNGGAH_CEPAT }));
  if (UNGGAH_CEPAT) { const uv = papan.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); }
  papan.material.userData.outlineParameters = { visible: false };
  // depthWrite tetap nyala: tanpa itu garis tepi OutlineEffect dinding di belakang tergambar menembus tokoh.
  // Papan tokoh yang berdekatan hampir sejajar (semua menghadap kamera), dan kafe menjaga jarak antartokoh.
  const bayang = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), new THREE.MeshBasicMaterial({ color: 0x3b2f2a, transparent: true, opacity: 0.24, depthWrite: false }));
  bayang.rotation.x = -Math.PI / 2; bayang.position.y = 0.006; bayang.scale.set(1.3, 0.65, 1);
  const wadah = new THREE.Group(); wadah.add(papan, bayang);
  let a = (benih * 7907 + 1013) % 233280; const rnd = () => ((a = (a * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 5; i++) rnd();
  const watak = {
    tempo: 0.8 + rnd() * 0.45, energi: 0.6 + rnd() * 0.8, sabar: 0.6 + rnd() * 1.0, gelisah: 0.1 + rnd() * 0.5,
    suka: POOL_DIAM.map(() => (rnd() < 0.3 ? 4 : rnd() < 0.5 ? 1 : 0.3)),
    fase: [rnd() * 9, rnd() * 9, rnd() * 9], napas: 3.2 + rnd() * 1.8, peka: rnd() < 0.7,
  };
  const pilihDiam = (hindari, waktu) => {
    let jum = 0; const penuh = besarAktif(waktu) >= 2;
    const w = POOL_DIAM.map((n, i) => (n === hindari || (penuh && BESAR.has(n)) ? 0 : watak.suka[i])); w.forEach((v) => (jum += v));
    let r = rnd() * jum; for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return POOL_DIAM[i]; } return "diam";
  };
  let dari = POSE.diam, ke = POSE.diam, tPindah = 1, durasi = 0.14, tahan = rnd() * 4, siklus = rnd() * 8, kini = "diam";
  let kedipMulai = -1, kedipBerikut = 0.5 + rnd() * 4, kedipGanda = false, kunci = "", ekspresi = "netral", mulut = "diam";
  let lirik = 0, lirikSampai = 0, lirikBerikut = 1 + rnd() * 4;
  const pegas = { a: 0, va: 0, y: 0, vy: 0, bodyLalu: null, lengan: null, vl: [0, 0, 0, 0] };
  let jangkar = null, oTerakhir = null;
  let gambarLalu = -1, posLalu = null, laju = 0;
  let balikTetap = false, pandangTetap = "depan", mikroBerikut = 2 + rnd() * 3;
  let langkahAkt = -1, seragamUntuk = null, peranAkt = null, dudukHalus = null;
  let ketukKaki = 0, angguk = -9, reaksi = null, beatBerikut = 0, toleh = 0, tolehSampai = 0, gilLalu = null, jedaGiliran = 0;
  const ganti = (nama, cepat, waktu = 0) => {
    if (nama === kini) return; dari = campurPose(dari, ke, kurvaPose(ke, Math.min(1, tPindah))); ke = POSE[nama]; kini = nama; tPindah = 0;
    durasi = ((cepat ?? 0.15) / watak.tempo) * (0.85 + rnd() * 0.3);
    if (BESAR.has(nama)) panggung.besar.set(benih, waktu + 2.5);
  };
  const v = new THREE.Vector3(), qInduk = new THREE.Quaternion(), vKam = new THREE.Vector3();
  let skala = 1;
  return {
    // KONTRAK untuk modul lain (objek 3D di tangan, efek di atas kepala). Koordinat dunia three.js.
    // titik(): { kepala, atasKepala, tanganKanan, tanganKiri, tanganBelakang, tanganKiriBelakang, leher, pandang } atau null sebelum bingkai pertama.
    // tanganKanan = tangan yang digambar paling depan (tampak samping: lengan depan); tanganKiri null di tampak samping/belakang.
    // keadaan(): { aktivitas, pose, ekspresi, mulut, jalan, kondisi, arah } untuk memicu efek dan benda.
    titik() {
      if (!jangkar) return null;
      const ubah = (c) => { if (!c) return null; const cx = jangkar.balik ? CW - c[0] : c[0]; const v = new THREE.Vector3((cx / CW - 0.5) * lebar, ((TANAH + SOL - c[1]) * tinggi) / CH, 0.03); papan.updateWorldMatrix(true, false); return papan.localToWorld(v); };
      return { kepala: ubah(jangkar.kepala), atasKepala: ubah(jangkar.atasKepala), tanganKanan: ubah(jangkar.tangan), tanganKiri: ubah(jangkar.tanganKiri), tanganBelakang: ubah(jangkar.tanganB), tanganKiriBelakang: ubah(jangkar.tanganKiriB), leher: ubah(jangkar.leher), pinggul: ubah(jangkar.pinggul), pandang: jangkar.pandang };
    },
    // kondisi: keadaan antrean dari halaman (mis. "bayar", "antre", "ambil"); arah: rotasi y hadap tokoh di dunia
    keadaan: () => ({ aktivitas: oTerakhir ? oTerakhir.peran ?? peran : peran, pose: kini, ekspresi, mulut, jalan: kini === "jalan", kondisi: oTerakhir?.keadaan ?? null, arah: oTerakhir?.arah ?? Math.PI }),
    g: wadah, t, watak, debug: () => ({ kini, tahan: +tahan.toFixed(2), langkahAkt, ekspresi, lengan: pegas.lengan?.map((v) => +v.toFixed(2)) }),
    // peristiwa di ruangan: sebagian menoleh dengan jeda masing-masing, sebagian tidak peduli
    reaksi(waktu, jenis) { if (watak.peka && rnd() < 0.75) reaksi = { mulai: waktu + 0.1 + (rnd() * 0.7) / watak.tempo, sampai: 0, jenis, arah: rnd() < 0.5 ? -1 : 1 }; },
    perbarui(o, waktu, kamera, dt) {
      oTerakhir = o;
      // kecepatan nyata dari perpindahan, dihaluskan; tokoh yang nyaris diam tidak lagi berjalan di tempat
      const jarakTempuh = posLalu ? Math.hypot(o.pos[0] - posLalu[0], o.pos[1] - posLalu[1]) : 0;
      posLalu = [o.pos[0], o.pos[1]];
      if (dt > 0) laju += (Math.min(3, jarakTempuh / dt) - laju) * Math.min(1, dt * 10);
      wadah.position.set(o.pos[0], 0, o.pos[1]);
      // SITUS: wadah boleh berada di grup yang diputar (gedung di tepi selatan kanal menghadap utara). Arah ke kamera
      // dihitung di kerangka induk, supaya papan dan arah hadap (o.arah) memakai satu kerangka.
      wadah.getWorldPosition(v); wadah.parent?.getWorldQuaternion(qInduk); const yawInduk = 2 * Math.atan2(qInduk.y, qInduk.w), cY = Math.cos(yawInduk), sY = Math.sin(yawInduk);
      const dxw = kamera.position.x - v.x, dzw = kamera.position.z - v.z, kx2 = dxw * cY - dzw * sY, kz2 = dxw * sY + dzw * cY, kl = Math.hypot(kx2, kz2) || 1;
      papan.rotation.y = Math.atan2(kx2, kz2);
      const fx = -Math.sin(o.arah ?? 0), fz = -Math.cos(o.arah ?? 0);
      const dot = (fx * kx2 + fz * kz2) / kl, sil = (fx * kz2 - fz * kx2) / kl;
      const jalan = (o.gerak ?? 0) > 0.35 && (o.diTempat || laju > 0.18);
      // arah pandang berganti seketika begitu sudut kamera melewati batas, dengan pita 0,07 di sekitar batas supaya tidak
      // berkedip. Dulu pergantiannya ditunda 0,25 s: saat kamera diputar, wajah tetap menghadap kamera seperempat detik
      // sesudah tokoh mestinya sudah terlihat dari samping, jadi kepala tampak menoleh mengikuti kamera.
      const tp = pandangTetap, bB = -0.3 + (tp === "belakang" ? 0.07 : tp === "samping" ? -0.07 : 0);
      const bD = 0.35 + (tp === "samping" ? 0.07 : tp === "depan" ? -0.07 : 0), bJ = 0.55 + (tp === "samping" ? 0.07 : -0.07);
      const calon = jalan && Math.abs(dot) < bJ ? "samping" : dot < bB ? "belakang" : dot < bD ? "samping" : "depan";
      pandangTetap = calon;
      let pandang = pandangTetap;
      if (sil > 0.15) balikTetap = false; else if (sil < -0.15) balikTetap = true;
      // tampak belakang selalu dicerminkan: tangan kanan tokoh yang di tampak depan ada di kiri gambar, dari belakang ada
      // di kanan gambar. Dulu tidak dicerminkan, jadi pose tak simetris (menyiram, menunjuk, memegang HP satu tangan)
      // dari belakang memakai tangan yang salah dan bendanya jauh dari pot, meja, atau rak di dunia 3D.
      let balik = (pandang === "samping" && balikTetap) || pandang === "belakang";
      if (!jalan && waktu < tolehSampai && pandang === "depan") { lirik = toleh; }
      tahan -= dt; tPindah += dt / durasi;
      const peranKini = o.peran ?? peran;
      // peran baru mulai dari langkah pertamanya. Dulu langkahAkt dan sisa tahan peran lama terbawa: pose menjangkau
      // baru muncul setelah langkah solder atau obeng habis (sampai 5 s), padahal benda sudah meluncur ke tangan.
      if (peranKini !== peranAkt) { peranAkt = peranKini; langkahAkt = -1; if (o.serempak != null) tahan = 0; }
      // seragam kerja menurut aktivitas, dipasang sekali; kepala dilukis ulang karena helm dan kacamata
      // o.seragam: seragam dipakai sejak awal (skenario), bukan baru saat aktivitas kerja dimulai; dulu teknisi tiba-tiba
      // berganti jas lab dan kacamata di tengah adegan
      if (o.seragam && !t.seragam) { pakaiSeragam(t, o.seragam); kunci = ""; }
      if (peranKini !== seragamUntuk) { seragamUntuk = peranKini; if (SERAGAM[peranKini] && !t.seragam) { pakaiSeragam(t, SERAGAM[peranKini]); kunci = ""; } }
      // baru berhenti: pose langkah terakhir dilepas. Dulu pose langkah samping tertahan sampai giliran pose berikut,
      // lalu tergambar di tampak depan/belakang (kaki dan lengan miring ke satu arah).
      if (!jalan && kini === "jalan") {
        if (pandang === "samping") ganti("diam", 0.22, waktu); else { dari = ke = POSE.diam; kini = "diam"; tPindah = 1; }
        tahan = 0.6 + rnd() * 1.2;
      }
      if (jalan) {
        // satu siklus 8 kunci = dua langkah sekitar 1,3 m; di halaman uji tanpa perpindahan pakai waktu
        siklus += o.diTempat ? dt * (o.lari ? 6 : 8) * watak.tempo : jarakTempuh * (8 / (o.lari ? 2.2 : 1.3)) * (1.1 - watak.tempo * 0.15);
        // kunci jalan dicampur halus (slow in/out antarkunci), bukan melompat dari kunci ke kunci
        const lari = !!o.lari;
        const daftar = lari ? (pandang === "samping" ? LARI_SAMPING : LARI_DEPAN) : pandang === "samping" ? SAMPING : DEPAN, k = Math.floor(siklus), f = siklus - k;
        // tampak samping: 4 kunci satu langkah, langkah berikutnya kaki ditukar. Tampak depan/belakang: 4 kunci
        // (kiri angkat, turun, kanan angkat, turun) sudah satu siklus penuh, jadi tidak ditukar lagi.
        const kunciJalan = (i) => { const p = POSE[daftar[i % 4]]; return (daftar === SAMPING || daftar === LARI_SAMPING) && i % 8 >= 4 ? tukar(p) : p; };
        const sas = campurPose(kunciJalan(k), kunciJalan(k + 1), f * f * (3 - 2 * f));
        // sambil berjalan: main HP, membawa gelas, membawa kotak, atau tangan di saku; kaki tetap melangkah
        const bawa = o.bawa ? POSE[{ hp: "hp", gelas: "minum1", kotak: "bawaKotak", saku: "saku" }[o.bawa] ?? o.bawa] : null;
        if (bawa) { sas.la = bawa.la; sas.ra = o.bawa === "gelas" ? bawa.ra : bawa.ra; if (o.bawa === "gelas") sas.la = sas.la; sas.benda = bawa.benda; sas.prop = bawa.prop; sas.depanLa = bawa.depanLa; sas.depanRa = bawa.depanRa; sas.maju = bawa.maju; sas.sisi = bawa.sisi; if (o.bawa === "hp") sas.kepala = 0.18; }
        dari = ke = sas; tPindah = 1; kini = "jalan";
        if (o.lari) { ekspresi = "fokus"; mulut = "buka"; } else if (o.bawa === "hp") { ekspresi = "netral"; mulut = "datar"; } else { ekspresi = "netral"; mulut = "diam"; }
      } else if (o.ketuk) {
        if (tahan <= 0) { ganti(kini === "ketuk1" ? "ketuk2" : "ketuk1", 0.06, waktu); tahan = 0.12 + rnd() * 0.35; }
        ekspresi = "netral"; mulut = Math.floor(waktu * 2.3) % 3 === 0 ? "buka" : "senyum";
      } else if (o.keadaan === "bayar" || peranKini === "ngobrol") {
        // bergantian bicara; jeda pergantian 0 sampai 0,5 s; gerak tangan pada ketukan kata tiap 0,9-1,2 s
        const panjang = 2.2 + watak.sabar * 1.5;
        let giliran = peranKini === "ngobrol" ? Math.floor((waktu + (o.giliran ?? 0)) / panjang) % 2 === 0 : true;
        if (giliran !== gilLalu) { jedaGiliran = waktu + rnd() * 0.5; gilLalu = giliran; }
        if (giliran && waktu < jedaGiliran) giliran = false;
        if (giliran) {
          if (waktu > beatBerikut) { ganti(["bicara1", "bicara2", "bicara3", "bicara4", "angkatBahu", "diam"][Math.floor(rnd() * 6)], 0.12, waktu); beatBerikut = waktu + (0.9 + rnd() * 0.35) / watak.tempo; ekspresi = ["senang", "netral", "kaget", "mikir", "senang"][Math.floor(rnd() * 5)]; angguk = rnd() < 0.4 ? waktu : angguk; }
          const suku = Math.floor(waktu * (5.5 + watak.tempo * 1.5) + watak.fase[0]); mulut = ["buka", "lebar", "diam", "o", "buka", "datar"][suku % 6];
        } else {
          if (!["dengar", "lipat", "tertawa", "saku"].includes(kini)) ganti(rnd() < 0.5 ? "dengar" : "saku", 0.2, waktu);
          if (tahan <= 0) {
            if (rnd() < 0.2 && besarAktif(waktu) < 2) { ganti("tertawa", 0.12, waktu); ekspresi = "senang"; mulut = "lebar"; tahan = 0.8 + rnd() * 0.5; }
            else { ganti(["dengar", "lipat", "saku"][Math.floor(rnd() * 3)], 0.22, waktu); ekspresi = rnd() < 0.6 ? "netral" : "senang"; mulut = "senyum"; tahan = (1 + rnd() * 2) * watak.sabar; if (rnd() < 0.6) angguk = waktu; }
          }
        }
      } else if (o.keadaan === "ambil") {
        if (kini !== "ambil1" && kini !== "ambil2") { ganti("ambil1", 0.18, waktu); tahan = 0.45 + rnd() * 0.3; }
        else if (kini === "ambil1" && tahan <= 0) { ganti("ambil2", 0.16, waktu); tahan = 99; }
        ekspresi = "senang"; mulut = "lebar";
      } else if (AKTIVITAS[peranKini]) {
        const daftarA = AKTIVITAS[peranKini];
        // aktivitas berpasangan (peluk, tukar barang) mengikuti jam bersama, bukan watak, supaya dua orang serempak
        if (SEREMPAK.has(peranKini)) {
          const total = daftarA.reduce((j, l) => j + l[1], 0); let u = waktu % total, i = 0;
          while (u >= daftarA[i][1]) { u -= daftarA[i][1]; i++; }
          if (i !== langkahAkt) { langkahAkt = i; const [nama, , , cepat, rt, mt] = daftarA[i]; ganti(nama, cepat, waktu); kini = nama; ekspresi = Array.isArray(rt) ? rt[0] : rt; mulut = Array.isArray(mt) ? mt[0] : mt; }
        } else {
        if (langkahAkt < 0) tahan = Math.min(tahan, o.serempak != null ? 0 : rnd() * 0.3); // aktivitas langsung dimulai, tidak menunggu jeda awal
        if (tahan <= 0) {
          langkahAkt = (langkahAkt + 1) % daftarA.length;
          // sesekali melompati langkah supaya dua orang dengan aktivitas sama tidak seirama
          if (!daftarA.urut && rnd() < 0.15) langkahAkt = (langkahAkt + 1) % daftarA.length; // urut: langkah berantai (swafoto)
          const [nama, t0, t1, cepat, rt, mt] = daftarA[langkahAkt];
          ganti(nama, cepat, waktu); kini = nama; tahan = (t0 + rnd() * (t1 - t0)) / (nama.startsWith("ketik") || nama.startsWith("sapa") ? watak.tempo : 1 / watak.sabar);
          const ambil = (v) => (Array.isArray(v) ? v[Math.floor(rnd() * v.length)] : v);
          ekspresi = ambil(rt); mulut = ambil(mt);
        }
        }
      } else if (peranKini === "minum") {
        if (tahan <= 0) { ganti(kini === "minum1" ? "minum2" : rnd() < 0.8 ? "minum1" : "lihatJam", 0.22, waktu); tahan = kini === "minum2" ? 0.8 + rnd() * 0.7 : (2 + rnd() * 3.5) * watak.sabar; }
        ekspresi = kini === "minum2" ? "senang" : kini === "lihatJam" ? "bosan" : "netral"; mulut = kini === "minum2" ? "o" : "senyum";
      } else if (peranKini === "hp") {
        if (tahan <= 0) { const r = rnd(); ganti(r < 0.6 ? "hp" : r < 0.8 ? "hpTelinga" : r < 0.9 ? "garuk" : "condong", 0.16, waktu); tahan = (1.8 + rnd() * 3.5) * watak.sabar; ekspresi = kini === "hp" ? (rnd() < 0.3 ? "senang" : rnd() < 0.2 ? "kaget" : "netral") : kini === "garuk" ? "mikir" : "senang"; }
        mulut = kini === "hpTelinga" ? ["buka", "diam", "senyum", "o"][Math.floor(waktu * (4 + watak.tempo) + watak.fase[1]) % 4] : ekspresi === "senang" ? "senyum" : ekspresi === "kaget" ? "o" : "datar";
      } else if (tahan <= 0) {
        ganti(pilihDiam(kini, waktu), 0.32, waktu); tahan = (3.5 + rnd() * 7) * watak.sabar; // orang mengantre menahan satu pose beberapa detik
        const r = RAUT[kini] ?? ["netral", "diam"]; ekspresi = r[0]; mulut = r[1];
        if (rnd() < watak.gelisah) ketukKaki = waktu + 1 + rnd() * 1.5;
        if (rnd() < 0.35) { toleh = rnd() < 0.5 ? -1 : 1; tolehSampai = waktu + 1 + rnd() * 1.5; lirik = toleh; lirikSampai = tolehSampai; }
      }
      if (!jalan && !reaksi && waktu > mikroBerikut && (o.keadaan === "antre" || peranKini === "hp" || peranKini === "minum")) {
        const m = [["senang", "senyum"], ["mikir", "miring"], ["bosan", "datar"], ["netral", "o"], ["senang", "lebar"], ["kesal", "cemberut"], ["sedih", "datar"], ["netral", "senyum"]][Math.floor(rnd() * 8)];
        ekspresi = m[0]; mulut = m[1]; mikroBerikut = waktu + 1.5 + rnd() * 3 / watak.energi; angguk = rnd() < 0.3 ? waktu : angguk;
      }
      let tambahKepala = 0;
      if (reaksi && waktu >= reaksi.mulai) {
        if (!reaksi.sampai) { reaksi.sampai = waktu + 0.9 + rnd() * 0.8; lirik = reaksi.arah; lirikSampai = reaksi.sampai; }
        if (waktu < reaksi.sampai) { ekspresi = reaksi.jenis === "lunas" ? "senang" : "kaget"; tambahKepala = reaksi.arah * 0.1; } else reaksi = null;
      }
      // mata: kedip 0,13 s tertutup lalu 0,08 s setengah, kadang ganda; lirik melompat cepat lalu ditahan
      if (waktu > kedipBerikut) { kedipMulai = waktu; kedipGanda = rnd() < 0.15; kedipBerikut = waktu + (2 + rnd() * 4) * (kini === "hp" ? 1.8 : 1); }
      const dk = waktu - kedipMulai; let kedip = false;
      if (dk >= 0 && dk < 0.13) kedip = true; else if (dk >= 0.13 && dk < 0.21) kedip = "setengah"; else if (kedipGanda && dk >= 0.3 && dk < 0.43) kedip = true;
      if (waktu > lirikBerikut) { lirik = [-1, 1, 0, -1, 1][Math.floor(rnd() * 5)]; lirikSampai = waktu + 0.6 + rnd() * 1.4; lirikBerikut = waktu + (2.5 + rnd() * 5) / watak.tempo; }
      if (waktu > lirikSampai && !reaksi) lirik = 0;
      const lirikY = kini === "hp" || kini === "lihatJam" || kini === "ambil1" ? 1 : 0;
      // pose + tahan bergerak: napas, ayun badan, angguk, ketuk kaki; tiap bagian dengan fase sendiri
      const p = campurPose(dari, ke, kurvaPose(ke, Math.min(1, tPindah)));
      // duduk dan berdiri makan waktu (0,45 s penuh), juga saat mulai berjalan dari kursi: berjalan memasang pose
      // langkah seketika, jadi tanpa batas ini tokoh berdiri dalam satu bingkai.
      dudukHalus = dudukHalus === null ? p.duduk ?? 0 : dudukHalus + Math.max(-dt / 0.45, Math.min(dt / 0.45, (o.bangkit ? 0 : p.duduk ?? 0) - dudukHalus)); p.duduk = dudukHalus; o.dudukSisa = dudukHalus; // skenario menunggu tokoh berdiri sebelum melangkah
      // bangkit dari kursi: lengan ikut turun ke sisi badan selama badan berdiri (dulu lengan menahan pose duduk, misalnya
      // mengetik di udara, sampai tokoh tegak 0,45 s kemudian).
      if (o.bangkit) { const b = campurPose(p, POSE.diam, 1 - dudukHalus); p.la = b.la; p.ra = b.ra; p.depanLa = b.depanLa; p.depanRa = b.depanRa; p.silang = b.silang; p.bebasSiku = b.bebasSiku; }
      // perabot dan papan berupa objek 3D di ruangan: gambar perabot di papan tokoh dimatikan
      if (o.tanpaProp) p.tanpaProp = true;
      // pose yang menjulur ke depan (menyerahkan, mendorong) punya lengan sendiri untuk tampak depan dan belakang
      if (pandang !== "samping") { if (p.depanLa) p.la = p.depanLa; if (p.depanRa) p.ra = p.depanRa; }
      if (!jalan) {
        const e = watak.energi, f = watak.fase;
        p.badan += Math.sin(waktu * (0.55 + e * 0.2) + f[0]) * 0.014 * e;
        p.kepala += Math.sin(waktu * (0.7 + e * 0.3) + f[1]) * 0.03 * e + tambahKepala;
        p.turun += Math.sin((waktu * Math.PI * 2) / watak.napas + f[2]) * 1.6;
        if (waktu - angguk < 0.45) p.kepala += Math.sin(((waktu - angguk) / 0.45) * Math.PI * 2) * 0.08;
        if (waktu < ketukKaki) p.angkatR = Math.max(0, Math.sin(waktu * 2 * Math.PI * (2 + watak.tempo))) * 0.3;
        // lengan sedikit tertinggal dari badan (gerak bertumpuk)
        p.la = [p.la[0] + Math.sin(waktu * 0.8 + f[2]) * 0.03 * e, p.la[1]]; p.ra = [p.ra[0] + Math.sin(waktu * 0.75 + f[0]) * 0.03 * e, p.ra[1]];
      }
      // tampak samping saat diam: satu kaki sedikit maju dan lengan depan sedikit ke depan, supaya tidak jadi satu batang
      if (!jalan && pandang === "samping") { p.ll = [p.ll[0] + 0.1, p.ll[1] + 0.05]; p.rl = [p.rl[0] - 0.08, p.rl[1]]; p.la = [p.la[0] + 0.14, p.la[1] + 0.2]; p.ra = [p.ra[0] - 0.08, p.ra[1] + 0.1]; }
      const sisi = pandang === "samping" ? 1 : Math.round(-sil * 4) / 10;
      const kilau = AKTIVITAS[peranAkt]?.kilau ?? "titik"; // ring light: catchlight cincin (katalog-aktivitas)
      const kk2 = `${pandang}|${sisi}|${ekspresi}|${mulut}|${kedip}|${lirik}|${lirikY}|${kilau}`;
      if (kk2 !== kunci) { lukisKepala(kkx, t, { lirik, lirikY, ekspresi, mulut, kedip, pandang, sisi, kilau }, kbx); kunci = kk2; }
      // gerak sekunder: kepala (dan rambut di dalamnya) mengikuti badan lewat pegas setengah teredam
      if (dt > 0) {
        const h = Math.min(dt, 0.05), K = 140, D = 13;
        if (pegas.bodyLalu === null) { pegas.a = p.kepala; pegas.bodyLalu = p.turun; }
        pegas.va += (K * (p.kepala - pegas.a) - D * pegas.va) * h; pegas.a += pegas.va * h;
        const dBadan = p.turun - pegas.bodyLalu; pegas.bodyLalu = p.turun;
        pegas.y -= dBadan; // kepala tertinggal saat badan naik/turun
        pegas.vy += (-K * pegas.y - D * pegas.vy) * h; pegas.y += pegas.vy * h;
        pegas.y = Math.max(-8, Math.min(8, pegas.y));
        p.kepala = pegas.a; p.kepalaY = pegas.y; p.kepalaSq = Math.max(-0.05, Math.min(0.05, pegas.y * 0.008));
        // lengan mengejar pose lewat pegas setengah teredam: tertinggal sedikit lalu melewati target dan kembali
        const tujuan = [p.la[0], p.la[1], p.ra[0], p.ra[1]];
        if (!pegas.lengan) pegas.lengan = [...tujuan];
        const w0 = 2 * Math.PI * (jalan ? 5.5 : 3.6), z = jalan ? 0.7 : ke.halus ? 0.72 : 0.5; // pose halus: pantulan kecil saja
        // langkah kecil (maks 5 ms) supaya pegas kaku tetap stabil pada bingkai lambat
        const nSub = Math.ceil(h / 0.005), hs = h / nSub;
        for (let n = 0; n < nSub; n++) for (let i = 0; i < 4; i++) { pegas.vl[i] += (w0 * w0 * (tujuan[i] - pegas.lengan[i]) - 2 * z * w0 * pegas.vl[i]) * hs; pegas.lengan[i] += pegas.vl[i] * hs; }
        p.la = [pegas.lengan[0], pegas.lengan[1]]; p.ra = [pegas.lengan[2], pegas.lengan[3]];
        // squash saat turun (kontak), stretch saat naik; karet paling kuat
        const kSq = GAYA === "a" ? 0.012 : GAYA === "c" ? 0.006 : 0.003;
        p.sq = jalan ? Math.max(-0.06, Math.min(0.08, p.turun * kSq)) : 0;
      }
      // gaya karet digambar 12 kali per detik (on twos); pegas dan simulasi tetap berjalan tiap bingkai
      // kanvas tokoh dilukis dan diunggah ke GPU paling banyak HZ_TOKOH kali per detik (karet: 12, on twos).
      // Mengunggah 15 kanvas 420x640 tiap bingkai membuat kafe turun ke sekitar 12 fps.
      const hz = GAYA === "a" ? 12 : jalan ? HZ_TOKOH : HZ_TOKOH / 2; // diam: on twos (12), berjalan: 24
      // arah pandang atau cermin berganti: dilukis bingkai ini juga, di luar jatah hz dan anggaran. Dulu ikut antre, jadi
      // saat kamera diputar wajah lama bertahan sampai 0,1 s lebih sesudah batas sudut terlewati.
      const gantiArah = !!jangkar && (jangkar.pandang !== pandang || !!jangkar.balik !== !!balik);
      // di luar bingkai: tidak dilukis dan tidak memakai jatah; lukisan pertama tetap dibuat supaya kanvas tidak kosong
      if (gambarLalu >= 0 && kamera.isCamera && !diBingkai(kamera, papan, waktu)) return; // kembaran layar HP (objek3d.js) memakai kamera palsu
      if (!gantiArah && gambarLalu >= 0 && waktu - gambarLalu < 1 / hz - 1e-4) return;
      // anggaran per bingkai: paling banyak 3 tokoh dilukis ulang dalam satu bingkai, sisanya menunggu bingkai berikut
      if (anggaran.waktu !== waktu) { anggaran.waktu = waktu; anggaran.sisa = 3; }
      if (!gantiArah && gambarLalu >= 0 && anggaran.sisa <= 0) return;
      anggaran.sisa--;
      gambarLalu = gambarLalu < 0 ? waktu - Math.random() / hz : waktu; // fase acak: unggahan tersebar ke bingkai berbeda
      // tinggi papan di layar: tinggi papan dibagi tinggi bingkai yang terlihat pada jarak papan
      const jarakKam = Math.max(0.1, kamera.position.distanceTo(papan.getWorldPosition(vKam)));
      const px = (tinggi * TINGGI_LAYAR) / (2 * jarakKam * Math.tan(((kamera.fov ?? 40) * Math.PI) / 360));
      const skalaBaru = BENDA[p.benda]?.kanvasLengan || !kamera.isCamera ? 1 : skalaKanvas(px, skala);
      if (skalaBaru !== skala) {
        skala = skalaBaru;
        kanvas.width = Math.round(CW * skala); kanvas.height = Math.round(CH * skala);
        tex.dispose(); // ukuran berubah: penyimpanan GPU lama tidak bisa dipakai ulang
      }
      kx.setTransform(skala, 0, 0, skala, 0, 0);
      jangkar = lukisBadan(kx, t, p, pandang, balik, kk, 1 + Math.sin((waktu * Math.PI * 2) / watak.napas) * 0.012, waktu + benih, kb);
      tex.needsUpdate = true;
    },
  };
}
