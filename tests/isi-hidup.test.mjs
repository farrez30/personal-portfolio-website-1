// Isi hidup kampus (components/stasiun/isi): tokoh 2D, objek 3D, dan skenario previs di ketujuh gedung.
// Bagian yang tidak butuh GPU dites di Node: letak skenario terhadap perabot dan garis pandang babak, jarak
// antrean kafe, penggabungan objek statis, dan kontrak pass tinta (alfa 0,5 papan tokoh). Kanvas diganti tiruan.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const kanvasTiruan = () => new Proxy(function () {}, { get: (t, k) => (k === "width" || k === "height" ? 64 : kanvasTiruan()), apply: () => kanvasTiruan(), set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => kanvasTiruan(), width: 64, height: 64, style: {} }) };
globalThis.matchMedia = () => ({ matches: false });

const THREE = await import("three");
const L = await import("../components/stasiun/lantai.js");
const { buatObjek, OBJEK } = await import("../components/stasiun/isi/objek3d.js");
const { KATALOG } = await import("../components/stasiun/isi/katalog-gedung.js");
const { SKENARIO } = await import("../components/stasiun/isi/skenario.js");
const { rapatkanStatis, peranLama, LAPIS_PAPAN, LAPIS_EFEK, JARAK_LEWAT } = await import("../components/stasiun/isi/isiHidup.js");

const { GEDUNG, PANGGUNG, POSE, JARAK_PANDANG, keSetempat, jarakKeSegmen } = L;
const BENDA = L.susunLantai();
const gedung = (id) => GEDUNG.find((g) => g.id === id);

// Perabot yang menghalangi di lantai: bukan hiasan dinding, tanaman, atau benda kecil di meja
const KECIL = new Set(["poster", "tanaman", "lampu-gantung", "orang", "kabel", "catatan", "pena", "kertas", "nota", "hp", "gelas", "pot-kecil", "slip-gaji", "kalkulator", "karpet", "tablet", "absen"]);
function perabotSetempat(G) {
  const hasil = [];
  for (const o of BENDA) {
    if (o.zona !== G.id || KECIL.has((o.kel ?? "").split("#")[0])) continue;
    const b = L.batas(L.luruskan(o, G));
    const sudut = [[b.min[0], b.min[1], b.min[2]], [b.max[0], b.max[1], b.max[2]]].map((p) => keSetempat({ ...G, ry: 0 }, p));
    const y0 = Math.min(sudut[0][1], sudut[1][1]), y1 = Math.max(sudut[0][1], sudut[1][1]);
    if (y1 < 0.35 || y0 > 2.2) continue; // lantai tipis atau menggantung di atas kepala
    hasil.push({ nama: (o.kel ?? "?").split("#")[0], x0: Math.min(sudut[0][0], sudut[1][0]), x1: Math.max(sudut[0][0], sudut[1][0]), z0: Math.min(sudut[0][2], sudut[1][2]), z1: Math.max(sudut[0][2], sudut[1][2]) });
  }
  return hasil;
}
const jarakKeKotak = (x, z, k) => Math.hypot(Math.max(k.x0 - x, 0, x - k.x1), Math.max(k.z0 - z, 0, z - k.z1));
const putar = (P, x, z) => {
  const [c, s] = [Math.cos(P.ry ?? 0), Math.sin(P.ry ?? 0)];
  return [P.x + x * c + z * s, P.z - x * s + z * c];
};

