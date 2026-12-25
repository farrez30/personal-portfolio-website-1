// Senja kampus (ADR 0069): cahaya dasar kampus, ambient occlusion setengah resolusi, buram miniatur, dan tone
// mapping. Bagian murni (tanpa DOM, tanpa GPU) supaya dites di Node: tests/senja.test.mjs.

// Cahaya dasar. Matahari rendah jingga, langit ungu, lampu hangat di gedung terdekat; tokoh 2D tidak menerima
// lampu (MeshBasicMaterial), jadi warnanya dikalikan `tokoh` supaya tidak tampak ditempel.
export const SORE = Object.freeze({
  latar: 0x6f5f7c,
  langit: Object.freeze({ atas: 0x384576, bawah: 0xad7c81 }),
  hemiLangit: 0x7d8fd6,
  hemiTanah: 0x8a6466,
  hemiKuat: 1.7,
  isiKuat: 0.2,
  kunci: 0xff9a55,
  kunciKuat: 2.1,
  arah: Object.freeze([-0.7, 0.55, 0.3]),
  lampu: 0xffb866,
  lampuKuat: 14,
  lampuJarak: 16,
  tokoh: 0xf4dccb,
  ramp: Object.freeze([105, 160, 215, 255]),
});

// AO dan buram hanya bermakna selagi kamera dekat dengan gedung; dari atas kota keduanya habis.
export const JARAK_DEKAT = Object.freeze([40, 90]);
export function kuatDekat(jarak) {
  const t = Math.min(1, Math.max(0, (jarak - JARAK_DEKAT[0]) / (JARAK_DEKAT[1] - JARAK_DEKAT[0])));
  return 1 - t * t * (3 - 2 * t);
}

export const VERTEX_PENUH = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";

// Oklusi dari kedalaman dan normal pass tinta: posisi ruang pandang dibangun ulang dari proyeksi (termasuk geseran
// view offset di elemen 8 dan 9), jadi bidang datar tidak menggelapkan dirinya sendiri. `radius` dalam satuan adegan.
export const FRAGMENT_AO = `
  uniform sampler2D tNormal, tDepth; uniform vec2 res; uniform float near, far, radius, kuat; uniform vec4 proj; varying vec2 vUv;
  float jarak(vec2 uv){ float n = texture2D(tDepth, uv).x * 2. - 1.; return 2. * near * far / (far + near - n * (far - near)); }
  vec3 posisi(vec2 uv){ float d = jarak(uv); vec2 n = uv * 2. - 1.; return vec3((n.x + proj.z) * d / proj.x, (n.y + proj.w) * d / proj.y, -d); }
  void main(){
    if (texture2D(tDepth, vUv).x >= 0.99999) { gl_FragColor = vec4(1.); return; }
    vec3 p = posisi(vUv); vec3 n = normalize(texture2D(tNormal, vUv).xyz * 2. - 1.);
    float r = clamp(radius * proj.y * res.y * 0.5 / -p.z, 3., res.y * 0.08);
    float putar = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831853;
    float o = 0.;
    for (int i = 0; i < TAP; i++) {
      float f = (float(i) + 0.5) / float(TAP); float a = putar + float(i) * 2.39996;
      vec3 v = posisi(vUv + vec2(cos(a), sin(a)) * r * sqrt(f) / res) - p; float l = length(v);
      o += max(dot(n, v / max(l, 1e-4)) - 0.12, 0.) * (1. - smoothstep(radius * 0.6, radius * 1.4, l));
    }
    gl_FragColor = vec4(vec3(clamp(1. - kuat * o / float(TAP), 0.25, 1.)), 1.);
  }`;
