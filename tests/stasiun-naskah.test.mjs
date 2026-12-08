// Kontrak naskah kamera cerita v5 (storyboard-build.md §8): urutan babak, variasi perpindahan,
// batas durasi di dalam gedung, gerak dikurangi, teks id dan en.
import { test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { ANCHOR_V5, JENIS, BATAS_DALAM, BATAS_KAMPUS, durasiPindah, periksaNaskah, pemicuAnchorV5, perluRantai, jalurAnchor, durasiRuas, durasiAntara, lintasTahap, RUAS_MIN, RUAS_MAKS, rencanaPindah, skalaTekanan, TEKANAN_LANTAI } from "../components/stasiun/naskah.js";
import { BABAK_V5 } from "../content/cerita-v5.js";

test("naskah v5 sehat: tanpa jenis sama berturut-turut, durasi dalam gedung di bawah batas", () => {
  assert.deepEqual(periksaNaskah(), []);
});

test("urutan anchor: gerbang, sepuluh babak sesuai urutan konten, lalu modul lab", () => {
  assert.deepEqual(ANCHOR_V5.map((a) => a.id), ["gerbang", ...BABAK_V5.map((b) => b.id), "modul-lab"]);
  assert.equal(BABAK_V5.length, 10);
});

test("tiap babak menunjuk seksinya lewat kelas bab--<id>", () => {
  for (const b of BABAK_V5) assert.equal(ANCHOR_V5.find((a) => a.id === b.id).seksi[0].sel, `.bab--${b.id}`);
});

test("pemeriksa menangkap dua jenis sama berturut-turut", () => {
  const rusak = [{ id: "a", keluar: "whip", durasi: 0.6 }, { id: "b", keluar: "whip", durasi: 0.6 }];
  assert.match(periksaNaskah(rusak).join(), /jenis sama berturut-turut/);
});

test("pemeriksa menangkap perpindahan dalam gedung yang terlalu lama, tapi tidak serah terima makro", () => {
  assert.match(periksaNaskah([{ id: "a", keluar: "blend", durasi: BATAS_DALAM + 0.1 }]).join(), /melewati/);
  // perpindahan antargedung kampus (jarak 15 sampai 30 m) boleh sampai BATAS_KAMPUS, tidak lebih
  assert.deepEqual(periksaNaskah([{ id: "a", keluar: "jalan", durasi: BATAS_KAMPUS }]), []);
  assert.match(periksaNaskah([{ id: "a", keluar: "jalan", durasi: BATAS_KAMPUS + 0.1 }]).join(), /melewati/);
  assert.deepEqual(periksaNaskah([{ id: "a", keluar: "zoom-satelit", durasi: 5.5 }]), []);
  assert.equal(JENIS["zoom-satelit"].makro, true);
});

test("gerak dikurangi: semua perpindahan jadi potongan", () => {
  ANCHOR_V5.forEach((_, i) => assert.equal(durasiPindah(i, true), 0));
  assert.equal(durasiPindah(1), ANCHOR_V5[1].durasi);
  assert.equal(durasiPindah(99), 0);
});

test("pemicu gulir naik berurutan dan seksi yang belum ada tidak memundurkan urutan", () => {
  const ada = new Map(ANCHOR_V5.map((a, i) => [a.seksi[0].sel, { atas: i * 800, tinggi: 800 }]));
  ada.delete(".bab--biaya");
  const t = pemicuAnchorV5((sel) => ada.get(sel) ?? null);
  assert.equal(t.length, ANCHOR_V5.length);
  for (let i = 1; i < t.length; i++) assert.ok(t[i].y > t[i - 1].y || t[i].id === "biaya", `urutan ${t[i].id}`);
});

test("judul dan isi tiap babak ada di id dan en, tanpa pola teks yang dilarang", () => {
  for (const b of BABAK_V5) {
    for (const k of ["judul", "isi"]) for (const l of ["id", "en"]) {
      assert.ok(b[k][l]?.trim().length > 3, `${b.id}.${k}.${l}`);
      assert.doesNotMatch(b[k][l], / · | — | \| |→/, `${b.id}.${k}.${l} memakai penyambung simbol`);
    }
  }
});

// ---- Gulir cepat tidak memotong kamera (masukan Farrez 1 Des 2026) ------------------------------------
const n = ANCHOR_V5.length;

test("setiap anchor punya pose, jadi rantai selalu bersambung tanpa lompatan perantara", () => {
  ANCHOR_V5.forEach((a, i) => assert.ok(a.pose, `anchor ${i} (${a.id}) tanpa pose`));
});

test("lompatan lebih dari satu langkah lewat serah terima dirantai; satu langkah dan satu tahap tidak", () => {
  let ada = 0;
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      const harap = Math.abs(a - b) > 1 && lintasTahap(a, b);
      assert.equal(perluRantai(a, b), harap, `${a} ke ${b}`);
      if (harap) ada++;
    }
  }
  assert.ok(ada > 0, "naskah punya lompatan yang perlu dirantai");
  assert.equal(perluRantai(3, 3), false);
  assert.equal(perluRantai(-1, 5), false);
});

