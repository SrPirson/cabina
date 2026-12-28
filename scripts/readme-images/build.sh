#!/usr/bin/env bash
# Regenera las imágenes de los README (docs/images) de cabina y webeyes.
#   scripts/readme-images/build.sh [cabina|webeyes]     sin argumento, los dos
# Necesita claude, node 22+, google-chrome, ffmpeg, ImageMagick y, para webeyes, uv y su repo junto a este
# (o WEBEYES=/ruta). Si YouTube pide iniciar sesión: WEBEYES_COOKIES_BROWSER=chrome.
# Trabaja en $S, que guarda las fuentes y el vídeo de una vez para otra.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
export CABINA=$(cd "$HERE/../.." && pwd) S=${S:-${TMPDIR:-/tmp}/readme-images-$USER}
export WEBEYES=${WEBEYES:-$CABINA/../webeyes}
what=${1:-cabina webeyes}
for t in claude node google-chrome ffmpeg convert; do command -v $t >/dev/null || { echo "falta $t" >&2; exit 1; }; done
mkdir -p "$S/fonts" "$S/out"

G=https://raw.githubusercontent.com # fuentes libres (OFL): B612 y JetBrains Mono
for u in $G/google/fonts/main/ofl/b612/B612-{Regular,Bold}.ttf $G/JetBrains/JetBrainsMono/master/fonts/ttf/JetBrainsMono-{Regular,Bold}.ttf; do
  f=$S/fonts/${u##*/}; [ -s "$f" ] || { curl -fsSL "$u" -o "$f.part" && mv "$f.part" "$f"; }
done
# Lanza los generadores a la vez y falla si falla alguno.
all() { local p=() ok=0; for c in "$@"; do node $c & p+=($!); done; for i in "${p[@]}"; do wait "$i" || ok=1; done; return $ok; }
cd "$HERE"

if [[ $what == *cabina* ]]; then
  rm -rf "$S/plugin"; mkdir -p "$S/plugin/tests"
  cp -r "$CABINA"/{.claude-plugin,hooks,types,tsconfig.json} "$S/plugin/"
  v=$(node -p "require('$CABINA/.claude-plugin/plugin.json').version")
  sed "s/'VERSION'/'$v'/" record.tsx > "$S/plugin/tests/record.test.tsx"
  (cd "$S/plugin" && claude plugin test .) > "$S/rec.txt" 2>&1 || { grep -v '^@@' "$S/rec.txt" >&2; exit 1; }
  all "demo.mjs en" "demo.mjs es" stills.mjs
  o=$CABINA/docs/images
  for l in en es; do s=${l/en/}; s=${s:+-$s}
    cp "$S/out/hero-$l.png" "$o/hero$s.png"; cp "$S/out/anatomy-$l.png" "$o/pane-guide$s.png"
    cp "$S/out/compact-$l.png" "$o/compact$s.png"; cp "$S/out/demo-$l.gif" "$o/demo$s.gif"
  done
  cp "$S/out/themes.gif" "$o/"
fi

if [[ $what == *webeyes* ]]; then
  # La salida real de webeyes con el tráiler de Sintel (CC BY 3.0), con las dependencias que declara el propio plugin.
  { sed -n '/^# \/\/\/ script/,/^# \/\/\/$/p' "$WEBEYES/webeyes.py"; cat <<'PY'
import os, sys
sys.path.insert(0, os.environ["WEBEYES"])
from webeyes import watch_video
for section in ({}, {"start": 33, "end": 46, "frames": 8}, {"start": 12, "end": 20, "frames": 8}):
    r = watch_video("https://www.youtube.com/watch?v=HOfdboHvshg", **section)
    if len(r) == 1:
        sys.exit(r[0])
PY
  } > "$S/frames.py"
  WEBEYES_CACHE=$S/wecache PYTHONDONTWRITEBYTECODE=1 uv run --quiet --upgrade-package yt-dlp --script "$S/frames.py"
  all "webeyes.mjs en" "webeyes.mjs es"
  o=$WEBEYES/docs/images
  for l in en es; do s=${l/en/}; s=${s:+-$s}
    cp "$S/out/we-hero-$l.jpg" "$o/hero$s.jpg"; cp "$S/out/we-flow-$l.png" "$o/how-it-works$s.png"; cp "$S/out/we-demo-$l.gif" "$o/demo$s.gif"
  done
fi
echo "Listo. Míralas antes de subirlas: git status"
