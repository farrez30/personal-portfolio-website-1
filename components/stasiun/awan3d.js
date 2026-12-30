// Awan serah terima kota ke peta sebagai mesh three.js (data dan alasannya di awan.js). Satu fungsi
// untuk dua adegan: kota (satuan meter, pusat atap klien, dengan kabut tipis di jalur kamera) dan peta
// (satuan serah terima, pusat titik Jakarta, bisa melebur). Bahan gumpal tidak memakai lampu adegan:
// arah cahayanya tetap, jadi awan di kota bersenja dan di peta berwarna persis sama saat ditukar.
import * as THREE from "three";
import { susunAwan, susunKabut, susunPenutup, susunLensa, WARNA_AWAN, KABUT_AWAN, PENUTUP, LENSA } from "./awan.js";

// Gumpal: normal dunia dari matriks instans (skala tak seragam dibagi kuadratnya, seperti three.js),
// lalu tiga nada toon dari arah cahaya tetap. Batas antargumpal tidak digaris tinta: bila digaris, tiap
// bola yang bertumpuk jadi lingkaran sendiri dan lapisnya terbaca busa sabun. Batasnya dibentuk sisi
// lilac gumpal depan di atas puncak krem gumpal belakang, seperti awan toon. Di pass normal awan
// menulis depth sungguhannya dengan normal nol sebagai penanda (bahanNormal): pass akhir tidak
// menggaris antara dua piksel awan, tetapi tetap menggaris tepi awan terhadap tanah, dan garis benda
// di belakang awan tidak tembus.
// Perilaku per gumpal dihitung di shader dari tinggi kamera, jadi pass warna dan pass normal sama persis
// (awan.js tutupPada, besarLensa, dan besarLebur adalah padanannya untuk tes):
// sifat = (urut lebur, lensa 0/1, tutupDi km atau 0, -), geser = posisi awal penutup relatif ke akhirnya.
// gumpal yang melebur juga mengempis, seperti uap yang menipis, bukan hanya terkikis berlubang
const awanVert = `
  attribute vec4 sifat;
  attribute vec3 geser;
  uniform float satuan, lebur;
  uniform vec4 rentang;
  varying float vLebur, vUrut;
  varying vec3 vObj;
  bool letakAwan(out vec4 p, out mat3 im) {
    vec4 c = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
    float tinggi = (cameraPosition.y - (modelMatrix * vec4(0., 0., 0., 1.)).y) / satuan;
    float s = 1.;
    if (sifat.y > 0.) s *= 1. - smoothstep(rentang.x, rentang.y, (cameraPosition.y - c.y) / satuan);
    vec3 g = vec3(0.);
    if (sifat.z > 0.) g = geser * (1. - smoothstep(0., 1., (tinggi - sifat.z) / rentang.z));
    float lb = clamp((lebur - sifat.x * .6) / .4, 0., 1.);
    vLebur = lb;
    vUrut = sifat.x;
    vObj = position;
    s *= 1. - .75 * lb;
    im = mat3(instanceMatrix);
    // permukaan berbenjol: bola licin terbaca gelembung, bukan awan (sama di pass warna dan normal)
    float benjol = 1. + .07 * sin(position.x * 4.1 + sifat.x * 31.) * sin(position.y * 4.6 + sifat.x * 17.) * sin(position.z * 3.7 + 1.);
    p = instanceMatrix * vec4(position * s * benjol, 1.);
    p.xyz += g;
    return s > .002 && lb < 1.;
  }`;
// Derau nilai 3D murah untuk kikisan lebur (di ruang bola satuan tiap gumpal: tiap gumpal pecah jadi
// dua sampai tiga bongkah, bukan bintik).
const awanKikis = `
  varying float vLebur, vUrut;
  varying vec3 vObj;
  float acak3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float derau3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(mix(acak3(i), acak3(i + vec3(1, 0, 0)), f.x), mix(acak3(i + vec3(0, 1, 0)), acak3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(acak3(i + vec3(0, 0, 1)), acak3(i + vec3(1, 0, 1)), f.x), mix(acak3(i + vec3(0, 1, 1)), acak3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  void kikis() { if (vLebur > 0. && derau3(vObj * 1.7 + vUrut * 17.) < vLebur * 1.15 - .1) discard; }`;
const vertGumpal = awanVert + `
  varying vec3 vN;
  void main() {
    vec4 p; mat3 im;
    bool ada = letakAwan(p, im);
    vec3 n = normal / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));
    vN = normalize(mat3(modelMatrix) * (im * n));
    gl_Position = ada ? projectionMatrix * modelViewMatrix * p : vec4(2., 2., 2., 1.);
  }`;
const vertNormal = awanVert + `
  void main() {
    vec4 p; mat3 im;
    gl_Position = letakAwan(p, im) ? projectionMatrix * modelViewMatrix * p : vec4(2., 2., 2., 1.);
  }`;
