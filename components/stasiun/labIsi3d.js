// Isi modul lab sebagai mesh three.js (data di labIsi.js). Anggaran: benda diam digabung ke kulit modul lab3d.js
// (nol draw call), sisanya empat mesh: papan bertekstur lukis, layar hidup, cahaya palsu, rakitan gerak (kru, benda
// melayang, drone). Panel lampu plafon menggantikan strip lama. Tekstur dilukis di kanvas tanpa berkas gambar
// (ADR 0041: sel atlas 4 x 4, goyang tangan, bintik), jadi tidak ada unduhan dan tidak ada kredit Flow.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { SEL, W, TEMA, temaModul, gerakDrone, warnaLampu } from "./labIsi.js";
import { RUANG, MODUL, pusatModul, NODE } from "./lab.js";

const [Y0, Y1] = RUANG.y;
const warna3 = (hex) => new THREE.Color(hex);

// Geometri berwarna per titik (non-indexed, tanpa uv), siap digabung.
function warnai(g, hex) {
  g = g.index ? g.toNonIndexed() : g;
  g.deleteAttribute("uv");
  const w = warna3(hex);
  const c = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < c.length; i += 3) c.set([w.r, w.g, w.b], i);
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
}
const eul = (g, rot) => (rot ? g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot))) : g);
const kePos = (g, pos) => g.translate(...pos);

/** Bagian bentuk (kotak, silinder, cincin, bola) jadi geometri berwarna. */
export function geoBagian(p) {
  let g;
  if (p.bentuk === "kotak") g = eul(new THREE.BoxGeometry(...p.ukuran), p.rot);
  else if (p.bentuk === "bola") g = new THREE.SphereGeometry(p.ukuran[0], 10, 8);
  else if (p.bentuk === "silinder") {
    g = new THREE.CylinderGeometry(p.ukuran[0], p.ukuran[0], p.ukuran[1], 8);
    if (p.sumbu === "x") g.rotateZ(Math.PI / 2);
    else if (p.sumbu === "z") g.rotateX(Math.PI / 2);
  } else if (p.bentuk === "pita") {
    g = new THREE.CylinderGeometry(p.ukuran[0] + p.ukuran[1], p.ukuran[0] + p.ukuran[1], p.ukuran[1] * 2, 8);
    if (p.sumbu === "x") g.rotateZ(Math.PI / 2);
    else if (p.sumbu === "z") g.rotateX(Math.PI / 2);
  } else {
    g = new THREE.TorusGeometry(p.ukuran[0], p.ukuran[1], 4, 10);
    if (p.sumbu === "x") g.rotateY(Math.PI / 2);
    else if (p.sumbu === "y") g.rotateX(Math.PI / 2);
  }
  return warnai(kePos(g, p.pos), p.warna);
}
export const geoStatis = (daftar) => daftar.map(geoBagian);

