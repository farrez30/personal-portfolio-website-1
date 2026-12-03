// Awan serah terima kota ke peta sebagai mesh three.js (data dan alasannya di awan.js). Satu fungsi
// untuk dua adegan: kota (satuan meter, pusat atap klien, dengan kabut tipis di jalur kamera) dan peta
// (satuan serah terima, pusat titik Jakarta, bisa melebur). Bahan gumpal tidak memakai lampu adegan:
// arah cahayanya tetap, jadi awan di kota bersenja dan di peta berwarna persis sama saat ditukar.
import * as THREE from "three";
import { susunAwan, susunKabut, besarLebur, WARNA_AWAN, KABUT_AWAN } from "./awan.js";

// Gumpal: normal dunia dari matriks instans (skala tak seragam dibagi kuadratnya, seperti three.js),
// lalu tiga nada toon dari arah cahaya tetap. Batas antargumpal tidak digaris tinta: bila digaris, tiap
// bola yang bertumpuk jadi lingkaran sendiri dan lapisnya terbaca busa sabun. Batasnya dibentuk sisi
// lilac gumpal depan di atas puncak krem gumpal belakang, seperti awan toon. Di pass normal awan
// menulis depth sungguhannya dengan normal nol sebagai penanda (bahanNormal): pass akhir tidak
// menggaris antara dua piksel awan, tetapi tetap menggaris tepi awan terhadap tanah, dan garis benda
// di belakang awan tidak tembus.
const vertGumpal = `
  varying vec3 vN;
  void main() {
    vec3 n = normal;
    vec4 p = vec4(position, 1.);
    #ifdef USE_INSTANCING
      mat3 im = mat3(instanceMatrix);
      n /= vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));
      n = im * n;
      p = instanceMatrix * p;
    #endif
    vN = normalize(mat3(modelMatrix) * n);
    gl_Position = projectionMatrix * modelViewMatrix * p;
  }`;
const vertNormal = `
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
  }`;
const fragGumpal = `
  uniform vec3 puncak, sisi, perut, cahaya;
  varying vec3 vN;
  void main() {
    float l = dot(normalize(vN), cahaya);
    gl_FragColor = vec4(l > .55 ? puncak : l > .1 ? sisi : perut, 1.);
    #include <colorspace_fragment>
  }`;
