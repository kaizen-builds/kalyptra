#!/usr/bin/env bash
# Builds the whole website into site-dist/:
#   /      the landing page (landing/)
#   /app/  the real Lattice app (app/, built with base /app/)
# Vercel runs this (see vercel.json). Locally: bash scripts/build-site.sh
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
out="$root/site-dist"

(cd "$root/app" && npm ci --no-audit --no-fund && npm run build)

rm -rf "$out"
mkdir -p "$out"
cp -R "$root/landing/." "$out/"
cp -R "$root/app/dist" "$out/app"
build_id="${VITE_BUILD_ID:-${VERCEL_GIT_COMMIT_SHA:-${GITHUB_SHA:-local}}}"
# Landing is static: stamp the same build id the app bundle carries.
sed -i "s/__BUILD_ID__/${build_id:0:12}/g" "$out/index.html" "$out/judge/index.html" "$out/demo/index.html"
echo "site-dist ready: $(find "$out" -type f | wc -l) files"
