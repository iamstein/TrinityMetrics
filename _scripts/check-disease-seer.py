#!/usr/bin/env python3
"""Compare the Disease Landscape's SEER figures with SEER's live Cancer Stat Facts pages.

Run it when SEER releases a new year of data, usually in April:

    python3 -I _scripts/check-disease-seer.py

It reads every seer(...) call in drug-development/disease-data.js, fetches
that cancer's Stat Facts page, and prints the prevalence count, its year, and
the 5-year relative survival with its diagnosis years, against the figures
on the page. A row marked CHANGED needs the call in disease-data.js updated
and the check date in its audit text moved on. The exit status is 1 when any
row changed or a page could not be read.

Chronic myeloid leukemia's survival is shown but not used on the page, which
takes mortality from Sasaki 2023 instead (see cmlFix in disease-data.js).
"""
import re
import sys
import urllib.request
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "drug-development" / "disease-data.js"
CALL = re.compile(r'seer\("([^"]+)",\s*"([a-z]+)",\s*([0-9]+),\s*([0-9.]+)')
SURV = re.compile(r"5-Year Relative Survival\s*([0-9.]+)%\s*([0-9]{4})\D{1,8}([0-9]{4})")
PREV = re.compile(r"In ([0-9]{4}), there were an estimated ([0-9,]+) (?:people|women|men) living with")


def text_of(slug):
    req = urllib.request.Request(f"https://seer.cancer.gov/statfacts/html/{slug}.html",
                                 headers={"User-Agent": "Mozilla/5.0 (site figure check)"})
    with urllib.request.urlopen(req, timeout=30) as r:
        html = r.read().decode("utf-8", "replace")
    html = html.replace("&ndash;", "-")
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html))


def main():
    calls = CALL.findall(DATA.read_text())
    if not calls:
        print("No seer(...) calls found in", DATA)
        return 1
    bad = 0
    print(f"{'Cancer':34} {'page prev':>10} {'SEER prev':>16} {'page surv':>9} {'SEER surv':>18}  result")
    for name, slug, prev, rs in calls:
        try:
            t = text_of(slug)
        except Exception as e:  # network errors are reported, not raised
            print(f"{name:34} could not read {slug}: {e}")
            bad += 1
            continue
        p, s = PREV.search(t), SURV.search(t)
        if not p or not s:
            print(f"{name:34} the page's wording has changed; read it by hand")
            bad += 1
            continue
        sp, ss = int(p.group(2).replace(",", "")), float(s.group(1))
        same = sp == int(prev) and abs(ss - float(rs)) < 0.05
        bad += not same
        print(f"{name:34} {int(prev):>10,} {sp:>10,} ({p.group(1)}) {float(rs):>8.1f}% "
              f"{ss:>6.1f}% ({s.group(2)}-{s.group(3)})  {'ok' if same else 'CHANGED'}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
