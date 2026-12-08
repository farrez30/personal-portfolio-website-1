// Isi naskah v3 beranda (ADR 0039): sepuluh babak dalam tiga babak besar, dua bahasa lengkap, tiap
// babak punya objek di mejanya, bukti hanya proyek yang ada, dan tanpa angka survei. Tiap pemeriksa
// diuji dengan naskah yang sengaja dirusak supaya terbukti bisa merah.
import { test } from "node:test";
import assert from "node:assert/strict";
import { BABAK_V5, JUDUL_V5 } from "../content/cerita-v5.js";
import { cariProyek } from "../content/proyek.js";
import { susunLantai, TEMPAT, terapkan } from "../components/stasiun/lantai.js";
import { WILAYAH } from "../components/stasiun/layar.js";
import { ANCHOR_V5 } from "../components/stasiun/naskah.js";

const BAHASA = ["id", "en"];
const dua = (o) => o && BAHASA.every((l) => typeof o[l] === "string" && o[l].trim().length > 1);

// Mengembalikan daftar masalah naskah; kosong = sehat.
export function cekNaskah(babak) {
  const salah = [];
  if (babak.length !== 10) salah.push(`jumlah babak ${babak.length}`);
  babak.forEach((b, i) => {
    for (const k of ["label", "judul", "isi"]) if (!dua(b[k])) salah.push(`${b.id}.${k} tidak dua bahasa`);
    for (const k of ["bisa", "segera"]) if (b[k] && !dua(b[k])) salah.push(`${b.id}.${k} tidak dua bahasa`);
    if (b.bab && !(dua(b.bab.kata) && dua(b.bab.garis))) salah.push(`${b.id}.bab tidak dua bahasa`);
    // kartu babak besar hanya di meja pertama tiap babak besar, dan labelnya sama dengan kata kerjanya
    const pertama = i === 0 || babak[i - 1].label?.en !== b.label?.en;
    if (pertama !== !!b.bab) salah.push(`${b.id}: kartu babak ${pertama ? "hilang" : "berlebih"}`);
    if (b.bab && b.bab.kata.en !== b.label.en) salah.push(`${b.id}: kartu babak beda dengan label`);
    if (b.bukti && !cariProyek(b.bukti)) salah.push(`${b.id}: bukti ${b.bukti} tidak ada di proyek`);
    // tanpa angka survei atau persentase di teks yang tampil
    for (const l of BAHASA) if (/\d/.test(b.isi[l]) || /\d/.test(b.judul[l])) salah.push(`${b.id}.${l} memuat angka`);
  });
  const urut = babak.map((b) => b.label?.en);
  const pola = [...Array(3).fill("Build"), ...Array(4).fill("Connect"), ...Array(3).fill("Keep running")];
  if (urut.join() !== pola.join()) salah.push(`urutan babak besar ${urut.join()}`);
  return salah;
}

test("naskah v3: sepuluh babak, tiga babak besar 3 + 4 + 3, dua bahasa, bukti nyata, tanpa angka", () => {
  assert.deepEqual(cekNaskah(BABAK_V5), []);
});

test("pemeriksa naskah merah bila babak dirusak", () => {
  const salin = () => structuredClone(BABAK_V5);
  const kasus = [
    (n) => n.pop(),
    (n) => delete n[2].judul.en,
    (n) => delete n[3].bab,
    (n) => (n[1].bab = n[0].bab),
    (n) => (n[4].bukti = "proyek-karangan"),
    (n) => (n[0].isi.id += " 77% usaha masih manual."),
    (n) => (n[6].label = n[7].label),
    (n) => (n[5].bisa = { id: "tiket" }),
  ];
  kasus.forEach((rusak, i) => {
    const n = salin();
    rusak(n);
    assert.ok(cekNaskah(n).length > 0, `kasus ${i} lolos`);
  });
});

