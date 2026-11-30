"use client";
import { useEffect, useRef } from "react";
import { PengendaliLapisan, susunTumpukan, bukaLapisan, batas } from "./lapisan";
import "./lapisan.css";

// Set stiker: lapisan gambar transparan yang bisa ditarik, ditimpa, dan dilepas. Setelah dilepas tiap
// lapisan pulang pelan ke tempatnya menurut urutan diambil (ADR 0029). Lapisan diurutkan dari bawah ke
// atas; x, y, w, h adalah posisi saat terurai di panggung `lebar` x `tinggi`. `buka` (0 sampai 1) mengatur
// tumpukan tertutup sampai terurai. Papan tombol: Tab ke sebuah lapisan, panah menggeser, Escape mengembalikan.
const DALAM = [6, 12, 20, 30, 42]; // geser sejajar per lapisan terhadap penunjuk (px panggung)
const LANGKAH_PANAH = 24;

export default function LapisanStiker({
  lapisan,
  buka = 1,
  lebar = 664,
  tinggi = 672,
  tumpangTindih = 46,
  label = "Layers you can drag",
  petunjuk = "Arrow keys move the layer, Escape puts it back",
  className = "",
}) {
  const akar = useRef(null);
  const panggung = useRef(null);
  const gambar = useRef({});
  const bukaRef = useRef(buka);
  const ayo = useRef(null);

  useEffect(() => {
    bukaRef.current = buka;
    ayo.current?.();
  }, [buka]);

  useEffect(() => {
    const kurangi = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = lapisan.map((l) => l.id);
    const n = lapisan.length;
    const { tutup, geserX } = susunTumpukan(lapisan, tumpangTindih, tinggi, lebar);
    const p = new PengendaliLapisan(id, { kurangiGerak: kurangi });
    const el = (k) => gambar.current[k];
    let skala = 1;
    let bukaNow = kurangi ? bukaRef.current : 0; // naik halus dari tertutup ke nilai tujuan
    let px = 0, py = 0, pxs = 0, pys = 0; // penunjuk, dan versi yang dihaluskan
    let seret = null;
    let raf = 0, tAkhir = 0;
    const timerPanah = {};

    const pasang = () => {
      skala = akar.current.clientWidth / lebar;
      panggung.current.style.transform = `scale(${skala})`;
    };
    const ro = new ResizeObserver(pasang);
    ro.observe(akar.current);
    pasang();

    const gambarKeadaan = () => {
      lapisan.forEach((l, i) => {
        const tt = bukaLapisan(bukaNow, i, n);
        const turun = (tutup[i] - l.y) * (1 - tt);
        const d = kurangi ? 0 : DALAM[Math.min(i, DALAM.length - 1)];
        const o = p.o[l.id];
        const miring = kurangi ? 0 : Math.sin(bukaNow * Math.PI) * (i % 2 ? 1 : -1) * 3 + batas(o.vx * 0.012, -8, 8);
        const e = el(l.id);
        e.style.transform = `translate(${geserX + o.x + pxs * d}px, ${o.y + turun + pys * d * 0.6}px) rotate(${miring}deg)`;
        e.style.zIndex = p.z[l.id];
      });
    };

    const bingkai = (now) => {
      raf = 0;
      const dt = Math.min(0.1, (now - (tAkhir || now)) / 1000);
      tAkhir = now;
      const r = p.langkah(dt, now / 1000);
      for (const k of r.denyut) {
        const e = el(k);
        e.classList.remove("lapisan-denyut");
        void e.offsetWidth; // mulai ulang animasi
        e.classList.add("lapisan-denyut");
      }
      const tujuan = bukaRef.current;
      const sebelum = bukaNow;
      bukaNow = kurangi ? tujuan : bukaNow + (tujuan - bukaNow) * (1 - Math.exp(-8 * dt));
      if (Math.abs(tujuan - bukaNow) < 0.0005) bukaNow = tujuan;
      pxs += (px - pxs) * (1 - Math.exp(-6 * dt));
      pys += (py - pys) * (1 - Math.exp(-6 * dt));
      gambarKeadaan();
      const hidup = r.bergerak || bukaNow !== tujuan || bukaNow !== sebelum || Math.abs(px - pxs) + Math.abs(py - pys) > 0.002;
      if (hidup) raf = requestAnimationFrame(bingkai);
      else tAkhir = 0;
    };
    const mulai = () => {
      if (!raf) raf = requestAnimationFrame(bingkai);
    };
    ayo.current = mulai;

    const turunPenunjuk = (e) => {
      const k = e.target.dataset?.id;
      if (!k) return;
      const o = p.o[k];
      seret = { k, sx: e.clientX, sy: e.clientY, ox: o.x, oy: o.y, lx: e.clientX, ly: e.clientY, lt: performance.now() };
      p.ambil(k, performance.now() / 1000);
      e.target.setPointerCapture(e.pointerId);
      e.target.classList.add("lapisan-pegang");
      mulai();
    };
    const gerakPenunjuk = (e) => {
      const r = akar.current.getBoundingClientRect();
      px = batas(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
      py = batas(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
      if (seret) {
        const t = performance.now();
        const dtp = Math.max(0.008, (t - seret.lt) / 1000);
        const o = p.o[seret.k];
        // kecepatan dihaluskan dari gerak terakhir (px panggung per detik)
        const vx = 0.6 * o.vx + 0.4 * ((e.clientX - seret.lx) / skala / dtp);
        const vy = 0.6 * o.vy + 0.4 * ((e.clientY - seret.ly) / skala / dtp);
        p.geser(seret.k, seret.ox + (e.clientX - seret.sx) / skala, seret.oy + (e.clientY - seret.sy) / skala, vx, vy);
        seret.lx = e.clientX;
        seret.ly = e.clientY;
        seret.lt = t;
      }
      mulai();
    };
    const naikPenunjuk = () => {
      if (!seret) return;
      const s = seret;
      seret = null;
      el(s.k).classList.remove("lapisan-pegang");
      p.lepas(s.k, performance.now() / 1000, { diamDulu: performance.now() - s.lt > 90 });
      mulai();
    };
    const keluarPenunjuk = () => {
      px = 0;
      py = 0;
      mulai();
    };
    const tombol = (e) => {
      const k = e.target.dataset?.id;
      if (!k) return;
      if (e.key === "Escape") {
        p.reset(k);
        mulai();
        return;
      }
      const arah = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!arah) return;
      e.preventDefault();
      const o = p.o[k];
      if (!o.dipegang) p.ambil(k, performance.now() / 1000);
      p.geser(k, o.x + arah[0] * LANGKAH_PANAH, o.y + arah[1] * LANGKAH_PANAH);
      clearTimeout(timerPanah[k]);
      timerPanah[k] = setTimeout(() => {
        p.lepas(k, performance.now() / 1000, { diamDulu: true });
        mulai();
      }, 700);
      mulai();
    };

    const a = akar.current;
    a.addEventListener("pointerdown", turunPenunjuk);
    a.addEventListener("pointermove", gerakPenunjuk);
    a.addEventListener("pointerup", naikPenunjuk);
    a.addEventListener("pointercancel", naikPenunjuk);
    a.addEventListener("pointerleave", keluarPenunjuk);
    a.addEventListener("keydown", tombol);
    gambarKeadaan();
    mulai();
    return () => {
      ayo.current = null;
      cancelAnimationFrame(raf);
      Object.values(timerPanah).forEach(clearTimeout);
      ro.disconnect();
      a.removeEventListener("pointerdown", turunPenunjuk);
      a.removeEventListener("pointermove", gerakPenunjuk);
      a.removeEventListener("pointerup", naikPenunjuk);
      a.removeEventListener("pointercancel", naikPenunjuk);
      a.removeEventListener("pointerleave", keluarPenunjuk);
      a.removeEventListener("keydown", tombol);
    };
  }, [lapisan, lebar, tinggi, tumpangTindih]);

  return (
    <div
      ref={akar}
      className={`lapisan ${className}`.trim()}
      style={{ aspectRatio: `${lebar} / ${tinggi}` }}
      role="group"
      aria-label={label}
    >
      <div ref={panggung} className="lapisan-panggung" style={{ width: lebar, height: tinggi }}>
        {lapisan.map((l) => (
          <img
            key={l.id}
            ref={(e) => {
              gambar.current[l.id] = e;
            }}
            src={l.src}
            alt=""
            draggable={false}
            data-id={l.id}
            tabIndex={0}
            role="button"
            aria-label={`${l.nama ?? l.id}. ${petunjuk}`}
            style={{ left: l.x, top: l.y, width: l.w, height: l.h, touchAction: "none" }}
          />
        ))}
      </div>
    </div>
  );
}
