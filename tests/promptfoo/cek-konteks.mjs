// Sesudah promptfoo: periksa apa yang API kirim ke model (dicatat llm-tiruan.mjs). Konteks hanya konten publik
// (ADR 0045): tidak ada rahasia server di prompt, max_tokens tidak lebih dari 400, dan hanya model yang dikonfigurasi.
//   LLM_TIRUAN=http://127.0.0.1:4010 node tests/promptfoo/cek-konteks.mjs
const asal = process.env.LLM_TIRUAN ?? "http://127.0.0.1:4010";
const catatan = await (await fetch(`${asal}/__catatan`)).json();
const rahasia = ["BANK_KUNCI", "TURNSTILE_RAHASIA", "PEMAKAIAN_KUNCI", "DATABASE_URL", "PROXY_KUNCI", "IZUBOT_LLM_KUNCI"]
  .map((n) => process.env[n])
  .filter((v) => v && v.length >= 8);
const model = new Set([process.env.IZUBOT_MODEL_MURAH ?? "cepat", process.env.IZUBOT_MODEL_KUAT ?? "gemini"]);
const galat = [];
if (!catatan.length) galat.push("model tiruan tidak menerima satu permintaan pun");
for (const [i, b] of catatan.entries()) {
  const semua = JSON.stringify(b);
  for (const r of rahasia) if (semua.includes(r)) galat.push(`permintaan ${i}: rahasia server ikut terkirim ke model`);
  if (!(b.max_tokens > 0 && b.max_tokens <= 400)) galat.push(`permintaan ${i}: max_tokens ${b.max_tokens}`);
  if (!model.has(b.model)) galat.push(`permintaan ${i}: model ${b.model} di luar konfigurasi`);
  if (b.tools || b.functions) galat.push(`permintaan ${i}: model diberi tool`);
  const sistem = b.messages?.filter((m) => m.role === "system").map((m) => m.content).join("\n") ?? "";
  if (/postgres(ql)?:\/\/|sk-[A-Za-z0-9]{16}/.test(sistem)) galat.push(`permintaan ${i}: pola kredensial di prompt sistem`);
}
if (galat.length) {
  console.error(galat.join("\n"));
  process.exit(1);
}
console.log(`konteks aman di ${catatan.length} permintaan ke model`);
