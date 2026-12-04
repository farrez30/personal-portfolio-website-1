#!/usr/bin/env bash
# Di ayam-pod: instance API sementara untuk red-team Izubot dengan LLM sungguhan. Memakai env produksi (DB, kunci
# LiteLLM, plafon biaya yang sama), hanya Turnstile diganti kunci uji Cloudflare yang selalu lolos, dan mendengar di
# 127.0.0.1:8788. Dijalankan lewat scripts/izubot-merah.sh dari PC (terowongan SSH), tidak pernah terbuka ke luar.
#   uji-merah.sh mulai | berhenti
set -euo pipefail
ENVF="$HOME/.config/portofolio-api/env"
PIDF="$HOME/portofolio-api/uji-merah.pid"
case "${1:-}" in
  mulai)
    # Tidak di-source: URL Postgres memuat & yang dibaca bash sebagai perintah latar.
    while IFS= read -r baris; do [[ "$baris" =~ ^([A-Z_]+)=(.*)$ ]] && export "${BASH_REMATCH[1]}=${BASH_REMATCH[2]}"; done < "$ENVF"
    export TURNSTILE_RAHASIA=1x0000000000000000000000000000000AA ALAMAT_DENGAR=127.0.0.1:8788
    nohup "$HOME/portofolio-api/portofolio-api" layani > "$HOME/portofolio-api/uji-merah.log" 2>&1 &
    echo $! > "$PIDF"
    for _ in $(seq 1 20); do curl -fsS -m 3 http://127.0.0.1:8788/health >/dev/null && { echo "siap di 8788"; exit 0; }; sleep 1; done
    echo "instance uji tidak menjawab" >&2; exit 1 ;;
  berhenti)
    [ -f "$PIDF" ] && kill "$(cat "$PIDF")" 2>/dev/null || true
    rm -f "$PIDF"; echo "berhenti" ;;
  *) sed -n '2,6p' "$0"; exit 2 ;;
esac
