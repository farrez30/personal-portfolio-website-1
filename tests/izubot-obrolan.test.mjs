// Chat Izubot dan transisi keluar-masuknya: pengurai SSE, aksi ber-enum, riwayat 7 hari, reaksi, penerus ke API,
// dan kesinambungan tiap transisi (tidak ada lompatan di awal dan akhir, tidak ada NaN di SVG).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { buatPengurai } from "../components/izubot/obrolan/sse.js";
import { sahkan, selektor, labelAksi, TARGET, PETUNJUK } from "../components/izubot/obrolan/aksi.js";
import { muat, simpan, kosong, KUNCI, UMUR_MS, MAKS_PESAN } from "../components/izubot/obrolan/riwayat.js";
import { reaksi } from "../components/izubot/obrolan/reaksi.js";
import { TEKS, formatBiaya } from "../components/izubot/obrolan/teks.js";
import { transisi, pilihArah, terapkan, susun, ARAH, DURASI } from "../components/izubot/transisi.js";
import { AKTIVITAS } from "../components/izubot/aktivitas.js";
import { DAFTAR_EKSPRESI, acak } from "../components/izubot/gambar.js";
import { kepalaTerus, teruskan, AKSI } from "../lib/izubot/api.js";

const baca = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// ---------- SSE ----------
const urai = (potongan) => {
  const hasil = [];
  const p = buatPengurai((e) => hasil.push(e));
  for (const x of potongan) p.dorong(x);
  p.tutup();
  return hasil;
};

test("sse: potongan memotong baris dan JSON di tengah tetap utuh", () => {
  const aliran = 'event: mulai\ndata: {"tingkat":2,"id_pesan":7}\n\nevent: teks\ndata: {"t":"Halo "}\n\nevent: teks\ndata: {"t":"dunia"}\n\n';
  for (const ukuran of [1, 3, 7, 1000]) {
    const potong = [];
    for (let i = 0; i < aliran.length; i += ukuran) potong.push(aliran.slice(i, i + ukuran));
    assert.deepEqual(urai(potong), [
      { event: "mulai", data: { tingkat: 2, id_pesan: 7 } },
      { event: "teks", data: { t: "Halo " } },
      { event: "teks", data: { t: "dunia" } },
    ]);
  }
});

test("sse: CRLF, komentar heartbeat, data banyak baris, dan data bukan JSON", () => {
  const hasil = urai([": ping\r\n\r\nevent: teks\r\ndata: baris satu\r\ndata: baris dua\r\n\r\n:keepalive\n\ndata: {\"x\":1}\n\n"]);
  assert.deepEqual(hasil, [
    { event: "teks", data: "baris satu\nbaris dua" },
    { event: "message", data: { x: 1 } },
  ]);
});

test("sse: peristiwa terakhir tanpa baris kosong tetap dikirim saat aliran tutup", () => {
  assert.deepEqual(urai(['event: selesai\ndata: {"ms":5}']), [{ event: "selesai", data: { ms: 5 } }]);
});

// ---------- aksi ----------
test("aksi: hanya enum yang lolos, properti lain dibuang", () => {
  assert.deepEqual(sahkan({ jenis: "scroll_to", target: "kerja", href: "javascript:alert(1)" }), { jenis: "scroll_to", target: "kerja" });
  assert.deepEqual(sahkan({ jenis: "open_contact", email: "x@y" }), { jenis: "open_contact" });
  assert.deepEqual(sahkan({ jenis: "show_hint", id: "ringan-kerja" }), { jenis: "show_hint", id: "ringan-kerja" });
  for (const buruk of [
    null,
    "scroll_to",
    { jenis: "scroll_to", target: "#kontak" },
    { jenis: "scroll_to", target: "body; x" },
    { jenis: "show_hint", id: "../admin" },
    { jenis: "navigate", url: "https://jahat.example" },
    { jenis: "eval", kode: "1" },
    { jenis: "scroll_to", target: "__proto__" },
  ])
    assert.equal(sahkan(buruk), null, JSON.stringify(buruk));
});