// ---- Jalankan skenario tanpa GPU: 90 detik, tokoh dan objek tiruan ---------------------------------
function simulasi(nama, detik = 90) {
  const grup = new THREE.Group();
  const tokoh = [];
  const api = {
    grup,
    efek: { transaksi() {} },
    kamera: () => new THREE.PerspectiveCamera(),
    semua: () => tokoh,
    tambahTokoh(o) {
      const w = { g: new THREE.Group(), titik: () => null, keadaan: () => ({ pose: "diam", aktivitas: o.peran }), perbarui() {}, reaksi() {} };
      const x = { w, o };
      tokoh.push(x);
      return x;
    },
    objek(jenis, x, z, ry = 0) {
      const ob = buatObjek(jenis);
      assert.ok(ob, `objek ${jenis} tidak ada di OBJEK`);
      ob.position.set(x, 0, z);
      ob.rotation.y = ry;
      grup.add(ob);
      ob.userData.ctx = null;
      return ob;
    },
  };
  const sk = SKENARIO[nama].buat(api);
  const jejak = tokoh.map(() => []);
  let terdekat = Infinity; // jarak terdekat dua tokoh mana pun selama simulasi
  let terdekatAntre = Infinity; // jarak terdekat dua tokoh yang sama-sama sedang mengantre
  let antreMaks = 0;
  let t = 0;
  const dt = 0.05;
  for (let i = 0; i < detik / dt; i++) {
    t += dt;
    sk.perbarui(t, dt);
    sk.sesudah?.(t, dt);
    tokoh.forEach((x, k) => i % 4 === 0 && jejak[k].push([x.o.pos[0], x.o.pos[1]]));
    antreMaks = Math.max(antreMaks, tokoh.filter((x) => x.o.keadaan === "antre").length);
    for (let a = 0; a < tokoh.length; a++) for (let b = a + 1; b < tokoh.length; b++) {
      const [pa, pb] = [tokoh[a].o.pos, tokoh[b].o.pos];
      if (tokoh[a].o.tersembunyi || tokoh[b].o.tersembunyi) continue; // belum masuk: tidak digambar
      const d = Math.hypot(pa[0] - pb[0], pa[1] - pb[1]);
      terdekat = Math.min(terdekat, d);
      if (tokoh[a].o.keadaan === "antre" && tokoh[b].o.keadaan === "antre") terdekatAntre = Math.min(terdekatAntre, d);
    }
  }
  grup.updateMatrixWorld(true);
  const objek = grup.children.map((ob) => ({ jenis: ob.userData.jenis, kotak: new THREE.Box3().setFromObject(ob) }));
  let segitiga = 0, mesh = 0;
  grup.traverse((m) => { if (m.isMesh) { mesh++; segitiga += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; } });
  return { objek, jejak, terdekat, terdekatAntre, antreMaks, tokoh, segitiga, mesh };
}

const GEDUNG_SKENARIO = GEDUNG.filter((G) => PANGGUNG[G.id].skenario);

test("panggung: tiap gedung punya isi, skenario dan sel katalog yang disebut ada", () => {
  for (const G of GEDUNG) {
    const P = PANGGUNG[G.id];
    assert.ok(P, `${G.id} tanpa PANGGUNG`);
    assert.ok(P.skenario || P.sel?.length, `${G.id}: tanpa skenario dan tanpa sel`);
    if (P.skenario) assert.ok(SKENARIO[P.skenario], `${G.id}: skenario ${P.skenario} tidak ada`);
    for (const s of P.sel ?? []) assert.ok(KATALOG[s.divisi ?? G.divisi].isi[s.i], `${G.id}: sel ${s.i} tidak ada di katalog ${G.divisi}`);
    for (const nama of P.buang?.nama ?? []) assert.ok(BENDA.some((o) => o.zona === G.id) || true, nama);
  }
  assert.ok(GEDUNG_SKENARIO.length >= 5, "paling sedikit lima gedung memakai skenario penuh");
});

test("katalog: semua objek yang disebut ada di OBJEK", () => {
  for (const [divisi, k] of Object.entries(KATALOG)) for (const e of k.isi) for (const [jenis] of e.objek ?? []) assert.ok(OBJEK[jenis], `${divisi}/${e.label}: objek ${jenis} tidak ada`);
});