// ---- Bayangan acak yang tetap (deterministik), tanpa Math.random supaya potret bisa dibandingkan ----------------
function acak(benih) {
  let a = benih >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- Atlas lukis: sel 4 x 4 --------------------------------------------------------------------------------------
const hx = (n) => `#${n.toString(16).padStart(6, "0")}`;
function lukisAtlas(c, ukuranSel) {
  const g = c.getContext("2d");
  const u = ukuranSel / 256;
  const R = acak(7);
  const sel = (nama) => [(SEL[nama] % 4) * ukuranSel, Math.floor(SEL[nama] / 4) * ukuranSel];
  // garis dengan goyang tangan: tinta tidak lurus penggaris
  const garis = (x1, y1, x2, y2, tebal = 2, warna = "#3a3830") => {
    g.strokeStyle = warna;
    g.lineWidth = tebal * u;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(x1, y1);
    const n = 6;
    for (let i = 1; i <= n; i++) g.lineTo(x1 + ((x2 - x1) * i) / n + (R() - 0.5) * 1.6 * u, y1 + ((y2 - y1) * i) / n + (R() - 0.5) * 1.6 * u);
    g.stroke();
  };
  const bintik = (x, y, w, h, n, a = 0.06, warna = "0,0,0") => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = `rgba(${warna},${a * (0.4 + R())})`;
      g.fillRect(x + R() * w, y + R() * h, (1 + R() * 2.5) * u, (1 + R() * 2.5) * u);
    }
  };
  const S = ukuranSel;
  const dasar = (nama, warna) => {
    const [x, y] = sel(nama);
    g.fillStyle = warna;
    g.fillRect(x, y, S, S);
    return [x, y];
  };
  // panel dinding: empat lempeng, sambungan gelap, paku keling di sudut, lembayung tepi
  {
    const [x, y] = dasar("panel", hx(W.krem));
    for (const [dx, dy] of [[0, 0], [128, 0], [0, 128], [128, 128]]) {
      g.fillStyle = "rgba(255,255,255,0.18)";
      g.fillRect(x + dx * u + 3 * u, y + dy * u + 3 * u, 122 * u, 5 * u);
      g.fillStyle = "rgba(60,52,40,0.10)";
      g.fillRect(x + dx * u + 3 * u, y + dy * u + 118 * u, 122 * u, 7 * u);
      for (const [px, py] of [[10, 10], [118, 10], [10, 118], [118, 118]]) {
        g.fillStyle = "#8a8578";
        g.beginPath();
        g.arc(x + (dx + px) * u, y + (dy + py) * u, 2.6 * u, 0, 7);
        g.fill();
      }
    }
    garis(x, y + 128 * u, x + S, y + 128 * u, 3);
    garis(x + 128 * u, y, x + 128 * u, y + S, 3);
    bintik(x, y, S, S, 90);
  }
  // kisi udara: celah gelap berlapis
  {
    const [x, y] = dasar("kisi", hx(W.logam));
    for (let i = 0; i < 9; i++) {
      g.fillStyle = hx(W.malam);
      g.fillRect(x + 14 * u, y + (22 + i * 24) * u, 228 * u, 13 * u);
      g.fillStyle = "rgba(255,255,255,0.28)";
      g.fillRect(x + 14 * u, y + (20 + i * 24) * u, 228 * u, 2.5 * u);
    }
    garis(x + 4 * u, y + 4 * u, x + 252 * u, y + 4 * u, 3);
    garis(x + 4 * u, y + 252 * u, x + 252 * u, y + 252 * u, 3);
    bintik(x, y, S, S, 60, 0.08, "255,255,255");
  }
  // lempeng dek: kisi lubang, rusuk terang
  {
    const [x, y] = dasar("lantai", "#8e8a9c");
    g.fillStyle = "#3b394b";
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) g.fillRect(x + (6 + i * 31) * u, y + (6 + j * 31) * u, 22 * u, 22 * u);
    g.fillStyle = "rgba(255,255,255,0.2)";
    for (let i = 0; i < 8; i++) g.fillRect(x + (6 + i * 31) * u, y + 4 * u, 22 * u, 2 * u);
    garis(x + 2 * u, y + 2 * u, x + 254 * u, y + 2 * u, 4, "#cfc7b8");
    garis(x + 2 * u, y + 254 * u, x + 254 * u, y + 254 * u, 4, "#cfc7b8");
    bintik(x, y, S, S, 50, 0.12, "255,255,255");
  }
  // papan info: gabus, kertas catatan, foto, paku
  {
    const [x, y] = dasar("papan", "#c59b62");
    bintik(x, y, S, S, 220, 0.18, "90,60,30");
    g.strokeStyle = "#7a6a58";
    g.lineWidth = 8 * u;
    g.strokeRect(x + 4 * u, y + 4 * u, 248 * u, 248 * u);
    const kertas = [["#fffaf0", 24, 30, 70, 52, -0.06], ["#f2d27a", 112, 22, 60, 48, 0.05], ["#f4b6a6", 186, 36, 52, 62, -0.04], ["#b9dcb0", 30, 112, 56, 56, 0.04], ["#fffaf0", 106, 100, 78, 60, -0.03], ["#a9c4ec", 200, 118, 46, 54, 0.06], ["#fffaf0", 40, 188, 64, 50, 0.03], ["#f2d27a", 130, 182, 56, 56, -0.05]];
    for (const [w, px, py, pw, ph, rot] of kertas) {
      g.save();
      g.translate(x + (px + pw / 2) * u, y + (py + ph / 2) * u);
      g.rotate(rot);
      g.fillStyle = "rgba(0,0,0,0.18)";
      g.fillRect(-pw / 2 * u + 3 * u, -ph / 2 * u + 3 * u, pw * u, ph * u);
      g.fillStyle = w;
      g.fillRect(-pw / 2 * u, -ph / 2 * u, pw * u, ph * u);
      g.fillStyle = "#4b4a5c";
      for (let l = 0; l < 4; l++) g.fillRect((-pw / 2 + 6) * u, (-ph / 2 + 12 + l * 9) * u, (pw - 12 - (l % 2) * 18) * u, 2 * u);
      g.fillStyle = "#e0574b";
      g.beginPath();
      g.arc(0, (-ph / 2 + 4) * u, 3 * u, 0, 7);
      g.fill();
      g.restore();
    }
    // foto: langit dan bumi
    g.fillStyle = "#8fb3e6";
    g.fillRect(x + 214 * u, y + 186 * u, 30 * u, 36 * u);
    g.fillStyle = "#3d5a9a";
    g.beginPath();
    g.arc(x + 229 * u, y + 238 * u, 22 * u, Math.PI, 0);
    g.fill();
  }
  // tanda palka: belang kuning-hitam, pelat tengah
  {
    const [x, y] = dasar("tanda", hx(W.kuning));
    g.fillStyle = "#2a2836";
    for (let i = -2; i < 14; i++) {
      g.beginPath();
      g.moveTo(x + i * 32 * u, y);
      g.lineTo(x + (i * 32 + 16) * u, y);
      g.lineTo(x + (i * 32 + 16 + 40) * u, y + 40 * u);
      g.lineTo(x + (i * 32 + 40) * u, y + 40 * u);
      g.fill();
      g.beginPath();
      g.moveTo(x + i * 32 * u, y + 216 * u);
      g.lineTo(x + (i * 32 + 16) * u, y + 216 * u);
      g.lineTo(x + (i * 32 + 16 + 40) * u, y + 256 * u);
      g.lineTo(x + (i * 32 + 40) * u, y + 256 * u);
      g.fill();
    }
    g.fillStyle = hx(W.putih);
    g.fillRect(x + 8 * u, y + 44 * u, 240 * u, 168 * u);
    g.fillStyle = "#2a2836";
    g.font = `700 ${70 * u}px ui-monospace, monospace`;
    g.textBaseline = "middle";
    g.fillText("HATCH", x + 18 * u, y + 96 * u);
    g.fillStyle = hx(W.koral);
    g.fillText("→ 2A", x + 30 * u, y + 168 * u);
  }
  // tirai penutup ceruk: lipatan vertikal, cincin gantung
  {
    const [x, y] = dasar("tirai", hx(W.kain));
    for (let i = 0; i < 9; i++) {
      const gr = g.createLinearGradient(x + i * 28 * u, 0, x + (i + 1) * 28 * u, 0);
      gr.addColorStop(0, "rgba(110,98,78,0.25)");
      gr.addColorStop(0.5, "rgba(255,255,255,0.18)");
      gr.addColorStop(1, "rgba(110,98,78,0.22)");
      g.fillStyle = gr;
      g.fillRect(x + i * 28 * u, y, 28 * u, S);
    }
    g.fillStyle = "#847e75";
    for (let i = 0; i < 9; i++) g.fillRect(x + (i * 28 + 11) * u, y, 5 * u, 12 * u);
    garis(x + 3 * u, y + 250 * u, x + 253 * u, y + 250 * u, 3);
    bintik(x, y, S, S, 70);
  }
  // sabuk treadmill: karet gelap, panah terang, rel kuning
  {
    const [x, y] = dasar("sabuk", "#3a3a48");
    g.fillStyle = hx(W.kuning);
    g.fillRect(x, y, S, 18 * u);
    g.fillRect(x, y + 238 * u, S, 18 * u);
    g.strokeStyle = "#8a8aa0";
    g.lineWidth = 8 * u;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.moveTo(x + (20 + i * 42) * u, y + 60 * u);
      g.lineTo(x + (46 + i * 42) * u, y + 128 * u);
      g.lineTo(x + (20 + i * 42) * u, y + 196 * u);
      g.stroke();
    }
    bintik(x, y, S, S, 100, 0.1, "255,255,255");
  }
  // tas kargo: kain krem, dua sabuk velcro, pelat label, jahitan
  {
    const [x, y] = dasar("tas", hx(W.kain));
    g.fillStyle = "rgba(110,98,78,0.14)";
    g.fillRect(x, y + 200 * u, S, 56 * u);
    for (const px of [58, 176]) {
      g.fillStyle = "#4b4a5c";
      g.fillRect(x + px * u, y, 22 * u, S);
      g.fillStyle = "rgba(255,255,255,0.2)";
      for (let l = 0; l < 14; l++) g.fillRect(x + px * u, y + (8 + l * 18) * u, 22 * u, 2 * u);
    }
    g.fillStyle = "#fffaf0";
    g.fillRect(x + 94 * u, y + 70 * u, 70 * u, 90 * u);
    g.fillStyle = "#2a2836";
    for (let l = 0; l < 6; l++) g.fillRect(x + 100 * u, y + (80 + l * 12) * u, (l % 2 ? 40 : 56) * u, 3 * u);
    g.fillStyle = hx(W.koral);
    g.fillRect(x + 100 * u, y + 144 * u, 14 * u, 8 * u);
    garis(x + 4 * u, y + 6 * u, x + 252 * u, y + 6 * u, 2.5, "#8a8578");
    garis(x + 4 * u, y + 250 * u, x + 252 * u, y + 250 * u, 2.5, "#8a8578");
    bintik(x, y, S, S, 80);
  }
  // pintu kapsul tidur: pelat terang, jendela bulat, kisi napas, label
  {
    const [x, y] = dasar("kapsul", "#f1ece1");
    g.fillStyle = "rgba(60,52,40,0.08)";
    g.fillRect(x, y + 214 * u, S, 42 * u);
    // bidangnya 1,77 : 1 dan sel persegi, jadi lingkaran dilukis dengan sumbu x dipersempit (elips 0,565)
    const bulat = (cx, cy, r, warna) => {
      g.fillStyle = warna;
      g.beginPath();
      g.ellipse(x + cx * u, y + cy * u, r * 0.565 * u, r * u, 0, 0, 7);
      g.fill();
    };
    bulat(128, 100, 56, "#847e75");
    bulat(128, 100, 50, "#2a2836");
    const gr = g.createLinearGradient(0, y + 56 * u, 0, y + 146 * u);
    gr.addColorStop(0, "#3d5a9a");
    gr.addColorStop(1, "#121a30");
    bulat(128, 100, 44, gr);
    g.fillStyle = "#fff1d6";
    for (let i = 0; i < 7; i++) g.fillRect(x + (112 + ((i * 37) % 32)) * u, y + (68 + ((i * 53) % 60)) * u, 2 * u, 2 * u);
    for (let i = 0; i < 5; i++) {
      g.fillStyle = "#b8b0a2";
      g.fillRect(x + 20 * u, y + (170 + i * 8) * u, 216 * u, 3 * u);
    }
    g.fillStyle = "#2a2836";
    g.font = `700 ${22 * u}px ui-monospace, monospace`;
    g.textBaseline = "middle";
    g.save();
    g.translate(x + 20 * u, y + 236 * u);
    g.scale(0.565, 1);
    g.fillText("CREW", 0, 0);
    g.restore();
    garis(x + 4 * u, y + 4 * u, x + 252 * u, y + 4 * u, 3);
    bintik(x, y, S, S, 70);
  }
  // plakat keselamatan: bidang putih, simbol palang merah dan pemadam
  {
    const [x, y] = dasar("plakat", hx(W.putih));
    g.fillStyle = hx(W.koral);
    g.fillRect(x + 12 * u, y + 12 * u, 232 * u, 232 * u);
    g.fillStyle = hx(W.putih);
    g.fillRect(x + 100 * u, y + 40 * u, 56 * u, 176 * u);
    g.fillRect(x + 40 * u, y + 100 * u, 176 * u, 56 * u);
    garis(x + 8 * u, y + 8 * u, x + 248 * u, y + 8 * u, 3);
    garis(x + 8 * u, y + 248 * u, x + 248 * u, y + 248 * u, 3);
    bintik(x, y, S, S, 40);
  }
}

