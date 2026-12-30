// Adegan three.js tahap peta Nusantara dan globe malam (F5) dari data peta.js. Tiap tahap adegan
// sendiri dengan satuan, latar, kabut, dan cahayanya sendiri; adegan.js memilih adegan menurut
// `tahap` pose kamera dan menyilangkan dua adegan selama serah terima. Tekstur WebP hasil
// scripts/panggang-peta.mjs didekode di luar utas utama (createImageBitmap), lalu diunggah ke GPU
// saat senggang, jadi bingkai pertama adegannya tidak menunggu kanvas 4096 px seperti previs.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  BIDANG_PETA,
  KOTA_PETA,
  RUTE_PETA,
  SUSUNAN_RUTE,
  TITIK_PETA,
  keLokal,
  kurvaRute,
  R_BUMI,
  keBola,
  TITIK_BOLA,
  ORBIT_KLIEN,
  ORBIT_STASIUN,
  rangkaSatelit,
  varianSatelit,
  rangkaStasiun,
  JENDELA_STASIUN,
  SKALA_STASIUN,
  SUMBU_MIRING,
  JAKARTA_PETA,
  KM_PETA,
  JARINGAN,
  LANGIT,
  KOTAK_PETA,
  PUSAT_PETA,
  SKALA_PETA,
  bidangSinggung,
} from "./peta.js";
import { SERAH_PETA } from "./naskah.js";
import { buatAwan } from "./awan3d.js";
import { glslAwan, AWAN_GLOBAL, MUNCUL_PETA } from "./awanGlobal.js";
import { susunLuar, gerakLuar, ASTRONAUT, ROBOT_SERVIS } from "./stasiunLuar.js";
import {
  KOTA_DUNIA,
  BUSUR,
  CABANG,
  SIMPUL,
  JUMLAH_HUB,
  kendaliAntara,
  titikBusur,
  kemajuanPaket,
  warnaBusur,
  pilihPaket,
  ukuranTitik,
  alfaGaris,
  langkahBumi,
  dtBumi,
  seretMulai,
  seretGeser,
  seretLepas,
} from "./jaringan.js";
import { VARIAN, BAGIAN, tambalVertex } from "./satelit.js";

const MERAH = 0xe0574b;
// Nilai serah terima peta ke globe di luar serah terima: kulit hilang, langit penuh, malam (naskah.js serahGlobePada).
const AKHIR_SERAH = { lengkung: 1, langit: 1, kulit: 0, malam: 1 };
export const MERAH_PETA = MERAH;
const ABU = 0x847e75;
export const LATAR_PETA = 0xf3ece0;
export const LATAR_GLOBE = 0x1f2440;

