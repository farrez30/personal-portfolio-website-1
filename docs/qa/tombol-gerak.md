# Laporan uji: mikro-interaksi tombol (29 Des 2026)

Efek dari katalog gerak UI di ai-farrez, konteks portofolio (TBL-01, TBL-13, TBL-14). Tes: `tests/tombol-gerak.test.mjs`.

| ID | Kelompok | Langkah | Hasil |
|---|---|---|---|
| P1 | normal | arahkan ke ajakan utama: kata naik keluar, kembarannya menyusul, 420 ms | lulus, 6 bingkai dilihat |
| P2 | normal | tekan: mengecil ke 0,97 | lulus |
| P3 | normal | kirim formulir: amplop terangkat selama `aria-busy` | terbukti di farrez.dev, permintaan EmailJS dicegat dan ditiru di browser uji sehingga tidak ada email keluar: tombol terkunci, label "Email…", amplop naik dan miring di 5 bingkai (0 sampai 559 ms), lalu pulih dengan "Sent. Thank you." |
| P3a | gagal | server email membalas 500 | defect lama (severity sedang, priority tinggi): pesan ikut menuduh isian kosong. Diperbaiki dengan tes merah dulu; kini hanya "That didn't send. Try again, or reach me on WhatsApp." dan isian tetap ada |
| P3b | edge | gerak dikurangi | `animation-name: none`, tombol tetap terkunci dan label tetap berganti |
| P4 | edge | 320, 390, 1280 px, bahasa Indonesia: tinggi tombol 48,4 px seperti versi tayang, tanpa luapan | lulus |
| P5 | aksesibilitas | Tab ke tombol | lulus, gulirannya sama dengan hover |
| P6 | aksesibilitas | gerak dikurangi | lulus, tidak ada perpindahan |
| P7 | performa | gerbang anggaran | lolos: JS imersif 571 dari 573 KB, ringan 255 dari 344 KB, CLS 0,074 dan 0 |

Mutasi: 5 dicoba, 5 tertangkap. Sengaja tidak dipakai: tombol magnetik dan kursor khusus (JS imersif tinggal 2 KB dan
tidak ada gunanya di HP), guliran per huruf (menambah elemen per huruf dan dibaca patah oleh sebagian pembaca layar).