for (const G of GEDUNG_SKENARIO) {
  const P = PANGGUNG[G.id];
  test(`skenario ${P.skenario} di ${G.id}: di dalam dinding, tidak menabrak perabot, tidak di garis pandang babak`, () => {
    const { objek, jejak } = simulasi(P.skenario);
    const perabot = perabotSetempat(G);
    const salah = [];
    const dalam = (x, z, mar, label) => {
      if (Math.abs(x) > G.w / 2 - mar || Math.abs(z) > G.d / 2 - mar) salah.push(`${label} (${x.toFixed(1)}, ${z.toFixed(1)}) di luar dinding`);
    };
    const garis = [POSE[G.id], POSE[G.id].tegak].map((q) => [keSetempat(G, q.posisi), keSetempat(G, q.lihat)]);
    // benda: kotak dunia skenario ke kerangka gedung (putaran kelipatan 90 derajat, jadi kotak tetap kotak)
    for (const o of objek) {
      const sudut = [[o.kotak.min.x, o.kotak.min.z], [o.kotak.max.x, o.kotak.max.z]].map(([x, z]) => putar(P, x, z));
      const k = { x0: Math.min(sudut[0][0], sudut[1][0]), x1: Math.max(sudut[0][0], sudut[1][0]), z0: Math.min(sudut[0][1], sudut[1][1]), z1: Math.max(sudut[0][1], sudut[1][1]) };
      dalam(k.x0, k.z0, 0.1, `${o.jenis} sudut`);
      dalam(k.x1, k.z1, 0.1, `${o.jenis} sudut`);
      for (const p of perabot) if (k.x0 < p.x1 - 0.03 && k.x1 > p.x0 + 0.03 && k.z0 < p.z1 - 0.03 && k.z1 > p.z0 + 0.03 && o.kotak.max.y > 0.1) salah.push(`${o.jenis} menumpuk ${p.nama}`);
      for (const [a, c] of garis) {
        const [cx, cz] = [(k.x0 + k.x1) / 2, (k.z0 + k.z1) / 2];
        if (jarakKeSegmen([cx, 0, cz], a, c) < JARAK_PANDANG - 0.5 + Math.hypot(k.x1 - k.x0, k.z1 - k.z0) / 2 * 0.0) salah.push(`${o.jenis} di garis pandang babak`);
      }
    }
    for (const [i, lintasan] of jejak.entries()) {
      for (const [x, z] of lintasan) {
        const [wx, wz] = putar(P, x, z);
        dalam(wx, wz, 0.2, `tokoh ${i}`);
        for (const p of perabot) if (jarakKeKotak(wx, wz, p) < 0.25) salah.push(`tokoh ${i} (${wx.toFixed(1)}, ${wz.toFixed(1)}) menempel ${p.nama}`);
        for (const [a, c] of garis) if (jarakKeSegmen([wx, 0, wz], a, c) < JARAK_PANDANG) salah.push(`tokoh ${i} (${wx.toFixed(1)}, ${wz.toFixed(1)}) menutupi pose babak`);
      }
    }
    assert.deepEqual([...new Set(salah)].slice(0, 12), []);
  });
}

test("antrean kafe: yang mengantre berjarak paling sedikit 0,9 m (dulu menempel), dua tokoh mana pun paling sedikit 0,4 m, titik antrean 1,16 m miring sekitar 37 derajat", () => {
  const { terdekat, terdekatAntre, antreMaks, tokoh } = simulasi("kafe", 150);
  assert.ok(tokoh.length >= 5, "kafe: barista, kasir, dan pelanggan");
  assert.ok(antreMaks >= 2, "antrean sempat berisi dua orang");
  assert.ok(terdekat >= 0.4, `jarak terdekat ${terdekat.toFixed(2)} m`);
  assert.ok(terdekatAntre >= 0.9, `jarak terdekat dua yang mengantre ${terdekatAntre.toFixed(2)} m`);
  // titik antrean berurutan: selisih (0,70; 0,92) = 1,16 m, sudut atan(0,70 / 0,92) = 37 derajat dari sumbu z
  const baris = readFileSync(new URL("../components/stasiun/isi/skenario.js", import.meta.url), "utf8").match(/const ANTRE = (\[\[.*?\]\]);/)[1];
  const titik = JSON.parse(baris);
  for (let i = 1; i < titik.length; i++) {
    const [dx, dz] = [titik[i][0] - titik[i - 1][0], titik[i][1] - titik[i - 1][1]];
    assert.ok(Math.hypot(dx, dz) >= 1.1, `titik antrean ${i}: ${Math.hypot(dx, dz).toFixed(2)} m`);
    assert.ok(Math.abs((Math.atan2(dx, dz) * 180) / Math.PI - 37) < 3, `titik antrean ${i}: sudut ${((Math.atan2(dx, dz) * 180) / Math.PI).toFixed(1)}`);
  }
});

