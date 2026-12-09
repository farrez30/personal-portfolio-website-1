// SALINAN dari previs studio-divisi (_referensi/portofolio-arah/studio-divisi/previs/skenario.js, diubah 2026-12-07_22:57), putaran 16 gaya B.
// Karya sendiri (sesi studio-divisi), dibawa ke situs lewat prosedur ATM: salinan apa adanya dulu, adaptasi di komit berikutnya.
// Skenario: adegan utuh dengan beberapa tokoh yang saling berinteraksi dan benda yang berpindah tangan.
// Kafe: pelanggan masuk, mengantre (sesekali main HP), memesan ke kasir, membayar dengan QRIS (HP disodorkan ke
// stand, layar stand jadi "Berhasil", struk keluar, efek uang), menunggu, barista menggiling dan menyeduh lalu
// menaruh gelas di meja saji dan memanggil, pelanggan mengambil gelasnya lalu duduk minum atau pergi membawanya.
//
// Pemakaian (aktivitas.html): const sk = buatSkenario("kafe", api); sk.perbarui(waktu, dt) tiap bingkai.
// api = { tambahTokoh(o) -> {w, o}, objek(jenis, x, z, ry, ctx) -> Object3D, efek }
// Koordinat dunia skenario: kamera galeri di +z, konter di -z. arah tokoh: Math.PI = menghadap kamera (+z), 0 = ke -z.
import * as THREE from "three";
import { OBJEK, kotak, W, kotakKarton } from "./objek3d.js";

const LAJU = 0.95; // m/s, jalan santai
const v = new THREE.Vector3();

// jalan ke titik dengan perlambatan saat tiba; true bila sudah sampai
function menuju(o, t, dt) {
  // dari kursi: berdiri dulu (nilai duduk ditulis tokoh2d), baru melangkah. Dulu tokoh bergeser sambil masih duduk.
  if ((o.dudukSisa ?? 0) > 0.08) { o.gerak = 0; o.bangkit = 1; return false; } // bangkit: tokoh2d menurunkan nilai duduk walau peran masih duduk
  o.bangkit = 0;
  const dx = t[0] - o.pos[0], dz = t[1] - o.pos[1], d = Math.hypot(dx, dz);
  if (d < 0.03) { o.gerak = 0; return true; }
  const s = Math.min(d, Math.min(LAJU, d * 2.5 + 0.25) * dt);
  o.pos[0] += (dx / d) * s; o.pos[1] += (dz / d) * s; o.arah = Math.atan2(-dx, -dz); o.gerak = 1;
  return false;
}
// jalan menyusuri daftar titik
// Macet: titik rute yang jatuh di dalam jarak aman orang yang berdiri tidak pernah tercapai, karena dorongan hindari()
// membatalkan langkahnya tiap bingkai (pelanggan kafe pernah berjalan di tempat lebih dari 16 s). Sesudah 0,4 s tanpa
// mendekat 1 cm, titik itu dianggap terlewati. Disimpan di o, karena barista memanggil susuri dengan objek sementara.
function susuri(a, dt) {
  if (!a.rute?.length) return true;
  const o = a.o, t = a.rute[0], d = Math.hypot(t[0] - o.pos[0], t[1] - o.pos[1]);
  if ((o.dudukSisa ?? 0) > 0.08) { menuju(o, t, dt); return false; } // masih bangkit: bukan macet
  if (d < (o.dekatTerbaik ?? Infinity) - 0.01) { o.dekatTerbaik = d; o.macet = 0; } else o.macet = (o.macet ?? 0) + dt;
  if (menuju(o, t, dt) || o.macet > 0.4) { a.rute.shift(); o.dekatTerbaik = Infinity; o.macet = 0; }
  return !a.rute.length;
}
const hadap = (o, arah) => { o.arah = arah; o.gerak = 0; };
// penghindaran sederhana: tokoh yang sedang berjalan didorong menjauh dari tokoh lain yang lebih dekat dari 0,5 m,
// jadi lintasannya membelok di sekitar orang yang berdiri (dulu bisa berpapasan sampai 0,11 m, badan bertumpuk)
const JARAK_AMAN = 0.5;
function hindari(daftar) {
  for (const a of daftar) {
    if (!a.o.gerak) continue;
    for (const b of daftar) {
      if (a === b) continue; const dx = a.o.pos[0] - b.o.pos[0], dz = a.o.pos[1] - b.o.pos[1], d = Math.hypot(dx, dz);
      if (d > 0.001 && d < JARAK_AMAN) { const k = ((JARAK_AMAN - d) / d) * (b.o.gerak ? 0.25 : 0.5); a.o.pos[0] += dx * k; a.o.pos[1] += dz * k; }
    }
  }
}

