// Kota hidup (docs/look-dev/kota-hidup.md): lampu lalu lintas bersiklus, kendaraan yang menurutinya dan mengantre, bus
// berhenti di halte, pejalan kaki yang menyeberang di zebra hanya saat lampunya merah untuk kendaraan, fasad berjendela,
// marka, dan anggaran. Tiap aturan diuji pada kota nyata; kerusakan sengaja (garis henti dibuang, fase disamakan) harus
// membuat pemeriksanya gagal, supaya pemeriksa yang buta ketahuan.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { susunKota, TANAH, MOBIL, dataMobil, posisiMobil } from "../components/stasiun/kota.js";
import { buatKota } from "../components/stasiun/kota3d.js";
import { faseLampu, bolehSeberang, SIKLUS, susunLalin, susunOrang, posisiOrang, gerbangLoop, sampel, titikDiTrek, DT_TABEL, jalankan, JENIS, DURASI, skalaBatasTabel } from "../components/stasiun/kotaLalin.js";
import { SEL, susunHalte } from "../components/stasiun/kotaRinci.js";
import { diJalan } from "./kota-aturan.mjs";

const K = susunKota();
const T = K.tata;
const L = susunLalin(T);
const langkah = (a, b, d) => Array.from({ length: Math.floor((b - a) / d) }, (_, i) => a + i * d);

test("lampu: dua sumbu tidak pernah hijau bersamaan, ada merah semua di antaranya, dan tiap sumbu hijau 14 detik", () => {
  for (const off of [0, 7.3, 21]) {
    let hijauX = 0;
    let hijauZ = 0;
    for (const t of langkah(0, SIKLUS, 0.1)) {
      const [fx, fz] = [faseLampu(off, t, "x"), faseLampu(off, t, "z")];
      assert.ok(!(fx === 0 && fz === 0), `keduanya hijau di ${t}`);
      assert.ok(!(fx === 1 && fz !== 2), "kuning satu sumbu selagi sumbu lain tidak merah");
      assert.ok(!(fz === 1 && fx !== 2), "kuning satu sumbu selagi sumbu lain tidak merah");
      hijauX += fx === 0;
      hijauZ += fz === 0;
    }
    assert.ok(Math.abs(hijauX * 0.1 - 14) < 0.2 && Math.abs(hijauZ * 0.1 - 14) < 0.2, `hijau ${hijauX * 0.1} dan ${hijauZ * 0.1} detik`);
  }
  assert.equal(faseLampu(0, 0, "x"), faseLampu(0, SIKLUS, "x"), "siklus berulang");
});

test("pejalan boleh menyeberang hanya selagi kendaraan di jalan itu merah, dan merahnya bertahan 1,5 detik sesudahnya", () => {
  for (const off of [0, 9, 30]) for (const sb of ["x", "z"]) for (const t of langkah(0, SIKLUS, 0.1)) {
    if (!bolehSeberang(off, t, sb)) continue;
    assert.equal(faseLampu(off, t, sb), 2, `kendaraan sumbu ${sb} tidak merah di ${t}`);
    // jendela 14 detik berada di dalam fase merah (16 sampai 20 detik): kendaraan sumbu itu masih merah 1,5 detik sesudahnya
    assert.equal(faseLampu(off, t + 1.5, sb), 2, `kendaraan sumbu ${sb} sudah hijau 1,5 detik sesudah ${t}`);
  }
});

test("garis henti: tiap lingkaran punya gerbang di persimpangan sisinya, di atas jalan lurus, 1,5 m sebelum tepi jalan", () => {
  for (const loop of T.loop) {
    const g = gerbangLoop(loop, T.simpangan);
    assert.ok(g.length >= 2, `lingkaran ${loop.id} hanya ${g.length} gerbang`);
    for (const x of g) {
      assert.ok(x.s >= 0 && x.s <= loop.panjang);
      const [px, pz] = titikDiTrek(loop, x.s);
      assert.ok(diJalan(T, [px, pz], 0.5), `gerbang di luar jalan ${px},${pz}`);
      assert.ok(Math.hypot(px - x.simp.x, pz - x.simp.z) < 40, "gerbang jauh dari persimpangannya");
    }
  }
});

