// Analisis piksel untuk uji artefak grafis (scripts/uji-artefak.mjs). Fungsi murni di atas { data, width, height }
// (RGBA seperti ImageData), supaya dites di Node dengan gambar sintetis (tests/sungai-kanal.test.mjs) dan dijalankan
// di halaman lewat fn.toString() tanpa dependensi PNG.

export const lum = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
// Warna air toon: biru terang dan hijau-kebiruan, jauh di atas merah. Dinding gedung biru lebih gelap dan kurang hijau, jadi tidak ikut.
export const adalahAir = (r, g, b) => b - r > 45 && b >= g && g - r > 22 && b > 190 && 0.299 * r + 0.587 * g + 0.114 * b > 165;

// Piksel bukan-air yang dikelilingi air (>= 90% jendela (2*rad+1)^2): noda di dalam air. `gelap` = bintik tinta
// (hitam kecil), `terang` = celah atau garis tepi yang menyembul di air.
export function nodaDalamAir(img, rad = 5) {
  const { data: d, width: w, height: h } = img;
  const air = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) air[i] = adalahAir(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) ? 1 : 0;
  // jumlah air per jendela lewat tabel jumlah (integral image)
  const s = new Int32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) s[(y + 1) * (w + 1) + x + 1] = air[y * w + x] + s[y * (w + 1) + x + 1] + s[(y + 1) * (w + 1) + x] - s[y * (w + 1) + x];
  let gelap = 0;
  let terang = 0;
  const contoh = [];
  const luas = (2 * rad + 1) ** 2;
  for (let y = rad; y < h - rad; y++)
    for (let x = rad; x < w - rad; x++) {
      if (air[y * w + x]) continue;
      const n = s[(y + rad + 1) * (w + 1) + x + rad + 1] - s[(y - rad) * (w + 1) + x + rad + 1] - s[(y + rad + 1) * (w + 1) + x - rad] + s[(y - rad) * (w + 1) + x - rad];
      if (n / luas < 0.9) continue;
      const l = lum(d, (y * w + x) * 4);
      // gelap: bintik tinta; terang: garis tepi atau celah yang lebih terang daripada air (tepian putih, tanah); selisih tipis dengan air (tepi anti-alias, bayangan) diabaikan
      if (l < 120) gelap++;
      else if (l >= 212) terang++;
      else continue;
      if (contoh.length < 8) contoh.push([x, y, Math.round(l)]);
    }
  return { gelap, terang, air: s[(h) * (w + 1) + w], contoh };
}

// Seberapa halus garis tinta: piksel peralihan (luminansi antara tinta dan latar) dibanding piksel tinta. Garis yang
// bertangga (tanpa anti-alias) nyaris tak punya piksel peralihan di tepinya; garis berbatas halus punya banyak.
export function peralihanTinta(img, { tinta = 85, latar = 150 } = {}) {
  const { data: d, width: w, height: h } = img;
  let ink = 0;
  let sela = 0;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const l = lum(d, (y * w + x) * 4);
      if (l < tinta) {
        ink++;
        continue;
      }
      if (l >= latar) continue;
      // hanya peralihan di tepi tinta: salah satu tetangga empat arah adalah tinta
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (lum(d, ((y + dy) * w + x + dx) * 4) < tinta) {
          sela++;
          break;
        }
      }
    }
  return { tinta: ink, peralihan: sela, nisbah: ink ? sela / ink : 0 };
}

// Bintik tinta di dekat air: komponen tinta (luminansi < tinta, delapan tetangga) yang kecil dan sebagian besar berada dalam
// `rad` piksel dari air. Garis tepian yang sah satu komponen panjang; bintik dan garis putus-putus dari sudut kotak yang
// menjorok terpecah jadi komponen kecil. Benda kecil yang sah (perahu, lampu) menyumbang dasar yang stabil.
export function bintikDekatAir(img, { tinta = 100, maksLuas = 80, maksSisi = 30, rad = 4 } = {}) {
  const { data: d, width: w, height: h } = img;
  const air = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) air[i] = adalahAir(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) ? 1 : 0;
  const s = new Int32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) s[(y + 1) * (w + 1) + x + 1] = air[y * w + x] + s[y * (w + 1) + x + 1] + s[(y + 1) * (w + 1) + x] - s[y * (w + 1) + x];
  const dekat = (x, y) => {
    const [x0, y0, x1, y1] = [Math.max(0, x - rad), Math.max(0, y - rad), Math.min(w - 1, x + rad), Math.min(h - 1, y + rad)];
    return s[(y1 + 1) * (w + 1) + x1 + 1] - s[y0 * (w + 1) + x1 + 1] - s[(y1 + 1) * (w + 1) + x0] + s[y0 * (w + 1) + x0] > 0;
  };
  const ink = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) ink[i] = lum(d, i * 4) < tinta ? 1 : 0;
  const lihat = new Uint8Array(w * h);
  const contoh = [];
  let bintik = 0;
  let komponen = 0;
  for (let y0 = 0; y0 < h; y0++)
    for (let x0 = 0; x0 < w; x0++) {
      const i0 = y0 * w + x0;
      if (!ink[i0] || lihat[i0]) continue;
      komponen++;
      const tumpuk = [i0];
      lihat[i0] = 1;
      let luas = 0;
      let dekatAir = 0;
      let [minx, maxx, miny, maxy] = [x0, x0, y0, y0];
      while (tumpuk.length) {
        const i = tumpuk.pop();
        const [x, y] = [i % w, (i / w) | 0];
        luas++;
        if (luas <= maksLuas * 2 && dekat(x, y)) dekatAir++;
        minx = Math.min(minx, x);
        maxx = Math.max(maxx, x);
        miny = Math.min(miny, y);
        maxy = Math.max(maxy, y);
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const [nx, ny] = [x + dx, y + dy];
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const n = ny * w + nx;
            if (ink[n] && !lihat[n]) {
              lihat[n] = 1;
              tumpuk.push(n);
            }
          }
      }
      if (luas <= maksLuas && Math.max(maxx - minx, maxy - miny) + 1 <= maksSisi && dekatAir / luas > 0.5) {
        bintik++;
        if (contoh.length < 8) contoh.push([minx, miny, luas]);
      }
    }
  return { bintik, komponen, contoh };
}