function kafe(api) {
  // ---- tata letak ----
  const kasirOb = api.objek("konterKasir", -2.7, -0.3, Math.PI / 2); // diputar: kasir dan pelanggan terlihat dari samping, HP ke stand QRIS terbaca
  const barOb = api.objek("konterBar", 0.15, -1.2, 0);
  const sajiOb = api.objek("konterSaji", 2.9, -0.3, Math.PI / 2); /* sisi pelanggan ke -x: serah-terima gelas terlihat dari samping */
  const MEJA = [[0.55, 1.75], [1.85, 2.1]]; // meja pertama digeser 0,3 m ke timur: ekor antrean (ANTRE) lewat di sebelah baratnya
  for (const [x, z] of MEJA) { api.objek("mejaKafe", x, z, 0); api.objek("kursi", x, z - 0.66, 0); }
  const KURSI = MEJA.map(([x, z]) => { const g = OBJEK.gelasKopi(); g.position.set(x + 0.08, 0.555, z - 0.17); g.visible = false; api.grup.add(g); tempat(g); return { duduk: [x, z - 0.56], bebas: true, gelas: g }; });
  // gelas di tangan: satu per tokoh, titik asal di tangan; gelas meja dan meja saji adalah benda tempat. Gelas meluncur
  // di antara keduanya selama tangan menjangkau (buatPindahan), tidak lagi hilang di satu tempat dan muncul di tempat lain.
  const pindah = buatPindahan(api);
  const gelasTangan = () => { const g = new THREE.Group(); const c = OBJEK.gelasKopi(); c.position.y = -0.07; g.add(c); g.visible = false; api.grup.add(g); return g; };
  // [0] = di depan kasir. Jarak antar orang sekitar 1,16 m dan garisnya miring sekitar 37 derajat ke samping, menjauhi
  // konter. Dulu 0,7 m hampir lurus searah garis pandang kamera galeri (+z), padahal tokoh 2D bergaya kepala besar
  // selebar 0,6 sampai 0,8 m, jadi di layar mereka saling menutupi dan terlihat menempel. Jarak orang asing
  // mengantre sekitar satu meter (zona personal Hall: 0,45 sampai 1,2 m); miring memberi tiap orang sekitar
  // 0,7 m di sisi layar. Hanya empat titik pertama terpakai (empat pelanggan, satu di kasir).
  const ANTRE = [[-2.13, -0.45], [-1.43, 0.47], [-0.73, 1.39], [-0.03, 2.31], [0.67, 3.23]];
  const TUNGGU = [[1.55, 0.4], [2.1, 0.8], [1.05, 0.65]];
  const AMBIL = [2.38, -0.3];
  const MASUK = [-4.6, 2.6], KELUAR = [4.2, 2.8]; // KELUAR 4,6 -> 4,2: pelanggan keluar berdiri 0,25 m dari dinding timur dan papannya memotongnya (tests/tokoh-tembus.test.mjs)
  const titikQris = new THREE.Vector3(...kasirOb.userData.titikQris); kasirOb.localToWorld(titikQris);
  // gelas di meja saji: tiga tempat (x dunia), diisi barista, diambil pelanggan
  const SLOT_GELAS = [-0.3, -0.12, -0.48];
  const gelasSaji = SLOT_GELAS.map((z) => { const g = OBJEK.gelasKopi(); g.position.set(2.82, 0.65, z); g.visible = false; api.grup.add(g); tempat(g); return { g, milik: null }; });

  // ---- tokoh ----
  const kasir = api.tambahTokoh({ pos: [-3.25, -0.3], arah: -Math.PI / 2, tanpaProp: true });
  const barista = api.tambahTokoh({ pos: [-0.4, -1.7], arah: Math.PI, tanpaProp: true, peran: null, kelola: ["gelas"], serempak: 0 }); barista.gelasT = gelasTangan();
  kasirOb.userData.ctx = kasir; barOb.userData.ctx = barista; sajiOb.userData.ctx = barista;
  const pel = [0, 1, 2, 3].map((i) => ({ ...api.tambahTokoh({ pos: [...MASUK], arah: -Math.PI / 2, tanpaProp: true, kelola: ["gelas"], serempak: 0 }), id: i, fase: "luar", t: 0.5 + i * 4.5, slot: -1, rute: null, kursi: null, gelasT: gelasTangan() }));
  for (const p of pel) p.o.pos = [...MASUK];
  const antre = []; // urutan pelanggan di antrean
  const pesanan = []; // id pelanggan yang sudah bayar, menunggu dibuat
  const st = { kasir: null, baristaFase: "diam", baristaT: 0, baristaUntuk: null, baristaRute: null, panggil: null };

  const atur = (p, fase, t = 0) => { p.fase = fase; p.t = t; };

  function perbaruiPelanggan(p, waktu, dt) {
    const o = p.o; p.t -= dt;
    switch (p.fase) {
      // SITUS: pelanggan yang belum masuk tidak digambar (isiHidup.js membaca o.tersembunyi); di galeri previs mereka
      // menumpuk di titik masuk di luar bingkai, di gedung situs titik itu ada di dalam ruangan.
      case "luar": o.pos[0] = MASUK[0]; o.pos[1] = MASUK[1]; o.gerak = 0; o.peran = null; o.keadaan = null; o.bawa = null; o.tersembunyi = true;
        if (p.t <= 0 && antre.length < ANTRE.length - 1) { antre.push(p); atur(p, "antre"); o.keadaan = "antre"; o.tersembunyi = false; }
        break;
      case "antre": {
        const i = antre.indexOf(p), tujuAntre = ANTRE[i + (st.kasir ? 1 : 0)]; // selama kasir melayani, antrean tertahan satu langkah
        // menyusur ke ujung antrean lewat depan konter kasir. Dulu garis lurus dari pintu ke depan kasir memotong konter
        // (x -2,72 di z 0,28): pelanggan pertama berjalan menembus konter (alat/periksa-tembus.mjs, skenario kafe 3,5 s).
        const potong = o.pos[0] < -2.0 && o.pos[1] > 0.45 && tujuAntre[1] < 0.45, tuju = potong ? [-1.95, 0.45] : tujuAntre;
        if (menuju(o, tuju, dt) && !potong) {
          hadap(o, i + (st.kasir ? 1 : 0) <= 1 ? Math.PI / 2 : Math.atan2(-(ANTRE[0][0] - o.pos[0]), -(ANTRE[0][1] - o.pos[1])));
          // di antrean: sesekali buka HP
          if (i > 0 || st.kasir) { if (p.t <= 0) { o.peran = o.peran === "hp" ? null : "hp"; p.t = 2.5 + ((p.id * 1.7 + waktu) % 3); } }
          else { o.peran = null; if (!st.kasir) { st.kasir = p; atur(p, "pesan", 2.6); antre.shift(); o.keadaan = null; o.peran = "ngobrol"; } }
        } else if (o.peran === "hp") o.peran = null;
        break;
      }
      case "pesan": hadap(o, Math.PI / 2); kasir.o.ketuk = false; kasir.o.peran = "ngobrol"; kasir.o.giliran = 2.6; o.giliran = 0; /* bergantian bicara dengan kasir */
        if (p.t <= 0) { atur(p, "qris", 2.0); o.peran = "tunjukkanHp"; kasir.o.peran = null; kasir.o.ketuk = true; kasirOb.userData.qris("pindai"); }
        break;
      case "qris": hadap(o, Math.PI / 2);
        if (p.t <= 0) {
          kasirOb.userData.qris("lunas"); kasirOb.userData.struk(waktu); pesanan.push(p);
          // efek uang dari HP ke stand; sebelum efek.transaksi tersedia, keadaan "bayar" sebentar memicu uang dari efek.js
          const T = p.w.titik(); const dari = T?.tanganKanan ? v.copy(T.tanganKanan) : new THREE.Vector3(o.pos[0], 1.0, o.pos[1]);
          if (api.efek?.transaksi) api.efek.transaksi({ dari: dari.clone(), ke: titikQris.clone(), jenis: "qris" }); else o.keadaan = "bayar";
          atur(p, "lunas", 1.4); o.peran = null;
        }
        break;
      case "lunas": hadap(o, Math.PI / 2);
        if (p.t <= 0) { o.keadaan = null; kasirOb.userData.qris("siap"); st.kasir = null; const k = TUNGGU.find((t) => !pel.some((q) => q !== p && q.tTunggu === t)) ?? TUNGGU[0]; p.tTunggu = k; p.rute = [[-1.3, -0.6], [k[0] - 0.4, -0.45], k]; /* lewat depan konter bar, tidak menembus antrean */ atur(p, "keTunggu"); }
        break;
      case "keTunggu": if (susuri(p, dt)) { hadap(o, Math.PI * 0.15); o.peran = "menunggu"; atur(p, "tunggu"); } break;
      case "tunggu":
        if (st.panggil === p) { o.peran = null; p.tTunggu = null; p.rute = [AMBIL]; atur(p, "keAmbil"); }
        break;
      case "keAmbil": if (susuri(p, dt)) { hadap(o, -Math.PI / 2); o.keadaan = "ambil"; atur(p, "ambil", 1.3); p.ambilMulai = false; } break;
      case "ambil": hadap(o, -Math.PI / 2);
        // tangan menjangkau gelas di meja saji, gelas meluncur ke tangan selama 0,6 s
        if (p.t < 1.0 && !p.ambilMulai) { p.ambilMulai = true; const s = gelasSaji.find((x) => x.milik === p); o.keadaan = null; o.peran = "taruhMeja";
          if (s) pindah.ambil(p, s.g, p.gelasT, {}, 0.6, () => { s.milik = null; if (st.panggil === p) st.panggil = null; }); }
        if (p.t <= 0) {
          o.keadaan = null; o.peran = null; o.bawa = "gelas";
          const kr = p.id % 2 === 0 ? KURSI.find((k) => k.bebas) : null;
          if (kr) { kr.bebas = false; p.kursi = kr; p.rute = [[AMBIL[0] - 0.3, 0.5], [kr.duduk[0] + 0.5, kr.duduk[1] - 0.25], kr.duduk]; atur(p, "keKursi"); }
          else { p.rute = [[AMBIL[0] - 0.2, 0.7], [3.2, 2.0], KELUAR]; atur(p, "pergi"); }
        }
        break;
      case "keKursi": if (susuri(p, dt)) { o.bawa = null; hadap(o, Math.PI); o.peran = "taruhMeja"; pindah.taruh(p, p.kursi.gelas, 0.6); atur(p, "taruhGelas", 0.6); } break;
      case "taruhGelas": hadap(o, Math.PI); if (p.t <= 0) { o.peran = "duduk"; p.minum = false; atur(p, "duduk", 9 + p.id); } break;
      case "duduk": hadap(o, Math.PI);
        // gelas di meja, diangkat saat pose minum dan diletakkan lagi sesudahnya
        if (!pindah.sibuk(p)) { const minum = (p.w.keadaan()?.pose ?? "") === "dudukMinum";
          if (minum && !p.minum) { p.minum = true; pindah.ambil(p, p.kursi.gelas, p.gelasT, {}, 0.3); }
          else if (!minum && p.minum && p.pegang) { p.minum = false; pindah.taruh(p, p.kursi.gelas, 0.3); } }
        if (p.t <= 0 && !pindah.sibuk(p)) { o.peran = "taruhMeja"; if (!p.pegang) pindah.ambil(p, p.kursi.gelas, p.gelasT, {}, 0.5); atur(p, "angkatGelas", 0.5); }
        break;
      case "angkatGelas": hadap(o, Math.PI);
        if (p.t <= 0 && !pindah.sibuk(p)) { o.peran = null; o.bawa = "gelas"; p.kursi.bebas = true; const [x, z] = p.kursi.duduk; p.kursi = null; p.rute = [[x + 0.55, z + 0.2], [x + 0.7, 2.9], KELUAR]; atur(p, "pergi"); }
        break;
      case "pergi": if (susuri(p, dt)) { o.bawa = null; pindah.lepas(p); atur(p, "luar", 3 + p.id * 1.3); } break; /* gelas dibawa keluar layar */
    }
  }

  // barista: ambil pesanan, giling di grinder, seduh espresso, bawa gelas ke meja saji, taruh, panggil, kembali
  const SPOT_GILING = [-0.05, -1.72], SPOT_SEDUH = [-0.35, -1.72], SPOT_SAJI = [3.45, -0.3], LEWAT_SAJI = [[2.6, -1.75], [3.45, -1.1]];
  function perbaruiBarista(waktu, dt) {
    const o = barista.o; st.baristaT -= dt;
    switch (st.baristaFase) {
      case "diam": hadap(o, Math.PI); o.peran = null;
        if (pesanan.length && gelasSaji.some((s) => !s.milik)) { st.baristaUntuk = pesanan.shift(); st.baristaRute = [SPOT_GILING]; st.baristaFase = "keGiling"; }
        break;
      case "keGiling": if (menuju(o, SPOT_GILING, dt)) { hadap(o, 0); o.peran = "giling"; st.baristaFase = "giling"; st.baristaT = 2.0; } break;
      case "giling": hadap(o, 0); if (st.baristaT <= 0) { o.peran = null; st.baristaFase = "keSeduh"; } break;
      case "keSeduh": if (menuju(o, SPOT_SEDUH, dt)) { hadap(o, 0); o.peran = "seduh"; st.baristaFase = "seduh"; st.baristaT = 2.2; } break;
      case "seduh": hadap(o, 0); if (st.baristaT <= 0) { o.peran = null; o.bawa = "gelas"; pindah.pegang(barista, barista.gelasT); st.baristaRute = [...LEWAT_SAJI, SPOT_SAJI]; st.baristaFase = "keSaji"; } break; /* gelas dari mesin, di balik badan barista */
      case "keSaji": if (susuri({ o, rute: st.baristaRute }, dt)) { hadap(o, Math.PI / 2); o.bawa = null; o.peran = "taruhMeja"; st.slotTaruh = gelasSaji.find((x) => !x.milik); st.slotTaruh.milik = st.baristaUntuk; pindah.taruh(barista, st.slotTaruh.g, 0.6); st.baristaFase = "taruh"; st.baristaT = 0.6; } break;
      case "taruh": hadap(o, Math.PI / 2);
        if (st.baristaT <= 0) { o.peran = "ngobrol"; st.baristaFase = "panggil"; st.baristaT = 1.6; if (!st.panggil) st.panggil = st.baristaUntuk; }
        break;
      case "panggil": hadap(o, Math.PI / 2); if (st.baristaT <= 0) { o.peran = null; st.baristaRute = [...LEWAT_SAJI].reverse().concat([[-0.4, -1.7]]); st.baristaFase = "kembali"; } break;
      case "kembali": if (susuri({ o, rute: st.baristaRute }, dt)) st.baristaFase = "diam"; break;
    }
    // panggilan berikutnya: gelas yang sudah di meja saji dan pemiliknya masih menunggu
    if (!st.panggil) { const s = gelasSaji.find((x) => x.milik && x.milik.fase === "tunggu"); if (s) st.panggil = s.milik; }
  }

  return {
    perbarui(waktu, dt) {
      for (const p of pel) perbaruiPelanggan(p, waktu, dt);
      perbaruiBarista(waktu, dt);
      hindari(api.semua());
      if (!st.kasir) { kasir.o.peran = null; kasir.o.ketuk = true; kasir.o.arah = -Math.PI / 2; } /* kasir menunggu sambil mengetuk tablet, bukan main HP */
    },
    sesudah(waktu, dt) { pindah.sesudah(dt, [barista, ...pel]); },
    keadaan: () => ({ pelanggan: pel.map((p) => [p.id, p.fase, p.o.peran ?? p.o.keadaan ?? p.o.bawa ?? ""]), barista: st.baristaFase, antre: antre.map((p) => p.id), pesanan: pesanan.map((p) => p.id), gelas: gelasSaji.map((s) => s.milik?.id ?? null) }),
  };
}

