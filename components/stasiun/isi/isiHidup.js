// Isi hidup kampus: tokoh 2D dan objek 3D dari previs studio-divisi (putaran 16, gaya B) di ketujuh gedung.
// Tiap gedung punya satu skenario (kafe, situs, konten, ERP, gudang, IoT) atau, untuk ruang personal, beberapa sel
// aktivitas; tokoh bekas orang() lantai.js (b.tokoh) dipetakan ke peran yang cocok dengan posenya.
//
// Beda dengan lantai.js (data tanpa three.js, digabung per zona): modul ini membangun isi sekali per gedung, lalu
//  - objek statis (meja, konter, rak) digabung per gedung jadi dua mesh bervertex-color (satu bayangan, satu tidak)
//    dengan bahan toon situs, supaya anggaran HP 100 draw call (dua pass per mesh) tetap muat; bagian yang bergerak
//    (lengan robot, kipas, troli, gelas yang diambil) tetap utuh;
//  - papan tokoh digambar di lapis kamera 1, efek di lapis 2, di luar mesh gedung: pass tinta (adegan.js) menggambar
//    papan dengan bahan normal sendiri (alfa 0,5 = tidak digaris, kedalaman sama dengan pass warna) dan melewatkan
//    efek, jadi garis dinding tidak menembus badan tokoh dan tidak ada garis ganda di tepi papan.
// Hanya gedung yang dekat kamera (zonaDetail) dan masuk bingkai diperbarui, jadi biaya CPU mengikuti kamera.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buatTokoh2d, bangkitTokoh, aturGaya, aturHz, aturTinggiLayar } from "./tokoh2d.js";
import { KATALOG } from "./katalog-gedung.js";
import { buatObjek, perbaruiObjek, pasangKedalaman, aturGradien, aturLampuObjek } from "./objek3d.js";
import { buatSkenario } from "./skenario.js";
import { pasangEfek } from "./efek.js";
import { pasangPegangan } from "./pegang3d.js";
import { GEDUNG, PANGGUNG, keSetempat, jarakGedung } from "../lantai.js";

export const LAPIS_PAPAN = 1;
export const LAPIS_EFEK = 2;
// papan yang jauh dari kamera (JARAK_TINTA m) hanya digambar di pass warna: di layar tokoh sekecil itu tidak butuh
// garis tinta di sekelilingnya, dan setiap papan di pass normal = satu draw call
export const LAPIS_PAPAN_JAUH = 3;
export const JARAK_TINTA = 9;
// kamera lebih dekat dari ini ke badan tokoh: papannya tidak digambar (kepala 2D membesar sampai menutup layar)
export const JARAK_LEWAT = 1.6;
// isi gedung (tokoh dan objek) hanya digambar bila kamera dalam JARAK_ISI m dari tapak gedung; cangkang dan perabot
// lantai.js mengikuti DEKAT (18 m). Dari gerbang atau perpindahan jauh, isi lebih kecil dari lima piksel.
export const JARAK_ISI = 32;
// tokoh keramaian (8 sampai 12 per gedung, satu draw call papan tiap tokoh) hanya digambar di gedung yang sedang dibidik:
// yang pusatnya paling dekat ke sinar pandang kamera dan tidak lebih jauh dari JARAK_RAMAI m dari sinar itu. Tetangga di
// JARAK_ISI tetap berisi skenario dan sel aslinya (anggaran 100 draw call di HP).
export const JARAK_RAMAI = 7.5;
// tokoh satu gedung di HP (skenario, sel, bekas orang(), keramaian); lihat bangunGedung
export const MAKS_TOKOH_HP = 10;
// objek yang berpindah sendiri (skenario.js, katalog-gedung jalur): tidak digabung
const BERPINDAH = new Set(["troli", "forklift", "drone", "gelasKopi", "tumpukanKotak", "tumpukanAmbil"]);

// ---- Peran tokoh bekas orang() lantai.js ------------------------------------------------------------
// pose lama -> peran tokoh2d. Peran null = pool diam (berdiri santai, melihat jam, HP). Tabel per divisi menjaga
// suasana: di studio situs yang mengetik itu koding, bukan mengetik laporan.
export function peranLama(t, divisi) {
  if (t.duduk) return t.pose === "ketik" ? (divisi === "situs" ? "koding" : divisi === "erp" ? "ketik" : "ketik") : "duduk";
  switch (t.pose) {
    case "bicara": return "ngobrol";
    case "gelas": return "minum";
    case "papan": return "presentasi";
    case "laptop": return divisi === "kafe" ? "hp" : "catat";
    default: return null;
  }
}

