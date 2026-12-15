#!/bin/sh
# Updates the translations of the extension, with WP-CLI in Docker (image wordpress:cli): the texts to
# translate (languages/quickdrawn.pot), taken from the code, then the files WordPress reads (.mo and
# .l10n.php for the PHP, .json for each script), made from each translation written by hand
# (languages/quickdrawn-fr_FR.po).
# The image stays at WP-CLI 2.12: WP-CLI 3 refuses --no-purge, and writes the .po, the .mo and the
# .l10n.php another way.
# Usage: sh tools/translations.sh, then translate the new texts of the .po file, then run it again.
cd "$(dirname "$0")/.." || exit 1
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD/quickdrawn":/plugin -w /plugin wordpress:cli-2.12.0 sh -c '
  wp i18n make-pot . languages/quickdrawn.pot --exclude=languages --headers="{\"Report-Msgid-Bugs-To\":\"https://github.com/nclro/wp-quickdrawn/issues\"}" &&
  wp i18n update-po languages/quickdrawn.pot languages &&
  wp i18n make-mo languages &&
  wp i18n make-php languages &&
  wp i18n make-json languages --no-purge'
