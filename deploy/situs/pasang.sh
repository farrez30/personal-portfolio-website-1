#!/usr/bin/env bash
# Situs portofolio di ayam-pod (ADR 0063). Dijalankan sebagai ubuntu; rahasia hanya lewat stdin, tidak dicetak.
#   pasang.sh node                 pasang Node $NODE_VERSI ke ~/portofolio-web/node (checksum dari nodejs.org)
#   pasang.sh env                  baca KUNCI=nilai dari stdin, gabung ke env (600); PAYLOAD_SECRET dan kunci bank diisi bila belum ada
#   pasang.sh pasang <rilis>       bongkar ~/portofolio-web/masuk/<rilis>.tar.gz, alihkan kini, restart, cek; gagal = kembali ke rilis lama
#   pasang.sh uji mulai|alamat|berhenti   quick tunnel sementara ke situs, untuk uji sebelum ada domain
set -euo pipefail
umask 077
NODE_VERSI=v24.23.0
DIR="$HOME/portofolio-web"
ENVF="$HOME/.config/portofolio-web/env"
API_ENV="$HOME/.config/portofolio-api/env"
UNIT="$HOME/.config/systemd/user"
PORT=3210

baca_stdin() { tr -d '\r' | sed '1s/^\xEF\xBB\xBF//'; }

sehat() {
  for _ in $(seq 1 40); do
    kode=$(curl -s -o /dev/null -w '%{http_code}' -m 5 "http://127.0.0.1:$PORT/id" || true)
    [[ "$kode" == 200 ]] && { echo "sehat: /id 200"; return 0; }
    sleep 1
  done
  echo "situs tidak menjawab 200 (terakhir: ${kode:-tanpa jawaban})" >&2
  journalctl --user -u portofolio-web -n 30 --no-pager -o cat >&2
  return 1
}

case "${1:-}" in
  node)
    mkdir -p "$DIR"
    tujuan="$DIR/node-$NODE_VERSI"
    if [[ ! -x "$tujuan/bin/node" ]]; then
      tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
      berkas="node-$NODE_VERSI-linux-x64.tar.xz"
      curl -fsSL -o "$tmp/$berkas" "https://nodejs.org/dist/$NODE_VERSI/$berkas"
      curl -fsSL -o "$tmp/SHASUMS256.txt" "https://nodejs.org/dist/$NODE_VERSI/SHASUMS256.txt"
      (cd "$tmp" && grep " $berkas\$" SHASUMS256.txt | sha256sum -c -)
      mkdir -p "$tujuan"
      tar -xJf "$tmp/$berkas" -C "$tujuan" --strip-components=1
    fi
    ln -sfn "node-$NODE_VERSI" "$DIR/node"
    "$DIR/node/bin/node" -v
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
    if ! grep -q '^PAYLOAD_SECRET=' "$ENVF"; then
      echo "PAYLOAD_SECRET=$(openssl rand -hex 32)" >> "$ENVF"
      echo "dibuat: PAYLOAD_SECRET"
    fi
    # Situs dan API satu mesin: penerus bank langsung ke localhost, kuncinya sama dengan PROXY_KUNCI API.
    if ! grep -q '^BANK_API_ASAL=' "$ENVF"; then
      echo "BANK_API_ASAL=http://127.0.0.1:8787" >> "$ENVF"
      echo "dibuat: BANK_API_ASAL (localhost)"
    fi
    if ! grep -q '^BANK_API_KUNCI=' "$ENVF" && grep -q '^PROXY_KUNCI=' "$API_ENV"; then
      echo "BANK_API_KUNCI=$(grep '^PROXY_KUNCI=' "$API_ENV" | head -n1 | cut -d= -f2-)" >> "$ENVF"
      echo "dibuat: BANK_API_KUNCI (dari PROXY_KUNCI API)"
    fi
    chmod 600 "$ENVF"
    ;;
  pasang)
    rilis="${2:?nama rilis}"
    [[ "$rilis" =~ ^[A-Za-z0-9._-]+$ ]] || { echo "nama rilis tidak sah" >&2; exit 2; }
    [[ -x "$DIR/node/bin/node" ]] || { echo "Node belum ada: jalankan 'pasang.sh node' dulu" >&2; exit 1; }
    [[ -s "$ENVF" ]] || { echo "env belum ada: jalankan 'pasang.sh env' dulu" >&2; exit 1; }
    mkdir -p "$DIR/rilis" "$UNIT"
    if [[ ! -d "$DIR/rilis/$rilis" ]]; then
      mkdir -p "$DIR/rilis/$rilis.tmp"
      tar -xzf "$DIR/masuk/$rilis.tar.gz" -C "$DIR/rilis/$rilis.tmp"
      mv "$DIR/rilis/$rilis.tmp" "$DIR/rilis/$rilis"
    fi
    if find "$DIR/rilis/$rilis" -maxdepth 2 -name '.env*' | grep -q .; then
      echo "rilis memuat berkas .env, ditolak" >&2; exit 1
    fi
    lama=$(readlink "$DIR/kini" 2>/dev/null || true)
    ln -sfn "rilis/$rilis" "$DIR/kini.baru" && mv -Tf "$DIR/kini.baru" "$DIR/kini"
    install -m 644 "$DIR/portofolio-web.service" "$UNIT/"
    systemctl --user daemon-reload
    systemctl --user enable portofolio-web.service >/dev/null
    systemctl --user restart portofolio-web.service
    if sehat; then
      echo "aktif: $rilis"
      # Simpan tiga rilis terakhir, buang sisanya dan arsip masuknya.
      ls -1t "$DIR/rilis" | tail -n +4 | while read -r r; do [[ "$r" == "$rilis" ]] || rm -rf "${DIR:?}/rilis/$r" "$DIR/masuk/$r.tar.gz"; done
      exit 0
    fi
    if [[ -n "$lama" && "$lama" != "rilis/$rilis" ]]; then
      ln -sfn "$lama" "$DIR/kini.baru" && mv -Tf "$DIR/kini.baru" "$DIR/kini"
      systemctl --user restart portofolio-web.service
      sehat && echo "dikembalikan ke $lama" >&2
    fi
    exit 1
    ;;
  uji)
    case "${2:-}" in
      mulai)
        systemctl --user stop portofolio-web-uji 2>/dev/null || true
        systemd-run --user --unit portofolio-web-uji -p MemoryMax=120M \
          /usr/local/bin/cloudflared tunnel --no-autoupdate --url "http://127.0.0.1:$PORT" >/dev/null
        for _ in $(seq 1 60); do
          a=$(journalctl --user -u portofolio-web-uji --no-pager -o cat | grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' | tail -n1)
          [[ -n "$a" ]] && { echo "$a"; exit 0; }
          sleep 1
        done
        echo "alamat tunnel belum muncul" >&2; exit 1
        ;;
      alamat)
        journalctl --user -u portofolio-web-uji --no-pager -o cat | grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' | tail -n1
        ;;
      berhenti) systemctl --user stop portofolio-web-uji && echo "tunnel uji berhenti" ;;
      *) echo "uji mulai|alamat|berhenti" >&2; exit 2 ;;
    esac
    ;;
  *)
    sed -n '2,6p' "$0"; exit 2 ;;
esac
