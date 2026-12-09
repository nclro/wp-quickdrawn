#!/bin/sh
# Starts a WordPress to try the extension, at http://127.0.0.1:9400, logged in as admin, with two walls
# made from example/ (blueprint.json). Nothing is kept: each start is a new WordPress. Stop it with
# Ctrl+C. Needs Node.js. Usage: sh tools/playground.sh [other options of the Playground CLI, --php=7.4…]
# One worker: with several, a folder one of them moves (a wall that changes its id) is not moved for the
# others, which then fail to write in it.
cd "$(dirname "$0")/.." || exit 1
exec npx -y @wp-playground/cli@latest server --login --workers=1 \
  --mount="$PWD/quickdrawn:/wordpress/wp-content/plugins/quickdrawn" \
  --mount="$PWD/example:/quickdrawn-example" \
  --blueprint=blueprint.json "$@"
