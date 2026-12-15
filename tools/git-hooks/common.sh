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

TYPE='(feat|fix|refactor|docs|test|ci|chore)'
MAX_LENGTH=72

# Checks a commit message, given as text: its first line reads "type(partie): description"
# (Conventional Commits) in at most 72 characters, and no line names the tool that helped write the code.
check_message() {
  # The first line that is not empty.
  first_line=$(printf '%s\n' "$1" | sed -n '/./{p;q;}')
  case "$first_line" in
    # Messages that git writes itself.
    'Merge '* | 'Revert '* | 'fixup! '* | 'squash! '* | 'amend! '*) ;;
    *)
      if ! printf '%s\n' "$first_line" | grep -q -E "^$TYPE(\([^()[:space:]]+\))?!?: [^ ]"; then
        echo "$HOOK: the first line must read « type(partie): description »," >&2
        echo "  types: $TYPE, partie optional. It reads:" >&2
        echo "  $first_line" >&2
        return 1
      fi
      # Characters, not bytes: the continuation bytes of UTF-8 are not counted.
      length=$(($(printf '%s' "$first_line" | LC_ALL=C tr -d '\200-\277' | wc -c)))
      if [ "$length" -gt "$MAX_LENGTH" ]; then
        echo "$HOOK: the first line has $length characters, more than $MAX_LENGTH:" >&2
        echo "  $first_line" >&2
        return 1
      fi
      ;;
  esac
  # "Generated with" may follow symbols, as in "🤖 Generated with [Claude Code](...)", not words. By bytes
  # (LC_ALL=C): Git Bash on Windows gives the emoji as bytes its grep does not read as a character.
  if printf '%s\n' "$1" | LC_ALL=C grep -i -E '^co-authored-by:|^[^a-z]*generated with' >&2; then
    echo "$HOOK: no « Co-Authored-By » or « Generated with » line (above)." >&2
    return 1
  fi
  return 0
}