test("jalur rantai: menaik atau menurun satu langkah demi satu langkah, berakhir di tujuan", () => {
  const maju = jalurAnchor(0, n - 1);
  assert.deepEqual(maju, Array.from({ length: n - 1 }, (_, k) => k + 1));
  const mundur = jalurAnchor(n - 1, 2);
  assert.deepEqual(mundur, Array.from({ length: n - 3 }, (_, k) => n - 2 - k));
  assert.deepEqual(jalurAnchor(4, 4), []);
  assert.deepEqual(jalurAnchor(4, 5), [5]);
});

test("tiap ruas rantai memakai gerak serah terimanya sendiri, dipadatkan dan dibatasi", () => {
  for (let a = 0; a + 1 < n; a++) {
    for (const [dari, ke] of [[a, a + 1], [a + 1, a]]) {
      const d = durasiRuas(dari, ke);
      assert.ok(d >= RUAS_MIN - 1e-9 && d <= RUAS_MAKS + 1e-9, `${dari} ke ${ke}: ${d}`);
      assert.ok(d <= durasiAntara(dari, ke, false) + RUAS_MIN, "tidak lebih lama dari gerak biasa");
    }
  }
  // Zoom satelit 5,5 detik dan jendela 2,8 detik dipadatkan ke batas atas.
  const satelit = ANCHOR_V5.findIndex((a) => a.keluar === "zoom-satelit");
  assert.equal(durasiRuas(satelit, satelit + 1), RUAS_MAKS);
});

test("gerak dikurangi tetap memotong; selain itu tidak pernah, dari keadaan mana pun", () => {
  for (let dari = 0; dari < n; dari++) {
    for (let ke = 0; ke < n; ke++) {
      if (dari === ke) continue;
      assert.equal(rencanaPindah({ lalu: dari, ke, kurangiGerak: true }).mode, "potong", `gerak dikurangi ${dari} ke ${ke}`);
      assert.notEqual(rencanaPindah({ lalu: dari, ke }).mode, "potong", `diam ${dari} ke ${ke}`);
      // disela di tengah perpindahan mana pun (satu langkah, rantai, atau jenis makro atau bukan)
      for (let asal = 0; asal < n; asal++) {
        for (const sedang of [{ lalu: asal, ke: dari, rantai: false, makro: lintasTahap(asal, dari) }, { lalu: asal, ke: dari, rantai: true, makro: false }, { lalu: -1, ke: dari, rantai: false, makro: false }]) {
          if (sedang.lalu === sedang.ke) continue;
          const { mode } = rencanaPindah({ lalu: dari, ke, sedang });
          assert.notEqual(mode, "potong", `disela ${JSON.stringify(sedang)} lalu ${dari} ke ${ke}`);
        }
      }
    }
  }
});

test("masukan Farrez 2 Des 2026: gulir menyela derek lalu keluar kampus, atau menyela serah terima lalu lanjut, dirantai bukan dipotong", () => {
  const id = (x) => ANCHOR_V5.findIndex((a) => a.id === x);
  // derek (data ke kebiasaan) disela saat kamera menuju kebiasaan, lalu anchor ramai (keluar kampus, makro)
  assert.deepEqual(rencanaPindah({ lalu: id("kebiasaan"), ke: id("ramai"), sedang: { lalu: id("data"), ke: id("kebiasaan"), rantai: false, makro: false } }), { mode: "rantai", dari: id("kebiasaan") });
  // serah terima ke peta (makro) disela, lalu langkah-kecil dan penutup
  assert.deepEqual(rencanaPindah({ lalu: id("langkah-kecil"), ke: id("penutup"), sedang: { lalu: id("ramai"), ke: id("langkah-kecil"), rantai: false, makro: true } }), { mode: "rantai", dari: id("langkah-kecil") });
  // mundur dari modul lab dan disela lagi mundur
  assert.deepEqual(rencanaPindah({ lalu: id("langkah-kecil"), ke: id("ramai"), sedang: { lalu: id("modul-lab"), ke: id("penutup"), rantai: false, makro: true } }), { mode: "rantai", dari: id("penutup") });
});

