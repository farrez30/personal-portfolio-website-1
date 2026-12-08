// SALINAN dari previs studio-divisi (_referensi/portofolio-arah/studio-divisi/previs/tembus.js, diubah 2026-12-07_16:37), putaran 16 gaya B.
// Karya sendiri (sesi studio-divisi), dibawa ke situs lewat prosedur ATM: salinan apa adanya dulu, adaptasi di komit berikutnya.
// Tokoh 2D tidak boleh menembus benda 3D.
//
// Tokoh adalah papan datar yang menghadap kamera, kedalamannya ditarik `g` meter ke kamera (pasangKedalaman di
// objek3d.js). Benda yang permukaannya memotong kedalaman papan di area badan tampak menembus: separuh benda
// tergambar di depan badan, separuh di belakang, dengan garis potong lurus di tengah wajah atau badan. Dulu `g`
// tetap 0,2 m (kursi dan papan tulis punya pengecualian sendiri), jadi setiap benda yang berjarak 0,15 sampai
// 0,3 m dari tokoh bisa memotong dari sudut kamera tertentu. Ini lolos dari audit 432 sudut yang dinilai dengan mata.
//
// Cara kerja: badan tokoh dimodelkan sebagai volume 3D sederhana (kepala bola, badan dan kaki kapsul, paha ke depan
// saat duduk). Dari kamera ditembakkan sinar ke titik-titik di dalam volume itu. Tiap sinar dibandingkan:
//   fisik:  benda pertama yang kena ada di depan badan, di dalam badan, atau di belakang badan;
//   gambar: benda tergambar di depan papan bila jaraknya < jarak papan - g.
// periksa() melaporkan sinar yang gambarnya berbeda dengan fisiknya, dan benda yang masuk ke badan.
// atasi() memilih g per tokoh tiap bingkai supaya gambar sama dengan fisik (g sedekat mungkin ke 0,2 m).
import * as THREE from "three";

