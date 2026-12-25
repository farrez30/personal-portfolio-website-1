# Gedung kampus: model ulang dan bake (ADR 0070)

Keluarannya `public/assets/dunia/gedung/<id>.bin`, dibaca `components/stasiun/gedungBake.js`.

## Kapan dijalankan ulang

Setiap kali isi atau cangkang gedung di `components/stasiun/lantai.js` berubah. Kalau tidak, gedung bake menimpa
perubahan itu dengan bentuk lama.

## Cara

1. Pasang bpy sekali (Python 3.13, sekitar 800 MB):
   ```powershell
   uv venv --python 3.13 D:\Temp\bake\venv
   ```
   ```powershell
   uv pip install --python D:\Temp\bake\venv\Scripts\python.exe bpy==5.3.1 numpy
   ```
2. Sajikan situs yang memuat perubahan `lantai.js`, lalu ambil geometrinya:
   ```powershell
   node scripts/gedung-bake/ambil.mjs http://localhost:5397/en D:\Temp\bake\gedung
   ```
3. Model dan bake (GPU bila ada, sekitar 6 menit untuk tujuh gedung di RX 6700 XT):
   ```powershell
   D:\Temp\bake\venv\Scripts\python.exe -I scripts/gedung-bake/bangun.py D:\Temp\bake\gedung public/assets/dunia/gedung
   ```
   Satu gedung saja: tambahkan `160 1536 dorongan` di belakang.
4. `node --test tests/gedung-bake.test.mjs`, lalu potret semua bab.

## Format GDG1

`GDG1`, uint32 panjang header, header JSON `{v, nv, ni, min, max, geo, tex}`, gzip dari posisi u16x3 (dikuantisasi ke
min..max), normal i8x3, uv u16x2, indeks u32, lalu tekstur WebP. Koordinat setempat gedung, y ke atas.

## Jebakan yang sudah kena

- `bpy.ops.uv.average_islands_scale` membuat atlas tiga gedung hitam (satu pulau menelan ruang). Jangan dipasang lagi;
  `bangun.py` gagal bila atlas terisi kurang dari 30 persen.
- Mengubah format berarti menaikkan `VERSI` di `gedungBake.js` dan `v` di `bangun.py`, supaya cache lama tidak dipakai.
