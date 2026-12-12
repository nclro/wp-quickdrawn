#!/bin/sh
# Tries the hooks of tools/git-hooks/ in throwaway repositories: each case must be accepted, or refused
# for the reason expected. Run it after any change to the hooks: sh tests/git-hooks.sh

HOOKS=$(cd "$(dirname "$0")/../tools/git-hooks" && pwd) || exit 1
BASE=$(mktemp -d) || exit 1
trap 'rm -rf "$BASE"' EXIT
cd "$BASE" || exit 1
# The settings of the person who runs the tests (signing, hooks, default branch) stay out.
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
NOREPLY=1+test@users.noreply.github.com
passed=0
failed=0

fail() {
  failed=$((failed + 1))
  echo "  FAILED $1"
  sed 's/^/    | /' out.txt
}

# accepts LABEL COMMAND...: the command must succeed.
accepts() {
  label=$1
  shift
  if "$@" >out.txt 2>&1; then passed=$((passed + 1)); echo "  ok     $label"; else fail "$label"; fi
}

# refuses LABEL REASON COMMAND...: the command must fail, and its output must contain REASON.
refuses() {
  label=$1
  reason=$2
  shift 2
  if "$@" >out.txt 2>&1; then
    fail "$label (accepted)"
  elif ! grep -q -e "$reason" out.txt; then
    fail "$label (refused, but not for « $reason »)"
  else
    passed=$((passed + 1))
    echo "  ok     $label"
  fi
}

commit() { git commit -q "$@"; }

# An editor that writes a message between comment lines, which git strips ("#3 fix" too), and one
# that turns the second commit of "git rebase -i" into a squash.
printf '#!/bin/sh\nprintf "#3 fix\\ndocs: test editor\\n# Please enter the commit message\\n#\\n" > "$1"\n' > editor.sh
printf '#!/bin/sh\nsed "2s/^pick/squash/" "$1" > "$1.new" && mv "$1.new" "$1"\n' > squash.sh
chmod +x editor.sh squash.sh
# 65 characters: with "docs: ", 71; one more character makes 72.
LONG_DESCRIPTION=$(printf '%065d' 0)
ROBOT=$(printf '\360\237\244\226')

git init -q -b main repo && cd repo || exit 1
mkdir tools && cp -r "$HOOKS" tools/git-hooks || exit 1
git config core.hooksPath tools/git-hooks
git config user.name test
git config user.email "$NOREPLY"
git add -A
accepts "first commit" commit -m "chore: test start"

echo "pre-commit"
git config user.email test@example.org
echo a > a.txt
git add a.txt
refuses "private address in the configuration" GIT_AUTHOR_IDENT commit -m "docs: test a"
git config user.email "$NOREPLY"
refuses "private --author" GIT_AUTHOR_IDENT commit --author="R <real@private.fr>" -m "docs: test a"
refuses "private GIT_COMMITTER_EMAIL" GIT_COMMITTER_IDENT env GIT_COMMITTER_EMAIL=real@private.fr git commit -q -m "docs: test a"
commit --no-verify --author="R <real@private.fr>" -m "docs: test private author"
echo b > b.txt
git add b.txt
refuses "--amend of a commit with a private author" GIT_AUTHOR_IDENT commit --amend --no-edit
git reset -q --hard HEAD~1

echo "commit-msg"
refuses "no type" "first line must read" commit --allow-empty -m "Test without a type"
refuses "unknown type" "first line must read" commit --allow-empty -m "feature: test type"
refuses "old form with a nature" "first line must read" commit --allow-empty -m "[doc] Test : nature"
refuses "space before the colon" "first line must read" commit --allow-empty -m "docs : test space"
refuses "partie with a space" "first line must read" commit --allow-empty -m "docs(deux mots): test partie"
refuses "first line starting with #" "first line must read" commit --allow-empty -m "#3 fix" -m "docs: test hash"
refuses "first line of 73 characters" "more than 72" commit --allow-empty -m "docs: $LONG_DESCRIPTION$(printf '\303\251')x"
refuses "Co-Authored-By line" "Co-Authored-By" commit --allow-empty -m "docs: test trace" -m "Co-Authored-By: X <x@y>"
refuses "Generated with line after an emoji" "Generated with" commit --allow-empty -m "docs: test trace" -m "$ROBOT Generated with [Claude Code](https://claude.com/claude-code)"
accepts "« Generated with » quoted in a line" commit --allow-empty -m "chore(crochets): refuser « Generated with »"
echo "Generated with something" > g.txt
git add g.txt
accepts "git commit -v, with « Generated with » in the diff" env GIT_EDITOR=true git commit -q -v -e -m "docs: test verbose"
accepts "partie with accents, and ! for a breaking change" commit --allow-empty -m "feat(aperçu)!: test partie"
accepts "first line of 72 characters, accents counted once" commit --allow-empty -m "docs: $LONG_DESCRIPTION$(printf '\303\251')"
accepts "message from the editor, after « #3 fix », with the comments of git" env GIT_EDITOR="$BASE/editor.sh" git commit -q --allow-empty
commit --allow-empty -m "docs: test to squash"
accepts "rebase -i with a squash (comments of git first)" env GIT_SEQUENCE_EDITOR="$BASE/squash.sh" GIT_EDITOR=true git rebase -q -i HEAD~2
git switch -q -c branch
commit --allow-empty -m "docs: test branch"
git switch -q main
accepts "merge (message written by git)" git merge -q --no-ff --no-edit branch

echo "pre-push"
git init -q --bare ../remote.git
git remote add origin ../remote.git
accepts "clean push" git push -q origin main
commit --allow-empty --no-verify --author="R <real@private.fr>" -m "docs: test author"
refuses "private author" "not a GitHub noreply" git push -q origin main
git reset -q --hard HEAD~1
commit --allow-empty --no-verify -m "docs: test trace" -m "Co-Authored-By: X <x@y>"
refuses "Co-Authored-By line" "Co-Authored-By" git push -q origin main
git reset -q --hard HEAD~1
git tag v0.1.0
accepts "clean tag" git push -q origin v0.1.0

echo "$passed passed, $failed failed"
[ "$failed" -eq 0 ]
