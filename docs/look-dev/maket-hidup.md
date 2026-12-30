# Look-dev: maket hidup (kampus dan seterusnya)

Dipilih Farrez 30 Des 2026 dari papan empat arah (`_referensi/portofolio-arah/realisme-2026-12-30/`):
**maket hidup, tokoh 2D tetap**. Menggantikan tampilan "toon rata" untuk dunia; tokoh, maskot, dan UI tidak berubah.
Contoh pertama: gedung `dorongan`. Gedung dan adegan lain menyusul setelah contoh disetujui.

## Arah

Miniatur yang difoto sore hari. Benda punya bahan (serat, plester, anyaman), tepi menangkap cahaya, bayangan lembut,
tanpa garis tinta di benda yang sudah berbahan. Tokoh 2D tetap bergaris: mereka karakter, bukan bagian maket.

## Bahan (dipanggang, `scripts/gedung-bake/bangun.py`, `bertekstur`)

| Jenis | Pola | Terang | Relief |
|---|---|---|---|
| Papan lantai | noise regang searah serat, skala 5 x (0,5; 7; 7) | 0,62 sampai 1,24 | bump 0,3 / 12 mm |
| Kain (permadani, rumbai, kanopi) | noise skala 22 | 0,78 sampai 1,18 | bump 0,6 / 20 mm |
| Dinding | noise skala 1,6 | 0,80 sampai 1,12 | bump 0,3 / 20 mm (skala 11) |
| Lainnya | sama dengan dinding | | bump 0,15 |

Atlas 1536 px menelan detail di bawah sekitar 2 cm, jadi serat sengaja kasar. Ditambah lebih halus hanya memperbesar
berkas (WebP) tanpa terlihat.

## Cahaya dan warna

| | Toon sebelumnya | Maket |
|---|---|---|
| Matahari | `#ffa25e`, 3,4, sudut 4° | `#ffb070`, 4,0, sudut 6° |
| Langit | `#8f9ae0`, 0,75 | `#a9b4e8`, 0,8 |
| Lampu titik | `#ffb866`, 70 W | 60 W |
| Paparan hasil bake | 1,0 | 0,66 (-0,6 stop) |
| Warna papan lantai | terang, `#d3ad72` sampai `#f0d29a` | lebih tua dan beragam, `#a97a49` sampai `#dcb37a` |
| Bayangan tokoh (semua ruang, `isiHidup.js`) | cakram rata | lembut, memanjang menjauhi matahari |

Tone mapping tetap milik situs (ADR 0069).

## Anggaran

- Unduhan per gedung: tidak lebih besar dari sebelum maket. `dorongan`: 600 KB jadi 494 KB (WebP kualitas 72).
- Segitiga dan draw call: sama. Tidak ada shader, lampu, atau pass baru untuk bahan.
- HP: tidak ada kerja GPU tambahan dari bahan; ukur A/B sebelum disebar.

## Belum tercakup

Pantulan (roughness) dan buram kedalaman tidak bisa dipanggang. Alun-alun, awan, peta, kota, globe, dan modul lab
punya bahan sendiri dan dikerjakan saat penyebaran.
