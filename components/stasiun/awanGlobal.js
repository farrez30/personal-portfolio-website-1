// Lapisan awan global (masukan Farrez 4 Des 2026: awan peta terasa terkumpul di Indonesia saja). Riset: Google Earth,
// awan volumetrik Unreal dan MSFS, serta engine planet three.js memperlakukan awan sebagai satu lapisan di seluruh
// planet yang diatur peta tutupan, bukan gugus di satu tempat. Dari atas dek, awan tetap terlihat sebagai tekstur di
// permukaan dan tidak menyibak lalu hilang. Rata-rata tutupan bumi sekitar 67% (NASA MODIS), lebih rapat di pita
// khatulistiwa (ITCZ) dan lintang 50 sampai 65, lebih jarang di lintang 20 sampai 30 (gurun subtropis).
//
// Tutupan dihitung dari arah satuan bola, jadi peta datar (bujur dan lintang tiap piksel), kulit peta, dan bumi
// memakai fungsi yang sama dan awannya berimpit di setiap serah terima. JS di bawah adalah salinan GLSL untuk tes.
import { SKALA_PETA, PUSAT_PETA, keBola } from "./peta.js";

// frek: ukuran sistem awan terbesar (sekitar 6.371/frek km); ambang dan lebar: tepi gumpal; pita: tambahan per lintang.
export const AWAN_GLOBAL = { frek: 5.5, oktaf: 6, oktafHp: 5, ambang: 0.6, lebar: 0.06, itcz: 0.05, subtropis: 0.07, badai: 0.05, cerah: 0.14 };
// Revisi Farrez 8 Des 2026 ("awannya menghalangi"): tutupan global turun dari 34,6% ke sekitar 20%, dan di sekitar kepulauan
// Indonesia (jari-jari 20 sampai 37 derajat dari pusat peta) awan dikurangi `cerah`, karena pita khatulistiwa menaikkan
// tutupan di sana dua kali lipat dan pulau-pulau utama harus tetap terbaca di peta dan globe.
const C = keBola(...PUSAT_PETA);
const CERAH_PUSAT = (() => { const n = Math.hypot(...C); return C.map((v) => v / n); })();
// Peta datar: awan muncul di bawah dek awan 3D serah terima kota sesudah kamera melewatinya (tinggi kamera peta, satuan
// peta), tetapi di luar jangkauan dek itu (jarak dari Jakarta, satuan peta; dek berjari-jari sekitar 54 sampai 80) sudah
// penuh sejak awal, jadi dek 3D tidak terbaca cakram di atas peta kosong.
export const MUNCUL_PETA = { tinggi: [150, 300], jarak: [55, 85] };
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
// d: arah satuan bola (sumbu y ke kutub utara). Nilai mentah; awan di atas ambang.
float nilaiTutup(vec3 d, int n) {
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
  return s / t + ${f(A.itcz)} * (1. - smoothstep(.05, .3, y)) - ${f(A.subtropis)} * (1. - smoothstep(0., .12, abs(y - .45))) + ${f(A.badai)} * smoothstep(.7, .85, y) - ${f(A.cerah)} * smoothstep(.8, .94, dot(d, vec3(${f(CERAH_PUSAT[0])}, ${f(CERAH_PUSAT[1])}, ${f(CERAH_PUSAT[2])})));
}
// Tutupan lembut 0 cerah sampai 1 awan tebal (bayangan dan sisi malam).
float tutupAwan(vec3 d, int n) {
  return smoothstep(${f(A.ambang - A.lebar / 2)}, ${f(A.ambang + A.lebar / 2)}, nilaiTutup(d, n));
}
// Gumpal bergaya sama dengan awan 3D serah terima kota (awan3d.js): tepi tajam selebar satu piksel di zoom berapa pun
// (fwidth), pita perut lilac di tepi, puncak krem di dalam, garis tinta tipis, dan bayangan di tanah yang bergeser ke
// barat laut supaya ketinggiannya terbaca.
vec3 lapisAwan(vec3 tanah, vec3 d, int n) {
  float v = nilaiTutup(d, n);
  float w = max(fwidth(v), 1e-4);
  float c = smoothstep(${f(A.ambang)} - w, ${f(A.ambang)} + w, v);
  float puncak = smoothstep(${f(A.ambang + 0.02)} - w, ${f(A.ambang + 0.02)} + w, v);
  float garis = 1. - smoothstep(0., 1.5 * w, abs(v - ${f(A.ambang)}));
  float bayang = tutupAwan(normalize(d + vec3(.004, .003, -.004)), 3);
  tanah *= 1. - .14 * bayang * (1. - c);
  vec3 awan = mix(vec3(.8, .74, .88), vec3(1., .98, .94), puncak);
  return mix(mix(tanah, awan, c * .93), vec3(.33, .3, .42), garis * .5);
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
/** Tutupan lembut di arah satuan d (sama dengan tutupAwan GLSL); di atas 0,5 berarti di dalam gumpal. */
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
  const v = s / t + A.itcz * (1 - smooth(0.05, 0.3, y)) - A.subtropis * (1 - smooth(0, 0.12, Math.abs(y - 0.45))) + A.badai * smooth(0.7, 0.85, y) - A.cerah * smooth(0.8, 0.94, d[0] * CERAH_PUSAT[0] + d[1] * CERAH_PUSAT[1] + d[2] * CERAH_PUSAT[2]);
  return smooth(A.ambang - A.lebar / 2, A.ambang + A.lebar / 2, v);
}