const G_DASAR = 0.2, TOL = 0.03, JANGKAU = 1.6;
const DUDUK_BENDA = /kursi|bangku|sofa|stool|sadel|jok|forklift/i; // dudukan (dan kabin forklift) boleh berada di bawah dan di sekitar pinggul tokoh yang duduk
const rc = new THREE.Raycaster(), vC = new THREE.Vector3(), vS = new THREE.Vector3(), vD = new THREE.Vector3(), vN = new THREE.Vector3(), vT = new THREE.Vector3(), vKanan = new THREE.Vector3();
const potong = [];
// Pohon kotak (BVH) per geometri: Mesh.raycast menguji SEMUA segitiga begitu kotak batas kena (kursi ergonomis 344
// segitiga, sekitar 40 sinar per bingkai per tokoh), dan itu 80% biaya per bingkai saat kamera diputar. Pohon dibangun
// sekali per geometri (dipakai bersama oleh benda kembar) dan diuji di ruang lokal benda. Hasilnya sama dengan
// Mesh.raycast: segitiga dan sisi material yang sama (FrontSide membuang sisi belakang, BackSide membalik urutan),
// jarak diukur di ruang dunia. Mesh yang tidak bisa dipohon (material berlapis, drawRange, morph, instanced, skinned)
// tetap lewat Mesh.raycast.
const pohon = new WeakMap(), vO = new THREE.Vector3(), vA = new THREE.Vector3(), mInv = new THREE.Matrix4();
function bisaPohon(m) {
  const g = m.geometry;
  return !Array.isArray(m.material) && !m.isInstancedMesh && !m.isSkinnedMesh && !Object.keys(g.morphAttributes ?? {}).length && g.drawRange.start === 0 && g.drawRange.count === Infinity && g.attributes.position;
}
function pohonDari(g) {
  const pos = g.attributes.position, idx = g.index, ver = pos.version + ":" + (idx?.version ?? -1);
  let p = pohon.get(g); if (p && p.ver === ver) return p;
  const n = Math.floor((idx ? idx.count : pos.count) / 3), tri = new Float32Array(n * 9), pusat = new Float32Array(n * 3), urut = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    urut[i] = i;
    for (let k = 0; k < 3; k++) { const v = idx ? idx.getX(i * 3 + k) : i * 3 + k; tri[i * 9 + k * 3] = pos.getX(v); tri[i * 9 + k * 3 + 1] = pos.getY(v); tri[i * 9 + k * 3 + 2] = pos.getZ(v); }
    for (let a = 0; a < 3; a++) pusat[i * 3 + a] = (tri[i * 9 + a] + tri[i * 9 + 3 + a] + tri[i * 9 + 6 + a]) / 3;
  }
  const bangun = (a, b) => {
    const k = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], kp = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let j = a; j < b; j++) { const i = urut[j]; for (let v = 0; v < 3; v++) for (let x = 0; x < 3; x++) { const c = tri[i * 9 + v * 3 + x]; if (c < k[x]) k[x] = c; if (c > k[x + 3]) k[x + 3] = c; } for (let x = 0; x < 3; x++) { const c = pusat[i * 3 + x]; if (c < kp[x]) kp[x] = c; if (c > kp[x + 3]) kp[x + 3] = c; } }
    for (let x = 0; x < 3; x++) { k[x] -= 1e-5; k[x + 3] += 1e-5; } // kotak dilebarkan 0,01 mm: sinar di tepi tutup meja (kotak setipis nol) tidak lolos karena pembulatan
    if (b - a <= 4) return { k, a, b };
    const sb = [kp[3] - kp[0], kp[4] - kp[1], kp[5] - kp[2]], ax = sb[0] >= sb[1] && sb[0] >= sb[2] ? 0 : sb[1] >= sb[2] ? 1 : 2;
    urut.subarray(a, b).sort((x, y) => pusat[x * 3 + ax] - pusat[y * 3 + ax]);
    const m = (a + b) >> 1;
    return { k, kiri: bangun(a, m), kanan: bangun(m, b) };
  };
  p = { ver, tri, urut, akar: n ? bangun(0, n) : null }; pohon.set(g, p); return p;
}
// jarak tumbukan terdekat (dunia) sinar asal O arah D (satuan, dunia) dengan mesh, atau Infinity
function tembakPohon(m, O, D, near, far) {
  const p = pohonDari(m.geometry); if (!p.akar) return Infinity;
  mInv.copy(m.matrixWorld).invert();
  const o = vO.copy(O).applyMatrix4(mInv), d = vA.copy(D).transformDirection(mInv); // persis Ray.applyMatrix4 three r187
  const ox = o.x, oy = o.y, oz = o.z, dx = d.x, dy = d.y, dz = d.z, ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12);
  const sisi = m.material.side, cull = sisi === THREE.FrontSide, balik = sisi === THREE.BackSide, tri = p.tri, urut = p.urut;
  // batas jarak lokal: titik lokal o + s d memetakan ke dunia dengan faktor skala sepanjang d
  const e = m.matrixWorld.elements, skala = Math.hypot(e[0] * dx + e[4] * dy + e[8] * dz, e[1] * dx + e[5] * dy + e[9] * dz, e[2] * dx + e[6] * dy + e[10] * dz);
  let best = Infinity; const nearL = near / skala, farL = far / skala;
  const tumpuk = [p.akar];
  while (tumpuk.length) {
    const nd = tumpuk.pop(), k = nd.k;
    let t1 = (k[0] - ox) * ix, t2 = (k[3] - ox) * ix, lo = Math.min(t1, t2), hi = Math.max(t1, t2);
    t1 = (k[1] - oy) * iy; t2 = (k[4] - oy) * iy; lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2));
    t1 = (k[2] - oz) * iz; t2 = (k[5] - oz) * iz; lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2));
    if (!(hi >= Math.max(lo, 0)) || lo > Math.min(best, farL)) continue; // kotak tidak kena, di belakang asal, atau lebih jauh dari tumbukan terdekat
    if (nd.kiri) { tumpuk.push(nd.kiri, nd.kanan); continue; }
    for (let j = nd.a; j < nd.b; j++) {
      // rumus Ray.intersectTriangle three.js, dengan sambungan rapat: sinar yang tepat menyusur tepi bersama dua segitiga
      // (kamera sejajar sumbu benda, misalnya sudut 0 ke tokoh yang segaris dengan meja) bisa lolos di kedua segitiga
      // karena pembulatan angka terakhir. Toleransi 1e-9 kali DdN menutup celah itu.
      const q = urut[j] * 9; let ax_ = tri[q], ay = tri[q + 1], az = tri[q + 2], bx = tri[q + 3], by = tri[q + 4], bz = tri[q + 5], cx = tri[q + 6], cy = tri[q + 7], cz = tri[q + 8];
      if (balik) { let t = ax_; ax_ = cx; cx = t; t = ay; ay = cy; cy = t; t = az; az = cz; cz = t; } // BackSide: intersectTriangle(c, b, a, true)
      const e1x = bx - ax_, e1y = by - ay, e1z = bz - az, e2x = cx - ax_, e2y = cy - ay, e2z = cz - az;
      const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
      let DdN = dx * nx + dy * ny + dz * nz, sg;
      if (DdN > 0) { if (cull || balik) continue; sg = 1; } else if (DdN < 0) { sg = -1; DdN = -DdN; } else continue;
      const fx = ox - ax_, fy = oy - ay, fz = oz - az;
      const qx = fy * e2z - fz * e2y, qy = fz * e2x - fx * e2z, qz = fx * e2y - fy * e2x, DdQxE2 = sg * (dx * qx + dy * qy + dz * qz), tol = DdN * 1e-9; if (DdQxE2 < -tol) continue;
      const rx = e1y * fz - e1z * fy, ry = e1z * fx - e1x * fz, rz = e1x * fy - e1y * fx, DdE1xQ = sg * (dx * rx + dy * ry + dz * rz); if (DdE1xQ < -tol) continue;
      if (DdQxE2 + DdE1xQ > DdN + tol) continue;
      const QdN = -sg * (fx * nx + fy * ny + fz * nz); if (QdN < 0) continue;
      const t = QdN / DdN; if (t >= nearL && t <= farL && t < best) best = t;
    }
  }
  return best === Infinity ? Infinity : best * skala;
}
const papanDari = (w) => w.g.children.find((m) => m.isMesh && m.material?.map);

// benda yang boleh menghalangi: mesh terlihat di grup, bukan bagian tokoh, bukan benda di tangan, bukan cahaya/kaca tipis
function kumpulkan(grup, isi) {
  const wadah = new Set(isi.map((x) => x.w.g)), daftar = [];
  const jalan = (o, akar, nama) => {
    if (!o.visible || wadah.has(o) || o.userData?.ditangan) return;
    if (o !== grup && o.parent === grup) { akar = o; nama = o.userData?.jenis || o.name || (o.userData?.asal ? "bendaTangan" : "benda"); } // asal: benda skenario yang bisa diambil tokoh (skenario.js tempat()), dulu bernama kosong
    if (o.isMesh && !o.isSprite && akar) {
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      const tembusCahaya = m && (m.depthWrite === false || (m.transparent && (m.opacity ?? 1) < 0.5) || m.visible === false);
      if (!tembusCahaya) { o.updateWorldMatrix(true, false); if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); daftar.push({ mesh: o, akar, nama }); }
    }
    for (const c of o.children) jalan(c, akar, nama);
  };
  jalan(grup, null, "");
  return daftar;
}