// Dekode di luar utas utama; arah gambar dibalik di sini supaya flipY tekstur tidak dibutuhkan.
async function muatTekstur(url) {
  const r = await fetch(url);
  const blob = await r.blob();
  let gambar;
  try {
    gambar = await createImageBitmap(blob, { imageOrientation: "flipY" });
  } catch {
    gambar = null;
  }
  const t = new THREE.Texture();
  if (gambar) {
    t.image = gambar;
    t.flipY = false;
  } else {
    // peramban tanpa createImageBitmap berpilihan: elemen gambar biasa, flipY bawaan
    const im = new Image();
    im.src = URL.createObjectURL(blob);
    await im.decode();
    t.image = im;
  }
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// Bahan dasar yang menunggu tekstur: warna rata dulu, peta dipasang begitu tekstur siap.
function bahanTekstur(url, warna, siap) {
  const m = new THREE.MeshBasicMaterial({ color: warna });
  const janji = muatTekstur(url).then((t) => {
    m.map = t;
    m.color.set(0xffffff);
    m.needsUpdate = true;
    siap?.(t);
    return t;
  });
  return { m, janji };
}

const v3 = (p) => new THREE.Vector3(...p);
const bola = (r, w, h) => new THREE.SphereGeometry(r, w, h);

export function buatPeta({ ramp, hp, siap }) {
  const oktaf = hp ? AWAN_GLOBAL.oktafHp : AWAN_GLOBAL.oktaf;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(LATAR_PETA);
  scene.fog = new THREE.Fog(LATAR_PETA, 600, 1100);
  scene.userData.tanpaTepi = [];
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x201812, 1.0));
  const kunci = new THREE.DirectionalLight(0xffffff, 1.2);
  kunci.position.set(-200, 400, 300);
  scene.add(kunci);
  const toon = (warna) => new THREE.MeshToonMaterial({ color: warna, gradientMap: ramp });

  const { m: bahanPeta, janji } = bahanTekstur(`/assets/stasiun/peta-${hp ? 2048 : 4096}.webp?v=2`, 0xa9c4ec, siap);
  // Lapisan awan global (awanGlobal.js) di tanah peta, muncul sesudah kamera melewati awan 3D serah terima kota.
  bahanPeta.customProgramCacheKey = () => "peta-awan";
  bahanPeta.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPosPeta;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPosPeta = (modelMatrix * vec4(position, 1.)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPosPeta;\n" + glslAwan(oktaf))
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, lapisAwan(diffuseColor.rgb, arahPeta(vPosPeta), ${oktaf}), max(smoothstep(${MUNCUL_PETA.tinggi[0]}., ${MUNCUL_PETA.tinggi[1]}., cameraPosition.y), smoothstep(${MUNCUL_PETA.jarak[0]}., ${MUNCUL_PETA.jarak[1]}., distance(vPosPeta.xz, vec2(${JAKARTA_PETA[0]}, ${JAKARTA_PETA[2]})))));`,
      );
  };
  const bidang = new THREE.Mesh(new THREE.PlaneGeometry(BIDANG_PETA.lebar, BIDANG_PETA.dalam), bahanPeta);
  bidang.rotation.x = -Math.PI / 2;
  bidang.position.set(...BIDANG_PETA.pusat);
  bidang.name = "peta";
  scene.add(bidang);

  const titik = (nama) => keLokal(...KOTA_PETA[nama], TITIK_PETA.y);
  const jakarta = new THREE.Mesh(bola(TITIK_PETA.jakarta, 20, 14), toon(JARINGAN.rute));
  jakarta.position.set(...titik("jakarta"));
  jakarta.name = "jakarta";
  const cincin = new THREE.Mesh(new THREE.RingGeometry(...TITIK_PETA.cincin, 48), new THREE.MeshBasicMaterial({ color: JARINGAN.rute, side: THREE.DoubleSide }));
  cincin.rotation.x = -Math.PI / 2;
  cincin.position.copy(jakarta.position);
  // Kota: satu InstancedMesh, abu-abu sampai rutenya sampai, lalu merah. Rute: satu tabung per rute, tumbuh dari
  // induknya sejalan gulir (SUSUNAN_RUTE: cabang pertama ke Surabaya, lalu menyebar keluar).
  const abu = new THREE.Color(ABU);
  const merah = new THREE.Color(JARINGAN.titik);
  const kota = new THREE.InstancedMesh(bola(TITIK_PETA.cabang, 12, 8), toon(0xffffff), SUSUNAN_RUTE.length);
  const mTitik = new THREE.Matrix4();
  SUSUNAN_RUTE.forEach((r, i) => {
    kota.setMatrixAt(i, mTitik.makeTranslation(...titik(r.ke)));
    kota.setColorAt(i, abu);
  });
  kota.name = "kota";
  const SEG = 40;
  const bahanRute = new THREE.MeshBasicMaterial({ color: JARINGAN.rute });
  const rute = SUSUNAN_RUTE.map((r, i) => {
    const { a, c, b } = kurvaRute(r.dari, r.ke);
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(v3(a), v3(c), v3(b)), SEG, i === 0 ? 0.26 : 0.2, 6), bahanRute);
    m.name = i === 0 ? "rute" : "rute-" + r.ke;
    m.visible = false;
    return m;
  });
  scene.add(jakarta, cincin, kota, ...rute);
  const sampai = new Array(SUSUNAN_RUTE.length).fill(false);
  // Awan serah terima dari kota (awan.js) dengan skala tukar: kamera peta sejauh kamera kota kali
  // SERAH_PETA.kelipatan dalam km, jadi 1 km kota = kelipatan / KM_PETA satuan peta. Saat tukar kedua
  // awan berimpit di layar; sesudahnya awan peta melebur (naskah.js efekSerahPeta).
  const awan = buatAwan({ satuan: SERAH_PETA.kelipatan / KM_PETA, pusat: JAKARTA_PETA });
  scene.userData.awan = awan.adegan;

  return {
    scene,
    janji,
    awan: awan.atur,
    // Jaringan tumbuh sejalan gulir babak (k 0..1): satu cabang dulu, lalu melebar. Kota menyala merah begitu
    // rutenya sampai.
    atur(k) {
      SUSUNAN_RUTE.forEach((r, i) => {
        const n = Math.round(Math.min(1, Math.max(0, (k - r.mulai) / (r.akhir - r.mulai))) * SEG);
        rute[i].geometry.setDrawRange(0, n * 6 * 6);
        rute[i].visible = n > 0;
        if ((n === SEG) !== sampai[i]) {
          sampai[i] = n === SEG;
          kota.setColorAt(i, sampai[i] ? merah : abu);
          kota.instanceColor.needsUpdate = true;
        }
      });
    },
  };
}

export function buatGlobe({ ramp, hp, siap }) {
  const oktaf = hp ? AWAN_GLOBAL.oktafHp : AWAN_GLOBAL.oktaf;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(LATAR_GLOBE);
  scene.userData.latar = new THREE.Color(LATAR_GLOBE);
  const tanpaTepi = (scene.userData.tanpaTepi = []);
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const kunci = new THREE.DirectionalLight(0xffffff, 1.2);
  kunci.position.set(200, 200, 300);
  scene.add(kunci);
  const toon = (o) => new THREE.MeshToonMaterial({ gradientMap: ramp, ...o });

  // Pendar atmosfer tipis di tepi (previs), tanpa garis tinta. Sisi yang menghadap matahari (di belakang bumi,
  // peta.js LANGIT) menyala jingga: fajar di orbit. Arah matahari ini juga dipakai bumi untuk siang dan malam.
  const seragamHalo = { matahari: { value: new THREE.Vector3(...LANGIT.matahari) } };
  const { m: bahanBumi, janji: janjiMalam } = bahanTekstur(`/assets/stasiun/bumi-${hp ? 2048 : 4096}.webp?v=2`, 0x2b3656, siap);
  // Siang dan malam: belahan yang menghadap matahari memakai tekstur siang (warna peta Nusantara), sisanya malam
  // dengan lampu kota. Batasnya bergradasi lewat pita senja yang hangat (masukan Farrez: batas tegas terasa kasar).
  // Dari pose babak penutup
  // matahari di belakang bumi, jadi yang tampak hanya sabit siang tipis di tepi kiri atas; saat bumi ditarik,
  // belahan siangnya ikut terlihat.
  const seragamBumi = { tSiang: { value: null }, adaSiang: { value: 0 }, matahari: seragamHalo.matahari };
  const janjiSiang = muatTekstur(`/assets/stasiun/bumi-siang-${hp ? 2048 : 4096}.webp?v=2`).then((t) => {
    // kulit peta mengambilnya dengan bujur sampai 298 (u di atas 1)
    t.wrapS = THREE.RepeatWrapping;
    seragamBumi.tSiang.value = t;
    seragamBumi.adaSiang.value = 1;
    return t;
  });
  const janji = Promise.all([janjiMalam, janjiSiang]).then(([t]) => t);
  bahanBumi.customProgramCacheKey = () => "bumi-siang-malam";
  bahanBumi.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, seragamBumi);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vArahDunia, vArahBola;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvArahDunia = normalize(mat3(modelMatrix) * position);\nvArahBola = normalize(position);");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vArahDunia, vArahBola;\nuniform sampler2D tSiang;\nuniform float adaSiang;\nuniform vec3 matahari;\n" + glslAwan(oktaf))
      .replace(
        "#include <map_fragment>",
        // awan global (awanGlobal.js): di siang seperti di peta, di malam abu-abu redup yang menutupi lampu kota
        // Malam ke senja ke siang dalam pita sekitar 12 derajat (senja sipil dan nautika): senja adalah warna siang
        // yang diredupkan dan sedikit dihangatkan, jadi pitanya tidak keruh seperti jingga yang dicampur ke malam.
        `#include <map_fragment>
        #ifdef USE_MAP
        {
          float s = dot(normalize(vArahDunia), matahari);
          vec3 siang = lapisAwan(texture2D(tSiang, vMapUv).rgb, vArahBola, ${oktaf});
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .13, .2), tutupAwan(vArahBola, 3) * .55);
          float t = smoothstep(-0.11, 0.11, s) * adaSiang;
          vec3 senja = siang * vec3(0.95, 0.8, 0.78) * 0.5;
          diffuseColor.rgb = t < 0.5 ? mix(diffuseColor.rgb, senja, t * 2.) : mix(senja, siang, t * 2. - 1.);
        }
        #endif`,
      );
  };
  const bumi = new THREE.Mesh(bola(R_BUMI, hp ? 96 : 128, hp ? 64 : 96), bahanBumi);
  bumi.name = "bumi";
  // Kulit peta (ADR 0059): lembar peta Nusantara yang sama dengan bidang peta (tekstur dan kotak bujur-lintangnya),
  // sebagai grid yang tiap titiknya punya posisi datar di bidang singgung titik lihat peta (peta.js bidangSinggung) dan
  // posisi di bola. Selama serah terima peta ke globe shader mencampur keduanya (lengkung 0 datar, 1 bola), seperti
  // globe_raster.vertex.glsl Mapbox dan columbusViewMorph Cesium, lalu kulitnya memudar ke permukaan bumi yang
  // warna siangnya sama. Normal = normal bola, jadi pass tinta melihat kulit sama dengan bumi di bawahnya.
  const seragamKulit = {
    lengkung: { value: 1 },
    alfa: { value: 0 },
    sL: { value: new THREE.Vector3() },
    sE: { value: new THREE.Vector3() },
    sN: { value: new THREE.Vector3() },
    sS: { value: 1 },
    sLihat: { value: new THREE.Vector2() },
  };
  // Kulit menutup seluruh bola dan bidang datarnya diteruskan LEWAT_KUTUB derajat melewati kedua kutub (masukan Farrez
  // 4 Des 2026: di layar tegak tepi selatan bidang datar sempat tampak sebagai kertas melengkung). Di dalam kotak peta
  // teksturnya peta Nusantara (sama dengan bidang peta saat ditukar); di luar kotak tekstur siang bumi yang warnanya
  // sama. Baris lewat kutub di bola melipat ke sisi seberang kutub (bujur + 180) dan teksturnya pita kutub, lalu
  // memudar sebelum lengkung penuh supaya tidak menumpuk dengan baris yang sudah ada di sana.
  const LEWAT_KUTUB = 40;
  // Seberapa tampak kulit di satu titik, sama di pass warna dan pass normal: tepi lembar, baris lewat kutub yang hilang
  // sebelum lengkung penuh, dan bagian yang tampak dari samping selama melengkung (lipatan di atas kutub dan tepi bujur
  // yang menghadap samping menumpuk jadi garis tipis kalau tidak dipudarkan). Begitu lengkung hampir penuh, aturan
  // terakhir dimatikan supaya tepi bola tetap utuh.
  // Lengkung per titik: bagian yang jauh dari titik lihat (lebih dari 29 derajat, sebanding jaraknya) melengkung lebih
  // cepat. Dengan campuran linear seragam, kutub dan sisi belakang selalu paling akhir sampai di bola, jadi sempat
  // mencuat di atas bola sebagai lipatan kertas bertepi tinta. Mapbox tidak mengalaminya karena hanya melengkung di
  // zoom dekat, saat bagian jauh di luar bingkai. Di dalam 29 derajat (Nusantara, saat tukar) lengkungnya tetap sama.
  const LENGKUNG_DI = `
  float lengkungDi(vec2 aPeta, vec2 sLihat, float lengkung) {
    float d = radians(length(aPeta - sLihat) / ${SKALA_PETA}.);
    return min(1., lengkung * (1. + 2. * max(0., d - .5)));
  }
`;
  const PUDAR_KULIT = `
  float pudarKulit(vec2 tepi, float luar, vec3 nV, vec3 posV, float lengkung) {
    vec2 t = smoothstep(0., .03, tepi) * smoothstep(0., .03, 1. - tepi);
    float hadap = abs(dot(normalize(nV), normalize(-posV)));
    float miring = mix(smoothstep(.05, .25, hadap), 1., smoothstep(.9, 1., lengkung));
    return t.x * t.y * (1. - luar * smoothstep(.4, .8, lengkung)) * miring;
  }
`;
  const kulit = (() => {
    const [b0, b1, s0, s1] = KOTAK_PETA;
    const [nx, ny] = hp ? [160, 110] : [240, 170];
    const [l0, t0, t1] = [PUSAT_PETA[0] - 180, -90 - LEWAT_KUTUB, 90 + LEWAT_KUTUB];
    const pos = [], nor = [], uv = [], bumiUv = [], tepi = [], luar = [], peta = [], idx = [];
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const [lon, lat] = [l0 + (360 * i) / nx, t0 + ((t1 - t0) * j) / ny];
        // lintang tekstur berhenti 1 derajat sebelum kutub: baris paling tepi kedua tekstur adalah garis tinta penuh, dan
        // baris lewat kutub yang mengambilnya terlipat jadi garis gelap di atas bola
        const latT = Math.max(-89, Math.min(89, lat));
        const p = Math.abs(lat) <= 90 ? keBola(lon, lat, R_BUMI * 1.002) : keBola(lon + 180, Math.sign(lat) * 180 - lat, R_BUMI * 1.002);
        pos.push(...p);
        nor.push(...p.map((v) => v / (R_BUMI * 1.002)));
        uv.push((lon - b0) / (b1 - b0), (latT - s0) / (s1 - s0));
        bumiUv.push((lon + 180) / 360, (latT + 90) / 180);
        tepi.push(i / nx, j / ny);
        luar.push(Math.min(1, Math.max(0, (Math.abs(lat) - 90) / 4)));
        const l = keLokal(lon, lat);
        peta.push(l[0], l[2]);
      }
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i;
        idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setIndex(idx);
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("aBumiUv", new THREE.Float32BufferAttribute(bumiUv, 2));
    g.setAttribute("aTepi", new THREE.Float32BufferAttribute(tepi, 2));
    g.setAttribute("aLuar", new THREE.Float32BufferAttribute(luar, 1));
    g.setAttribute("aPeta", new THREE.Float32BufferAttribute(peta, 2));
    const m = new THREE.MeshBasicMaterial({ color: 0xa9c4ec, transparent: true, side: THREE.DoubleSide });
    muatTekstur(`/assets/stasiun/peta-${hp ? 2048 : 4096}.webp?v=2`).then((t) => {
      m.map = t;
      m.color.set(0xffffff);
      m.needsUpdate = true;
    });
    m.customProgramCacheKey = () => "kulit-peta";
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, seragamKulit, { tSiang: seragamBumi.tSiang, adaSiang: seragamBumi.adaSiang });
      sh.vertexShader = sh.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute vec2 aPeta, aBumiUv, aTepi;\nattribute float aLuar;\nuniform float lengkung, sS;\nuniform vec3 sL, sE, sN;\nuniform vec2 sLihat;\nvarying vec2 vTepi, vBumiUv;\nvarying float vLuar;\nvarying vec3 vBola, vNV, vPosV;\n" + LENGKUNG_DI,
        )
        .replace(
          "#include <begin_vertex>",
          // posisi datar di ruang dunia (grup dunia diam di sudut nol selama serah terima) dicampur dengan posisi bola
          "vec3 datar = sL * 1.002 + sS * ((aPeta.x - sLihat.x) * sE - (aPeta.y - sLihat.y) * sN);\nfloat lv = lengkungDi(aPeta, sLihat, lengkung);\nvec3 transformed = datar * (1. - lv) + position * lv;\nvTepi = aTepi;\nvBumiUv = aBumiUv;\nvLuar = aLuar;\nvBola = position;\nvNV = mat3(viewMatrix) * normalize(mix(normalize(sL), normal, lv));\nvPosV = (viewMatrix * vec4(transformed, 1.)).xyz;",
        );
      sh.fragmentShader = sh.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float alfa, lengkung, adaSiang;\nuniform sampler2D tSiang;\nvarying vec2 vTepi, vBumiUv;\nvarying float vLuar;\nvarying vec3 vBola, vNV, vPosV;\n" + PUDAR_KULIT + glslAwan(oktaf),
        )
        .replace(
          "#include <map_fragment>",
          // peta di dalam kotak, siang bumi di luarnya (pita 2% kotak), lalu awan global (awanGlobal.js)
          `#ifdef USE_MAP
          vec4 cPeta = texture2D(map, vMapUv);
          vec2 dalam = smoothstep(0., .02, vMapUv) * smoothstep(0., .02, 1. - vMapUv);
          vec4 cBumi = adaSiang > .5 ? texture2D(tSiang, vBumiUv) : cPeta;
          diffuseColor *= mix(cBumi, cPeta, dalam.x * dalam.y);
          diffuseColor.rgb = lapisAwan(diffuseColor.rgb, normalize(vBola), ${oktaf});
          #endif`,
        )
        .replace(
          "#include <opaque_fragment>",
          // tepi luar lembar (jauh di luar bingkai) tetap memudar; baris lewat kutub hilang sebelum lengkung penuh
          "diffuseColor.a = alfa * pudarKulit(vTepi, vLuar, vNV, vPosV, lengkung);\n#include <opaque_fragment>",
        );
    };
    const k = new THREE.Mesh(g, m);
    k.name = "kulit-peta";
    k.frustumCulled = false;
    // Pass normal dan depth (tinta) memakai bahan pengganti untuk seluruh adegan, jadi kulit di sana tergambar sebagai
    // bola. Kulit karena itu digambar sebagai lapisan sesudah adegan (slot awan, adegan.js gambarTahap) dengan bahan
    // normal yang melengkung sama. Tanpa bahan itu (tidak menulis apa pun) siluet bola di belakangnya tergaris tinta
    // menembus peta datar.
    k.userData.normal = new THREE.ShaderMaterial({
      uniforms: seragamKulit,
      side: THREE.DoubleSide,
      vertexShader: `
        attribute vec2 aPeta, aTepi;
        attribute float aLuar;
        uniform float lengkung, sS;
        uniform vec3 sL, sE, sN;
        uniform vec2 sLihat;
        varying vec3 vN, vPosV;
        varying vec2 vTepi;
        varying float vLuar;
        ${LENGKUNG_DI}
        void main() {
          vec3 datar = sL * 1.002 + sS * ((aPeta.x - sLihat.x) * sE - (aPeta.y - sLihat.y) * sN);
          float lv = lengkungDi(aPeta, sLihat, lengkung);
          vN = normalize(mat3(viewMatrix) * normalize(mix(normalize(sL), normal, lv)));
          vTepi = aTepi;
          vLuar = aLuar;
          vec4 v = viewMatrix * vec4(datar * (1. - lv) + position * lv, 1.);
          vPosV = v.xyz;
          gl_Position = projectionMatrix * v;
        }`,
      // Bagian yang memudar di pass warna (tepi lembar, baris lewat kutub, lipatan yang tampak dari samping) ditandai
      // alfa 0,5: pass akhir tidak menarik garis tinta di sana, jadi tepi yang sudah pudar tidak tersisa sebagai garis.
      fragmentShader: `
        uniform float lengkung;
        varying vec3 vN, vPosV;
        varying vec2 vTepi;
        varying float vLuar;
        ${PUDAR_KULIT}
        void main() {
          float pudar = pudarKulit(vTepi, vLuar, vN, vPosV, lengkung);
          gl_FragColor = vec4(normalize(vN) * .5 + .5, pudar < .97 ? .5 : 1.);
        }`,
    });
    return k;
  })();
  const lapisKulit = new THREE.Scene();
  lapisKulit.add(kulit);
  lapisKulit.visible = false;
  scene.userData.awan = lapisKulit;
  const halo = new THREE.Mesh(
    bola(R_BUMI * 1.06, 64, 48),
    new THREE.ShaderMaterial({
      uniforms: seragamHalo,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        uniform vec3 matahari;
        varying vec3 n, m;
        void main() {
          n = normalize(normalMatrix * normal);
          m = normalize((viewMatrix * vec4(matahari, 0.)).xyz);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      // fajar: tepi yang searah matahari di layar, hanya saat matahari di belakang bumi
      fragmentShader: `
        varying vec3 n, m;
        void main() {
          float f = pow(clamp(0.6 - n.z, 0., 1.), 3.);
          float searah = max(0., dot(normalize(n.xy + 1e-5), normalize(m.xy + 1e-5)));
          float fajar = pow(searah, 5.) * smoothstep(0., -0.6, m.z);
          vec3 c = mix(vec3(0.55, 0.68, 0.95), vec3(1., 0.66, 0.36), fajar);
          gl_FragColor = vec4(c, min(1., f * (1.0 + 1.2 * fajar)));
        }`,
    }),
  );
  // Langit di jarak tak hingga: semua bendanya digambar dengan arah saja (posisi kamera tidak dipakai) di bidang jauh,
  // jadi tidak ada paralaks walau kamera berpindah, dan bumi menutupinya lewat depth. Grup ini diputar oleh tarikan.
  const langit = new THREE.Group();
  langit.name = "langit";
  // redup: langit masuk selama serah terima peta ke globe (0 siang, 1 angkasa); matahari: arah matahari di bola langit
  const seragamLangit = { redup: { value: 1 }, matahari: { value: new THREE.Vector3(...LANGIT.matahari) } };
  const vertLangit = `
    vec4 diLangit(vec3 arah) {
      vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * mat3(modelMatrix) * arah, 1.);
      return vec4(p.xy, p.w * .9999, p.w);
    }`;
  const acak = (i, k) => {
    const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  // ukuran titik dalam piksel CSS, seperti PointsMaterial (three mengalikannya dengan rasio piksel)
  const rasioPiksel = typeof window === "undefined" ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
  const titikLangit = (arah, terang, ukuran, warna) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(arah), 3));
    g.setAttribute("terang", new THREE.BufferAttribute(new Float32Array(terang), 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { ukuran: { value: ukuran * rasioPiksel }, warna: { value: new THREE.Color(warna) }, redup: seragamLangit.redup },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: vertLangit + `
        uniform float ukuran;
        attribute float terang;
        varying float vT;
        void main() { vT = terang; gl_PointSize = ukuran * (0.6 + 0.4 * terang); gl_Position = diLangit(position); }`,
      fragmentShader: `
        uniform vec3 warna;
        uniform float redup;
        varying float vT;
        void main() { if (length(gl_PointCoord - .5) > .5) discard; gl_FragColor = vec4(warna * vT * redup, 1.); }`,
    });
    const t = new THREE.Points(g, m);
    t.frustumCulled = false;
    return t;
  };
  // 900 bintang tetap (acak deterministik) dengan terang berbeda.
  {
    const arah = [];
    const terang = [];
    for (let i = 0; i < 900; i++) {
      const z = 2 * acak(i, 1) - 1;
      const th = i * 2.399963;
      const r = Math.sqrt(1 - z * z);
      arah.push(Math.cos(th) * r, z, Math.sin(th) * r);
      terang.push(0.35 + 0.65 * Math.pow(acak(i, 2), 3));
    }
    const b = titikLangit(arah, terang, 2.4, 0xfff1d6);
    b.name = "bintang";
    langit.add(b);
  }
  // Bima Sakti: 2.600 bintang redup berkumpul di sekitar bidang galaksi, lebih rapat ke arah pusatnya (di belakang
  // bumi dari kamera desktop, jadi pitanya membelah bingkai).
  {
    const kutub = new THREE.Vector3(...LANGIT.kutubGalaksi);
    const u = new THREE.Vector3(...LANGIT.pusatGalaksi);
    const w = new THREE.Vector3().crossVectors(kutub, u);
    const arah = [];
    const terang = [];
    const v = new THREE.Vector3();
    for (let i = 0; i < (hp ? 1600 : 2600); i++) {
      // sudut sepanjang pita, lebih rapat di dekat pusat galaksi (sudut 0)
      const a = (acak(i, 3) - 0.5) * 2 * Math.PI * Math.pow(acak(i, 4), 0.6);
      // tebal pita: jumlah tiga acak mendekati sebaran normal
      const lebar = ((acak(i, 5) + acak(i, 6) + acak(i, 7) - 1.5) / 1.5) * (0.16 + 0.1 * Math.cos(a));
      v.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)).multiplyScalar(Math.cos(lebar)).addScaledVector(kutub, Math.sin(lebar));
      arah.push(v.x, v.y, v.z);
      terang.push(0.3 + 0.45 * acak(i, 8));
    }
    const b = titikLangit(arah, terang, 2, 0xd6dcff);
    b.name = "bima-sakti";
    langit.add(b);
  }
  // Matahari (silau dan cakram) dan Bulan (sabit, sisi terang menghadap matahari) di satu kubah.
  const kubah = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1, 5),
    new THREE.ShaderMaterial({
      uniforms: {
        matahari: seragamLangit.matahari,
        redup: seragamLangit.redup,
        bulan: { value: new THREE.Vector3(...LANGIT.bulan) },
        jariBulan: { value: LANGIT.jariBulan },
        kutub: { value: new THREE.Vector3(...LANGIT.kutubGalaksi) },
        pusat: { value: new THREE.Vector3(...LANGIT.pusatGalaksi) },
      },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: vertLangit + `
        varying vec3 vD;
        void main() { vD = position; gl_Position = diLangit(position); }`,
      // cakram matahari 0,27 derajat dan silau kecil di sekitarnya; tanpa pendar lebar, yang menyaput seluruh
      // langit jadi kelabu
      // Bima Sakti: rona pita yang sangat tipis di bawah bintang-bintangnya
      // pita lebih terang ke arah pusat galaksi
      // Bulan: bola yang diterangi matahari, batas terang dan gelap tegas seperti toon, sisi gelap kena cahaya bumi.
      // Bulan yang tampak di bingkai hampir searah matahari, jadi sabit aslinya setipis rambut; cahayanya
      // dicondongkan ke samping (33 derajat dari arah pandang ke Bulan) supaya sabitnya terbaca, sama seperti
      // ukurannya yang dibesarkan
      fragmentShader: `
        uniform vec3 matahari, bulan, kutub, pusat;
        uniform float jariBulan, redup;
        varying vec3 vD;
        void main() {
          vec3 d = normalize(vD);
          float a = acos(clamp(dot(d, matahari), -1., 1.));
          vec3 c = vec3(1., .97, .9) * (1. - smoothstep(.0045, .006, a));
          c += vec3(1., .82, .55) * (exp(-a * 70.) * .75 + exp(-a * 18.) * .07);
          float g = dot(d, kutub);
          c += vec3(.33, .36, .55) * exp(-g * g / .02) * (.05 + .07 * max(0., dot(d, pusat)));
          vec3 samping = normalize(matahari - bulan * dot(matahari, bulan));
          vec3 cahayaBulan = normalize(samping * .55 + bulan * .83);
          float b = acos(clamp(dot(d, bulan), -1., 1.));
          if (b < jariBulan) {
            vec3 x = normalize(cross(bulan, vec3(0., 1., 0.)));
            vec3 y = cross(x, bulan);
            vec2 q = vec2(dot(d, x), dot(d, y)) / sin(jariBulan);
            vec3 n = q.x * x + q.y * y - sqrt(max(0., 1. - dot(q, q))) * bulan;
            float terang = smoothstep(-.04, .04, dot(n, cahayaBulan));
            float tepi = 1. - smoothstep(jariBulan * .94, jariBulan, b);
            c += mix(vec3(.04, .045, .075), vec3(1., .96, .86), terang) * tepi;
          }
          gl_FragColor = vec4(c * redup, 1.);
        }`,
    }),
  );
  kubah.name = "matahari-bulan";
  kubah.frustumCulled = false;
  langit.add(kubah);

  // Jakarta dan satu cabang, lanjutan dari peta.
  const merah = new THREE.MeshBasicMaterial({ color: JARINGAN.malam });
  const jkt = keBola(...KOTA_PETA.jakarta);
  const sby = keBola(...KOTA_PETA[RUTE_PETA[1]]);
  const jakarta = new THREE.Mesh(bola(TITIK_BOLA.jakarta, 12, 10), merah);
  jakarta.position.set(...jkt);
  jakarta.name = "jakarta";
  const cabang = new THREE.Mesh(bola(TITIK_BOLA.cabang, 10, 8), merah);
  cabang.position.set(...sby);
  const tengah = v3(jkt).add(v3(sby)).multiplyScalar(0.5);
  tengah.setLength(R_BUMI + v3(jkt).distanceTo(v3(sby)) * 0.35);
  const busur = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(v3(jkt), tengah, v3(sby)), 24, 0.15, 6), merah);

  // Lingkaran orbit: satu mesh gabungan berwarna per titik, tembus pandang, tanpa garis tinta. Cincin klien ikut
  // berputar bersama dunia, begitu juga cincin stasiun dan stasiunnya (lihat di bawah).
  const MIRING_Z = 0.25;
  const putar = (miring) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(miring, 0, MIRING_Z));
  const cincin = (r, miring, warna) => {
    const g = new THREE.TorusGeometry(r, 0.15, 6, 220).toNonIndexed();
    g.rotateX(Math.PI / 2).applyMatrix4(putar(miring));
    const w = new THREE.Color(warna);
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).map((_, i) => [w.r, w.g, w.b][i % 3]), 3));
    g.deleteAttribute("uv");
    return g;
  };
  const bahanCincin = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false });
  const gCincin = ORBIT_KLIEN.map((o) => cincin(o.r, o.miring, o.warna));
  const lingkar = new THREE.Mesh(mergeGeometries(gCincin), bahanCincin());
  gCincin.forEach((g) => g.dispose());
  const lingkarStasiun = new THREE.Mesh(cincin(ORBIT_STASIUN.r, ORBIT_STASIUN.miring, MERAH), bahanCincin());

  // Satelit klien: tiga varian model low-poly (satelit.js), satu InstancedMesh per varian. Warna kelompok hanya jatuh
  // pada bagian penanda (atribut aMarka), sisanya foil emas, panel biru, dan logam tetap.
  const geometriBagian = (b) => {
    let g;
    if (b.bentuk === "kotak") g = new THREE.BoxGeometry(...b.ukuran);
    else if (b.bentuk === "bola") g = new THREE.SphereGeometry(b.ukuran[0], 10, 7);
    else {
      g = b.bentuk === "kerucut" ? new THREE.CylinderGeometry(b.ukuran[0], b.ukuran[1], b.ukuran[2], 10) : new THREE.CylinderGeometry(b.ukuran[0], b.ukuran[0], b.ukuran[1], 10);
      if (b.sumbu === "x") g.rotateZ(-Math.PI / 2);
      else if (b.sumbu === "z") g.rotateX(Math.PI / 2);
      else if (b.sumbu === "-z") g.rotateX(-Math.PI / 2);
    }
    g = g.index ? g.toNonIndexed() : g;
    g.translate(...b.pos);
    g.deleteAttribute("uv");
    const w = new THREE.Color(b.warna);
    const n = g.attributes.position.count;
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [w.r, w.g, w.b][i % 3]), 3));
    g.setAttribute("aMarka", new THREE.BufferAttribute(new Float32Array(n).fill(b.marka ? 1 : 0), 1));
    return g;
  };
  const bahanSatelit = toon({ vertexColors: true });
  bahanSatelit.onBeforeCompile = (sh) => {
    sh.vertexShader = tambalVertex(sh.vertexShader, THREE.ShaderChunk.color_vertex);
  };
  const slotSatelit = [];
  const jumlahVarian = Object.fromEntries(VARIAN.map((v) => [v, 0]));
  ORBIT_KLIEN.forEach((o) => o.klien.forEach((_, i) => slotSatelit.push({ o, i, v: varianSatelit(i), slot: jumlahVarian[varianSatelit(i)]++ })));
  const satelit = Object.fromEntries(
    VARIAN.map((v) => {
      const gb = BAGIAN[v].map(geometriBagian);
      const mesh = new THREE.InstancedMesh(mergeGeometries(gb), bahanSatelit, jumlahVarian[v]);
      gb.forEach((g) => g.dispose());
      mesh.name = "satelit-" + v;
      // Satelit bergerak tiap bingkai; batas bola instanced tidak dihitung ulang.
      mesh.frustumCulled = false;
      return [v, mesh];
    }),
  );
  for (const x of slotSatelit) satelit[x.v].setColorAt(x.slot, new THREE.Color(x.o.warna));

  // Stasiun: dua modul silinder, node bola, cincin merah, empat panel; satu mesh gabungan.
  const bagian = [];
  const warnai = (g, warna) => {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute("uv");
    const w = new THREE.Color(warna);
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).map((_, i) => [w.r, w.g, w.b][i % 3]), 3));
    bagian.push(g);
  };
  for (const x of [-5.2, 5.2]) warnai(new THREE.CylinderGeometry(2.15, 2.15, 7, 24).rotateZ(Math.PI / 2).translate(x, 0, 0), 0xeae6dc);
  warnai(new THREE.TorusGeometry(2.2, 0.2, 6, 32).rotateY(Math.PI / 2).translate(-5.2, 0, 0), MERAH);
  warnai(new THREE.SphereGeometry(2.4, 20, 14), 0xd9d2c6);
  warnai(new THREE.CylinderGeometry(0.14, 0.14, 26, 8).rotateZ(Math.PI / 2).translate(0, 0, -2.6), ABU);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) warnai(new THREE.BoxGeometry(4.2, 0.1, 2.4).translate(sx * 10.5, 0, -2.6 + sy * 1.4), 0x4b5f9e);
  // Jendela modul lab A di sisi yang menjauhi bumi (F6): kusen dan kaca gelap yang memenuhi
  // layar di ujung zoom-satelit.
  {
    const [jx, jy, jz] = JENDELA_STASIUN.lokal;
    warnai(new THREE.TorusGeometry(JENDELA_STASIUN.r + 0.03, 0.07, 8, 32).translate(jx, jy, jz), 0x4b4a5c);
    warnai(new THREE.CircleGeometry(JENDELA_STASIUN.r + 0.01, 32).translate(jx, jy, jz + 0.012), 0x1c2440);
  }
  // Bagian luar (ADR 0042): blok server bersirip radiator, lengan robot dan modul baru setengah jadi.
  const bentukLuar = (p) => {
    const [a, b2] = p.ukuran;
    let g;
    if (p.bentuk === "kotak") g = new THREE.BoxGeometry(...p.ukuran);
    else if (p.bentuk === "bola") g = new THREE.SphereGeometry(a, 12, 8);
    else if (p.bentuk === "cincin") g = new THREE.TorusGeometry(a, b2, 6, 28).rotateY(Math.PI / 2);
    else {
      g = new THREE.CylinderGeometry(a, a, b2, 10);
      if (p.sumbu === "x") g.rotateZ(Math.PI / 2);
      else if (p.sumbu === "z") g.rotateX(Math.PI / 2);
    }
    return g.translate(...p.pos);
  };
  for (const p of susunLuar()) warnai(bentukLuar(p), p.warna);
  // Cahaya orbit untuk stasiun dan krunya (bahan yang sama): sisi yang menghadap matahari hangat, sisi teduh biru,
  // tepinya berpendar.
  const bahanOrbit = toon({ vertexColors: true });
  bahanOrbit.customProgramCacheKey = () => "cahaya-orbit";
  bahanOrbit.onBeforeCompile = (sh) => {
    sh.uniforms.matahari = seragamHalo.matahari;
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 matahari;")
      .replace(
        "#include <opaque_fragment>",
        `{
          float terang = smoothstep(-0.5, 0.6, dot(normal, normalize((viewMatrix * vec4(matahari, 0.)).xyz)));
          outgoingLight *= mix(vec3(0.66, 0.74, 1.08), vec3(1.22, 1.04, 0.84), terang);
          float tepi = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.2);
          outgoingLight += mix(vec3(0.16, 0.26, 0.55), vec3(0.75, 0.46, 0.22), terang) * tepi;
        }
        #include <opaque_fragment>`,
      );
  };
  const stasiun = new THREE.Mesh(mergeGeometries(bagian), bahanOrbit);
  bagian.forEach((g) => g.dispose());
  stasiun.name = "stasiun";
  stasiun.scale.setScalar(SKALA_STASIUN);
  // Astronaut dan robot servis: anak stasiun, jadi ikut sikap dan skalanya; digerakkan di atur().
  const gerakan = Object.fromEntries(
    [["astronaut", ASTRONAUT], ["robot", ROBOT_SERVIS]].map(([nama, daftar]) => {
      bagian.length = 0;
      for (const p of daftar) warnai(bentukLuar(p), p.warna);
      const m = new THREE.Mesh(mergeGeometries(bagian), stasiun.material);
      bagian.forEach((g) => g.dispose());
      m.name = nama;
      stasiun.add(m);
      return [nama, m];
    }),
  );

  // Jaringan kota dunia: 14 hub dengan busur utama, ratusan kota kecil di sekitarnya, garis putus-putus yang mengalir,
  // paket cahaya tipis yang cepat, dan kota yang berdenyut saat paket tiba (ADR 0030 dan 0031). Garis setinggi-tingginya
  // 3 satuan di atas permukaan, di bawah orbit stasiun, jadi tidak pernah bersilangan dengan garis orbit.
  const kutub = new THREE.Group();
  // Kota-kota yang sudah tersambung di peta tetap merah di globe.
  const gKota = SUSUNAN_RUTE.slice(1).map((r) => bola(TITIK_BOLA.cabang, 8, 6).translate(...keBola(...KOTA_PETA[r.ke])));
  const kotaMerah = new THREE.Mesh(mergeGeometries(gKota), merah);
  gKota.forEach((x) => x.dispose());
  kutub.add(jakarta, cabang, busur, kotaMerah);
  const R_JAR = R_BUMI + 0.35;
  const urutHub = new Map(Object.keys(KOTA_DUNIA).map((k, i) => [k, i]));
  const ll = (n) => [SIMPUL[n].lon, SIMPUL[n].lat];
  const kendaliUtama = BUSUR.map((b) => kendaliAntara(KOTA_DUNIA[b.dari], KOTA_DUNIA[b.ke], R_JAR));
  const kendaliCabang = CABANG.map((c) => kendaliAntara(ll(c.dari), ll(c.ke), R_JAR));
  const pos = [];
  const jarakGaris = [];
  const kecepatanGaris = [];
  const alfaGarisA = [];
  const warnaGaris = [];
  const tambahGaris = (k, segmen, warna, laju, alfa) => {
    const w = new THREE.Color(warna);
    let jarak = 0;
    let lalu = titikBusur(k, 0);
    for (let j = 1; j <= segmen; j++) {
      const q = titikBusur(k, j / segmen);
      const d = Math.hypot(q[0] - lalu[0], q[1] - lalu[1], q[2] - lalu[2]);
      pos.push(...lalu, ...q);
      jarakGaris.push(jarak, jarak + d);
      kecepatanGaris.push(laju, laju);
      alfaGarisA.push(alfa, alfa);
      warnaGaris.push(w.r, w.g, w.b, w.r, w.g, w.b);
      jarak += d;
      lalu = q;
    }
  };
  BUSUR.forEach((b, i) => tambahGaris(kendaliUtama[i], 48, warnaBusur(i), 1 / b.periode, 0.7));
  CABANG.forEach((c, i) => tambahGaris(kendaliCabang[i], Math.min(24, Math.max(4, Math.ceil(kendaliCabang[i].jarak / 7))), warnaBusur(c.hub), 1 / c.periode, alfaGaris(c.jarakHub)));
  const gGaris = new THREE.BufferGeometry();
  gGaris.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  gGaris.setAttribute("aJarak", new THREE.Float32BufferAttribute(jarakGaris, 1));
  gGaris.setAttribute("aLaju", new THREE.Float32BufferAttribute(kecepatanGaris, 1));
  gGaris.setAttribute("aAlfa", new THREE.Float32BufferAttribute(alfaGarisA, 1));
  gGaris.setAttribute("color", new THREE.Float32BufferAttribute(warnaGaris, 3));
  const bahanGaris = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    uniforms: { uT: { value: 0 }, uAlfa: { value: 0 } },
    vertexShader: "attribute float aJarak; attribute float aLaju; attribute float aAlfa; varying float vJ; varying float vL; varying float vA; varying vec3 vW; void main(){ vJ = aJarak; vL = aLaju; vA = aAlfa; vW = color; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "uniform float uT; uniform float uAlfa; varying float vJ; varying float vL; varying float vA; varying vec3 vW; void main(){ float d = fract(vJ/9. - uT*vL*0.9); if (d > 0.42) discard; gl_FragColor = vec4(vW, uAlfa*vA*(0.3 + 0.7*(1.-d/0.42))); }",
  });
  const garis = new THREE.LineSegments(gGaris, bahanGaris);
  garis.frustumCulled = false;
  garis.name = "jaringan-garis";
  // Paket cahaya: jumlahnya dibatasi (HP lebih sedikit), searah dari kota besar ke kota kecil, satu InstancedMesh.
  const daftarPaket = pilihPaket(hp ? 56 : 100);
  const busurPaket = (p) => (p.tipe === "utama" ? BUSUR[p.indeks] : CABANG[p.indeks]);
  const kendaliPaket = daftarPaket.map((p) => (p.tipe === "utama" ? kendaliUtama[p.indeks] : kendaliCabang[p.indeks]));
  const tujuanPaket = daftarPaket.map((p) => (p.tipe === "utama" ? urutHub.get(p.balik ? BUSUR[p.indeks].dari : BUSUR[p.indeks].ke) : CABANG[p.indeks].ke));
  const paket = new THREE.InstancedMesh(bola(0.5, 6, 4), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), daftarPaket.length);
  daftarPaket.forEach((p, n) => paket.setColorAt(n, new THREE.Color(warnaBusur(p.tipe === "utama" ? p.indeks : CABANG[p.indeks].hub))));
  paket.frustumCulled = false;
  paket.name = "jaringan-paket";
  // Titik kota: hub sebesar 1, kota kecil mengecil bersama jarak ke hubnya.
  const titikKota = new THREE.InstancedMesh(bola(1, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), SIMPUL.length);
  const radTitik = SIMPUL.map((_, n) => 0.6 * (n < JUMLAH_HUB ? 1 : ukuranTitik(CABANG[n - JUMLAH_HUB].jarakHub)));
  SIMPUL.forEach((_, n) => titikKota.setColorAt(n, n < JUMLAH_HUB ? new THREE.Color(0xfff1d6) : new THREE.Color(warnaBusur(CABANG[n - JUMLAH_HUB].hub)).lerp(new THREE.Color(0xffffff), 0.4)));
  titikKota.frustumCulled = false;
  titikKota.name = "jaringan-kota";
  const posKota = SIMPUL.map((_, n) => v3(keBola(SIMPUL[n].lon, SIMPUL[n].lat, R_BUMI + 0.5)));
  const denyutKota = new Float32Array(SIMPUL.length);
  kutub.add(garis, paket, titikKota);

  // Semua yang menempel di bumi dan yang mengorbitnya satu objek: bumi, jaringan, cincin orbit, dan satelit klien
  // berputar bersama oleh putaran otomatis dan tarikan pengguna, sementara satelit tetap berjalan di orbitnya
  // (posisi relatif terhadap bumi). Stasiun modul lab dan lintasan merahnya ikut: dulu keduanya di bingkai dunia
  // sehingga tertinggal saat bumi ditarik. Kamera zoom-satelit memakai rangkaDunia() di bawah, yaitu rangkaStasiun()
  // yang sudah diputar bersama grup ini.
  const dunia = new THREE.Group();
  dunia.name = "dunia";
  dunia.add(bumi, kutub, lingkar, lingkarStasiun, stasiun, ...Object.values(satelit));
  scene.add(dunia, halo, langit);
  // Garis, paket, dan titik kota tanpa tepi tinta: tepi dihitung dari lapisan normal, dan garis tipis tanpa normal
  // akan terlihat sebagai garis hitam.
  tanpaTepi.push(halo, ...langit.children, lingkar, lingkarStasiun, garis, paket, titikKota);

  const m = new THREE.Matrix4();
  const nolRot = new THREE.Quaternion();
  const putaran = { sudut: 0, kecepatan: 0, miring: 0, vSudut: 0, seret: false, langit: 0 };
  const sumbuMiring = v3(SUMBU_MIRING);
  const sumbuY = new THREE.Vector3(0, 1, 0);
  const qMiring = new THREE.Quaternion();
  const qSudut = new THREE.Quaternion();
  const vx = new THREE.Vector3();
  const vy = new THREE.Vector3();
  const vz = new THREE.Vector3();
  let tLalu = null;
  let alfa = 0;
  const skalaKota = new THREE.Vector3();
  const posTmp = new THREE.Vector3();
  const uLalu = new Float32Array(daftarPaket.length);
  /** t = jam globe (detik, beku saat dijeda atau di modul lab); jar = { jaringan, putar, tetap, dtNyata } dari adegan. */
  const qArah = new THREE.Quaternion();
  const qArahKini = new THREE.Quaternion();
  // Matahari serah terima: tengah hari di atas Jakarta (peta siang), lalu ke arah babak penutup di belakang bumi.
  const arahSiang = v3(keBola(...KOTA_PETA.jakarta)).normalize();
  const arahMalam = v3(LANGIT.matahari).normalize();
  const qMatahari = new THREE.Quaternion();
  const qMataharKini = new THREE.Quaternion();
  const warnaSiang = new THREE.Color(LATAR_PETA);
  const warnaLangit = new THREE.Color(0x9fbde6);
  const warnaAngkasa = new THREE.Color(LATAR_GLOBE);
  const bahanLingkar = [lingkar.material, lingkarStasiun.material];
  const qNol = new THREE.Quaternion();
  const atur = (t, jar = { jaringan: false, putar: false, tetap: false }) => {
    const dt = tLalu == null ? 0 : Math.min(0.1, Math.max(0, t - tLalu));
    tLalu = t;
    langkahBumi(putaran, dtBumi(dt, jar.dtNyata ?? 0, jar.putar || jar.tetap), jar.putar, jar.tetap);
    // kemiringan oleh pengguna mengelilingi sumbu kanan kamera, lalu putaran mengelilingi sumbu bumi sendiri
    dunia.quaternion.copy(qMiring.setFromAxisAngle(sumbuMiring, putaran.miring)).multiply(qSudut.setFromAxisAngle(sumbuY, putaran.sudut));
    // Zoom ke modul lab: bumi berputar membawa stasiun ke arah kamera (arahkanStasiun), sebesar jar.arah (0 sampai 1).
    if (jar.arah > 0) dunia.quaternion.premultiply(qArahKini.slerpQuaternions(qNol, qArah, jar.arah));
    // Menarik bumi = kamera mengorbit (seperti CesiumJS dan globe.gl), jadi bola langit ikut berputar sebesar
    // tarikan dan kemiringannya; putaran otomatis adalah rotasi bumi sendiri, langit tetap.
    langit.quaternion.copy(qMiring).multiply(qSudut.setFromAxisAngle(sumbuY, putaran.langit));
    // Serah terima peta ke globe (jar.serah, naskah.js serahGlobePada): kulit peta melengkung lalu memudar, latar
    // siang berganti angkasa dan langit masuk, cincin dan satelit tumbuh, dan matahari bergeser dari atas Jakarta ke
    // belakang bumi (malam turun). Di luar serah terima semuanya di nilai akhir.
    const S = jar.serah ?? AKHIR_SERAH;
    lapisKulit.visible = S.kulit > 0.001;
    if (lapisKulit.visible) {
      const B = bidangSinggung(S.lihat[0], S.lihat[2]);
      seragamKulit.sL.value.set(...B.L);
      seragamKulit.sE.value.set(...B.E);
      seragamKulit.sN.value.set(...B.N);
      seragamKulit.sS.value = B.s;
      seragamKulit.sLihat.value.set(S.lihat[0], S.lihat[2]);
      seragamKulit.lengkung.value = S.lengkung;
      seragamKulit.alfa.value = S.kulit;
    }
    // siang ke angkasa lewat biru langit: campuran langsung krem dan biru malam jadi kelabu keruh di tengah
    if (S.langit < 0.5) scene.background.copy(warnaSiang).lerp(warnaLangit, S.langit * 2);
    else scene.background.copy(warnaLangit).lerp(warnaAngkasa, S.langit * 2 - 1);
    seragamLangit.redup.value = S.langit;
    langit.visible = S.langit > 0.001;
    bahanLingkar.forEach((b) => (b.opacity = 0.55 * S.langit));
    stasiun.scale.setScalar(SKALA_STASIUN * Math.max(1e-3, S.langit));
    qMatahari.setFromUnitVectors(arahSiang, arahMalam);
    qMataharKini.slerpQuaternions(qNol, qMatahari, S.malam);
    seragamLangit.matahari.value.copy(arahSiang).applyQuaternion(qMataharKini);
    seragamHalo.matahari.value.copy(seragamLangit.matahari.value).applyQuaternion(langit.quaternion);
    // Jaringan memudar masuk sesudah kamera diam di babak penutup, dan keluar saat kamera pergi.
    // jam beku (dijeda, gerak dikurangi, modul lab): langsung ke nilai tujuan, tanpa menunggu waktu berjalan.
    const tujuanAlfa = jar.jaringan ? 1 : 0;
    alfa = dt === 0 ? tujuanAlfa : alfa + (tujuanAlfa - alfa) * Math.min(1, dt * 4);
    garis.visible = paket.visible = titikKota.visible = alfa > 0.01;
    bahanGaris.uniforms.uT.value = t;
    bahanGaris.uniforms.uAlfa.value = alfa * 0.8;
    paket.material.opacity = alfa * 0.9;
    titikKota.material.opacity = alfa * 0.9;
    if (alfa > 0.01) {
      daftarPaket.forEach((p, n) => {
        const u = kemajuanPaket(busurPaket(p), t, p.balik);
        // paket yang baru tiba menyalakan kota tujuannya
        if (uLalu[n] > 0.9 && u < 0.1) denyutKota[tujuanPaket[n]] = 1;
        uLalu[n] = u;
        const [x, y, z] = titikBusur(kendaliPaket[n], u);
        m.compose(posTmp.set(x, y, z), nolRot, skalaKota.set(1, 1, 1));
        paket.setMatrixAt(n, m);
      });
      paket.instanceMatrix.needsUpdate = true;
      for (let n = 0; n < SIMPUL.length; n++) {
        denyutKota[n] = Math.max(0, denyutKota[n] - dt * 2.2);
        const k = radTitik[n] * (0.9 + denyutKota[n] * 1.1);
        skalaKota.set(k, k, k);
        m.compose(posKota[n], nolRot, skalaKota);
        titikKota.setMatrixAt(n, m);
      }
      titikKota.instanceMatrix.needsUpdate = true;
    }
    // satelit klien: sikap LVLH seperti stasiun (peta.js rangkaSatelit), piring dan laras sensor ke bumi
    // Satelit nyata 2 sampai 100 m, jadi modelnya dilebih-lebihkan. Ukurannya mengikuti jarak kamera (adegan.js
    // skalaSatelit): seukuran di layar saat bumi di-zoom, jadi dari dekat satelit tampak kecil terhadap bumi.
    const k = (jar.skalaSatelit ?? 1) * Math.max(1e-3, S.langit);
    for (const x of slotSatelit) {
      const R = rangkaSatelit(x.o, x.i, t);
      m.makeBasis(vx.set(...R.x).multiplyScalar(k), vy.set(...R.y).multiplyScalar(k), vz.set(...R.z).multiplyScalar(k)).setPosition(...R.pusat);
      satelit[x.v].setMatrixAt(x.slot, m);
    }
    for (const v of VARIAN) satelit[v].instanceMatrix.needsUpdate = true;
    // sikap LVLH (peta.js rangkaStasiun): sisi jendela selalu menjauhi bumi
    const R = rangkaStasiun(t);
    stasiun.position.set(...R.pusat);
    stasiun.quaternion.setFromRotationMatrix(m.makeBasis(v3(R.x), v3(R.y), v3(R.z)));
    for (const [nama, g] of Object.entries(gerakLuar(t))) {
      gerakan[nama].position.set(...g.pos);
      gerakan[nama].rotation.set(0, 0, g.putar);
    }
  };
  atur(0);
  // Pegangan tarikan pengguna (adegan.js meneruskan gerakan penunjuk dari seret.js, sudah dalam radian).
  const seret = {
    mulai: () => seretMulai(putaran),
    geser: (dSudut, dMiring, dt) => seretGeser(putaran, dSudut, dMiring, dt),
    lepas: (diam) => seretLepas(putaran, diam),
    aktif: () => putaran.seret,
  };
  // Rangka stasiun di bingkai adegan (sesudah putaran dan kemiringan grup dunia) untuk kamera zoom-satelit.
  const rangkaDunia = (t, q = dunia.quaternion) => {
    const R = rangkaStasiun(t);
    const putarV = (v) => v3(v).applyQuaternion(q).toArray();
    return { ...R, pusat: putarV(R.pusat), x: putarV(R.x), y: putarV(R.y), z: putarV(R.z) };
  };
  // Zoom ke modul lab dimulai di babak penutup, sementara stasiun bisa ada di sisi bumi yang jauh. Daripada kamera
  // memutari setengah bumi (matahari dan Bulan ikut menyapu layar), bumi diputar membawa stasiun ke arah kamera, lalu
  // kamera menukik lurus. qArah dihitung sekali saat jam globe dibekukan; kembalian = rangka stasiun sesudah putaran
  // itu, untuk jalur kamera (naskah.js poseZoom).
  const arahkanStasiun = (t, arahKamera) => {
    const p = v3(rangkaDunia(t).pusat).normalize();
    qArah.setFromUnitVectors(p, v3(arahKamera).normalize());
    return rangkaDunia(t, qArahKini.copy(qArah).multiply(dunia.quaternion));
  };
  return { scene, janji, atur, seret, rangkaDunia, arahkanStasiun, info: () => ({ ...putaran, satelit: slotSatelit.length, paket: daftarPaket.length, kota: SIMPUL.length }) };
}
