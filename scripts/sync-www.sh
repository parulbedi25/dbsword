#!/usr/bin/env bash
# Copy web app source (repo root) into www/ for Capacitor, then sync Android.
set -e
cd "$(dirname "$0")/.."
mkdir -p www/css www/js www/assets www/vendor/sqljs
cp index.html manifest.json sw.js www/
cp css/style.css www/css/
cp js/db.js js/editor.js js/app.js www/js/
cp assets/icon.svg www/assets/
cp vendor/sqljs/* www/vendor/sqljs/
echo "www/ synced from repo root."
if [ -d android ]; then npx cap sync android; fi