// diukur dari layar (situs:4, coily, sudut 225): tepi rambut 224 px dari pusat kepala, kepala 166 px, jadi sekitar 1,35
const FAKTOR_RAMBUT = { botak: 0, buzz: 0, keriting: 1.35, coily: 1.35, afroPuff: 1.3, cepolDua: 1.25, jabrik: 1.2 };
// volume badan dari kontrak tokoh (titik) dan keadaan (o): daftar kapsul { a, b, r, bagian } dan bola
function volume(w, o) {
  const T = w.titik(); if (!T?.kepala || !T.leher || !T.pinggul) return null;
  const pos = w.g.getWorldPosition(new THREE.Vector3());
  const R = T.kepala.distanceTo(T.atasKepala) / 1.1 * 0.92;
  const duduk = (o?.dudukSisa ?? 0) > 0.5, f = new THREE.Vector3(-Math.sin(o?.arah ?? 0), 0, -Math.cos(o?.arah ?? 0));
  const leher = T.leher.clone(), pinggul = T.pinggul.clone();
  const v = [{ jenis: "bola", c: T.kepala.clone(), r: R, bagian: "kepala" }, { jenis: "kapsul", a: leher, b: new THREE.Vector3(pinggul.x, pinggul.y + 0.12, pinggul.z), r: 0.15, bagian: "badan" }]; // ujung bawah kapsul berhenti di pinggul, bukan 0,15 m di bawahnya (dudukan)
  if (!duduk) v.push({ jenis: "kapsul", a: pinggul, b: new THREE.Vector3(pinggul.x, 0.18, pinggul.z), r: 0.12, bagian: "kaki" });
  else {
    // pangkuan pendek: tokoh berproporsi chibi, meja ketik setinggi pinggul (0,42 m) dengan tepi 0,22 m di depan
    // pinggul. Paha 0,38 m (proporsi orang dewasa) menabrak meja yang wajar, jadi lutut ditaruh 0,12 m di depan.
    const lutut = pinggul.clone().addScaledVector(f, 0.12);
    v.push({ jenis: "kapsul", a: pinggul, b: lutut, r: 0.11, bagian: "paha" }, { jenis: "kapsul", a: lutut, b: new THREE.Vector3(lutut.x, 0.18, lutut.z), r: 0.08, bagian: "kaki" });
  }
  // telapak: kapsul tipis dari mata kaki ke 3 cm di atas lantai. Benda rendah (roda troli 10 cm, kotak di lantai) yang
  // masuk di sela kaki dulu lolos karena kaki berhenti di 0,18 m; lantai dan karpet (setipis 1 cm) tetap di bawahnya.
  const tumit = duduk ? v[v.length - 1].b : new THREE.Vector3(pinggul.x, 0.18, pinggul.z);
  v.push({ jenis: "kapsul", a: tumit.clone(), b: new THREE.Vector3(tumit.x, 0.09, tumit.z), r: 0.06, bagian: "kaki" });
  // lengan: dari leher ke tiap tangan di bidang papan (garis lengan 2D). Dulu tidak dinilai, jadi tangan yang menulis di
  // sisi seberang papan tulis tetap tergambar di atas papan saat dilihat dari belakang papan (laporan Farrez 5 Des).
  for (const t of [T.tanganKanan, T.tanganKiri]) if (t && t.distanceTo(T.leher) > 0.08) { const ujung = t.clone().addScaledVector(t.clone().sub(T.leher).normalize(), 0.05); v.push({ jenis: "kapsul", a: T.leher.clone(), b: ujung, r: 0.06, bagian: "tangan" }, { jenis: "bola", c: ujung, r: 0.08, bagian: "tangan" }); } // kepalan tangan digambar melewati titik pergelangan
  // rambut: siluet rambut lebih lebar dari kepala (keriting dan coily sekitar 1,35 jari-jari kepala). Dulu tidak dinilai, jadi
  // rambut keriting tokoh papan tulis tergambar di atas sudut papan dari sudut 225 (laporan Farrez 5 Des). Rambut yang
  // menyentuh benda sah (lunak), tapi urutan depan/belakangnya dinilai. Kepala asli = R / 0,92.
  const fr = FAKTOR_RAMBUT[w.t?.rambut] ?? 1.08, rRambut = (R / 0.92) * fr;
  if (rRambut > R + 0.01) v.push({ jenis: "bola", c: T.kepala.clone(), r: rRambut, bagian: "rambut" });
  return { v, pos, duduk, f, batas: pinggul.y - 0.04 };
}

