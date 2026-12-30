// Gedung kampus hasil model ulang dan bake cahaya di Blender (ADR 0070, scripts/gedung-bake/). Dimuat terpisah, hanya
// di kualitas penuh: satu berkas per gedung di public/assets/dunia/gedung/<id>.bin, satu per satu saat senggang. Begitu
// satu gedung datang, mesh isinya disembunyikan dan segitiga cangkangnya dibuang, lalu mesh ber-tekstur bake dipasang di
// kerangka gedung itu. Gagal memuat berarti gedung lama tetap tampil.

// Bahan yang digantikan bake. Layar, kertas, lampu, label, dan kaca tetap hidup (layar berganti bahasa, lampu menyala).
export const BAHAN_BAKE = Object.freeze(["toon", "lukis", "papan", "karpet"]);
export const VERSI = 1;
// Naikkan bila isi berkas bake berubah tanpa ganti format, supaya salinan lama di cache tidak dipakai.
const TERBITAN = 2;

// Titik dunia (x, y, z) masuk gedung G? Dipakai pemuat ini dan skrip pengambil geometri (scripts/gedung-bake/ambil.mjs),
// jadi yang dibuang di layar persis yang dimodel ulang. Titik diputar balik ke kerangka gedung. Tanpa referensi luar:
// fungsinya disalin apa adanya ke halaman saat mengambil geometri.
export function diGedung(G, x, y, z) {
  const c = Math.cos(G.ry), s = Math.sin(G.ry), dx = x - G.x, dz = z - G.z;
  return Math.abs(dx * c - dz * s) <= G.w / 2 + 0.45 && Math.abs(dx * s + dz * c) <= G.d / 2 + 0.45 && y - G.h > -0.02;
}

// Indeks segitiga (dari posisi non-indexed) yang TIDAK milik gedung G, menurut titik beratnya.
export function sisaSegitiga(G, pos) {
  const sisa = [];
  for (let t = 0; t * 9 < pos.length; t++) {
    const i = t * 9;
    if (!diGedung(G, (pos[i] + pos[i + 3] + pos[i + 6]) / 3, (pos[i + 1] + pos[i + 4] + pos[i + 7]) / 3, (pos[i + 2] + pos[i + 5] + pos[i + 8]) / 3)) sisa.push(t);
  }
  return sisa;
}

