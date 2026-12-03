"use client";
import { useEffect, useRef, useState } from "react";

// Alamat email yang disalin sekali klik (pola Rauno dan Nathan Trost): kabarnya muncul di tempat,
// bukan toast. Tanpa izin clipboard (http, browser lama) jatuh ke mailto biasa.
export default function SalinEmail({ email, label, tersalin }) {
  const [baru, setBaru] = useState(false);
  const jam = useRef(null);
  useEffect(() => () => clearTimeout(jam.current), []);

  const salin = async (e) => {
    if (!navigator.clipboard) return;
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(email);
      setBaru(true);
      clearTimeout(jam.current);
      jam.current = setTimeout(() => setBaru(false), 1800);
    } catch {
      location.href = `mailto:${email}`;
    }
  };

  return (
    <a href={`mailto:${email}`} className="mono ringan-surel" onClick={salin} aria-label={`${label}: ${email}`} data-tersalin={baru || undefined}>
      <span className="ringan-surel__alamat">{email}</span>
      <span className="ringan-surel__kabar" role="status">{baru ? tersalin : ""}</span>
    </a>
  );
}
