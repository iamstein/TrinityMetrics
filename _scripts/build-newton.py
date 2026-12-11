"""Build geography/newton-data.js, the data for the Newton villages quiz.

Usage:
  python3 -I _scripts/build-newton.py villages.geojson city.geojson \
      census-towns.geojson streets.geojson geography/newton-data.js

villages.geojson  City of Newton GIS, Data/MapServer/0 (village centres, points)
city.geojson      City of Newton GIS, TieCards/MapServer/4 (the city boundary)
census-towns      Census TIGERweb Generalized_ACS2025 layer 7, the neighbouring towns
streets.geojson   City of Newton GIS, Data/MapServer/15 (street centre lines),
                  queried for the streets in STREETS below

Newton's villages have no official boundaries; the city publishes only a
point for each village centre. Each village's area here is the part of the
city closer to its centre than to any other centre (a Voronoi cell clipped
to the city boundary), which the page says is an approximation.
"""
import json
import math
import sys

SCALE = 10000
TOL = 0.00006
K = math.cos(math.radians(42.33))
# The streets drawn and labelled: the highways, the roads across the city
# east to west, and the streets that take you north and south across
# Route 9. Name in the city's data, label, highway or not, and where the
# label goes: the point of the street nearest this lon/lat, picked by eye to
# keep clear of the village names and of each other.
STREETS = [
    ("I-90", "Mass Pike (I-90)", True, (-71.168, 42.359)),
    ("RT 128", "I-95 / Route 128", True, (-71.258, 42.336)),
    ("BOYLSTON ST", "Route 9", True, (-71.225, 42.318)),
    ("COMMONWEALTH AVE", "Commonwealth Ave", False, (-71.218, 42.341)),
    ("BEACON ST", "Beacon St", False, (-71.240, 42.331)),
    ("WASHINGTON ST", "Washington St", False, (-71.200, 42.356)),
    ("WALNUT ST", "Walnut St", False, (-71.209, 42.335)),
    ("CENTRE ST", "Centre St", False, (-71.190, 42.343)),
    ("CHESTNUT ST", "Chestnut St", False, (-71.222, 42.333)),
    ("HAMMOND ST", "Hammond St", False, (-71.174, 42.343)),
    ("HAMMOND POND PKWY", "Hammond Pond Pkwy", False, (-71.1745, 42.3238)),
    ("PARKER ST", "Parker St", False, (-71.196, 42.315)),
]
NEIGHBOURS = ["Boston", "Brookline", "Needham", "Wellesley", "Weston", "Waltham", "Watertown", "Dedham"]


def dp(pts, tol):
    if len(pts) < 3:
        return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1
    n = math.hypot(dx, dy) or 1e-12
    best, idx = 0, 0
    for i in range(1, len(pts) - 1):
        d = abs(dy * (pts[i][0] - x1) - dx * (pts[i][1] - y1)) / n
        if d > best:
            best, idx = d, i
    if best <= tol:
        return [pts[0], pts[-1]]
    return dp(pts[:idx + 1], tol)[:-1] + dp(pts[idx:], tol)


def dp_ring(r, tol):
    x0, y0 = r[0]
    i = max(range(len(r)), key=lambda j: (r[j][0] - x0) ** 2 + (r[j][1] - y0) ** 2)
    return dp(r[:i + 1], tol)[:-1] + dp(r[i:], tol)


def enc(line):
    out, px, py = [], 0, 0
    for x, y in line:
        ix, iy = round(x * SCALE), round(y * SCALE)
        if out and ix == px and iy == py:
            continue
        out += [ix - px, iy - py]
        px, py = ix, iy
    return ",".join(map(str, out))


def clip(ring, a, b, c):
    """Keep the part of a ring where a*x + b*y <= c (Sutherland-Hodgman)."""
    out = []
    for i in range(len(ring)):
        p, q = ring[i - 1], ring[i]
        fp, fq = a * p[0] + b * p[1] - c, a * q[0] + b * q[1] - c
        if fq <= 0:
            if fp > 0:
                t = fp / (fp - fq)
                out.append((p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])))
            out.append(q)
        elif fp <= 0:
            t = fp / (fp - fq)
            out.append((p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])))
    return out


def chains(segs):
    """Join line pieces end to end where they meet."""
    key = lambda p: (round(p[0], 5), round(p[1], 5))
    segs = [s for s in segs if len(s) > 1]
    starts, ends = {}, {}
    for i, s in enumerate(segs):
        starts.setdefault(key(s[0]), []).append(i)
        ends.setdefault(key(s[-1]), []).append(i)
    used, out = set(), []
    for i in range(len(segs)):
        if i in used:
            continue
        used.add(i)
        line = list(segs[i])
        grew = True
        while grew:
            grew = False
            for j in starts.get(key(line[-1]), []) + ends.get(key(line[-1]), []):
                if j not in used:
                    used.add(j)
                    seg = segs[j] if key(segs[j][0]) == key(line[-1]) else segs[j][::-1]
                    line += seg[1:]; grew = True; break
            if grew:
                continue
            for j in ends.get(key(line[0]), []) + starts.get(key(line[0]), []):
                if j not in used:
                    used.add(j)
                    seg = segs[j] if key(segs[j][-1]) == key(line[0]) else segs[j][::-1]
                    line = seg[:-1] + line; grew = True; break
        out.append(line)
    return out


