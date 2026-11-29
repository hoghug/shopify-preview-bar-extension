#!/usr/bin/env bash
# Build a Chrome Web Store upload zip: dist/shopdev-helper-<version>.zip
set -euo pipefail
cd "$(dirname "$0")"

version=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' manifest.json)
out="dist/shopdev-helper-${version}.zip"

if [ -f "$out" ]; then
  echo "Error: $out already exists. Bump \"version\" in manifest.json before packaging." >&2
  exit 1
fi

mkdir -p dist
zip -r "$out" manifest.json background.js content.js page.js popup.html popup.js themes-frame.js icons -x '*.DS_Store'
echo "Created $out"