const BOLA_SAMPEL = [[0, 0], [-0.6, 0], [0.6, 0], [0, -0.6], [0, 0.6]]; // cincin 8 titik (5 Des) dicabut: bobot kepala naik dan kompromi kursi-meja di konten:3 berubah; takik papan diselesaikan dengan jarak papan
// rambut: kisi 9 x 9 di dalam lingkaran (49 titik). Sudut papan miring yang paling jauh bisa jatuh di antara cincin 8 titik,
// dan siluet rambut yang lebar menutupi sudut itu (situs:4 sudut 225, rambut coily: takik di sudut kiri atas papan).
const KISI_RAMBUT = []; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const dx = (i / 4) * 0.95, dy = (j / 4) * 0.95; if (dx * dx + dy * dy <= 0.95 * 0.95 + 1e-9) KISI_RAMBUT.push([dx, dy]); }
// titik sampel di dalam volume: sepanjang sumbu tiap 0,1 m, dan ke kiri-kanan layar 0,6 r
function sampel(vol, kanan, langkah = 0.1) {
  const s = [];
  for (const b of vol.v) {
    // bola: pusat dan salib 0,6 r; bola rambut memakai kisi rapat (rambut lebar menutupi tepi benda di antara titik)
    if (b.jenis === "bola") { for (const [dx, dy] of b.bagian === "rambut" ? KISI_RAMBUT : BOLA_SAMPEL) s.push({ p: b.c.clone().addScaledVector(kanan, dx * b.r).add(new THREE.Vector3(0, dy * b.r, 0)), bagian: b.bagian, b }); continue; }
    const n = Math.max(2, Math.ceil(b.a.distanceTo(b.b) / langkah));
    for (let i = 0; i <= n; i++) { const c = b.a.clone().lerp(b.b, i / n); for (const dx of [-0.6, 0, 0.6]) s.push({ p: c.clone().addScaledVector(kanan, dx * b.r), bagian: b.bagian, b }); }
  }
  return s;
}

// masuk dan keluar sinar (asal o, arah d satuan) terhadap bagian badan yang PERTAMA kena: itulah yang terlihat di
// piksel itu. Dulu rentang semua bagian digabung (meja di celah antara badan dan paha ikut dianggap masuk badan), lalu
// sempat memakai bagian yang dibidik saja (betis dari belakang atas tertutup punggung, tapi dinilai seolah terlihat).
function potongVolume(vol, o, d) {
  let terbaik = null;
  // rambut dipakai hanya kalau sinar tidak mengenai bagian lain: rambut membungkus kepala, dan kepala yang masuk ke benda
  // tetap harus terbaca "masuk", bukan sentuhan rambut
  for (const lapis of [false, true]) {
    for (const b of vol.v) {
      if ((b.bagian === "rambut") !== lapis) continue;
      const h = b.jenis === "bola" ? bola(o, d, b.c, b.r) : kapsul(o, d, b.a, b.b, b.r);
      if (h && h[1] > 0 && (!terbaik || h[0] < terbaik.masuk)) terbaik = { masuk: h[0], keluar: h[1], bagian: b.bagian };
    }
    if (terbaik) return terbaik;
  }
  return terbaik;
}
function bola(o, d, c, r) { const oc = vT.copy(o).sub(c), b = oc.dot(d), q = oc.lengthSq() - r * r, h = b * b - q; if (h < 0) return null; const s = Math.sqrt(h); return [-b - s, -b + s]; }
// kapsul dihampiri: sampel 12 bola di sepanjang ruas (cukup teliti untuk sinar ke titik di dalamnya)
function kapsul(o, d, a, b, r) { let lo = Infinity, hi = -Infinity; const c = new THREE.Vector3(); for (let i = 0; i <= 12; i++) { c.copy(a).lerp(b, i / 12); const h = bola(o, d, c, r); if (h) { lo = Math.min(lo, h[0]); hi = Math.max(hi, h[1]); } } return lo < Infinity ? [lo, hi] : null; }

// semua sinar satu tokoh: { bagian, tBadan: {masuk, keluar}, tPapan, kena: { t, nama, akar } | null }
function sinar(w, o, kamera, benda, langkah = 0.1) {
  const vol = volume(w, o); if (!vol) return [];
  kamera.getWorldPosition(vC); vol.hadapKamera = (vC.x - vol.pos.x) * vol.f.x + (vC.z - vol.pos.z) * vol.f.z; vol.hadapKamera /= Math.hypot(vC.x - vol.pos.x, vC.z - vol.pos.z) || 1;
  const papan = papanDari(w); papan.updateWorldMatrix(true, false);
  kamera.getWorldPosition(vC); kamera.getWorldDirection(vD); vKanan.crossVectors(vD, kamera.up).normalize();
  vN.set(0, 0, 1).transformDirection(papan.matrixWorld); const asalPapan = new THREE.Vector3().setFromMatrixPosition(papan.matrixWorld);
  const dekat = [];
  for (const b of benda) { const bs = b.mesh.geometry.boundingSphere; vT.copy(bs.center).applyMatrix4(b.mesh.matrixWorld); const r = bs.radius * b.mesh.matrixWorld.getMaxScaleOnAxis(); if (Math.hypot(vT.x - vol.pos.x, vT.z - vol.pos.z) < JANGKAU + r) dekat.push({ b, x: vT.x, y: vT.y, z: vT.z, r2: r * r }); }
  if (!dekat.length) return { hasil: [], vol }; // tidak ada benda di dekat tokoh: tidak ada yang bisa menembus
  const hasil = [];
  for (const s of sampel(vol, vKanan, langkah)) {
    const d = vS.copy(s.p).sub(vC).normalize().clone();
    const tb = potongVolume(vol, vC, d); if (!tb) continue;
    const den = d.dot(vN); if (Math.abs(den) < 1e-4) continue;
    const tPapan = vT.copy(asalPapan).sub(vC).dot(vN) / den;
    let kena = null;
    rc.set(vC, d); rc.near = 0.01; rc.far = tb.keluar + 0.6;
    const calon = [];
    for (const c of dekat) { const ox = vC.x - c.x, oy = vC.y - c.y, oz = vC.z - c.z, bb = ox * d.x + oy * d.y + oz * d.z, h = bb * bb - (ox * ox + oy * oy + oz * oz - c.r2); if (h < 0) continue; const t0 = -bb - Math.sqrt(h); if (t0 < rc.far && -bb + Math.sqrt(h) > rc.near) { c.t0 = t0; calon.push(c); } }
    calon.sort((a, b) => a.t0 - b.t0);
    let best = Infinity;
    for (const c of calon) {
      if (c.t0 >= best) break;
      let t = Infinity;
      if (c.pohon ??= !!bisaPohon(c.b.mesh)) t = tembakPohon(c.b.mesh, vC, d, rc.near, Math.min(rc.far, best));
      else { potong.length = 0; c.b.mesh.raycast(rc, potong); for (const h of potong) if (h.distance >= rc.near && h.distance <= rc.far && h.distance < t) t = h.distance; }
      if (t < best) { best = t; kena = { t, nama: c.b.nama, akar: c.b.akar }; }
    }
    hasil.push({ bagian: tb.bagian, tBadan: tb, tPapan, kena, py: vC.y + d.y * tPapan, d }); // py: tinggi titik papan yang dilihat sinar
  }
  return { hasil, vol };
}