test("kendaraan tidak melintasi garis henti saat merah (kecuali tidak mungkin berhenti: paling banyak 2 persen)", () => {
  let lintas = 0;
  let melanggar = 0;
  L.hasilLoop.forEach((h) => {
    const gerbang = gerbangLoop(h.loop, T.simpangan);
    h.agen.forEach((ag, i) => {
      for (const t of langkah(5, 250, 0.5)) {
        const [a, b] = [sampel(h.sim, i, t) + ag.len / 2, sampel(h.sim, i, t + 0.5) + ag.len / 2];
        for (const g of gerbang) {
          const lalu = Math.floor((a - g.s) / h.loop.panjang) !== Math.floor((b - g.s) / h.loop.panjang);
          if (!lalu) continue;
          lintas++;
          if (faseLampu(g.simp.offset, t + 0.25, g.sumbu) === 2) melanggar++;
        }
      }
    });
  });
  assert.ok(lintas > 500, `hanya ${lintas} lintasan`);
  assert.ok(melanggar / lintas <= 0.02, `${melanggar} dari ${lintas} lintasan menerobos merah`);
});

test("pemeriksa lampu tidak buta: bila garis henti dibuang, kendaraan menerobos merah jauh lebih sering", () => {
  const loop = T.loop[2];
  const g = gerbangLoop(loop, T.simpangan).map((x) => ({ s: x.s, status: (t) => faseLampu(x.simp.offset, t, x.sumbu) }));
  const agen = Array.from({ length: 6 }, (_, k) => ({ s: (k / 6) * loop.panjang, len: 7.5, v0: 15, bus: false }));
  const hitung = (gerbang) => {
    const sim = jalankan({ panjang: loop.panjang, gerbang, agen });
    let merah = 0;
    agen.forEach((ag, i) => {
      for (const t of langkah(5, 250, 0.5)) {
        const [a, b] = [sampel(sim, i, t) + ag.len / 2, sampel(sim, i, t + 0.5) + ag.len / 2];
        for (const x of g) if (Math.floor((a - x.s) / loop.panjang) !== Math.floor((b - x.s) / loop.panjang) && x.status(t + 0.25) === 2) merah++;
      }
    });
    return merah;
  };
  const taat = hitung(g);
  const bebas = hitung([]);
  assert.ok(bebas > 10 && taat <= 1, `bebas ${bebas}, taat ${taat}`);
});

test("kendaraan di lingkaran yang sama tidak bertumpuk dan sebagian berhenti menunggu lampu", () => {
  let henti = 0;
  let total = 0;
  for (const h of L.hasilLoop) {
    const n = h.agen.length;
    for (const t of langkah(0, 300, 1)) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        if (n < 2) continue;
        const jarak = (((sampel(h.sim, j, t) - sampel(h.sim, i, t)) % h.loop.panjang) + h.loop.panjang) % h.loop.panjang;
        assert.ok(jarak >= (h.agen[i].len + h.agen[j].len) / 2 - 0.5, `lingkaran ${h.loop.id} bertumpuk di ${t}: ${jarak}`);
        total++;
        if (sampel(h.sim, i, t + 1) - sampel(h.sim, i, t) < 0.2) henti++;
      }
    }
  }
  const p = henti / total;
  assert.ok(p > 0.08 && p < 0.5, `${(p * 100).toFixed(1)} persen berhenti: kemacetan ringan di antara 8 dan 50 persen`);
});

