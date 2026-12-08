#!/usr/bin/env bash
# Situs SvelteKit di ayam-pod, berdampingan dengan Next (ADR 0066). Dijalankan sebagai ubuntu; rahasia hanya lewat stdin.
#   pasang.sh env                      KUNCI=nilai dari stdin ke env (600); BANK_API_* diisi dari env Next bila belum ada
#   pasang.sh pasang <rilis>           bongkar masuk/<rilis>.tar.gz, alihkan kini, restart port 3211, cek; gagal = kembali ke rilis lama
#   pasang.sh uji siapkan|mulai|berhenti   named tunnel portofolio-uji ke uji.farrez.dev (latihan; tidak menyentuh tunnel produksi)
#   pasang.sh alih next|svelte uji|prod   arahkan hostname ke Next (3210) atau SvelteKit (3211); prod butuh IZIN_PROD=ya
#   pasang.sh status                   siapa yang melayani apa, dan sehat atau tidak
set -euo pipefail
umask 077
DIR="$HOME/portofolio-svelte"
NEXT_DIR="$HOME/portofolio-web"
ENVF="$HOME/.config/portofolio-svelte/env"
NEXT_ENV="$HOME/.config/portofolio-web/env"
UNIT="$HOME/.config/systemd/user"
CF="$HOME/.cloudflared"
PORT_NEXT=${PORT_NEXT:-3210}   # PORT_* hanya diganti saat menguji jalur gagal alih
PORT_SVELTE=${PORT_SVELTE:-3211}
UJI_HOST=uji.farrez.dev

baca_stdin() { tr -d '\r' | sed '1s/^\xEF\xBB\xBF//'; }

kode() { curl -s -o /dev/null -w '%{http_code}' -m 6 "$1" || true; }

sehat() { # sehat <port> <jalur> [detik]
  local k=""
  for _ in $(seq 1 "${3:-40}"); do
    k=$(kode "http://127.0.0.1:$1$2")
    [[ "$k" == 200 ]] && { echo "sehat: :$1$2 200"; return 0; }
    sleep 1
  done
  echo "port $1 tidak menjawab 200 di $2 (terakhir: ${k:-tanpa jawaban})" >&2
  return 1
}

# Siapa yang menjawab di alamat publik: jejak khas tiap kerangka di HTML.
siapa() { # siapa <host> -> next|svelte|?
  local h
  h=$(curl -s -m 10 "https://$1/id?_=$RANDOM$RANDOM" || true)
  if grep -q '_app/immutable' <<<"$h"; then echo svelte
  elif grep -q '_next/static' <<<"$h"; then echo next
  else echo '?'; fi
}

tunggu_tunnel() { # tunggu_tunnel <unit>
  for _ in $(seq 1 30); do
    n=$(journalctl --user -u "$1" --since "-40sec" --no-pager -o cat | grep -c "Registered tunnel connection" || true)
    [[ "$n" -ge 1 ]] && return 0
    sleep 1
  done
  echo "tunnel $1 belum tersambung" >&2
  return 1
}

# Peta target: berkas config, hostname yang dipindah, unit, dan host yang dipakai untuk memeriksa.
target() {
  case "$1" in
    prod) CFG="$CF/config.yml"; HOSTS="farrez.dev www.farrez.dev"; TUNIT=portofolio-cf; CEK=farrez.dev ;;
    uji)  CFG="$CF/uji.yml"; HOSTS="$UJI_HOST"; TUNIT=portofolio-uji-cf; CEK="$UJI_HOST" ;;
    *) echo "target: uji atau prod" >&2; exit 2 ;;
  esac
}

# Ganti port di baris service: tepat di bawah hostname yang dipilih, yang lain tidak disentuh.
ganti_port() { # ganti_port <berkas> "<hosts>" <port>
  awk -v hosts="$2" -v port="$3" '
    BEGIN { n = split(hosts, h, " "); for (i = 1; i <= n; i++) want[h[i]] = 1 }
    /^[[:space:]]*- hostname:/ { cur = $3; print; next }
    /^[[:space:]]*service:/ && (cur in want) { sub(/127\.0\.0\.1:[0-9]+/, "127.0.0.1:" port); cur = ""; print; next }
    /^[[:space:]]*service:/ { cur = "" }
    { print }
  ' "$1"
}

port_dari() { # port_dari <berkas> <host>
  awk -v host="$2" '/- hostname:/ { cur = $3 } /service:/ && cur == host { match($0, /127\.0\.0\.1:[0-9]+/); print substr($0, RSTART + 10, RLENGTH - 10); exit }' "$1"
}

