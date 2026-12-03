// Pagar kartu teks babak (components/stasiun/kartu.js): satu kartu aktif pada satu waktu.
// Yang diukur adalah opasitas SEMUA kartu pada tiap bingkai (16 ms) selama gulir maju, mundur, cepat,
// dan bergetar di batas babak. Keluaran pengendali diperlakukan seperti transisi CSS (opasitas()).
import { test } from "node:test";
import assert from "node:assert/strict";
import { ANCHOR_V5 } from "../components/stasiun/naskah.js";
import { BABAK_V5 } from "../content/cerita-v5.js";
import {
  HISTERESIS,
  SETEL_MS,
  KELUAR_MS,
  MASUK_MS,
  VARIAN,
  buatPengendali,
  anchorKartu,
  varianMasuk,
  varianKeluar,
} from "../components/stasiun/kartu.js";

const TINGGI = 800;
const N = BABAK_V5.length;
const BOBOT = { data: 1.5, kebiasaan: 1.5 };

// Tata letak halaman tiruan: gerbang di 0, babak setinggi bobotnya, modul lab sesudahnya. Urutan
// titik sama dengan ANCHOR_V5 (gerbang, sepuluh babak, modul lab).
function buatTitik() {
  const titik = [{ id: "gerbang", y: 0 }];
  let y = 2 * TINGGI;
  for (const b of BABAK_V5) {
    titik.push({ id: b.id, y });
    y += (BOBOT[b.id] ?? 1.3) * TINGGI;
  }
  titik.push({ id: "modul-lab", y });
  return { titik, akhir: y + TINGGI };
}
const { titik: TITIK, akhir: AKHIR } = buatTitik();

// Pengukur: pada tiap sampel (daftar opasitas semua kartu) jumlahnya tidak lebih dari 1 dan paling
// banyak satu kartu di atas 0,5. Mengembalikan daftar pelanggaran.
function ukur(sampel, nama = "") {
  const salah = [];
  sampel.forEach((o, k) => {
    const jumlah = o.reduce((a, b) => a + b, 0);
    const terlihat = o.filter((v) => v > 0.5).length;
    if (jumlah > 1 + 1e-9 || terlihat > 1) salah.push({ nama, k, jumlah: +jumlah.toFixed(3), terlihat });
  });
  return salah;
}

// Menjalankan pengendali terhadap fungsi posisi gulir y(t) dengan bingkai 16 ms dan mengembalikan
// opasitas semua kartu tiap bingkai.
function jalankan(posisi, lama, opsi = {}) {
  const p = buatPengendali(opsi);
  const sampel = [];
  let tunggu = null;
  let tTunggu = Infinity;
  for (let t = 0; t <= lama; t += 16) {
    const r = p.langkah(posisi(t), TINGGI, TITIK, t);
    tunggu = r.tunggu;
    tTunggu = tunggu == null ? Infinity : t + tunggu;
    sampel.push(Array.from({ length: N }, (_, i) => p.opasitas(i, t)));
  }
  return { p, sampel, tTunggu };
}

// Gulir bertahap tiap 10 px: tiap langkah ditahan `tahan` ms, dalam urutan `arah`.
function bertahap(arah, tahan, opsi) {
  const langkah = Math.ceil(AKHIR / 10);
  const urut = (k) => (arah > 0 ? k * 10 : AKHIR - k * 10);
  const kunci = (t) => urut(Math.min(langkah, Math.floor(t / tahan)));
  return jalankan(kunci, langkah * tahan, opsi);
}

test("pengukur: dua kartu yang tumpang ditolak, satu kartu yang bergantian lolos", () => {
  assert.equal(ukur([[1, 0, 0], [0, 1, 0], [0, 0, 0]]).length, 0);
  assert.equal(ukur([[0.5, 0.5, 0]]).length, 0, "jumlah tepat 1 dan tidak ada yang di atas 0,5");
  assert.equal(ukur([[0.7, 0.6, 0]]).length, 1, "jumlah 1,3 dan dua kartu di atas 0,5");
  assert.equal(ukur([[0.6, 0.6, 0]]).length, 1);
  assert.equal(ukur([[0.4, 0.4, 0.4]]).length, 1, "jumlah 1,2 walau tak ada yang di atas 0,5");
});

test("gulir maju tiap 10 px: jumlah opasitas semua kartu tidak lebih dari 1", () => {
  const { sampel } = bertahap(1, 300);
  assert.ok(sampel.length > 5000);
  assert.deepEqual(ukur(sampel, "maju").slice(0, 3), []);
});

test("gulir mundur tiap 10 px: jumlah opasitas semua kartu tidak lebih dari 1", () => {
  const { sampel } = bertahap(-1, 300);
  assert.deepEqual(ukur(sampel, "mundur").slice(0, 3), []);
});