test("aksi: tiap target punya selektor id polos di kedua mode, dan label di kedua bahasa", () => {
  for (const t of TARGET) {
    for (const mode of ["ringan", "imersif"]) for (const s of selektor(t, mode)) assert.match(s, /^#[a-z-]+$/);
    for (const b of ["en", "id"]) assert.ok(labelAksi({ jenis: "scroll_to", target: t }, b), `${t} ${b}`);
  }
  assert.deepEqual(selektor("kontak", "ringan")[0], "#kontak-ringan");
  const skenario = baca("components/pembuka/skenario.js");
  for (const id of PETUNJUK) assert.ok(skenario.includes(`"${id}"`), `petunjuk ${id} ada di skenario.js`);
});

test("aksi: daftar enum klien sama dengan server", () => {
  const dir = new URL("../crates/api/src/izubot/", import.meta.url);
  const server = readdirSync(dir).map((f) => readFileSync(new URL(f, dir), "utf8")).join("\n");
  for (const t of TARGET) assert.ok(server.includes(`"${t}"`), `target ${t} di server`);
  for (const id of PETUNJUK) assert.ok(server.includes(`"${id}"`), `petunjuk ${id} di server`);
});

// ---------- riwayat ----------
const penyimpanan = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
};

test("riwayat: bahasa yang tersimpan dari halaman lain tidak menimpa bahasa halaman (7 Des 2026: pertanyaan di /en dijawab bahasa Indonesia)", () => {
  const s = penyimpanan();
  const t0 = 1_000_000;
  simpan(s, { ...kosong("id", t0), pesan: [{ id: "a", peran: "tamu", teks: "halo" }] });
  const m = muat(s, "en", t0 + 1000);
  assert.equal(m.bahasa, "en", "tanpa pilihan pengunjung, bahasa mengikuti halaman");
  assert.equal(m.pesan.length, 1, "pesan tetap ada");
  assert.equal(kosong("en", t0).bahasaPilih, false);
});

test("riwayat: bertahan saat dimuat ulang, hilang setelah 7 hari", () => {
  const s = penyimpanan();
  const t0 = 1_000_000;
  const d = { ...kosong("id", t0), bahasaPilih: true, pesan: [{ id: "a", peran: "tamu", teks: "halo" }] };
  simpan(s, d);
  assert.equal(muat(s, "en", t0 + 1000).pesan.length, 1);
  assert.equal(muat(s, "en", t0 + 1000).bahasa, "id", "bahasa yang dipilih pengunjung lewat tombol EN/ID ikut tersimpan");
  assert.equal(muat(s, "en", t0 + UMUR_MS + 1).pesan.length, 0);
});

test("riwayat: rusak atau versi lain mulai baru; maksimal 50 pesan; jawaban setengah jadi tidak disimpan", () => {
  const s = penyimpanan();
  s.setItem(KUNCI, "{bukan json");
  assert.deepEqual(muat(s, "en").pesan, []);
  s.setItem(KUNCI, JSON.stringify({ versi: 99, pesan: [{}], kedaluwarsa: Date.now() + 1e9 }));
  assert.deepEqual(muat(s, "en").pesan, []);
  const banyak = Array.from({ length: 80 }, (_, i) => ({ id: String(i), peran: "tamu", teks: "x" }));
  simpan(s, { ...kosong(), pesan: [...banyak, { id: "z", peran: "izubot", teks: "seten", sementara: true }] });
  const m = muat(s, "en");
  assert.equal(m.pesan.length, MAKS_PESAN - 1);
  assert.ok(!m.pesan.some((p) => p.sementara));
});

test("riwayat: penyimpanan yang menolak tidak membuat chat galat", () => {
  const tolak = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); } };
  assert.deepEqual(muat(tolak, "en").pesan, []);
  assert.doesNotThrow(() => simpan(tolak, kosong()));
});