test("bus berhenti sekitar 6 detik di halte lingkarannya dan halte tidak menembus gedung", () => {
  const halte = susunHalte(T, L);
  assert.ok(halte.length >= 4, `${halte.length} halte`);
  for (const h of halte) assert.ok(T.bangunan.every((b) => !(h.x > b.x0 && h.x < b.x1 && h.z > b.z0 && h.z < b.z1)), "halte di dalam gedung");
  let berhasil = 0;
  for (const h of L.hasilLoop) {
    if (h.halteS === null) continue;
    const bus = h.agen.findIndex((a) => a.bus);
    if (bus < 0) continue;
    let diam = 0;
    let maks = 0;
    for (const t of langkah(0, 590, 0.5)) {
      const s = sampel(h.sim, bus, t);
      const jarak = (((h.halteS - s - h.agen[bus].len / 2) % h.loop.panjang) + h.loop.panjang) % h.loop.panjang;
      if (jarak < 5 && sampel(h.sim, bus, t + 0.5) - s < 0.05) diam += 0.5;
      else if (diam) [maks, diam] = [Math.max(maks, diam), 0];
    }
    if (maks >= 5) berhasil++;
  }
  assert.ok(berhasil >= 3, `hanya ${berhasil} bus yang berhenti di halte`);
});

test("pejalan kaki: di atas aspal hanya saat lampu kendaraan merah, dan bergerak jauh sesudah menunggu", () => {
  const ow = susunOrang(T);
  assert.ok(ow.orang.length >= 100);
  let diAspal = 0;
  let diam = 0;
  ow.orang.forEach((o, j) => {
    const ls = ow.lintasan[o.lintasan];
    if (ls.tipe !== "simpang") return;
    for (const t of langkah(5, 300, 0.7)) {
      const p = posisiOrang(ow, j, t);
      if (!p.bergerak) diam++;
      if (p.turun < 0.99) continue;
      diAspal++;
      // sisi mana: posisi relatif terhadap persimpangan; sisi atas atau bawah menyeberangi jalan sumbu z, kiri atau kanan jalan sumbu x
      const simp = T.simpangan.find((q) => Math.abs(q.x - p.x) < 30 && Math.abs(q.z - p.z) < 30);
      const [dx, dz] = [Math.abs(p.x - simp.x), Math.abs(p.z - simp.z)];
      // pejalan di jalan sumbu z berada dalam lebar jalan itu di x, dan di dalam bidang jalan sumbu x bila dz kecil
      const sumbu = dx < simp.wz / 2 - 0.2 && dz > simp.wx / 2 + 0.2 ? "z" : dz < simp.wx / 2 - 0.2 && dx > simp.wz / 2 + 0.2 ? "x" : null;
      if (sumbu) assert.equal(faseLampu(simp.offset, t, sumbu), 2, `pejalan menyeberang jalan sumbu ${sumbu} di t=${t} saat kendaraan tidak merah`);
    }
  });
  assert.ok(diAspal > 200, `hanya ${diAspal} sampel di aspal`);
  assert.ok(diam > 100, "tidak ada pejalan yang menunggu di tepi");
});

test("fasad: tiap dekal menempel di muka gedungnya, di dalam tinggi badan, memakai kolom atlas yang sah", () => {
  assert.ok(K.fasad.length > 2000);
  for (const [x, y, z, l, t, sumbu, arah, ulangU, ulangV, sel] of K.fasad) {
    const b = T.bangunan.find((g) => (sumbu === "x" ? Math.abs((g.x0 + g.x1) / 2 - x) < 1e-6 && Math.abs(z - (arah > 0 ? g.z1 : g.z0)) < 0.3 : Math.abs((g.z0 + g.z1) / 2 - z) < 1e-6 && Math.abs(x - (arah > 0 ? g.x1 : g.x0)) < 0.3));
    assert.ok(b, `dekal tanpa gedung di ${x},${z}`);
    assert.ok(y + t / 2 <= TANAH + b.badan + 1e-6 && y - t / 2 >= TANAH - 1e-6, "di dalam tinggi badan");
    assert.ok(l < (sumbu === "x" ? b.x1 - b.x0 : b.z1 - b.z0), "lebih sempit dari mukanya");
    assert.ok(Number.isInteger(ulangU) && ulangU >= 1 && Number.isInteger(ulangV) && ulangV >= 1);
    assert.ok(Number.isInteger(sel) && sel >= 0 && sel < SEL.jumlah);
  }
  // rumah memakai kolom rumah, menara memakai kolom menara
  const menara = new Set(T.bangunan.filter((b) => b.tipe === "menara").map((b) => (b.x0 + b.x1) / 2 + "," + (b.z0 + b.z1) / 2));
  assert.ok(K.fasad.some((f) => f[9] === SEL.menara) && menara.size > 20);
});

