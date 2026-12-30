// Dunia 3D cerita v5, fase F2: lantai kantor toon bergaris tinta (ADR 0019, 0020, 0023). Data
// lantai dari lantai.js; di sini diubah jadi segelintir mesh gabungan (satu per jenis bahan), jadi
// draw call tidak ikut naik dengan jumlah benda. Garis tinta image-space seperti previs: pass
// normal + depth, pass warna ke target MSAA, lalu quad tepi (docs/look-dev/cerita-v5.md).
// Kamera berpindah antaranchor lewat jalur bertipe berwaktu (F3: ikut nota, whip, layar, orbit,
// pilar, crane; F4: keluar jendela ke atas kota; poseAntara di naskah.js) dan mendorong pelan
// selama babak dibaca. Kota (kota3d.js) tampak sejak babak kebiasaan, saat jendelanya masuk
// bingkai. F5: peta Nusantara dan globe malam jadi adegan sendiri (peta3d.js) dengan satuan lokal,
// near/far, dan latarnya sendiri; serah terima antartahap menyilangkan dua adegan lewat satu
// render target. Gambar hanya saat ada yang berubah; di babak ramai lalu lintas bergerak terus,
// di babak penutup satelit mengorbit. F6: modul lab satelit jadi tahap keempat (lab3d.js); zoom
// dari globe ke jendela modul dengan jam globe dibekukan, gulir menggerakkan kamera di rel lorong,
// daftar proyek HTML menyalakan loker dan membukanya (setNyala, buka, tutup).
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { susunLantai, susunPemandu, susun, notaTerbang, LANTAI, zonaDetail, kotakBayang, GEDUNG, LAYAR_TV, gedungBabak, keDuniaGedung } from "./lantai.js";
import { gambarAtlas, uvWilayah } from "./layar.js";
import { buatBurung } from "./burung.js";
import { ANCHOR_V5, poseAnchor, durasiAntara, poseDalam, poseAntara, lintasTahap, poseBlend, GESER, rencanaPindah, jalurAnchor, durasiRuas, skalaTekanan, RUAS_MIN, naikPose, lajuPindah } from "./naskah.js";
import { buatLab, bangunLabBertahap } from "./lab3d.js";
import { buatRel, poseRel, poseLoker, tahapBuka, BUKA, TARIK, susunLab } from "./lab.js";
import { rangkaStasiun, ZOOM_GLOBE } from "./peta.js";
import { radPerPiksel } from "./jaringan.js";
import { buatKota, buatKotaBertahap } from "./kota3d.js";
import { nilaiSenja, SENJA } from "./kotaHidup.js";
import { SORE, kuatDekat, VERTEX_PENUH, FRAGMENT_AO } from "./senja.js";
import { buatPengaturMutu, tingkatMutu, perluGambarLagi } from "./mutu.js";
import { ATAP_KLIEN } from "./kota.js";
import { AWAN_TAMPAK } from "./awan.js";
import { buatPeta, buatGlobe, MERAH_PETA } from "./peta3d.js";
import { RAMP, RAMP_LAMA, LAYAR, BUTIR, buatGradientMap, tentukanKualitas, rentangLuntur, buatEfekGedung, hiasiTahap, pikselPerSatuan, selisihLangit } from "./dunia.js";

const LATAR = SORE.latar;
const TINTA = 0x2a2836;

// Pita: lajur pasangan titik tepi (koordinat dunia) jadi segi empat yang berbagi simpul antar ruas, tanpa sudut yang
// menjorok di belokan. Normal rata per segi empat, dibalik ke sisi `hadap` lajurnya. UV dalam meter: sepanjang lajur dan
// melintang (siapkan() membaginya dengan periode tekstur).
export function geometriPita(lajur) {
  const pos = [];
  const nor = [];
  const uv = [];
  const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
  const tengah = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
  for (const { titik, hadap } of lajur) {
    let panjang = 0;
    for (let i = 0; i + 1 < titik.length; i++) {
      const [a0, a1] = titik[i];
      const [b0, b1] = titik[i + 1];
      const [lebar, ds] = [Math.hypot(...sub(a1, a0)), Math.hypot(...sub(tengah(b0, b1), tengah(a0, a1)))];
      const [u, v] = [sub(a1, a0), sub(b0, a0)];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = Math.hypot(...n) || 1;
      n = n.map((q) => q / l);
      const balik = n[0] * hadap[0] + n[1] * hadap[1] + n[2] * hadap[2] < 0;
      if (balik) n = n.map((q) => -q);
      const [A0, A1, B0, B1] = [[a0, 0, panjang], [a1, lebar, panjang], [b0, 0, panjang + ds], [b1, lebar, panjang + ds]];
      // (A0, A1, B0) dan (A1, B1, B0) menghadap n; dibalik urutannya bila sisi depan yang diminta berlawanan
      for (const [p, vv, uu] of balik ? [A0, B0, A1, A1, B0, B1] : [A0, A1, B0, A1, B1, B0]) {
        pos.push(...p);
        nor.push(...n);
        uv.push(uu, vv);
      }
      panjang += ds;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

export function geometri(o) {
  const [a, b, c] = o.ukuran;
  switch (o.bentuk) {
    case "kotak":
      return o.bevel > 0 ? new RoundedBoxGeometry(a, b, c, 2, o.bevel) : new THREE.BoxGeometry(a, b, c);
    case "silinder":
      return new THREE.CylinderGeometry(a, a, b, a > 0.05 ? 24 : 12);
    case "bola":
      // kepala orang (0,11 m) cukup 14 x 10: dua puluh lebih kepala di lantai kantor
      return a > 0.12 ? new THREE.SphereGeometry(a, 20, 14) : a > 0.05 ? new THREE.SphereGeometry(a, 14, 10) : new THREE.SphereGeometry(a, 10, 8);
    case "ikosa":
      return new THREE.IcosahedronGeometry(a, 1);
    case "kapsul":
      // lengan dan kaki orang memakai segmen rendah: dua puluh lebih orang di lantai kantor
      return o.rendah ? new THREE.CapsuleGeometry(a, b, 3, 8) : new THREE.CapsuleGeometry(a, b, 4, 12);
    case "torus":
      // torus kecil (pegangan gelas, kunci) tidak butuh 32 segmen
      return a < 0.05 ? new THREE.TorusGeometry(a, b, 6, 14) : new THREE.TorusGeometry(a, b, 10, 32);
    case "bidang":
      return new THREE.PlaneGeometry(a, b);
    case "tabung":
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(o.titik.map((p) => new THREE.Vector3(...p))), 40, a, 6);
    case "pita":
      return geometriPita(o.lajur);
    default:
      throw new Error(`bentuk ${o.bentuk}`);
  }
}

// Tekstur berulang (bukan wilayah atlas): ubin karpet dan papan lantai kayu per meter, tiga tekstur lukis tangan
// (dinding dan atap "lukis", tanah "rumput", trotoar "batu") dengan periodenya sendiri dalam meter (scripts/tekstur-lukis.py).
// Benda berbentuk kotak yang memakainya dipetakan dari posisi dunia menurut sumbu normal terbesar (box projection),
// jadi dinding, atap, dan sisi lempeng tidak melar.
const PERIODE = { karpet: 1, papan: 1, lukis: 3, rumput: 2.5, batu: 3 };
const ULANG = new Set(Object.keys(PERIODE));
// ms: callback pemanas (isi, kota, peta, globe, lab) paling lambat dijalankan sesudah ini walau peramban tidak senggang
const BATAS_SENGGANG = 24;

// Ubin karpet 50 cm dipasang quarter-turn (tiap ubin diputar 90 derajat, Interface dan Forbo):
// garis serat halus yang arahnya berganti per ubin, nat tipis di tepi ubin. Abu-abu terang, karena
// warna zonanya datang dari warna titik (satu bahan untuk semua zona). Periode 1 m = 2 x 2 ubin.
// Tekstur lukis belum terunduh: abu-abu terang polos, warna benda datang dari warna titik.
export function gambarPolos(c) {
  const g = c.getContext("2d");
  g.fillStyle = "#ececec";
  g.fillRect(0, 0, c.width, c.height);
}

export function gambarKarpet(c) {
  const n = c.width;
  const g = c.getContext("2d");
  const u = n / 2;
  g.fillStyle = "#f4f4f4";
  g.fillRect(0, 0, n, n);
  for (let i = 0; i < 2; i++)
    for (let k = 0; k < 2; k++) {
      const [x0, y0] = [i * u, k * u];
      const tegak = (i + k) % 2 === 0;
      g.fillStyle = (i + k) % 2 ? "#ececec" : "#f7f7f7";
      g.fillRect(x0, y0, u, u);
      g.fillStyle = "#e2e2e2";
      for (let t = 3; t < u; t += 6) {
        if (tegak) g.fillRect(x0 + t, y0 + 2, 2, u - 4);
        else g.fillRect(x0 + 2, y0 + t, u - 4, 2);
      }
      g.fillStyle = "#d4d4d4";
      g.fillRect(x0, y0, u, 1.5);
      g.fillRect(x0, y0, 1.5, u);
    }
}
// Papan lantai kayu 1 m: enam bilah selebar 16,7 cm, sambungan ujung berselang, dua garis serat per bilah.
export function gambarPapan(c) {
  const n = c.width;
  const g = c.getContext("2d");
  const h = n / 6;
  for (let i = 0; i < 6; i++) {
    const y = i * h;
    g.fillStyle = ["#f6f6f6", "#efefef", "#f9f9f9", "#ebebeb", "#f3f3f3", "#f0f0f0"][i];
    g.fillRect(0, y, n, h);
    g.fillStyle = "#e0e0e0";
    for (const f of [0.3, 0.68]) g.fillRect(0, y + h * f, n, 1);
    g.fillStyle = "#cfcfcf";
    g.fillRect(0, y, n, 1.5);
    g.fillRect(((i * 0.37) % 1) * n, y, 1.5, h);
  }
}

// Satu geometri dunia per benda: matriks diterapkan, warna jadi atribut titik, UV bidang atlas
// dipetakan ke wilayahnya. Semua dijadikan non-indexed supaya bisa digabung.
function siapkan(o) {
  let g = geometri(o);
  if (g.index) g = g.toNonIndexed();
  g.applyMatrix4(new THREE.Matrix4().fromArray(o.m));
  const n = g.attributes.position.count;
  const w = new THREE.Color(o.warna);
  const warna = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) warna.set([w.r, w.g, w.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(warna, 3));
  if (ULANG.has(o.isi) && o.bentuk === "kotak") {
    const uv = g.attributes.uv, pos = g.attributes.position, nor = g.attributes.normal, per = PERIODE[o.isi];
    for (let i = 0; i < uv.count; i++) {
      const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)], [ax, ay, az] = [Math.abs(nor.getX(i)), Math.abs(nor.getY(i)), Math.abs(nor.getZ(i))];
      if (ay >= ax && ay >= az) uv.setXY(i, x / per, z / per);
      else if (ax >= az) uv.setXY(i, z / per, y / per);
      else uv.setXY(i, x / per, y / per);
    }
  } else if (ULANG.has(o.isi)) {
    // karpet, lantai kayu, tanah, trotoar: satu periode tekstur = PERIODE[isi] m, UV diskalakan menurut ukuran bidangnya
    const uv = g.attributes.uv, per = PERIODE[o.isi];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * o.ukuran[0]) / per, (uv.getY(i) * o.ukuran[1]) / per);
  } else if (o.isi) {
    const r = uvWilayah(o.isi);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, r.u0 + uv.getX(i) * r.du, r.v0 + uv.getY(i) * r.dv);
  }
  return g;
}

// `daftar` dan `kontak`: isi loker modul lab, urut seperti daftar HTML (ModulLab.jsx).
// Penanda merah serah terima kota ke peta: jari-jari dalam piksel CSS, warna titik Jakarta peta.
export const PENANDA_PX = 5;