// sifat fisik sinar: benda di depan badan, di dalam badan, atau di belakang
function fisik(x, vol) {
  if (!x.kena) return null;
  if (x.paksa) return x.paksa;
  // tangan terhadap meja tidak dinilai: meja adalah tempat tangan bekerja (mengetik, menyolder, bertopang). Dari belakang
  // tokoh2d menyembunyikan tangan di balik punggung, dari samping kepalan di pangkuan tergambar di atas daun meja dan
  // terbaca bertopang; menilainya hanya menabrakkan tuntutan tangan dengan kursi (sapuan r16e: 12 sel, semuanya ini).
  // Tangan tetap dinilai terhadap benda tegak (papan tulis, rak, printer): itu kasus foto Farrez 5 Des.
  if (x.bagian === "tangan" && TANGAN_BEBAS.test(x.kena.nama)) return null;
  const { t } = x.kena, { masuk, keluar } = x.tBadan;
  // dudukan: kursi yang sedang diduduki, atau yang sedang dimasuki/ditinggalkan (tokoh dalam 0,38 m dari pusat kursi: setengah
  // lebar kursi 0,22 m + kaki 0,12 m + 4 cm). Tokoh 2D tidak bisa menarik kursi, jadi langkah masuk dan keluar kursi menyilang kursinya.
  const dekatKursi = x.kena.akar && Math.hypot(x.kena.akar.position.x - vol.pos.x, x.kena.akar.position.z - vol.pos.z) < 0.38;
  const dudukan = (vol.duduk || dekatKursi) && DUDUK_BENDA.test(x.kena.nama);
  // kursi yang sedang diduduki diputuskan utuh, seperti ilustrator menggambarnya: dari depan dan samping tokoh di depan
  // kursi, dari belakang (lebih dari sekitar 100 derajat dari arah wajah) kursi dan sandarannya di depan punggung.
  // Per sinar tidak mungkin bersih: kaki kursi ada di sela betis dan dudukan di bawah paha, papan datar tidak bisa
  // menggambar sebagian di depan dan sebagian di belakang dalam satu bagian tubuh.
  if (dudukan) return vol.hadapKamera < -0.2 ? "depan" : "belakang";
  // rambut digambar datar di bidang papan tokoh. Bola rambut chibi (sampai 0,43 m) bisa membungkus tepi benda di dekatnya,
  // jadi rambut tidak dinilai terhadap bolanya tapi terhadap bidang gambar: benda di depan bidang tergambar di depan rambut.
  // Benda yang melintasi bidang itu (sampai 3 cm di belakangnya) tetap di depan rambut: rambut yang tertutup terbaca di balik
  // benda, rambut yang menutupi tepi benda terbaca menembus (situs:4 sudut 240: sudut papan 1,8 cm di belakang bidang).
  if (x.bagian === "rambut") return t < x.tPapan + TOL ? "depan" : "belakang";
  if (t < masuk - TOL) return "depan";
  if (t > keluar - TOL) return "belakang";
  if (t < masuk + TOL) return null; // menempel di kulit (setebal 3 cm): sentuhan, bukan menembus
  if (x.bagian === "tangan") return null; // tangan memegang atau menyentuh benda: sah
  return "masuk";
}

// papan tegak (papan tulis, kanban) diputuskan utuh per wilayah badan, seperti kursi. Dilihat miring, tepi dekat papan bisa
// di depan badan sementara permukaannya di belakang tangan: per sinar urutannya benar, tapi gambar 2D terbaca seperti
// tangan menembus papan (laporan Farrez 5 Des: papan tulis Studio situs dari sudut 135). Bila sinar ke papan yang sama
// terbelah depan/belakang dalam satu wilayah, semuanya dianggap belakang (tokoh di depan papan), kecuali 70% depan.
const PAPAN_UTUH = /papan/i;
const TANGAN_BEBAS = /^(meja|bendaTangan)/i; // bendaTangan: cangkir dan sejenisnya yang baru diletakkan atau akan diambil tangan
function putusPapan(hasil, vol) {
  const grup = new Map();
  for (const x of hasil) {
    x.paksa = null; if (!x.kena?.akar || !PAPAN_UTUH.test(x.kena.nama)) continue;
    const f = fisik(x, vol); if (f !== "depan" && f !== "belakang") continue;
    const k = x.kena.akar.uuid + (x.py < vol.batas ? "b" : "a"), g = grup.get(k) ?? { d: 0, n: 0, x: [] };
    g.n++; if (f === "depan") g.d++; g.x.push(x); grup.set(k, g);
  }
  for (const g of grup.values()) if (g.d > 0 && g.d < g.n) { const p = g.d / g.n >= 0.7 ? "depan" : "belakang"; for (const x of g.x) x.paksa = p; }
}