const fragGumpal = awanKikis + `
  uniform vec3 puncak, sisi, perut, cahaya;
  varying vec3 vN;
  void main() {
    kikis();
    float l = dot(normalize(vN), cahaya);
    vec3 c = mix(perut, sisi, smoothstep(-.25, .35, l));
    c = mix(c, puncak, smoothstep(.35, .85, l));
    // gumpalan di dalam gumpal: tanpa ini gumpal besar jadi satu bidang putih rata
    float g = derau3(vObj * 2.6 + vUrut * 9.) * .65 + derau3(vObj * 6.5) * .35;
    gl_FragColor = vec4(mix(perut, c, smoothstep(.12, .62, g)), 1.);
    #include <colorspace_fragment>
  }`;
// Kabut tipis: bidang datar (kamera menghadap ke bawah, jadi bidang mendatar sudah menghadapnya, tanpa
// billboard). Kuatnya menurut tinggi kamera di atasnya (awan.js kuatKabut); saat menipis, ambang
// kerapatan naik, jadi bentuknya terkikis jadi serpihan seperti kabut buyar, bukan memudar rata.
// Tepi tajam selebar satu piksel (fwidth), dua nada, garis tinta tipis di dalam tepi.
// tidak tampak: segitiga dilempar ke luar layar, tanpa biaya isi
const vertKabut = `
  attribute float acak;
  uniform float satuan;
  uniform vec2 dekat, hilang;
  varying vec2 vUv;
  varying float vAcak, vKuat;
  void main() {
    vec4 pusat = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
    float diAtas = (cameraPosition.y - pusat.y) / satuan;
    vKuat = smoothstep(dekat.x, dekat.y, diAtas) * (1. - smoothstep(hilang.x, hilang.y, diAtas));
    vUv = uv;
    vAcak = acak;
    gl_Position = vKuat <= 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
  }`;
// Kerapatan kabut dipakai pass warna dan pass normal (keduanya membuang piksel yang sama).
// derau rendah (gumpalan besar) dikurangi tudung bulat yang lembut: tepi berlekuk seperti kumulus,
// bukan lingkaran; saat menipis ambangnya naik, jadi bentuknya terkikis
const kabutRapat = `
  uniform sampler2D tAcak;
  varying vec2 vUv;
  varying float vAcak, vKuat;
  float rapat(out float n, out float t) {
    vec2 q = vUv - .5;
    n = texture2D(tAcak, vUv * .55 + vec2(vAcak * 7.1, vAcak * 3.7)).r;
    t = mix(.75, .32, vKuat);
    return n + .45 - 1.1 * smoothstep(.08, .5, length(q));
  }`;
const fragKabutNormal = kabutRapat + `
  void main() {
    float n, t;
    if (rapat(n, t) < t) discard;
    gl_FragColor = vec4(0., 0., 0., 1.);
  }`;
// sisi yang menghadap cahaya (derau naik ke arah cahaya) krem, sisanya lilac
const fragKabut = kabutRapat + `
  uniform vec3 puncak, sisi, tinta;
  void main() {
    float n, t;
    float d = rapat(n, t);
    vec2 o = vec2(vAcak * 7.1, vAcak * 3.7);
    float w = max(fwidth(d), 1e-4);
    float isi = smoothstep(t - w, t + w, d);
    if (isi <= 0.) discard;
    float terang = texture2D(tAcak, vUv * .55 + o + vec2(-.035, .03)).r - n;
    vec3 c = d > t + .1 && terang < .01 ? puncak : sisi;
    c = mix(c, tinta, (1. - smoothstep(t + w, t + w + .02, d)) * .15);
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
  }`;