// ---------- benda berpindah tangan dan tempat ----------
// Benda di tangan mengikuti titik pegang tokoh tiap bingkai, dihitung SESUDAH tokoh diperbarui (sesudah()), jadi tidak
// tertinggal satu bingkai saat tokoh berjalan atau kamera berputar. Menaruh, mengambil, dan menyerahkan tidak lagi
// sembunyi-tampil: benda meluncur dari tangan ke tempatnya (atau sebaliknya, atau ke tangan tokoh lain) selama tangan
// menjangkau. Dulu benda di tangan dilewati saat tokoh terlihat dari belakang (tanganKanan kosong), jadi diam di tempat
// dan ditinggal tokoh yang berjalan; benda di meja muncul atau hilang tanpa disentuh.
const vk = new THREE.Vector3(), vA = new THREE.Vector3(), vB = new THREE.Vector3(), kotakU = new THREE.Box3();
const MAJU = 0.26; // > geseran papan tokoh ke kamera (0,2 m), sama dengan pegang3d.js
// titik pegang tokoh di dunia: tangan depan, atau tengah dua tangan (dua: kotak); tampak belakang memakai tangan yang
// diukur di balik badan. Digeser ke kamera seperti papan tokoh, kecuali tampak belakang (benda di depan dada).
function titikPegang(a, kam, keluar) {
  const T = a.w.titik(); if (!T) return false;
  const bel = T.pandang === "belakang", ka = T.tanganKanan ?? (bel ? T.tanganBelakang : null), ki = T.tanganKiri ?? (bel ? T.tanganKiriBelakang : null);
  if (!ka) return false;
  if (a.pegangDua && ki) keluar.copy(ka).add(ki).multiplyScalar(0.5); else keluar.copy(ka);
  keluar.y += a.pegangNaik ?? 0;
  if (kam && !bel) { kam.getWorldPosition(vk); keluar.lerp(vk, Math.min(0.5, MAJU / keluar.distanceTo(vk))); }
  return true;
}
const halus = (u) => u * u * (3 - 2 * u);
// pusat kotak benda dalam koordinat lokalnya, untuk menyamakan benda tangan dan benda tempat saat bertukar
function pusatLokal(ob) { ob.updateWorldMatrix(true, true); kotakU.setFromObject(ob, true); return ob.worldToLocal(kotakU.getCenter(new THREE.Vector3())); }
// geser ob supaya pusat kotaknya di titik dunia p
function taruhPusat(ob, pusat, p) { ob.updateWorldMatrix(true, false); const kini = ob.localToWorld(vA.copy(pusat)); const par = ob.parent; par.updateWorldMatrix(true, false); const a = par.worldToLocal(vB.copy(kini)), b = par.worldToLocal(vk.copy(p)); ob.position.add(b.sub(a)); }
// tempat: benda yang diam di dunia (gelas di meja, kotak di troli). Posisi asal dicatat sekali.
export function tempat(ob) { ob.userData.asal = { pos: ob.position.clone(), rot: ob.rotation.clone() }; ob.userData.pusat = null; return ob; }
const asalkan = (ob) => { ob.position.copy(ob.userData.asal.pos); ob.rotation.copy(ob.userData.asal.rot); };
function pusatTempat(ob, keluar) { asalkan(ob); ob.userData.pusat ??= pusatLokal(ob); ob.updateWorldMatrix(true, false); return ob.localToWorld(keluar.copy(ob.userData.pusat)); }

