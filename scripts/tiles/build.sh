#!/usr/bin/env bash
# Extracts Estonia from a pinned Protomaps daily build into .tiles/estonia-<builddate>.pmtiles + manifest.json.
# Usage: npm run tiles:build            (pinned build below)
#        BUILD_DATE=20270102 npm run tiles:build
# Protomaps keeps daily builds for about a week, so set BUILD_DATE (or update the pin) for a new build.
set -euo pipefail

BUILD_DATE="${BUILD_DATE:-20261226}"
MAXZOOM="${MAXZOOM:-14}" # 14 = ~185 MB; 15 = ~350 MB, over wrangler's 300 MiB upload limit
BBOX="21.5,57.3,28.5,59.9" # min_lon,min_lat,max_lon,max_lat: mainland, islands and border areas
PMTILES_VERSION="1.31.2"

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$ROOT/.tiles"
SOURCE="https://build.protomaps.com/$BUILD_DATE.pmtiles"
FILE="estonia-$BUILD_DATE.pmtiles"
mkdir -p "$OUT/bin"

# Uses $PMTILES, then `pmtiles` on PATH, then downloads the pinned release (Linux only).
find_pmtiles() {
  if [[ -n "${PMTILES:-}" ]]; then return; fi
  if PMTILES="$(command -v pmtiles)"; then return; fi
  PMTILES="$OUT/bin/pmtiles-$PMTILES_VERSION"
  if [[ -x "$PMTILES" ]]; then return; fi

  local arch sum
  case "$(uname -s)-$(uname -m)" in
    Linux-x86_64) arch=x86_64 sum=3ed7dbf4ec2e6dfe5e25b6f70d1ffc932729f93c86db353bf514dd71010a312f ;;
    Linux-aarch64) arch=arm64 sum=f8bd47e7ea866863489cad588fbaf2f31f42e5821f7a03f009b3769f05801cb1 ;;
    *) echo "Install the pmtiles CLI (https://github.com/protomaps/go-pmtiles/releases) and retry." >&2; exit 1 ;;
  esac
  local tmp
  tmp="$(mktemp -d)"
  curl -fsSL -o "$tmp/pmtiles.tar.gz" \
    "https://github.com/protomaps/go-pmtiles/releases/download/v$PMTILES_VERSION/go-pmtiles_${PMTILES_VERSION}_Linux_$arch.tar.gz"
  echo "$sum  $tmp/pmtiles.tar.gz" | sha256sum -c --quiet
  tar -xzf "$tmp/pmtiles.tar.gz" -C "$tmp" pmtiles
  mv "$tmp/pmtiles" "$PMTILES"
  rm -rf "$tmp"
}

find_pmtiles
rm -f "$OUT/$FILE.part"
"$PMTILES" extract "$SOURCE" "$OUT/$FILE.part" --bbox="$BBOX" --maxzoom="$MAXZOOM"
mv "$OUT/$FILE.part" "$OUT/$FILE"

SIZE="$(wc -c < "$OUT/$FILE" | tr -d ' ')"
cat > "$OUT/manifest.json" <<JSON
{
  "file": "$FILE",
  "source": "$SOURCE",
  "buildDate": "$BUILD_DATE",
  "bbox": [$BBOX],
  "maxzoom": $MAXZOOM,
  "size": $SIZE
}
JSON

echo "Built .tiles/$FILE ($SIZE bytes). See docs/setup.md (Map tiles) for the upload steps."
