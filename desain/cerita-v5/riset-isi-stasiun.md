# Riset isi stasiun (9 Des 2026)

Permintaan Farrez 9 Des 2026: "stasiun space station itu masih terlalu polos, isinya hanya segitu saja dan cukup aneh dari segi
lighting, objek, tekstur, dan lain-lain di dalamnya." Riset oleh subagen `peneliti` (Opus, effort medium), laporan dicek ulang
oleh agen induk. Label: **V** halaman dibaca, **I** ringkasan atau Wikipedia, **D** dugaan tanpa sumber yang dibaca.

## Isi nyata modul ISS (dipakai untuk bentuk dan letak)

| Temuan | Sumber | Label | Dipakai di |
|---|---|---|---|
| Destiny: 24 rak, enam per sisi; bay kosong ditutup tirai | [Wikipedia](https://en.wikipedia.org/wiki/Destiny_(ISS_module)) | I | tirai di ceruk rak kosong (`labIsi.js`) |
| Kerucut ujung modul berwarna biru dan putih sebagai penanda arah | sama | I | garis kode warna ujung modul, cincin biru dan kuning di eksterior |
| Rak ISPR sekitar 2 x 1,05 x 0,86 m, port utilitas untuk kabel antarrak | [Wikipedia](https://en.wikipedia.org/wiki/International_Standard_Payload_Rack) | I | kabel tipis di atas loker, pipa tegak di celah rak |
| Cupola: tujuh jendela (enam samping, satu bulat di tengah) | [Wikipedia](https://en.wikipedia.org/wiki/Cupola_(ISS_module)) | I | kubah di dek node dengan bumi berputar; kubah kecil di bawah simpul eksterior |
| Harmony: kabin tidur empat kru; kabin kru seukuran kamar pas baju, kantong tidur, laptop | [Wikipedia](https://en.wikipedia.org/wiki/Harmony_(ISS_module)), [ESA](https://www.esa.int/ESA_Multimedia/Images/2021/05/Thomas_Pesquet_in_crew_quarter) | I, V | kapsul tidur bersusun dua berjendela bulat |
| COLBERT: treadmill di atas pegas, pelari diikat tali elastis di bahu dan pinggang | [Wikipedia](https://en.wikipedia.org/wiki/Combined_Operational_Load_Bearing_External_Resistance_Treadmill) | I | treadmill dengan harness bungee dan pelari berkaki bergerak |
| Lampu LED (SSLA) berganti warna, suhu, dan intensitas dalam siklus 24 jam | [NASA](https://www.nasa.gov/missions/station/nasa-research-boosts-led-lamps-for-home-and-garden/) | V | panel lampu plafon yang warnanya bergeser pelan (`warnaLampu`) |
| Tas kargo kain (CTB) membawa perbekalan | NTRS 20160002631 (hanya ringkasan pencarian) | D | tumpukan tas bersabuk velcro di dinding jendela |
| Layar tabung Alien: Isolation sengaja kotor, bergaris | [Game Informer](https://gameinformer.com/games/alien_isolation/b/playstation4/archive/2014/04/19/alien-isolation-developer-diary-details-the-retro-future-aesthetic.aspx) | I | layar hidup dengan grid dan garis, bukan layar bersih |
| Lantai tiap departemen punya warna sendiri, decal hemat | [Paradise Station](https://devdocs.paradisestation.org/mapping/design/) | V | kode warna per modul (biru dingin, koral hangat), belang kuning-hitam hanya di palka |

## Teknik (three.js)

| Aturan | Sumber | Label |
|---|---|---|
| Satu lampu arah ditambah HemisphereLight; strip lampu berupa bahan emissive, tanpa PointLight per lampu | [discoverthreejs](https://discoverthreejs.com/tips-and-tricks/), [MeshToonMaterial](https://threejs.org/docs/pages/MeshToonMaterial.html) | V |
| Bayangan kontak palsu: bidang gradasi, `transparent`, `depthWrite: false`, sedikit di atas permukaan | [manual shadows](https://threejs.org/manual/pages/shadows.html) | V |
| `mergeGeometries` mengembalikan `null` bila atribut tidak cocok | [BufferGeometryUtils](https://threejs.org/docs/pages/module-BufferGeometryUtils.html) | V |
| Satu `CanvasTexture` untuk semua layar, digambar ulang beberapa kali per detik | [CanvasTexture](https://threejs.org/docs/pages/CanvasTexture.html) | V |
| Anggaran draw call HP sekitar 100 sampai 200 (mesin PlayCanvas, bukan batas three.js) | [PlayCanvas](https://developer.playcanvas.com/user-manual/optimization/guidelines/) | I |
| Cahaya volumetrik palsu, cahaya bumi dari kubah, pencegahan silau | tidak ada sumber yang dibaca | D |

## Yang tidak terverifikasi

- Oxygen Not Included, Two Point, Astroneer, Kerbal, Duck Season: tidak ada sumber pengembang tentang interior, jadi tidak dipakai.
- Isi rak EXPRESS dan ARED, ukuran CTB, velcro dan benda melayang (bola air): hanya dugaan; bentuknya dipilih untuk terbaca, bukan akurat.
- Syarat dua sumber independen belum terpenuhi untuk butir game dan sebagian lighting.
- Subagen melaporkan satu halaman (Game Informer) yang memuat blok `agent` yang menyuruh memakai endpoint pencarian situs: tidak diikuti.

## Keputusan gaya

Satu paket seirama kampus (garis tinta, ramp toon, palet krem dengan aksen biru, koral, kuning), bukan campuran:
kode warna per modul menggantikan warna acak; tekstur dilukis di kanvas dengan goyang tangan dan bintik (ADR 0041), tanpa
berkas gambar dan tanpa kredit Flow; semua isi diam digabung ke kulit modul.