function buatPindahan(api) {
  const jalan = [], vT = new THREE.Vector3(), vP = new THREE.Vector3();
  // tempel benda tangan ke titik pegang; benda tangan dirakit dengan titik asal di tangan
  const tempel = (a, kam) => { const ob = a.pegang; if (!ob) return; if (!titikPegang(a, kam, vT)) return; ob.position.copy(vT); ob.rotation.set(0, Math.atan2(-Math.sin(a.o.arah), -Math.cos(a.o.arah)), 0); };
  // pusat benda tangan bila sedang dipegang a (benda boleh tersembunyi)
  const pusatTangan = (a, obTangan, kam, keluar) => { const simpan = a.pegang; a.pegang = obTangan; tempel(a, kam); a.pegang = simpan; obTangan.userData.pusat ??= pusatLokal(obTangan); obTangan.updateWorldMatrix(true, false); return obTangan.localToWorld(keluar.copy(obTangan.userData.pusat)); };
  return {
    pegang(a, ob, { dua = false, naik = 0 } = {}) { a.pegang = ob; a.pegangDua = dua; a.pegangNaik = naik; ob.visible = true; },
    lepas(a) { if (a.pegang) a.pegang.visible = false; a.pegang = null; },
    // tangan ke tempat: benda tempat muncul menggantikan benda tangan di posisi yang sama, lalu meluncur ke asalnya
    taruh(a, obTempat, lama, selesai) { const obT = a.pegang; obT.visible = false; a.pegang = null; obTempat.visible = true; jalan.push({ jenis: "taruh", a, obT, ob: obTempat, lama, t: 0, selesai }); },
    // tempat ke tangan
    ambil(a, obTempat, obTangan, { dua = false, naik = 0 } = {}, lama, selesai) { a.pegangDua = dua; a.pegangNaik = naik; jalan.push({ jenis: "ambil", a, obT: obTangan, ob: obTempat, lama, t: 0, selesai }); },
    // tangan ke tangan: benda yang sama meluncur dari titik pegang pemberi ke titik pegang penerima
    serah(a, b, lama, selesai) { const ob = a.pegang; a.pegang = null; jalan.push({ jenis: "serah", a, b, ob, lama, t: 0, selesai }); },
    sibuk: (a) => jalan.some((j) => j.a === a || j.b === a),
    sesudah(dt, aktor) {
      const kam = api.kamera?.();
      // benda di tangan dan yang sedang meluncur ditandai: tembus.js tidak menilainya sebagai benda yang menembus badan
      for (const a of aktor) { tempel(a, kam); if (a.pegang) a.pegang.userData.ditangan = true; }
      for (let i = jalan.length - 1; i >= 0; i--) {
        const j = jalan[i]; j.t += dt; j.ob.userData.ditangan = true; const u = Math.min(1, j.t / j.lama), s = halus(u);
        if (j.jenis === "serah") {
          const pa = titikPegang(j.a, kam, vT) ? vT.clone() : j.ob.position.clone(); j.b.pegangDua = j.a.pegangDua; j.b.pegangNaik = j.a.pegangNaik;
          if (titikPegang(j.b, kam, vP)) j.ob.position.copy(pa.lerp(vP, s));
        } else {
          pusatTangan(j.a, j.obT, kam, vT); pusatTempat(j.ob, vP);
          if (j.jenis === "taruh") taruhPusat(j.ob, j.ob.userData.pusat, vT.lerp(vP, s)); else taruhPusat(j.ob, j.ob.userData.pusat, vP.lerp(vT, s));
        }
        if (u < 1) continue;
        jalan.splice(i, 1);
        if (j.jenis === "taruh") { asalkan(j.ob); j.ob.userData.ditangan = false; }
        else if (j.jenis === "ambil") { asalkan(j.ob); j.ob.visible = false; j.ob.userData.ditangan = false; j.a.pegang = j.obT; j.obT.visible = true; tempel(j.a, kam); }
        else { j.b.pegang = j.ob; tempel(j.b, kam); }
        j.selesai?.();
      }
    },
  };
}

