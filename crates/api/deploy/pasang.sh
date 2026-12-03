#!/usr/bin/env bash
# Dijalankan di ayam-pod sebagai ubuntu. Rahasia hanya masuk lewat stdin dan tidak pernah dicetak.
#   pasang.sh pasang            pasang ~/portofolio-api/baru/portofolio-api dan unit, mulai ulang, cek health
#   pasang.sh env               baca baris KUNCI=nilai dari stdin, gabung ke env (600); BANK_KUNCI dan PROXY_KUNCI dibuat bila belum ada
#   pasang.sh migrasi           baca URL role pemilik dari stdin, jalankan migrasi
#   pasang.sh kode-bank ...     jalankan `portofolio-api kode-bank ...` dengan env server (kode dari stdin)
#   pasang.sh alamat            alamat quick tunnel yang sedang aktif
set -euo pipefail
umask 077
DIR="$HOME/portofolio-api"
ENVF="$HOME/.config/portofolio-api/env"
BIN="$DIR/portofolio-api"
UNIT="$HOME/.config/systemd/user"

baca_stdin() { tr -d '\r' | sed '1s/^\xEF\xBB\xBF//'; }

case "${1:-}" in
  pasang)
    mkdir -p "$DIR" "$UNIT"
    install -m 755 "$DIR/baru/portofolio-api" "$BIN.baru"
    mv -f "$BIN.baru" "$BIN"
    install -m 644 "$DIR/baru/portofolio-api.service" "$DIR/baru/portofolio-tunnel.service" "$UNIT/"
    systemctl --user daemon-reload
    systemctl --user enable --now portofolio-api.service portofolio-tunnel.service >/dev/null
    systemctl --user restart portofolio-api.service
    for _ in $(seq 1 20); do
      if curl -fsS -m 3 http://127.0.0.1:8787/health; then echo; exit 0; fi
      sleep 1
    done
    echo "health tidak menjawab" >&2
    journalctl --user -u portofolio-api -n 20 --no-pager >&2
    exit 1
    ;;
  env)
    mkdir -p "$(dirname "$ENVF")"
    touch "$ENVF"; chmod 600 "$ENVF"
    baru=$(mktemp); trap 'rm -f "$baru"' EXIT
    baca_stdin > "$baru"
    while IFS= read -r baris; do
      [[ "$baris" =~ ^([A-Z_]+)=(.*)$ ]] || { echo "baris env tidak sah dilewati" >&2; continue; }
      k="${BASH_REMATCH[1]}"
      grep -v "^$k=" "$ENVF" > "$ENVF.tmp" || true
      printf '%s\n' "$baris" >> "$ENVF.tmp"
      mv -f "$ENVF.tmp" "$ENVF"
      echo "diisi: $k (${#BASH_REMATCH[2]} karakter)"
    done < "$baru"
    if ! grep -q '^BANK_KUNCI=' "$ENVF"; then
      echo "BANK_KUNCI=$(openssl rand -base64 32)" >> "$ENVF"
      echo "dibuat: BANK_KUNCI"
    fi
    if ! grep -q '^PROXY_KUNCI=' "$ENVF"; then
      echo "PROXY_KUNCI=$(openssl rand -hex 32)" >> "$ENVF"
      echo "dibuat: PROXY_KUNCI"
    fi
    chmod 600 "$ENVF"
    ;;
  migrasi)
    url=$(baca_stdin | head -n1)
    DATABASE_URL="$url" "$BIN" migrasi
    ;;
  kode-bank)
    shift
    # Tidak di-source: URL Postgres memuat & yang dibaca bash sebagai perintah latar.
    while IFS= read -r baris; do [[ "$baris" =~ ^([A-Z_]+)=(.*)$ ]] && export "${BASH_REMATCH[1]}=${BASH_REMATCH[2]}"; done < "$ENVF"
    baca_stdin | "$BIN" kode-bank "$@"
    ;;
  alamat)
    journalctl --user -u portofolio-tunnel --no-pager -n 200 -o cat \
      | grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' | tail -n1
    ;;
  *)
    sed -n '2,7p' "$0"; exit 2 ;;
esac