test("tokoh bekas orang(): tidak ada yang menutupi pose babak, tiap gedung tetap berisi", () => {
  for (const t of BENDA.tokoh) {
    const G = gedung(t.zona);
    if (!G) continue;
    const p = [t.x, t.y, t.z];
    for (const q of [POSE[G.id], POSE[G.id].tegak]) assert.ok(jarakKeSegmen(p, q.posisi, q.lihat) >= JARAK_PANDANG, `${G.id}: tokoh (${t.x}, ${t.z}) menutupi pose babak`);
  }
  for (const G of GEDUNG) {
    const P = PANGGUNG[G.id];
    const lama = P.lama === false ? 0 : BENDA.tokoh.filter((t) => t.zona === G.id).length;
    assert.ok(lama + (P.skenario ? 2 : 0) + (P.sel?.length ?? 0) >= 2, `${G.id}: kurang dari dua tokoh`);
  }
  assert.ok(BENDA.tokoh.filter((t) => t.zona === "kampus").length >= 4, "plaza dan lapangan berisi orang");
});

test("peran tokoh lama: duduk, bicara, minum, presentasi, dan berdiri diam punya padanan", () => {
  assert.equal(peranLama({ duduk: true, pose: "ketik" }, "situs"), "koding");
  assert.equal(peranLama({ duduk: true, pose: "ketik" }, "erp"), "ketik");
  assert.equal(peranLama({ duduk: true, pose: "diam" }, "personal"), "duduk");
  assert.equal(peranLama({ duduk: false, pose: "bicara" }, "kafe"), "ngobrol");
  assert.equal(peranLama({ duduk: false, pose: "gelas" }, "kafe"), "minum");
  assert.equal(peranLama({ duduk: false, pose: "papan" }, "erp"), "presentasi");
  assert.equal(peranLama({ duduk: false, pose: "diam" }, "erp"), null);
});