// ---------- naskah: mesin langkah untuk skenario gedung lain ----------
// Tiap tokoh menjalankan daftar langkah berulang. Langkah:
//   { ke: [[x, z], ...], bawa }       jalan menyusuri titik (bawa = benda/pose saat berjalan)
//   { arah }                          berbalik menghadap arah (Math.PI = ke kamera galeri)
//   { peran, lama, keadaan }          beraktivitas selama `lama` detik (peran = aktivitas katalog)
//   { kirim: "nama" }                 beri sinyal ke tokoh lain
//   { tunggu: "nama", peran }         diam (atau beraktivitas `peran`) sampai sinyal datang
//   { aksi: (waktu) => ... }          memindah benda: tampil/sembunyi/tempel ke tangan
//   { pegang: ob, dua, naik }         benda langsung di tangan (awal putaran, di luar layar)
//   { taruh: ob, peran, lama }        benda di tangan meluncur ke tempatnya (ob = benda tempat) selama tangan menjangkau
//   { ambil: [tempat, tangan], dua, naik, peran, lama }  sebaliknya
//   { serah: "nama", peran, lama }   benda di tangan meluncur ke tangan tokoh lain (yang menunggu dengan pose menerima)
// Benda 3D yang dipegang: aktor.pegang = Object3D, ditempel ke titik pegang tiap bingkai lewat buatPindahan.
function naskah(api, aktor) {
  const sinyal = new Set(), pindah = buatPindahan(api), namaAktor = Object.fromEntries(aktor.map((a) => [a.nama, a]));
  for (const a of aktor) { a.i = 0; a.t = 0; a.mulai = true; }
  const jalan = (a, waktu, dt) => {
    const o = a.o, L = a.langkah[a.i];
    if (a.mulai) { a.mulai = false; a.t = L.lama ?? 0;
      if (L.ke) { a.rute = L.ke.map((x) => [...x]); o.peran = null; o.keadaan = null; o.bawa = L.bawa ?? null; }
      if (L.peran !== undefined && !L.tunggu) { o.peran = L.peran; o.keadaan = L.keadaan ?? null; o.bawa = null; }
      if (L.tunggu) { o.peran = L.peran ?? null; o.bawa = null; }
      if (L.pegang) pindah.pegang(a, L.pegang, L);
      if (L.taruh) pindah.taruh(a, typeof L.taruh === "function" ? L.taruh() : L.taruh, L.lama);
      if (L.ambil) pindah.ambil(a, L.ambil[0], L.ambil[1], L, L.lama);
      if (L.serah) pindah.serah(a, namaAktor[L.serah], L.lama);
    }
    let selesai = true;
    if (L.ke) selesai = susuri(a, dt);
    else if (L.arah !== undefined) hadap(o, L.arah);
    else if (L.kirim) sinyal.add(L.kirim);
    else if (L.tunggu) { selesai = sinyal.has(L.tunggu); if (selesai) sinyal.delete(L.tunggu); if (a.arahDiam !== undefined) o.arah = a.arahDiam; o.gerak = 0; }
    else if (L.aksi) L.aksi(waktu, a);
    else if (L.lama !== undefined) { a.t -= dt; selesai = a.t <= 0; if (a.arahDiam !== undefined) o.arah = a.arahDiam; o.gerak = 0; }
    if (L.arah !== undefined) a.arahDiam = L.arah;
    if (L.ke) a.arahDiam = undefined;
    if (selesai) { a.i = (a.i + 1) % a.langkah.length; a.mulai = true; }
  };
  return {
    perbarui(waktu, dt) {
      for (const a of aktor) jalan(a, waktu, dt);
      hindari(aktor);
    },
    // sesudah tokoh diperbarui (titik tangan bingkai ini): benda di tangan dan benda yang sedang berpindah
    sesudah(waktu, dt) { pindah.sesudah(dt, aktor); },
    keadaan: () => aktor.map((a) => [a.nama, a.i, a.o.peran ?? a.o.bawa ?? (a.o.gerak ? "jalan" : "")]),
  };
}
// kelola: jenis benda 3D (pegang3d.js) yang dipegang skenario untuk tokoh ini; pegang3d tidak menggambarnya lagi dari
// pose, supaya benda tidak dobel atau tertinggal di tangan pemberi
// serempak 0: aktivitas mulai di bingkai langkahnya (tanpa jeda acak awal), supaya tangan menjangkau tepat saat benda
// mulai meluncur
const tokoh = (api, nama, pos, arah, langkah, lain = {}) => { const x = api.tambahTokoh({ pos: [...pos], arah, tanpaProp: true, kelola: lain.kelola ?? [], serempak: 0, seragam: lain.seragam }); return { ...x, nama, langkah, ...lain }; };
const tampil = (ob, ya) => () => { ob.visible = ya; };
const sisi = { kiri: Math.PI / 2, kanan: -Math.PI / 2, depan: Math.PI, belakang: 0 }; // arah hadap: ke -x, ke +x, ke kamera, menjauh