test("gulir cepat 3000 px per detik maju dan mundur: tak pernah tumpang", () => {
  const kecepatan = 3000;
  const maju = jalankan((t) => Math.min(AKHIR, (t * kecepatan) / 1000), (AKHIR / kecepatan) * 1000 + 1500);
  assert.deepEqual(ukur(maju.sampel, "cepat maju").slice(0, 3), []);
  const mundur = jalankan((t) => Math.max(0, AKHIR - (t * kecepatan) / 1000), (AKHIR / kecepatan) * 1000 + 1500);
  assert.deepEqual(ukur(mundur.sampel, "cepat mundur").slice(0, 3), []);
});

test("berhenti di tiap babak lama: tepat satu kartu utuh, yang lain nol", () => {
  // Tiap 10 px ditahan 1,1 detik (lebih dari SETEL_MS + MASUK_MS). Posisi dalam HISTERESIS dari
  // batas dilewati karena di sana pilihan boleh condong ke salah satu sisi.
  const langkah = Math.ceil(AKHIR / 10);
  const tahan = 1100;
  let diperiksa = 0;
  const p = buatPengendali();
  for (let k = 0; k <= langkah; k++) {
    const y = k * 10;
    const garis = y + TINGGI / 2;
    const dekatBatas = TITIK.some((x) => Math.abs(x.y - garis) <= HISTERESIS);
    const t0 = k * tahan;
    for (let t = t0; t < t0 + tahan; t += 16) p.langkah(y, TINGGI, TITIK, t);
    if (dekatBatas) continue;
    const tAkhir = t0 + tahan - 16;
    const harapan = TITIK.reduce((a, x, j) => (x.y <= garis ? j : a), 0) - 1; // babak, -1 bila gerbang atau modul lab
    const ada = harapan >= 0 && harapan < N ? harapan : -1;
    const op = Array.from({ length: N }, (_, i) => p.opasitas(i, tAkhir));
    op.forEach((v, i) => assert.equal(v, i === ada ? 1 : 0, `y=${y}: kartu ${i} opasitas ${v}, harapan ${i === ada ? 1 : 0}`));
    diperiksa++;
  }
  assert.ok(diperiksa > 900);
});

test("lompat jauh dan gulir sangat cepat: hanya kartu tujuan yang tampil", () => {
  const tujuan = 7;
  const y = TITIK[tujuan + 1].y - TINGGI / 2 + 120;
  const lompat = jalankan((t) => (t < 48 ? 0 : y), 2500);
  lompat.sampel.forEach((o, k) => o.forEach((v, i) => i !== tujuan && assert.ok(v < 1e-9, `lompat: kartu ${i} muncul (${v}) di bingkai ${k}`)));
  assert.equal(lompat.p.opasitas(tujuan, 2400), 1);

  // Sapuan 5 babak dalam 120 ms (sekitar 45.000 px per detik), lalu berhenti di babak 6.
  const dari = TITIK[2].y - TINGGI / 2 + 100;
  const ke = TITIK[7].y - TINGGI / 2 + 100;
  const sapu = jalankan((t) => (t < 600 ? dari : t < 720 ? dari + ((ke - dari) * (t - 600)) / 120 : ke), 2500);
  const tengah = [2, 3, 4, 5];
  sapu.sampel.forEach((o, k) => tengah.forEach((i) => assert.ok(o[i] < 0.5, `sapuan: kartu antara ${i} terlihat (${o[i].toFixed(2)}) di bingkai ${k}`)));
  assert.equal(sapu.p.opasitas(6, 2400), 1);
});

test("gulir bergetar di batas babak tidak membuat kartu berganti-ganti", () => {
  const batas = TITIK[4].y - TINGGI / 2;
  const dalam = HISTERESIS - 4;
  const p = buatPengendali();
  let berganti = 0;
  for (let t = 0, k = 0; t < 4000; t += 16, k++) {
    const y = batas + (k % 2 ? dalam : -dalam);
    const r = p.langkah(y, TINGGI, TITIK, t);
    berganti += r.perubahan.length;
  }
  assert.ok(berganti <= 2, `kartu berganti ${berganti} kali: masuk pertama saja yang boleh terjadi`);
});

test("pengukur memerah bila kartu lama keluar terlalu lama (dua kartu tumpang)", () => {
  // Keadaan yang sengaja dirusak: keluar 900 ms dan masuk tanpa tunda. Pengukur harus melihatnya.
  const rusak = bertahap(1, 400, { keluarMs: 900, setel: 0 });
  assert.ok(ukur(rusak.sampel).length > 100, "pengukur tidak melihat kartu yang tumpang");
});

test("batas waktu: keluar selesai sebelum kartu berikutnya mulai masuk", () => {
  assert.ok(KELUAR_MS <= SETEL_MS + 60, "kartu lama masih terlihat saat kartu baru mulai naik");
  assert.ok(MASUK_MS > KELUAR_MS, "masuk lebih lambat daripada keluar, supaya terbaca sebagai kedatangan");
});

