#!/bin/bash
# codex.sh — has OpenAI Codex paint a picture or repair a page (with your own signed-in account; it uses its allowance).
#
#   ./codex.sh NAME "what to paint" [picture.png ...]
#
# The result is out/codex/NAME.png. Pictures given are shown to it: a page to repair, or an example of the manner. Only give it pictures
# that may be used: your own, or old ones in the public domain. To use the result for a story, save it as pages/ID-painted.webp.
set -e
[ $# -ge 2 ] || { sed -n '2,8p' "$0" | cut -c3-; exit 1; }
here=$(cd "$(dirname "$0")" && pwd)
name=$1 scene=$2
shift 2
codex=$(command -v codex || ls -t "$HOME"/.vscode*/extensions/openai.chatgpt-*/bin/*/codex 2>/dev/null | head -1)
[ -n "$codex" ] || { echo "Codex is not installed."; exit 1; }
work="$here/out/codex/$name"
mkdir -p "$work"
rm -f "$work/result.png"
pictures=()
for picture in "$@"; do
  cp "$picture" "$work/"
  pictures+=(-i "$(basename "$picture")")
done
{ echo "$scene"; echo; cat "$here/codex-manner.txt"; } > "$work/prompt.txt"
cd "$work"
"$codex" exec --skip-git-repo-check --ephemeral --ignore-user-config --no-read-memories -s workspace-write -C "$work" -o last.txt "${pictures[@]}" - < prompt.txt > log.txt 2>&1 || true
[ -f result.png ] || { echo "No picture came back:"; tail -3 log.txt; exit 1; }
mv result.png "../$name.png"
echo "out/codex/$name.png"