export function buatDuniaV5(wadah, { kurangiGerak = false, bahasa = "id", uji = false, daftar = [], kontak = "", arsip = "", saatMasuk = () => {}, saatRantai = () => {} } = {}) {
  const hp = matchMedia("(pointer: coarse)").matches || innerWidth < 768;
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Bayangan lantai diam: dihitung sekali, bukan tiap bingkai.
  renderer.shadowMap.autoUpdate = false;
  // Preset HP (F7): HP kelas bawah (CPU atau memori 4 atau kurang) digambar di DPR 1.
  const hpLemah = hp && ((navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4);
  const rasio = Math.min(devicePixelRatio || 1, hpLemah ? 1 : hp ? 1.25 : 1.5);
  renderer.setPixelRatio(rasio);
  // Satu tombol untuk semua lapisan rasa (dunia.js, ADR 0034). ?kualitas=mati|hemat|penuh hanya dibaca
  // di mode uji, untuk membandingkan dengan dunia tanpa lapisan.
  const kualitas = tentukanKualitas({ hp, hpLemah, kurangiGerak, paksa: uji ? new URLSearchParams(location.search).get("kualitas") : null });
  const kanvas = renderer.domElement;
  wadah.appendChild(kanvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(LATAR);
  // Kabut ke warna latar: tepi kota dan cakrawala melebur ke kertas (previs kota).
  scene.fog = new THREE.Fog(LATAR, 900, 2800);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 200);

  // ---- Bahan ---------------------------------------------------------------------------------
  // Gradient map per adegan (3 sampai 5 tangga, NearestFilter); tombol kualitas mati memakai tiga tangga lama.
  const ramps = Object.fromEntries(Object.entries(RAMP).map(([nama, tingkat]) => [nama, buatGradientMap(!kualitas.gradasi ? RAMP_LAMA : nama === "gedung" ? SORE.ramp : tingkat)]));
  const ramp = ramps.gedung;
  const atlas = gambarAtlas(bahasa, hp ? 0.5 : 1);
  const tekstur = (c) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  // Lantai: kanvas bergaris dulu (tampil seketika), diganti tekstur lukis Flow (ADR 0041) begitu terunduh.
  // Berkasnya abu-abu terang, jadi warna zona dari warna titik tetap menang.
  const ulang = (gambar, berkas) => {
    const c = document.createElement("canvas");
    c.width = c.height = hp ? 128 : 256;
    gambar(c);
    const t = tekstur(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    new THREE.ImageLoader().load(`/assets/dunia/tek/${berkas}-${hp ? 256 : 512}.webp`, (img) => {
      // ukurannya beda dari kanvas: dispose() dulu, karena penyimpanan GPU-nya tetap seukuran yang lama
      t.dispose();
      t.image = img;
      t.needsUpdate = true;
    });
    return t;
  };
  const toon = (o = {}) => new THREE.MeshToonMaterial({ gradientMap: ramp, ...o });
  const bahan = {
    toon: toon({ vertexColors: true }),
    kertas: toon({ map: tekstur(atlas.kertas) }),
    karpet: toon({ map: ulang(gambarKarpet, "karpet"), vertexColors: true }),
    papan: toon({ map: ulang(gambarPapan, "papan"), vertexColors: true }),
    lukis: toon({ map: ulang(gambarPolos, "lukis"), vertexColors: true }),
    rumput: toon({ map: ulang(gambarPolos, "rumput"), vertexColors: true }),
    batu: toon({ map: ulang(gambarPolos, "batu"), vertexColors: true }),
    layar: new THREE.MeshBasicMaterial({ map: tekstur(atlas.layar), color: new THREE.Color(0.9, 0.9, 0.9) }),
    lampu: new THREE.MeshBasicMaterial({ vertexColors: true }),
    label: new THREE.MeshBasicMaterial({ map: tekstur(atlas.label), transparent: true, depthWrite: false }),
    kaca: new THREE.MeshBasicMaterial({ color: 0xcfe0f5, transparent: true, opacity: 0.15, depthWrite: false }),
  };

  // ---- Kampus: digabung per gedung (zona), per bahan, dan per bayangan --------------------------
  // Satu mesh per zona dan bahan: isi gedung yang jauh disembunyikan (zonaDetail) dan gedung di luar
  // bingkai dibuang frustum culling, sedangkan cangkang ketujuh gedung selalu digambar.
  const benda = susunLantai();
  const kelompok = new Map();
  const meshZona = [];
  const garis = [];
  for (const o of benda) {
    if (o.bentuk === "garis") {
      garis.push(o);
      continue;
    }
    // kartu merah yang terbang digambar sebagai mesh tersendiri (di bawah)
    if (o.terbang) continue;
    const kunci = `${o.zona}|${o.bahan}|${o.bayang ? 1 : 0}`;
    if (!kelompok.has(kunci)) kelompok.set(kunci, []);
    kelompok.get(kunci).push(siapkan(o));
  }
  // Benda tanpa garis tinta disembunyikan saat pass normal + depth.
  const tanpaTepi = [];
  for (const [kunci, daftar] of kelompok) {
    const [zona, nama, bayang] = kunci.split("|");
    const g = mergeGeometries(daftar);
    daftar.forEach((x) => x.dispose());
    const m = new THREE.Mesh(g, bahan[nama]);
    m.name = `${zona}:${nama}`;
    m.userData.zona = zona;
    meshZona.push(m);
    m.castShadow = bayang === "1";
    m.receiveShadow = nama === "toon" || nama === "kertas" || nama === "karpet" || nama === "papan" || nama === "lukis" || nama === "rumput" || nama === "batu";
    if (nama === "label" || nama === "kaca") {
      m.renderOrder = 2;
      tanpaTepi.push(m);
    }
    scene.add(m);
  }
  for (const o of garis) {
    const g = new THREE.BufferGeometry().setFromPoints(o.titik.map((p) => new THREE.Vector3(...p)));
    g.applyMatrix4(new THREE.Matrix4().fromArray(o.m));
    const l = new THREE.Line(g, new THREE.LineDashedMaterial({ color: 0xe0574b, dashSize: 0.01, gapSize: 0.008 }));
    l.computeLineDistances();
    tanpaTepi.push(l);
    scene.add(l);
  }

  // Kartu merah: diam di meja 1 sampai babak harga-diam, lalu di meja 2; selama perpindahan "ikut"
  // terbang di antaranya. Bayangan lantai dihitung sekali, jadi
  // kertas setipis 3 mm ini tidak ikut melempar bayangan.
  // Isi gedung yang jauh disembunyikan; peta bayangan dipas ke gedung terdekat (sekali per gedung).
  let zonaLalu = "";
  let bayangLalu = "";
  const letakZona = () => {
    const p = camera.position.toArray();
    const z = zonaDetail(p);
    const kunciZona = [...z].join(",");
    if (kunciZona !== zonaLalu) {
      zonaLalu = kunciZona;
      for (const m of meshZona) m.visible = z.has(m.userData.zona);
    }
    const k = kotakBayang(p);
    if (k.kunci !== bayangLalu && !bayangKota) {
      bayangLalu = k.kunci;
      BAYANG_LANTAI = [k.min, k.max];
      tengah.position.set((k.min[0] + k.max[0]) / 2, LANTAI.tinggi, (k.min[2] + k.max[2]) / 2);
      pasBayang(...BAYANG_LANTAI, 40);
    }
  };

  const NOTA = notaTerbang();
  const nota = new THREE.Mesh(siapkan({ bentuk: "kotak", ukuran: NOTA.ukuran, bevel: 0, warna: NOTA.warna, m: susun() }), bahan.toon);
  nota.name = "nota";
  nota.matrixAutoUpdate = false;
  nota.receiveShadow = true;
  scene.add(nota);
  const iHarga = ANCHOR_V5.findIndex((a) => a.id === "harga-diam");
  const letakNota = (q) => {
    const d = q ?? (indeks >= iHarga ? NOTA.ke : NOTA.dari);
    nota.matrix.fromArray(susun(d.posisi, d.rot ?? [0, d.ry, 0], [d.s, d.s, d.s]));
    nota.matrixWorldNeedsUpdate = true;
  };

  // Pemandu perpindahan kampus (drone): satu grup mesh per pemandu, digeser tiap bingkai
  // oleh pose.pemandu (naskah.js). Tersembunyi di luar perpindahannya.
  const pemandu = {};
  for (const [nama, daftarBenda] of Object.entries(susunPemandu())) {
    const g = new THREE.Group();
    g.name = `pemandu:${nama}`;
    g.matrixAutoUpdate = false;
    g.visible = false;
    const per = new Map();
    for (const o of daftarBenda) {
      const k = `${o.bahan}|${o.bayang ? 1 : 0}`;
      if (!per.has(k)) per.set(k, []);
      per.get(k).push(siapkan(o));
    }
    for (const [k, daf] of per) {
      const [bhn, bayang] = k.split("|");
      const gm = mergeGeometries(daf);
      daf.forEach((x) => x.dispose());
      const m = new THREE.Mesh(gm, bahan[bhn]);
      m.castShadow = bayang === "1";
      g.add(m);
    }
    scene.add(g);
    pemandu[nama] = g;
  }
  // gulir mundur memutar jalur yang sama, jadi bendanya dibalik supaya tetap menghadap arah jalannya
  const letakPemandu = (q, mundur = false) => {
    for (const [nama, g] of Object.entries(pemandu)) {
      const d = q?.[nama];
      const tampak = !!d && d.tampak !== false;
      if (g.visible !== tampak) g.visible = tampak;
      if (!tampak) continue;
      const k = d.skala ?? 1;
      g.matrix.fromArray(susun(d.posisi, [d.rx ?? 0, (d.ry ?? 0) + (mundur ? Math.PI : 0), d.rz ?? 0], [k, k, k]));
      g.matrixWorldNeedsUpdate = true;
    }
  };

  // TV di gedung situs (perpindahan "tv"): selama kamera masuk ke layarnya, layar menampilkan bidikan di gedung
  // berikutnya yang dirender dari kamera kedua, jadi potongan ke sana menyambung. Bidang melebar di ujung supaya
  // tetap menutup bingkai yang digeser dari kolom teks.
  const LEBAR_TV = 3.3;
  let tv = null;
  const buatTV = () => {
    const rt = new THREE.WebGLRenderTarget(1024, Math.round((1024 * LAYAR_TV.tinggi) / LEBAR_TV), { type: THREE.HalfFloatType });
    const layar = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: rt.texture, fog: false }));
    const G = gedungBabak("harga-diam");
    layar.position.set(...keDuniaGedung(G, [LAYAR_TV.x, LAYAR_TV.y, -G.d / 2 + LAYAR_TV.z + 0.004]));
    layar.rotation.y = G.ry;
    layar.visible = false;
    scene.add(layar);
    tanpaTepi.push(layar);
    return { rt, layar, kamera: new THREE.PerspectiveCamera() };
  };
  const letakTV = (q) => {
    if (!q) {
      if (tv) tv.layar.visible = false;
      return;
    }
    tv ??= buatTV();
    const { rt, layar, kamera } = tv;
    const lebar = LAYAR_TV.lebar + (LEBAR_TV - LAYAR_TV.lebar) * q.lebar;
    layar.scale.set(lebar, LAYAR_TV.tinggi, 1);
    // tengah gambar tetap di tengah bidang: yang melebar hanya tepinya
    rt.texture.repeat.set(lebar / LEBAR_TV, 1);
    rt.texture.offset.set((1 - lebar / LEBAR_TV) / 2, 0);
    kamera.fov = q.pose.fov;
    kamera.aspect = LEBAR_TV / LAYAR_TV.tinggi;
    kamera.near = 0.1;
    kamera.far = camera.far;
    kamera.position.set(...q.pose.posisi);
    kamera.lookAt(...q.pose.lihat);
    kamera.updateProjectionMatrix();
    layar.visible = false;
    const lama = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    renderer.render(scene, kamera);
    renderer.setRenderTarget(lama);
    layar.visible = true;
  };

  // ---- Kota (F4) -------------------------------------------------------------------------------
  // Dibangun saat dibutuhkan (babak kebiasaan ke atas) atau saat peramban senggang sesudah bingkai
  // pertama, supaya bingkai pertama hero tidak menunggu 100 ribu segitiga kota.
  const iKebiasaan = ANCHOR_V5.findIndex((a) => a.id === "kebiasaan");
  const iRamai = ANCHOR_V5.findIndex((a) => a.id === "ramai");
  let kota = null;
  let bayangKota = false;
  const pasangKota = (k) => {
    kota = k;
    for (const m of kota.mesh) {
      m.receiveShadow = !kota.tanpaTepi.includes(m);
      scene.add(m);
    }
    tanpaTepi.push(...kota.tanpaTepi);
    scene.userData.awan = kota.awan.adegan;
    kotor = true;
    return kota;
  };
  // Sekawanan burung berputar di atas kampus (burung.js): satu-satunya hal yang bergerak di dunia selain tokoh isi.
  const burung = buatBurung({ bahanToon: bahan.toon, jumlah: hp ? 3 : 6 });
  scene.add(burung.group);
  const bangunKota = () => (kota ? kota : pasangKota(buatKota({ bahanToon: bahan.toon, hp })));
  // Versi senggang: tiap tahap pembangunan kota di callback senggang sendiri (lihat kota3d.js buatKotaBertahap).
  const bangunKotaBertahap = async (senggang) => {
    const tahapKota = buatKotaBertahap({ bahanToon: bahan.toon, hp });
    const potong = [];
    for (;;) {
      if (kota || dibuang) return; // dibutuhkan seketika oleh gulir (bangunKota) atau halaman ditutup
      const t0 = performance.now();
      const r = tahapKota.next();
      potong.push(+(performance.now() - t0).toFixed(1));
      if (r.done) {
        if (!kota) pasangKota(r.value);
        panas.kotaPotong = potong;
        return;
      }
      await new Promise((selesai) => senggang(selesai));
    }
  };

  // ---- Cahaya (previs dunia penuh, gaya terang) ------------------------------------------------
  const langitTerang = new THREE.HemisphereLight(SORE.hemiLangit, SORE.hemiTanah, SORE.hemiKuat);
  scene.add(langitTerang);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x201812, SORE.isiKuat));
  const tengah = new THREE.PointLight(SORE.lampu, SORE.lampuKuat, SORE.lampuJarak, 1);
  tengah.position.set(0, LANTAI.tinggi, 0); // dipindah ke gedung terdekat oleh letakZona
  scene.add(tengah);
  const kunci = new THREE.DirectionalLight(SORE.kunci, SORE.kunciKuat);
  kunci.position.set(...SORE.arah).normalize().multiplyScalar(40);
  kunci.castShadow = true;
  kunci.shadow.mapSize.set(hp ? 2048 : 4096, hp ? 1024 : 2048);
  kunci.shadow.bias = -0.0004;
  kunci.shadow.normalBias = 0.012;
  // Kamera bayangan dihadapkan sepanjang lantai (arah atas -z), lalu batasnya dipas ke kotak
  // [a, b]: sudut lantai kantor, atau kota sekitar gedung klien saat kamera di atas kota (desktop).
  const arahKunci = kunci.position.clone().normalize();
  const pasBayang = (a, b, jauh) => {
    kunci.position.copy(arahKunci).multiplyScalar(jauh);
    const kb = kunci.shadow.camera;
    kb.up.set(0, 0, -1);
    kb.position.copy(kunci.position);
    kb.lookAt(0, 0, 0);
    kb.updateMatrixWorld();
    const inv = kb.matrixWorldInverse;
    const min = new THREE.Vector3(Infinity, Infinity, Infinity);
    const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    for (const x of [a[0], b[0]]) for (const y of [a[1], b[1]]) for (const z of [a[2], b[2]]) {
      const p = new THREE.Vector3(x, y, z).applyMatrix4(inv);
      min.min(p);
      max.max(p);
    }
    Object.assign(kb, { left: min.x - 0.3, right: max.x + 0.3, bottom: min.y - 0.3, top: max.y + 0.3, near: Math.max(0.1, -max.z - 1), far: -min.z + 1 });
    kb.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
  };
  let BAYANG_LANTAI = [[-6, 0, -6], [6, LANTAI.tinggi, 6]];
  const BAYANG_KOTA = [[-760, -4, -720], [700, 170, 760]];
  pasBayang(...BAYANG_LANTAI, 40);
  scene.add(kunci);
  scene.userData.tanpaTepi = tanpaTepi;
  // Isi hidup (isi/isiHidup.js): tokoh 2D dan objek previs di ketujuh gedung. Dimuat terpisah dan dibangun saat
  // senggang sesudah bingkai pertama, supaya hero tidak menunggu 400 KB kode tokoh dan objek.
  let isi = null;
  let isiMuat = null;
  // ?tanpa-isi (hanya mode uji): dunia tanpa tokoh dan objek previs, untuk membandingkan anggaran gambar
  const tanpaIsi = uji && new URLSearchParams(location.search).has("tanpa-isi");
  const muatIsi = () => {
    isiMuat ??= import("./isi/isiHidup.js").then(({ buatIsiHidup, LAPIS_PAPAN, LAPIS_EFEK, LAPIS_PAPAN_JAUH }) => {
      isi = buatIsiHidup({ scene, bahan, ramp, hp, tanpaTepi, rona: SORE.tokoh, saatBangun: () => { renderer.shadowMap.needsUpdate = true; kotor = true; } });
      isi.LAPIS = { papan: LAPIS_PAPAN, efek: LAPIS_EFEK, papanJauh: LAPIS_PAPAN_JAUH };
      isi.pasangLama(benda.tokoh ?? []);
      isi.aturLayar(rtWarna.height);
      scene.userData.isi = isi;
      return isi;
    });
    return isiMuat;
  };

  // ---- Lapisan rasa gedung (dunia.js): bayangan kontak, glow, sinar jendela, debu -----------------
  // Semuanya di luar pass normal (tanpaTepi), jadi tidak digarisi tinta dan tidak menambah pass.
  const efek = buatEfekGedung({ benda, kualitas });
  for (const m of efek.semua) {
    scene.add(m);
    tanpaTepi.push(m);
  }
  scene.userData.titikCahaya = efek.titikCahaya;

  // ---- Peta dan globe (F5) -----------------------------------------------------------------------
  // Dibangun dan dipanaskan saat senggang sesudah kota (tekstur didekode di luar utas utama, lalu
  // diunggah dan programnya dikompilasi), atau langsung bila halaman dibuka di babaknya.
  const iLangkah = ANCHOR_V5.findIndex((a) => a.id === "langkah-kecil");
  const iPenutup = ANCHOR_V5.findIndex((a) => a.id === "penutup");
  const iLab = ANCHOR_V5.findIndex((a) => a.id === "modul-lab");
  const tahap = { gedung: { scene }, peta: null, globe: null, lab: null };
  const panas = {};
  // badan modul lab ber-cahaya bake (ADR 0071): menyusul sesudah lab dibangun, di kualitas penuh saja
  const bakeLab = async (lab) => {
    if (!kualitas.bake) return;
    try {
      const { pasangBakeLab, bolehMuat } = await import("./gedungBake.js");
      if (dibuang || !bolehMuat(navigator.connection)) return;
      await pasangBakeLab({ THREE, renderer, scene: lab.scene });
      kotor = true;
    } catch (e) {
      console.warn("lab bake", e.message);
    }
  };
  const bangunTahap = (nama) => {
    if (tahap[nama]) return tahap[nama];
    const t0 = performance.now();
    const t = nama === "lab" ? buatLab({ ramp: ramps.lab, daftar, kontak, arsip, hp }) : (nama === "peta" ? buatPeta : buatGlobe)({ ramp: ramps[nama], hp, siap: () => (kotor = true) });
    panas[nama] = { bangun: +(performance.now() - t0).toFixed(1) };
    tahap[nama] = t;
    hiasiTahap(nama, t, kualitas);
    if (nama === "lab") bakeLab(t);
    kotor = true;
    return t;
  };
  // Unggah tekstur dan kompilasi program sebelum adegannya tampil: bingkai pertamanya tidak
  // menunggu unggahan 4096 px (look-dev: previs 302 dan 403 ms).
  const panaskan = async (nama) => {
    // modul lab disicil per bagian di callback senggang terpisah (HP: satu hentakan 356 ms bila
    // dibangun sekaligus), kecuali sudah dibangun karena dibutuhkan seketika
    if (nama === "lab" && !tahap.lab) {
      const t0 = performance.now();
      const potong = [];
      let mulai = t0;
      const senggang = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: BATAS_SENGGANG }) : setTimeout(f, 50));
      const lab = await bangunLabBertahap({ ramp: ramps.lab, daftar, kontak, arsip, hp }, () => {
        potong.push(performance.now() - mulai);
        return new Promise((r) => senggang(() => ((mulai = performance.now()), r())));
      });
      potong.push(performance.now() - mulai);
      if (dibuang) return;
      if (!tahap.lab) {
        tahap.lab = lab;
        hiasiTahap("lab", lab, kualitas);
        bakeLab(lab);
        panas.lab = { bangun: +potong.reduce((a, b) => a + b, 0).toFixed(1), potong: potong.map((x) => +x.toFixed(1)) };
      }
      kotor = true;
    }
    const t = bangunTahap(nama);
    const tex = await t.janji;
    if (dibuang) return;
    const t0 = performance.now();
    if (tex) renderer.initTexture(tex);
    // tahap tanpa tekstur unduhan (lab): atlas dan tekstur kanvasnya diunggah di sini
    else t.scene.traverse((o) => o.material?.map && renderer.initTexture(o.material.map));
    panas[nama].unggah = +(performance.now() - t0).toFixed(1);
    const t1 = performance.now();
    await kompilasiAdegan(t.scene);
    panas[nama].kompilasi = +(performance.now() - t1).toFixed(1);
  };

  // ---- Garis tinta di layar ------------------------------------------------------------------
  const ext = renderer.extensions;
  const tipeWarna = ext.has("EXT_color_buffer_float") || ext.has("EXT_color_buffer_half_float") ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const rtWarna = new THREE.WebGLRenderTarget(1, 1, { type: tipeWarna, samples: hp ? 2 : 4 });
  // Target normal + kedalaman digambar lebih besar dari layar (SS_TINTA kali tiap sisi), dan shader tepi menimbang empat
  // titik sub-piksel di tiap piksel layar yang dekat garis: garis tinta jadi berbatas halus, bukan tangga satu piksel.
  // Dulu target ini seukuran layar tanpa MSAA, jadi tiap garis tinta (tepi bendera, jembatan, tepian kanal) bergerigi
  // walau warnanya sendiri sudah MSAA. HP kelas bawah tetap 1 (tanpa sub-piksel).
  const SS_TINTA = hpLemah ? 1 : hp ? 1.5 : 2;
  let mutu = { skala: 1, tinta: SS_TINTA }; // diturunkan pengaturMutu (mutu.js) hanya di perangkat yang kartu grafisnya tersendat
  const rtNormal = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  rtNormal.depthTexture = new THREE.DepthTexture(1, 1);
  rtNormal.depthTexture.type = THREE.FloatType;
  // AO (senja.js): setengah resolusi, dibaca dari normal dan kedalaman gedung sebelum papan tokoh digambar, supaya
  // tokoh tidak meninggalkan lingkar terang di lantai.
  const rtAO = kualitas.ao ? new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }) : null;
  const bahanAO = rtAO && new THREE.ShaderMaterial({
    defines: { TAP: hp ? 8 : 16 },
    uniforms: { tNormal: { value: rtNormal.texture }, tDepth: { value: rtNormal.depthTexture }, res: { value: new THREE.Vector2(1, 1) }, near: { value: 0.05 }, far: { value: 200 }, radius: { value: 0.7 }, kuat: { value: 2.4 }, proj: { value: new THREE.Vector4(1, 1, 0, 0) } },
    vertexShader: VERTEX_PENUH,
    fragmentShader: FRAGMENT_AO,
    depthTest: false,
    depthWrite: false,
  });
  const matNormal = new THREE.MeshNormalMaterial();
  // Gedung bahan maket (mesh.userData.halus, gedungBake.js): normalnya ditulis dengan alfa 0,5, yang dibaca pass akhir
  // sebagai "tanpa garis tinta", jadi serat dan plesternya tidak tertutup garis.
  const matHalus = new THREE.ShaderMaterial({
    vertexShader: "varying vec3 vN; void main(){ vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "varying vec3 vN; void main(){ gl_FragColor = vec4(normalize(vN) * .5 + .5, .5); }",
  });
  matHalus.allowOverride = false; // tetap dipakai walau pass normal memasang overrideMaterial
  const latarNormal = new THREE.Color(0.5, 0.5, 1);
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: {
        tWarna: { value: rtWarna.texture },
        tNormal: { value: rtNormal.texture },
        tDepth: { value: rtNormal.depthTexture },
        res: { value: new THREE.Vector2(1, 1) },
        near: { value: 0.05 },
        far: { value: 200 },
        tebal: { value: hp ? 1.6 : 1.5 },
        aa: { value: SS_TINTA > 1 ? 1 : 0 },
        tinta: { value: new THREE.Color(TINTA) },
        tLapis: { value: null },
        portal: { value: new THREE.Vector4(0, 0, 0, 0) },
        lapis: { value: 0 },
        // lapisan rasa: tinta memudar menurut jarak (mulai, akhir, kuat terjauh), selisih warna langit
        // atas dan bawah, vignette dan butir (dua terakhir hanya di pass akhir)
        luntur: { value: new THREE.Vector3(1, 2, 1) },
        langitAtas: { value: new THREE.Vector3() },
        langitBawah: { value: new THREE.Vector3() },
        vignette: { value: 0 },
        butir: { value: 0 },
        // penanda merah serah terima kota ke peta (x, y di uv, jari-jari piksel, kuat), di titik fokus
        penanda: { value: new THREE.Vector4(0.5, 0.5, 0, 0) },
        merah: { value: new THREE.Color(MERAH_PETA) },
        // senja (ADR 0069): 0 berarti tahap ini digambar tanpa lapisan itu
        tAO: { value: rtAO?.texture ?? null },
        aoKuat: { value: 0 },
        buram: { value: 0 },
        nada: { value: 0 },
        fokus: { value: 10 },
        tintaKuat: { value: 0.92 },
        // buram gerak (ADR 0072): piksel dipetakan ke tempatnya di bingkai sebelumnya lewat kedalaman
        ulang: { value: new THREE.Matrix4() },
        gerak: { value: 0 },
      },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
      defines: { TAP_BURAM: hp ? 10 : 20 },
      // Kekuatan tepi di uv: beda kedalaman dan lipatan normal terhadap delapan tetangga sejarak r piksel layar;
      // dm = jarak terdekat di antaranya (untuk luntur).
      // awan menulis normal nol (awan3d.js): antara dua piksel awan tidak ada garis tinta
      // kulit peta yang memudar menulis alfa 0,5 (peta3d.js): tidak ada garis tinta di tepi yang sudah pudar
      // dengan sub-piksel (aa): uji kasar sedikit lebih lebar, lalu empat titik sub-piksel hanya di piksel yang dekat garis
      // tint langit sebelum tinta: garis tinta di tepi latar tidak ikut bergeser warna
      // buram miniatur: yang jauh di depan atau di belakang jarak fokus dikaburkan, garis tintanya ikut hilang
      // tone mapping hanya untuk benda: warna langit tetap seperti yang dipilih
      // kaca jendela stasiun tembus pandang: isi modul (lapis) di dalam lingkar kaca, dicampur warna kaca
      fragmentShader: `
        uniform sampler2D tAO; uniform float aoKuat, buram, nada, fokus, tintaKuat, gerak; uniform mat4 ulang;
        uniform sampler2D tWarna, tNormal, tDepth, tLapis; uniform vec2 res; uniform float near, far, tebal, aa, lapis, vignette, butir; uniform vec3 tinta, luntur, langitAtas, langitBawah, merah; uniform vec4 penanda, portal; varying vec2 vUv;
        float jarak(vec2 uv){ float z = texture2D(tDepth, uv).x; float n = z * 2. - 1.; return 2. * near * far / (far + near - n * (far - near)); }
        float tepiDi(vec2 uv, float r, out float dm){
          vec2 px = r / res; float d0 = jarak(uv); dm = d0; vec4 w0 = texture2D(tNormal, uv); vec3 n0 = w0.xyz * 2. - 1.; float tepi = 0.;
          vec2 arah[8]; arah[0] = vec2(px.x, 0.); arah[1] = vec2(-px.x, 0.); arah[2] = vec2(0., px.y); arah[3] = vec2(0., -px.y);
          arah[4] = px * .7; arah[5] = -px * .7; arah[6] = vec2(px.x, -px.y) * .7; arah[7] = vec2(-px.x, px.y) * .7;
          bool awan0 = w0.b < .1;
          bool pudar0 = abs(w0.a - .5) < .2;
          for (int i = 0; i < 8; i++) { vec2 q = uv + arah[i]; vec4 w = texture2D(tNormal, q); float d = jarak(q); vec3 n = w.xyz * 2. - 1.; dm = min(dm, d);
            if (awan0 && w.b < .1) continue;
            if (pudar0 || abs(w.a - .5) < .2) continue;
            tepi = max(tepi, smoothstep(0.006, 0.02, abs(d - d0) / min(d, d0)));
            tepi = max(tepi, smoothstep(0.25, 0.45, 1. - dot(n, n0))); }
          return tepi;
        }
        vec3 filmik(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
        void main(){
          float z0 = texture2D(tDepth, vUv).x; float dm;
          float tepi = tepiDi(vUv, tebal + .5 * aa, dm);
          if (aa > 0. && tepi > 0.) { vec2 o = .25 / res; float lain; tepi = .25 * (tepiDi(vUv + vec2(-o.x, -o.y), tebal, lain) + tepiDi(vUv + vec2(o.x, -o.y), tebal, lain) + tepiDi(vUv + vec2(-o.x, o.y), tebal, lain) + tepiDi(vUv + o, tebal, lain)); }
          vec4 w = texture2D(tWarna, vUv);
          float kuat = mix(1., luntur.z, smoothstep(luntur.x, luntur.y, dm));
          vec3 langit = mix(langitBawah, langitAtas, smoothstep(0.25, 1., vUv.y)) * step(0.99999, z0);
          vec3 dasar = w.rgb + langit;
          float benda = step(z0, 0.99999);
          float kabur = buram * benda * clamp((abs(jarak(vUv) - fokus) - fokus * .3) / (fokus * .9), 0., 1.);
          if (kabur > .02) { vec3 jumlah = dasar; for (int i = 0; i < TAP_BURAM; i++) { float f = (float(i) + .5) / float(TAP_BURAM); float a = float(i) * 2.39996;
              jumlah += texture2D(tWarna, vUv + vec2(cos(a), sin(a)) * sqrt(f) * kabur * res.y * .007 / res).rgb; } dasar = jumlah / float(TAP_BURAM + 1); }
          if (gerak > 0.) { vec4 p = ulang * vec4(vec3(vUv, z0) * 2. - 1., 1.); vec2 v = (vUv - (p.xy / p.w * .5 + .5)) * gerak; float l = length(v * res);
            if (p.w > 0. && l > 1.5) { v *= min(1., .07 * res.y / l); vec3 jumlah = vec3(0.); for (int i = 0; i < 9; i++) jumlah += texture2D(tWarna, vUv + v * (float(i) / 8. - .5)).rgb;
              dasar = jumlah / 9. + langit; kabur = max(kabur, smoothstep(1.5, 10., l)); } }
          if (aoKuat > 0.) { vec2 o = 1.5 / res; float a = texture2D(tAO, vUv).r + texture2D(tAO, vUv + o).r + texture2D(tAO, vUv - o).r + texture2D(tAO, vUv + vec2(o.x, -o.y)).r + texture2D(tAO, vUv + vec2(-o.x, o.y)).r;
            dasar *= mix(1., a * .2, aoKuat * benda * (1. - kabur * .6)); }
          vec3 c = mix(dasar, tinta, tepi * tintaKuat * kuat * (1. - kabur));
          if (nada > 0.) { vec3 f = filmik(c * 1.05); f += max(f - .55, 0.) * vec3(.3, .18, .06); c = mix(c, f, nada * benda); }
          if (portal.w > 0.) { float m = 1. - smoothstep(portal.z - 1.5, portal.z + 1.5, length((vUv - portal.xy) * res)); c = mix(c, mix(texture2D(tLapis, vUv).rgb, vec3(.07, .1, .2), .45), portal.w * m); }
          if (lapis > 0.) c = mix(c, texture2D(tLapis, vUv).rgb, lapis);
          if (penanda.w > 0.) c = mix(c, merah, penanda.w * (1. - smoothstep(penanda.z - 1., penanda.z + 1., length((vUv - penanda.xy) * res))));
          if (vignette > 0.) { vec2 asp = vec2(res.x / res.y, 1.); c *= 1. - vignette * smoothstep(0.55, 1., length((vUv - .5) * asp) / length(.5 * asp)); }
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
          if (butir > 0.) gl_FragColor.rgb += (fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) - .5) * butir;
        }`,
      depthTest: false,
      depthWrite: false,
    }),
  );
  const bahanLayar = quad.material;
  const adeganLayar = new THREE.Scene();
  adeganLayar.add(quad);
  const kameraLayar = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // Lapisan silang: bingkai tahap tujuan selama serah terima (dibuat saat pertama dipakai).
  let rtLapis = null;
  const pastikanRtLapis = () => {
    if (!rtLapis) rtLapis = new THREE.WebGLRenderTarget(rtWarna.width, rtWarna.height, { type: tipeWarna, depthBuffer: false });
  };
  const info = { calls: 0, segitiga: 0, maksCalls: 0, bingkai: 0, pertama: {}, panas };
  // Satu tahap: pass normal + depth, pass warna ke target MSAA, lalu quad tepi ke `keluar`.
  // Selisih warna langit (linear) terhadap latar tahap, dihitung sekali per tahap.
  const langitTahap = {};
  const langitDari = (nama) =>
    (langitTahap[nama] ??= (() => {
      const cfg = kualitas.langit ? LAYAR[nama].langit : null;
      // latar dasar tetap bila adegan mengubah latarnya sendiri (globe berganti dari siang ke angkasa selama serah terima,
      // peta3d.js): selisih yang diukur dari latar siang membuat angkasa jadi hitam
      const dasar = tahap[nama].scene.userData.latar ?? tahap[nama].scene.background;
      const selisih = (hex) => new THREE.Vector3(...(cfg && dasar?.isColor ? selisihLangit(hex, dasar) : [0, 0, 0]));
      return cfg ? { atas: selisih(cfg.atas), bawah: selisih(cfg.bawah) } : { atas: new THREE.Vector3(), bawah: new THREE.Vector3() };
    })());
  // Awan membawa bahan pass normalnya sendiri (awan3d.js): ditukar dengan bahan warnanya, lalu dikembalikan.
  const tukarNormal = (awan) => {
    for (const o of awan.children) [o.material, o.userData.normal] = [o.userData.normal, o.material];
  };
  // Papan tokoh (lapis kamera 1) dan efek (lapis 2) digambar sesudah mesh gedung. Pass normal: papan dengan bahan
  // normalnya (alfa 0,5, tanpa garis tinta) dan tanpa efek; pass warna: papan dan efek bersama, urut jarak.
  const isiLapis = (sc, normal) => {
    const h = sc.userData.isi;
    if (!h?.tampak) return;
    camera.layers.mask = normal ? 1 << h.LAPIS.papan : (1 << h.LAPIS.papan) | (1 << h.LAPIS.efek) | (1 << h.LAPIS.papanJauh);
    if (normal) h.pakaiNormal(true);
    // latar warna selalu menghapus target walau autoClear mati, jadi dilepas selama lapis digambar
    const latar = sc.background;
    sc.background = null;
    renderer.autoClear = false;
    renderer.render(sc, camera);
    renderer.autoClear = true;
    sc.background = latar;
    if (normal) h.pakaiNormal(false);
    camera.layers.mask = 1;
  };
  // `akhir` = { vignette, butir } hanya untuk pass yang tampil di layar; pass lapisan silang tanpa itu.
  // Buram gerak hanya selama perpindahan dan di mutu yang memakai buram: kuatnya setara rana setengah bingkai 60 Hz.
  const vpLalu = {};
  let kuatGerak = 0;
  let gerakLalu = 0;
  const gambarTahap = (nama, keluar, lapis, akhir = null) => {
    const sc = tahap[nama].scene;
    const tanpa = sc.userData.tanpaTepi;
    const latarSc = sc.background;
    const u = bahanLayar.uniforms;
    u.near.value = camera.near;
    u.far.value = camera.far;
    camera.updateMatrixWorld();
    const vp = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    u.gerak.value = vpLalu[nama] ? kuatGerak : 0;
    if (u.gerak.value) u.ulang.value.copy(vp).invert().premultiply(vpLalu[nama]);
    vpLalu[nama] = vp;
    const senja = netralUji ? null : LAYAR[nama].senja;
    const jarakLihat = camera.position.distanceTo(lihat);
    const dekat = senja ? kuatDekat(jarakLihat) : 0;
    const pakaiAO = !!rtAO && !!senja && dekat > 0;
    u.fokus.value = jarakLihat;
    u.nada.value = senja && kualitas.nada ? 1 : 0;
    u.tintaKuat.value = senja && kualitas.nada ? senja.tinta : 0.92;
    u.aoKuat.value = pakaiAO ? senja.ao * dekat : 0;
    u.buram.value = senja && kualitas.buram ? senja.buram * dekat : 0;
    u.luntur.value.set(...rentangLuntur(kualitas.tinta ? LAYAR[nama].luntur : null, camera.position.distanceTo(lihat)));
    const langit = langitDari(nama);
    u.langitAtas.value.copy(langit.atas);
    u.langitBawah.value.copy(langit.bawah);
    u.vignette.value = netralUji ? 0 : (akhir?.vignette ?? 0);
    u.butir.value = netralUji ? 0 : (akhir?.butir ?? 0);
    u.penanda.value.w = akhir?.penanda ?? 0;
    // titik cahaya (glow, debu) berukuran meter: skala piksel per meter mengikuti kamera dan target
    const px = pikselPerSatuan(rtWarna.height, camera.fov);
    for (const t of sc.userData.titikCahaya ?? []) t.material.uniforms.uPx.value = px;
    // Posisi benda dihitung sekali untuk semua pass bingkai ini; dulu tiap renderer.render menelusuri ulang seluruh adegan
    // (sampai lima kali, sekitar seperempat kerja CPU bab kampus).
    sc.updateMatrixWorld();
    sc.matrixWorldAutoUpdate = false;
    // benda tanpa garis tinta hilang sebentar dari pass normal, lalu kembali seperti keadaan semula
    const lalu = tanpa.map((o) => o.visible);
    sc.overrideMaterial = matNormal;
    sc.background = latarNormal;
    tanpa.forEach((o) => (o.visible = false));
    // benda bahan maket membawa bahan normalnya sendiri selama pass ini
    const halus = sc.userData.halus ?? [];
    const warnaHalus = halus.map((m) => m.material);
    halus.forEach((m) => (m.material = matHalus));
    renderer.setRenderTarget(rtNormal);
    renderer.render(sc, camera);
    halus.forEach((m, i) => (m.material = warnaHalus[i]));
    sc.overrideMaterial = null;
    if (pakaiAO) {
      const a = bahanAO.uniforms;
      const e = camera.projectionMatrix.elements;
      a.near.value = camera.near;
      a.far.value = camera.far;
      a.proj.value.set(e[0], e[5], e[8], e[9]);
      quad.material = bahanAO;
      renderer.setRenderTarget(rtAO);
      renderer.render(adeganLayar, kameraLayar);
      quad.material = bahanLayar;
      renderer.setRenderTarget(rtNormal);
    }
    // warna latar menghapus target walau autoClear mati, jadi papan tokoh digambar tanpa latar (isiLapis)
    isiLapis(sc, true);
    sc.background = latarSc;
    tanpa.forEach((o, i) => (o.visible = lalu[i]));
    // awan (awan3d.js): adegan sendiri, digambar sesudah adegan induk di kedua pass
    const awan = sc.userData.awan?.visible ? sc.userData.awan : null;
    if (awan) {
      renderer.autoClear = false;
      tukarNormal(awan);
      renderer.render(awan, camera);
      tukarNormal(awan);
      renderer.autoClear = true;
    }
    renderer.setRenderTarget(rtWarna);
    renderer.render(sc, camera);
    isiLapis(sc, false);
    if (awan) {
      renderer.autoClear = false;
      renderer.render(awan, camera);
      renderer.autoClear = true;
    }
    sc.matrixWorldAutoUpdate = true;
    u.lapis.value = lapis;
    u.tLapis.value = lapis > 0 || u.portal.value.w > 0 ? rtLapis.texture : null;
    renderer.setRenderTarget(keluar);
    renderer.render(adeganLayar, kameraLayar);
    u.lapis.value = 0;
  };
  // Render latihan (look-dev-3d.md bagian 3: "draw pertama masih 386 ms walau sudah compileAsync", ANGLE menyelesaikan
  // program dan mengambil lokasi uniform saat gambar pertama). Tiap benda tahap digambar sekali ke target lapisan dengan
  // frustum culling dimatikan, satu benda per callback senggang, jadi gambar pertama yang mahal terjadi selagi halaman
  // diam dan bukan di tengah gulir (uji gulir --nyata 16 Des 2026: getUniforms 100 sampai 300 ms di bingkai pertama).
  // `senggang` null: semua benda sekaligus (di balik loader). Benda yang sudah dilatih dilewati, jadi tahap yang
  // bertambah isinya (kota dan isi gedung dibangun belakangan) cukup dilatih lagi untuk yang baru.
  const dilatih = new WeakSet();
  const latih = async (nama, senggang) => {
    const t = tahap[nama];
    if (!t || dibuang) return;
    const sc = t.scene;
    const hasil = (panas[nama] ??= {});
    const potong = hasil.latih ?? [];
    const berat = hasil.latihBerat ?? [];
    const benda = sc.children.filter((o) => (o.isMesh || o.isGroup || o.isPoints || o.isLine) && !dilatih.has(o));
    benda.forEach((o) => dilatih.add(o));
    // beberapa benda ringan dalam satu callback senggang (paling lama ~30 ms), satu benda berat sendirian
    let mulaiCallback = -Infinity;
    for (const o of benda) {
      if (dibuang) return;
      if (senggang && performance.now() - mulaiCallback > 30) {
        await new Promise((selesai) => senggang(selesai));
        mulaiCallback = performance.now();
      }
      if (dibuang) return;
      const t0 = performance.now();
      const tampak = benda.map((x) => x.visible);
      const culling = [];
      // peta bayangan hanya diperbarui bila diminta (autoUpdate mati): gambar latihan hanya memuat satu benda, jadi
      // permintaan yang tertunda dikembalikan supaya bingkai sungguhan yang memperbaruinya dengan adegan utuh
      const sombra = renderer.shadowMap.needsUpdate;
      o.traverse((m) => culling.push([m, m.frustumCulled]));
      benda.forEach((x) => (x.visible = x === o));
      culling.forEach(([m]) => (m.frustumCulled = false));
      pastikanRtLapis();
      try {
        gambarTahap(nama, rtLapis, 0);
      } finally {
        benda.forEach((x, i) => (x.visible = tampak[i]));
        culling.forEach(([m, c]) => (m.frustumCulled = c));
        renderer.shadowMap.needsUpdate = sombra;
        renderer.setRenderTarget(null);
      }
      const ms = performance.now() - t0;
      potong.push(+ms.toFixed(1));
      if (ms > 50) berat.push(`${o.name || o.type}:${Math.round(ms)}`);
    }
    hasil.latih = potong;
    hasil.latihBerat = berat;
  };
  // Bingkai pertama tiap tahap diukur sampai GPU selesai (hanya di mode uji: readPixels memaksa
  // antrean perintah dikerjakan), termasuk unggah tekstur yang belum dipanaskan.
  const piksel = new Uint8Array(4);
  // Vignette dan butir pass akhir: nilai tahap tampak, dicampur dengan tahap silangnya selama serah terima.
  const akhirDari = (nama, silang = nama, w = 0) => ({
    vignette: kualitas.vignette ? LAYAR[nama].vignette + (LAYAR[silang].vignette - LAYAR[nama].vignette) * w : 0,
    butir: kualitas.butir ? BUTIR : 0,
  });
  // Penanda serah terima kota ke peta (naskah.js efekSerahPeta), di titik fokus pose utama yang
  // diproyeksikan ke layar. Pass akhir menggambarnya sesudah silang, jadi sama di kedua tahap. Awannya
  // benda 3D di kedua adegan (awan3d.js), bukan lapisan layar.
  const fokusLayar = new THREE.Vector3();
  const pusatKaca = new THREE.Vector3();
  const tepiKaca = new THREE.Vector3();
  const efekSerah = (p, akhir) => {
    if (!p.penanda) return akhir;
    const u = bahanLayar.uniforms;
    fokusLayar.set(...p.fokus).project(camera);
    // penanda peta selebar tetap di layar
    const jari = PENANDA_PX * (rtWarna.height / (renderer.domElement.clientHeight || rtWarna.height));
    u.penanda.value.set((fokusLayar.x + 1) / 2, (fokusLayar.y + 1) / 2, jari, 0);
    return { ...akhir, penanda: p.penanda };
  };
  const gambar = (p) => {
    const kini = sekarang();
    const selang = kini - gerakLalu;
    gerakLalu = kini;
    kuatGerak = blend && !kurangiGerak && kualitas.buram && selang > 0 && selang < 120 ? 0.55 * Math.min(1, 16.7 / selang) : 0;
    renderer.info.autoReset = false;
    renderer.info.reset();
    const baru = [p.tahap, p.silang?.tahap].filter((n) => n && !(n in info.pertama));
    const t0 = performance.now();
    // Lapisan kedua: tahap tujuan saat silang, atau isi modul lab yang tampak lewat kaca jendela stasiun (portal).
    const lapisPose = p.silang ?? p.portal?.pose;
    if (lapisPose && tahap[lapisPose.tahap]) {
      pastikanRtLapis();
      const u = bahanLayar.uniforms;
      u.portal.value.w = 0;
      pasang(lapisPose);
      gambarTahap(lapisPose.tahap, rtLapis, 0);
      pasang(p);
      if (p.portal) {
        // lingkar kaca di layar: pusat dan jari-jari (piksel target) dari proyeksi kamera utama
        // (matriks kamera baru diperbarui saat render; pass lapisan barusan memakai kamera modul)
        camera.updateMatrixWorld();
        pusatKaca.set(...p.portal.pusat).project(camera);
        tepiKaca.set(...p.portal.pusat.map((v, i) => v + p.portal.sumbu[i] * p.portal.jari)).project(camera);
        const jari = Math.hypot((tepiKaca.x - pusatKaca.x) * rtWarna.width, (tepiKaca.y - pusatKaca.y) * rtWarna.height) / 2;
        u.portal.value.set((pusatKaca.x + 1) / 2, (pusatKaca.y + 1) / 2, pusatKaca.z < 1 ? jari : 0, p.portal.w);
        info.kaca = +jari.toFixed(1);
      }
      const w = p.silang?.w ?? 0;
      gambarTahap(p.tahap, null, w, efekSerah(p, akhirDari(p.tahap, p.silang?.tahap ?? p.tahap, w)));
      u.portal.value.w = 0;
    } else {
      gambarTahap(p.tahap, null, 0, efekSerah(p, akhirDari(p.tahap)));
    }
    if (baru.length) {
      if (uji) {
        const gl = renderer.getContext();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, piksel);
      }
      for (const n of baru) info.pertama[n] = +(performance.now() - t0).toFixed(1);
    }
    info.calls = renderer.info.render.calls;
    info.segitiga = renderer.info.render.triangles;
    info.maksCalls = Math.max(info.maksCalls, info.calls);
    info.bingkai++;
  };

  // ---- Kamera --------------------------------------------------------------------------------
  let tegak = false;
  let indeks = -1;
  let tujuan = null; // pose anchor kini (tanpa dorongan)
  let pose = null; // pose yang sedang dipakai kamera
  let blend = null; // { dari, lalu, ke, t0, dur }
  let rantai = []; // anchor yang masih dilewati sesudah ruas kini (gulir cepat melewati serah terima)
  let geser = 0;
  let geserTujuan = 0;
  let kotor = true;
  let terlihat = true;
  // Zoom globe di babak penutup (Ctrl+gulir, cubit dua jari, tombol): posisi dan titik lihat kamera dikali faktor ini
  // dari pusat bumi, jadi bumi tetap di tempatnya di bingkai. Batasnya di peta.js ZOOM_GLOBE. Kembali ke 1 begitu kamera pergi dari babak penutup.
  let zoomGlobe = 1;
  let zoomTujuan = 1;
  const jarakPenutup = () => Math.hypot(...poseAnchor(iPenutup, tegak).posisi);
  const batasZoom = () => [ZOOM_GLOBE.dekat / jarakPenutup(), ZOOM_GLOBE.jauh];
  // Putaran bumi yang membawa stasiun ke arah kamera (peta3d.js arahkanStasiun): 0 di babak penutup, 1 di modul lab
  // dan sesudahnya, dan selama zoom keduanya naik pada 0 sampai 0,35 jalur (kamera masih jauh), turun sebaliknya.
  const arahStasiun = () => {
    if (blend && Math.min(blend.lalu, blend.ke) === iPenutup && Math.max(blend.lalu, blend.ke) === iLab) {
      const u = Math.min(1, (sekarang() - blend.t0) / blend.dur);
      const e = blend.e0 + (1 - blend.e0) * u;
      const r = lajuPindah(blend.lalu, blend.ke, e);
      const maju = blend.ke === iLab ? r : 1 - r;
      const x = Math.min(1, Math.max(0, maju / 0.35));
      return x * x * (3 - 2 * x);
    }
    return indeks >= iLab || (blend && Math.min(blend.lalu, blend.ke) >= iLab) ? 1 : 0;
  };
  const zoomPose = (p) => (p.tahap === "globe" && zoomGlobe !== 1 ? { ...p, posisi: p.posisi.map((v) => v * zoomGlobe), lihat: p.lihat.map((v) => v * zoomGlobe) } : p);
  let waktuUji = null;
  const sekarang = () => waktuUji ?? performance.now();
  // Jam globe (detik): dibekukan selama zoom ke modul lab dan selama di modul, supaya jalur zoom
  // dan gulir baliknya memakai rangka stasiun yang sama. Saat kembali ke babak penutup jam lanjut
  // dari titik beku (selisihnya disimpan), satelit tidak meloncat.
  let jamBeku = null;
  let selisihJam = 0;
  let rangkaBeku = rangkaStasiun(0);
  // Jeda gerak global (F7, WCAG 2.2.2): lalu lintas kota, satelit, dan gerak latar modul berhenti
  // di tempat dan lanjut dari titik yang sama. jamGerak = waktu dikurangi lama jeda (ms).
  let jeda = false;
  let paksaUji = null; // kamera bebas untuk penyelidikan (window.__stasiunUji.paksa), bukan jalur naskah
  // uji artefak (scripts/uji-artefak.mjs): tanpa pass senja, supaya ambang warna air dan tintanya tetap berlaku
  let netralUji = false;
  let jedaMulai = null;
  let jedaTotal = 0;
  const jamGerak = (t) => (jedaMulai ?? t) - jedaTotal;
  const jamGlobe = (t) => (kurangiGerak ? 0 : jamBeku ?? jamGerak(t) / 1000 - selisihJam);
  // Modul lab: jam gerak latar, loker yang menyala, loker yang dibuka, jeda gerak.
  let jamLab = 0;
  let nyalaLab = 0;
  let buka = null; // { i, arah, u0, t0 }
  const uBuka = (t) => (buka ? Math.min(1, Math.max(0, buka.u0 + (buka.arah * (t - buka.t0)) / (BUKA.total * 1000))) : 0);
  // Jumlah rak dihitung dari daftar proyek sejak awal, bukan dari lab yang sudah dibangun: dulu rel memakai 7 rak sampai lab
  // selesai dibangun lalu pindah ke jumlah sebenarnya (8), dan kamera di ujung lorong melompat 1,2 m (uji gulir roda-cepat).
  const jumlahRak = susunLab(daftar).rak.length;
  const relLab = () => buatRel(tahap.lab?.susunan.rak.length ?? jumlahRak, tegak);
  // Pose sasaran babak kini: dorongan pelan, atau di modul lab posisi rel ditambah dekat loker.
  const sasaranDari = (tj, t) => {
    if (!tj.rel) return zoomPose(poseDalam(tj, geser));
    const p = poseRel(relLab(), geser, { henti: !hp, potong: kurangiGerak });
    if (!buka || !tahap.lab) return p;
    // pindah loker dari panel (Berikutnya): kamera langsung di depan loker baru
    const u = buka.ganti ? 1 : tahapBuka(uBuka(t) * BUKA.total).kamera;
    return u > 0 ? { ...poseBlend(p, poseLoker(tahap.lab.susunan.loker[buka.i], tegak), u), tahap: "lab" } : p;
  };
  const lihat = new THREE.Vector3();

  // ---- Paralaks (masukan Farrez 7 Des 2026) -----------------------------------------------------
  // Gerak mouse ke segala arah (atau geser horizontal di layar sentuh) menggeser kamera sedikit ke samping dan
  // atas sambil tetap menatap titik yang sama, jadi benda dekat bergeser lebih jauh daripada yang jauh: layar
  // terasa hidup dan tiga dimensi. Hanya di kampus (tahap gedung); gulir atas-bawah tetap memindah babak.
  // Besarnya mengikut jarak kamera ke titik lihat, jadi bidikan dekat dan bidikan jauh sama terasa. Dipegas
  // supaya halus; mati saat gerak dikurangi.
  const para = { tx: 0, ty: 0, x: 0, y: 0 };
  const PARA = { geser: 0.032, tambah: 0.012, maks: 0.7, pegas: 5 };
  const aturPara = (nx, ny) => {
    para.tx = Math.max(-1, Math.min(1, nx));
    para.ty = Math.max(-1, Math.min(1, ny));
  };
  const parSentuh = { x0: 0, id: -1 };
  const parGerak = (e) => {
    if (kurangiGerak) return;
    if (e.pointerType === "touch") {
      if (e.pointerId !== parSentuh.id) return;
      aturPara(((e.clientX - parSentuh.x0) / (innerWidth * 0.45)) * 0.8, 0);
      return;
    }
    aturPara((e.clientX / innerWidth - 0.5) * 2, -(e.clientY / innerHeight - 0.5) * 2);
  };
  const parTurun = (e) => {
    if (e.pointerType !== "touch") return;
    parSentuh.id = e.pointerId;
    parSentuh.x0 = e.clientX;
  };
  const parLepas = (e) => {
    if (e.pointerType === "touch" && e.pointerId !== parSentuh.id) return;
    parSentuh.id = -1;
    aturPara(0, 0);
  };
  const parKeluar = () => aturPara(0, 0);
  addEventListener("pointermove", parGerak, { passive: true });
  addEventListener("pointerdown", parTurun, { passive: true });
  addEventListener("pointerup", parLepas, { passive: true });
  addEventListener("pointercancel", parLepas, { passive: true });
  document.documentElement.addEventListener("pointerleave", parKeluar);
  const arahKanan = new THREE.Vector3();
  const arahAtas = new THREE.Vector3();
  const paralaks = (p) => {
    if ((p.tahap ?? "gedung") !== "gedung" || (!para.x && !para.y)) return;
    const j = camera.position.distanceTo(lihat);
    const amp = Math.min(PARA.maks, PARA.geser * j + PARA.tambah);
    camera.updateMatrixWorld(true);
    arahKanan.setFromMatrixColumn(camera.matrixWorld, 0);
    arahAtas.setFromMatrixColumn(camera.matrixWorld, 1);
    camera.position.addScaledVector(arahKanan, para.x * amp).addScaledVector(arahAtas, para.y * amp * 0.6);
    camera.lookAt(lihat);
  };
  const pasang = (p) => {
    camera.position.set(...p.posisi);
    lihat.set(...p.lihat);
    camera.up.set(...naikPose(p)); // atas = y dunia, kecuali potongan antartablet (naskah.js naikPose)
    camera.lookAt(lihat);
    paralaks(p);
    const j = camera.position.distanceTo(lihat);
    // Rentang depth sempit di sekitar sasaran supaya tepi depth tidak bergerigi (previs dunia penuh),
    // per tahap di satuan lokalnya. Kabut ikut jarak kamera: saat serah terima kota ke peta kamera
    // naik 1,4 km dan kotanya tetap terbaca.
    if (p.tahap === "peta") {
      camera.near = j * 0.02;
      camera.far = j * 6;
      const f = tahap.peta?.scene.fog;
      if (f) [f.near, f.far] = [j * 1.45, j * 2.6];
    } else if (p.tahap === "lab") {
      // di dalam modul: rak paling jauh sekitar 20 m, kamera bisa 0,3 m dari pintu loker
      camera.near = Math.min(0.05, Math.max(0.01, j * 0.015));
      camera.far = 60;
    } else if (p.tahap === "globe") {
      // bintang di jari-jari 2600 tetap di dalam far
      camera.near = j * 0.02;
      camera.far = Math.max(j * 12, 3400);
    } else {
      camera.near = Math.min(4, Math.max(0.03, j * 0.015));
      camera.far = Math.max(200, j * 12);
      scene.fog.near = Math.max(900, j * 1.2);
      scene.fog.far = Math.max(2800, j * 3);
    }
    // kamera modul untuk kaca jendela (naskah.js poseZoom portal): bidang dekat di belakang kaca
    if (p.near) camera.near = p.near;
    camera.fov = p.fov;
    camera.updateProjectionMatrix();
  };

  // `sisa` = ruas yang belum selesai termasuk ini: makin panjang antrean (gulir lebih cepat dari kamera), makin pendek ruasnya.
  const mulaiRuas = (a, b, dariPose, sisa) => {
    blend = { dari: dariPose, lalu: a, ke: b, e0: 0, t0: sekarang(), dur: durasiRuas(a, b, sisa) * 1000, penuh0: durasiRuas(a, b, 1) * 1000, makro: lintasTahap(a, b), rantai: true };
  };

  // Kamera sungguh di dalam modul lab: anchor modul lab aktif dan zoom dari globe (atau rantai
  // anchor) sudah selesai. Daftar proyek HTML menunggu kabar ini sebelum tampil (ModulLab.jsx).
  let masukLalu = false;
  const lapor = () => {
    const v = indeks === iLab && !blend && !rantai.length && !!tujuan;
    if (v === masukLalu) return;
    masukLalu = v;
    saatMasuk(v);
  };
  // Kamera sedang menjalani rantai anchor: kartu teks tujuan menunggu sampai kamera sampai (KartuBabak.jsx).
  let rantaiLalu = false;
  const laporRantai = () => {
    const v = !!(rantai.length || blend?.rantai);
    if (v === rantaiLalu) return;
    rantaiLalu = v;
    saatRantai(v);
  };
  // Kemajuan (0..1) perpindahan yang sedang berjalan, dalam sumbu jalurnya.
  const eKini = () => blend.e0 + (1 - blend.e0) * Math.min(1, (sekarang() - blend.t0) / blend.dur);
  const keAnchor = (i) => {
    if (i === indeks) return;
    const lalu = indeks;
    indeks = i;
    const ke = poseAnchor(i, tegak);
    if (!ke) {
      tujuan = null;
      blend = null;
      rantai = [];
      return;
    }
    // Satu-satunya tempat potongan diputuskan: gerak dikurangi dan keadaan awal. Gulir cepat, maju atau mundur,
    // tidak pernah memotong; keputusannya di naskah.js rencanaPindah (dites di Node).
    const rencana = pose && tujuan ? rencanaPindah({ lalu, ke: i, sedang: blend, kurangiGerak }) : { mode: "potong" };
    if (rencana.mode === "rantai") {
      // Anchor di antaranya dijalani satu per satu, dipadatkan. Ruas yang sedang jalan diselesaikan dulu, dipercepat
      // sesuai panjang antrean; permintaan baru di tengah rantai hanya mengganti sisanya.
      const jalan = jalurAnchor(rencana.dari, i, tegak);
      if (blend) {
        // Dipercepat menurut panjang antrean, dari waktu dasarnya (bukan dari sisa waktu tadi), jadi memanggil ini
        // tiap anchor lewat tidak menumpuk: ruas tidak pernah lebih pendek dari yang diizinkan tekanan antrean.
        const e = eKini();
        const penuhKini = blend.dur / Math.max(1e-3, 1 - blend.e0);
        const penuh = Math.min(penuhKini, Math.max(RUAS_MIN * 1000, blend.penuh0 * skalaTekanan(jalan.length + 1)));
        Object.assign(blend, { e0: e, t0: sekarang(), dur: Math.max(120, penuh * (1 - e)), rantai: true });
        rantai = jalan;
      } else {
        const pertama = jalan.shift();
        rantai = jalan;
        mulaiRuas(lalu, pertama, { ...pose }, jalan.length + 1);
      }
      tujuan = ke;
      if (ke.rel) bangunTahap("lab");
      kotor = true;
      return;
    }
    rantai = [];
    const awal = { dari: pose ? { ...pose } : null, lalu, e0: 0 };
    let dur = 0;
    if (rencana.mode === "balik") {
      // Disela lalu digulir balik: putar jalur yang sama mundur dari titik sekarang, selama yang dibutuhkan
      // untuk kembali dari titik itu pada laju ruas tadi.
      const e = eKini();
      Object.assign(awal, { dari: poseDalam(poseAnchor(blend.ke, tegak), geser), lalu: blend.ke, e0: 1 - e });
      dur = (blend.dur / Math.max(1e-3, 1 - blend.e0)) * e / 1000;
    } else if (rencana.mode === "lurus") {
      // Disela ke arah lain di dalam gedung: kamera tidak di pose anchor mana pun, jadi blend biasa (lalu -1).
      awal.lalu = -1;
      dur = durasiAntara(lalu, i, kurangiGerak);
    } else if (rencana.mode === "blend") dur = durasiAntara(lalu, i, kurangiGerak);
    blend = dur > 0 ? { ...awal, ke: i, t0: sekarang(), dur: dur * 1000, penuh0: (dur * 1000) / Math.max(1e-3, 1 - awal.e0), makro: awal.lalu >= 0 && lintasTahap(awal.lalu, i) } : null;
    tujuan = ke;
    if (ke.rel) bangunTahap("lab");
    if (!blend) pose = sasaranDari(ke, sekarang());
    kotor = true;
  };

  // ---- Ukuran --------------------------------------------------------------------------------
  const ukur = () => {
    const w = wadah.clientWidth || innerWidth;
    const h = wadah.clientHeight || innerHeight;
    const rasioKini = rasio * mutu.skala;
    renderer.setPixelRatio(rasioKini);
    renderer.setSize(w, h, false);
    const pw = Math.max(1, Math.floor(w * rasioKini));
    const ph = Math.max(1, Math.floor(h * rasioKini));
    rtWarna.setSize(pw, ph);
    isi?.aturLayar(ph);
    rtNormal.setSize(Math.round(pw * mutu.tinta), Math.round(ph * mutu.tinta));
    bahanLayar.uniforms.aa.value = mutu.tinta > 1 ? 1 : 0;
    rtLapis?.setSize(pw, ph);
    bahanLayar.uniforms.res.value.set(pw, ph);
    if (rtAO) {
      rtAO.setSize(Math.max(1, pw >> 1), Math.max(1, ph >> 1));
      bahanAO.uniforms.res.value.set(rtAO.width, rtAO.height);
    }
    camera.aspect = w / h;
    const tegakBaru = w / h < 0.8;
    // Benda digeser dari kolom teks: ke kanan di layar lebar, ke atas di layar tegak (teks di bawah).
    if (tegakBaru) camera.setViewOffset(w, h, 0, h * GESER.tegak, w, h);
    else camera.setViewOffset(w, h, -w * GESER.lebar, 0, w, h);
    if (tegakBaru !== tegak) {
      tegak = tegakBaru;
      const ke = poseAnchor(indeks, tegak);
      if (ke) {
        tujuan = ke;
        pose = sasaranDari(ke, sekarang());
        blend = null;
        rantai = [];
      }
    }
    camera.updateProjectionMatrix();
    kotor = true;
  };
  const ro = new ResizeObserver(ukur);
  ro.observe(wadah);
  ukur();

  // ---- Lup -----------------------------------------------------------------------------------
  let raf = 0;
  let waktuLalu = sekarang();
  const langkah = () => {
    const t = sekarang();
    const dt = Math.min(0.1, (t - waktuLalu) / 1000);
    waktuLalu = t;
    lapor();
    laporRantai();
    if (!terlihat || !tujuan) return false;
    // Dorongan mengikuti gulir dengan sedikit pelembut supaya gulir roda tidak tersendat.
    // Rel lorong lab: kamera menoleh antar loker, jadi gulir cepat lebih diredam (0,25 s) supaya tolehannya tidak menyentak
    // (uji gulir 16 Des 2026: 30 derajat per 50 ms saat roda cepat lewat lab).
    const lajuGeser = ANCHOR_V5[indeks]?.rel ? 4 : 10;
    const g = kurangiGerak ? geserTujuan : geser + (geserTujuan - geser) * Math.min(1, dt * lajuGeser);
    if (Math.abs(g - geser) > 1e-4 || (g !== geser && kurangiGerak)) {
      geser = Math.abs(g - geserTujuan) < 1e-4 ? geserTujuan : g;
      kotor = true;
    }
    // Jam globe beku sejak zoom ke modul lab mulai sampai kamera kembali diam di babak penutup.
    const perluBeku = indeks >= iLab || (blend && Math.max(blend.lalu, blend.ke) >= iLab);
    if (perluBeku && jamBeku == null) {
      jamBeku = jamGerak(t) / 1000 - selisihJam;
      // stasiun ikut putaran dan tarikan bumi (grup dunia), jadi kamera zoom memakai rangka yang sudah diputar
      // bumi berputar membawa stasiun ke arah kamera, jadi kamera menukik lurus (peta3d.js arahkanStasiun)
      rangkaBeku = tahap.globe?.arahkanStasiun(jamGlobe(t), camera.position.toArray()) ?? rangkaStasiun(jamGlobe(t));
    } else if (!perluBeku && jamBeku != null) {
      selisihJam = jamGerak(t) / 1000 - jamBeku;
      jamBeku = null;
    }
    // Loker selesai ditutup: kembali ke rel biasa.
    if (buka && buka.arah < 0 && uBuka(t) <= 0) {
      tahap.lab?.tarik(-1, 0);
      buka = null;
      kotor = true;
    }
    // Zoom globe mendekati tujuannya dalam skala log (laju sama saat mendekat dan menjauh), langsung bila gerak dikurangi.
    if (indeks !== iPenutup && !blend) zoomTujuan = 1;
    if (zoomGlobe !== zoomTujuan) {
      const [a, b] = [Math.log(zoomGlobe), Math.log(zoomTujuan)];
      const n = kurangiGerak ? b : a + (b - a) * Math.min(1, dt * 9);
      zoomGlobe = Math.abs(n - b) < 1e-3 ? zoomTujuan : Math.exp(n);
      kotor = true;
    }
    const sasaran = sasaranDari(tujuan, t);
    if (buka) kotor = true;
    if (blend) {
      const u = Math.min(1, (t - blend.t0) / blend.dur);
      // Dalam rantai, ruas kini menuju anchor perantara, bukan anchor akhir.
      const tjRuas = blend.ke !== indeks ? poseAnchor(blend.ke, tegak) : null;
      const sasaranRuas = tjRuas ? sasaranDari(tjRuas, t) : sasaran;
      pose = poseAntara(blend.lalu, blend.ke, blend.dari, sasaranRuas, lajuPindah(blend.lalu, blend.ke, blend.e0 + (1 - blend.e0) * u), { aspek: camera.aspect, tegak, stasiun: rangkaBeku });
      if (u >= 1) {
        if (blend.rantai && rantai.length) {
          const asal = blend.ke;
          mulaiRuas(asal, rantai.shift(), { ...pose }, rantai.length + 1);
        } else blend = null;
      }
      kotor = true;
    } else if (kotor) pose = sasaran;
    if (paksaUji && pose) pose = { ...pose, posisi: paksaUji.posisi, lihat: paksaUji.lihat };
    // Kota bergerak terus selama babak ramai (kecuali gerak dikurangi): lalu lintas memadat
    // sejalan gulir di babak itu.
    const ramai = indeks === iRamai || (blend && blend.lalu === iRamai);
    const tampak = [pose.tahap, pose.silang?.tahap, pose.portal?.pose.tahap];
    // Gerak latar modul lab berjalan sejak tampil, berhenti saat dijeda atau panel proyek terbuka
    // (WCAG 2.2.2, storyboard §4); lampu loker memudar ke loker yang dipilih dari daftar.
    const lab = tampak.includes("lab") ? tahap.lab : null;
    const labJalan = lab && !kurangiGerak && !jeda && !buka;
    if (labJalan) jamLab += dt;
    if (lab && lab.nyala(nyalaLab, dt, kurangiGerak)) kotor = true;
    if (((ramai || tampak.includes("globe")) && !kurangiGerak && !jeda && jamBeku == null) || labJalan) kotor = true;
    // Sinar jendela dan debu hanya di babak yang menghadap jendela (kebiasaan), termasuk perpindahan dari
    // atau ke sana; debu bergerak, jadi adegan digambar tiap bingkai di sana (kecuali dijeda atau gerak dikurangi).
    const dekatJendela = tampak.includes("gedung") && (indeks === iKebiasaan || (blend && (blend.lalu === iKebiasaan || blend.ke === iKebiasaan)));
    if (efek.atur({ jam: kurangiGerak ? 0 : jamGerak(t) / 1000, dekatJendela: !!dekatJendela }) && !kurangiGerak && !jeda) kotor = true;
    // Kamera pergi (gulir cepat) saat globe masih ditarik: tarikan dilepas, bumi kembali ke arah dasarnya.
    if (tahap.globe?.seret.aktif() && !(indeks === iPenutup && !blend)) tahap.globe.seret.lepas(1);
    if (tahap.globe?.seret.aktif()) kotor = true;
    // paralaks: pegas ke arah sasaran, hanya di kampus; menggambar ulang selama masih bergerak
    {
      const di = (pose?.tahap ?? "gedung") === "gedung" && !kurangiGerak;
      const [sx, sy] = di ? [para.tx, para.ty] : [0, 0];
      const k = 1 - Math.exp(-dt * PARA.pegas);
      if (Math.abs(sx - para.x) > 1e-3 || Math.abs(sy - para.y) > 1e-3) {
        para.x += (sx - para.x) * k;
        para.y += (sy - para.y) * k;
        kotor = true;
      } else if (para.x !== sx || para.y !== sy) {
        para.x = sx;
        para.y = sy;
        kotor = true;
      }
    }
    // Isi hidup bergerak: selama gedung dengan tokoh tampak di bingkai, adegan digambar tiap bingkai (kecuali dijeda
    // atau gerak dikurangi, saat tokoh membeku di pose pertamanya).
    const zonaIsi = isi && tampak.includes("gedung") ? zonaDetail(camera.position.toArray()) : null;
    if (zonaIsi && !kurangiGerak && !jeda && isi.perluGambar(camera, zonaIsi)) kotor = true;
    // burung terus bergerak selama kampus tampak; gerak dikurangi atau dijeda: membeku di pose awalnya
    const burungJalan = tampak.includes("gedung") && !kurangiGerak && !jeda;
    if (burungJalan) kotor = true;
    if (!kotor) return false;
    letakNota(blend ? pose.nota : null);
    letakPemandu(blend ? pose.pemandu : null, !!blend && blend.ke < blend.lalu);
    letakTV(blend ? pose.layar : null);
    pasang(pose);
    letakZona();
    if (zonaIsi) {
      camera.updateMatrixWorld();
      isi.perbarui(kurangiGerak || jeda ? 0 : dt, camera, zonaDetail(camera.position.toArray()));
    } else isi?.diam();
    if (tampak.includes("gedung")) aturKota(t, ramai);
    burung.group.visible = tampak.includes("gedung");
    if (burungJalan) burung.atur(t / 1000);
    for (const n of ["peta", "globe", "lab"]) if (tampak.includes(n)) bangunTahap(n);
    // Satu cabang tumbuh dulu, lalu jaringan melebar ke kota lain sejalan gulir babak langkah-kecil (k 0 di geser 0,08,
    // k 1 di geser 0,7); sesudahnya utuh.
    tahap.peta?.atur(kurangiGerak || indeks > iLangkah ? 1 : indeks === iLangkah && !blend ? (geser - 0.08) / 0.62 : 0);
    // Jaringan kota dunia dan putaran bumi hanya saat kamera diam di babak penutup; putaran otomatis juga berhenti
    // bila dijeda atau gerak dikurangi (jamGlobe tetap 0 atau beku), dan saat dijeda bumi menahan arah tarikan pengguna.
    // Satelit seukuran di layar seperti di pose babak: mengecil saat kamera globe mendekat (zoom, serah terima).
    const poseGlobe = pose.tahap === "globe" ? pose : pose.silang?.tahap === "globe" ? pose.silang : null;
    const skalaSatelit = poseGlobe ? Math.min(1, Math.hypot(...poseGlobe.posisi) / jarakPenutup()) : 1;
    tahap.globe?.atur(jamGlobe(t), { jaringan: indeks === iPenutup && !blend, putar: indeks === iPenutup && !blend && !jeda && !kurangiGerak, tetap: indeks === iPenutup && !blend, dtNyata: dt, skalaSatelit, arah: arahStasiun(), serah: poseGlobe?.serahGlobe ?? null });
    if (tahap.lab && tampak.includes("lab")) {
      tahap.lab.atur(jamLab);
      tahap.lab.tarik(buka ? buka.i : -1, buka ? tahapBuka(uBuka(t) * BUKA.total).tarik : 0);
    }
    tahap.peta?.awan({ tampak: true, lebur: pose.awanLebur ?? 1 });
    gambar(pose);
    kotor = false;
    return true;
  };
  // Kota tampak sejak babak kebiasaan (jendelanya di belakang meja), termasuk selama perpindahan
  // dari atau ke sana. Pelat atas, lantai 3, dan atap hanya saat kamera keluar ke kota, karena
  // crane F3 membuka lantai kantor dari atas.
  // Senja kota (ADR 0042): hemisfer, lampu kunci, latar dan kabut ke warna senja; 0 mengembalikan siang.
  const warnaSiang = { latar: new THREE.Color(SORE.latar), hemi: new THREE.Color(SORE.hemiLangit), kunci: new THREE.Color(SORE.kunci) };
  const warnaSenja = { latar: new THREE.Color(SENJA.langit), hemi: new THREE.Color(SENJA.hemi), kunci: new THREE.Color(SENJA.kunci) };
  let senjaKini = 0;
  let bake = null;
  const terapkanSenja = (s) => {
    if (netralUji) s = 0;
    if (Math.abs(s - senjaKini) < 1e-4) return;
    senjaKini = s;
    langitTerang.color.copy(warnaSiang.hemi).lerp(warnaSenja.hemi, s);
    kunci.color.copy(warnaSiang.kunci).lerp(warnaSenja.kunci, s);
    kunci.intensity = SORE.kunciKuat * (1 - (1 - SENJA.kunciKuat) * s);
    scene.background.copy(warnaSiang.latar).lerp(warnaSenja.latar, s);
    scene.fog.color.copy(scene.background);
    kota?.aturSenja(s);
    bake?.aturSenja(s);
    kotor = true;
  };
  const aturKota = (t, ramai) => {
    const asal = blend && blend.lalu >= 0 ? blend.lalu : indeks;
    const tampak = Math.max(indeks, asal) >= iKebiasaan;
    if (tampak) bangunKota();
    if (!kota) return;
    for (const m of kota.mesh) m.visible = tampak;
    kota.awan.atur({ tampak: tampak && camera.position.y - ATAP_KLIEN.pusat[1] > AWAN_TAMPAK * 1000 });
    kota.kulitAtas.visible = tampak && Math.max(indeks, asal) >= iRamai;
    // hari bergeser ke senja selama babak ramai dan tetap senja selama serah terima ke peta
    // selama perpindahan ke babak ramai dari babak sesudahnya (gulir mundur dari peta) kota tetap senja,
    // jadi tidak ada loncatan siang ke senja saat perpindahan selesai
    const relatif = Math.sign(indeks - iRamai);
    const dariBawah = blend && blend.lalu > iRamai;
    terapkanSenja(!tampak ? 0 : kurangiGerak ? (relatif > 0 || dariBawah ? 1 : 0) : dariBawah ? 1 : nilaiSenja(relatif, blend ? 0 : geser));
    if (!tampak) return;
    kota.atur(kurangiGerak ? 0 : jamGerak(t) / 1000, ramai && indeks === iRamai && !blend ? geser : 0, relatif > 0 ? 1 : ramai && indeks === iRamai && !blend ? geser : 0);
    // Bayangan kota hanya di desktop (lembar look-dev: dimatikan di HP), dan hanya setelah kamera
    // jauh di atas gedung: peta bayangan dipas ulang sekali ke kota, lalu sekali lagi ke lantai.
    const diKota = !hp && kota.kulitAtas.visible && camera.position.y > 40;
    if (diKota !== bayangKota) {
      bayangKota = diKota;
      kota.diam.castShadow = kota.kulitAtas.castShadow = kota.mobil.castShadow = diKota;
      if (diKota) pasBayang(...BAYANG_KOTA, 2000);
      else pasBayang(...BAYANG_LANTAI, 40);
    }
  };

  // Mutu dinilai dari bingkai yang digambar beruntun, sesudah pemanasan selesai (atau 8 detik sejak bingkai pertama):
  // pemanas menyita utas di sela bingkai, dan itu bukan beban gambar. Dalam mode uji mutunya selalu penuh, kecuali ?mutu.
  let mutuBaru = null;
  let gambarLalu = null;
  let mulaiNilai = null;
  const pengaturMutu = buatPengaturMutu(tingkatMutu(SS_TINTA, rasio), (x) => (mutuBaru = x));
  const dinilai = !uji || new URLSearchParams(location.search).has("mutu");
  const siapDinilai = (t) => dinilai && (panas.selesai?.lab != null || t - (mulaiNilai ??= t) > 8000);
  // Kamera dan panggung diam: yang bergerak tinggal isi adegannya (perluGambarLagi).
  let msLalu = null;
  const tenang = () => !kotor && !mutuBaru && !blend && !buka && geser === geserTujuan && zoomGlobe === zoomTujuan && para.x === para.tx && para.y === para.ty && !tahap.globe?.seret.aktif();
  const bingkai = (ms) => {
    raf = requestAnimationFrame(bingkai);
    if (waktuUji != null || !perluGambarLagi(ms, msLalu, tenang())) return;
    msLalu = ms;
    // ukuran target diganti di sini, sebelum langkah(), jadi kanvas yang dikosongkan langsung digambar lagi di bingkai yang sama
    if (mutuBaru) {
      mutu = mutuBaru;
      mutuBaru = null;
      ukur();
    }
    const t0 = performance.now();
    const digambar = langkah();
    if (digambar && gambarLalu != null && siapDinilai(t0)) pengaturMutu.catat(t0, t0 - gambarLalu, performance.now() - t0);
    gambarLalu = digambar ? t0 : null;
  };

  // Program dikompilasi untuk target warna, tempat adegan sungguh digambar (kunci programnya ikut
  // ruang warna target). compile hanya menelusuri benda yang tampak, jadi kota ditampakkan sebentar.
  let dibuang = false;
  const kompilasiAdegan = async (sc) => {
    sc.overrideMaterial = matNormal;
    renderer.setRenderTarget(rtNormal);
    await renderer.compileAsync(sc, camera);
    sc.overrideMaterial = null;
    renderer.setRenderTarget(rtWarna);
    await renderer.compileAsync(sc, camera);
    renderer.setRenderTarget(null);
    await kompilasiAwan(sc);
  };
  // Awan tersembunyi sampai kamera naik: programnya tetap dikompilasi lebih dulu, supaya naik pertama
  // tidak tersendat kompilasi.
  const kompilasiAwan = async (sc) => {
    const awan = sc.userData.awan;
    if (!awan) return;
    const tampak = awan.visible;
    awan.visible = true;
    tukarNormal(awan);
    renderer.setRenderTarget(rtNormal);
    await renderer.compileAsync(awan, camera);
    tukarNormal(awan);
    renderer.setRenderTarget(rtWarna);
    await renderer.compileAsync(awan, camera);
    renderer.setRenderTarget(null);
    awan.visible = tampak;
  };
  // Program papan tokoh (lapis 1, bahan warna dan bahan normal) dan efek (lapis 2) dikompilasi sebelum tampil.
  const kompilasiIsi = async () => {
    if (!isi) return;
    const g = isi.gedung(), tampak = g.map((x) => x.grup.visible);
    g.forEach((x) => (x.grup.visible = x.dibangun));
    const { papan, efek: lapisEfek, papanJauh } = isi.LAPIS;
    renderer.setRenderTarget(rtNormal);
    camera.layers.mask = 1 << papan;
    isi.pakaiNormal(true);
    await renderer.compileAsync(scene, camera);
    isi.pakaiNormal(false);
    renderer.setRenderTarget(rtWarna);
    camera.layers.mask = (1 << papan) | (1 << lapisEfek) | (1 << papanJauh);
    const efekGambar = [];
    scene.getObjectByName("efek")?.traverse((m) => { if (m.isMesh) efekGambar.push([m, m.visible]); });
    efekGambar.forEach(([m]) => (m.visible = true));
    await renderer.compileAsync(scene, camera);
    efekGambar.forEach(([m, v]) => (m.visible = v));
    camera.layers.mask = 1;
    renderer.setRenderTarget(null);
    g.forEach((x, i) => (x.grup.visible = tampak[i]));
  };
  // Muat dan bangun semua isi sekaligus (dibuka langsung di babak gedung), atau satu gedung per senggang.
  const bangunIsi = async () => {
    if (tanpaIsi) return;
    const h = await muatIsi();
    for (const f of h.antrean()) f();
    await kompilasiIsi();
  };
  const kompilasi = async () => {
    const tampak = kota?.mesh.map((m) => m.visible);
    kota?.mesh.forEach((m) => (m.visible = true));
    // pass normal + depth (bahan pengganti) juga punya program sendiri untuk mesh instanced
    scene.overrideMaterial = matNormal;
    renderer.setRenderTarget(rtNormal);
    await renderer.compileAsync(scene, camera);
    scene.overrideMaterial = null;
    renderer.setRenderTarget(rtWarna);
    // sinar dan debu tersembunyi di luar babaknya: programnya tetap dikompilasi sebelum bingkai pertama
    const efekTampak = efek.semua.map((m) => m.visible);
    efek.semua.forEach((m) => (m.visible = true));
    await renderer.compileAsync(scene, camera);
    efek.semua.forEach((m, i) => (m.visible = efekTampak[i]));
    renderer.setRenderTarget(null);
    kota?.mesh.forEach((m, i) => (m.visible = tampak[i]));
    if (rtAO) {
      quad.material = bahanAO;
      renderer.setRenderTarget(rtAO);
      await renderer.compileAsync(adeganLayar, kameraLayar);
      quad.material = bahanLayar;
      renderer.setRenderTarget(null);
    }
    await kompilasiAwan(scene);
  };

  const api = {
    kanvas,
    // Kompilasi program sebelum bingkai pertama terlihat (pelajaran beku-shader: tanpa PMREM,
    // satu bahan toon untuk hampir semua benda).
    async siapkan() {
      ukur();
      const p = poseAnchor(Math.max(0, indeks), tegak) ?? poseAnchor(0, tegak);
      pasang(p);
      if (indeks >= iKebiasaan && indeks < iLangkah) bangunKota();
      if (indeks > 0 && indeks < iLangkah) await bangunIsi();
      // Dibuka langsung di babak peta atau globe: tahapnya dipanaskan sebelum bingkai pertama.
      if (indeks === iLangkah) await panaskan("peta");
      if (indeks === iPenutup) await panaskan("globe");
      if (indeks === iLab) await panaskan("lab");
      await kompilasi();
      // gambar pertama tiap benda gedung yang mahal diambil sekarang, di balik loader
      await latih("gedung", null);
      renderer.shadowMap.needsUpdate = true;
      kotor = true;
      raf = requestAnimationFrame(bingkai);
      // Sisanya satu per satu saat senggang: kota, peta, globe. Senggang diberi batas waktu: selama halaman digulir terus,
      // peramban jarang senggang, jadi tanpa batas pemanasan tertunda sampai pengunjung tiba di babaknya dan program kota
      // dan lab dikompilasi di tengah gulir (uji gulir roda cepat 16 Des 2026: macet 576 ms di kebiasaan, 879 ms di lab).
      const senggang = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: BATAS_SENGGANG }) : setTimeout(f, 1500));
      const lanjut = (sisa) =>
        senggang(async () => {
          if (dibuang || !sisa.length) return;
          await sisa[0]();
          lanjut(sisa.slice(1));
        });
      lanjut([
        async () => {
          if (tanpaIsi) return;
          const h = await muatIsi();
          const potong = [];
          for (const f of h.antrean()) await new Promise((r) => senggang(() => { const t0 = performance.now(); f(); potong.push(+(performance.now() - t0).toFixed(1)); kotor = true; r(); }));
          const t1 = performance.now();
          await kompilasiIsi();
          panas.isi = { potong, kompilasi: +(performance.now() - t1).toFixed(1) };
          await latih("gedung", senggang);
          (panas.selesai ??= {}).isi = Math.round(performance.now());
        },
        // gedung bake (ADR 0070): diunduh terpisah sesudah tokoh, satu per satu
        async () => {
          if (!kualitas.bake) return;
          const { buatGedungBake, bolehMuat } = await import("./gedungBake.js");
          if (dibuang || !bolehMuat(navigator.connection)) return;
          bake = buatGedungBake({ THREE, scene, meshZona, gedung: GEDUNG, kamera: camera, renderer, saatGanti: () => { renderer.shadowMap.needsUpdate = true; kotor = true; } });
          bake.aturSenja(senjaKini);
          await bake.muatSemua(senggang);
          (panas.selesai ??= {}).bake = Math.round(performance.now());
        },
        async () => {
          if (kota) return;
          const t0 = performance.now();
          await bangunKotaBertahap(senggang);
          aturKota(sekarang(), false);
          const t1 = performance.now();
          await kompilasi();
          panas.kota = { bangun: +(t1 - t0).toFixed(1), kompilasi: +(performance.now() - t1).toFixed(1) };
          await latih("gedung", senggang);
          (panas.selesai ??= {}).kota = Math.round(performance.now());
        },
        // tiap tahap dilatih sesudah dibangun dan dikompilasi, urut dari yang paling dulu dilihat pengunjung
        async () => {
          await panaskan("peta");
          await latih("peta", senggang);
          (panas.selesai ??= {}).peta = Math.round(performance.now());
        },
        async () => {
          await panaskan("globe");
          await latih("globe", senggang);
          (panas.selesai ??= {}).globe = Math.round(performance.now());
        },
        async () => {
          await panaskan("lab");
          await latih("lab", senggang);
          (panas.selesai ??= {}).lab = Math.round(performance.now());
        },
      ]);
    },
    keAnchor,
    get indeks() {
      return indeks;
    },
    get adaDunia() {
      return !!tujuan;
    },
    setGeser(k) {
      geserTujuan = Math.min(1, Math.max(0, k));
    },
    // Tarikan globe oleh pengguna (seret.js): hanya saat kamera diam di babak penutup. Gerak dikurangi tidak
    // melarangnya (menggeser bumi dengan tangan adalah manipulasi langsung, bukan gerak otomatis), tetapi tanpa inersia.
    // dx dan dy dalam piksel layar; satu piksel menggeser sebesar 1 / jari-jari bumi di layar, jadi permukaan
    // mengikuti jari.
    seret: {
      mulai() {
        if (!(indeks === iPenutup && !blend && tahap.globe)) return false;
        tahap.globe.seret.mulai();
        kotor = true;
        return true;
      },
      geser(dx, dy, dt) {
        if (!tahap.globe?.seret.aktif()) return;
        const k = radPerPiksel(wadah.clientHeight, camera.position.length(), camera.fov);
        tahap.globe.seret.geser(dx * k, dy * k, dt);
        kotor = true;
      },
      lepas(diam) {
        if (!tahap.globe?.seret.aktif()) return;
        tahap.globe.seret.lepas(kurangiGerak ? 1 : diam);
        kotor = true;
      },
    },
    // Zoom globe (DuniaV5: Ctrl+gulir dan tombol, seret.js: cubit). faktor > 1 menjauh. Hanya saat kamera diam di
    // babak penutup; kembalian false supaya pemanggil membiarkan peristiwanya (zoom halaman peramban) jalan.
    zoom(faktor) {
      if (!(indeks === iPenutup && !blend && tahap.globe)) return false;
      const [dekat, jauh] = batasZoom();
      zoomTujuan = Math.min(jauh, Math.max(dekat, zoomTujuan * faktor));
      kotor = true;
      return true;
    },
    setTerlihat(v) {
      if (v && !terlihat) kotor = true;
      terlihat = v;
    },
    // ---- Modul lab (ModulLab.jsx lewat DuniaV5) ----
    setNyala(i) {
      if (i !== nyalaLab) kotor = true;
      nyalaLab = i;
    },
    setJeda(v) {
      if (v === jeda) return;
      jeda = v;
      if (v) jedaMulai = sekarang();
      else if (jedaMulai != null) {
        jedaTotal += sekarang() - jedaMulai;
        jedaMulai = null;
      }
      kotor = true;
    },
    // Buka loker ke-i: kamera mendekat, loker meluncur (gerak dikurangi: langsung terbuka).
    buka(i) {
      const t = sekarang();
      if (buka && buka.i === i && buka.arah > 0) return;
      // Loker lain sementara panel terbuka: potong ke loker baru, pintunya meluncur dari awal.
      if (buka && buka.arah > 0) {
        buka = { i, arah: 1, u0: kurangiGerak ? 1 : BUKA.tarik[0] / BUKA.total, t0: t, ganti: true };
        nyalaLab = i;
        kotor = true;
        return;
      }
      buka = { i, arah: 1, u0: kurangiGerak ? 1 : buka?.i === i ? uBuka(t) : 0, t0: t, ganti: buka?.ganti && buka.i === i };
      nyalaLab = i;
      kotor = true;
    },
    tutup() {
      if (!buka) return;
      const t = sekarang();
      buka = { ...buka, arah: -1, u0: kurangiGerak ? 0 : uBuka(t), t0: t };
      kotor = true;
    },
    // Titik tengah pintu loker ke-i yang sudah meluncur, di piksel layar, dari pose dekat loker:
    // asal kartu HTML yang tumbuh jadi panel. null bila modul belum ada.
    layarLoker(i) {
      const l = tahap.lab?.susunan.loker[i];
      if (!l) return null;
      const p = poseLoker(l, tegak);
      const c = camera.clone();
      c.position.set(...p.posisi);
      c.lookAt(...p.lihat);
      c.fov = p.fov;
      c.updateProjectionMatrix();
      c.updateMatrixWorld();
      const v = new THREE.Vector3(l.pusat[0], l.pusat[1], l.pusat[2] + TARIK).project(c);
      return { x: ((v.x + 1) / 2) * wadah.clientWidth, y: ((1 - v.y) / 2) * wadah.clientHeight };
    },
    dispose() {
      dibuang = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      removeEventListener("pointermove", parGerak);
      removeEventListener("pointerdown", parTurun);
      removeEventListener("pointerup", parLepas);
      removeEventListener("pointercancel", parLepas);
      document.documentElement.removeEventListener("pointerleave", parKeluar);
      for (const n of ["peta", "globe", "lab"])
        tahap[n]?.scene.traverse((o) => {
          o.geometry?.dispose();
          [].concat(o.material ?? []).forEach((m) => {
            m.map?.image?.close?.();
            m.map?.dispose();
            m.dispose();
          });
        });
      rtLapis?.dispose();
      isi?.dispose();
      bake?.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        [].concat(o.material ?? []).forEach((m) => {
          for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
          m.dispose();
        });
      });
      efek.dispose();
      Object.values(ramps).forEach((t) => t.dispose());
      rtWarna.dispose();
      rtNormal.dispose();
      quad.geometry.dispose();
      bahanLayar.dispose();
      bahanAO?.dispose();
      rtAO?.dispose();
      matNormal.dispose();
      renderer.dispose();
      kanvas.remove();
    },
  };

  // Pegangan uji (?uji-stasiun, scripts/ukur-stasiun.mjs): jam beku untuk lembar kontak per
  // 0,1 detik, jumlah draw call, dan raycast tengah layar seperti __periksa di previs.
  if (uji) {
    window.__stasiunUji = {
      THREE,
      scene,
      camera,
      renderer,
      isi: () => isi,
      // keadaan untuk uji gulir (scripts/uji-gulir.mjs): tahap, silang, blend, titik lihat; tidak menyentuh jam
      keadaan: () => ({ tahap: pose?.tahap, silang: pose?.silang ? pose.silang.w : 0, blend: !!blend, lihat: lihat.toArray() }),
      netral() {
        netralUji = kotor = true;
        terapkanSenja(0);
      },
      paksa(p) {
        paksaUji = p;
        kotor = true;
      },
      layar: bahanLayar.uniforms,
      // paksa satu tingkat mutu (mutu.js), untuk memotret dan mengukur tiap tingkat
      mutu: (n) => ((mutu = tingkatMutu(SS_TINTA, rasio)[n]), ukur()),
      // piksel target normal terakhir (x, y dari kiri atas, piksel target): alfa 128 = papan tokoh, garis tinta tidak boleh lewat
      normalPiksel: (x, y) => { const b = new Uint8Array(4); renderer.readRenderTargetPixels(rtNormal, Math.round(x), rtNormal.height - 1 - Math.round(y), 1, 1, b); return [...b]; },
      resolusiNormal: () => [rtNormal.width, rtNormal.height],
      // adegan tahap (peta, globe, lab) untuk diperiksa dari konsol, mis. model satelit dari dekat
      tahap: (n) => tahap[n],
      info: () => ({ ...info, kualitas: kualitas.nama, efek: efek.semua.map((m) => m.name), globe: tahap.globe?.info(), programs: renderer.info.programs?.length ?? 0, bake: bake?.jumlah ?? 0, tegak, indeks, rasio: rasio * mutu.skala, mutu: { ...mutu, tingkat: pengaturMutu.kini() }, jeda, jamGerak: jamGerak(sekarang()), lab: { nyala: nyalaLab, buka: buka && { i: buka.i, u: +uBuka(sekarang()).toFixed(3) }, jamLab: +jamLab.toFixed(2), jamBeku } }),
      // Bekukan jam di t milidetik, jalankan satu langkah, gambar. null melepas jam.
      waktu(t) {
        waktuUji = t;
        if (t != null) {
          kotor = true;
          langkah();
        } else waktuLalu = performance.now();
        return { ...info, posisi: camera.position.toArray(), lihat: lihat.toArray(), tahap: pose?.tahap, silang: pose?.silang ? +pose.silang.w.toFixed(3) : 0, portal: pose?.portal ? { w: +pose.portal.w.toFixed(3), jariPx: info.kaca } : 0, blend: !!blend, rinci: blend && { lalu: blend.lalu, ke: blend.ke, e0: +blend.e0.toFixed(4), t0: blend.t0, dur: blend.dur } };
      },
      periksa() {
        const r = new THREE.Raycaster();
        r.setFromCamera(new THREE.Vector2(0, 0), camera);
        const sc = tahap[pose?.tahap ?? "gedung"]?.scene ?? scene;
        const h = r.intersectObjects(sc.children.filter((o) => o.isMesh && o.visible && !sc.userData.tanpaTepi.includes(o)), false)[0];
        return h ? { jarak: +h.distance.toFixed(2), benda: h.object.name, titik: h.point.toArray().map((x) => +x.toFixed(2)) } : null;
      },
    };
  }
  return api;
}
