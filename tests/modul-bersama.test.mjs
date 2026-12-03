// Aturan ADR 0050: modul polos yang dipakai bersama situs Next dan situs SvelteKit (web/) tidak boleh
// mengimpor React, Next, alias "@/" (hanya dikenal jsconfig situs lama), atau komponen .jsx. Situs
// baru mengimpor modul ini lewat path, jadi satu impor seperti itu mematahkan build web/.
// Pembungkus React (DuniaV5.jsx, KartuBabak.jsx, ModulLab.jsx, Pembuka.jsx, PemutarMusik.jsx, dll.)
// memang .jsx dan tidak ikut diperiksa.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const FOLDER = ["components/stasiun", "components/pembuka", "components/musik"];

// Pengecualian yang disengaja, dengan alasannya. Kosong per 4 Des 2026.
const PENGECUALIAN = new Map();

const SUMBER = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*)["']([^"']+)["']/g;

export function imporTerlarang(kode) {
  const hasil = [];
  for (const [, spes] of kode.matchAll(SUMBER)) {
    if (
      /^(react|react-dom|next)(\/|$)/.test(spes) ||
      spes.startsWith("@/") ||
      /\.jsx$/.test(spes)
    ) {
      hasil.push(spes);
    }
  }
  return hasil;
}

const berkas = FOLDER.flatMap((f) =>
  readdirSync(f)
    .filter((n) => n.endsWith(".js"))
    .map((n) => join(f, n).replaceAll("\\", "/")),
);

test("ada modul polos yang diperiksa di ketiga folder", () => {
  for (const f of FOLDER) assert.ok(berkas.some((b) => b.startsWith(f + "/")), f);
});

test("modul polos bebas React, Next, alias @/ dan .jsx", () => {
  const langgar = berkas
    .filter((b) => !PENGECUALIAN.has(b))
    .map((b) => [b, imporTerlarang(readFileSync(b, "utf8"))])
    .filter(([, s]) => s.length);
  assert.deepEqual(langgar, []);
});

test("pemeriksa menangkap setiap bentuk impor terlarang", () => {
  const rusak = `
    import { useEffect } from "react";
    import Link from 'next/link';
    import { ambilIsi } from "@/lib/isi/ambil";
    export { default } from "./Kartu.jsx";
    const r = await import("react-dom/client");
    const n = require("next/navigation");
    import "react/jsx-runtime";`;
  assert.deepEqual(imporTerlarang(rusak), [
    "react",
    "next/link",
    "@/lib/isi/ambil",
    "./Kartu.jsx",
    "react-dom/client",
    "next/navigation",
    "react/jsx-runtime",
  ]);
});

test("impor yang boleh tidak ditandai", () => {
  const sah = `
    import * as THREE from "three";
    import { OutlineEffect } from "three/examples/jsm/effects/OutlineEffect.js";
    import { POSE } from "./naskah.js";
    import data from "../../content/cerita-v5.js";
    import { gsap } from "gsap";
    const nextFrame = 1; // kata "next" di kode biasa bukan impor`;
  assert.deepEqual(imporTerlarang(sah), []);
});
