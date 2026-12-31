#!/usr/bin/env bash
# Print the mind-reading book, "Inka Knows Who", to the two PDFs that
# math-with-kids/computer-games/mind-reader.qmd links to. Run it after any
# change to mind-reader-art.js, mind-reader-book.js or mind-reader-print.html,
# and commit the PDFs with the change. Needs Google Chrome.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
page="file://$root/math-with-kids/computer-games/mind-reader-print.html"
out="$root/math-with-kids/worksheets"
chrome="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
profile="$(mktemp -d)"
trap 'rm -rf "$profile"' EXIT

for layout in booklet pages; do
  "$chrome" --headless=new --disable-gpu --user-data-dir="$profile" \
    --no-pdf-header-footer --print-to-pdf="$out/inka-knows-who-$layout.pdf" \
    "$page?plain&layout=$layout" 2>/dev/null
  echo "wrote $out/inka-knows-who-$layout.pdf"
done