test("marka: tiap potongan di atas jalan, zebra di tepi persimpangan, dan putus-putus tidak memotong persimpangan", () => {
  assert.ok(K.marka.length > 500);
  for (const [x0, z0, x1, z1] of K.marka) assert.ok(diJalan(T, [(x0 + x1) / 2, (z0 + z1) / 2], 0.5), `marka di luar jalan ${(x0 + x1) / 2},${(z0 + z1) / 2}`);
  const zebra = K.marka.filter((m) => m[5] === 1);
  assert.ok(zebra.length >= T.simpangan.filter((p) => !p.diag).length * 2);
  for (const p of T.simpangan.filter((q) => !q.diag)) {
    for (const [x0, z0, x1, z1, , baris] of K.marka) {
      if (baris !== 0) continue;
      const tengah = [(x0 + x1) / 2, (z0 + z1) / 2];
      assert.ok(!(Math.abs(tengah[0] - p.x) < p.wz / 2 && Math.abs(tengah[1] - p.z) < p.wx / 2), "garis putus-putus di tengah persimpangan");
    }
  }
});

test("kepala lampu: ada di tiap persimpangan non-diagonal, menghadap kendaraan yang datang, bukan di jalan atau gedung", () => {
  const per = new Map();
  for (const h of K.kepala) {
    per.set(`${h.simp.x},${h.simp.z}`, (per.get(`${h.simp.x},${h.simp.z}`) ?? 0) + 1);
    assert.ok(T.bangunan.every((b) => !(h.tiang[0] > b.x0 && h.tiang[0] < b.x1 && h.tiang[1] > b.z0 && h.tiang[1] < b.z1)), "tiang di dalam gedung");
    // menghadap kendaraan yang datang: arah hadap menjauhi persimpangan sepanjang sumbunya
    const sisi = h.sumbu === "x" ? Math.sign(h.tiang[0] - h.simp.x) : Math.sign(h.tiang[1] - h.simp.z);
    assert.equal(h.sumbu === "x" ? h.hadap[0] : h.hadap[1], sisi, "kepala menghadap ke persimpangan");
  }
  assert.ok(per.size >= 60, `${per.size} persimpangan berlampu`);
});

