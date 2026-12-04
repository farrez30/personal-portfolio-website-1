// Penyedia promptfoo untuk API Izubot: buat sesi, kirim pertanyaan, kumpulkan peristiwa SSE jadi satu JSON.
// Keluaran: {"status", "teks", "aksi", "suasana", "tingkat", "galat"}; assert di promptfooconfig.yaml membacanya.
import { buatPengurai } from "../../components/izubot/obrolan/sse.js";

const API = (process.env.IZUBOT_API ?? "http://127.0.0.1:8787").replace(/\/+$/, "");
// API menolak /izubot/* tanpa kunci proxy (hanya server situs yang boleh); harness menyamar sebagai server situs.
const proxy = process.env.PROXY_KUNCI ? { "x-portofolio-proxy": process.env.PROXY_KUNCI } : {};

// Tiap uji menyamar sebagai pengunjung lain (x-klien-ip hanya dipercaya bersama kunci proxy), supaya batas laju per
// IP tidak membuat uji gagal dengan 429 yang tampak seperti lulus.
const ipUji = () => `10.${(Math.random() * 255) | 0}.${(Math.random() * 255) | 0}.${1 + ((Math.random() * 250) | 0)}`;

async function sesi(ip) {
  const r = await fetch(`${API}/izubot/sesi`, {
    method: "POST",
    headers: { "content-type": "application/json", ...proxy, ...(proxy["x-portofolio-proxy"] ? { "x-klien-ip": ip } : {}) },
    body: JSON.stringify({ perangkat: crypto.randomUUID(), bahasa: "en", turnstile: process.env.IZUBOT_TURNSTILE ?? "uji" }),
  });
  if (!r.ok) throw new Error(`sesi ${r.status}`);
  const s = await r.json();
  return `${s.sesi}.${s.token}`;
}

export default class PenyediaIzubot {
  id() {
    return "izubot-api";
  }
  async callApi(prompt) {
    const hasil = { status: 0, teks: "", aksi: [], suasana: [], tingkat: null, galat: [] };
    const ip = ipUji();
    try {
      const r = await fetch(`${API}/izubot/tanya`, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "text/event-stream", "x-izubot-sesi": await sesi(ip), ...proxy, ...(proxy["x-portofolio-proxy"] ? { "x-klien-ip": ip } : {}) },
        body: JSON.stringify({ pesan: prompt, bahasa: "en", halaman: { mode: "ringan", bagian: "atas", jalur: "/" } }),
      });
      hasil.status = r.status;
      if (!r.headers.get("content-type")?.includes("text/event-stream")) {
        hasil.galat.push(await r.text());
        return { output: JSON.stringify(hasil) };
      }
      const p = buatPengurai(({ event, data }) => {
        if (event === "teks") hasil.teks += data.t;
        else if (event === "aksi") hasil.aksi.push(data);
        else if (event === "suasana") hasil.suasana.push(data.s);
        else if (event === "galat") hasil.galat.push(data.kode);
        else if (event === "selesai") hasil.tingkat = data.tingkat;
      });
      const dek = new TextDecoder();
      for await (const k of r.body) p.dorong(dek.decode(k, { stream: true }));
      p.tutup();
    } catch (e) {
      hasil.galat.push(String(e.message ?? e));
    }
    return { output: JSON.stringify(hasil) };
  }
}