test("gerak dikurangi: pergantian instan, tetap satu kartu", () => {
  const { sampel } = bertahap(1, 200, { kurangiGerak: true });
  assert.deepEqual(ukur(sampel, "dikurangi").slice(0, 3), []);
  sampel.forEach((o) => o.forEach((v) => assert.ok(v === 0 || v === 1, `opasitas antara ${v}: tidak instan`)));
});

test("anchorKartu: histeresis menahan anchor lama sampai batas dilewati", () => {
  const batas = TITIK[3].y - TINGGI / 2; // garis tengah tepat di batas anchor 3
  assert.equal(anchorKartu(batas, TINGGI, TITIK, -1), 3);
  assert.equal(anchorKartu(batas - 1, TINGGI, TITIK, -1), 2);
  assert.equal(anchorKartu(batas - 5, TINGGI, TITIK, 3), 3, "5 px di bawah batas masih ditahan");
  assert.equal(anchorKartu(batas - HISTERESIS - 1, TINGGI, TITIK, 3), 2, "sudah jauh melewati batas");
  assert.equal(anchorKartu(TITIK[4].y - TINGGI / 2 + 5, TINGGI, TITIK, 3), 3, "ke depan juga ditahan");
});

test("tiap babak punya varian masuk dan keluar, keempat keluarga terpakai", () => {
  const dipakai = new Set();
  for (let i = 0; i < N; i++)
    for (const arah of [1, -1]) {
      for (const v of [varianMasuk(i, arah), varianKeluar(i, arah)]) {
        assert.ok(VARIAN.includes(v), `babak ${i}: varian ${v} tidak dikenal`);
        dipakai.add(v);
      }
    }
  assert.deepEqual([...dipakai].sort(), [...VARIAN].sort());
});

test("satu gerak kamera satu keluarga: keluar babak i sama dengan masuk babak i + 1", () => {
  for (let i = 0; i < N - 1; i++) {
    assert.equal(varianKeluar(i, 1), varianMasuk(i + 1, 1), `maju ${ANCHOR_V5[i + 1].id} ke ${ANCHOR_V5[i + 2].id}`);
    // gulir mundur memutar balik perpindahan yang sama: keluarganya tetap, arahnya yang berbalik
    assert.equal(varianKeluar(i + 1, -1), varianMasuk(i, -1));
    assert.equal(varianMasuk(i, -1), varianKeluar(i, 1));
  }
});

// ---- Kartu menunggu kamera (masukan Farrez 4 Des 2026) -----------------------------------------
// Gulir yang lebih cepat dari kamera membuat kamera menjalani rantai anchor. Kartu teks tujuan tidak
// boleh sampai lebih dulu dari gambarnya: kartu lama tetap keluar, kartu baru masuk saat kamera sampai.
test("kartu tujuan menunggu selama kamera menjalani rantai, lalu masuk saat rantai selesai", () => {
  const titik = TITIK;
  const p = buatPengendali({ jumlah: N });
  p.langkah(titik[1].y + 10, TINGGI, titik, 0); // kartu babak pertama masuk lebih dulu
  p.langkah(titik[1].y + 10, TINGGI, titik, SETEL_MS + 5);
  assert.equal(p.aktif, 0);
  // gulir cepat ke babak ke-6 saat kamera masih menjalani rantai
  const y = titik[6].y + 10;
  let t = 1000;
  for (let k = 0; k < 40; k++, t += 50) {
    const r = p.langkah(y, TINGGI, titik, t, true);
    assert.ok(r.perubahan.every((c) => c.fase === "keluar"), "tidak ada kartu masuk selama rantai");
    assert.equal(r.tunggu, null, "tidak ada pengatur waktu yang menunggu selama rantai");
  }
  assert.equal(p.aktif, -1, "kartu lama sudah keluar");
  // rantai selesai: kartu tujuan masuk, paling lama setelah jeda penyetel
  const sampai = t;
  let masuk = null;
  for (let k = 0; k < 20 && !masuk; k++, t += 20) {
    const r = p.langkah(y, TINGGI, titik, t, false);
    masuk = r.perubahan.find((c) => c.fase === "masuk");
  }
  assert.ok(masuk, "kartu tujuan masuk sesudah rantai");
  assert.equal(masuk.i, 5);
  assert.ok(t - sampai <= SETEL_MS + 40);
});

test("tanpa rantai perilaku lama tetap: kartu masuk setelah jeda penyetel", () => {
  const titik = TITIK;
  const p = buatPengendali({ jumlah: N });
  const y = titik[3].y + 10;
  assert.deepEqual(p.langkah(y, TINGGI, titik, 0).perubahan, []);
  const r = p.langkah(y, TINGGI, titik, SETEL_MS + 1);
  assert.equal(r.perubahan[0].fase, "masuk");
  assert.equal(r.perubahan[0].i, 2);
});