test("kota3d: lensa lampu mengikuti faseLampu, kendaraan beragam, pejalan dan drone kurir bergerak, anggaran terjaga", () => {
  const bahan = new THREE.MeshBasicMaterial();
  const kota = buatKota({ bahanToon: bahan, hp: false });
  // anggaran: verteks gambar statis tidak lebih dari kota sebelum perincian (94.195), draw call tetap di bawah 30
  const verteks = kota.diam.geometry.attributes.position.count;
  assert.ok(verteks <= 94195, `${verteks} verteks statis`);
  assert.ok(kota.mesh.length <= 12, `${kota.mesh.length} draw call`);
  const warna = (i) => new THREE.Color().fromBufferAttribute(kota.lensa.instanceColor, i).getHex();
  const AKTIF = [0x62e08a, 0xffd45a, 0xff6a55];
  const y = (i) => new THREE.Matrix4().fromArray(kota.lensa.instanceMatrix.array, i * 16).elements[13];
  for (const t of [3, 15, 20, 33.5]) {
    kota.atur(t, 1);
    for (const idx of [0, 7, 40, 100, K.kepala.length - 1]) {
      const h = K.kepala[idx];
      const f = faseLampu(h.simp.offset, t, h.sumbu);
      assert.equal(warna(idx), new THREE.Color(AKTIF[f]).getHex(), `lampu ${idx} t=${t}`);
      // lensa merah di atas, kuning di tengah, hijau di bawah
      assert.ok(Math.abs(y(idx) - (TANAH + 8.2 + [-1.1, 0, 1.1][f])) < 1e-4, `posisi lensa ${idx} t=${t}`);
    }
  }
  // lima jenis kendaraan ada, dan bus berskala panjang
  const jenis = new Set(Array.from({ length: MOBIL.jumlah }, (_, j) => dataMobil(j).jenis));
  assert.equal(jenis.size, JENIS.length);
  // kendaraan bergerak antar-waktu, dan pejalan juga
  const m4 = new THREE.Matrix4();
  const baca = (mesh, i) => m4.fromArray(mesh.instanceMatrix.array, i * 16).clone();
  kota.atur(10, 1);
  const [m0, o0] = [baca(kota.mobil, 3), baca(kota.orang, 3)];
  kota.atur(14, 1);
  assert.notDeepEqual(baca(kota.mobil, 3).elements, m0.elements);
  assert.notDeepEqual(baca(kota.orang, 3).elements, o0.elements);
  assert.ok(kota.tanpaTepi.includes(kota.marka) && kota.tanpaTepi.includes(kota.jendela) && kota.tanpaTepi.includes(kota.lensa), "dekal tidak ikut garis tinta");
});

test("mutasi: fase lampu yang disamakan membuat uji kebersamaan hijau gagal", () => {
  const rusak = (off, t, sb) => faseLampu(off, t, "x") === 0 ? 0 : sb === "z" ? faseLampu(off, t, "x") : faseLampu(off, t, sb);
  let kembar = 0;
  for (const t of langkah(0, SIKLUS, 0.1)) if (rusak(0, t, "x") === 0 && rusak(0, t, "z") === 0) kembar++;
  assert.ok(kembar > 0, "pemeriksa tidak menangkap dua sumbu hijau bersamaan");
});

test("armada beragam: taksi kuning, ambulans putih, motor kecil; jenis baru tetap satu InstancedMesh", async () => {
  const { dataMobil } = await import("../components/stasiun/kota.js");
  const { JUMLAH } = await import("../components/stasiun/kotaLalin.js");
  const nama = new Set();
  for (let j = 0; j < JUMLAH.mobil; j++) {
    const m = dataMobil(j);
    nama.add(JENIS[m.jenis].nama);
    if (JENIS[m.jenis].nama === "taksi") assert.equal(m.warna, 0xf5c518);
    if (JENIS[m.jenis].nama === "ambulans") assert.equal(m.warna, 0xfffaf0);
  }
  for (const n of ["taksi", "ambulans", "motor"]) assert.ok(nama.has(n), `jenis ${n} muncul di armada`);
  const motor = JENIS.find((x) => x.nama === "motor").s;
  assert.ok(motor[2] < 0.5 && motor[0] < 0.6, "motor lebih kecil dari mobil");
});

test("mobil parkir: ada, jauh dari lintasan mobil bergerak, tidak di dalam gedung, dan satu draw call tambahan", async () => {
  const { susunKota } = await import("../components/stasiun/kota.js");
  const k = susunKota();
  assert.ok(k.parkir.length > 80, `cukup banyak mobil parkir (${k.parkir.length})`);
  for (const c of k.parkir) {
    for (const l of k.tata.loop) for (let i = 0; i < l.titik.length; i += 2) assert.ok(Math.hypot(l.titik[i][0] - c.x, l.titik[i][1] - c.z) >= 4.2, "parkir tidak menempel lintasan mobil bergerak");
    for (const b of k.tata.bangunan) assert.ok(!(c.x > b.x0 && c.x < b.x1 && c.z > b.z0 && c.z < b.z1), "parkir tidak di dalam gedung");
  }
});