# Dibaca sebagai pustaka oleh pasang.test.sh (fungsi ganti_port dan port_dari saja).
[[ "${PASANG_PUSTAKA:-}" == 1 ]] && return 0

case "${1:-}" in
  env)
    mkdir -p "$(dirname "$ENVF")"
    touch "$ENVF"; chmod 600 "$ENVF"
    baru=$(mktemp); trap 'rm -f "$baru"' EXIT
    baca_stdin > "$baru"
    while IFS= read -r baris; do
      [[ -z "$baris" ]] && continue
      [[ "$baris" =~ ^([A-Z_]+)=(.*)$ ]] || { echo "baris env tidak sah dilewati" >&2; continue; }
      k="${BASH_REMATCH[1]}"
      grep -v "^$k=" "$ENVF" > "$ENVF.tmp" || true
      printf '%s\n' "$baris" >> "$ENVF.tmp"; mv -f "$ENVF.tmp" "$ENVF"
      echo "diisi: $k (${#BASH_REMATCH[2]} karakter)"
    done < "$baru"
    # Situs dan API satu mesin; kunci proxy sama dengan yang dipakai Next (tidak dicetak).
    if ! grep -q '^BANK_API_ASAL=' "$ENVF"; then echo "BANK_API_ASAL=http://127.0.0.1:8787" >> "$ENVF"; echo "dibuat: BANK_API_ASAL (localhost)"; fi
    if ! grep -q '^BANK_API_KUNCI=' "$ENVF" && grep -q '^BANK_API_KUNCI=' "$NEXT_ENV"; then
      grep '^BANK_API_KUNCI=' "$NEXT_ENV" | head -n1 >> "$ENVF"; echo "dibuat: BANK_API_KUNCI (dari env Next)"
    fi
    chmod 600 "$ENVF"
    ;;
  pasang)
    rilis="${2:?nama rilis}"
    [[ "$rilis" =~ ^[A-Za-z0-9._-]+$ ]] || { echo "nama rilis tidak sah" >&2; exit 2; }
    [[ -x "$NEXT_DIR/node/bin/node" ]] || { echo "Node belum ada: jalankan 'portofolio-web/pasang.sh node' dulu" >&2; exit 1; }
    [[ -s "$ENVF" ]] || { echo "env belum ada: jalankan 'pasang.sh env' dulu" >&2; exit 1; }
    mkdir -p "$DIR/rilis" "$UNIT"
    if [[ ! -d "$DIR/rilis/$rilis" ]]; then
      mkdir -p "$DIR/rilis/$rilis.tmp"
      tar -xzf "$DIR/masuk/$rilis.tar.gz" -C "$DIR/rilis/$rilis.tmp"
      mv "$DIR/rilis/$rilis.tmp" "$DIR/rilis/$rilis"
    fi
    [[ -f "$DIR/rilis/$rilis/index.js" ]] || { echo "index.js tidak ada di rilis" >&2; exit 1; }
    if find "$DIR/rilis/$rilis" -name '.env*' | grep -q .; then echo "rilis memuat berkas .env, ditolak" >&2; exit 1; fi
    lama=$(readlink "$DIR/kini" 2>/dev/null || true)
    ln -sfn "rilis/$rilis" "$DIR/kini.baru" && mv -Tf "$DIR/kini.baru" "$DIR/kini"
    install -m 644 "$DIR/portofolio-svelte.service" "$UNIT/"
    systemctl --user daemon-reload
    systemctl --user enable portofolio-svelte.service >/dev/null
    systemctl --user restart portofolio-svelte.service
    if sehat "$PORT_SVELTE" /en && sehat "$PORT_SVELTE" /id 10; then
      echo "aktif: $rilis"
      ls -1t "$DIR/rilis" | tail -n +4 | while read -r r; do [[ "$r" == "$rilis" ]] || rm -rf "${DIR:?}/rilis/$r" "$DIR/masuk/$r.tar.gz"; done
      exit 0
    fi
    journalctl --user -u portofolio-svelte -n 30 --no-pager -o cat >&2
    if [[ -n "$lama" && "$lama" != "rilis/$rilis" ]]; then
      ln -sfn "$lama" "$DIR/kini.baru" && mv -Tf "$DIR/kini.baru" "$DIR/kini"
      systemctl --user restart portofolio-svelte.service
      sehat "$PORT_SVELTE" /en && echo "dikembalikan ke $lama" >&2
    fi
    exit 1
    ;;
  uji)
    case "${2:-}" in
      siapkan)
        [[ -s "$CF/cert.pem" ]] || { echo "belum login: cloudflared tunnel login" >&2; exit 1; }
        if ! /usr/local/bin/cloudflared tunnel list -o json | grep -q '"name": *"portofolio-uji"'; then
          /usr/local/bin/cloudflared tunnel create portofolio-uji
        fi
        id=$(/usr/local/bin/cloudflared tunnel list -o json | python3 -c 'import json,sys; print(next(t["id"] for t in json.load(sys.stdin) if t["name"]=="portofolio-uji"))')
        cat > "$CF/uji.yml" <<YML
