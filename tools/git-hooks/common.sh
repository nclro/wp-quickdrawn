# Shared by the hooks of this folder, which source it; git never runs it, as no hook has this name.
# The rules come from docs/contribuer.md: what is never published, and the form of commit messages.

HOOK=${0##*/}

# The list of forbidden words, one extended regular expression per line, stays out of git. It is
# looked for in the main working tree, so that a linked one (git worktree add) uses it too.
FORBIDDEN="$(git rev-parse --path-format=absolute --git-common-dir)/../_exemples/mots-interdits.txt"

# Without the list, the hooks say so and let everything through (they test [ -f "$FORBIDDEN" ]), so
# that the repository stays usable by someone who does not have it. A broken list stops everything:
# a line that finds something in an empty line would find it everywhere (an empty line, ".*",
# "word|"), and Windows line endings would make every line find nothing.
if [ ! -f "$FORBIDDEN" ]; then
  echo "$HOOK: $FORBIDDEN not found, forbidden words not checked." >&2
elif ! grep -q . "$FORBIDDEN" || printf '\n' | grep -q -i -E -f "$FORBIDDEN" 2>/dev/null; then
  echo "$HOOK: $FORBIDDEN is empty, or has a line that matches any text (an empty line, .*, word|)." >&2
  exit 1
elif grep -q "$(printf '\r')" "$FORBIDDEN"; then
  echo "$HOOK: $FORBIDDEN has Windows line endings, which would match nothing." >&2
  exit 1
fi

# found_nothing STATUS WHERE: tells, from the status of a search in WHERE, whether it found nothing
# (1). A match (0) or a failure (2 or 128, for instance a malformed expression in the list) must
# block, never let through.
found_nothing() {
  case "$1" in
    1) return 0 ;;
    0) echo "$HOOK: forbidden words in $2 (above)." >&2 ;;
    *) echo "$HOOK: the search failed (status $1) in $2: check the expressions of $FORBIDDEN." >&2 ;;
  esac
  return 1
}

# Tells whether an address is the one GitHub gives to keep the real one private.
is_noreply() {
  case "$1" in
    *@users.noreply.github.com) return 0 ;;
    *) return 1 ;;
  esac
}

NATURE='(données|admin|affichage|doc|tests|outils)'
# Before the colon, a plain or non-breaking space (U+00A0, U+202F, written as UTF-8 bytes), as
# French keyboards type it.
SPACE="( |$(printf '\302\240')|$(printf '\342\200\257'))"

# Checks a commit message, given as text: its first line reads "[nature] Partie : ce qui change",
# no line names the tool that helped write the code, and no forbidden word is in it.
check_message() {
  # The first line that is not empty.
  first_line=$(printf '%s\n' "$1" | sed -n '/./{p;q;}')
  case "$first_line" in
    # Messages that git writes itself.
    'Merge '* | 'Revert '* | 'fixup! '* | 'squash! '* | 'amend! '*) ;;
    *)
      if ! printf '%s\n' "$first_line" | grep -q -E "^\[$NATURE(\+$NATURE)*\] [^ ].*$SPACE: [^ ]"; then
        echo "$HOOK: the first line must read « [nature] Partie : ce qui change »," >&2
        echo "  natures: $NATURE, joined by +. It reads:" >&2
        echo "  $first_line" >&2
        return 1
      fi
      ;;
  esac
  # "Generated with" may follow symbols, as in "🤖 Generated with [Claude Code](...)", not words.
  if printf '%s\n' "$1" | grep -i -E '^co-authored-by:|^[^a-z]*generated with' >&2; then
    echo "$HOOK: no « Co-Authored-By » or « Generated with » line (above)." >&2
    return 1
  fi
  if [ -f "$FORBIDDEN" ]; then
    printf '%s\n' "$1" | grep -n -i -E -f "$FORBIDDEN" >&2
    found_nothing $? "the message" || return 1
  fi
  return 0
}