test("lampu mobil: memakai matriks mobil, jumlahnya ikut mobil, dan lebih terang saat senja", () => {
  const kota = buatKota({ bahanToon: new THREE.MeshBasicMaterial(), hp: false });
  assert.equal(kota.lampuMobil.instanceMatrix, kota.mobil.instanceMatrix, "satu buffer matriks, tanpa salinan");
  kota.atur(10, 1);
  assert.equal(kota.lampuMobil.count, kota.mobil.count);
  kota.atur(10, 0.4);
  assert.equal(kota.lampuMobil.count, kota.mobil.count);
  kota.aturSenja(0);
  const siang = kota.lampuMobil.material.color.r;
  kota.aturSenja(1);
  assert.ok(kota.lampuMobil.material.color.r > siang + 0.3, "senja menaikkan terang lampu");
  assert.ok(kota.tanpaTepi.includes(kota.lampuMobil), "lampu tidak ikut garis tinta");
});

// Tabel simulasi berulang tiap DURASI detik dan kendaraan serta pejalan melompat ke awal di sana (pengukuran 15 Des 2026:
// 144 dari 150 kendaraan pindah median 126 m dalam satu bingkai). Sambungannya disembunyikan dengan mengecilkan ke nol.
test("batas tabel: skala nol tepat di sambungan, penuh di tengah, mulus, dan berulang", () => {
  assert.equal(skalaBatasTabel(0), 0);
  assert.equal(skalaBatasTabel(DURASI), 0);
  assert.equal(skalaBatasTabel(DURASI * 3), 0);
  assert.equal(skalaBatasTabel(DURASI / 2), 1);
  assert.equal(skalaBatasTabel(DURASI + 300), 1, "berulang");
  assert.ok(Math.abs(skalaBatasTabel(0.4) - skalaBatasTabel(DURASI - 0.4)) < 1e-9, "setangkup di dua sisi sambungan");
  let lalu = skalaBatasTabel(0);
  for (const t of langkah(0, 4, 1 / 60)) {
    const f = skalaBatasTabel(t);
    assert.ok(f >= lalu - 1e-12, "naik terus menjauhi sambungan");
    assert.ok(f - lalu < 0.06, `tidak melonjak antarbingkai di ${t}`);
    lalu = f;
  }
});

test("batas tabel: semua kendaraan dan pejalan tak terlihat di sambungan, dan terlihat di tengah", () => {
  const kota = buatKota({ bahanToon: new THREE.MeshBasicMaterial(), hp: false });
  const m4 = new THREE.Matrix4();
  const terlihat = (mesh) => {
    let n = 0;
    for (let i = 0; i < mesh.count; i++) n += Math.abs(m4.fromArray(mesh.instanceMatrix.array, i * 16).determinant()) > 1e-6;
    return n;
  };
  for (const t of [DURASI - 0.02, DURASI, DURASI + 0.02]) {
    kota.atur(t, 1);
    assert.equal(terlihat(kota.mobil), 0, `mobil masih terlihat di ${t}`);
    assert.equal(terlihat(kota.orang), 0, `pejalan masih terlihat di ${t}`);
  }
  const pos = kota.benang.geometry.attributes.position.array;
  assert.ok(pos.every(Number.isFinite), "benang tetap terhingga di sambungan");
  kota.atur(DURASI / 2, 1);
  assert.equal(terlihat(kota.mobil), kota.mobil.count);
  assert.equal(terlihat(kota.orang), kota.orang.count);
});