# Named tunnel portofolio-uji (ADR 0066): hostname uji untuk latihan cut-over, terpisah dari tunnel produksi.
tunnel: $id
credentials-file: $CF/$id.json
no-autoupdate: true

ingress:
  - hostname: $UJI_HOST
    service: http://127.0.0.1:$PORT_SVELTE
  - service: http_status:404
YML
        chmod 600 "$CF/uji.yml"
        /usr/local/bin/cloudflared tunnel --config "$CF/uji.yml" ingress validate
        # Dengan --config uji.yml dan id tunnel: tanpa itu cloudflared membaca tunnel dari config.yml produksi dan
        # CNAME uji menunjuk ke tunnel produksi (terjadi 8 Des 2026, jawabannya 404 dari aturan tangkap-semua).
        /usr/local/bin/cloudflared tunnel --config "$CF/uji.yml" route dns --overwrite-dns "$id" "$UJI_HOST"
        install -m 644 "$DIR/portofolio-uji-cf.service" "$UNIT/"
        systemctl --user daemon-reload
        systemctl --user enable portofolio-uji-cf.service >/dev/null
        echo "siap: $UJI_HOST -> :$PORT_SVELTE (belum dijalankan; 'uji mulai')"
        ;;
      mulai) systemctl --user restart portofolio-uji-cf.service; tunggu_tunnel portofolio-uji-cf && echo "tunnel uji tersambung: https://$UJI_HOST" ;;
      berhenti) systemctl --user stop portofolio-uji-cf.service && echo "tunnel uji berhenti" ;;
      *) echo "uji siapkan|mulai|berhenti" >&2; exit 2 ;;
    esac
    ;;
  alih)
    siapa_mau="${2:?next atau svelte}"; target "${3:?uji atau prod}"
    case "$siapa_mau" in next) port=$PORT_NEXT ;; svelte) port=$PORT_SVELTE ;; *) echo "next atau svelte" >&2; exit 2 ;; esac
    if [[ "${3}" == prod && "${IZIN_PROD:-}" != ya ]]; then
      echo "menolak: memindahkan produksi butuh IZIN_PROD=ya (izin Farrez langsung)" >&2; exit 3
    fi
    [[ -f "$CFG" ]] || { echo "config $CFG tidak ada" >&2; exit 1; }
    sehat "$port" /id 10 || { echo "tujuan :$port tidak sehat, tidak ada yang dipindah" >&2; exit 1; }
    cp -f "$CFG" "$CFG.sebelum"
    ganti_port "$CFG" "$HOSTS" "$port" > "$CFG.baru"
    /usr/local/bin/cloudflared tunnel --config "$CFG.baru" ingress validate >/dev/null
    mv -f "$CFG.baru" "$CFG"
    systemctl --user restart "$TUNIT.service"
    if tunggu_tunnel "$TUNIT"; then
      for _ in $(seq 1 10); do [[ "$(siapa "$CEK")" == "$siapa_mau" ]] && { echo "ok: $HOSTS -> $siapa_mau (:$port)"; exit 0; }; sleep 2; done
    fi
    echo "gagal memindah ke $siapa_mau; config dikembalikan" >&2
    cp -f "$CFG.sebelum" "$CFG"; systemctl --user restart "$TUNIT.service"; tunggu_tunnel "$TUNIT" || true
    exit 1
    ;;
  status)
    for t in prod uji; do
      target "$t"
      if [[ -f "$CFG" ]]; then
        for h in $HOSTS; do echo "$t  $h -> :$(port_dari "$CFG" "$h")"; done
      else echo "$t  (belum ada)"; fi
    done
    echo "next    :$PORT_NEXT /id $(kode "http://127.0.0.1:$PORT_NEXT/id")   rilis $(readlink "$NEXT_DIR/kini" || echo -)"
    echo "svelte  :$PORT_SVELTE /id $(kode "http://127.0.0.1:$PORT_SVELTE/id")   rilis $(readlink "$DIR/kini" || echo -)"
    ;;
  *)
    sed -n "2,8p" "$0"; exit 2 ;;
esac
