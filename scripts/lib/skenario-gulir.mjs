// Skenario gulir untuk scripts/uji-gulir.mjs. Jam beku: fungsi posisi gulir terhadap waktu (ms). Jam nyata: urutan
// input sungguhan lewat CDP. ctx = { H, N, yMaks, yAnchor(i), titik }.
import { tidur } from "./cdp.mjs";

// Jalur linear antar titik [t ms, y px]; di luar ujung tetap di ujung.
export const jalur = (pts) => ({
  akhir: pts[pts.length - 1][0],
  diam: 0,
  y(t) {
    for (let k = 1; k < pts.length; k++) {
      if (t <= pts[k][0]) {
        const [t0, y0] = pts[k - 1];
        const [t1, y1] = pts[k];
        return y0 + ((y1 - y0) * (t - t0)) / Math.max(1, t1 - t0);
      }
    }
    return pts[pts.length - 1][1];
  },
});
const ease = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);

export const SKENARIO_BEKU = {
  // gulir lambat konstan, seperti membaca: 400 px per detik dari atas sampai bawah (dan kembali)
  "lambat-maju": { langkah: 150, rencana: ({ yMaks }) => jalur([[0, 0], [(yMaks / 400) * 1000, yMaks]]) },
  "lambat-mundur": { langkah: 150, rencana: ({ yMaks }) => jalur([[0, yMaks], [(yMaks / 400) * 1000, 0]]) },
  "sedang-maju": { langkah: 100, rencana: ({ yMaks }) => jalur([[0, 0], [(yMaks / 1500) * 1000, yMaks]]) },
  // roda tetikus diputar cepat: 120 px tiap 16,7 ms (7.200 px per detik) sampai ujung
  "roda-cepat": { langkah: 50, rencana: ({ yMaks }) => jalur([[0, 0], [(yMaks / 7200) * 1000, yMaks]]) },
  // satu lompatan (tarik batang gulir, tautan jangkar, muat ulang di bawah)
  "lompat-akhir": { langkah: 50, rencana: ({ yMaks }) => jalur([[0, 0], [100, 0], [101, yMaks], [800, yMaks]]) },
  "lompat-awal": { langkah: 50, rencana: ({ yMaks }) => jalur([[0, yMaks], [100, yMaks], [101, 0], [800, 0]]) },
  // tombol End: gulir halus Chrome kira-kira ease in-out 900 ms
  "tombol-end": { langkah: 50, rencana: ({ yMaks }) => jalur(Array.from({ length: 19 }, (_, k) => [k * 50, ease(k / 18) * yMaks])) },
  "kilat-mundur": { langkah: 50, rencana: ({ yMaks }) => jalur([[0, yMaks], [900, 0]]) },
  // bolak-balik antara anchor 4 dan 8, satu detik per ruas
  "bolak-balik": { langkah: 50, rencana: ({ yAnchor }) => jalur([[0, yAnchor(4)], [1000, yAnchor(8)], [2000, yAnchor(4)], [3000, yAnchor(8)], [4000, yAnchor(4)]]) },
  // berhenti di tengah babak 2,5 detik lalu lanjut, di lima babak
  "henti-tengah": {
    langkah: 100,
    rencana: ({ yAnchor, N }) => {
      const pts = [[0, 0]];
      let t = 0;
      for (const k of [1, 3, 5, 7, 9]) {
        if (k + 1 >= N) break;
        const tengah = (yAnchor(k) + yAnchor(k + 1)) / 2;
        t += 1200;
        pts.push([t, tengah]);
        t += 2500;
        pts.push([t, tengah]);
      }
      return jalur(pts);
    },
  },
  // skenario pendek untuk menguji alatnya (--uji-alat): bergeser pelan di sekitar anchor 1
  "alat-pendek": { langkah: 100, rencana: ({ yAnchor }) => jalur([[0, yAnchor(1) - 150], [3000, yAnchor(1) + 150]]) },
};

// Input sungguhan: roda dan tombol dikirim lewat CDP ke tengah layar.
const roda = async (c, ctx, n, delta, jeda) => {
  for (let k = 0; k < n; k++) {
    await c.kirim("Input.dispatchMouseEvent", { type: "mouseWheel", x: ctx.H, y: ctx.H / 2, deltaX: 0, deltaY: delta });
    await tidur(jeda);
  }
};
const tombol = async (c, key, kode) => {
  const dasar = { key, code: key, windowsVirtualKeyCode: kode, nativeVirtualKeyCode: kode };
  await c.kirim("Input.dispatchKeyEvent", { type: "rawKeyDown", ...dasar });
  await c.kirim("Input.dispatchKeyEvent", { type: "keyUp", ...dasar });
};

export const SKENARIO_NYATA = {
  "roda-cepat": { rencana: () => ({ mulai: 0 }), jalan: (c, ctx) => roda(c, ctx, 120, 120, 16) },
  "lambat-roda": { rencana: () => ({ mulai: 0 }), jalan: (c, ctx) => roda(c, ctx, 40, 40, 100) },
  "tombol-end": { rencana: () => ({ mulai: 0 }), jalan: (c) => tombol(c, "End", 35) },
  "tombol-home": { rencana: ({ yMaks }) => ({ mulai: yMaks }), jalan: (c) => tombol(c, "Home", 36) },
  "lompat-akhir": { rencana: () => ({ mulai: 0 }), jalan: (c, ctx) => c.js(`scrollTo(0, ${ctx.yMaks}); true`) },
  "bolak-balik": {
    rencana: ({ yAnchor }) => ({ mulai: yAnchor(3) }),
    jalan: async (c, ctx) => {
      for (let k = 0; k < 3; k++) {
        await roda(c, ctx, 25, 120, 16);
        await roda(c, ctx, 25, -120, 16);
      }
    },
  },
  "henti-tengah": {
    rencana: () => ({ mulai: 0 }),
    jalan: async (c, ctx) => {
      for (let k = 0; k < 5; k++) {
        await roda(c, ctx, 14, 120, 24);
        await tidur(2000);
      }
    },
  },
};

export const RUSAK = { kosong: 1, kilat: 1, lompat: 1, roll: 1, kartu: 1, tirai: 1, babak: 1, benda: 1, macet: 1 };