def length(line):
    return sum(math.hypot((line[i][0] - line[i - 1][0]) * K, line[i][1] - line[i - 1][1]) for i in range(1, len(line)))


def anchor(parts, at):
    """The point of the line nearest `at`, and the line's angle there in
    degrees on screen, turned so the text reads left to right."""
    best = None
    for line in parts:
        for i in range(1, len(line)):
            (x1, y1), (x2, y2) = line[i - 1], line[i]
            ax, bx, px = x1 * K, x2 * K, at[0] * K
            dx, dy = bx - ax, y2 - y1
            t = max(0, min(1, ((px - ax) * dx + (at[1] - y1) * dy) / (dx * dx + dy * dy or 1e-12)))
            d = math.hypot(px - ax - t * dx, at[1] - y1 - t * dy)
            if best is None or d < best[0]:
                ang = math.degrees(math.atan2(-dy, dx))
                if ang > 90:
                    ang -= 180
                elif ang <= -90:
                    ang += 180
                best = (d, x1 + t * (x2 - x1), y1 + t * dy, ang)
    return best[1:]


def title(s):
    return " ".join(w.capitalize() for w in s.lower().split())


def main(villages_path, city_path, census_path, streets_path, dst):
    city = json.load(open(city_path))["features"][0]["geometry"]
    assert city["type"] == "Polygon"
    outer = dp_ring(city["coordinates"][0], TOL)
    proj = [(x * K, y) for x, y in outer]
    centres = []
    for f in json.load(open(villages_path))["features"]:
        p = f["properties"]
        name = p["NameULC"] or title(p["NAME"])
        x, y = f["geometry"]["coordinates"]
        centres.append((name, x, y))
    centres.sort()
    data = []
    for i, (name, x, y) in enumerate(centres):
        cell = proj
        xi, yi = x * K, y
        for name2, x2, y2 in centres:
            if name2 == name:
                continue
            xj, yj = x2 * K, y2
            cell = clip(cell, xj - xi, yj - yi, (xj * xj + yj * yj - xi * xi - yi * yi) / 2)
        ring = [(px / K, py) for px, py in cell]
        ring.append(ring[0])
        data.append({
            "id": "V%d" % (i + 1), "set": "villages", "name": name, "quiz": True, "cont": ["Newton"],
            "shape": enc(ring), "lx": round(x, 5), "ly": round(y, 5), "cx": round(x, 5), "cy": round(y, 5),
        })
        print(name, len(ring), "points")
    for f in json.load(open(census_path))["features"]:
        b = f["properties"]["BASENAME"]
        if b not in NEIGHBOURS:
            continue
        g = f["geometry"]
        polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
        data.append({
            "id": "N-" + b, "name": b, "quiz": False, "cont": [],
            "shape": "|".join(";".join(enc(r) for r in rs) for rs in polys),
            "lx": polys[0][0][0][0], "ly": polys[0][0][0][1],
        })
    segs = {}
    for f in json.load(open(streets_path))["features"]:
        g = f["geometry"]
        parts = [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]
        segs.setdefault(f["properties"]["NAME"], []).extend(parts)
    for i, (key, label, highway, at) in enumerate(STREETS):
        parts = chains(segs[key])
        parts = [dp(c, TOL / 2) for c in parts if length(c) > 0.001]
        lx, ly, rot = anchor(parts, at)
        data.append({
            "id": "S%d" % (i + 1), "set": "streets", "name": label, "quiz": False, "cont": [],
            "ref": True, "major": highway, "line": "|".join(enc(c) for c in parts),
            "lx": round(lx, 5), "ly": round(ly, 5), "label": label, "rot": round(rot, 1),
        })
        print(label, len(parts), "pieces")
    xs = [p[0] for p in outer]
    ys = [p[1] for p in outer]
    pad = 0.006
    box = [round(min(xs) - pad, 4), round(max(xs) + pad, 4), round(min(ys) - pad, 4), round(max(ys) + pad, 4)]
    out = {"scale": SCALE,
           "views": {"Newton": {"box": box, "lon0": round((box[0] + box[1]) / 2, 4), "lat0": round((box[2] + box[3]) / 2, 4)}},
           "viewNames": ["Newton"],
           "sets": [{"key": "villages", "label": "Villages", "one": "village", "many": "villages"}],
           "key": "geo-newton-settings", "data": data}
    with open(dst, "w", encoding="utf-8") as fh:
        fh.write("/* Generated by _scripts/build-newton.py from the City of Newton's village\n"
                 "   centres and boundary, and Census town shapes. Do not edit by hand. */\n")
        fh.write("window.GEO_QUIZ = ")
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write(";\n")
    print(len(centres), "villages")


if __name__ == "__main__":
    main(*sys.argv[1:6])
