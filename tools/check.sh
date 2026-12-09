#!/bin/sh
# Runs the checks of the extension: the syntax of each PHP file, the PHP tests, the making of the preview
# (tools/preview.php) and the tables of the guide, which must be up to date (tools/docs.php), under PHP 7.4
# (the oldest the extension accepts) and the latest PHP, by Docker; then, by Node, the syntax of
# tools/captures.mjs and the tests of blocks/view.js; those of the git hooks; and the same version in the
# three places where it is written (tools/version.sh). The CI of GitHub runs it too.
# Usage: sh tools/check.sh
cd "$(dirname "$0")/.." || exit 1
if ! docker info >/dev/null 2>&1; then
  echo "check: Docker does not answer: start it first." >&2
  exit 1
fi
failed=0
for image in php:7.4-cli php:cli; do
  echo "== $image"
  docker run --rm -v "$PWD":/app:ro -w /app "$image" sh -c '
    for file in $(find quickdrawn tests -name "*.php"); do php -l "$file" >/dev/null || exit 1; done
    php tests/validate.php && php tests/updates.php && php tools/preview.php /tmp/site >/dev/null && php tools/docs.php --check' || failed=1
done
echo "== JavaScript"
node --check tools/captures.mjs && node --test --test-reporter=dot tests/*.test.js || failed=1
echo "== git hooks"
result=$(sh tests/git-hooks.sh) || { echo "$result"; failed=1; }
echo "$result" | tail -1
echo "== version"
sh tools/version.sh || failed=1
exit $failed