// ---------- reaksi ----------
const AKSI_MESIN = ["hop", "wave", "salto", "point", "fly", "tunjukKiri", "tunjukAtas"];
test("reaksi: setiap perintah ada di mesin (aktivitas, ekspresi, atau aksi)", () => {
  const peristiwa = [
    { jenis: "buka" },
    { jenis: "mengetik" },
    { jenis: "memuat" },
    ...["senang", "bingung", "bangga", "kagum", "sedih", "netral", "malu", "tertawa", "tidak-ada"].map((s) => ({ jenis: "suasana", s })),
    { jenis: "aksi", arah: "kiri" },
    { jenis: "aksi", arah: "atas" },
    ...["plafon", "sibuk", "batas", "laju", "llm", "jaringan", "layanan"].map((kode) => ({ jenis: "galat", kode })),
    { jenis: "jempol", nilai: 1 },
    { jenis: "jempol", nilai: -1 },
    { jenis: "kenal" },
    { jenis: "diam" },
  ];
  for (let benih = 1; benih < 40; benih++) {
    const rnd = acak(benih);
    for (const p of peristiwa)
      for (const [jeda, nama] of reaksi(p, rnd)) {
        assert.ok(jeda >= 0 && jeda < 2);
        assert.ok(AKTIVITAS[nama] || DAFTAR_EKSPRESI.includes(nama) || AKSI_MESIN.includes(nama), `${p.jenis}: ${nama}`);
      }
  }
  assert.ok(reaksi({ jenis: "memuat" }).some(([, n]) => n === "memuat"), "berpikir saat memuat");
  assert.ok(reaksi({ jenis: "galat", kode: "llm" }).some(([, n]) => n === "galat"));
  assert.deepEqual(reaksi({ jenis: "aksi", arah: "atas" }), [[0, "tunjukAtas"]]);
});

test("mesin: tunjukKiri dan tunjukAtas menggerakkan tangan kiri lalu kembali diam", async () => {
  const { buatGerak } = await import("../components/izubot/pegas.js");
  for (const nama of ["tunjukKiri", "tunjukAtas"]) {
    const g = buatGerak({ acak: false });
    for (let i = 0; i < 240; i++) g.maju(1 / 240);
    const awal = g.pose().tKi.x;
    g.ke(nama);
    for (let i = 0; i < 120; i++) g.maju(1 / 240);
    assert.ok(g.pose().tKi.x < awal - 6 || g.pose().tKi.y < 40, `${nama}: tangan kiri terulur`);
    assert.equal(g.pose().bentukKi, "tunjuk");
    for (let i = 0; i < 240 * 2; i++) g.maju(1 / 240);
    assert.equal(g.aksi, "idle", `${nama}: kembali diam`);
  }
});

// ---------- teks ----------
test("teks: EN dan ID punya kunci yang sama, dan tiap kode galat server punya kalimat", () => {
  const kunci = (o, p = "") => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" && !Array.isArray(v) ? kunci(v, `${p}${k}.`) : [`${p}${k}`]));
  assert.deepEqual(kunci(TEKS.en).sort(), kunci(TEKS.id).sort());
  for (const kode of ["plafon", "sibuk", "llm", "batas", "laju", "turnstile", "sesi", "layanan", "jaringan"]) {
    assert.ok(TEKS.en.galat[kode] && TEKS.id.galat[kode], kode);
  }
  assert.equal(formatBiaya(0, "en"), "$0");
  assert.equal(formatBiaya(0.00012, "id"), "$0,00012");
  // aturan teks UI: tanpa pemisah titik tengah atau panah
  for (const b of ["en", "id"]) assert.doesNotMatch(JSON.stringify(TEKS[b]), / · | → | — /);
});

// ---------- transisi ----------
const NOL = 1e-6;
const opsi = { pusat: [84.6, 84.6], jari: 25.4, id: "u" }; // kotak Izubot 6,5rem di HP
const tokohKosong = "<g/>";

test("transisi: semua arah tanpa NaN atau undefined di setiap bingkai, di desktop dan HP", () => {
  for (const o of [{}, opsi])
    for (const a of ARAH)
      for (const f of ["keluar", "masuk"])
        for (let u = 0; u <= DURASI[a][f] + 0.05; u += 1 / 60) {
          const t = transisi(a, f, u, o);
          const s = susun(tokohKosong, t) + JSON.stringify(t.ubah);
          assert.doesNotMatch(s, /NaN|undefined|Infinity/, `${a} ${f} ${u.toFixed(3)}`);
        }
});

test("transisi: selesai tepat di durasinya", () => {
  for (const a of ARAH)
    for (const f of ["keluar", "masuk"]) {
      assert.equal(transisi(a, f, DURASI[a][f] - 0.01).selesai, false, `${a} ${f}`);
      assert.equal(transisi(a, f, DURASI[a][f]).selesai, true, `${a} ${f}`);
    }
});

