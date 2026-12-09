#!/bin/sh
# Tries the hooks of tools/git-hooks/ in throwaway repositories: each case must be accepted, or refused
# for the reason expected. Run it after any change to the hooks: sh tests/git-hooks.sh
# The forbidden words of these tests are made up; the real list is never read.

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
printf '#!/bin/sh\nprintf "#3 fix\\n[doc] Test : editor\\n# Please enter the commit message\\n#\\n" > "$1"\n' > editor.sh
printf '#!/bin/sh\nsed "2s/^pick/squash/" "$1" > "$1.new" && mv "$1.new" "$1"\n' > squash.sh
chmod +x editor.sh squash.sh
NBSP=$(printf '\302\240')
NNBSP=$(printf '\342\200\257')
ROBOT=$(printf '\360\237\244\226')

git init -q -b main repo && cd repo || exit 1
mkdir tools _exemples && cp -r "$HOOKS" tools/git-hooks || exit 1
git config core.hooksPath tools/git-hooks
git config user.name test
git config user.email "$NOREPLY"
printf 'secretword\nzorglub\n' > _exemples/mots-interdits.txt
printf '_*/\n' > .gitignore
git add -A
accepts "first commit" commit -m "[outils] Test : start"

echo "pre-commit"
git config user.email test@example.org
echo a > a.txt
git add a.txt
refuses "private address in the configuration" GIT_AUTHOR_IDENT commit -m "[doc] Test : a"
git config user.email "$NOREPLY"
refuses "private --author" GIT_AUTHOR_IDENT commit --author="R <real@private.fr>" -m "[doc] Test : a"
refuses "private GIT_COMMITTER_EMAIL" GIT_COMMITTER_IDENT env GIT_COMMITTER_EMAIL=real@private.fr git commit -q -m "[doc] Test : a"
commit --no-verify --author="R <real@private.fr>" -m "[doc] Test : private author"
echo b > b.txt
git add b.txt
refuses "--amend of a commit with a private author" GIT_AUTHOR_IDENT commit --amend --no-edit
git reset -q --hard HEAD~1
echo "a secretword" > s.txt
git add s.txt
refuses "word in a staged file" "files to commit" commit -m "[doc] Test : s"
git rm -q --cached s.txt
refuses "word in an untracked file" "working files" commit --allow-empty -m "[doc] Test : s"
rm s.txt
echo x > "été-zorglub.txt"
refuses "word in an accented file name" "file names" commit --allow-empty -m "[doc] Test : name"
rm "été-zorglub.txt"
printf 'RIFF\000\000WEBP\000XMP secretword\000' > img.webp
git add img.webp
refuses "word in the metadata of a binary file" "files to commit" commit -m "[doc] Test : image"
git rm -q -f img.webp
printf 'foo(bar\nzorglub\n' > _exemples/mots-interdits.txt
refuses "malformed list" "search failed" commit --allow-empty -m "[doc] Test : list"
: > _exemples/mots-interdits.txt
refuses "empty list" "empty" commit --allow-empty -m "[doc] Test : empty"
printf 'secretword\n\nzorglub\n' > _exemples/mots-interdits.txt
refuses "list with an empty line" "empty line" commit --allow-empty -m "[doc] Test : empty line"
printf 'secretword|\nzorglub\n' > _exemples/mots-interdits.txt
refuses "list with a line that matches any text" "matches any text" commit --allow-empty -m "[doc] Test : any"
printf 'secretword\r\nzorglub\r\n' > _exemples/mots-interdits.txt
refuses "list with Windows line endings" "Windows line endings" commit --allow-empty -m "[doc] Test : CRLF"
printf 'secretword\nzorglub\n' > _exemples/mots-interdits.txt
git worktree add -q ../worktree
echo zorglub > ../worktree/w.txt
git -C ../worktree add w.txt
refuses "word in a linked worktree" "files to commit" git -C ../worktree commit -q -m "[doc] Test : worktree"
git worktree remove --force ../worktree

echo "commit-msg"
refuses "no nature" "first line must read" commit --allow-empty -m "Test without a nature"
refuses "unknown nature" "first line must read" commit --allow-empty -m "[bloc] Test : nature"
refuses "first line starting with #" "first line must read" commit --allow-empty -m "#3 fix" -m "[doc] Test : hash"
refuses "Co-Authored-By line" "Co-Authored-By" commit --allow-empty -m "[doc] Test : trace" -m "Co-Authored-By: X <x@y>"
refuses "Generated with line after an emoji" "Generated with" commit --allow-empty -m "[doc] Test : trace" -m "$ROBOT Generated with [Claude Code](https://claude.com/claude-code)"
accepts "« Generated with » quoted in a line" commit --allow-empty -m "[outils] commit-msg : refuse « Generated with »"
refuses "forbidden word in the message" "in the message" commit --allow-empty -m "[doc] Plan of Zorglub : added"
refuses "forbidden word on a « # » line given with -m" "in the message" commit --allow-empty -m "[doc] Test : hash" -m "# zorglub"
echo "Generated with something" > g.txt
git add g.txt
accepts "git commit -v, with « Generated with » in the diff" env GIT_EDITOR=true git commit -q -v -e -m "[doc] Test : verbose"
accepts "non-breaking space U+00A0 before the colon" commit --allow-empty -m "[doc] Test${NBSP}: non-breaking"
accepts "narrow non-breaking space U+202F before the colon" commit --allow-empty -m "[doc] Test${NNBSP}: narrow"
accepts "natures joined by +" commit --allow-empty -m "[données+admin] Test : joined"
accepts "message from the editor, after « #3 fix », with the comments of git" env GIT_EDITOR="$BASE/editor.sh" git commit -q --allow-empty
commit --allow-empty -m "[doc] Test : to squash"
accepts "rebase -i with a squash (comments of git first)" env GIT_SEQUENCE_EDITOR="$BASE/squash.sh" GIT_EDITOR=true git rebase -q -i HEAD~2
git switch -q -c branch
commit --allow-empty -m "[doc] Test : branch"
git switch -q main
accepts "merge (message written by git)" git merge -q --no-ff --no-edit branch

echo "pre-push"
git init -q --bare ../remote.git
git remote add origin ../remote.git
accepts "clean push" git push -q origin main
echo zorglub > z.txt
git add z.txt
commit --no-verify -m "[doc] Test : forced"
refuses "word in a commit made with --no-verify" "files of commit" git push -q origin main
git reset -q --hard HEAD~1
commit --allow-empty --no-verify --author="R <real@private.fr>" -m "[doc] Test : author"
refuses "private author" "not a GitHub noreply" git push -q origin main
git reset -q --hard HEAD~1
commit --allow-empty --no-verify -m "[doc] Test : trace" -m "Co-Authored-By: X <x@y>"
refuses "Co-Authored-By line" "Co-Authored-By" git push -q origin main
git reset -q --hard HEAD~1
git branch zorglub-test
refuses "forbidden word in a branch name" "branch or tag name" git push -q origin zorglub-test
git tag v0.1.0
accepts "clean tag" git push -q origin v0.1.0
commit --allow-empty -m "[doc] Test : next"
mv _exemples/mots-interdits.txt ../list.txt
accepts "no list: let through" git push -q origin main
grep -q "not found" out.txt || fail "no list: no warning"

echo "$passed passed, $failed failed"
[ "$failed" -eq 0 ]