// ---- Papan tokoh di pass normal ---------------------------------------------------------------------
// Alfa 0,5 di target normal = "tanpa garis" (adegan.js membaca pudar0): tepi papan tidak digaris dan garis benda
// di belakang tokoh tidak tembus. Kedalaman ikut pergeseran papan di pass warna (pasangKedalaman, objek3d.js).
const VERT_NORMAL = `
  uniform float geserKedalaman;
  varying vec2 vUv; varying vec3 vMvAsli; varying float vDuniaY;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vMvAsli = mv.xyz; vDuniaY = (modelMatrix * vec4(position, 1.0)).y;
    float jarakKam = length(mv.xyz);
    mv.xyz *= max(0.05, (jarakKam - geserKedalaman) / jarakKam);
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG_NORMAL = `
  uniform sampler2D map; uniform float geserKedalaman, geserBawah, batasY; uniform mat4 projectionMatrix;
  varying vec2 vUv; varying vec3 vMvAsli; varying float vDuniaY;
  void main() {
    if (texture2D(map, vUv).a < 0.05) discard;
    float g = vDuniaY < batasY ? geserBawah : geserKedalaman; float l = length(vMvAsli);
    vec4 c = projectionMatrix * vec4(vMvAsli * max(0.05, (l - g) / l), 1.0);
    gl_FragDepth = clamp(c.z / c.w * 0.5 + 0.5, 0.0, 1.0);
    gl_FragColor = vec4(0.0, 0.0, 0.0, 0.5);
  }`;
function bahanNormalPapan(papan) {
  const U = papan.userData;
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: papan.material.map }, geserKedalaman: U.uKedalaman, geserBawah: U.uKedalamanBawah, batasY: U.uBatasY },
    vertexShader: VERT_NORMAL, fragmentShader: FRAG_NORMAL, blending: THREE.NoBlending, transparent: false,
  });
}

// ---- Siluet papan jauh di pass normal ------------------------------------------------------------------
// Papan di JARAK_TINTA ke atas hanya digambar di pass warna (satu draw call per tokoh dihemat). Akibatnya pass normal,
// yang menggambar garis tinta, tidak tahu ada tokoh di sana: garis dinding, lantai, dan benda di belakang tokoh tergambar
// menembus badannya (tangkapan Farrez di HP tegak, 9 Des 2026). Semua papan jauh sekarang diwakili satu InstancedMesh siluet
// (satu draw call) di pass normal, dengan alfa 0,5 yang berarti "tanpa garis" dan kedalaman yang sama dengan papan aslinya.
// Profil siluet: lebar badan per pita 16 px di kanvas tokoh 420 x 640 (pita ke-13 sampai ke-39), diukur dari 60 tokoh dengan
// persentil yang menyusutkannya (min kiri persentil 75, maks kanan persentil 25), jadi siluet selalu di dalam badan.
const PROFIL_SILUET = [[162, 265], [146, 279], [135, 287], [130, 292], [126, 295], [128, 292], [134, 285], [146, 275], [158, 257], [164, 256], [163, 257], [163, 256], [162, 258], [164, 255], [166, 256], [167, 255], [169, 250], [174, 248], [176, 244], [176, 243], [176, 243], [176, 243], [177, 242], [177, 242], [173, 245], [165, 254], [166, 253]];
const PITA_PERTAMA = 13, TINGGI_PITA = 16, PAPAN_LEBAR = 420, PAPAN_TINGGI = 640, MAKS_SILUET = 160;
// Cakupan siluet dihitung di shader dari PROFIL_SILUET, bukan dibaca dari tekstur kanvas: tekstur yang belum selesai diunggah
// terbaca (0,0,0,1) oleh WebGL, tidak ada piksel yang dibuang, dan seluruh papan tergambar sebagai kotak persegi di pass normal
// (garis tinta mengelilinginya). Tanpa tekstur, kegagalan jenis itu tidak mungkin terjadi.
const VERT_SILUET = `
  uniform float geserKedalaman;
  varying vec2 vUv; varying vec3 vMvAsli;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vMvAsli = mv.xyz;
    float jarakKam = length(mv.xyz);
    mv.xyz *= max(0.05, (jarakKam - geserKedalaman) / jarakKam);
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG_SILUET = `
  uniform vec2 profil[${PROFIL_SILUET.length}]; uniform float geserKedalaman; uniform mat4 projectionMatrix;
  varying vec2 vUv; varying vec3 vMvAsli;
  void main() {
    int pita = int(floor(vUv.y * ${PAPAN_TINGGI / TINGGI_PITA}.0)) - ${PITA_PERTAMA};
    float x = vUv.x * ${PAPAN_LEBAR}.0;
    if (pita < 0 || pita >= ${PROFIL_SILUET.length} || x < profil[pita].x || x >= profil[pita].y) discard;
    float l = length(vMvAsli);
    vec4 c = projectionMatrix * vec4(vMvAsli * max(0.05, (l - geserKedalaman) / l), 1.0);
    gl_FragDepth = clamp(c.z / c.w * 0.5 + 0.5, 0.0, 1.0);
    gl_FragColor = vec4(0.0, 0.0, 0.0, 0.5);
  }`;