// Gradasi radial putih: inti pekat, ekor lembut (sama dengan halo loker di lab3d.js).
function teksturHalo() {
  const n = 64;
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const r = Math.min(1, Math.hypot((x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5) * 2);
      d.set([255, 255, 255, Math.round(255 * Math.min(1, 0.9 * (1 - r) ** 3 + 0.4 * (1 - r) ** 1.4))], (y * n + x) * 4);
    }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// Bidang datar berorientasi (hadap "+z", "-z", "+y", "-y", "+x", "-x") dengan ukuran [lebar, tinggi] di bidangnya.
function bidang(ukuran, hadap, pos) {
  const g = new THREE.PlaneGeometry(...ukuran);
  if (hadap === "-z") g.rotateY(Math.PI);
  else if (hadap === "+y") g.rotateX(-Math.PI / 2);
  else if (hadap === "-y") g.rotateX(Math.PI / 2);
  else if (hadap === "+x") g.rotateY(Math.PI / 2);
  else if (hadap === "-x") g.rotateY(-Math.PI / 2);
  return g.translate(...pos);
}
// UV ke sel (kolom, baris) pada atlas berukuran kol x bar, dengan sedikit tepi supaya sel tetangga tidak bocor.
const uvSel = (g, kolom, baris, kol = 4, bar = kol, tepi = 0.004) => {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (kolom + tepi + uv.getX(i) * (1 - 2 * tepi)) / kol, 1 - (baris + 1 - tepi - uv.getY(i) * (1 - 2 * tepi)) / bar);
};
const beriWarna = (g, hex, alfa = null) => {
  g = g.toNonIndexed();
  const w = warna3(hex);
  const n = g.attributes.position.count;
  const c = new Float32Array(n * (alfa == null ? 3 : 4));
  for (let i = 0; i < n; i++) (alfa == null ? c.set([w.r, w.g, w.b], i * 3) : c.set([w.r, w.g, w.b, alfa], i * 4));
  g.setAttribute("color", new THREE.BufferAttribute(c, alfa == null ? 3 : 4));
  return g;
};

