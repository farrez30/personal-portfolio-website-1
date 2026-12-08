// Turnstile di panel chat: cek tanpa interaksi dibatasi waktu, tetapi begitu kotak centang muncul kita menunggu
// pengunjung (dulu kotak dihapus beberapa detik setelah muncul karena jam 20 detik tetap jalan).
import { test } from "node:test";
import assert from "node:assert/strict";
import { tokenTurnstile } from "../components/izubot/obrolan/api.js";
import { TEKS } from "../components/izubot/obrolan/teks.js";

// Tiruan window.turnstile: skenario menentukan callback mana yang dipanggil dan kapan.
function pasang(skenario) {
  const dihapus = [];
  globalThis.document = {};
  globalThis.window = {
    turnstile: {
      render(_wadah, o) {
        skenario(o);
        return "w1";
      },
      remove: (id) => dihapus.push(id),
    },
  };
  return dihapus;
}
const tunda = (ms) => new Promise((r) => setTimeout(r, ms));

test("turnstile: kotak centang muncul, pengunjung mencentang lewat dari batas cek otomatis, token tetap diterima", async () => {
  const dihapus = pasang((o) => {
    setTimeout(() => o["before-interactive-callback"](), 5);
    setTimeout(() => o.callback("token-ok"), 80);
  });
  assert.equal(await tokenTurnstile({}, "kunci", "en", 20), "token-ok");
  await tunda(5);
  assert.deepEqual(dihapus, ["w1"]);
});

test("turnstile: tanpa jawaban dan tanpa kotak centang, gagal di batas waktu dan widget dibersihkan", async () => {
  const dihapus = pasang(() => {});
  await assert.rejects(tokenTurnstile({}, "kunci", "en", 20), /turnstile/);
  assert.deepEqual(dihapus, ["w1"]);
});

test("turnstile: kotak centang dibiarkan sampai Turnstile sendiri menyerah, gagal sekali saja", async () => {
  const dihapus = pasang((o) => {
    o["before-interactive-callback"]();
    setTimeout(() => o["timeout-callback"](), 40);
    setTimeout(() => o.callback("terlambat"), 60);
  });
  await assert.rejects(tokenTurnstile({}, "kunci", "id", 20), /turnstile/);
  await tunda(40);
  assert.deepEqual(dihapus, ["w1"]);
});

test("turnstile: pesan gagal mengarah ke tombol Coba lagi, bukan muat ulang halaman", () => {
  assert.doesNotMatch(TEKS.en.galat.turnstile, /reload/i);
  assert.doesNotMatch(TEKS.id.galat.turnstile, /muat ulang/i);
  assert.match(TEKS.en.galat.turnstile, new RegExp(TEKS.en.ulangi));
  assert.match(TEKS.id.galat.turnstile, new RegExp(TEKS.id.ulangi));
});

test("turnstile: batas cek otomatis bawaan 60 detik (di dunia 3D cek bisa lewat 20 detik)", async () => {
  const { readFileSync } = await import("node:fs");
  const api = readFileSync(new URL("../components/izubot/obrolan/api.js", import.meta.url), "utf8");
  assert.match(api, /tokenTurnstile\(wadah, kunciSitus, bahasa, batasMs = 60000\)/);
});

test("obrolan: cek Turnstile dimulai saat panel dibuka dan kirim memakai janji sesi yang sama", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../components/izubot/Obrolan.jsx", import.meta.url), "utf8");
  assert.match(src, /if \(terbuka && data\) ambilSesi\(\)\.catch/);
  assert.match(src, /if \(!paksaBaru && janjiSesi\.current\) return janjiSesi\.current;/);
});

test("obrolan: panel memakai data-lenis-prevent supaya roda mouse menggulir daftar pesan, bukan halaman", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../components/izubot/Obrolan.jsx", import.meta.url), "utf8");
  assert.match(src, /<section className="obrolan" data-lenis-prevent /);
});

test("obrolan: cek Turnstile yang gagal diulang satu kali sebelum galat ditampilkan", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../components/izubot/Obrolan.jsx", import.meta.url), "utf8");
  assert.match(src, /await ambilToken\(\)\s*\.catch\(ambilToken\)/);
});

// Turnstile mencoba ulang sendiri (reset) sesudah galat. Widget yang sudah kita hapus tidak boleh dicoba ulang:
// itu melempar "Nothing to reset found for provided container" di konsol (dilaporkan 8 Des 2026, farrez.dev).
test("turnstile: tanpa coba ulang otomatis, dan galat dinyatakan sudah ditangani", async () => {
  let opsi;
  let balik;
  pasang((o) => {
    opsi = o;
    balik = o["error-callback"]();
  });
  await assert.rejects(tokenTurnstile({}, "kunci", "en", 20), /turnstile/);
  assert.equal(opsi.retry, "never");
  assert.equal(opsi["refresh-expired"], "never");
  assert.equal(opsi["refresh-timeout"], "never");
  assert.equal(balik, true);
});

test("turnstile: remove yang melempar tidak membocorkan galat lain", async () => {
  const dihapus = pasang(() => {});
  globalThis.window.turnstile.remove = () => {
    throw new Error("Nothing to reset found for provided container");
  };
  await assert.rejects(tokenTurnstile({}, "kunci", "en", 20), /^Error: turnstile$/);
  assert.deepEqual(dihapus, []);
});
