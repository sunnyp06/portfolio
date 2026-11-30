#!/usr/bin/env bash
# Rebuild src/animations/*.json from animations/*.jsx with EffectCraft's CLI
# (https://github.com/storytold/effectcraft; macOS builds on its releases page).
set -euo pipefail
cd "$(dirname "$0")/.."
cli=${EFFECTCRAFT_CLI:-effectcraft-cli}
mkdir -p src/animations

# The CLI shapes text with installed fonts and silently falls back without them, so install
# the heading's from Google Fonts when it's missing. font FAMILY URL FILE
font() {
  has() { "$cli" exec text.fonts --params "{\"query\":\"$1\",\"rescan\":true}" --empty --json | grep -q "\"family\":\"$1\""; }
  has "$1" && return
  local dir=~/.local/share/fonts
  [[ $(uname) == Darwin ]] && dir=~/Library/Fonts
  mkdir -p "$dir"
  curl -fsSL -o "$dir/$3" "$2"
  has "$1" || { echo "build.sh: installed $3 into $dir but EffectCraft doesn't see $1" >&2; exit 1; }
  echo "installed $1 into $dir"
}
font Montserrat 'https://github.com/google/fonts/raw/main/ofl/montserrat/Montserrat%5Bwght%5D.ttf' 'Montserrat[wght].ttf'

# build NAME: animations/NAME.jsx -> src/animations/NAME.json. Each comp is "Intro"
# with a gradient-stroked "swoosh" layer under "Sunny".
build() {
  local proj="animations/$1.ecproj"
  "$cli" script "animations/$1.jsx" --empty --save-as "$proj"
  # Scripting can't set gradient colours (as in After Effects); the CLI can. The theme's #430089 -> #82ffa1.
  "$cli" set Intro swoosh contents/group/contents/gstroke/colors \
    '{"t":"Gradient","v":{"colors":[[0,[0.2627,0,0.5373,1]],[1,[0.5098,1,0.6314,1]]],"opacities":[[0,1],[1,1]]}}' \
    --project "$proj" --save >/dev/null
  "$cli" exec file.exportLottie --project "$proj" --json \
    --params "{\"comp\":\"Intro\",\"path\":\"src/animations/$1.json\",\"textAsShapes\":true}"
}

build intro         # the original: letters rise, swoosh draws
build intro-liquid  # strokes, a ring and bars sweep through; dots drop and burst into the letters
build intro-liquid-after  # after the intro: idle loop, per-letter pokes, party and scroll segments, by comp marker

# The page plays both liquid animations from one dotLottie, with heading.state.mjs as its state machine.
node animations/package-lottie.mjs