// Gudang: kurir membawa kotak, menyerahkan ke staf; staf menaruhnya di troli, memindai barcode, mengangkatnya lagi,
// membawa ke rak, menaruhnya di rak. Kotak satu benda yang berpindah: tangan kurir, tangan staf, troli, tangan, rak.
function gudang(api) {
  const rak = api.objek("rakTata", -3.0, -0.4, -Math.PI / 2); // muka rak ke +x
  api.objek("troli", -0.05, 0.25, -Math.PI / 2); // troli diparkir; pegangan ke +x (sisi staf)
  api.objek("tumpukanKotak", -3.0, 1.0, 0.4);
  const kotakTroli = tempat(kotakKarton(api.grup, -0.37, 0.36, 0.25, 0.3, 0.22, 0.26, 0.1, 2)); /* di atas kotak depan troli */ kotakTroli.visible = false;
  const kotakTangan = new THREE.Group(); kotakKarton(kotakTangan, 0, -0.12, 0, 0.3, 0.22, 0.26, 0, 2); api.grup.add(kotakTangan); kotakTangan.visible = false;
  // rak: kotak yang ditaruh staf mengisi slot berikutnya; rak penuh dikosongkan saat staf berjalan ke sana lagi
  const slotRak = rak.userData.ditaruh.map(tempat); let nRak = 0;
  const slotBerikut = () => { if (nRak >= slotRak.length) { slotRak.forEach((k) => (k.visible = false)); nRak = 0; } return slotRak[nRak++]; };
  const SERAH = [1.5, 0.35], TERIMA = [0.72, 0.35], RAK = [-2.28, -0.4]; /* 0,78 m: lengan bertemu di kotak, badan tidak bertumpuk */
  const KOTAK = { dua: true, naik: 0.04 };
  const kurir = tokoh(api, "kurir", [5.5, 1.6], sisi.kiri, [
    { pegang: kotakTangan, ...KOTAK },
    { ke: [[3.6, 1.2], SERAH], bawa: "kotak" }, { arah: sisi.kiri }, { kirim: "tiba" },
    { tunggu: "siap", peran: "bawaKotak" }, { peran: "serahKotak", lama: 0.8 }, /* lengan menjulur dulu, kotak ikut tangan */
    { serah: "staf", peran: "serahKotak", lama: 0.5 }, { kirim: "diterima" }, { peran: null, lama: 0.6 },
    { ke: [[3.6, 1.6], [5.6, 1.8]] }, { peran: null, lama: 5 },
  ], { kelola: ["kotak"] });
  const staf = tokoh(api, "staf", TERIMA, sisi.kanan, [
    { tunggu: "tiba", peran: "checklist" }, { peran: null, lama: 0.5 }, { arah: sisi.kanan }, { kirim: "siap" }, /* papan cek diturunkan dulu */
    { tunggu: "diterima", peran: "terimaKotak" }, { peran: "bawaKotak", lama: 0.5 },
    // kotak ditaruh di troli lalu dipindai, diangkat lagi
    { arah: sisi.kiri }, { taruh: kotakTroli, peran: "serahKotak", lama: 0.6 }, { peran: "scanBarcode", lama: 2.6 },
    { ambil: [kotakTroli, kotakTangan], ...KOTAK, peran: "serahKotak", lama: 0.6 }, { peran: "bawaKotak", lama: 0.3 },
    // dibawa ke rak (memutari troli), ditaruh di slot berikutnya
    { ke: [[0.5, 0.9], [-1.2, 0.9], RAK], bawa: "kotak" }, { arah: sisi.kiri }, { taruh: slotBerikut, peran: "taruhRak", lama: 0.8 }, { peran: null, lama: 1.2 },
    { ke: [[-1.2, 0.9], [0.5, 0.9], TERIMA] }, { arah: sisi.kanan },
  ], { kelola: ["kotak"] });
  return naskah(api, [kurir, staf]);
}

