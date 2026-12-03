// Lapisan awan global (masukan Farrez 4 Des 2026: awan peta terasa terkumpul di Indonesia saja). Riset: Google Earth,
// awan volumetrik Unreal dan MSFS, serta engine planet three.js memperlakukan awan sebagai satu lapisan di seluruh
// planet yang diatur peta tutupan, bukan gugus di satu tempat. Dari atas dek, awan tetap terlihat sebagai tekstur di
// permukaan dan tidak menyibak lalu hilang. Rata-rata tutupan bumi sekitar 67% (NASA MODIS), lebih rapat di pita
// khatulistiwa (ITCZ) dan lintang 50 sampai 65, lebih jarang di lintang 20 sampai 30 (gurun subtropis).
//
// Tutupan dihitung dari arah satuan bola, jadi peta datar (bujur dan lintang tiap piksel), kulit peta, dan bumi
// memakai fungsi yang sama dan awannya berimpit di setiap serah terima. JS di bawah adalah salinan GLSL untuk tes.
import { SKALA_PETA, PUSAT_PETA } from "./peta.js";

// frek: ukuran sistem awan terbesar (sekitar 6.371/frek km); ambang dan lebar: tepi gumpal; pita: tambahan per lintang.
export const AWAN_GLOBAL = { frek: 5.5, oktaf: 6, oktafHp: 5, ambang: 0.5, lebar: 0.1, itcz: 0.07, subtropis: 0.07, badai: 0.05 };
// Peta datar: awan mulai tampak sesudah kamera melewati awan 3D serah terima kota (tinggi kamera peta, satuan peta).
export const MUNCUL_PETA = [150, 300];
const A = AWAN_GLOBAL;
const f = (x) => x.toFixed(4);

export const glslAwan = (oktaf) => `
float hashAwan(vec3 p) {
  p = fract(p * .1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float nilaiAwan(vec3 p) {
  vec3 i = floor(p), u = fract(p);
  u = u * u * (3. - 2. * u);
  return mix(
    mix(mix(hashAwan(i), hashAwan(i + vec3(1., 0., 0.)), u.x), mix(hashAwan(i + vec3(0., 1., 0.)), hashAwan(i + vec3(1., 1., 0.)), u.x), u.y),
    mix(mix(hashAwan(i + vec3(0., 0., 1.)), hashAwan(i + vec3(1., 0., 1.)), u.x), mix(hashAwan(i + vec3(0., 1., 1.)), hashAwan(i + vec3(1., 1., 1.)), u.x), u.y),
    u.z);
}
// d: arah satuan bola (sumbu y ke kutub utara). Hasil 0 cerah sampai 1 awan tebal.
float tutupAwan(vec3 d, int n) {
  vec3 p = d * ${f(A.frek)};
  float s = 0., a = .5, t = 0.;
  for (int k = 0; k < ${oktaf}; k++) {
    if (k >= n) break;
    s += a * nilaiAwan(p);
    t += a;
    p = p * 2.03 + vec3(17.1, 3.7, 9.2);
    a *= .5;
  }
  float y = abs(d.y);
  float v = s / t + ${f(A.itcz)} * (1. - smoothstep(.05, .3, y)) - ${f(A.subtropis)} * (1. - smoothstep(0., .12, abs(y - .45))) + ${f(A.badai)} * smoothstep(.7, .85, y);
  return smoothstep(${f(A.ambang)}, ${f(A.ambang + A.lebar)}, v);
}
// Warna di bawah awan: tanah sedikit gelap di bayangan (awan yang bergeser ke barat laut), lalu gumpal krem
// berperut lilac (warna awan 3D, awan.js WARNA_AWAN).
vec3 lapisAwan(vec3 tanah, vec3 d, int n) {
  float c = tutupAwan(d, n);
  float bayang = tutupAwan(normalize(d + vec3(.004, .003, -.004)), 3);
  tanah *= 1. - .16 * bayang * (1. - c);
  vec3 awan = mix(vec3(.86, .83, .93), vec3(1., .985, .955), smoothstep(.35, 1., c));
  return mix(tanah, awan, c * .9);
}
// Bujur dan lintang peta datar (peta.js keLokal) ke arah satuan bola (peta.js keBola).
vec3 arahPeta(vec3 p) {
  float lon = p.x / ${f(SKALA_PETA)} + ${f(PUSAT_PETA[0])};
  float lat = -p.z / ${f(SKALA_PETA)} + ${f(PUSAT_PETA[1])};
  float fi = radians(90. - lat), th = radians(lon + 180.);
  return vec3(-sin(fi) * cos(th), cos(fi), sin(fi) * sin(th));
}
`;

// ---- Salinan JS untuk tes (presisi float64, jadi angkanya mendekati GLSL, tidak persis) ----
const fract = (x) => x - Math.floor(x);
function hashAwan([x, y, z]) {
  let p = [fract(x * 0.1031), fract(y * 0.1031), fract(z * 0.1031)];
  const d = p[0] * (p[2] + 31.32) + p[1] * (p[1] + 31.32) + p[2] * (p[0] + 31.32);
  p = p.map((v) => v + d);
  return fract((p[0] + p[1]) * p[2]);
}
function nilaiAwan(p) {
  const i = p.map(Math.floor);
  const u = p.map((v, k) => {
    const w = v - i[k];
    return w * w * (3 - 2 * w);
  });
  const h = (a, b, c) => hashAwan([i[0] + a, i[1] + b, i[2] + c]);
  const mix = (a, b, t) => a + (b - a) * t;
  return mix(
    mix(mix(h(0, 0, 0), h(1, 0, 0), u[0]), mix(h(0, 1, 0), h(1, 1, 0), u[0]), u[1]),
    mix(mix(h(0, 0, 1), h(1, 0, 1), u[0]), mix(h(0, 1, 1), h(1, 1, 1), u[0]), u[1]),
    u[2],
  );
}
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Tutupan awan di arah satuan d (sama dengan tutupAwan GLSL). */
export function tutupAwan(d, n = A.oktaf) {
  let p = d.map((v) => v * A.frek);
  let [s, a, t] = [0, 0.5, 0];
  for (let k = 0; k < n; k++) {
    s += a * nilaiAwan(p);
    t += a;
    p = [p[0] * 2.03 + 17.1, p[1] * 2.03 + 3.7, p[2] * 2.03 + 9.2];
    a *= 0.5;
  }
  const y = Math.abs(d[1]);
  const v = s / t + A.itcz * (1 - smooth(0.05, 0.3, y)) - A.subtropis * (1 - smooth(0, 0.12, Math.abs(y - 0.45))) + A.badai * smooth(0.7, 0.85, y);
  return smooth(A.ambang, A.ambang + A.lebar, v);
}
