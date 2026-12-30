"""Build geography/world-countries.js from Natural Earth's 1:50m countries.

Usage:
    curl -sSL -o ne50.geojson https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson
    python3 -I _scripts/build-world-countries.py ne50.geojson geography/world-countries.js

Natural Earth is in the public domain. The output holds every land area but
Antarctica, each with a name, and marks the ones the quiz asks about: the 193
UN members, the Vatican and Palestine (the two UN observer states), and
Kosovo and Taiwan. Somaliland is merged into Somalia and Northern Cyprus into
Cyprus. Everything else (Greenland, Western Sahara, Puerto Rico and other
dependencies) is drawn in grey and named when tapped.

Shapes are simplified (Douglas-Peucker, 0.03 degrees), islands under 0.004
square degrees are dropped unless they are a country's largest piece, and
coordinates are stored in hundredths of a degree, delta-encoded:
polygons split by "|", rings by ";", and numbers by ",".

Each quiz country gets one of TINTS colours, as in a school atlas: two that
share a border never match, and two that are only near each other, such as
the Caribbean islands, match only when nothing else is free.
"""
import json
import math
import sys

TOL = 0.03
MIN_AREA = 0.004
TINTS = 5
CELL = 2  # degrees; countries with points in touching cells are near

# Natural Earth TYPE values for sovereign states, minus the three not in the
# quiz, plus the extra four. Checked to give 197.
SKIP_SOVEREIGN = {"CYN", "SOL", "TWN"}  # N. Cyprus, Somaliland (merged); Taiwan added below
EXTRA = {"ISR", "PSX", "KOS", "TWN"}
MERGE = {"SOL": "SOM", "CYN": "CYP"}
DROP = {"ATA", "KAS"}  # Antarctica, Siachen Glacier

NAMES = {
    "USA": "United States", "RUS": "Russia", "LAO": "Laos", "BRN": "Brunei",
    "KOR": "South Korea", "PRK": "North Korea", "GMB": "The Gambia",
    "SWZ": "Eswatini", "CZE": "Czechia", "CPV": "Cabo Verde",
    "VAT": "Vatican City", "FSM": "Micronesia", "CHN": "China",
    "COD": "Democratic Republic of the Congo", "COG": "Republic of the Congo",
    "BHS": "The Bahamas", "PSX": "Palestine", "TLS": "Timor-Leste",
    "STP": "São Tomé and Príncipe", "MKD": "North Macedonia",
    "CIV": "Côte d'Ivoire", "TUR": "Turkey", "GBR": "United Kingdom",
    "FRO": "Faroe Islands", "SAH": "Western Sahara", "FLK": "Falkland Islands",
    "SGS": "South Georgia and the South Sandwich Islands",
}
ALIASES = {
    "USA": ["USA", "US", "America", "United States of America"],
    "GBR": ["UK", "Britain", "Great Britain"],
    "RUS": ["Russian Federation"],
    "CZE": ["Czech Republic"],
    "CIV": ["Ivory Coast", "Cote d'Ivoire"],
    "TLS": ["East Timor"],
    "CPV": ["Cape Verde"],
    "SWZ": ["Swaziland"],
    "VAT": ["Vatican", "Holy See"],
    "MMR": ["Burma"],
    "MKD": ["Macedonia"],
    "TUR": ["Türkiye", "Turkiye"],
    "COD": ["DR Congo", "DRC", "Congo-Kinshasa", "Democratic Republic of Congo"],
    "COG": ["Congo", "Congo-Brazzaville", "Republic of Congo"],
    "ARE": ["UAE"],
    "CAF": ["CAR"],
    "BIH": ["Bosnia"],
    "FSM": ["Federated States of Micronesia"],
    "GMB": ["Gambia"],
    "BHS": ["Bahamas"],
    "KOR": ["Korea"],
    "PRK": ["DPRK"],
    "NLD": ["Holland"],
    "STP": ["Sao Tome and Principe"],
    "TWN": ["Republic of China"],
    "PSX": ["State of Palestine"],
    "ATG": ["Antigua"],
    "TTO": ["Trinidad"],
    "VCT": ["Saint Vincent", "St Vincent and the Grenadines"],
    "KNA": ["St Kitts and Nevis", "Saint Kitts"],
    "LCA": ["St Lucia"],
    "PNG": ["Papua"],
}
# Countries quizzed in a second continent as well as Natural Earth's own.
ALSO = {"RUS": ["Asia"], "TUR": ["Europe"], "CYP": ["Europe"]}


def ring_area(r):
    a = 0.0
    for (x1, y1), (x2, y2) in zip(r, r[1:] + r[:1]):
        a += x1 * y2 - x2 * y1
    return a / 2