// Kantor: staf A memfotokopi, mengambil salinan dari nampan printer, membawanya ke meja B, menaruhnya; B menstempel
// salinan itu lalu memindahkannya ke tumpukan arsip di mejanya.
function kantor(api) {
  const printer = api.objek("printer", -2.6, -0.6, Math.PI / 2); // panel ke -x? sisi pemakai -z lokal ke -x dunia
  api.objek("mejaDokumen", 1.3, -0.62, 0); api.objek("kursiErgo", 1.3, -1.31, 0);
  const salinan = (g, y) => { kotak(g, 0.21, 0.03, 0.29, W.putih, 0, y, 0); kotak(g, 0.22, 0.012, 0.3, W.biru, 0, y - 0.005, 0); api.grup.add(g); g.visible = false; return g; };
  const salinanTangan = salinan(new THREE.Group(), -0.05), salinanTanganB = salinan(new THREE.Group(), -0.05);
  const salinanMeja = salinan(new THREE.Group(), 0); salinanMeja.position.set(1.62, 0.42, -0.7); salinanMeja.rotation.y = -0.3; tempat(salinanMeja);
  // nampan keluaran printer (lokal -0,1; 0,47; -0,36) dan tumpukan arsip di meja B (lokal -0,28; 0,42; -0,06)
  printer.updateWorldMatrix(true, false);
  const salinanNampan = salinan(new THREE.Group(), 0); salinanNampan.position.copy(printer.localToWorld(new THREE.Vector3(-0.1, 0.465, -0.36))); salinanNampan.rotation.y = Math.PI / 2; tempat(salinanNampan);
  const salinanArsip = salinan(new THREE.Group(), 0); salinanArsip.position.set(1.02, 0.43, -0.68); tempat(salinanArsip);
  const PRINTER = [-3.4, -0.6], MEJA_B = [1.75, -0.05]; /* di depan nampan keluaran kertas, bukan menembusnya */
  const A = tokoh(api, "A", PRINTER, sisi.kanan, [
    { arah: sisi.kanan }, { peran: "fotokopi", lama: 3.4 },
    { aksi: () => { printer.userData.ambilKertas(); salinanNampan.visible = true; } }, /* tumpukan nampan diganti benda yang bisa diambil, di tempat yang sama */
    { ambil: [salinanNampan, salinanTangan], peran: "taruhMeja", lama: 0.6 },
    { ke: [[-3.3, 0.2], [-2.2, 0.35], [0.9, 0.4], MEJA_B], bawa: "hp" }, { arah: sisi.belakang }, { peran: "ngobrol", lama: 1.4 },
    { taruh: salinanMeja, peran: "taruhMeja", lama: 0.6 }, { kirim: "datang" }, { peran: "ngobrol", lama: 1.2 },
    { ke: [[0.9, 0.4], [-2.2, 0.35], [-3.3, 0.2], PRINTER] },
  ], { kelola: ["hp"] });
  const B = tokoh(api, "B", [1.3, -1.21], sisi.depan, [
    { tunggu: "datang", peran: "hitung" }, { peran: "stempel", lama: 4.5 },
    { ambil: [salinanMeja, salinanTanganB], peran: "taruhMejaDuduk", lama: 0.6 }, { taruh: salinanArsip, peran: "taruhMejaDuduk", lama: 0.6 },
    { aksi: tampil(salinanArsip, false) }, /* menyatu dengan tumpukan arsip yang sudah ada di meja */
  ]);
  printer.userData.ctx = A;
  return naskah(api, [A, B]);
}

// Konten: asisten membawa produk ke meja foto, fotografer memotret (blitz), asisten membawa produk kembali.
function konten(api) {
  api.objek("mejaFoto", 0, -0.7, Math.PI); /* sisi fotografer ke +z, kertas latar di belakang produk */
  const sb = api.objek("softbox", -1.0, -0.35, Math.atan2(-1.2, 0.4)); /* 45 derajat dari samping, muka ke produk */
  const produk = new THREE.Group(); kotak(produk, 0.11, 0.15, 0.11, W.merah, 0, 0, 0); kotak(produk, 0.112, 0.03, 0.112, W.putih, 0, 0.1, 0); api.grup.add(produk);
  produk.position.set(0.22, 0.505, -0.72); produk.visible = false; tempat(produk);
  const produkTangan = new THREE.Group(); kotak(produkTangan, 0.11, 0.15, 0.11, W.merah, 0, -0.08, 0); kotak(produkTangan, 0.112, 0.03, 0.112, W.putih, 0, 0.02, 0); api.grup.add(produkTangan); produkTangan.visible = false;
  const FOTO = [0, -0.08], LETAK = [0.78, -0.66], GUDANG_P = [2.6, 0.8];
  // produk tidak pernah hilang: dibawa ke meja, diambil lagi, dipegang selama menunggu di gudang, lalu dibawa lagi
  const asisten = tokoh(api, "asisten", GUDANG_P, sisi.kiri, [
    { pegang: produkTangan },
    { ke: [[1.4, 0.4], [1.0, -0.3], LETAK], bawa: "hp" }, { arah: sisi.kiri },
    { taruh: produk, peran: "taruhMeja", lama: 0.6 }, { kirim: "siapFoto" },
    { ke: [[1.4, 0.5]] }, { arah: sisi.kiri }, { tunggu: "selesaiFoto", peran: "menunggu" },
    { ke: [[1.0, -0.3], LETAK] }, { arah: sisi.kiri }, { ambil: [produk, produkTangan], peran: "taruhMeja", lama: 0.6 },
    { ke: [[1.4, 0.4], GUDANG_P], bawa: "hp" }, { peran: null, lama: 2 },
  ], { kelola: ["hp"] });
  const fotografer = tokoh(api, "fotografer", FOTO, sisi.belakang, [
    { tunggu: "siapFoto", peran: "periksaDokumen" }, { arah: sisi.belakang }, { peran: "fotoProduk", lama: 6.5 }, { kirim: "selesaiFoto" },
  ]);
  sb.userData.ctx = fotografer;
  return naskah(api, [asisten, fotografer]);
}