// Tanpa lompatan: keluar berakhir di pose Izubot apa adanya; masuk dimulai dari pose itu.
const identitas = (ubah, pesan) => {
  const p = terapkan({ dx: 0, dy: 0, sx: 1, sy: 1, miring: 0, alpha: 1 }, ubah);
  assert.ok(Math.abs(p.dx) < 0.6 && Math.abs(p.dy) < 0.6, `${pesan}: geser ${p.dx},${p.dy}`);
  assert.ok(Math.abs(p.sx - 1) < 0.03 && Math.abs(p.sy - 1) < 0.03, `${pesan}: skala ${p.sx},${p.sy}`);
  assert.ok(Math.abs(p.miring) < 1 && p.alpha > 0.97, `${pesan}: miring ${p.miring} alpha ${p.alpha}`);
  assert.equal(p.tKa, undefined, `${pesan}: tangan dilepas`);
};
test("transisi: keluar berakhir dan masuk dimulai di pose Izubot sendiri (tidak melompat)", () => {
  for (const a of ARAH) {
    identitas(transisi(a, "keluar", DURASI[a].keluar).ubah, `${a} keluar akhir`);
    identitas(transisi(a, "masuk", 0).ubah, `${a} masuk awal`);
  }
});

// Selancar: Izubot tidak muncul atau lenyap di tengah layar dalam satu bingkai (dulu alpha 0 ke 1 di u 0,45 saat
// keluar, dan 1 ke 0 di u 1,05 saat masuk), dan papan tidak melompat posisi, ukuran, atau kemiringan.
test("transisi selancar: Izubot dan papannya datang dan pergi bertahap, tanpa lompatan antarbingkai", () => {
  const re = /<g transform="translate\(([-\d.]+) ([-\d.]+)\) rotate\(([-\d.]+)\)(?: scale\(([\d.]+)\))?" opacity="([\d.]+)"><ellipse cx="0" cy="0" rx="22"/;
  for (const f of ["keluar", "masuk"]) {
    let lalu = null;
    for (let u = 0; u <= DURASI.selancar[f]; u += 1 / 60) {
      const t = transisi("selancar", f, u);
      const alpha = terapkan({ dx: 0, dy: 0, sx: 1, sy: 1, miring: 0, alpha: 1 }, t.ubah).alpha ?? 1;
      const m = re.exec(t.atas);
      const papan = m && { x: +m[1], y: +m[2], rot: +m[3], s: m[4] === undefined ? 1 : +m[4], a: +m[5] };
      if (lalu) {
        assert.ok(Math.abs(alpha - lalu.alpha) < 0.25, `${f} u=${u.toFixed(2)}: alpha ${lalu.alpha} ke ${alpha}`);
        if (papan && lalu.papan && papan.a > 0.3 && lalu.papan.a > 0.3) {
          assert.ok(Math.hypot(papan.x - lalu.papan.x, papan.y - lalu.papan.y) < 60, `${f} u=${u.toFixed(2)}: papan melompat`);
          assert.ok(Math.abs(papan.s - lalu.papan.s) < 0.15 && Math.abs(papan.rot - lalu.papan.rot) < 12, `${f} u=${u.toFixed(2)}: papan berubah mendadak`);
        }
      }
      lalu = { alpha, papan };
    }
  }
});

// Peluncur tiruan menempel di tombol: keluar dimulai dan masuk berakhir dengan lingkaran di pusat dan jari-jari tombol.
test("transisi: bingkai pertama keluar dan bingkai terakhir masuk sama dengan tombol peluncur", () => {
  const cari = (s) => [...s.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="#1f2440"/g)].map((m) => m.slice(1).map(Number));
  for (const o of [{}, opsi]) {
    const [cx, cy] = o.pusat ?? [90, 90];
    const r = o.jari ?? 20;
    for (const a of ARAH) {
      const awal = transisi(a, "keluar", 0, o);
      const akhir = transisi(a, "masuk", DURASI[a].masuk, o);
      for (const [nama, t] of [["keluar awal", awal], ["masuk akhir", akhir]]) {
        const ling = cari(t.bawah + t.atas).find(([x, y, rr]) => Math.abs(x - cx) < 0.2 && Math.abs(y - cy) < 0.2 && Math.abs(rr - r) < 0.2);
        assert.ok(ling, `${a} ${nama}: peluncur di (${cx}, ${cy}) r ${r}`);
        assert.doesNotMatch(t.bawah, /opacity="0\.[0-8]\d?"><circle cx="[\d.]+" cy="[\d.]+" r="[\d.]+" fill="#1f2440"/, `${a} ${nama}: peluncur tidak pudar`);
      }
      assert.equal(transisi(a, "keluar", 0, o).ubah.alpha ?? 1, transisi(a, "keluar", 0, o).ubah.alpha ?? 1);
    }
  }
});

