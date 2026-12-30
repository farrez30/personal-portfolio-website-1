# Look-dev: maket hidup (kampus dan seterusnya)

Dipilih Farrez 30 Des 2026 dari papan empat arah (`_referensi/portofolio-arah/realisme-2026-12-30/`):
**maket hidup, tokoh 2D tetap**. Menggantikan tampilan "toon rata" untuk dunia; tokoh, maskot, dan UI tidak berubah.
Contoh pertama gedung `dorongan`, disetujui, lalu disebar ke semua adegan pada hari yang sama (ADR 0074).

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

## Adegan di luar ruangan

| Adegan | Perlakuan |
|---|---|
| Kampus, tanah, jalan, pohon, kota | `butiran` (`dunia.js`): belang halus menurut posisi dunia, satu tekstur derau 64 x 64, bidang proyeksi ikut arah muka. Garis tinta kampus dimatikan |
| Pohon | tajuk tiga gumpalan, tiga hijau |
| Senja | langit `#9e93cc` kuat 2,0 (dulu `#7d8fd6` 1,7), matahari 1,8 (dulu 2,1): bayangan tidak lagi biru keras |
| Awan | bentuk bergelombang halus, tiga nada plus derau, tepi tinta samar |
| Peta dan globe | tekstur dipanggang ulang (`scripts/panggang-peta.mjs`): belang darat dan laut, halo perairan dangkal, garis pantai tipis |
| Modul lab | badan di-bake ulang berserat (`scripts/lab-bake/bangun.py`), loker diberi kisi, sekrup, cincin lampu, dan engsel; garis tinta 0,12 |

## Anggaran

- Berkas bake gedung: total sekitar 3,4 MB, dari 4,0 MB (WebP kualitas 72). `lab.bin` 306 KB jadi 309 KB.
- Draw call hampir sama. Segitiga naik sekitar 10 ribu di kampus (pohon) dan sekitar 25 ribu di modul lab (detail loker).
- CPU per bingkai (`ukur-bingkai`, 390 x 844, Chrome di PC) setara situs sebelumnya, selisih di dalam derau kecuali
  modul lab yang naik sekitar 0,1 ms. HP sungguhan belum diukur.

## Belum tercakup

Pantulan (roughness) dan buram kedalaman tidak bisa dipanggang.
