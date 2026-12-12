"""Build geography/boston-data.js, the data for the Boston neighbourhoods quiz.

Usage (needs shapely, for example in a virtual environment):
  python -I _scripts/build-boston.py neighbourhoods.geojson census-towns.geojson \
      streets.geojson highways.geojson parks.geojson lakes.geojson river.geojson \
      geography/boston-data.js

neighbourhoods  City of Boston, Boston_Neighborhoods_BPDA FeatureServer/0
                (services.arcgis.com/sFnw0xNflSi8J0uh), field Name, outSR=4326
census-towns    Census TIGERweb Generalized_ACS2025 Places_CouSub_ConCity_SubMCD
                layer 7, Massachusetts county subdivisions (as for
                build-massachusetts.py), clipped to the shore
streets         MassDOT Roads (MassGIS, MassDOTRoads_gdb/FeatureServer/0),
                CITY=35 and STREETNAME one of STREETS below, outSR=4326,
                maxAllowableOffset=0.00005
highways        the MassDOT Roads file build-massachusetts.py reads
parks           MassGIS Protected and Recreational OpenSpace
                (arcgisserver.digital.mass.gov AGOL/openspace/FeatureServer/0),
                TOWN_ID=35, the sites in PARKS below
lakes           USGS National Hydrography, hydro.nationalmap.gov
                nhd/MapServer/12 (Waterbody - Large Scale), in BOX
river           MassGIS Major_Hydrography/FeatureServer/1, in BOX, for the
                Charles River, which is drawn as water

The neighbourhoods are the 26 the Boston Planning and Development Agency
(BPDA) draws, each cut to the Census shape of Boston so that its shore
matches the towns round it.
"""
import json
import math
import re
import sys

from shapely.geometry import LineString, Point, box as make_box, shape
from shapely.ops import linemerge, unary_union

SCALE = 10000
TOL = 0.00006
K = math.cos(math.radians(42.32))
# What the map shows at first, and the wider area drawn as land round it.
BOX = (-71.20, 42.22, -70.88, 42.405)
LAND_PAD = 0.25
# Streets drawn and named: MassDOT's name and the label.
STREETS = [
    ("WASHINGTON STREET", "Washington St"), ("COMMONWEALTH AVENUE", "Commonwealth Ave"),
    ("CENTRE STREET", "Centre St"), ("VETERANS OF FOREIGN WARS PARKWAY", "VFW Parkway"),
    ("WILLIAM T MORRISSEY BOULEVARD", "Morrissey Blvd"), ("BLUE HILL AVENUE", "Blue Hill Ave"),
    ("HYDE PARK AVENUE", "Hyde Park Ave"), ("DORCHESTER AVENUE", "Dorchester Ave"),
    ("COLUMBUS AVENUE", "Columbus Ave"), ("HUNTINGTON AVENUE", "Huntington Ave"),
    ("TREMONT STREET", "Tremont St"), ("JAMES J STORROW MEMORIAL DRIVE", "Storrow Drive"),
    ("MASSACHUSETTS AVENUE", "Mass Ave"),
]
# Highways, in orange: route system, number and label.
HIGHWAYS = [("I", "90", "Mass Pike (I-90)"), ("I", "93", "I-93"), ("US", "1", "US 1"), ("SR", "1A", "Route 1A")]
# Parks: MassGIS site name and the name shown. A name holding a
# neighbourhood's is shown in Learn it only.
PARKS = {
    "Franklin Park": "Franklin Park", "Franklin Park Zoo": "Franklin Park",
    "Arnold Arboretum I": "Arnold Arboretum", "Arnold Arboretum II": "Arnold Arboretum",
    "Stony Brook Reservation": "Stony Brook Reservation", "Boston Common": "Boston Common",
    "Boston Public Garden": "Public Garden", "Charles River Reservation": "Charles River Reservation",
    "Neponset River Reservation": "Neponset River Reservation", "Belle Isle Marsh Reservation": "Belle Isle Marsh",
    "Millennium Park": "Millennium Park", "Olmsted Park": "Olmsted Park", "Back Bay Fens": "The Fens",
    "Constitution Beach": "Constitution Beach", "Brook Farm": "Brook Farm", "Jamaica Pond Park": "",
}
LAKE_KM2 = 0.04
LAKE_LABEL_KM2 = 0.1


