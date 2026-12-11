# Shared by the hooks of this folder, which source it; git never runs it, as no hook has this name.
# The rules come from docs/contribuer.md: what is never published, and the form of commit messages.

HOOK=${0##*/}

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
# and no line names the tool that helped write the code.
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
  return 0
}
