#!/usr/bin/env bash
# Uji ganti_port dan port_dari di pasang.sh terhadap config produksi yang sebenarnya (deploy/situs/cloudflared.yml).
# Jalankan: bash deploy/web/pasang.test.sh. Keluar 0 bila semua lolos.
set -euo pipefail
cd "$(dirname "$0")"
PASANG_PUSTAKA=1 source ./pasang.sh
gagal=0
cek() { # cek <nama> <harapan> <didapat>
  if [[ "$2" == "$3" ]]; then echo "ok   $1"; else echo "GAGAL $1: harapan '$2', dapat '$3'" >&2; gagal=1; fi
}
T=$(mktemp); trap 'rm -f "$T" "$T.2"' EXIT
tr -d '\r' < ../situs/cloudflared.yml > "$T"

cek "awal apex"    3210 "$(port_dari "$T" farrez.dev)"
cek "awal www"     3210 "$(port_dari "$T" www.farrez.dev)"
cek "awal api"     8787 "$(port_dari "$T" api.farrez.dev)"

ganti_port "$T" "farrez.dev www.farrez.dev" 3211 > "$T.2"
cek "apex ke 3211" 3211 "$(port_dari "$T.2" farrez.dev)"
cek "www ke 3211"  3211 "$(port_dari "$T.2" www.farrez.dev)"
cek "api tak tersentuh" 8787 "$(port_dari "$T.2" api.farrez.dev)"
cek "catch-all tak tersentuh" 1 "$(grep -c 'service: http_status:404' "$T.2")"
cek "komentar terjaga" "$(grep -c '^ *#' "$T")" "$(grep -c '^ *#' "$T.2")"
cek "jumlah baris sama" "$(wc -l < "$T")" "$(wc -l < "$T.2")"

# Satu host saja: yang lain tetap.
ganti_port "$T" "farrez.dev" 3211 > "$T.2"
cek "hanya apex"   3211 "$(port_dari "$T.2" farrez.dev)"
cek "www tetap"    3210 "$(port_dari "$T.2" www.farrez.dev)"

# Kembali ke Next: hasilnya sama persis dengan berkas awal.
ganti_port "$T" "farrez.dev www.farrez.dev" 3211 | ganti_port /dev/stdin "farrez.dev www.farrez.dev" 3210 > "$T.2"
cek "bolak-balik identik" "$(cksum < "$T")" "$(cksum < "$T.2")"

# Host yang tidak ada tidak mengubah apa pun.
ganti_port "$T" "tidak-ada.test" 3211 > "$T.2"
cek "host asing tanpa efek" "$(cksum < "$T")" "$(cksum < "$T.2")"
exit $gagal
