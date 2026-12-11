"""Build geography/newton-data.js, the data for the Newton villages quiz.

Usage:
  python3 -I _scripts/build-newton.py villages.geojson city.geojson \
      census-towns.geojson geography/massachusetts-data.js geography/newton-data.js

villages.geojson  City of Newton GIS, Data/MapServer/0 (village centres, points)
city.geojson      City of Newton GIS, TieCards/MapServer/4 (the city boundary)
census-towns      Census TIGERweb Generalized_ACS2025 layer 7, the neighbouring towns
massachusetts-data.js  for I-90 and I-95, drawn faintly for reference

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


def title(s):
    return " ".join(w.capitalize() for w in s.lower().split())


def main(villages_path, city_path, census_path, ma_path, dst):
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
    s = open(ma_path).read()
    ma = json.loads(s[s.index("{"):s.rindex("}") + 1])
    for c in ma["data"]:
        if c["id"] in ("R-I-90", "R-I-95"):
            data.append(dict(c, set="roads", quiz=False, cont=[]))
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