test("disela lalu digulir balik ke asal satu langkah: putar jalur yang sama mundur, juga di tengah rantai", () => {
  assert.equal(rencanaPindah({ lalu: 5, ke: 4, sedang: { lalu: 4, ke: 5, rantai: false, makro: false } }).mode, "balik");
  assert.equal(rencanaPindah({ lalu: 8, ke: 7, sedang: { lalu: 7, ke: 8, rantai: true, makro: true } }).mode, "balik");
  // bukan asal ruas: kamera menyelesaikan ruas dulu, tidak membalik
  assert.equal(rencanaPindah({ lalu: 8, ke: 6, sedang: { lalu: 7, ke: 8, rantai: true, makro: true } }).mode, "rantai");
});

test("disela di dalam gedung tanpa serah terima: blend dari pose sekarang; dari diam: blend biasa", () => {
  assert.equal(rencanaPindah({ lalu: 2, ke: 3, sedang: { lalu: 1, ke: 2, rantai: false, makro: false } }).mode, "lurus");
  assert.equal(rencanaPindah({ lalu: 2, ke: 3 }).mode, "blend");
  assert.equal(rencanaPindah({ lalu: 1, ke: 4 }).mode, "blend");
});

test("tekanan antrean: satu ruas tanpa tekanan, makin panjang makin pendek, berhenti di lantai", () => {
  assert.equal(skalaTekanan(1), 1);
  assert.equal(skalaTekanan(0), 1);
  let lalu = 1;
  for (let k = 2; k <= 12; k++) {
    const x = skalaTekanan(k);
    assert.ok(x <= lalu && x >= TEKANAN_LANTAI - 1e-9, `${k}: ${x}`);
    lalu = x;
  }
  assert.equal(skalaTekanan(50), TEKANAN_LANTAI);
  // durasi ruas ikut: tidak pernah lebih lama dari tanpa tekanan, tidak pernah di bawah batas
  for (let a = 0; a + 1 < n; a++) {
    for (const [dari, ke] of [[a, a + 1], [a + 1, a]]) {
      assert.ok(durasiRuas(dari, ke, 8) <= durasiRuas(dari, ke, 1) + 1e-9);
      assert.ok(durasiRuas(dari, ke, 8) >= RUAS_MIN - 1e-9);
    }
  }
});

test("hentakan gulir melewati seluruh naskah: rantai maju dan mundur selesai dalam beberapa detik, bukan puluhan", () => {
  for (const [dari, ke] of [[0, n - 1], [n - 1, 0]]) {
    const jalan = jalurAnchor(dari, ke);
    let total = 0;
    let asal = dari;
    jalan.forEach((k, m) => {
      total += durasiRuas(asal, k, jalan.length - m);
      asal = k;
    });
    // sebelas anchor dengan ruas antargedung kampus yang lebih panjang: tetap hitungan detik, bukan puluhan
    assert.ok(total < 11, `${dari} ke ${ke}: ${total.toFixed(2)} s`);
    assert.ok(total > jalan.length * RUAS_MIN - 1e-9, "tetap terbaca sebagai gerak, bukan potongan");
  }
});

test("adegan.js memutuskan potongan hanya lewat rencanaPindah dan tidak lagi menyetel durasi 0 saat disela", () => {
  const sumber = readFileSync(new URL("../components/stasiun/adegan.js", import.meta.url), "utf8");
  assert.match(sumber, /rencanaPindah\(\{ lalu, ke: i, sedang: blend, kurangiGerak \}\)/);
  assert.doesNotMatch(sumber, /blend\.makro \|\| lintasTahap\(lalu, i\)\) dur = 0/);
  assert.match(sumber, /if \(blend\.rantai && rantai\.length\)/);
});

