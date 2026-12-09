#!/bin/sh
# Makes the preview of the extension in _site/ (tools/preview.php): by PHP, or by Docker where PHP is not
# installed. To see it: python3 -m http.server -d _site --bind 127.0.0.1, then http://127.0.0.1:8000/
# (without --bind, the server is open to the whole local network).
# Usage: sh tools/preview.sh
cd "$(dirname "$0")/.." || exit 1
if command -v php >/dev/null 2>&1; then
  exec php tools/preview.php
fi
if ! docker info >/dev/null 2>&1; then
  echo "preview: PHP is not installed, and Docker does not answer: start it first." >&2
  exit 1
fi
exec docker run --rm -u "$(id -u):$(id -g)" -v "$PWD":/app -w /app php:cli php tools/preview.php