// ---- Layar hidup: satu kanvas, sel 128 px; bumi cupola di bawahnya ----------------------------------------------
const SEL_LAYAR = 128;
const KOLOM_LAYAR = 4;
function gambarLayar(g, t, ukuran) {
  const S = ukuran;
  const jenis = [
    // 0: telemetri, garis hijau bergulir di grid biru tua
    (x, y) => {
      g.fillStyle = "#0e1a30";
      g.fillRect(x, y, S, S);
      g.strokeStyle = "rgba(120,170,255,0.25)";
      g.lineWidth = 1;
      for (let i = 1; i < 6; i++) {
        g.beginPath();
        g.moveTo(x, y + (i * S) / 6);
        g.lineTo(x + S, y + (i * S) / 6);
        g.stroke();
      }
      g.strokeStyle = "#8fe39c";
      g.lineWidth = 2;
      g.beginPath();
      for (let i = 0; i <= 32; i++) {
        const v = 0.5 + 0.28 * Math.sin(i * 0.5 + t * 2.4) * Math.cos(i * 0.13 - t * 0.9);
        i ? g.lineTo(x + (i * S) / 32, y + v * S) : g.moveTo(x, y + v * S);
      }
      g.stroke();
    },
    // 1: kode, baris warna yang bergulir
    (x, y) => {
      g.fillStyle = "#1b1a2a";
      g.fillRect(x, y, S, S);
      const geser = (t * 14) % 10;
      for (let i = -1; i < 14; i++) {
        const baris = Math.floor((t * 1.4 + i) | 0);
        const lebar = 20 + ((baris * 37 + i * 13) % 70);
        g.fillStyle = ["#f2d27a", "#8fe39c", "#7fa8e0", "#f4b6a6"][(baris * 7 + 3) % 4];
        g.fillRect(x + 6 + ((baris * 11) % 3) * 8, y + i * 10 + 4 - (geser % 10), lebar, 4);
      }
    },
    // 2: radar bumi, sapuan dan titik
    (x, y) => {
      g.fillStyle = "#0e1a30";
      g.fillRect(x, y, S, S);
      g.strokeStyle = "#4f8ee0";
      g.lineWidth = 1.5;
      for (const r of [0.2, 0.34, 0.46]) {
        g.beginPath();
        g.arc(x + S / 2, y + S / 2, r * S, 0, 7);
        g.stroke();
      }
      const a = t * 1.6;
      g.strokeStyle = "#8fe39c";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x + S / 2, y + S / 2);
      g.lineTo(x + S / 2 + Math.cos(a) * 0.46 * S, y + S / 2 + Math.sin(a) * 0.46 * S);
      g.stroke();
      g.fillStyle = "#f2d27a";
      for (let i = 0; i < 5; i++) {
        const aa = i * 1.3 + 0.4;
        const rr = (0.12 + ((i * 0.37) % 0.3)) * S;
        g.fillRect(x + S / 2 + Math.cos(aa) * rr - 2, y + S / 2 + Math.sin(aa) * rr - 2, 4, 4);
      }
    },
    // 3: batang status, lebar (konsol)
    (x, y) => {
      g.fillStyle = "#16152a";
      g.fillRect(x, y, S, S);
      for (let i = 0; i < 6; i++) {
        const v = 0.35 + 0.55 * Math.abs(Math.sin(t * (0.6 + i * 0.17) + i));
        g.fillStyle = ["#8fe39c", "#7fa8e0", "#f2d27a", "#f4b6a6", "#8fe39c", "#7fa8e0"][i];
        g.fillRect(x + 8, y + 10 + i * 19, v * (S - 16), 11);
      }
    },
    // 4: jam orbit
    (x, y) => {
      g.fillStyle = "#1b1a2a";
      g.fillRect(x, y, S, S);
      const m = Math.floor(90 - ((t / 2) % 90));
      g.fillStyle = "#f6efe3";
      g.font = `700 ${S * 0.3}px ui-monospace, monospace`;
      g.textBaseline = "middle";
      g.fillText(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`, x + S * 0.1, y + S * 0.42);
      g.fillStyle = "#e0574b";
      g.font = `700 ${S * 0.13}px ui-monospace, monospace`;
      g.fillText("ORBIT", x + S * 0.12, y + S * 0.74);
      g.fillRect(x + S * 0.12, y + S * 0.86, S * 0.76 * ((t / 180) % 1), 4);
    },
    // 5: spektrum
    (x, y) => {
      g.fillStyle = "#16152a";
      g.fillRect(x, y, S, S);
      for (let i = 0; i < 12; i++) {
        const v = 0.15 + 0.75 * Math.abs(Math.sin(t * (1.1 + i * 0.13) + i * 0.8));
        g.fillStyle = i % 3 ? "#7fa8e0" : "#f2d27a";
        g.fillRect(x + 6 + i * 9.5, y + S - 8 - v * (S - 20), 7, v * (S - 20));
      }
    },
  ];
  jenis.forEach((f, i) => f((i % KOLOM_LAYAR) * S, Math.floor(i / KOLOM_LAYAR) * S));
}
// Bumi dilihat tegak lurus dari kubah: samudra, benua goyang tangan, awan, kota malam; berputar pelan.
function gambarBumi(g, t, x0, y0, S) {
  g.save();
  g.beginPath();
  g.rect(x0, y0, S, S);
  g.clip();
  const gr = g.createRadialGradient(x0 + S / 2, y0 + S / 2, S * 0.1, x0 + S / 2, y0 + S / 2, S * 0.7);
  gr.addColorStop(0, "#3d79c4");
  gr.addColorStop(1, "#1d3a78");
  g.fillStyle = gr;
  g.fillRect(x0, y0, S, S);
  g.translate(x0 + S / 2, y0 + S / 2);
  g.rotate(t * 0.04);
  g.fillStyle = "#6c9a58";
  const benua = [[-0.2, -0.15, 0.22], [0.15, 0.1, 0.17], [0.02, -0.34, 0.1], [-0.3, 0.22, 0.12], [0.3, -0.25, 0.09], [-0.05, 0.32, 0.08]];
  for (const [bx, by, r] of benua) {
    g.beginPath();
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const rr = r * S * (0.78 + 0.3 * Math.sin(a * 3 + bx * 19) * Math.cos(a * 2 + by * 11));
      g.lineTo(bx * S + Math.cos(a) * rr, by * S + Math.sin(a) * rr * 0.8);
    }
    g.fill();
  }
  g.fillStyle = "rgba(255,255,255,0.72)";
  for (let i = 0; i < 9; i++) {
    const a = i * 0.9 + t * 0.07;
    g.beginPath();
    g.ellipse(Math.cos(a) * S * 0.3, Math.sin(a * 1.3) * S * 0.28, S * (0.1 + (i % 3) * 0.04), S * 0.028, a, 0, 7);
    g.fill();
  }
  g.fillStyle = "#f2d27a";
  for (let i = 0; i < 14; i++) g.fillRect(Math.cos(i * 1.9) * S * 0.2 - 1, Math.sin(i * 2.7) * S * 0.2 - 1, 2, 2);
  g.restore();
}

// ---- Rakitan gerak: bagian bertingkat (induk, anak) dalam satu geometri; tiap bingkai transform dihitung ulang --------
class Rakitan {
  constructor() {
    this.geo = [];
    this.bagian = new Map();
    this.urut = [];
  }
  tambah(id, geo, { induk = null, pivot = [0, 0, 0] } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    this.bagian.set(id, { id, g, induk, pivot: new THREE.Vector3(...pivot), pos: new THREE.Vector3(), rot: new THREE.Euler(), skala: 1, M: new THREE.Matrix4(), mulai: 0, jumlah: g.attributes.position.count });
    this.urut.push(id);
    this.geo.push(g);
  }
  selesai() {
    let n = 0;
    for (const id of this.urut) {
      const b = this.bagian.get(id);
      b.mulai = n;
      n += b.jumlah;
    }
    this.geometri = mergeGeometries(this.geo);
    this.geo.forEach((g) => g.dispose());
    this.asal = this.geometri.attributes.position.array.slice();
    this.asalNormal = this.geometri.attributes.normal.array.slice();
    this.geometri.attributes.position.setUsage(THREE.DynamicDrawUsage);
    this.geometri.attributes.normal.setUsage(THREE.DynamicDrawUsage);
    this.geometri.boundingSphere = new THREE.Sphere(new THREE.Vector3((pusatModul(0) + pusatModul(1)) / 2, 0, 0), 60);
    return this.geometri;
  }
  atur(id, { pos, rot, skala }) {
    const b = this.bagian.get(id);
    if (pos) b.pos.set(...pos);
    if (rot) b.rot.set(...rot);
    if (skala != null) b.skala = skala;
  }
  terapkan() {
    const T = new THREE.Matrix4();
    const R = new THREE.Matrix4();
    const P = new THREE.Matrix4();
    const Pn = new THREE.Matrix4();
    const v = new THREE.Vector3();
    const q = new THREE.Vector3();
    const pos = this.geometri.attributes.position.array;
    const nrm = this.geometri.attributes.normal.array;
    for (const id of this.urut) {
      const b = this.bagian.get(id);
      // M = induk * T(pos) * T(pivot) * R * S * T(-pivot)
      T.makeTranslation(b.pos.x + b.pivot.x, b.pos.y + b.pivot.y, b.pos.z + b.pivot.z);
      R.makeRotationFromEuler(b.rot);
      P.makeScale(b.skala, b.skala, b.skala);
      Pn.makeTranslation(-b.pivot.x, -b.pivot.y, -b.pivot.z);
      b.M.copy(T).multiply(R).multiply(P).multiply(Pn);
      if (b.induk) b.M.premultiply(this.bagian.get(b.induk).M);
      const e = b.M.elements;
      for (let i = b.mulai; i < b.mulai + b.jumlah; i++) {
        const o = i * 3;
        v.set(this.asal[o], this.asal[o + 1], this.asal[o + 2]).applyMatrix4(b.M);
        pos[o] = v.x;
        pos[o + 1] = v.y;
        pos[o + 2] = v.z;
        q.set(this.asalNormal[o], this.asalNormal[o + 1], this.asalNormal[o + 2]);
        const nx = e[0] * q.x + e[4] * q.y + e[8] * q.z;
        const ny = e[1] * q.x + e[5] * q.y + e[9] * q.z;
        const nz = e[2] * q.x + e[6] * q.y + e[10] * q.z;
        const l = Math.hypot(nx, ny, nz) || 1;
        nrm[o] = nx / l;
        nrm[o + 1] = ny / l;
        nrm[o + 2] = nz / l;
      }
    }
    this.geometri.attributes.position.needsUpdate = true;
    this.geometri.attributes.normal.needsUpdate = true;
  }
}

// Geometri bagian tubuh astronot (arah muka +z, badan berpusat di pinggang). Aksen = warna kode tokoh.
// Anggota badan rendah segitiga: dihitung ulang tiap bingkai di CPU, jadi titiknya dijaga sedikit (ukur 9 Des 2026: 12 ribu titik = 2,7 ms).
const kapsul = (r, p, seg = 5) => new THREE.CapsuleGeometry(r, p, 2, seg);
function tubuhAstronot(aksen) {
  const bb = (g, hex, x = 0, y = 0, z = 0) => warnai(g.translate(x, y, z), hex);
  const torso = mergeGeometries([
    bb(kapsul(0.2, 0.26, 7), W.putih, 0, -0.02, 0),
    bb(new THREE.BoxGeometry(0.3, 0.34, 0.14), W.pasir, 0, 0.02, -0.2),
    bb(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 8).rotateX(Math.PI / 2), aksen, 0.21, 0.12, 0.05),
    bb(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 8, 1, true), W.biru, 0, 0.21, 0),
    bb(new THREE.BoxGeometry(0.2, 0.08, 0.02), aksen, 0, -0.04, 0.2),
  ]);
  const kepala = mergeGeometries([
    bb(new THREE.SphereGeometry(0.21, 9, 6), W.putih, 0, 0.42, 0),
    bb(new THREE.SphereGeometry(0.165, 8, 5).scale(1.08, 0.82, 0.9), 0x2d3550, 0, 0.43, 0.12),
    bb(new THREE.SphereGeometry(0.03, 5, 4).scale(1.6, 0.8, 0.5), 0x8fb3e6, -0.06, 0.5, 0.255),
  ]);
  // lengan: bahu di pivot (0, 0, 0) lokal bagian, jadi ditaruh di x = +-0,26, y 0,12
  const lengan = (sx) => mergeGeometries([bb(kapsul(0.065, 0.16, 5), W.putih, 0, -0.14, 0), bb(new THREE.SphereGeometry(0.075, 6, 4), W.pasir, 0, -0.3, 0.02)]).translate(sx * 0.27, 0.12, 0);
  const kaki = (sx) => mergeGeometries([bb(kapsul(0.075, 0.2, 5), W.putih, 0, -0.18, 0), bb(new THREE.BoxGeometry(0.14, 0.08, 0.22), W.logam, 0, -0.36, 0.04)]).translate(sx * 0.1, -0.22, 0);
  return { torso, kepala, lenganK: lengan(-1), lenganR: lengan(1), kakiK: kaki(-1), kakiR: kaki(1) };
}

// ---- Seluruh isi ---------------------------------------------------------------------------------------------------
/**
 * Generator: bangun mesh isi, yield di antara bagian (callback senggang HP). Kembali { atur(detik), semua, hitung }.
 * `opsi.hp` memilih ukuran atlas (512 di HP, 1024).
 */
export function* langkahIsi({ scene, S, isi, tanpaTepi, bahanToon, hp = false }) {
  const semua = [];
  const taruh = (m, nama, tanpa = false) => {
    m.name = nama;
    scene.add(m);
    if (tanpa) tanpaTepi.push(m);
    semua.push(m);
    return m;
  };

  // 1. Papan bertekstur lukis ---------------------------------------------------------------------------------------
  const ukSel = hp ? 128 : 256;
  const kanvasAtlas = document.createElement("canvas");
  kanvasAtlas.width = kanvasAtlas.height = ukSel * 4;
  lukisAtlas(kanvasAtlas, ukSel);
  const atlas = new THREE.CanvasTexture(kanvasAtlas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 4;
  const gPapan = isi.papan.map((q) => {
    const g = bidang(q.ukuran, q.hadap, q.pos);
    const i = SEL[q.sel];
    uvSel(g, i % 4, Math.floor(i / 4), 4);
    return beriWarna(g, q.tint);
  });
  const papan = taruh(new THREE.Mesh(mergeGeometries(gPapan), new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true })), "isi-papan", true);
  gPapan.forEach((g) => g.dispose());
  yield;

  // 2. Layar hidup dan kaca bumi cupola ---------------------------------------------------------------------------
  const sl = hp ? 96 : SEL_LAYAR;
  const kanvasLayar = document.createElement("canvas");
  kanvasLayar.width = sl * KOLOM_LAYAR;
  kanvasLayar.height = sl * 3;
  const gl = kanvasLayar.getContext("2d");
  const texLayar = new THREE.CanvasTexture(kanvasLayar);
  texLayar.colorSpace = THREE.SRGBColorSpace;
  const gLayar = [];
  for (const q of isi.layar) {
    const g = bidang(q.ukuran, q.hadap, [0, 0, 0]);
    if (q.miring) g.rotateX(q.miring);
    g.translate(...q.pos);
    uvSel(g, q.jenis % KOLOM_LAYAR, Math.floor(q.jenis / KOLOM_LAYAR), KOLOM_LAYAR, 3, 0.02);
    gLayar.push(beriWarna(g, 0xffffff));
  }
  // kaca bumi: lingkaran di dek tiap node, sel kiri baris ketiga
  for (const cu of isi.cupola) {
    const g = new THREE.CircleGeometry(cu.r - 0.02, 28).rotateX(-Math.PI / 2).translate(cu.x, Y0 + 0.012, 0);
    uvSel(g, 0, 2, KOLOM_LAYAR, 3, 0.02);
    gLayar.push(beriWarna(g, 0xffffff));
  }
  const layar = gLayar.length ? taruh(new THREE.Mesh(mergeGeometries(gLayar), new THREE.MeshBasicMaterial({ map: texLayar, vertexColors: true })), "isi-layar", true) : null;
  gLayar.forEach((g) => g.dispose());
  yield;

  // 3. Cahaya palsu: genangan, bayangan kontak, cahaya bumi, lampu berkedip -------------------------------------------
  const gCahaya = [];
  const kedipRentang = [];
  const warnaFx = { genangan: [0xfff1d6, 0.2], bayang: [0x2a2836, 0.3], bumi: [0x4f8ee0, 0.26] };
  let jumlah = 0;
  for (const q of isi.cahaya) {
    const [hex, a] = warnaFx[q.jenis];
    gCahaya.push(beriWarna(bidang(q.ukuran, q.hadap, q.pos), hex, a));
    jumlah += 6;
  }
  for (const q of isi.kedip) {
    const mulai = jumlah;
    for (const hadap of ["+z", "+x"]) {
      gCahaya.push(beriWarna(bidang([q.ukuran * 5, q.ukuran * 5], hadap, q.pos), q.warna, 0));
      jumlah += 6;
    }
    kedipRentang.push({ mulai, jumlah: 12, q });
  }
  const cahaya = gCahaya.length ? taruh(new THREE.Mesh(mergeGeometries(gCahaya), new THREE.MeshBasicMaterial({ map: teksturHalo(), vertexColors: true, transparent: true, depthWrite: false })), "isi-cahaya", true) : null;
  gCahaya.forEach((g) => g.dispose());
  if (cahaya) cahaya.renderOrder = 2;
  const alfaCahaya = cahaya?.geometry.attributes.color;
  yield;

  // 4. Panel lampu plafon yang warnanya bergeser ------------------------------------------------------------------
  const gLampu = [];
  const lampuModul = [];
  for (let m = 0; m < S.modul; m++) {
    const mulai = gLampu.length;
    for (const dx of [-3, -1, 1, 3]) gLampu.push(beriWarna(new THREE.BoxGeometry(1.2, 0.02, 0.3).translate(pusatModul(m) + dx, Y1 - 0.045, 0), 0xffffff));
    lampuModul.push([mulai, gLampu.length]);
  }
  const posisiLampu = gLampu.map((g) => g.attributes.position.count);
  const lampu = taruh(new THREE.Mesh(mergeGeometries(gLampu), new THREE.MeshBasicMaterial({ vertexColors: true })), "lampu-plafon", true);
  gLampu.forEach((g) => g.dispose());
  const warnaLampuAttr = lampu.geometry.attributes.color;
  yield;

  // 5. Rakitan gerak: kru, benda melayang, drone ---------------------------------------------------------------------
  const R = new Rakitan();
  const aksenKru = [W.koral, W.biru, W.kuning, W.hijau];
  isi.kru.forEach((kr, i) => {
    const t = tubuhAstronot(aksenKru[i % aksenKru.length]);
    R.tambah(`${kr.id}:torso`, t.torso);
    R.tambah(`${kr.id}:kepala`, t.kepala, { induk: `${kr.id}:torso`, pivot: [0, 0.3, 0] });
    R.tambah(`${kr.id}:lk`, t.lenganK, { induk: `${kr.id}:torso`, pivot: [-0.27, 0.12, 0] });
    R.tambah(`${kr.id}:lr`, t.lenganR, { induk: `${kr.id}:torso`, pivot: [0.27, 0.12, 0] });
    R.tambah(`${kr.id}:kk`, t.kakiK, { induk: `${kr.id}:torso`, pivot: [-0.1, -0.22, 0] });
    R.tambah(`${kr.id}:kr`, t.kakiR, { induk: `${kr.id}:torso`, pivot: [0.1, -0.22, 0] });
    if (kr.jenis === "baca") {
      R.tambah(`${kr.id}:tablet`, warnai(new THREE.BoxGeometry(0.26, 0.18, 0.02).translate(0.15, -0.2, 0.16), W.biruTua), { induk: `${kr.id}:lr`, pivot: [0.27, 0.12, 0] });
    }
    if (kr.jenis === "lari") {
      for (const sx of [-1, 1]) R.tambah(`${kr.id}:tali${sx}`, warnai(new THREE.CylinderGeometry(0.008, 0.008, 1.05, 4).rotateZ(sx * -0.15).translate(sx * 0.12, 0.7, 0), W.kuning), { induk: `${kr.id}:torso` });
    }
  });
  // benda melayang
  const bentukBenda = {
    pena: () => mergeGeometries([warnai(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6).rotateZ(1.2), W.kuning), warnai(new THREE.ConeGeometry(0.012, 0.04, 6).rotateZ(1.2 - Math.PI / 2).translate(0.1, 0.03, 0), W.malam)]),
    // tetes air: bulat halus dengan dua kilau, supaya tidak terbaca sebagai bongkahan bersegi
    bola: () => mergeGeometries([warnai(new THREE.SphereGeometry(0.065, 16, 10).scale(1, 1.08, 1), 0x8fc4f0), warnai(new THREE.SphereGeometry(0.012, 8, 6).scale(1.4, 0.9, 0.5).translate(-0.022, 0.032, 0.056), W.putih)]),
    // buku catatan terbuka sedikit: dua sampul, lembaran di dalam, punggung, dan karet pengikat
    buku: () => mergeGeometries([
      ...[0.02, -0.02].map((y) => warnai(new THREE.BoxGeometry(0.2, 0.008, 0.27).translate(0, y, 0), W.biruTua)),
      warnai(new THREE.BoxGeometry(0.182, 0.032, 0.252).translate(0.004, 0, 0), W.putih),
      ...[-0.008, 0, 0.008].map((y) => warnai(new THREE.BoxGeometry(0.184, 0.0016, 0.254).translate(0.004, y, 0), W.abu)),
      warnai(new THREE.BoxGeometry(0.014, 0.048, 0.27).translate(-0.1, 0, 0), W.biruTua),
      warnai(new THREE.BoxGeometry(0.018, 0.052, 0.276).translate(0.056, 0, 0), W.koral),
    ]),
    kantong: () => mergeGeometries([warnai(new THREE.BoxGeometry(0.16, 0.22, 0.05), W.kain), warnai(new THREE.BoxGeometry(0.16, 0.05, 0.052).translate(0, 0.04, 0), W.koral)]),
    kunci: () => mergeGeometries([warnai(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 6), W.logam), warnai(new THREE.TorusGeometry(0.04, 0.014, 5, 10).translate(0, 0.12, 0), W.logam)]),
  };
  for (const bn of isi.melayang) R.tambah(`benda:${bn.id}`, bentukBenda[bn.bentuk]().translate(0, 0, 0));
  // drone servis (kubus berhidung biru, dua kipas, pita kuning)
  R.tambah("drone", mergeGeometries([warnai(new THREE.BoxGeometry(0.3, 0.3, 0.3), W.putih), warnai(new THREE.BoxGeometry(0.31, 0.06, 0.31), W.kuning), warnai(new THREE.BoxGeometry(0.2, 0.12, 0.04).translate(0, 0.04, 0.16), W.biruTua), warnai(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 8).translate(0, 0.16, 0), W.tua), warnai(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 8).translate(0, -0.16, 0), W.tua), warnai(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 4).translate(0.1, 0.24, -0.1), W.logam), warnai(new THREE.SphereGeometry(0.028, 6, 5).translate(0.1, 0.34, -0.1), W.koral)]));
  const geoRakit = R.selesai();
  const rakit = taruh(new THREE.Mesh(geoRakit, bahanToon), "isi-gerak");
  rakit.frustumCulled = false;
  yield;

  const halus = (x) => x * x * (3 - 2 * x);
  const pasang = (d) => {
    for (const kr of isi.kru) {
      const id = (n) => `${kr.id}:${n}`;
      const f = kr.fase;
      if (kr.jenis === "ketik") {
        const bob = Math.sin(d * 0.9 + f) * 0.025;
        R.atur(id("torso"), { pos: [kr.pos[0], kr.pos[1] + bob, kr.pos[2]], rot: [0.1 + 0.04 * Math.sin(d * 0.6), kr.hadap + 0.12 * Math.sin(d * 0.25 + f), 0.04 * Math.sin(d * 0.5)], skala: 1.05 });
        R.atur(id("kepala"), { rot: [0.1 * Math.sin(d * 1.3), 0.3 * Math.sin(d * 0.5), 0] });
        R.atur(id("lk"), { rot: [-1.15 + 0.14 * Math.sin(d * 9), 0, 0.12] });
        R.atur(id("lr"), { rot: [-1.15 + 0.14 * Math.sin(d * 9 + 2), 0, -0.12] });
        R.atur(id("kk"), { rot: [0.35, 0, 0.05] });
        R.atur(id("kr"), { rot: [0.5, 0, -0.05] });
      } else if (kr.jenis === "lari") {
        const w = d * 4.6 + f;
        R.atur(id("torso"), { pos: [kr.pos[0], kr.pos[1] + 0.03 * Math.abs(Math.sin(w)), kr.pos[2]], rot: [-0.08, kr.hadap + Math.PI / 2, 0.03 * Math.sin(w)], skala: 1.05 });
        R.atur(id("kepala"), { rot: [0.04 * Math.sin(w * 2), 0, 0] });
        R.atur(id("lk"), { rot: [0.9 * Math.sin(w), 0, 0.1] });
        R.atur(id("lr"), { rot: [-0.9 * Math.sin(w), 0, -0.1] });
        R.atur(id("kk"), { rot: [-0.85 * Math.sin(w), 0, 0] });
        R.atur(id("kr"), { rot: [0.85 * Math.sin(w), 0, 0] });
      } else {
        const u = d * 0.3 + f;
        R.atur(id("torso"), { pos: [kr.pos[0] + 0.12 * Math.sin(u), kr.pos[1] + 0.07 * Math.sin(u * 1.4), kr.pos[2]], rot: [0.55 + 0.08 * Math.sin(u * 0.9), kr.hadap + 0.5 * Math.sin(u * 0.5), 0.1 * Math.sin(u * 0.7)], skala: 1.05 });
        R.atur(id("kepala"), { rot: [0.35, 0.2 * Math.sin(u), 0] });
        R.atur(id("lk"), { rot: [-1.0, 0.1, 0.5] });
        R.atur(id("lr"), { rot: [-1.2, -0.1, -0.35 + 0.04 * Math.sin(d * 1.1)] });
        R.atur(id("kk"), { rot: [0.5, 0, 0.08] });
        R.atur(id("kr"), { rot: [0.25, 0, -0.08] });
      }
    }
    for (const bn of isi.melayang) {
      const a = d * 0.4 + bn.fase;
      R.atur(`benda:${bn.id}`, { pos: [bn.pos[0] + 0.05 * Math.sin(a), bn.pos[1] + 0.06 * Math.sin(a * 1.3), bn.pos[2] + 0.04 * Math.cos(a * 0.8)], rot: [a * 0.5, a * 0.8, Math.sin(a) * 0.5] });
    }
    const dr = gerakDrone(d, S);
    R.atur("drone", { pos: dr.pos, rot: [0, dr.putar + 0.1 * Math.sin(d * 0.7), 0.05 * Math.sin(d * 1.9)] });
    R.terapkan();
  };

  let tLayar = -1;
  let tRakit = -1;
  const atur = (d) => {
    // rakitan gerak dihitung ulang di CPU: 30 kali per detik cukup untuk gerak pelan melayang dan separuh bebannya
    if (Math.floor(d * 30) !== tRakit) {
      tRakit = Math.floor(d * 30);
      pasang(d);
    }
    // layar dan bumi: 4 gambar per detik
    if (layar && Math.floor(d * 4) !== tLayar) {
      tLayar = Math.floor(d * 4);
      gl.fillStyle = "#0e1a30";
      gl.fillRect(0, 0, kanvasLayar.width, kanvasLayar.height);
      gambarLayar(gl, d, sl);
      gambarBumi(gl, d, 0, sl * 2, sl);
      texLayar.needsUpdate = true;
    }
    // lampu plafon: warna tiap modul bergeser pelan, kedipan peringatan
    for (let m = 0; m < S.modul; m++) {
      const [r, g, b] = warnaLampu(m, d);
      const [a0, a1] = lampuModul[m];
      let v0 = 0;
      for (let i = 0; i < a0; i++) v0 += posisiLampu[i];
      let v1 = v0;
      for (let i = a0; i < a1; i++) v1 += posisiLampu[i];
      for (let v = v0; v < v1; v++) warnaLampuAttr.setXYZ(v, r, g, b);
    }
    warnaLampuAttr.needsUpdate = true;
    if (alfaCahaya) {
      for (const { mulai, jumlah: n, q } of kedipRentang) {
        const a = q.peringatan ? (Math.sin(d * 3.1 + q.fase * 2) > 0.45 ? 1 : 0.1) : 0.35 + 0.65 * (Math.sin(d * 2.2 + q.fase) > 0.1 ? 1 : 0.15);
        for (let v = mulai; v < mulai + n; v++) alfaCahaya.setW(v, a);
      }
      alfaCahaya.needsUpdate = true;
    }
  };
  atur(0);
  return { atur, semua, hitung: { papan: isi.papan.length, layar: isi.layar.length, kedip: isi.kedip.length, kru: isi.kru.length, melayang: isi.melayang.length }, halus };
}

export { temaModul, TEMA, MODUL, NODE };