// periksa satu tokoh di bingkai ini (kedalaman papan yang sedang dipakai)
export function periksaTokoh(w, o, kamera, benda) {
  const r = sinar(w, o, kamera, benda); if (!r.hasil) return [];
  putusPapan(r.hasil, r.vol);
  const papan = papanDari(w), gA = papan.userData.uKedalaman?.value ?? G_DASAR, gB = papan.userData.uKedalamanBawah?.value ?? gA, batas = papan.userData.uBatasY?.value ?? -9;
  const temu = [];
  for (const x of r.hasil) {
    const f = fisik(x, r.vol); if (!f) continue;
    const g = x.py < batas ? gB : gA; // kedalaman yang benar-benar dipakai piksel itu (objek3d.js: dua kedalaman per papan)
    const tampak = x.kena.t < x.tPapan - g; // benda tergambar di depan papan
    if (f !== "masuk" && Math.abs(x.kena.t - (x.tPapan - g)) < 0.01) continue; // selisih kedalaman di bawah 1 cm: tidak terlihat sebagai tembus
    if (f === "masuk") temu.push({ jenis: "masuk", bagian: x.bagian, benda: x.kena.nama, dalam: +(x.kena.t - x.tBadan.masuk).toFixed(3) });
    else if (f === "belakang" && tampak) temu.push({ jenis: "menembus", bagian: x.bagian, benda: x.kena.nama, selisih: +(x.tPapan - g - x.kena.t).toFixed(3) });
    else if (f === "depan" && !tampak) temu.push({ jenis: "tertutup", bagian: x.bagian, benda: x.kena.nama, selisih: +(x.kena.t - (x.tPapan - g)).toFixed(3) });
  }
  return temu;
}

// pilih kedalaman papan tiap tokoh: semua benda yang fisiknya di depan badan tergambar di depan, yang di belakang
// tergambar di belakang. Batas g dari tiap sinar: depan -> g < tPapan - t; belakang -> g > tPapan - t. Kepala dan
// badan memakai satu g, paha dan kaki (di bawah garis pinggul) g sendiri.
export function atasiTokoh(w, o, kamera, benda) {
  const papan = papanDari(w), u = papan?.userData.uKedalaman; if (!u) return;
  const uB = papan.userData.uKedalamanBawah, uY = papan.userData.uBatasY;
  papan.userData.atasi = true;
  // kunci: posisi kamera dan tokoh (1 cm), titik kepala dan pinggul (2 cm), duduk. Sama dengan bingkai lalu: hasil lama.
  kamera.getWorldPosition(vC); const T = w.titik();
  const kunci = T?.pinggul ? [vC.x, vC.y, vC.z, o?.pos?.[0] ?? 0, o?.pos?.[1] ?? 0].map((v) => Math.round(v * 100)).join() + "|" + [T.kepala.x, T.kepala.y, T.kepala.z, T.pinggul.y, T.tanganKanan?.x ?? 0, T.tanganKanan?.y ?? 0, T.tanganKanan?.z ?? 0, T.tanganKiri?.x ?? 0, T.tanganKiri?.y ?? 0, T.tanganKiri?.z ?? 0].map((v) => Math.round(v * 50)).join() + "|" + Math.round((o?.dudukSisa ?? 0) * 10) + "|" + benda.versi : null;
  if (kunci && papan.userData.kunciTembus === kunci) return;
  papan.userData.kunciTembus = kunci;
  const r = sinar(w, o, kamera, benda); // sampel sama rapat dengan periksa (0,1 m): dengan 0,15 m kursi kembali salah urutan di 13 sel
  if (!r.hasil) { u.value = G_DASAR; if (uB) uB.value = G_DASAR; return; }
  putusPapan(r.hasil, r.vol);
  if (uY) uY.value = r.vol.batas;
  const atas = [], bawah = [];
  for (const x of r.hasil) {
    const f = fisik(x, r.vol); if (f !== "depan" && f !== "belakang") continue;
    const k = x.tPapan - x.kena.t, bobot = x.bagian === "kepala" ? 3 : x.bagian === "badan" ? 2 : 1;
    // benda di depan tangan diberi jarak 6 cm (spidol di tangan ikut): papan miring di antara titik sampel kepalan, jadi dengan 4 mm tepi kepalan dan spidol
    // masih tergambar sebagai sabit di atas papan tulis dari sudut 135
    const jarak = f !== "depan" ? 0.004 : x.bagian === "tangan" ? 0.06 : x.bagian === "rambut" ? 0.03 : 0.004;
    ((uB && x.py < r.vol.batas) ? bawah : atas).push(f === "depan" ? { atas: k - jarak, bobot } : { bawah: k + 0.004, bobot });
  }
  u.value = pilihG(atas);
  if (uB) uB.value = pilihG(bawah);
}
// g sedekat mungkin ke 0,2 m yang memenuhi semua batas; bila bertentangan, pelanggaran berbobot paling kecil
function pilihG(batas) {
  let lo = -0.6, hi = 0.9;
  for (const b of batas) { if (b.bawah != null) lo = Math.max(lo, b.bawah); else hi = Math.min(hi, b.atas); }
  if (lo <= hi) return Math.min(hi, Math.max(lo, G_DASAR));
  const calon = [G_DASAR, ...batas.map((b) => b.bawah ?? b.atas)];
  let terbaik = G_DASAR, skor = Infinity;
  for (const g of calon) { let n = 0; for (const b of batas) if (b.bawah != null ? g < b.bawah : g > b.atas) n += b.bobot; if (n < skor || (n === skor && Math.abs(g - G_DASAR) < Math.abs(terbaik - G_DASAR))) { skor = n; terbaik = g; } }
  return terbaik;
}


