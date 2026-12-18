#!/usr/bin/env bash
# Builds the whole website into site-dist/:
#   /      the landing page (landing/)
#   /app/  the real Kalyptra app (app/, built with base /app/)
# Vercel runs this (see vercel.json). Locally: bash scripts/build-site.sh
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
out="$root/site-dist"

(cd "$root/app" && npm ci --no-audit --no-fund && npm run build)

rm -rf "$out"
mkdir -p "$out"
cp -R "$root/landing/." "$out/"
cp -R "$root/app/dist" "$out/app"
echo "site-dist ready: $(find "$out" -type f | wc -l) files"