// Derau nilai fbm 128 x 128 yang berulang, dibuat sekali di CPU (lebih murah dari derau per piksel
// untuk bidang yang bisa memenuhi layar).
function teksturDerau() {
  const N = 128;
  const acak = (x, y) => {
    const s = Math.sin((x % 32) * 127.1 + (y % 32) * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const nilai = (x, y, f) => {
    const [gx, gy] = [(x / N) * f, (y / N) * f];
    const [ix, iy] = [Math.floor(gx), Math.floor(gy)];
    const [fx, fy] = [gx - ix, gy - iy].map((u) => u * u * (3 - 2 * u));
    const a = (i, j) => acak((ix + i) % f, (iy + j) % f);
    return (a(0, 0) * (1 - fx) + a(1, 0) * fx) * (1 - fy) + (a(0, 1) * (1 - fx) + a(1, 1) * fx) * fy;
  };
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const v = 0.5 * nilai(x, y, 4) + 0.3 * nilai(x, y, 8) + 0.2 * nilai(x, y, 16);
      data.fill(Math.round(v * 255), (y * N + x) * 4, (y * N + x) * 4 + 4);
    }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/**
 * satuan: satuan adegan per km; pusat: titik atap klien atau Jakarta; kabut: sertakan kabut tipis dan
 * cincin lensa (hanya di kota: keduanya sudah habis sebelum tukar).
 * Kembali { adegan, atur({ tampak, lebur }) }. `adegan` digambar sesudah adegan induknya di kedua pass
 * (adegan.js gambarTahap); tiap benda membawa bahan pass normalnya di userData.normal.
 */
export function buatAwan({ satuan, pusat, kabut = false, tinta = 0x2a2836 }) {
  const warna = { puncak: new THREE.Color(WARNA_AWAN.puncak), sisi: new THREE.Color(WARNA_AWAN.sisi), perut: new THREE.Color(WARNA_AWAN.perut) };
  // satu daftar: [x, y, z, r, pipih, urut, lensa, tutupDi, dx, dz]
  const daftar = [
    ...susunAwan().map((g) => [...g.slice(0, 6), 0, 0, 0, 0]),
    // penutup melebur paling awal: celah di atas Jakarta terbuka lebih dulu
    ...susunPenutup().map((g) => [...g.slice(0, 5), g[5], 0, g[6], g[7], g[8]]),
    ...(kabut ? susunLensa().map((g) => [...g, 0, 1, 0, 0, 0]) : []),
  ];
  const seragam = {
    satuan: { value: satuan },
    lebur: { value: 0 },
    rentang: { value: new THREE.Vector4(LENSA.runtuh[0], LENSA.runtuh[1], PENUTUP.panjang, 0) },
  };
  const bahan = new THREE.ShaderMaterial({
    uniforms: { ...seragam, ...Object.fromEntries(Object.entries(warna).map(([k, v]) => [k, { value: v }])), cahaya: { value: new THREE.Vector3(-0.35, 1, 0.3).normalize() } },
    vertexShader: vertGumpal,
    fragmentShader: fragGumpal,
  });
  // dua tingkat detail: gumpal dekat sumbu bisa lewat dekat lensa (ikosahedron 320 segitiga), yang jauh
  // hanya tampak kecil (80 segitiga)
  const m4 = new THREE.Matrix4();
  const mesh = [true, false].map((dekat) => {
    const isi = daftar.filter((g) => Math.hypot(g[0], g[2]) < 3 === dekat);
    const geo = new THREE.IcosahedronGeometry(1, dekat ? 3 : 2);
    geo.setAttribute("sifat", new THREE.InstancedBufferAttribute(new Float32Array(isi.flatMap((g) => [g[5], g[6], g[7], 0])), 4));
    geo.setAttribute("geser", new THREE.InstancedBufferAttribute(new Float32Array(isi.flatMap((g) => [g[8], 0, g[9]])), 3));
    const m = new THREE.InstancedMesh(geo, bahan, isi.length);
    isi.forEach(([x, y, z, r, pipih], j) => m.setMatrixAt(j, m4.makeScale(r, r * pipih, r).setPosition(x, y, z)));
    m.position.set(...pusat);
    m.scale.setScalar(satuan);
    m.frustumCulled = false;
    m.name = "awan";
    return m;
  });
  const adegan = new THREE.Scene();
  adegan.add(...mesh);
  // bahan pass normal per benda (adegan.js menukarnya sebentar): normal nol sebagai penanda awan
  const bahanNormal = new THREE.ShaderMaterial({ uniforms: seragam, vertexShader: vertNormal, fragmentShader: awanKikis + "\n void main() { kikis(); gl_FragColor = vec4(0., 0., 0., 1.); }" });
  for (const m of mesh) m.userData.normal = bahanNormal;

  if (kabut) {
    const data = susunKabut();
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    geo.setAttribute("acak", new THREE.InstancedBufferAttribute(new Float32Array(data.map((k) => k[4])), 1));
    const seragamKabut = {
      tAcak: { value: teksturDerau() },
      satuan: { value: satuan },
      dekat: { value: new THREE.Vector2(...KABUT_AWAN.dekat) },
      hilang: { value: new THREE.Vector2(...KABUT_AWAN.hilang) },
    };
    // pekat (tepi tajam, tanpa tembus pandang), jadi ikut menulis depth dan ikut pass normal: garis
    // benda di bawahnya tidak tembus
    const bahanKabut = new THREE.ShaderMaterial({
      uniforms: { ...seragamKabut, puncak: { value: warna.puncak }, sisi: { value: warna.sisi }, tinta: { value: new THREE.Color(tinta) } },
      vertexShader: vertKabut,
      fragmentShader: fragKabut,
    });
    const k = new THREE.InstancedMesh(geo, bahanKabut, data.length);
    data.forEach(([x, y, z, u], j) => k.setMatrixAt(j, m4.makeScale(u, 1, u).setPosition(x, y, z)));
    k.position.set(...pusat);
    k.scale.setScalar(satuan);
    k.frustumCulled = false;
    k.name = "kabut-awan";
    k.userData.normal = new THREE.ShaderMaterial({ uniforms: seragamKabut, vertexShader: vertKabut, fragmentShader: fragKabutNormal });
    adegan.add(k);
  }

  return {
    adegan,
    atur({ tampak, lebur = 0 }) {
      adegan.visible = tampak && lebur < 1;
      seragam.lebur.value = lebur;
    },
  };
}
