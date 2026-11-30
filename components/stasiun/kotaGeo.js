// Geometri bidang datar untuk tata kota (kotaTata.js) dan pemeriksanya di tes. Tanpa three.js.
// Koordinat [x, z]; kotak = { x0, x1, z0, z1 }.

// Acak deterministik tanpa keadaan: hash(a, b) selalu memberi angka sama untuk pasangan sama,
// jadi urutan pemanggilan tidak memengaruhi hasil (mulberry32 satu langkah).
export const hash = (a, b = 0) => {
  let t = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + 1013904223) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const jarakTitikRuas = (p, a, b) => {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)) : 0;
  return Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]);
};

export const jarakTitikKotak = (p, r) => Math.hypot(Math.max(r.x0 - p[0], 0, p[0] - r.x1), Math.max(r.z0 - p[1], 0, p[1] - r.z1));

// Ruas a-b memotong kotak (Liang-Barsky).
export function ruasMasukKotak(a, b, r) {
  let t0 = 0;
  let t1 = 1;
  const d = [b[0] - a[0], b[1] - a[1]];
  for (const [p, q] of [[-d[0], a[0] - r.x0], [d[0], r.x1 - a[0]], [-d[1], a[1] - r.z0], [d[1], r.z1 - a[1]]]) {
    if (Math.abs(p) < 1e-12) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) t0 = Math.max(t0, t);
      else t1 = Math.min(t1, t);
      if (t0 > t1) return false;
    }
  }
  return true;
}

// Jarak terdekat antara kotak dan ruas (0 bila bersentuhan).
export function jarakKotakRuas(r, a, b) {
  if (ruasMasukKotak(a, b, r)) return 0;
  let d = Math.min(jarakTitikKotak(a, r), jarakTitikKotak(b, r));
  for (const c of [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]]) d = Math.min(d, jarakTitikRuas(c, a, b));
  return d;
}

export const jarakKotakGaris = (r, titik) => {
  let d = Infinity;
  for (let i = 0; i + 1 < titik.length; i++) d = Math.min(d, jarakKotakRuas(r, titik[i], titik[i + 1]));
  return d;
};

export const jarakTitikGaris = (p, titik) => {
  let d = Infinity;
  for (let i = 0; i + 1 < titik.length; i++) d = Math.min(d, jarakTitikRuas(p, titik[i], titik[i + 1]));
  return d;
};

// Perpotongan ruas a-b dengan c-d: { t, u, p } atau null. t pada a-b, u pada c-d.
export function potongRuas(a, b, c, d) {
  const r = [b[0] - a[0], b[1] - a[1]];
  const s = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-9) return null;
  const q = [c[0] - a[0], c[1] - a[1]];
  const t = (q[0] * s[1] - q[1] * s[0]) / den;
  const u = (q[0] * r[1] - q[1] * r[0]) / den;
  const e = 1e-9;
  if (t < -e || t > 1 + e || u < -e || u > 1 + e) return null;
  return { t, u, p: [a[0] + r[0] * t, a[1] + r[1] * t] };
}

export const kotakIrisan = (a, b, sela = 0) => a.x0 < b.x1 + sela && b.x0 < a.x1 + sela && a.z0 < b.z1 + sela && b.z0 < a.z1 + sela;

// Rona (0..360) dari warna 0xRRGGBB; abu murni dikembalikan 0.
export function rona(hex) {
  const [r, g, b] = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => v / 255);
  const mx = Math.max(r, g, b);
  const d = mx - Math.min(r, g, b);
  if (!d) return 0;
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
export const selisihRona = (a, b) => {
  const d = Math.abs(rona(a) - rona(b)) % 360;
  return d > 180 ? 360 - d : d;
};