// ---------- penjaga posisi (collision) ----------
// Penyelesai di atas hanya memilih urutan gambar; kalau benda memang berada di dalam badan, urutan apa pun salah.
// Penjaga ini menggeser tokoh mendatar keluar dari benda seperti collider kapsul di game: badan dihampiri bola di
// sepanjang kapsul volume() (sama dengan pemeriksa), titik terdekat tiap bola ke segitiga benda dicari lewat pohon
// kotak. Benda boleh masuk sampai SENTUH (1 cm; ambang tembus pemeriksa 3 cm diukur sepanjang sinar, jadi bisa lebih dalam dari jarak tegak lurus) supaya tangan dan badan tetap
// bisa menempel rapat; lebih dari itu tokoh didorong. Dikecualikan: tokoh yang duduk atau sedang bangkit, kursi dan
// dudukan, benda di tangan (sudah tidak ada di daftar), dan tokoh yang menggerakkan bendanya sendiri (pendorong troli).
const SENTUH = 0.01, vJ = new THREE.Vector3(), vK = new THREE.Vector3();
// titik terdekat pada segitiga ke titik p (Ericson, Real-Time Collision Detection 5.1.5)
function terdekatSegitiga(px, py, pz, t, q, out) {
  const ax = t[q], ay = t[q + 1], az = t[q + 2], bx = t[q + 3], by = t[q + 4], bz = t[q + 5], cx = t[q + 6], cy = t[q + 7], cz = t[q + 8];
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az, apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) return out.set(ax, ay, az);
  const bpx = px - bx, bpy = py - by, bpz = pz - bz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) return out.set(bx, by, bz);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return out.set(ax + v * abx, ay + v * aby, az + v * abz); }
  const cpx = px - cx, cpy = py - cy, cpz = pz - cz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) return out.set(cx, cy, cz);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return out.set(ax + w * acx, ay + w * acy, az + w * acz); }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return out.set(bx + w * (cx - bx), by + w * (cy - by), bz + w * (cz - bz)); }
  const dn = 1 / (va + vb + vc), v = vb * dn, w = vc * dn;
  return out.set(ax + abx * v + acx * w, ay + aby * v + acy * w, az + abz * v + acz * w);
}
// titik dunia terdekat pada mesh ke bola (pusat c dunia, jari-jari r), atau null bila tidak ada yang lebih dekat dari r
function terdekatPohon(m, c, r) {
  const p = pohonDari(m.geometry); if (!p.akar) return null;
  mInv.copy(m.matrixWorld).invert();
  const o = vO.copy(c).applyMatrix4(mInv), sk = m.matrixWorld.getMaxScaleOnAxis(), rL = r / sk;
  let best = rL * rL, ada = false; const tumpuk = [p.akar];
  while (tumpuk.length) {
    const nd = tumpuk.pop(), k = nd.k;
    const ex = Math.max(k[0] - o.x, 0, o.x - k[3]), ey = Math.max(k[1] - o.y, 0, o.y - k[4]), ez = Math.max(k[2] - o.z, 0, o.z - k[5]);
    if (ex * ex + ey * ey + ez * ez > best) continue;
    if (nd.kiri) { tumpuk.push(nd.kiri, nd.kanan); continue; }
    for (let j = nd.a; j < nd.b; j++) { terdekatSegitiga(o.x, o.y, o.z, p.tri, p.urut[j] * 9, vJ); const d = vJ.distanceToSquared(o); if (d < best) { best = d; vK.copy(vJ); ada = true; } }
  }
  return ada ? vK.applyMatrix4(m.matrixWorld) : null;
}
export function jagaTokoh(w, o, benda) {
  if (!o?.pos || (o.dudukSisa ?? 0) > 0.05 || o.bangkit || o.bawa === "dorongTroli") return 0;
  const vol = volume(w, o); if (!vol || vol.duduk) return 0;
  const bola = [];
  for (const b of vol.v) {
    if (b.bagian === "tangan" || b.bagian === "rambut") continue;
    if (b.jenis === "bola") { bola.push([b.c, b.r]); continue; }
    const n = Math.max(1, Math.ceil(b.a.distanceTo(b.b) / 0.08));
    for (let i = 0; i <= n; i++) bola.push([b.a.clone().lerp(b.b, i / n), b.r]);
  }
  // dorongan dijumlah per benda utuh (akar): rak atau meja tersusun dari banyak potongan, dan dorongan dari papan kiri
  // dan kanan saling meniadakan saat tokoh terbenam dalam. Bila arah gabungannya lemah, dorong menjauhi pusat benda.
  const perAkar = new Map(), arah = (o.jagaArah ??= new Map());
  for (const b of benda) {
    if (DUDUK_BENDA.test(b.nama) || !bisaPohon(b.mesh)) continue;
    const bs = b.mesh.geometry.boundingSphere; vT.copy(bs.center).applyMatrix4(b.mesh.matrixWorld);
    const rb = bs.radius * b.mesh.matrixWorld.getMaxScaleOnAxis();
    if (Math.hypot(vT.x - vol.pos.x, vT.z - vol.pos.z) > rb + 0.5) continue;
    let mx = 0, mz = 0, ml = 0;
    for (const [c, r] of bola) {
      const q = terdekatPohon(b.mesh, c, r - SENTUH); if (!q) continue;
      // tembus lebih dari SENTUH: dorong mendatar menjauhi titik terdekat (benda tepat di atas/bawah: menjauhi pusat benda)
      let hx = c.x - q.x, hz = c.z - q.z, hl = Math.hypot(hx, hz);
      if (hl < 1e-4) { hx = vol.pos.x - vT.x; hz = vol.pos.z - vT.z; hl = Math.hypot(hx, hz) || 1; }
      const dalam = r - SENTUH - c.distanceTo(q);
      if (dalam > ml) { ml = dalam; mx = (hx / hl) * dalam; mz = (hz / hl) * dalam; }
    }
    if (ml > 0) { const a = perAkar.get(b.akar) ?? { x: 0, z: 0, maks: 0 }; a.x += mx; a.z += mz; a.maks = Math.max(a.maks, ml); perAkar.set(b.akar, a); }
  }
  let gx = 0, gz = 0;
  for (const [akar, a] of perAkar) {
    let l = Math.hypot(a.x, a.z);
    if (l < a.maks * 0.5) { a.x = vol.pos.x - akar.position.x; a.z = vol.pos.z - akar.position.z; l = Math.hypot(a.x, a.z) || 1; a.x *= a.maks / l; a.z *= a.maks / l; }
    else if (l > a.maks) { a.x *= a.maks / l; a.z *= a.maks / l; }
    // arah ditahan selama dorongan ke benda yang sama berlanjut: tokoh yang terbenam dalam (rak) melihat papan depan dan
    // belakang bergantian sebagai titik terdekat, dan tanpa ini terdorong bolak-balik tanpa pernah keluar.
    const lama = arah.get(akar.uuid), m = Math.hypot(a.x, a.z) || 1;
    if (lama && (a.x * lama[0] + a.z * lama[1]) / m < 0.3) { a.x = lama[0] * m; a.z = lama[1] * m; } else arah.set(akar.uuid, [a.x / m, a.z / m]);
    gx += a.x; gz += a.z;
  }
  for (const k of [...arah.keys()]) if (![...perAkar.keys()].some((ak) => ak.uuid === k)) arah.delete(k); // dorongan selesai: arah dilepas
  o.jagaAkar = perAkar.size ? [...perAkar].map(([ak, v]) => [ak.userData?.jenis, +v.x.toFixed(3), +v.z.toFixed(3), +v.maks.toFixed(3)]) : null; // untuk bedah
  const gl = Math.hypot(gx, gz); if (gl < 1e-4) return 0;
  const k = Math.min(1, 0.05 / gl); // paling jauh 5 cm per bingkai: tokoh tidak melompat
  o.pos[0] += gx * k; o.pos[1] += gz * k; o.geserJaga = (o.geserJaga ?? 0) + gl * k;
  return gl * k;
}

