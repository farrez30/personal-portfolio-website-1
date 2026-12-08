#!/usr/bin/env bash
# Build situs SvelteKit di PC lalu pasang di ayam-pod, berdampingan dengan Next (ADR 0066). Dari Git Bash di akar repo:
#   deploy/web/kirim.sh [ref]     build ref (bawaan origin/master), kirim, pasang di port 3211, cek /en dan /id
#   deploy/web/kirim.sh --skrip   kirim skrip dan unit saja
#   deploy/web/kirim.sh --env     kirim env dari stdin (KUNCI=nilai) ke env server
# Build-nya hanya Node (vite build, sekitar 10 detik), tanpa Docker: keluarannya JavaScript murni yang bundel semua
# dependensi servernya, jadi server tidak perlu npm install. Yang dikirim bukan rahasia: situs ini tidak memuat env saat build.
set -euo pipefail
HOST=ayam-pod
AKAR=$(git rev-parse --show-toplevel)
SSH=(ssh -n -o BatchMode=yes -o ConnectTimeout=15 "$HOST")

kirim_skrip() {
  "${SSH[@]}" 'mkdir -p ~/portofolio-svelte/masuk'
  scp -q -o BatchMode=yes "$AKAR/deploy/web/pasang.sh" "$AKAR/deploy/web/portofolio-svelte.service" "$AKAR/deploy/web/portofolio-uji-cf.service" "$HOST:portofolio-svelte/"
  "${SSH[@]}" 'chmod 755 ~/portofolio-svelte/pasang.sh && sed -i "s/\r$//" ~/portofolio-svelte/pasang.sh ~/portofolio-svelte/*.service'
}

case "${1:-}" in
  --skrip) kirim_skrip; exit 0 ;;
  --env) kirim_skrip; ssh -o BatchMode=yes "$HOST" 'bash ~/portofolio-svelte/pasang.sh env'; exit 0 ;;
esac

REF=${1:-origin/master}
git fetch -q origin
SHA=$(git rev-parse --short=12 "$REF")
RILIS="$(date +%Y%m%d-%H%M)-$SHA"
KERJA=$(mktemp -d "${SITUS_KERJA:-/d/Temp}/web-XXXXXX")
SUMBER="$KERJA/sumber"
bersih() {
  git -C "$AKAR" worktree remove --force "$SUMBER" >/dev/null 2>&1 || true
  rm -rf "$KERJA"
}
trap bersih EXIT

git -C "$AKAR" worktree add -q --detach "$SUMBER" "$REF"
cd "$SUMBER/web"
CI=true npm ci --no-audit --no-fund --loglevel=error
ADAPTER=node npm run build > "$KERJA/build.log" 2>&1 || { tail -n 30 "$KERJA/build.log" >&2; exit 1; }
[[ -f build/index.js && -f build/handler.js && -d build/client/_app ]] || { echo "hasil build tidak lengkap" >&2; exit 1; }
if find build -name '.env*' | grep -q .; then echo "hasil build memuat .env" >&2; exit 1; fi

TARF="$KERJA/rilis.tar.gz"
tar -czf "$TARF" -C build .
echo "hasil build: $(du -h "$TARF" | cut -f1), rilis $RILIS"
cd "$AKAR"
kirim_skrip
scp -q -o BatchMode=yes "$TARF" "$HOST:portofolio-svelte/masuk/$RILIS.tar.gz"
"${SSH[@]}" "bash ~/portofolio-svelte/pasang.sh pasang $RILIS"
