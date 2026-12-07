#!/usr/bin/env bash
# Build situs di PC lalu pasang di ayam-pod (ADR 0063). Jalankan dari Git Bash di akar repo:
#   deploy/situs/kirim.sh [ref]        build ref (bawaan origin/master), kirim, pasang, cek
#   deploy/situs/kirim.sh --env        kirim DATABASE_URI dari Neon ke env server (tanpa dicetak)
# Butuh: Docker Desktop, neonctl yang sudah login, ssh alias ayam-pod, .env berisi NEXT_PUBLIC_* di checkout utama.
set -euo pipefail
NEON_PROYEK=winter-pond-19956072   # farrez-portfolio (us-east-1), satu-satunya role: neondb_owner
HOST=ayam-pod
AKAR=$(git rev-parse --show-toplevel)
ENV_PUBLIK=${ENV_PUBLIK:-$(git rev-parse --path-format=absolute --git-common-dir)/../.env}
SSH=(ssh -n -o BatchMode=yes -o ConnectTimeout=15 "$HOST")

url_db() { neonctl connection-string --project-id "$NEON_PROYEK" --database-name neondb --role-name neondb_owner --pooled 2>/dev/null; }

kirim_skrip() {
  "${SSH[@]}" 'mkdir -p ~/portofolio-web/masuk'
  scp -q -o BatchMode=yes "$AKAR/deploy/situs/pasang.sh" "$AKAR/deploy/situs/portofolio-web.service" "$AKAR/deploy/situs/portofolio-cf.service" "$AKAR/deploy/situs/cloudflared.yml" "$HOST:portofolio-web/"
  "${SSH[@]}" 'chmod 755 ~/portofolio-web/pasang.sh && sed -i "s/\r$//" ~/portofolio-web/pasang.sh ~/portofolio-web/*.service ~/portofolio-web/cloudflared.yml'
}

if [[ "${1:-}" == "--env" ]]; then
  kirim_skrip
  u=$(url_db); [[ "$u" == postgres* ]] || { echo "connection string Neon tidak didapat" >&2; exit 1; }
  printf 'DATABASE_URI=%s\n' "$u" | ssh -o BatchMode=yes "$HOST" 'bash ~/portofolio-web/pasang.sh env'
  unset u
  exit 0
fi

REF=${1:-origin/master}
git fetch -q origin
SHA=$(git rev-parse --short=12 "$REF")
RILIS="$(date +%Y%m%d-%H%M)-$SHA"
KERJA=$(mktemp -d "${SITUS_KERJA:-/d/Temp}/situs-XXXXXX")
SUMBER="$KERJA/sumber"
RAHASIA="$KERJA/env"
bersih() {
  rm -f "$RAHASIA"
  git -C "$AKAR" worktree remove --force "$SUMBER" >/dev/null 2>&1 || true
  rm -rf "$KERJA"
}
trap bersih EXIT

# Env build: NEXT_PUBLIC_* (nilainya ikut tertanam di bundel, sama seperti di Vercel), DATABASE_URI supaya halaman
# statis dirender dari CMS, PAYLOAD_SECRET sekali pakai (hanya syarat payload.config saat build, tidak tersimpan).
U=$(url_db); [[ "$U" == postgres* ]] || { echo "connection string Neon tidak didapat" >&2; exit 1; }
{ grep -E '^NEXT_PUBLIC_[A-Z_]+=' "$ENV_PUBLIK" | grep -v '^NEXT_PUBLIC_SITE_URL=' | tr -d '\r'
  printf 'NEXT_PUBLIC_SITE_URL=%s\n' "${SITUS_URL:-https://farrez.dev}"
  # kunci situs Turnstile Izubot memang publik; tanpa ini panel chat tidak bisa memverifikasi pengunjung
  [[ -n "${TURNSTILE_SITE_KEY:-}" ]] && printf 'NEXT_PUBLIC_TURNSTILE_SITE_KEY=%s\n' "$TURNSTILE_SITE_KEY"
  printf 'DATABASE_URI=%s\nPAYLOAD_SECRET=%s\n' "$U" "$(openssl rand -hex 32)"; } > "$RAHASIA"
echo "env build: $(grep -c '=' "$RAHASIA") baris"
grep -q '^NEXT_PUBLIC_TURNSTILE_SITE_KEY=.' "$RAHASIA" || { echo "NEXT_PUBLIC_TURNSTILE_SITE_KEY kosong: isi TURNSTILE_SITE_KEY" >&2; exit 1; }

# Cadangan saat PC tidak bisa build (disk penuh, Docker mati): sumber dikirim sebagai tar dan dibangun di
# ayam-pod dengan batas satu inti. Pemeriksaan .env dan sandi dijalankan pasang.sh di sana.
if [[ "${BANGUN_DI:-pc}" == server ]]; then
  kirim_skrip
  git -C "$AKAR" archive --format=tar "$REF" | ssh -o BatchMode=yes -o ConnectTimeout=15 "$HOST" "cat > ~/portofolio-web/masuk/$RILIS.src.tar"
  ssh -o BatchMode=yes "$HOST" "bash ~/portofolio-web/pasang.sh bangun $RILIS" < "$RAHASIA"
  rm -f "$RAHASIA"; unset U
  "${SSH[@]}" "bash ~/portofolio-web/pasang.sh node >/dev/null && bash ~/portofolio-web/pasang.sh pasang $RILIS"
  exit 0
fi

git -C "$AKAR" worktree add -q --detach "$SUMBER" "$REF"

# Keluaran langsung tar: standalone memuat symlink (.next/node_modules/pg-<hash>) yang tidak bisa dibuat
# di NTFS tanpa hak admin, jadi jangan dibongkar di Windows. Server Linux yang membongkarnya.
TARF="$KERJA/rilis.tar"
DOCKER_BUILDKIT=1 docker build -q -f "$SUMBER/deploy/situs/Dockerfile" \
  --secret "id=env,src=$(cygpath -m "$RAHASIA" 2>/dev/null || echo "$RAHASIA")" \
  --output "type=tar,dest=$(cygpath -m "$TARF" 2>/dev/null || echo "$TARF")" "$(cygpath -m "$SUMBER" 2>/dev/null || echo "$SUMBER")"
rm -f "$RAHASIA"

# Hasil build tidak boleh memuat .env atau sandi database.
DAFTAR=$(tar -tf "$TARF")
grep -qx '\(\./\)\?server\.js' <<<"$DAFTAR" || { echo "server.js tidak ada di hasil build" >&2; exit 1; }
if grep -qE '(^|/)\.env[^/]*$' <<<"$DAFTAR"; then echo "hasil build memuat .env" >&2; exit 1; fi
SANDI=${U#*://*:}; SANDI=${SANDI%%@*}
if tar -xOf "$TARF" | grep -aqFf <(printf '%s\n' "$SANDI"); then echo "sandi database ditemukan di hasil build" >&2; exit 1; fi
unset U SANDI
gzip -1 "$TARF"
echo "hasil build: $(du -h "$TARF.gz" | cut -f1) ($(wc -l <<<"$DAFTAR") entri), bersih dari .env dan sandi"
kirim_skrip
scp -q -o BatchMode=yes "$TARF.gz" "$HOST:portofolio-web/masuk/$RILIS.tar.gz"
"${SSH[@]}" "bash ~/portofolio-web/pasang.sh node >/dev/null && bash ~/portofolio-web/pasang.sh pasang $RILIS"