// Berkas: "GDG1", uint32 panjang header, header JSON {v, nv, ni, min, max, geo, tex}, gzip(posisi u16x3, normal i8x3,
// uv u16x2, indeks u32), lalu tekstur WebP.
export async function urai(buf) {
  const lihat = new DataView(buf);
  if (lihat.getUint32(0, true) !== 0x31474447) throw new Error("bukan berkas gedung");
  const n = lihat.getUint32(4, true);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n)));
  if (h.v !== VERSI) throw new Error(`versi berkas gedung ${h.v}`);
  const geo = await new Response(new Blob([new Uint8Array(buf, 8 + n, h.geo)]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const { nv, ni, min, max } = h;
  if (geo.byteLength !== nv * 13 + ni * 4) throw new Error("geometri gedung terpotong");
  let o = 0;
  const bagian = (Jenis, jumlah) => {
    const b = new Jenis(geo.slice(o, o + jumlah * Jenis.BYTES_PER_ELEMENT));
    o += b.byteLength;
    return b;
  };
  const p = bagian(Uint16Array, nv * 3), nq = bagian(Int8Array, nv * 3), uq = bagian(Uint16Array, nv * 2), indeks = bagian(Uint32Array, ni);
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  for (let i = 0; i < nv * 3; i++) {
    pos[i] = min[i % 3] + (p[i] / 65535) * (max[i % 3] - min[i % 3]);
    nor[i] = nq[i] / 127;
  }
  for (let i = 0; i < nv * 2; i++) uv[i] = uq[i] / 65535;
  return { pos, nor, uv, indeks, halus: !!h.halus, tekstur: new Blob([new Uint8Array(buf, 8 + n + h.geo, h.tex)], { type: "image/webp" }) };
}

// Pengunjung yang meminta hemat data atau berada di jaringan lambat tidak diberi beberapa MB tambahan.
export function bolehMuat(jaringan) {
  return !jaringan?.saveData && !/(^|-)2g$|^3g$/.test(jaringan?.effectiveType ?? "");
}

// Satu berkas GDG1 jadi geometri dan tekstur siap pakai (gedung kampus dan modul lab).
export async function unduhBake(THREE, renderer, url) {
  const r = await fetch(`${url}?v=${VERSI}.${TERBITAN}`);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const d = await urai(await r.arrayBuffer());
  const bitmap = await createImageBitmap(d.tekstur, { imageOrientation: "flipY" });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(d.pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(d.nor, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(d.uv, 2));
  geo.setIndex(new THREE.BufferAttribute(d.indeks, 1));
  const peta = new THREE.Texture(bitmap);
  peta.flipY = false;
  peta.colorSpace = THREE.SRGBColorSpace;
  peta.anisotropy = 4;
  peta.needsUpdate = true;
  renderer.initTexture(peta);
  return { geo, peta, halus: d.halus };
}

// Modul lab (ADR 0071, scripts/lab-bake/): badan diamnya diganti versi ber-cahaya bake. Loker, lampu, layar, dan
// kru tetap hidup. Gagal memuat berarti badan lama tetap tampil.
export async function pasangBakeLab({ THREE, renderer, scene, url = "/assets/dunia/lab.bin" }) {
  const modul = scene.getObjectByName("modul");
  const { geo, peta } = await unduhBake(THREE, renderer, url);
  modul.geometry.dispose();
  modul.geometry = geo;
  modul.material = new THREE.MeshBasicMaterial({ map: peta });
}

// Warna pengali saat kamera ke kota dan langit berganti malam (bahan bake tidak menerima lampu).
const MALAM = [0.42, 0.42, 0.68];

export function buatGedungBake({ THREE, scene, meshZona, gedung, kamera, renderer, saatGanti, dasar = "/assets/dunia/gedung/" }) {
  const terpasang = [];
  let senja = 0;
  let selesai = false;
  const warnai = (m) => m.color.setRGB(1 + (MALAM[0] - 1) * senja, 1 + (MALAM[1] - 1) * senja, 1 + (MALAM[2] - 1) * senja);

  const buangLama = (G) => {
    for (let i = meshZona.length - 1; i >= 0; i--) {
      const m = meshZona[i];
      if (!BAHAN_BAKE.includes(m.name.split(":")[1])) continue;
      if (m.userData.zona === G.id) {
        m.visible = false;
        meshZona.splice(i, 1);
      } else if (m.userData.zona === "kulit") {
        const lama = m.geometry, sisa = sisaSegitiga(G, lama.attributes.position.array);
        if (sisa.length * 3 === lama.attributes.position.count) continue;
        const baru = new THREE.BufferGeometry();
        for (const [nama, a] of Object.entries(lama.attributes)) {
          const s = a.itemSize * 3, keluar = new a.array.constructor(sisa.length * s);
          sisa.forEach((t, k) => keluar.set(a.array.subarray(t * s, t * s + s), k * s));
          baru.setAttribute(nama, new THREE.BufferAttribute(keluar, a.itemSize, a.normalized));
        }
        m.geometry = baru;
        lama.dispose();
      }
    }
  };

  async function muat(G) {
    const d = await unduhBake(THREE, renderer, `${dasar}${G.id}.bin`);
    if (!d) return;
    if (selesai) return d.peta.image.close?.();
    const { geo: g, peta, halus } = d;
    const bahan = new THREE.MeshBasicMaterial({ map: peta });
    warnai(bahan);
    const mesh = new THREE.Mesh(g, bahan);
    mesh.name = `${G.id}:bake`;
    mesh.userData.zona = G.id;
    // bahan maket (docs/look-dev/maket-hidup.md): tanpa garis tinta, lihat matHalus di adegan.js
    if (halus) (scene.userData.halus ??= []).push(mesh);
    mesh.position.set(G.x, G.h, G.z);
    mesh.rotation.y = G.ry;
    mesh.castShadow = true;
    buangLama(G);
    scene.add(mesh);
    terpasang.push(mesh);
    saatGanti();
  }

  return {
    // Satu per satu, yang paling dekat kamera dulu; `jeda` memberi giliran ke gambar di antara dua gedung.
    async muatSemua(jeda) {
      const p = kamera.position;
      const antrean = [...gedung].sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
      for (const G of antrean) {
        await new Promise((r) => jeda(r));
        if (selesai) return;
        try {
          await muat(G);
        } catch (e) {
          console.warn("gedung bake", e.message);
        }
      }
    },
    aturSenja(s) {
      senja = s;
      for (const m of terpasang) warnai(m.material);
    },
    get jumlah() {
      return terpasang.length;
    },
    dispose() {
      selesai = true;
      for (const m of terpasang) m.material.map.image.close?.();
    },
  };
}