def dp(points, tol):
    """Douglas-Peucker on a closed ring, keeping the first point."""
    if len(points) < 5:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        i, j = stack.pop()
        (x1, y1), (x2, y2) = points[i], points[j]
        dx, dy = x2 - x1, y2 - y1
        norm = math.hypot(dx, dy)
        best, idx = -1.0, -1
        for k in range(i + 1, j):
            x0, y0 = points[k]
            if norm == 0:
                d = math.hypot(x0 - x1, y0 - y1)
            else:
                d = abs(dy * x0 - dx * y0 + x2 * y1 - y2 * x1) / norm
            if d > best:
                best, idx = d, k
        if best > tol:
            keep[idx] = True
            stack.append((i, idx))
            stack.append((idx, j))
    out = [p for p, k in zip(points, keep) if k]
    return out if len(out) >= 4 else points[:: max(1, len(points) // 4)]


def polygons_of(geom):
    if geom["type"] == "Polygon":
        return [geom["coordinates"]]
    return geom["coordinates"]


def tints(polys):
    """A tint for each country in polys (code -> polygons), by DSatur."""
    at_point, at_cell = {}, {}
    for code, ps in polys.items():
        for poly in ps:
            for ring in poly:
                for x, y in ring:
                    at_point.setdefault((x, y), set()).add(code)
                    cell = (math.floor((x % 360) / CELL), math.floor(y / CELL))
                    at_cell.setdefault(cell, set()).add(code)
    border = {c: set() for c in polys}
    near = {c: set() for c in polys}
    for codes in at_point.values():
        for c in codes:
            border[c] |= codes - {c}
    for (i, j), codes in at_cell.items():
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                there = at_cell.get(((i + di) % (360 // CELL), j + dj), set())
                for c in codes:
                    near[c] |= there - {c}
    tint = {}
    while len(tint) < len(polys):
        n = max((c for c in polys if c not in tint),
                key=lambda c: (len({tint[o] for o in border[c] if o in tint}),
                               len(border[c]), len(near[c]), c))
        used = {tint[o] for o in border[n] if o in tint}
        free = [t for t in range(TINTS) if t not in used]
        clash = [tint[o] for o in near[n] if o in tint]
        everywhere = list(tint.values())
        tint[n] = min(free, key=lambda t: (clash.count(t), everywhere.count(t), t))
    assert all(tint[c] != tint[o] for c in polys for o in border[c])
    print("tints:", [list(tint.values()).count(t) for t in range(TINTS)],
          "near pairs that match:", sum(tint[c] == tint[o] for c in polys for o in near[c]) // 2)
    return tint


def encode_ring(ring):
    q = [(round(x * 100), round(y * 100)) for x, y in ring[:-1]]
    dedup = [q[0]]
    for p in q[1:]:
        if p != dedup[-1]:
            dedup.append(p)
    nums = [dedup[0][0], dedup[0][1]]
    for (ax, ay), (bx, by) in zip(dedup, dedup[1:]):
        nums += [bx - ax, by - ay]
    return ",".join(str(n) for n in nums)


def main(src, dst):
    feats = json.load(open(src, encoding="utf-8"))["features"]
    by_code = {}
    for f in feats:
        p = f["properties"]
        code = p["ADM0_A3"]
        if code in DROP:
            continue
        code = MERGE.get(code, code)
        entry = by_code.setdefault(code, {"polys": [], "props": None})
        if p["ADM0_A3"] == code:
            entry["props"] = p
        entry["polys"] += polygons_of(f["geometry"])

    out = []
    npts = 0
    for code, e in sorted(by_code.items()):
        p = e["props"]
        sovereign = p["TYPE"] in ("Sovereign country", "Sovereignty") or (
            p["TYPE"] == "Country" and p["SOVEREIGNT"] == p["ADMIN"])
        quiz = (sovereign and code not in SKIP_SOVEREIGN) or code in EXTRA
        polys = []
        areas = [abs(ring_area(poly[0])) for poly in e["polys"]]
        biggest = max(range(len(areas)), key=areas.__getitem__)
        for k, poly in enumerate(e["polys"]):
            if areas[k] < MIN_AREA and k != biggest:
                continue
            rings = []
            for r, ring in enumerate(poly):
                if r > 0 and abs(ring_area(ring)) < MIN_AREA:
                    continue
                s = dp(ring, TOL)
                npts += len(s)
                rings.append(encode_ring(s))
            polys.append(";".join(rings))
        cont = p["CONTINENT"]
        if cont.startswith("Seven seas"):
            cont = p["REGION_UN"]
        item = {
            "id": code,
            "name": NAMES.get(code, p["NAME_LONG"]),
            "quiz": quiz,
            "lx": round(p["LABEL_X"], 2),
            "ly": round(p["LABEL_Y"], 2),
            "shape": "|".join(polys),
        }
        if quiz:
            item["cont"] = [cont] + ALSO.get(code, [])
            if code in ALIASES:
                item["alt"] = ALIASES[code]
        else:
            item["of"] = p["SOVEREIGNT"] if p["SOVEREIGNT"] != p["ADMIN"] else ""
        out.append(item)

    tint = tints({i["id"]: by_code[i["id"]]["polys"] for i in out if i["quiz"]})
    for i in out:
        if i["quiz"]:
            i["tint"] = tint[i["id"]]

    nquiz = sum(1 for i in out if i["quiz"])
    assert nquiz == 197, nquiz
    with open(dst, "w", encoding="utf-8") as fh:
        fh.write("/* Generated by _scripts/build-world-countries.py from Natural Earth\n"
                 "   1:50m admin-0 countries (public domain). Do not edit by hand. */\n")
        fh.write("window.WORLD_COUNTRIES = ")
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write(";\n")
    print(f"{len(out)} areas, {nquiz} in the quiz, {npts} points")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