def enc(line):
    out, px, py = [], 0, 0
    for x, y in line:
        ix, iy = round(x * SCALE), round(y * SCALE)
        if out and ix == px and iy == py:
            continue
        out += [ix - px, iy - py]
        px, py = ix, iy
    return ",".join(map(str, out))


def enc_polys(g, tol=TOL, min_area=2e-8):
    g = g.simplify(tol, preserve_topology=True)
    ps = [q for q in getattr(g, "geoms", [g]) if q.geom_type == "Polygon" and q.area >= min_area]
    return ps, "|".join(";".join(enc(list(r.coords)) for r in [q.exterior] + [i for i in q.interiors
                                                                               if abs(_area(i)) >= min_area])
                        for q in ps)


def _area(ring):
    c = list(ring.coords)
    return sum(c[i - 1][0] * c[i][1] - c[i][0] * c[i - 1][1] for i in range(len(c))) / 2


def label_point(g):
    """The point of the biggest piece farthest from its edges, on a grid,
    measured in a plane scaled by K."""
    big = max(getattr(g, "geoms", [g]), key=lambda q: q.area)
    x0, y0, x1, y1 = big.bounds
    best, bp = -1, big.representative_point()
    edge = big.exterior
    for i in range(1, 30):
        for j in range(1, 30):
            p = Point(x0 + (x1 - x0) * i / 30, y0 + (y1 - y0) * j / 30)
            if big.contains(p):
                d = edge.distance(p)
                if d > best:
                    best, bp = d, p
    return bp


def chains(segs):
    """Join line pieces end to end where they meet."""
    lines = linemerge([LineString(s) for s in segs if len(s) > 1])
    return [list(l.coords) for l in getattr(lines, "geoms", [lines])]


def dp(pts, tol):
    return list(LineString(pts).simplify(tol).coords)


def along(line):
    """The middle of a line, and its angle there on screen, turned to read
    left to right."""
    lens = [0]
    for i in range(1, len(line)):
        lens.append(lens[-1] + math.hypot((line[i][0] - line[i - 1][0]) * K, line[i][1] - line[i - 1][1]))
    half = lens[-1] / 2
    i = next(j for j in range(1, len(line)) if lens[j] >= half)
    (x1, y1), (x2, y2) = line[i - 1], line[i]
    t = (half - lens[i - 1]) / ((lens[i] - lens[i - 1]) or 1e-12)
    a, b = line[max(0, i - 3)], line[min(len(line) - 1, i + 2)]
    ang = math.degrees(math.atan2(-(b[1] - a[1]), (b[0] - a[0]) * K))
    ang = ang - 180 if ang > 90 else ang + 180 if ang <= -90 else ang
    return x1 + t * (x2 - x1), y1 + t * (y2 - y1), ang