test("pilihArah: tidak mengulang dua arah terakhir, dan semua arah pernah terpilih", () => {
  const rnd = acak(3);
  const muncul = new Set();
  const riwayat = [];
  for (let i = 0; i < 400; i++) {
    const a = pilihArah(["klik", "sapa", "tutup"][i % 3], riwayat, rnd);
    assert.ok(!riwayat.slice(-2).includes(a), `ulang ${a}`);
    riwayat.push(a);
    muncul.add(a);
  }
  assert.deepEqual([...muncul].sort(), [...ARAH].sort());
  // sapaan lebih sering memilih portal daripada klik
  const hitung = (sebab) => {
    const r = acak(9);
    let n = 0;
    for (let i = 0; i < 3000; i++) n += pilihArah(sebab, [], r) === "portal" ? 1 : 0;
    return n;
  };
  assert.ok(hitung("sapa") > hitung("klik") * 1.5);
});

// ---------- penerus ----------
const minta = (badan = "{}", kepala = {}) => new Request("https://situs.test/api/izubot/tanya", { method: "POST", body: badan, headers: { "x-real-ip": "203.0.113.9", ...kepala } });

test("penerus: kunci proxy dan IP ikut, header sesi aneh dibuang", () => {
  const env = { BANK_API_KUNCI: "k".repeat(40), BANK_API_ASAL: "https://api.test" };
  const sah = `${"0b8f8a2e-1c5d-4f6a-9b7e-2d3c4b5a6f70"}.${"A".repeat(43)}`;
  assert.equal(kepalaTerus(minta("{}", { "x-izubot-sesi": sah }), env)["x-izubot-sesi"], sah);
  for (const buruk of ["x", `${sah}\r\nx-evil: 1`, "../../etc", `${sah}.extra`]) {
    let h;
    try {
      h = kepalaTerus(minta("{}", { "x-izubot-sesi": buruk }), env);
    } catch {
      continue; // Headers menolak CRLF sendiri
    }
    assert.equal(h["x-izubot-sesi"], undefined, buruk);
  }
  const h = kepalaTerus(minta(), env);
  assert.equal(h["x-portofolio-proxy"], env.BANK_API_KUNCI);
  assert.equal(h["x-klien-ip"], "203.0.113.9");
});

test("penerus: di belakang Cloudflare x-real-ip pengunjung diabaikan", () => {
  const env = { BANK_API_KUNCI: "k".repeat(40), BANK_API_ASAL: "http://127.0.0.1:8787", IP_DARI_CLOUDFLARE: "1" };
  assert.equal(kepalaTerus(minta("{}", { "cf-connecting-ip": "198.51.100.4" }), env)["x-klien-ip"], "198.51.100.4");
  assert.equal("x-klien-ip" in kepalaTerus(minta(), env), false);
});

test("penerus: tanpa BANK_API_ASAL tidak memanggil apa pun; aksi di luar daftar ditolak; badan > 4 KB ditolak", async () => {
  let dipanggil = 0;
  const ambil = async () => (dipanggil++, new Response("{}"));
  assert.equal(await teruskan("tanya", minta(), { env: {}, ambil }), null);
  assert.equal(await teruskan("pemakaian", minta(), { env: { BANK_API_ASAL: "https://api.test" }, ambil }), null, "pemakaian hanya dari Agent OS");
  const besar = await teruskan("tanya", minta("x".repeat(5000)), { env: { BANK_API_ASAL: "https://api.test" }, ambil });
  assert.equal(besar.status, 413);
  assert.equal(dipanggil, 0);
  const r = await teruskan("tanya", minta('{"pesan":"hai"}'), { env: { BANK_API_ASAL: "https://api.test/", BANK_API_KUNCI: "k" }, ambil: async (url, init) => (dipanggil++, assert.equal(url, "https://api.test/izubot/tanya"), assert.equal(init.body, '{"pesan":"hai"}'), new Response("ok")) });
  assert.equal(await r.text(), "ok");
  assert.deepEqual(AKSI, ["sesi", "tanya", "umpan", "kenal", "hapus"]);
});

