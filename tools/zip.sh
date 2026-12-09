#!/bin/sh
# Makes quickdrawn.zip, the extension to install in WordPress (Plugins > Add New > Upload Plugin), from the
# folder quickdrawn/ as it is in the last commit: a change not committed is not in it.
# Usage: sh tools/zip.sh (quickdrawn.zip is made at the root of the repository)
cd "$(dirname "$0")/.." || exit 1
git archive --format=zip --prefix=quickdrawn/ -o quickdrawn.zip HEAD:quickdrawn && echo "zip: quickdrawn.zip made"
