# Izubot diseret: riset variasi (4 Des 2026)

Permintaan Farrez: "bot nya bisa digeser2 digerakkan oleh mouse dan tangan serta kaki nya lemas pasrah, atau kadang
randomly memberontak seperti anak kucing yang sedang diambil ... dll banyak variasi nya." Riset oleh subagen
peneliti (Opus 5.5, effort medium). Label: T = sumber dibaca, S = sekunder/ringkasan, D = dugaan desain.

## Bukti utama
- Shimeji-ee `conf/actions.xml` (T, github.com/MisakoChan/shimeji-ee): Dragged = Pinched lalu Resisting. Pinched
  memilih pose dari selisih kaki ke kursor (+-30, +-50 px), jadi badan berayun seperti bandul. Resisting: dua
  bingkai berontak bergantian tiap 5 tick, tenang 50-100 tick, ditutup bergantian cepat tiap 2 tick. Thrown =
  Falling dengan kecepatan awal = dx, dy kursor (gravitasi, hambatan udara), lalu Bouncing dan Stand di lantai,
  GrabWall di dinding, GrabCeiling di langit-langit.
- Anak kucing lemas total saat diangkat tengkuknya, refleks untuk dibawa induk; hilang setelah remaja (T, Tufts
  2019). Pozza dkk. 2008, "clipnosis" (S, teks penuh gagal dibuka).
- Bayi dan anak tikus yang digendong diam dan meringkuk, tungkai terlipat (S, Esposito dkk., Current Biology 2013).
- Kucing yang ditahan penuh delapan kali lebih sering meronta (S, Moody dkk. 2018).
- Balita "boneless": lemas sebagai protes (S, Cleveland Clinic).
- Prinsip animasi: follow-through, overlapping action, squash and stretch, arcs, anticipation (T).
- WCAG 2.2: 2.5.7 Dragging Movements (alternatif satu penunjuk), 2.5.2 Pointer Cancellation (selesai di pointerup,
  bisa dibatalkan), 2.3.3 Animation from Interactions (gerak dikurangi) (T). MDN setPointerCapture, touch-action
  none (T).

## Variasi yang dipasang (pemicu, gerak)
| # | Nama | Pemicu | Gerak | Dasar |
|---|---|---|---|---|
| V1 | Kaget diangkat | pointerdown di kepala | mata membulat, antena memantul, tungkai melebar sekali, lalu menggantung | prinsip anticipation (D) |
| V2 | Bandul | diseret mendatar | badan miring melawan arah seret, tungkai tertinggal | Shimeji Pinched (T) |
| V3 | Pasrah | diam > 0,6 s | tungkai lurus ke bawah, ayunan meredam 1 s, mata setengah, antena layu, "menghela" | refleks tengkuk (T) |
| V4 | Meringkuk | diam > 3 s (selang-seling dengan V3) | lutut naik, tangan ke dada | menggendong (S) |
| V5 | Meronta | acak tiap 2-6 s saat dipegang | badan memuntir, kaki mengayuh beda fase, tangan mencakar, muka mengerut, 0,6-1,2 s | Shimeji Resisting (T), Moody (S) |
| V6 | Meronta lalu menyerah | dipegang > 8 s | ledakan makin rapat dan cepat, lalu lunglai dengan helaan | Shimeji Resisting (T) + D |
| V7 | Dikocok | 3+ balik arah dalam 600 ms | tungkai mencambuk, antena bergetar, lalu mata pusing 1-1,5 s | D |
| V8/V9 | Ditarik cepat ke atas/bawah | kecepatan tegak | atas: badan memanjang, kaki tertinggal; bawah: tangan dan antena melayang | squash and stretch (T) |
| V10 | Bendera | seret mendatar cepat | miring maksimal, tangan berkibar di belakang, mata menyipit | Shimeji (T) + D |
| V11 | Jatuh | dilepas pelan | jatuh, gepeng 120 ms, memantul 1-2 kali kecil, berdiri, mengibas debu | Shimeji Falling/Bouncing (T) |
| V12 | Dilempar | dilepas cepat | kecepatan awal = rata-rata kecepatan penunjuk 50-100 ms terakhir, berputar di parabola, mendarat keras, pusing | Shimeji Thrown (T) |
| V13 | Menempel tepi | lemparan kena tepi layar | menempel dinding lalu merosot, atau gepeng; tepi atas: bergelantung | Shimeji GrabWall/GrabCeiling (T) |
| V14 | Hinggap | dilepas di atas elemen halaman | duduk di tepi atas elemen, kaki menjuntai | Shimeji lantai jendela (T), elemen DOM (D) |
| V15 | Lemas protes | diangkat lagi < 3 s setelah mendarat, atau angkatan ketiga beruntun | tungkai lemas total, badan "tumpah" ke bawah, cemberut | balita boneless (S) |
| V16 | Diayun tidur | ayunan pelan teratur 0,8-2 s | peluang meronta turun, mata terpejam, zzz | menggendong (S) |

Angka ambang (detik, px, kecepatan) adalah usulan desain, bukan dari sumber.

## Aksesibilitas
- Pointer events + setPointerCapture, `touch-action: none` hanya di tokoh. Seret mulai setelah 6-10 px; di bawah
  itu, pointerup membuka chat (2.5.2).
- Escape saat menyeret = kembali ke tempat semula. Keyboard: tombol tetap membuka chat; seret hanya hiburan (2.5.7
  dibaca tidak wajib untuk gerak yang murni dekoratif, tafsiran, bukan teks W3C), jadi tidak ada fungsi yang hanya
  bisa lewat seret: chat tetap terbuka dengan klik atau Enter, dan pulang ke dock terjadi sendiri.
- Gerak dikurangi: tanpa putar, kocok, pantul; seret hanya memindah posisi dan mendarat tanpa pantulan.