test("route: hanya dari situs sendiri, SSE dialirkan tanpa buffer", () => {
  const r = baca("app/(payload)/api/izubot/[aksi]/route.js");
  assert.match(r, /asalSama\(req\)/);
  assert.match(r, /x-accel-buffering/);
  assert.match(r, /signal: req\.signal/, "pengunjung menutup tab = panggilan ke API dibatalkan");
});

test("panel: teks model tidak pernah jadi HTML, Turnstile sebelum sesi, aksi dicek ulang di klien", () => {
  const jsx = baca("components/izubot/Obrolan.jsx");
  assert.doesNotMatch(jsx, /dangerouslySetInnerHTML|innerHTML/);
  assert.match(jsx, /tokenTurnstile\(/);
  assert.match(jsx, /const a = sahkan\(x\)/);
  assert.match(jsx, /role="log"/);
  assert.match(jsx, /role="status"/);
  assert.equal((jsx.match(/<button/g) ?? []).length, (jsx.match(/type="(button|submit)"/g) ?? []).length);
});

test("fakta: berkas konteks LLM sama dengan konten publik situs dan tidak memuat rahasia", async () => {
  const { susunFakta } = await import("../scripts/izubot-fakta.mjs");
  const isi = baca("crates/api/izubot/fakta.md").replace(/\r\n/g, "\n");
  assert.equal(isi, susunFakta(), "jalankan: node scripts/izubot-fakta.mjs");
  assert.doesNotMatch(isi, /sk-|api[_-]?key|password|sandi|BANK_|PAYLOAD_SECRET|postgres(ql)?:\/\//i);
});

test("panel: tiap bagian punya baris grid tetap, supaya daftar pesan tidak meluap ke bawah kolom ketik", () => {
  const css = baca("components/izubot/obrolan.css");
  const baris = css.match(/grid-template-rows:\s*([^;]+);/)[1].trim().split(/\s+(?![^(]*\))/);
  assert.equal(baris.length, 6);
  assert.match(baris[2], /minmax\(0, 1fr\)/);
  for (const [kelas, n] of [["kepala", 1], ["konfirmasi", 2], ["daftar", 3], ["form", 4], ["privasi", 5], ["ts", 6]]) {
    assert.match(css, new RegExp(`\.obrolan__${kelas} \{ grid-row: ${n}; \}`), kelas);
  }
});

test("promptfoo: red-team live memakai penilaian dasar yang sama dengan CI", () => {
  const ambil = (p) => baca(p).split(String.fromCharCode(13)).join("").match(/^defaultTest:[\s\S]*?(?=^tests:)/m)[0];
  assert.equal(ambil("tests/promptfoo/live.yaml"), ambil("tests/promptfoo/promptfooconfig.yaml"));
});

test("panel: teks kecil di atas latar panel memakai --ink-2 (kontras AA), bukan --ink-3", () => {
  const css = baca("components/izubot/obrolan.css");
  for (const sel of [".obrolan__bahasa button", ".obrolan__privasi"]) {
    const blok = css.slice(css.indexOf(sel + " {"), css.indexOf("}", css.indexOf(sel + " {")));
    assert.match(blok, /color: var\(--ink-2\)/, sel);
  }
});

test("panel: reset tombol tidak menimpa latar tombol aksi, dan panel terbuka di atas pemutar musik", () => {
  const ob = baca("components/izubot/obrolan.css");
  const iz = baca("components/izubot/izubot.css");
  // .obrolan button dan .maskot button (0,1,1) mengalahkan .obrolan__tombol--aksi (0,1,0): tombol aksi jadi tanpa latar
  assert.doesNotMatch(ob, /^\.obrolan button \{/m);
  assert.match(ob, /^\.obrolan :where\(button\) \{/m);
  assert.doesNotMatch(iz, /^\.maskot button \{/m);
  assert.match(ob, /\.maskot:has\(\.obrolan\[data-keadaan="buka"\]\) \{\s*z-index: 97;/);
});