test("judul cerita dan tiga kata kerja dua bahasa; sorotan ada di dalam judulnya", () => {
  for (const k of ["judul", "sorot", "sub"]) assert.ok(dua(JUDUL_V5[k]), k);
  for (const l of BAHASA) assert.ok(JUDUL_V5.judul[l].includes(JUDUL_V5.sorot[l]), `sorot ${l}`);
  // kata kerja di subjudul sama dengan kartu babak besar
  const kata = BABAK_V5.filter((b) => b.bab).map((b) => b.bab.kata);
  for (const l of BAHASA) for (const k of kata) assert.ok(JUDUL_V5.sub[l].toLowerCase().includes(k[l].toLowerCase()), `${k[l]} tidak di subjudul ${l}`);
});

test("babak tetap memakai sepuluh anchor kamera yang sama, berurutan", () => {
  assert.deepEqual(ANCHOR_V5.slice(1, 11).map((a) => a.id), BABAK_V5.map((b) => b.id));
});

// Objek yang wajib ada di meja tiap babak di lantai kantor: gambar atlas (isi) atau kelompok benda.
const OBJEK = {
  dorongan: { isi: ["anggaran", "mutasi", "planner"], kel: ["nota"] },
  "harga-diam": { isi: ["profil", "profilHp"], kel: ["ring-light", "nota"] },
  tarikan: { isi: ["hp", "absen", "tablet"], kel: ["laci-kas"] },
  biaya: { isi: ["iklanHp", "kampanye", "tablet"], kel: ["kotak-produk"] },
  kelangsungan: { isi: ["stok", "grafik"], kel: ["pemindai", "kardus"] },
  data: { isi: ["tiket", "ai"], kel: ["headset"] },
  kebiasaan: { isi: ["kamera", "label:segera"], kel: ["kamera-aksi", "sensor"] },
};

// Benda dianggap milik meja bila pusatnya dalam radius `r` dari pusat tempatnya (lantai).
export function cekObjekMeja(benda, r = 1.3) {
  const salah = [];
  for (const [id, x, z] of TEMPAT) {
    const dekat = benda.filter((o) => {
      const [bx, , bz] = terapkan(o.m, [0, 0, 0]);
      return Math.hypot(bx - x, bz - z) < (id === "data" ? 3 : r);
    });
    const isi = new Set(dekat.map((o) => o.isi));
    const kel = new Set(dekat.map((o) => o.kel?.replace(/#\d+/, "")));
    for (const k of OBJEK[id].isi) if (!isi.has(k)) salah.push(`${id}: ${k} tidak ada`);
    for (const k of OBJEK[id].kel) if (!kel.has(k)) salah.push(`${id}: ${k} tidak ada`);
  }
  return salah;
}

const BENDA = susunLantai();

test("tiap meja babak punya objek naskahnya; timbangan dan nota lama sudah tidak ada", () => {
  assert.deepEqual(cekObjekMeja(BENDA), []);
  assert.equal(BENDA.filter((o) => o.kel?.startsWith("timbangan")).length, 0);
  for (const lama of ["lingkup", "kontrak", "lama", "baru"]) assert.equal(BENDA.filter((o) => o.isi === lama).length, 0, lama);
  // semua gambar yang dipakai punya wilayah di atlas
  for (const o of BENDA) if (o.isi && !["karpet", "papan", "lukis", "rumput", "batu"].includes(o.isi)) assert.ok(WILAYAH[o.isi], `${o.isi} tanpa wilayah atlas`);
});

test("pemeriksa objek merah bila satu objek meja dibuang", () => {
  for (const buang of ["anggaran", "absen", "tiket"]) {
    const rusak = BENDA.filter((o) => o.isi !== buang);
    assert.ok(cekObjekMeja(rusak).some((s) => s.includes(buang)), buang);
  }
  const tanpaSensor = BENDA.filter((o) => !o.kel?.startsWith("sensor"));
  assert.ok(cekObjekMeja(tanpaSensor).some((s) => s.includes("sensor")));
});
