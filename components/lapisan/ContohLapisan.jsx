"use client";
import { useState } from "react";
import LapisanStiker from "./LapisanStiker";
import { LAPISAN_CONTOH } from "../../content/lapisan-contoh";

// Halaman contoh set stiker: geser untuk membuka atau menutup, tarik tiap lapisan.
export default function ContohLapisan() {
  const [buka, setBuka] = useState(1);
  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: "24px 16px", background: "#e8971c", minHeight: "100dvh" }}>
      <LapisanStiker lapisan={LAPISAN_CONTOH} buka={buka} label="Burger layers you can drag" />
      <label style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 16, color: "#2b1408", fontWeight: 600 }}>
        Open
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={buka}
          onChange={(e) => setBuka(Number(e.target.value))}
          style={{ flex: 1, minHeight: 44, accentColor: "#2b1408" }}
        />
      </label>
    </main>
  );
}