export const G_SILUET = 0.2; // sama dengan G_DASAR tembus.js: kedalaman papan tokoh yang tidak dekat benda

// ---- Menggabung mesh ---------------------------------------------------------------------------------
// Satu objek previs bisa berisi puluhan mesh kecil (tiap warna bahan sendiri), dan tiap mesh = dua draw call di
// situs (pass tinta dan pass warna). Mesh polos (toon atau basic tanpa tekstur) digabung per pemilik dan per bayangan
// jadi satu mesh bervertex-color. Pemilik = leluhur terdekat yang dianimasikan (userData gerak, hidup, melayang,
// asal, ditangan, kelola; objek yang berpindah utuh seperti troli dan forklift), atau akar bila tidak ada. Mesh
// gabungan dipasang di bawah pemiliknya dengan matriks relatif pemilik, jadi ikut bergerak bersama pemilik.
// Mesh yang dirinya sendiri ditandai animasi, berhook onBeforeRender (kedalaman papan, kursi), bertekstur, atau
// transparan tidak disentuh.
const NOL = THREE.Object3D.prototype.onBeforeRender;
const vwarna = new THREE.Color();
const bendera = (o) => { const u = o.userData ?? {}; return !!(u.gerak || u.hidup || u.melayang || u.asal || u.ditangan || u.kelola || u.gabungSendiri); };
export function rapatkanStatis(akar, { toon, lampu }) {
  akar.updateMatrixWorld(true);
  const pemilikDari = (c) => {
    for (let p = c.parent; p && p !== akar; p = p.parent) if (bendera(p) || (p.parent === akar && BERPINDAH.has(p.userData?.jenis))) return p;
    return akar;
  };
  const wadah = new Map(), buang = [], m4 = new THREE.Matrix4();
  akar.traverse((c) => {
    if (!c.isMesh || !c.visible || c.userData?.cahayaObjek || bendera(c) || c.onBeforeRender !== NOL) return;
    const m = c.material;
    if (Array.isArray(m) || m.map || m.transparent || m.side === THREE.DoubleSide || c.isInstancedMesh || c.isSkinnedMesh) return;
    const jenis = m.isMeshToonMaterial ? "toon|1" : m.isMeshBasicMaterial ? "lampu" : null;
    if (!jenis) return;
    // objek yang tampil dan hilang bersama induknya (visible = false di grup) ikut induknya, jadi aman
    const pemilik = pemilikDari(c);
    if (!wadah.has(pemilik)) wadah.set(pemilik, { toon0: [], toon1: [], lampu: [], balik: pemilik.matrixWorld.clone().invert() });
    const w = wadah.get(pemilik);
    const g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
    for (const n of Object.keys(g.attributes)) if (!["position", "normal"].includes(n)) g.deleteAttribute(n);
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(m4.multiplyMatrices(w.balik, c.matrixWorld));
    const n = g.attributes.position.count, rgb = new Float32Array(n * 3);
    vwarna.copy(m.color);
    for (let i = 0; i < n; i++) { rgb[i * 3] = vwarna.r; rgb[i * 3 + 1] = vwarna.g; rgb[i * 3 + 2] = vwarna.b; }
    g.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
    w[jenis === "lampu" ? "lampu" : jenis === "toon|1" ? "toon1" : "toon0"].push(g);
    buang.push(c);
  });
  for (const c of buang) c.parent.remove(c);
  let jumlah = 0;
  for (const [pemilik, w] of wadah) {
    for (const [kunci, geo] of [["toon1", w.toon1], ["lampu", w.lampu]]) {
      if (!geo.length) continue;
      const mesh = new THREE.Mesh(mergeGeometries(geo), kunci === "lampu" ? lampu : toon);
      mesh.name = `isi:${kunci}`;
      mesh.castShadow = kunci === "toon1";
      mesh.receiveShadow = kunci !== "lampu";
      mesh.userData.statis = true;
      geo.forEach((x) => x.dispose());
      pemilik.add(mesh);
      jumlah++;
    }
  }
  return { digabung: buang.length, mesh: jumlah };
}

