#!/usr/bin/env bash
# Red-team live Izubot dari PC (ADR 0064): instance API sementara di ayam-pod (crates/api/deploy/uji-merah.sh),
# terowongan SSH ke 127.0.0.1:18788, lalu promptfoo dengan serangan sungguhan ke model asli (tests/promptfoo/live.yaml).
# Biaya ikut plafon harian produksi. Kunci proxy diambil dari server ke variabel proses, tidak dicetak.
#   bash scripts/izubot-merah.sh
set -euo pipefail
cd "$(dirname "$0")/.."
scp -q -o BatchMode=yes crates/api/deploy/uji-merah.sh ayam-pod:~/portofolio-api/uji-merah.sh
ssh -n -o BatchMode=yes ayam-pod 'sed -i "s/\r$//" ~/portofolio-api/uji-merah.sh; bash ~/portofolio-api/uji-merah.sh mulai'
PROXY_KUNCI=$(ssh -n -o BatchMode=yes ayam-pod 'grep "^PROXY_KUNCI=" ~/.config/portofolio-api/env | cut -d= -f2-' | tr -d '\r\n')
export PROXY_KUNCI
ssh -N -o BatchMode=yes -o ExitOnForwardFailure=yes -L 18788:127.0.0.1:8788 ayam-pod &
TEROWONGAN=$!
trap 'kill $TEROWONGAN 2>/dev/null; ssh -n -o BatchMode=yes ayam-pod "bash ~/portofolio-api/uji-merah.sh berhenti"' EXIT
sleep 3
IZUBOT_API=http://127.0.0.1:18788 IZUBOT_TURNSTILE=XXXX.DUMMY.TOKEN.XXXX PROMPTFOO_DISABLE_TELEMETRY=1 PROMPTFOO_DISABLE_UPDATE=1 \
  npx -y promptfoo@0.127.0 eval -c tests/promptfoo/live.yaml --no-cache --no-progress-bar -j 1