// untuk halaman: atasi semua tokoh tiap bingkai; periksa semua tokoh untuk pemeriksa otomatis
export function pasangTembus(ambilGrup, ambilIsi) {
  let cache = null, cacheKunci = "", versi = 0;
  // sidik isi grup: benda yang muncul, hilang, dipegang, atau berpindah (troli, forklift, gelas) membangun ulang daftar
  const sidik = (g) => { let n = 0, h = 0; g.traverse((m) => { if (m.isMesh) { n++; if (m.visible) h += 1; if (m.userData?.ditangan) h += 7; } else if (m.parent === g) h += Math.round(m.position.x * 100) * 3 + Math.round(m.position.z * 100) * 5 + Math.round(m.rotation.y * 100); }); return n + ":" + h; };
  // pohon kotak dibangun saat daftar dibangun (gedung dibuka), bukan di tengah kamera diputar
  const bendaKini = () => { const g = ambilGrup(), k = sidik(g); if (k !== cacheKunci) { cache = kumpulkan(g, ambilIsi()); cache.versi = ++versi; cacheKunci = k; for (const b of cache) if (bisaPohon(b.mesh)) pohonDari(b.mesh.geometry); } for (const b of cache) b.mesh.updateWorldMatrix(true, false); return cache; };
  return {
    atasi(kamera) { const b = bendaKini(); for (const { w, o } of ambilIsi()) atasiTokoh(w, o, kamera, b); },
    // penjaga posisi: dipanggil sebelum tokoh diperbarui, jadi posisi yang digambar bingkai ini sudah keluar dari benda
    jaga() { const b = bendaKini(); let n = 0; for (const { w, o } of ambilIsi()) n += jagaTokoh(w, o, b) > 0; return n; },
    periksa(kamera) { const b = bendaKini(); return ambilIsi().map(({ w, o }, i) => ({ i, temu: periksaTokoh(w, o, kamera, b) })).filter((x) => x.temu.length); },
  };
}

// untuk bedah di konsol dan pemeriksa
export { sinar, fisik, kumpulkan, tembakPohon, volume, potongVolume, putusPapan, bisaPohon };
