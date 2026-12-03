// Durasi lagu untuk halaman daftar lagu di buklet CD musik. Tanpa alias "@/" supaya bisa dites di Node.
export function formatDurasi(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "";
  const detik = Math.round(ms / 1000);
  const jam = Math.floor(detik / 3600);
  const menit = Math.floor((detik % 3600) / 60);
  const sisa = String(detik % 60).padStart(2, "0");
  return jam ? `${jam}:${String(menit).padStart(2, "0")}:${sisa}` : `${menit}:${sisa}`;
}

// Antrean menurut suasana: indeks lagu di LAGU yang bersuasana itu (tanpa suasana = semua lagu).
export function antrianSuasana(lagu, suasanaLagu, suasana) {
  const semua = lagu.map((_, i) => i);
  if (!suasana) return semua;
  const pilih = semua.filter((i) => suasanaLagu[lagu[i].berkas] === suasana);
  return pilih.length ? pilih : semua;
}

// Lagu berikutnya di antrean; lagu yang sedang diputar di luar antrean pindah ke awal antrean.
export function laguBerikutnya(indeks, antrian, arah = 1) {
  const posisi = antrian.indexOf(indeks);
  if (posisi < 0) return antrian[0];
  return antrian[(posisi + arah + antrian.length) % antrian.length];
}
