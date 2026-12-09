# Isi stasiun luar angkasa (modul lab dan eksterior)

Perkayaan 9 Des 2026. Riset dan sumber: `desain/cerita-v5/riset-isi-stasiun.md`.

## Peta berkas

| Berkas | Fungsi |
| --- | --- |
| `components/stasiun/labIsi.js` | data murni (tanpa three.js): letak benda per modul, kru, benda melayang, drone, kotak padat, warna lampu |
| `components/stasiun/labIsi3d.js` | mesh: atlas lukis, layar hidup, cahaya palsu, rakitan gerak (kru, benda melayang, drone) |
| `components/stasiun/lab3d.js` | memanggil keduanya, mengatur cahaya (langit hangat, pantulan dek dingin, isian bumi) |
| `components/stasiun/stasiunLuar.js` | `perkayaan()`: cincin kode warna, jendela berlampu, foil emas, antena, Cupola, pelabuhan dan kapsul, sel panel surya |
| `tests/stasiun-lab-isi.test.mjs`, `tests/stasiun-luar.test.mjs` | tabrakan dengan rel kamera, jalur laci, anggaran, bentuk eksterior |
| `scripts/foto-lab.mjs` | potret cepat modul lab dan zoom (Chrome tetap hidup antar panggilan), pengganti `ukur-stasiun.mjs --lab` yang lama |

## Cara kerja

- **Isi diam** (pipa, kabel, rak kecil, konsol, kapsul, treadmill, kubah): digabung ke kulit modul, nol draw call tambahan.
- **Empat mesh baru**: `isi-papan` (tekstur lukis, atlas 4 x 4, 512 px di HP), `isi-layar` (satu kanvas, dua belas layar dan kaca bumi cupola, 4 gambar per detik), `isi-cahaya` (genangan cahaya, bayangan kontak, cahaya bumi, lampu kedip, satu mesh alfa), `isi-gerak` (satu geometri berisi tiga astronot, delapan benda melayang, satu drone; transform dihitung ulang di CPU 30 kali per detik).
- **Tema per modul**: modul genap = lab (papan info, konsol berlayar tiga, operator mengetik), modul ganjil = kru (kapsul tidur, treadmill, pelari). Tema ikut jumlah modul dari CMS, berapa pun.
- Isi menghindari: jalur rel kamera (z 0,55), pintu rak, dan laci yang meluncur 0,42 m (benda melayang di celah antarrak). Tes menjaganya.
- Jeda gerak dan gerak dikurangi: `atur(d)` hanya dipanggil dengan jam lab yang sudah membeku, jadi isi ikut diam.

## Anggaran (diukur 9 Des 2026, Chrome headless SwiftShader, bukan HP sungguhan)

| | sebelum | sesudah |
| --- | --- | --- |
| draw call modul lab (diam di rak) | 9 sampai 10 | 14 sampai 15 |
| segitiga (dua pass) | 34,9 ribu | 49,1 ribu (HP), 54,2 ribu (desktop) |
| CPU `atur` per pembaruan | 0,002 ms | 1,0 sampai 1,6 ms (30 kali per detik, SwiftShader) |

Batas kampus (100 draw call, 70 ribu segitiga) tidak dilewati. Lab lebih berat dari sebelumnya; fps HP sungguhan belum diukur.
