#!/usr/bin/env bash
# Print the mind-reading book, "Inka Knows Who", to the two PDFs that
# math-with-kids/computer-games/mind-reader.qmd links to, and the number cards
# for magic-cards.qmd to a third. Run it after any change to mind-reader-art.js,
# mind-reader-book.js, mind-reader-print.html or magic-cards-print.html, and
# commit the PDFs with the change. Needs Google Chrome.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
games="file://$root/math-with-kids/computer-games"
out="$root/math-with-kids/worksheets"
chrome="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
profile="$(mktemp -d)"
trap 'rm -rf "$profile"' EXIT

print_to() {
  "$chrome" --headless=new --disable-gpu --user-data-dir="$profile" \
    --no-pdf-header-footer --print-to-pdf="$out/$1" "$games/$2" 2>/dev/null
  echo "wrote $out/$1"
}

print_to inka-knows-who-booklet.pdf "mind-reader-print.html?plain&layout=booklet"
print_to inka-knows-who-pages.pdf "mind-reader-print.html?plain&layout=pages"
print_to magic-number-cards.pdf "magic-cards-print.html"
