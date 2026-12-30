#!/bin/bash
# codex.sh — has OpenAI Codex paint a picture (with your own signed-in account; it uses its allowance).
#
#   ./codex.sh NAME "what to paint" [picture.png ...]
#
# The result is out/codex/NAME.png, 2:3 upright; another shape: SHAPE="A square picture, 1:1." ./codex.sh ... Pictures given are shown to it as an example of the manner. Only give it pictures
# that may be used: your own, or old ones in the public domain. To use the result for a story, save it as pages/ID-painted.webp.
set -e
[ $# -ge 2 ] || { sed -n '2,8p' "$0" | cut -c3-; exit 1; }
here=$(cd "$(dirname "$0")" && pwd)
name=$1 scene=$2
[ ! -e "$here/out/codex/stop" ] || { echo "usage limit: stopped by the file out/codex/stop"; exit 1; }
shift 2
codex=$(command -v codex || ls -t "$HOME"/.vscode*/extensions/openai.chatgpt-*/bin/*/codex 2>/dev/null | head -1)
[ -n "$codex" ] || { echo "Codex is not installed."; exit 1; }
work="$here/out/codex/$name"
mkdir -p "$work"
pictures=()
for picture in "$@"; do
  cp "$picture" "$work/"
  pictures+=(-i "$(basename "$picture")")
done
# The season and the sky change from picture to picture, unless the scene names others.
around=("spring, pink almond blossom, deep lapis-blue sky" "summer, dark green plane trees, golden sky" "autumn, orange and yellow leaves, pale turquoise sky" "early morning, cypresses and red poppies, rose and gold sky" "bare violet hills, a few green willows, light blue sky" "evening, pomegranate trees, warm orange sky" "summer, white jasmine and tall cypresses, lapis-blue sky" "sand-coloured hills, small shrubs, bright gold sky")
season="Around it, unless the scene says otherwise: ${around[$(($(printf %s "$name" | cksum | cut -d' ' -f1) % ${#around[@]}))]}."
shape=${SHAPE:-A tall upright picture, portrait format 2:3, 1024 × 1536 pixels.}
{ echo "Call your built-in image_gen tool directly, once, in the highest quality. Its prompt is the whole text between the two lines of ====, word for word, with its first sentence about the shape. Wait for it in the same call (up to 300 seconds) and do not return or show the picture, only text('ok'): it is saved by itself. Read no skill and no file, run no command, copy nothing. Then answer only: done."
  echo "===="; echo "$shape $scene $season"; cat "$here/codex-manner.txt"; echo "===="; } > "$work/prompt.txt"
cd "$work"
# A small model is enough: it only hands the text to the painter. That halves what a picture takes of the allowance.
"$codex" exec --skip-git-repo-check --ephemeral --ignore-user-config --no-read-memories -m gpt-6-luna -c model_reasoning_effort=low -s read-only -C "$work" -o last.txt "${pictures[@]}" - < prompt.txt > log.txt 2>&1 || true
session=$(sed -n 's/^session id: //p' log.txt | head -1)
picture=$(ls -t "${CODEX_HOME:-$HOME/.codex}/generated_images/${session:-none}"/*.png 2>/dev/null | head -1)
[ -n "$picture" ] || { echo "No picture came back:"; tail -3 log.txt; exit 1; }
cp "$picture" "../$name.png"
echo "out/codex/$name.png"
