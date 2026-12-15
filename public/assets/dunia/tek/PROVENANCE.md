# Asal tekstur kampus (ADR 0041)

Semua berkas abu-abu terang berukuran 512 px (desktop) dan 256 px (HP), WebP q80, menyambung (ubin). Warna benda datang
dari warna titik di `components/stasiun/adegan.js`, jadi satu tekstur melayani semua warna divisi.

| Berkas | Dipakai untuk | Asal |
|---|---|---|
| `karpet-*`, `papan-*` | lantai gedung | Dari ADR 0041 (3 Des 2026). Catatan prompt dan kredit Flow tidak ada di repo ini; catat di sini bila ditemukan. |
| `lukis-*` | dinding dan atap gedung, dinding penahan teras, podium, tepian kanal (periode 3 m) | Dibuat kode: `scripts/tekstur-lukis.py` (numpy + Pillow, benih 11), 9 Des 2026. Goresan kuas mendatar, sapuan menyilang, bintik cat. Bukan buatan AI. |
| `rumput-*` | tanah di atas teras (periode 2,5 m) | Sama, benih 22: helai rumput tegak berkerumun di atas bercak warna. Bukan buatan AI. |
| `batu-*` | jalan setapak kanal (periode 3 m) | Sama, benih 33: paving berbaris dengan siar gelap. Bukan buatan AI. |

Revisi 16 Des 2026: `lukis-*`, `rumput-*`, dan `batu-*` dibuat ulang dengan skrip yang sama tanpa bercak frekuensi rendah
(lukis: dasar 0,93, derau halus, goresan, butir; batu: nilai 222 sampai 246). Bercak lama terbaca kotor dan berbintik dari
jarak bidikan (keluhan Farrez, bab Company ERP). Tetap bukan buatan AI dan tanpa kuota Flow.

Dibuat kode, bukan Flow, supaya tidak memakai kuota Flow tanpa persetujuan Farrez dan bisa dibuat ulang persis
(`python scripts/tekstur-lukis.py`). Bila Farrez ingin versi Flow, gambar dari Flow menggantikan berkas dengan nama sama
dan blok gayanya masuk lembar look-dev.