// Kabut tipis: bidang datar (kamera menghadap ke bawah, jadi bidang mendatar sudah menghadapnya, tanpa
// billboard). Kuatnya menurut tinggi kamera di atasnya (awan.js kuatKabut); saat menipis, ambang
// kerapatan naik, jadi bentuknya terkikis jadi serpihan seperti kabut buyar, bukan memudar rata.
// Tepi tajam selebar satu piksel (fwidth), dua nada, garis tinta tipis di dalam tepi.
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
    // tidak tampak: segitiga dilempar ke luar layar, tanpa biaya isi
    gl_Position = vKuat <= 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
  }`;
const fragKabut = `
  uniform sampler2D tAcak;
  uniform vec3 puncak, sisi, tinta;
  varying vec2 vUv;
  varying float vAcak, vKuat;
  void main() {
    vec2 q = vUv - .5;
    float n = texture2D(tAcak, vUv * .8 + vec2(vAcak * 7.1, vAcak * 3.7)).r;
    float d = n * (1. - smoothstep(.18, .5, length(q)));
    float t = mix(.62, .2, vKuat);
    float w = max(fwidth(d), 1e-4);
    float isi = smoothstep(t - w, t + w, d);
    if (isi <= 0.) discard;
    vec3 c = d > t + .16 ? puncak : sisi;
    c = mix(c, tinta, (1. - smoothstep(t + w, t + w + .025, d)) * .7);
    gl_FragColor = vec4(c, isi * min(1., vKuat * 2.5) * .95);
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
 * satuan: satuan adegan per km; pusat: titik atap klien atau Jakarta; kabut: sertakan kabut tipis.
 * Kembali { adegan, atur({ tampak, lebur }) }. `adegan` digambar sesudah adegan induknya di kedua pass
 * (adegan.js gambarTahap): userData.normal bahan pass normal, userData.tanpaTepi benda yang dilewati di sana.
 */
export function buatAwan({ satuan, pusat, kabut = false, tinta = 0x2a2836 }) {
  const gumpal = susunAwan();
  const warna = { puncak: new THREE.Color(WARNA_AWAN.puncak), sisi: new THREE.Color(WARNA_AWAN.sisi), perut: new THREE.Color(WARNA_AWAN.perut) };
  const bahan = new THREE.ShaderMaterial({
    uniforms: { ...Object.fromEntries(Object.entries(warna).map(([k, v]) => [k, { value: v }])), cahaya: { value: new THREE.Vector3(-0.35, 1, 0.3).normalize() } },
    vertexShader: vertGumpal,
    fragmentShader: fragGumpal,
  });
  // dua tingkat detail: gumpal dekat sumbu bisa lewat dekat lensa (ikosahedron 320 segitiga), yang jauh
  // hanya tampak kecil (80 segitiga)
  const [dekat, jauh] = [[], []];
  gumpal.forEach((g, i) => (Math.hypot(g[0], g[2]) < 3 ? dekat : jauh).push(i));
  const m4 = new THREE.Matrix4();
  const tulis = (mesh, daftar, lebur) => {
    daftar.forEach((gi, j) => {
      const [x, y, z, r, pipih, a] = gumpal[gi];
      const s = r * (lebur > 0 ? besarLebur(lebur, a) : 1);
      m4.makeScale(s, s * pipih, s).setPosition(x, y, z);
      mesh.setMatrixAt(j, m4);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  const lapis = [
    [dekat, new THREE.IcosahedronGeometry(1, 2)],
    [jauh, new THREE.IcosahedronGeometry(1, 1)],
  ].map(([daftar, geo]) => {
    const m = new THREE.InstancedMesh(geo, bahan, daftar.length);
    tulis(m, daftar, 0);
    m.position.set(...pusat);
    m.scale.setScalar(satuan);
    m.frustumCulled = false;
    m.name = "awan";
    return { m, daftar };
  });
  const mesh = lapis.map((l) => l.m);
  const adegan = new THREE.Scene();
  adegan.add(...mesh);
  adegan.userData.normal = new THREE.ShaderMaterial({ vertexShader: vertNormal, fragmentShader: "void main() { gl_FragColor = vec4(0., 0., 0., 1.); }" });
  adegan.userData.tanpaTepi = [];

  if (kabut) {
    const data = susunKabut();
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    geo.setAttribute("acak", new THREE.InstancedBufferAttribute(new Float32Array(data.map((k) => k[4])), 1));
    const bahanKabut = new THREE.ShaderMaterial({
      uniforms: {
        tAcak: { value: teksturDerau() },
        puncak: { value: warna.puncak },
        sisi: { value: warna.sisi },
        tinta: { value: new THREE.Color(tinta) },
        satuan: { value: satuan },
        dekat: { value: new THREE.Vector2(...KABUT_AWAN.dekat) },
        hilang: { value: new THREE.Vector2(...KABUT_AWAN.hilang) },
      },
      vertexShader: vertKabut,
      fragmentShader: fragKabut,
      transparent: true,
      depthWrite: false,
    });
    const k = new THREE.InstancedMesh(geo, bahanKabut, data.length);
    data.forEach(([x, y, z, u], j) => k.setMatrixAt(j, m4.makeScale(u, 1, u).setPosition(x, y, z)));
    k.position.set(...pusat);
    k.scale.setScalar(satuan);
    k.frustumCulled = false;
    // sesudah gumpal: kabut di bawah gumpal tertutup depth, yang di atasnya menimpa
    k.renderOrder = 1;
    k.name = "kabut-awan";
    adegan.add(k);
    adegan.userData.tanpaTepi.push(k);
  }

  let leburKini = 0;
  return {
    adegan,
    atur({ tampak, lebur = 0 }) {
      const ada = tampak && lebur < 1;
      adegan.visible = ada;
      if (!ada || lebur === leburKini) return;
      leburKini = lebur;
      for (const l of lapis) tulis(l.m, l.daftar, lebur);
    },
  };
}
