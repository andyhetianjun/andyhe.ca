#!/bin/sh
# Builds dist/ for Cloudflare Pages.
# While the site is being tested: andyhe.ca shows the "I'm working on it!" page,
# and the real site lives at andyhe.ca/testing behind the test password.
set -e
cd "$(dirname "$0")"
rm -rf dist
mkdir -p dist/testing
cp coming-soon/index.html dist/index.html
cp favicon.svg dist/
for f in index.html Andy_He_Resume.pdf projects.js exercise.js muscles.js wrapped.js style.css photos.js album.js workout.js live.js home.js favicon.svg; do cp "$f" dist/testing/; done
cp -R assets photos exercise lifting projects dist/testing/
echo "Built dist/"