// Lab IoT: teknisi A mengambil papan sirkuit dari boks, menyoldernya, membawanya ke meja uji; penguji B memeriksa
// dengan obeng lalu memasukkannya ke boks papan selesai.
function iot(api) {
  // r16: kursi dan tokoh 6 cm lebih jauh dari meja (tepi meja 0,26 m dari pinggul, dulu 0,20 m: meja masuk ke pangkuan,
  // alat/periksa-tembus.mjs). Sama di situs dan kantor.
  api.objek("mejaLab", -1.6, -0.6, 0); api.objek("kursiErgo", -1.6, -1.29, 0);
  api.objek("mejaUji", 1.6, -0.6, 0); api.objek("kursiErgoTerang", 1.6, -1.29, 0);
  const pcb = (y, tempel = true) => { const g = new THREE.Group(); kotak(g, 0.18, 0.012, 0.12, 0x2f6e4a, 0, y, 0); for (let i = 0; i < 4; i++) kotak(g, 0.025, 0.015, 0.02, W.hitam, -0.06 + i * 0.04, y + 0.012, 0); if (tempel) api.grup.add(g); g.visible = false; return g; };
  const pcbTangan = pcb(-0.04), pcbTanganB = pcb(-0.04);
  const di = (g, x, y, z) => { g.position.set(x, y, z); return tempat(g); };
  // boks komponen: papan baru di meja lab, papan selesai di meja uji; papan yang masuk boks tertutup dindingnya
  kotakKarton(api.grup, -2.2, 0.42, -0.78, 0.22, 0.1, 0.16, 0.2, 1); kotakKarton(api.grup, 2.15, 0.42, -0.78, 0.22, 0.1, 0.16, -0.2, 2);
  const pcbStok = di(pcb(0), -2.2, 0.47, -0.78), pcbSolder = di(pcb(0), -1.6, 0.42, -0.72), pcbMeja = di(pcb(0), 1.45, 0.42, -0.62), pcbSelesai = di(pcb(0), 2.15, 0.47, -0.78);
  const A = tokoh(api, "A", [-1.6, -1.19], sisi.depan, [
    { arah: sisi.depan }, { aksi: () => { pcbStok.visible = true; } }, { ambil: [pcbStok, pcbTangan], peran: "taruhMejaDuduk", lama: 0.6 }, { taruh: pcbSolder, peran: "taruhMejaDuduk", lama: 0.5 },
    { peran: "solder", lama: 5 }, { ambil: [pcbSolder, pcbTangan], peran: "taruhMejaDuduk", lama: 0.5 },
    { ke: [[-0.55, -1.19], [-0.55, 0.1], [1.3, 0.1]], bawa: "hp" }, /* keluar dari balik meja lab, ke depan meja uji */ { arah: sisi.belakang }, { peran: "ngobrol", lama: 1.0 },
    { taruh: pcbMeja, peran: "taruhMeja", lama: 0.6 }, { kirim: "papan" }, { peran: "ngobrol", lama: 1.0 },
    { ke: [[-0.55, 0.1], [-0.55, -1.19], [-1.6, -1.19]] },
  ], { kelola: ["hp"], seragam: "lab" });
  const B = tokoh(api, "B", [1.6, -1.19], sisi.depan, [
    { tunggu: "papan", peran: "rakitRobot" }, { peran: "obeng", lama: 5 },
    { ambil: [pcbMeja, pcbTanganB], peran: "taruhMejaDuduk", lama: 0.6 }, { taruh: pcbSelesai, peran: "taruhMejaDuduk", lama: 0.6 }, { aksi: tampil(pcbSelesai, false) },
  ]);
  return naskah(api, [A, B]);
}

// Studio situs: rekan membawakan kopi ke pengoding, menaruhnya di meja, ikut melihat layar, kembali ke pantri, lalu
// mengambil gelas kosongnya dan membawanya pulang ke pantri (putaran berikutnya: gelas diisi dan dibawa lagi).
function situs(api) {
  api.objek("mejaMonitor", 0, -0.6, 0); api.objek("kursiErgo", 0, -1.29, 0);
  const gelas = OBJEK.gelasKopi(); gelas.position.set(0.52, 0.42, -0.72); gelas.visible = false; api.grup.add(gelas); tempat(gelas);
  const gelasTangan = new THREE.Group(); const isi = OBJEK.gelasKopi(); isi.position.y = -0.07; gelasTangan.add(isi); api.grup.add(gelasTangan); gelasTangan.visible = false;
  const PANTRI = [3.2, 0.9], SAMPING = [0.75, -0.2];
  const rekan = tokoh(api, "rekan", PANTRI, sisi.kiri, [
    { pegang: gelasTangan },
    { ke: [[1.8, 0.5], SAMPING], bawa: "gelas" }, { arah: sisi.belakang }, { taruh: gelas, peran: "taruhMeja", lama: 0.6 },
    { kirim: "kopi" }, { peran: "ngobrol", lama: 3.5 },
    { ke: [[1.8, 0.5], PANTRI] }, { peran: "hp", lama: 5 },
    { ke: [[1.8, 0.5], SAMPING] }, { arah: sisi.belakang }, { ambil: [gelas, gelasTangan], peran: "taruhMeja", lama: 0.6 },
    { ke: [[1.8, 0.5], PANTRI], bawa: "gelas" }, { peran: null, lama: 1.5 },
  ], { kelola: ["gelas"] });
  const koder = tokoh(api, "koder", [0, -1.19], sisi.depan, [
    { tunggu: "kopi", peran: "koding" }, { peran: "pairProgramming", lama: 4 }, { peran: "koding", lama: 6 },
  ]);
  return naskah(api, [rekan, koder]);
}

export const SKENARIO = {
  kafe: { judul: "Skenario: Kafe", buat: kafe },
  gudang: { judul: "Skenario: Gudang", buat: gudang },
  kantor: { judul: "Skenario: Kantor", buat: kantor },
  konten: { judul: "Skenario: Konten", buat: konten },
  iot: { judul: "Skenario: Lab IoT", buat: iot },
  situs: { judul: "Skenario: Situs", buat: situs },
};
export function buatSkenario(nama, api) { return SKENARIO[nama]?.buat(api) ?? null; }
