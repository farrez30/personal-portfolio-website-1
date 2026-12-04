# syntax=docker/dockerfile:1.7
# Build Next.js standalone untuk ayam-pod (ADR 0063). Dibangun di PC, bukan di VPS: build Next memakan dua inti
# penuh beberapa menit dan Hermes ikut tersendat. Hasilnya hanya berkas (--output type=local), tidak ada image.
# Env build (NEXT_PUBLIC_*, DATABASE_URI untuk prerender dari CMS) masuk lewat secret mount, jadi tidak tersimpan
# di layer mana pun. Jalankan lewat deploy/situs/kirim.sh.
FROM node:24.23.0-bookworm-slim AS bangun
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 SITUS_MANDIRI=1
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY . .
# .env* yang ikut tersalin ke standalone dihapus di langkah yang sama, sebelum layer ditulis.
RUN --mount=type=secret,id=env,target=/app/.env.production.local \
    npx next build \
 && find .next/standalone -maxdepth 2 -name '.env*' -delete \
 && cp -r public .next/standalone/ \
 && cp -r .next/static .next/standalone/.next/

FROM scratch
COPY --from=bangun /app/.next/standalone /