// Cabang yang tidak tampak tidak perlu dihitung posisinya tiap bingkai (three.js menelusuri semua benda, tampak atau tidak).
// Begitu tampil lagi, matriks dunianya dihitung ulang dari awal.
export function lewatiBilaMati(o) {
  o.updateMatrixWorld = function (paksa) {
    if (this.visible) THREE.Object3D.prototype.updateMatrixWorld.call(this, paksa);
    else if (paksa) this.matrixWorldNeedsUpdate = true;
  };
}

// ---- Isi hidup --------------------------------------------------------------------------------------
export function buatIsiHidup({ scene, bahan, ramp, hp = false, tanpaTepi, rona = 0xffffff, saatBangun = () => {} }) {
  aturGaya("b");
  aturGradien(ramp);
  aturLampuObjek(false);
  aturHz(hp ? 16 : 24);
  let benih = 300;
  const papanSemua = []; // semua papan tokoh: bahan warna dan bahan normal ditukar di pass normal
  const aktif = []; // tokoh yang diperbarui bingkai ini (dibaca efek dan pegangan)
  const kampus = new THREE.Group(); kampus.name = "isi:kampus"; scene.add(kampus);
  const gedung = GEDUNG.map((G) => {
    const grup = new THREE.Group(); grup.name = `isi:${G.id}`; grup.position.set(G.x, G.h, G.z); grup.rotation.y = G.ry; grup.visible = false; lewatiBilaMati(grup); scene.add(grup);
    return { G, grup, dibangun: false, tokoh: [], skenario: null, objek: null, pusat: new THREE.Vector3(G.x, G.h + 1.5, G.z), jari: Math.hypot(G.w, G.d) / 2 + 3 };
  });
  // Bayangan lantai tokoh: satu mesh berinstans untuk semua tokoh yang tampak (dulu satu lingkaran per tokoh = satu
  // draw call per tokoh), di luar pass normal.
  const bayangGeo = new THREE.CircleGeometry(0.2, 24).rotateX(-Math.PI / 2);
  const bayangMat = new THREE.MeshBasicMaterial({ color: 0x3b2f2a, transparent: true, opacity: 0.24, depthWrite: false });
  const bayang = new THREE.InstancedMesh(bayangGeo, bayangMat, 128);
  bayang.name = "isi:bayang"; bayang.count = 0; bayang.frustumCulled = false; bayang.renderOrder = 1; scene.add(bayang); tanpaTepi.push(bayang);
  const mBayang = new THREE.Matrix4(), vBayang = new THREE.Vector3(), qNol = new THREE.Quaternion(), sBayang = new THREE.Vector3(1.3, 1, 0.65);
  // benda di tangan (pegang3d.js) tiap satu benda = beberapa mesh yang tidak digabung: hanya tokoh gedung yang sedang
  // dibidik, tokoh kampus, dan pejalan yang memegangnya; di tetangga yang jauh benda itu tinggal beberapa piksel
  const aktifPegang = [];
  // siluet papan jauh untuk pass normal (lihat PROFIL_SILUET): hanya tampak selama pakaiNormal(true)
  let siluet = null;
  const buatSiluet = (papan0) => {
    const mat = new THREE.ShaderMaterial({ uniforms: { profil: { value: PROFIL_SILUET.map(([x0, x1]) => new THREE.Vector2(x0, x1)) }, geserKedalaman: { value: G_SILUET } }, vertexShader: VERT_SILUET, fragmentShader: FRAG_SILUET, blending: THREE.NoBlending, transparent: false });
    siluet = new THREE.InstancedMesh(papan0.geometry, mat, MAKS_SILUET);
    siluet.name = "isi:siluet"; siluet.count = 0; siluet.frustumCulled = false; siluet.visible = false; siluet.layers.set(LAPIS_PAPAN);
    scene.add(siluet);
  };
  // Efek dan pegangan membuat mesh sendiri: efek di lapis 2 (kolamnya dibuat sekali di pasangEfek), glow transparan di
  // tangan tidak masuk pass normal.
  const pegang = pasangPegangan(scene, () => aktifPegang, (g) => g.traverse((m) => { if (m.isMesh && m.material.transparent) tanpaTepi.push(m); }));
  const efek = pasangEfek(scene, () => aktif.map((x) => x.w));
  scene.getObjectByName("efek").traverse((m) => { if (m.isMesh) { m.layers.set(LAPIS_EFEK); lewatiBilaMati(m); } });

  // satu tokoh: papan di lapis 1 dengan bahan normal sendiri, bayangan lantai di lapis 0 (tanpa garis tinta)
  const tambahTokoh = (induk, daftarTokoh, o, seed = benih++) => {
    const w = buatTokoh2d(bangkitTokoh(seed), seed);
    pasangKedalaman(w);
    const papan = w.g.children.find((m) => m.isMesh && m.material?.map);
    papan.layers.set(LAPIS_PAPAN);
    papan.material.color.set(rona);
    papan.userData.warna = papan.material;
    papan.userData.normal = bahanNormalPapan(papan);
    papanSemua.push(papan);
    for (const c of [...w.g.children]) if (c !== papan && c.isMesh) { w.g.remove(c); c.geometry.dispose(); c.material.dispose(); }
    induk.add(w.g);
    const x = { w, o };
    daftarTokoh.push(x);
    return x;
  };

  // satu sel aktivitas katalog (aktivitas.html): tokoh di tengah, objek dalam bingkai tokoh
  const tambahSel = (g, e, cx, cz, arah0, s = {}) => {
    const arah = e.arah ?? arah0;
    const dari = g.tokoh.length;
    let utama;
    if (e.b) {
      // pasangan berhadapan (katalog "interaksi", sama dengan aktivitas.html): a di kiri menghadap +x, b di kanan menghadap -x
      const jarak = e.rapat ? 0.32 : 0.48;
      utama = tambahTokoh(g.objek, g.tokoh, { pos: [cx - jarak, cz], arah: -Math.PI / 2, peran: e.a, giliran: 0, tanpaProp: true });
      tambahTokoh(g.objek, g.tokoh, { pos: [cx + jarak, cz], arah: Math.PI / 2, peran: e.b, giliran: 2.6, tanpaProp: true });
    } else if (e.jalan || e.lari) {
      utama = tambahTokoh(g.objek, g.tokoh, { pos: [cx, cz], arah: -Math.PI / 2, keadaan: "antre", gerak: 1, diTempat: !s.lintas, lari: !!e.lari, bawa: e.jalan, tanpaProp: true });
      // pejalan bolak-balik: dipindahkan tiap bingkai oleh perbaruiPejalan (laju sama dengan skenario.js, 0,95 m/s)
      if (s.lintas) g.pejalan.push({ o: utama.o, titik: s.lintas.map(([x, z]) => [x - g.P.x, z - g.P.z]), ke: 1 });
    } else utama = tambahTokoh(g.objek, g.tokoh, { pos: [cx, cz], arah, peran: e.a, tanpaProp: true });
    // tokoh keramaian (panggungRamai.js) hanya digambar di gedung yang sedang dibidik: tiap tokoh satu draw call papan
    if (s.ramai) for (const x of g.tokoh.slice(dari)) x.o.ramai = true;
    const a0 = utama.o.arah, fx = -Math.sin(a0), fz = -Math.cos(a0), th = Math.atan2(fx, fz);
    for (const [jenis, dx, dz, ry, dy] of e.objek ?? []) {
      const ob = buatObjek(jenis); if (!ob) continue;
      ob.position.set(cx + dx * Math.cos(th) + dz * Math.sin(th), dy, cz - dx * Math.sin(th) + dz * Math.cos(th));
      ob.rotation.y = ry === "hadap" ? Math.atan2(dx, dz) + th : th + ry;
      ob.userData.ctx = utama;
      (s.ramai ? g.ramaiObjek : g.objek).add(ob);
    }
  };
  const LAJU_PEJALAN = 0.95;
  const perbaruiPejalan = (g, dt) => {
    for (const p of g.pejalan) {
      const t = p.titik[p.ke], o = p.o, dx = t[0] - o.pos[0], dz = t[1] - o.pos[1], d = Math.hypot(dx, dz);
      if (d < 0.05) { p.ke = (p.ke + 1) % p.titik.length; continue; }
      const langkah = Math.min(d, LAJU_PEJALAN * dt);
      o.pos[0] += (dx / d) * langkah; o.pos[1] += (dz / d) * langkah; o.arah = Math.atan2(-dx, -dz); o.gerak = 1;
    }
  };

  const bangunGedung = (g) => {
    // idempoten: antrean() (pemanas senggang), bangun(id), dan perbarui() bisa memanggilnya untuk gedung yang sama, dan
    // pemanggilan kedua dulu membangun SEMUA tokoh dan benda dua kali di titik yang sama (tokoh kembar tampak "transparan",
    // aksesori tokoh lain muncul di wajahnya; tangkapan Farrez 9 Des 2026)
    if (g.dibangun) return;
    g.dibangun = true;
    const { G } = g;
    const P = PANGGUNG[G.id];
    g.objek = new THREE.Group(); g.objek.position.set(P.x, 0, P.z); g.objek.rotation.y = P.ry ?? 0;
    g.P = P; g.pejalan = [];
    // benda sel keramaian dalam grup sendiri, digabung sendiri (gabungSendiri), supaya bisa disembunyikan bersama tokohnya
    g.ramaiObjek = new THREE.Group(); g.ramaiObjek.name = "isi:ramai"; g.ramaiObjek.userData.gabungSendiri = true; g.objek.add(g.ramaiObjek);
    g.grup.add(g.objek);
    if (P.skenario) {
      const api = {
        grup: g.objek,
        get efek() { return efek; },
        kamera: () => g.kamera,
        semua: () => g.tokoh,
        tambahTokoh: (o) => tambahTokoh(g.objek, g.tokoh, o),
        objek(jenis, x, z, ry = 0) { const ob = buatObjek(jenis); ob.position.set(x, 0, z); ob.rotation.y = ry; g.objek.add(ob); ob.userData.ctx = null; return ob; },
      };
      g.skenario = buatSkenario(P.skenario, api);
    }
    for (const s of P.sel ?? []) {
      const e = KATALOG[s.divisi ?? G.divisi].isi[s.i];
      // HP: anggaran 100 draw call, satu draw call papan per tokoh. Keramaian yang membawa benda kerja (meja, monitor,
      // bangku) hanya di layar lebar, dan tokoh satu gedung di HP paling banyak MAKS_TOKOH_HP (pasangan dulu, urut RAMAI)
      if (hp && s.ramai && (e.objek?.length || g.tokoh.length + (e.b ? 2 : 1) + (P.lama === false ? 0 : (g.lama?.length ?? 0)) > MAKS_TOKOH_HP)) continue;
      tambahSel(g, e, s.x - P.x, s.z - P.z, s.arah ?? Math.PI, s);
    }
    // tokoh bekas orang() lantai.js yang tidak digantikan skenario, di kerangka gedung
    for (const t of g.lama ?? []) {
      const [lx, , lz] = keSetempat(G, [t.x, t.y, t.z]);
      const peran = peranLama(t, G.divisi);
      tambahTokoh(g.grup, g.tokoh, { pos: [lx, lz], arah: t.arah - G.ry, peran, tanpaProp: true });
    }
    for (const x of g.tokoh) x.o.gerak ??= 0;
    rapatkanStatis(g.objek, { toon: bahan.toon, lampu: bahan.lampu });
    g.dibangun = true;
    saatBangun(g.G.id);
  };

  // tokoh di luar gedung (jalan setapak kanal, lapangan drone): dunia, bukan kerangka gedung
  const tokohKampus = [];
  const bangunKampus = (daftar) => {
    for (const t of daftar) {
      const induk = new THREE.Group(); induk.position.y = t.y; kampus.add(induk);
      tambahTokoh(induk, tokohKampus, { pos: [t.x, t.z], arah: t.arah, peran: peranLama(t, "umum"), tanpaProp: true, gerak: 0 });
    }
  };

  // pejalan pemandu perpindahan kampus (naskah.js pose.pemandu.pejalan): satu tokoh yang berjalan sambil main HP,
  // diletakkan di titik dan arah pemandunya tiap bingkai (dulu kapsul berlaptop di lantai.js susunPemandu)
  const pejalan = [];
  const letakPejalan = (d) => {
    if (!d?.tampak) { for (const x of pejalan) { x.o.tersembunyi = true; x.w.g.visible = false; } return; }
    if (!pejalan.length) {
      const induk = new THREE.Group(); induk.name = "isi:pejalan"; scene.add(induk);
      pejalan.push(tambahTokoh(induk, [], { pos: [0, 0], arah: 0, peran: null, bawa: "hp", gerak: 1, tanpaProp: true, tersembunyi: true }, 77));
    }
    const x = pejalan[0], induk = x.w.g.parent;
    induk.position.y = d.posisi[1];
    x.o.pos[0] = d.posisi[0]; x.o.pos[1] = d.posisi[2]; x.o.arah = d.ry ?? 0; x.o.tersembunyi = false;
  };

  const arahKamera = new THREE.Vector3(), vFokus = new THREE.Vector3();
  const bola = new THREE.Sphere(), saring = new THREE.Frustum(), pv = new THREE.Matrix4();
  let waktu = 0;
  const perbaruiTokoh = (daftar, dt, kamera) => { for (const { w, o } of daftar) { w.g.visible = !o.tersembunyi; if (!o.tersembunyi) w.perbarui(o, waktu, kamera, dt); } };

  return {
    papanSemua,
    efek,
    pejalan: letakPejalan,
    // ada papan yang digambar bingkai ini (adegan.js melewatkan pass lapis bila tidak)
    get tampak() { return aktif.length > 0; },
    diam() { aktif.length = 0; },
    // data tokoh bekas orang() dari susunLantai().tokoh
    pasangLama(daftar) {
      const kam = daftar.filter((t) => t.zona === "kampus");
      bangunKampus(kam);
      for (const g of gedung) g.lama = daftar.filter((t) => t.zona === g.G.id);
    },
    // tinggi target warna dalam piksel: resolusi kanvas tokoh mengikuti tinggi papan di layar (tokoh2d.js skalaKanvas)
    aturLayar: aturTinggiLayar,
    // gedung yang sudah dibangun (tes dan penyelidikan)
    gedung: () => gedung,
    bangun(id) { const g = gedung.find((x) => x.G.id === id); if (g && !g.dibangun) bangunGedung(g); return g; },
    // satu langkah bangun untuk tiap gedung yang belum ada, dipakai pemanas saat senggang
    antrean: () => gedung.filter((g) => !g.dibangun).map((g) => () => { bangunGedung(g); }),
    // ada isi yang bergerak dan tampak di bingkai ini (adegan.js menggambar ulang tiap bingkai selama ini benar)
    perluGambar(kamera, zona) {
      pv.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse); saring.setFromProjectionMatrix(pv);
      for (const g of gedung) if (zona.has(g.G.id) && (g.dibangun || !g.lama?.length) && saring.intersectsSphere(bola.set(g.pusat, g.jari))) return true;
      return false;
    },
    perbarui(dtMentah, kamera, zona) {
      const dt = Math.min(dtMentah, 0.1);
      waktu += dt;
      pv.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse); saring.setFromProjectionMatrix(pv);
      aktif.length = 0; aktifPegang.length = 0;
      const kp = kamera.position.toArray();
      kamera.getWorldDirection(arahKamera);
      let fokus = null, terbaik = JARAK_RAMAI;
      for (const g of gedung) {
        vFokus.copy(g.pusat).sub(kamera.position);
        const sepanjang = vFokus.dot(arahKamera);
        const melintang = sepanjang > 0 ? vFokus.addScaledVector(arahKamera, -sepanjang).length() : Infinity;
        if (melintang < terbaik) { terbaik = melintang; fokus = g; }
      }
      for (const g of gedung) {
        const dekat = zona.has(g.G.id) && jarakGedung(g.G, kp) < JARAK_ISI;
        g.grup.visible = dekat && g.dibangun;
        if (dekat && !g.dibangun) bangunGedung(g);
        if (!g.grup.visible || !saring.intersectsSphere(bola.set(g.pusat, g.jari))) continue;
        g.kamera = kamera;
        g.skenario?.perbarui(waktu, dt);
        perbaruiPejalan(g, dt);
        for (const x of g.tokoh) if (x.o.ramai) x.o.tersembunyi = g !== fokus;
        g.ramaiObjek.visible = g === fokus;
        perbaruiTokoh(g.tokoh, dt, kamera);
        g.skenario?.sesudah?.(waktu, dt);
        perbaruiObjek(g.objek, waktu, dt);
        for (const x of g.tokoh) if (!x.o.tersembunyi) { aktif.push(x); if (g === fokus || !fokus) aktifPegang.push(x); }
      }
      perbaruiTokoh(tokohKampus, dt, kamera);
      aktif.push(...tokohKampus); aktifPegang.push(...tokohKampus);
      for (const x of pejalan) if (!x.o.tersembunyi) { perbaruiTokoh([x], dt, kamera); aktif.push(x); aktifPegang.push(x); }
      let nb = 0;
      for (const x of aktif) {
        if (nb >= 128) break;
        x.w.g.getWorldPosition(vBayang);
        const papan = x.w.g.children[0];
        const jauh = vBayang.distanceToSquared(kamera.position) > JARAK_TINTA * JARAK_TINTA;
        // kamera yang melintas tepat di samping tokoh: kepalanya memenuhi layar, jadi papan disembunyikan
        const dy = Math.min(Math.max(kamera.position.y - vBayang.y, 0), 1.75) - (kamera.position.y - vBayang.y);
        papan.visible = Math.hypot(vBayang.x - kamera.position.x, dy, vBayang.z - kamera.position.z) > JARAK_LEWAT;
        if (papan.userData.jauh !== jauh) { papan.userData.jauh = jauh; papan.layers.set(jauh ? LAPIS_PAPAN_JAUH : LAPIS_PAPAN); }
        bayang.setMatrixAt(nb++, mBayang.compose(vBayang.setY(vBayang.y + 0.006), qNol, sBayang));
      }
      bayang.count = nb; bayang.instanceMatrix.needsUpdate = true;
      // siluet papan jauh: matriks dunia tiap papan yang digambar di lapis jauh
      if (papanSemua.length) {
        if (!siluet) buatSiluet(papanSemua[0]);
        let ns = 0;
        for (const x of aktif) {
          if (ns >= MAKS_SILUET) break;
          const papan = x.w.g.children[0];
          if (!papan.visible || papan.layers.mask !== 1 << LAPIS_PAPAN_JAUH) continue;
          papan.updateWorldMatrix(true, false);
          siluet.setMatrixAt(ns++, papan.matrixWorld);
        }
        siluet.count = ns; siluet.instanceMatrix.needsUpdate = true;
      }
      efek.perbarui(waktu, dt, kamera);
      pegang.perbarui(waktu, dt, kamera);
    },
    // pass normal: tukar bahan papan, lalu kembalikan
    pakaiNormal(ya) { for (const p of papanSemua) p.material = ya ? p.userData.normal : p.userData.warna; if (siluet) siluet.visible = ya; },
    siluetJumlah: () => siluet?.count ?? 0,
    jumlah: () => ({ papan: papanSemua.length, aktif: aktif.length }),
    dispose() {
      for (const p of papanSemua) { p.userData.normal.dispose(); p.geometry.dispose(); p.userData.warna.map?.dispose(); p.userData.warna.dispose(); }
      for (const g of gedung) g.grup.traverse((o) => o.geometry?.dispose());
    },
  };
}