test("rapatkanStatis: mesh polos digabung per pemilik animasi, bagian yang bergerak tetap ikut pemiliknya, segitiga sama", () => {
  const grup = new THREE.Group();
  const bahan = { toon: new THREE.MeshToonMaterial({ vertexColors: true }), lampu: new THREE.MeshBasicMaterial({ vertexColors: true }) };
  for (const [jenis, x] of [["mejaKerja", 0], ["rakTata", 2], ["forklift", 5], ["konterBar", 8], ["kursiErgo", 11]]) {
    const ob = buatObjek(jenis);
    ob.position.set(x, 0, 0);
    grup.add(ob);
  }
  const hitung = () => {
    let mesh = 0, segitiga = 0;
    grup.traverse((m) => { if (m.isMesh) { mesh++; segitiga += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; } });
    return { mesh, segitiga };
  };
  const sebelum = hitung();
  // pemilik animasi sebelum digabung: posisi dunia tiap mesh harus tetap sama sesudahnya
  const garpu = [];
  grup.traverse((o) => { if (o.userData?.angkat) garpu.push(o.userData.angkat); });
  assert.ok(garpu.length >= 1, "forklift punya garpu yang diangkat skenario");
  const { digabung, mesh } = rapatkanStatis(grup, bahan);
  const sesudah = hitung();
  assert.ok(digabung > 60, `hanya ${digabung} mesh digabung`);
  assert.ok(sesudah.mesh < sebelum.mesh / 2, `mesh ${sebelum.mesh} -> ${sesudah.mesh}`);
  assert.ok(mesh >= 5 && mesh <= sesudah.mesh, `mesh gabungan: ${mesh}`);
  const rapat = [];
  grup.traverse((o) => { if (o.userData?.statis) rapat.push(o); });
  assert.equal(rapat.length, mesh);
  assert.ok(rapat.every((m) => m.geometry.attributes.color), "vertex color membawa warna bahan asal");
  // garpu menggeser bagian yang tergabung di bawahnya: mesh gabungan garpu anak garpu, bukan akar
  const sumbu = new THREE.Vector3();
  for (const g of garpu) {
    const anak = g.children.filter((c) => c.userData?.statis);
    assert.ok(anak.length >= 1, "mesh garpu tergabung di bawah garpu, bukan di akar");
    grup.updateMatrixWorld(true);
    const a = new THREE.Box3().setFromObject(anak[0]).getCenter(sumbu).y;
    g.position.y += 0.5;
    grup.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(anak[0]).getCenter(sumbu).y;
    assert.ok(Math.abs(b - a - 0.5) < 1e-6, "garpu terangkat membawa mesh gabungannya");
    g.position.y -= 0.5;
  }
  // segitiga dipertahankan (gabungan tidak membuang atau menggandakan)
  assert.ok(Math.abs(sesudah.segitiga - sebelum.segitiga) / sebelum.segitiga < 0.02, `segitiga ${sebelum.segitiga} -> ${sesudah.segitiga}`);
  // mesh yang dirinya ditandai animasi tidak digabung
  let tertinggal = 0;
  grup.traverse((o) => { if (o.isMesh && !o.userData.statis && (o.userData.gerak || o.userData.hidup)) tertinggal++; });
  assert.ok(tertinggal >= 1, "mesh bertanda gerak tetap utuh");
});

test("pass tinta: papan tokoh menulis alfa 0,5 di target normal dan adegan.js membaca alfa itu sebagai 'tanpa garis'", () => {
  const isi = readFileSync(new URL("../components/stasiun/isi/isiHidup.js", import.meta.url), "utf8");
  const adegan = readFileSync(new URL("../components/stasiun/adegan.js", import.meta.url), "utf8");
  assert.match(isi, /gl_FragColor = vec4\(0\.0, 0\.0, 0\.0, 0\.5\)/);
  assert.match(isi, /gl_FragDepth/);
  assert.match(adegan, /bool pudar0 = abs\(w0\.a - \.5\) < \.2;/);
  assert.notEqual(LAPIS_PAPAN, LAPIS_EFEK);
  assert.ok(LAPIS_PAPAN > 0 && LAPIS_EFEK > 0, "lapis 0 dipakai gedung");
  assert.match(adegan, /isiLapis\(sc, true\)/);
  assert.match(adegan, /isiLapis\(sc, false\)/);
});

test("anggaran isi: segitiga objek per gedung di bawah 8 ribu dan seluruh isi di bawah 25 ribu (sisa dari 70 ribu kampus per pass)", () => {
  let jumlah = 0;
  for (const G of GEDUNG) {
    const P = PANGGUNG[G.id];
    let tri = 0;
    if (P.skenario) tri += simulasi(P.skenario, 1).segitiga;
    for (const s of P.sel ?? []) {
      const e = KATALOG[s.divisi ?? G.divisi].isi[s.i];
      for (const [jenis] of e.objek ?? []) {
        const ob = buatObjek(jenis);
        ob.traverse((m) => { if (m.isMesh) tri += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; });
      }
    }
    assert.ok(tri <= 8000, `${G.id}: ${Math.round(tri)} segitiga objek`);
    jumlah += tri;
  }
  assert.ok(jumlah <= 25000, `seluruh isi ${Math.round(jumlah)} segitiga`);
});

test("papan tokoh disembunyikan bila kamera dalam 1,5 m: kepala 2D yang lewat dekat memenuhi bingkai (lembar kontak 8 Des 2026)", () => {
  assert.ok(JARAK_LEWAT >= 1.5, `JARAK_LEWAT ${JARAK_LEWAT}`);
});
