"""Tekstur lukis tangan untuk dinding, atap, tanah, dan trotoar kampus (ADR 0041, revisi 9 Des 2026).

Dibuat kode (numpy + Pillow), bukan Flow: tiga tekstur menyambung (ubin) berwarna abu terang, diwarnai warna titik
tiap benda di adegan.js. Goresan kuas pendek berarah, bintik, dan tepi cat yang tidak rata, supaya dinding tidak
tampak rata. Jalankan: python scripts/tekstur-lukis.py  -> public/assets/dunia/tek/{lukis,rumput,batu}-{512,256}.webp
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from pathlib import Path

UKURAN = 512
KELUAR = Path(__file__).resolve().parent.parent / "public/assets/dunia/tek"


def derau_periodik(rng, n, rendah, tinggi):
    """Derau menyambung (disaring di ranah frekuensi), nilai 0..1."""
    a = rng.standard_normal((n, n))
    f = np.fft.fft2(a)
    kx = np.fft.fftfreq(n)[:, None] * n
    ky = np.fft.fftfreq(n)[None, :] * n
    k = np.hypot(kx, ky)
    saring = ((k >= rendah) & (k <= tinggi)).astype(float) / np.maximum(k, 1)
    r = np.real(np.fft.ifft2(f * saring))
    r -= r.min()
    return r / r.max()


def goresan(rng, n, jumlah, panjang, lebar, sudut, terang):
    """Goresan kuas pendek; digambar di sembilan salinan supaya menyambung di tepi."""
    img = Image.new("L", (n, n), 128)
    d = ImageDraw.Draw(img)
    for _ in range(jumlah):
        x, y = rng.uniform(0, n, 2)
        a = sudut + rng.normal(0, 0.18)
        p = rng.uniform(0.5, 1.0) * panjang
        nilai = int(128 + rng.choice([-1, 1]) * rng.uniform(0.35, 1.0) * terang)
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                d.line([(x + ox, y + oy), (x + ox + np.cos(a) * p, y + oy + np.sin(a) * p)], fill=nilai, width=int(rng.uniform(0.6, 1.0) * lebar))
    return np.asarray(img.filter(ImageFilter.GaussianBlur(0.9)), dtype=float) / 255 - 0.5


def simpan(nama, arr):
    arr = np.clip(arr, 0, 1)
    img = Image.fromarray((arr * 255).astype(np.uint8), "L").convert("RGB")
    for n in (512, 256):
        img.resize((n, n), Image.LANCZOS).save(KELUAR / f"{nama}-{n}.webp", "WEBP", quality=80)


def lukis(rng):
    # Revisi 16 Des 2026 (keluhan Farrez "tekstur berbercak, jelek"): bercak frekuensi rendah dibuang, karena lembar
    # look-dev kampus meminta tiga nada per bahan tanpa gradasi baru. Yang tersisa plester halus: butir cat dan sapuan
    # kuas samar yang hanya terbaca dari dekat. Simpangan sekitar 0,02 (dulu 0,05 dengan bercak selebar 1 m).
    n = UKURAN
    dasar = 0.93 + 0.025 * (derau_periodik(rng, n, 24, 80) - 0.5)
    dasar += 0.07 * goresan(rng, n, 380, 70, 7, 0.0, 70)  # kuas lebar mendatar, samar
    dasar += 0.02 * (rng.random((n, n)) - 0.5)  # butir cat
    return dasar


def rumput(rng):
    # Revisi 16 Des 2026: tanpa bercak awan (dulu 0,26 frekuensi 2 sampai 7 per ubin, terbaca noda di layar). Helai rumput
    # pendek yang rapat dan samar, jadi tanah tetap satu nada dari jauh.
    n = UKURAN
    dasar = 0.92 + 0.02 * (derau_periodik(rng, n, 20, 80) - 0.5)
    dasar += 0.14 * goresan(rng, n, 2600, 16, 2, -np.pi / 2, 90)  # helai rumput tegak
    dasar += 0.02 * (rng.random((n, n)) - 0.5)
    return dasar


def batu(rng):
    n = UKURAN
    img = Image.new("L", (n, n), 150)
    d = ImageDraw.Draw(img)
    # paving acak: baris setinggi 85 px dengan lebar batu bervariasi, siar gelap di antaranya
    tinggi = 64
    for baris in range(n // tinggi):
        y = baris * tinggi
        # lebar batu dipilih supaya satu baris tepat n piksel (menyambung di tepi kiri-kanan)
        lebar_batu = []
        sisa = n
        while sisa > 0:
            w = rng.uniform(70, 140)
            if sisa - w < 70:
                w = sisa
            lebar_batu.append(w)
            sisa -= w
        x = rng.uniform(0, 60)
        for w in lebar_batu:
            nilai = int(rng.uniform(222, 246))
            for ox in (-n, 0, n):
                d.rectangle([x + ox + 3, y + 3, x + ox + w - 3, y + tinggi - 3], fill=nilai)
            x += w
    a = np.asarray(img, dtype=float) / 255
    a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6)), dtype=float) / 255
    a += 0.03 * goresan(rng, n, 500, 50, 4, 0.2, 60) + 0.02 * (rng.random((n, n)) - 0.5)
    return a


if __name__ == "__main__":
    KELUAR.mkdir(parents=True, exist_ok=True)
    for nama, fn, benih in (("lukis", lukis, 11), ("rumput", rumput, 22), ("batu", batu, 33)):
        a = fn(np.random.default_rng(benih))
        print(nama, "rata-rata", round(float(a.mean()), 3), "simpangan", round(float(a.std()), 3))
        simpan(nama, a)