def main(nbhd_path, census_path, streets_path, highways_path, parks_path, lakes_path, river_path, dst):
    view = make_box(*BOX)
    census = {}
    for f in json.load(open(census_path))["features"]:
        b = f["properties"]["BASENAME"]
        census[b[:-5] if b.endswith(" Town") else b] = shape(f["geometry"]).buffer(0)
    boston = census["Boston"]
    data = []

    # The neighbourhoods, cut to Boston's land.
    hoods = {}
    for f in json.load(open(nbhd_path))["features"]:
        g = shape(f["geometry"]).buffer(0).intersection(boston)
        hoods[f["properties"]["Name"]] = g
    assert len(hoods) == 26, sorted(hoods)
    # Boston's land that no neighbourhood covers goes to the nearest one.
    rest = boston.difference(unary_union(list(hoods.values())).buffer(1e-7))
    for piece in getattr(rest, "geoms", [rest]):
        if piece.geom_type != "Polygon" or piece.area < 1e-9:
            continue
        n = min(hoods, key=lambda h: hoods[h].distance(piece))
        hoods[n] = unary_union([hoods[n], piece.buffer(1e-7)])
    names = sorted(hoods)

    # Colours: neighbourhoods that share a border get different tints
    # (DSatur, as on the Massachusetts map).
    TINTS = 5
    wide = {n: hoods[n].buffer(2e-4) for n in names}
    nbrs = {n: {m for m in names if m != n and wide[n].intersection(wide[m]).area > 2e-8} for n in names}
    tint = {}
    while len(tint) < len(names):
        n = max((m for m in names if m not in tint),
                key=lambda m: (len({tint[o] for o in nbrs[m] if o in tint}), len(nbrs[m]), m))
        used = {tint[o] for o in nbrs[n] if o in tint}
        tint[n] = min(t for t in range(TINTS) if t not in used)
    print("tints:", tint)
    for i, n in enumerate(names):
        ps, s = enc_polys(hoods[n])
        lp = label_point(hoods[n])
        data.append({"id": "H%d" % (i + 1), "set": "hoods", "name": n, "quiz": True, "cont": ["Boston"],
                     "shape": s, "lx": round(lp.x, 5), "ly": round(lp.y, 5), "tint": tint[n]})
        print(n, len(ps), "pieces", len(nbrs[n]), "neighbours")

    # The towns round Boston, pale grey; those that touch it, named small.
    land = make_box(BOX[0] - LAND_PAD, BOX[1] - LAND_PAD, BOX[2] + LAND_PAD, BOX[3] + LAND_PAD)
    touch = boston.buffer(0.002)
    for n, g in sorted(census.items()):
        if n == "Boston" or not g.intersects(land):
            continue
        ps, s = enc_polys(g.intersection(land), 0.0002, 1e-7)
        if not ps:
            continue
        item = {"id": "T-" + n, "name": n, "quiz": False, "cont": [], "town": True, "shape": s,
                "lx": 0, "ly": 0}
        on = g.intersection(view)
        if g.intersects(touch) and not on.is_empty and on.area > 2e-6:
            lp = label_point(on)
            item.update({"lx": round(lp.x, 5), "ly": round(lp.y, 5), "label": n})
        data.append(item)
    hood_re = re.compile(r"\b(%s)\b" % "|".join(re.escape(n) for n in names))

    # Water: the Charles River and the bigger ponds.
    m2 = 111.32 * 111.32 * K
    n_w = 0
    river = [shape(f["geometry"]).buffer(0) for f in json.load(open(river_path))["features"]
             if f["properties"]["NAME"] == "Charles River"]
    for name, gs in (("Charles River", river),):
        g = unary_union(gs).intersection(view)
        ps, s = enc_polys(g, TOL, 1e-8)
        n_w += 1
        lp = Point(-71.135, 42.3635)
        data.append({"id": "W%d" % n_w, "name": name, "quiz": False, "cont": [], "deco": "water", "shape": s,
                     "lx": lp.x, "ly": lp.y, "label": name})
    for f in json.load(open(lakes_path))["features"]:
        p = {k.lower(): v for k, v in f["properties"].items()}
        g = shape(f["geometry"]).buffer(0)
        if p["ftype"] not in (390, 436) or not g.intersects(boston):
            continue
        km2 = g.area * m2
        if km2 < LAKE_KM2:
            continue
        ps, s = enc_polys(g, TOL / 2, 1e-8)
        n_w += 1
        lp = g.representative_point()
        item = {"id": "W%d" % n_w, "name": p["gnis_name"] or "Pond", "quiz": False, "cont": [], "deco": "water",
                "shape": s, "lx": round(lp.x, 5), "ly": round(lp.y, 5)}
        if p["gnis_name"] and km2 >= LAKE_LABEL_KM2:
            item["label"] = p["gnis_name"]
            if hood_re.search(p["gnis_name"]):
                item["hint"] = True
        data.append(item)
        print("water", p["gnis_name"], round(km2, 2), "km2")

    # Parks
    sites = {}
    for f in json.load(open(parks_path))["features"]:
        nm = f["properties"]["SITE_NAME"]
        if nm in PARKS and f["geometry"]:
            sites.setdefault(PARKS[nm], []).append(shape(f["geometry"]).buffer(0))
    for i, (label, gs) in enumerate(sorted(sites.items())):
        g = unary_union(gs).buffer(0.00008).buffer(-0.00008).intersection(boston.buffer(0.0005))
        ps, s = enc_polys(g, TOL, 2e-8)
        if not ps:
            continue
        lp = label_point(g)
        item = {"id": "P%d" % (i + 1), "name": label or "Park", "quiz": False, "cont": [], "deco": "park",
                "shape": s, "lx": round(lp.x, 5), "ly": round(lp.y, 5)}
        if label:
            item["label"] = label
            if hood_re.search(label):
                item["hint"] = True
        data.append(item)
        print("park", label, len(ps), "pieces")

    # Streets and highways inside Boston, drawn for reference and named.
    segs = {}
    for f in json.load(open(streets_path))["features"]:
        g = f["geometry"]
        if not g or f["properties"]["ROUTE_DIRECTION"] in ("SB", "WB"):
            continue
        lines = [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]
        segs.setdefault(f["properties"]["STREETNAME"], []).extend([[tuple(p[:2]) for p in l] for l in lines])
    roads = []
    for key, label in STREETS:
        roads.append((label, False, segs[key]))
    hw = {(s, n): [] for s, n, _ in HIGHWAYS}
    for f in json.load(open(highways_path))["features"]:
        p = f["properties"]
        if p["ROUTE_DIRECTION"] in ("SB", "WB") or not f["geometry"]:
            continue
        g = f["geometry"]
        lines = [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]
        nums = {(p["ROUTE_SYSTEM"], p["RT_NUMBER"])}
        for alt in ("ALTRTNUM1", "ALTRTNUM2", "ALTRTNUM3"):
            if p[alt]:
                nums |= {(s, p[alt]) for s, n, _ in HIGHWAYS if n == p[alt]}
        for key in nums:
            if key in hw:
                hw[key].extend([[tuple(q[:2]) for q in l] for l in lines])
    for s_, n_, label in HIGHWAYS:
        roads.append((label, True, hw[(s_, n_)]))
    # Roads stop at Boston's edge, with a little over the water so that a
    # bridge to Charlestown or East Boston stays whole.
    road_area = boston.buffer(0.002)
    for i, (label, major, ss) in enumerate(roads):
        parts = []
        for c in chains(ss):
            cut = LineString(c).intersection(road_area)
            for l in getattr(cut, "geoms", [cut]):
                if l.geom_type == "LineString" and l.length > 0.001:
                    parts.append(dp(list(l.coords), TOL))
        assert parts, label
        inside = [c for c in parts if LineString(c).intersects(boston)] or parts
        longest = max(inside, key=lambda c: LineString(c).length)
        lx, ly, rot = along(longest)
        data.append({"id": "S%d" % (i + 1), "name": label, "quiz": False, "cont": [], "ref": True, "major": major,
                     "line": "|".join(enc(c) for c in parts), "lx": round(lx, 5), "ly": round(ly, 5),
                     "label": label, "rot": round(rot, 1)})
        print("road", label, len(parts), "pieces")

    b = [BOX[0], BOX[2], BOX[1], BOX[3]]
    out = {"scale": SCALE,
           "views": {"Boston": {"box": b, "lon0": round((b[0] + b[1]) / 2, 4), "lat0": round((b[2] + b[3]) / 2, 4)}},
           "viewNames": ["Boston"],
           "sets": [{"key": "hoods", "label": "Neighbourhoods", "one": "neighbourhood", "many": "neighbourhoods"}],
           "key": "geo-boston-settings", "learnPlain": True, "learnNames": True, "maxOut": 4, "faintTowns": True, "townPx": 11,
           "data": data}
    with open(dst, "w", encoding="utf-8") as fh:
        fh.write("/* Generated by _scripts/build-boston.py from the BPDA's neighbourhoods,\n"
                 "   Census town shapes, MassDOT Roads, MassGIS open space and USGS water.\n"
                 "   Do not edit by hand. */\n")
        fh.write("window.GEO_QUIZ = ")
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write(";\n")
    print(len(names), "neighbourhoods,", len(data), "items")


if __name__ == "__main__":
    main(*sys.argv[1:9])
