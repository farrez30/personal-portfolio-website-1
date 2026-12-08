#!/usr/bin/env bash
# Situs portofolio di ayam-pod (ADR 0063). Dijalankan sebagai ubuntu; rahasia hanya lewat stdin, tidak dicetak.
#   pasang.sh node                 pasang Node $NODE_VERSI ke ~/portofolio-web/node (checksum dari nodejs.org)
#   pasang.sh env                  baca KUNCI=nilai dari stdin, gabung ke env (600); PAYLOAD_SECRET dan kunci bank diisi bila belum ada
#   pasang.sh pasang <rilis>       bongkar ~/portofolio-web/masuk/<rilis>.tar.gz, alihkan kini, restart, cek; gagal = kembali ke rilis lama
#   pasang.sh bangun <rilis>       cadangan saat PC tidak bisa build: bangun masuk/<rilis>.src.tar di sini, env build dari
#                                  stdin, prioritas terendah, batas dua inti dan prioritas rendah; hasilnya masuk/<rilis>.tar.gz
#   pasang.sh tunnel               pasang config dan unit named tunnel farrez.dev, lalu tunggu tersambung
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
  bangun)
    rilis="${2:?nama rilis}"
    [[ "$rilis" =~ ^[A-Za-z0-9._-]+$ ]] || { echo "nama rilis tidak sah" >&2; exit 2; }
    src="$DIR/bangun/$rilis"
    rm -rf "$src"; mkdir -p "$src"
    trap 'rm -rf "$src"' EXIT
    tar -xf "$DIR/masuk/$rilis.src.tar" -C "$src"
    baca_stdin > "$src/.env.production.local"
    echo "env build: $(grep -c '=' "$src/.env.production.local") baris"
    # Hermes dan API berbagi dua inti ini, jadi build boleh memakai dua inti tetapi dengan prioritas terendah (Nice 19), karena satu inti membuat koneksi ke Neon habis waktu.
    systemd-run --user --wait --pipe --collect --quiet -p CPUQuota=190% -p Nice=19 -p MemoryMax=3500M \
      -p WorkingDirectory="$src" -E PATH="$DIR/node/bin:/usr/bin:/bin" -E NEXT_TELEMETRY_DISABLED=1 -E SITUS_MANDIRI=1 -E "NODE_OPTIONS=--dns-result-order=ipv4first --network-family-autoselection-attempt-timeout=2000" -E DB_POOL_MAX=3 \
      bash -c 'npm ci --no-audit --no-fund --loglevel=error && npx next build' > "$DIR/bangun/$rilis.log" 2>&1 \
      || { tail -n 40 "$DIR/bangun/$rilis.log" >&2; exit 1; }
    rm -f "$src/.env.production.local"
    s="$src/.next/standalone"
    find "$s" -maxdepth 2 -name '.env*' -delete
    cp -r "$src/public" "$s/"
    cp -r "$src/.next/static" "$s/.next/"
    [[ -f "$s/server.js" ]] || { echo "server.js tidak ada di hasil build" >&2; exit 1; }
    sandi=$(grep '^DATABASE_URI=' "$ENVF" | cut -d= -f2- | sed -E 's#^[a-z]+://[^:]+:([^@]+)@.*#\1#')
    if [[ -n "$sandi" ]] && grep -rqaF -- "$sandi" "$s"; then echo "sandi database ditemukan di hasil build" >&2; exit 1; fi
    unset sandi
    tar -czf "$DIR/masuk/$rilis.tar.gz" -C "$s" .
    rm -f "$DIR/masuk/$rilis.src.tar"
    echo "hasil build: $(du -h "$DIR/masuk/$rilis.tar.gz" | cut -f1), bersih dari .env dan sandi"
    ;;
  tunnel)
    # Named tunnel farrez.dev; kredensialnya dibuat sekali dengan "cloudflared tunnel create portofolio".
    [[ -s "$HOME/.cloudflared/cert.pem" ]] || { echo "belum login: cloudflared tunnel login" >&2; exit 1; }
    mkdir -p "$UNIT"
    install -m 600 "$DIR/cloudflared.yml" "$HOME/.cloudflared/config.yml"
    /usr/local/bin/cloudflared tunnel --config "$HOME/.cloudflared/config.yml" ingress validate
    install -m 644 "$DIR/portofolio-cf.service" "$UNIT/"
    systemctl --user daemon-reload
    systemctl --user enable portofolio-cf.service >/dev/null
    systemctl --user restart portofolio-cf.service
    for _ in $(seq 1 30); do
      n=$(journalctl --user -u portofolio-cf --since "-1min" --no-pager -o cat | grep -c "Registered tunnel connection" || true)
      [[ "$n" -ge 1 ]] && { echo "tunnel tersambung ($n koneksi)"; exit 0; }
      sleep 1
    done
    echo "tunnel belum tersambung" >&2; journalctl --user -u portofolio-cf -n 20 --no-pager -o cat >&2; exit 1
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
    sed -n "2,9p" "$0"; exit 2 ;;
esac
