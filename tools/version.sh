#!/bin/sh
# The version of the extension, written in three places that must agree: the header of quickdrawn.php, its
# constant QUICKDRAWN_VERSION, and the Stable tag of readme.txt.
# Usage: sh tools/version.sh          prints it; fails if the three places differ
#        sh tools/version.sh X.Y.Z    writes X.Y.Z in the three places
cd "$(dirname "$0")/../quickdrawn" || exit 1
# A version is X.Y.Z: the updates of the sites only read that form, in the tags of the releases.
expect_version() {
  echo "$1" | grep -qE '^[0-9]+\.[0-9]+\.[0-9]+$' || { echo "version: X.Y.Z expected, not $1" >&2; exit 1; }
}
if [ -n "$1" ]; then
  expect_version "$1"
  # Through a copy: sed -i is not written the same on macOS.
  sed -E "s/^( \* Version: +).*/\1$1/; s/(define\( 'QUICKDRAWN_VERSION', ')[^']*/\1$1/" quickdrawn.php > quickdrawn.php.new &&
    mv quickdrawn.php.new quickdrawn.php &&
    sed -E "s/^(Stable tag: ).*/\1$1/" readme.txt > readme.txt.new && mv readme.txt.new readme.txt || exit 1
  echo "version: $1 written; write its changes under == Changelog == in quickdrawn/readme.txt" >&2
fi
set -- $(sed -n -E "s/^ \* Version: +//p; s/^define\( 'QUICKDRAWN_VERSION', '([^']*)' \);/\1/p" quickdrawn.php) \
  $(sed -n -E 's/^Stable tag: //p' readme.txt)
if [ $# -ne 3 ] || [ "$1" != "$2" ] || [ "$2" != "$3" ]; then
  echo "version: not the same in the header, QUICKDRAWN_VERSION and the Stable tag: $*" >&2
  exit 1
fi
expect_version "$1"
echo "$1"
