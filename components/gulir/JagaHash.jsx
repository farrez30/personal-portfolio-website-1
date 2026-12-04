"use client";

// Dipasang di beranda: tautan /#modul-lab (tombol Back halaman proyek) dan #kontak mendarat di
// seksinya walau tata letak masih memanjang sesudah router menggulir. Lihat jaga.js.
import { useEffect } from "react";
import { jagaHash } from "./jaga";

export default function JagaHash() {
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    const el = id && document.getElementById(id);
    if (el) return jagaHash(el);
  }, []);
  return null;
}
