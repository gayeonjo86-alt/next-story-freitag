#!/usr/bin/env bash
# Downloads every file the page references that is not in the repository yet:
# the original showcase.css / showcase.js and images from the previous hosts,
# and the hero material photos from Unsplash (Unsplash License).
set -euo pipefail
cd "$(dirname "$0")/.."

NETLIFY="https://next-story-freitag.netlify.app"
ORIGINAL="https://next-story-freitag-showcase.gayeonjo86.chatgpt.site"

declare -A UNSPLASH=(
  [01]=1772516912379-caa274672aa8 [02]=1761064040010-17193d2bf287
  [03]=1706288457096-2e9b24eb2823 [04]=1637750586228-179a1a7aef84
  [05]=1783700697522-fb6c760dae82 [06]=1737527974527-ccc57e97cda5
  [07]=1614535683569-129faaa108f7 [08]=1603484477859-abe6a73f9366
  [09]=1796411013958-603b8dc8c547 [10]=1575722290270-626b0208df99
)

get() { # url dest
  curl -fsSL --retry 3 -o "$2.part" "$1" && mv "$2.part" "$2"
}

for f in showcase.css showcase.js; do
  [ -s "$f" ] || get "$NETLIFY/$f" "$f" || get "$ORIGINAL/$f" "$f"
done

refs=$(grep -ohE 'assets/[A-Za-z0-9_./-]+\.(webp|png|jpg|mp4|otf|ttf|woff2?)' \
  index.html showcase.css showcase-grid.css showcase.js | sort -u)

for p in $refs; do
  [ -s "$p" ] && continue
  mkdir -p "$(dirname "$p")"
  if [[ "$p" =~ ^assets/hero/photo-([0-9]+)\.webp$ ]]; then
    id=${UNSPLASH[${BASH_REMATCH[1]}]}
    get "https://images.unsplash.com/photo-$id?w=1920&h=1080&fit=crop&q=70&fm=webp" "$p"
  elif get "$NETLIFY/$p" "$p"; then
    :
  elif [[ "$p" == *.webp ]] && get "$ORIGINAL/${p%.webp}.png" "${p%.webp}.png"; then
    cwebp -quiet -q 82 -resize "$(identify -format '%[fx:min(w,2400)]' "${p%.webp}.png")" 0 "${p%.webp}.png" -o "$p"
    rm "${p%.webp}.png"
  else
    get "$ORIGINAL/$p" "$p"
  fi
  echo "fetched $p"
done
