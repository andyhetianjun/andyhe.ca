#!/bin/sh
# Builds dist/ for Cloudflare Pages. The site is plain files, so building is just copying
# them; the Functions in functions/ are picked up by Cloudflare on their own.
set -e
cd "$(dirname "$0")"
rm -rf dist
mkdir -p dist
for f in index.html Andy_He_Resume.pdf projects.js exercise.js muscles.js wrapped.js style.css photos.js album.js workout.js live.js home.js favicon.svg webring.svg; do cp "$f" dist/; done
cp -R assets photos exercise lifting projects dist/
python3 scripts/version_assets.py dist
echo "Built dist/"
