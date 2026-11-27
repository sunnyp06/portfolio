#!/usr/bin/env bash
# Rebuild src/animations/*.json from animations/*.jsx with EffectCraft's CLI
# (https://github.com/storytold/effectcraft; macOS builds on its releases page).
# The heading font has to be installed for the CLI to shape it: Montserrat, from Google Fonts.
set -euo pipefail
cd "$(dirname "$0")/.."
cli=${EFFECTCRAFT_CLI:-effectcraft-cli}
mkdir -p src/animations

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
