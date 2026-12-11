"""Build geography/newton-data.js, the data for the Newton villages quiz.

Usage (needs shapely, for example in a virtual environment):
  python -I _scripts/build-newton.py villages.geojson city.geojson zips.geojson \
      census-towns.geojson streets.geojson water.geojson parks.geojson \
      states.geojson geography/newton-data.js

villages.geojson  City of Newton GIS, Data/MapServer/0 (village centres, points)
city.geojson      City of Newton GIS, TieCards/MapServer/4 (the city boundary)
zips.geojson      City of Newton GIS, Data/MapServer/25 (ZIP code areas)
census-towns      Census TIGERweb Generalized_ACS2025 layer 7, the neighbouring towns
streets.geojson   City of Newton GIS, Data/MapServer/15 (all street centre lines)
water.geojson     City of Newton GIS, Data/MapServer/30 (surface water)
parks.geojson     City of Newton GIS, Data/MapServer/37 (open space)
states.geojson    Census TIGERweb Generalized_ACS2025 State_County/MapServer/7
                  (states 500K, clipped to the shore), field STUSAB, for MA,
                  its neighbours, NJ and PA, maxAllowableOffset=0.002

Newton's villages have no official boundaries; the city publishes only a
point for each village centre. Its ZIP code areas are the nearest thing to
lines, and most follow streets: eight villages have a ZIP code of their own
and take its area. Two ZIP codes hold more than one village centre (02458,
Newton Corner and Nonantum; 02459, Newton Centre, Thompsonville, Oak Hill
and Oak Hill Park), and each is split between its centres, every point
going to the nearest. A ZIP area with no centre in it goes to the nearest
centre. The page says the result is an approximation.

Besides the streets in STREETS, the through streets (the city's class
"Major") that run within NEAR_M of a line between two villages for
BOUNDARY_M metres in all, RUN_M of them in one stretch, are drawn and named.
Many of the lines follow back gardens rather than streets, so this finds
fewer than one might expect.
"""
import json
import math
import sys

from shapely import affinity
from shapely.geometry import Point, Polygon, shape
from shapely.ops import unary_union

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
BOUNDARY_M = 200
RUN_M = 60
NEAR_M = 30
# Lakes and ponds of WATER_M2 or more, and the Charles River, in blue; parks
# and conservation land of PARK_M2 or more in green, leaving out private
# golf clubs, cemeteries, school grounds and the aqueduct strip. The
# biggest are named: WATER_LABEL_M2 or PARK_LABEL_M2 or more in all.
WATER_M2 = 30000
PARK_M2 = 90000
WATER_LABEL_M2 = 60000
PARK_LABEL_M2 = 110000
# A neighbouring town's name sits OUT degrees beyond the middle of its
# border with Newton, about a kilometre.
OUT = 0.011
NOT_PARKS = ("Country Club", "Cemetery", "Golf", "School", "Aqueduct")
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


def inside(x, y, r):
    n = 0
    for i in range(len(r)):
        x1, y1 = r[i - 1]
        x2, y2 = r[i]
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            n += 1
    return n % 2 == 1


def seg_dist(px, py, a, b):
    """Distance in metres from a point to a segment, all in lon/lat."""
    ax, ay, bx, by, qx = a[0] * K, a[1], b[0] * K, b[1], px * K
    dx, dy = bx - ax, by - ay
    t = max(0, min(1, ((qx - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy or 1e-18)))
    return math.hypot(qx - ax - t * dx, py - ay - t * dy) * 111320


def main(villages_path, city_path, zips_path, census_path, streets_path, water_path, parks_path, states_path, dst):
    city = json.load(open(city_path))["features"][0]["geometry"]
    assert city["type"] == "Polygon"
    outer = dp_ring(city["coordinates"][0], TOL)
    centres = []
    for f in json.load(open(villages_path))["features"]:
        p = f["properties"]
        name = p["NameULC"] or title(p["NAME"])
        x, y = f["geometry"]["coordinates"]
        centres.append((name, x, y))
    centres.sort()
    # Each ZIP area is cut between the village centres inside it, every point
    # to the nearest (Voronoi cells, in a plane scaled by K). Then each
    # village keeps only the connected piece holding its centre; every other
    # piece (a ZIP area with no centre, a stray sliver from a cut, the
    # detached part of 02467, the Waban enclave in Lower Falls) goes to the
    # neighbour it shares the longest border with, so every village is one
    # piece.
    def to_plane(g):
        return affinity.scale(g, xfact=K, yfact=1, origin=(0, 0))

    def from_plane(g):
        return affinity.scale(g, xfact=1 / K, yfact=1, origin=(0, 0))

    pts = {name: Point(x * K, y) for name, x, y in centres}

    def nearer(a, b):
        """The half of the plane nearer point a than point b."""
        dx, dy = b.x - a.x, b.y - a.y
        mx, my = (a.x + b.x) / 2, (a.y + b.y) / 2
        far = 10
        return Polygon([(mx - dy * far, my + dx * far), (mx + dy * far, my - dx * far),
                        (mx + dy * far - dx * far, my - dx * far - dy * far),
                        (mx - dy * far - dx * far, my + dx * far - dy * far)])

    pieces = []  # [polygon in the plane, village or None]
    for f in json.load(open(zips_path))["features"]:
        z = to_plane(shape(f["geometry"])).buffer(0)
        here = [n for n in pts if z.contains(pts[n])]
        if len(here) == 1:
            parts = [(z, here[0])]
        elif here:
            parts = []
            for n in here:
                cut = z
                for m in here:
                    if m != n:
                        cut = cut.intersection(nearer(pts[n], pts[m]))
                parts.append((cut, n))
        else:
            parts = [(z, None)]
        for g, n in parts:
            for poly in getattr(g, "geoms", [g]):
                if poly.geom_type == "Polygon" and poly.area > 0:
                    pieces.append([poly, n])
        print(f["properties"]["ZIPCODE"], here or "(no centre)")
    for pc in pieces:
        if pc[1] and not pc[0].buffer(1e-9).contains(pts[pc[1]]):
            pc[1] = None
    while any(pc[1] is None for pc in pieces):
        for pc in pieces:
            if pc[1] is not None:
                continue
            best, n = 0, None
            edge = pc[0].buffer(2e-6)
            for other in pieces:
                if other[1] is not None:
                    shared = edge.intersection(other[0].boundary).length
                    if shared > best:
                        best, n = shared, other[1]
            pc[1] = n
    villages = {}
    for name in pts:
        u = unary_union([pc[0].buffer(1e-9) for pc in pieces if pc[1] == name]).buffer(-1e-9)
        if u.geom_type != "Polygon":
            real = [g for g in u.geoms if g.area > 1e-10]
            u = real[0] if len(real) == 1 else u
        if u.geom_type != "Polygon":
            print("WARNING:", name, "in", len(u.geoms), "pieces; keeping the largest", [round(g.area * 111000 * 111000) for g in u.geoms])
            u = max(u.geoms, key=lambda g: g.area)
        villages[name] = from_plane(u)
    # Colours, as in a school atlas: villages that share a border (more than
    # a point) get different tints, from TINTS of them, chosen greedily with
    # the villages with the most neighbours first.
    TINTS = 5
    nbrs = {n: set() for n in villages}
    for a in villages:
        for b in villages:
            if a < b and villages[a].buffer(2e-6).intersection(villages[b].boundary).length > 1e-4:
                nbrs[a].add(b)
                nbrs[b].add(a)
    tint = {}
    for n in sorted(villages, key=lambda n: (-len(nbrs[n]), n)):
        used = {tint[m] for m in nbrs[n] if m in tint}
        tint[n] = min(t for t in range(TINTS) if t not in used)
    print("tints:", tint)
    rings = {}
    data = []
    for i, (name, x, y) in enumerate(centres):
        g = villages[name].simplify(TOL, preserve_topology=True)
        assert g.geom_type == "Polygon", name
        rs = [list(g.exterior.coords)] + [list(r.coords) for r in g.interiors]
        rings[name] = [list(villages[name].exterior.coords)]
        data.append({
            "id": "V%d" % (i + 1), "set": "villages", "name": name, "quiz": True, "cont": ["Newton"],
            "shape": ";".join(enc(r) for r in rs), "lx": round(x, 5), "ly": round(y, 5),
            "cx": round(x, 5), "cy": round(y, 5), "tint": tint[name],
        })
        print(name, "one piece,", len(rs) - 1, "holes")

    # The lines between villages: every edge of every village, kept where
    # another village's edge runs within NEAR_M of it (so not the city line).
    cell_deg = 0.002
    grid = {}
    for name in rings:
        for r in rings[name]:
            for i in range(len(r)):
                a, b = r[i - 1], r[i]
                for gx in range(int(min(a[0], b[0]) // cell_deg) - 1, int(max(a[0], b[0]) // cell_deg) + 2):
                    for gy in range(int(min(a[1], b[1]) // cell_deg) - 1, int(max(a[1], b[1]) // cell_deg) + 2):
                        grid.setdefault((gx, gy), []).append((name, a, b))

    def on_line(px, py):
        near = set()
        for name, a, b in grid.get((int(px // cell_deg), int(py // cell_deg)), []):
            if name not in near and seg_dist(px, py, a, b) < NEAR_M:
                near.add(name)
                if len(near) > 1:
                    return True
        return False
    # The second ring: the towns that border the first ring, other than
    # Newton. They are drawn and, once the map is zoomed out far enough to
    # see them (the page's code decides when), named at their middles.
    census = json.load(open(census_path))["features"]
    tshape = {f["properties"]["BASENAME"]: shape(f["geometry"]).buffer(0) for f in census}
    ring1 = unary_union([tshape[n] for n in NEIGHBOURS]).buffer(3e-4)
    ring2 = sorted(n for n, g in tshape.items()
                   if n not in NEIGHBOURS and n != "Newton" and g.intersection(ring1).area > 1e-6)
    print("second ring:", ring2)
    for f in census:
        b = f["properties"]["BASENAME"]
        if b in ring2:
            g = f["geometry"]
            polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
            t = tshape[b]
            # The Census writes "Winthrop Town" for a city with a town's name.
            name = b[:-5] if b.endswith(" Town") else b
            mid = (t if t.geom_type == "Polygon" else max(t.geoms, key=lambda q: q.area)).representative_point()
            data.append({
                "id": "N-" + b, "name": name, "quiz": False, "cont": [], "town": True, "ring": 2,
                "shape": "|".join(";".join(enc(r) for r in rs) for rs in polys),
                "lx": round(mid.x, 5), "ly": round(mid.y, 5), "label": name,
            })
            continue
        if b not in NEIGHBOURS:
            continue
        g = f["geometry"]
        polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
        # Its name goes in the part of the town on the map, a little way out
        # from Newton's edge; a town not on the map is not named.
        xs, ys = [p[0] for p in outer], [p[1] for p in outer]
        on_map = Polygon([(min(xs), min(ys)), (max(xs), min(ys)), (max(xs), max(ys)), (min(xs), max(ys))])
        city_shape = shape(city)
        band = shape(g).buffer(0).intersection(on_map).difference(city_shape.buffer(0.004))
        item = {
            "id": "N-" + b, "name": b, "quiz": False, "cont": [], "town": True,
            "shape": "|".join(";".join(enc(r) for r in rs) for rs in polys),
            "lx": polys[0][0][0][0], "ly": polys[0][0][0][1],
        }
        # The name sits straight out from the middle of the town's border
        # with Newton, OUT degrees beyond it (less if the town is too thin
        # there), so it reads as the town next door at that point.
        kx = math.cos(math.radians(42.33))
        town_shape = shape(g).buffer(0)
        where = town_shape.intersection(on_map)
        edge = town_shape.intersection(city_shape.buffer(0.002))
        lp = None
        if not edge.is_empty and not where.is_empty:
            piece = max(getattr(edge, "geoms", [edge]), key=lambda q: q.area)
            bx, by = piece.centroid.x, piece.centroid.y
            cc = city_shape.centroid
            ux, uy = (bx - cc.x) * kx, by - cc.y
            n = math.hypot(ux, uy)
            ux, uy = ux / n / kx, uy / n
            for d in (OUT, OUT * 0.8, OUT * 1.25, OUT * 0.6, OUT * 1.5, OUT * 0.4):
                q = Point(bx + ux * d, by + uy * d)
                if where.contains(q) and q.distance(city_shape) > 0.004:
                    lp = q
                    break
        if lp is None and not band.is_empty and band.area > 1e-6:
            lp = max(getattr(band, "geoms", [band]), key=lambda q: q.area).representative_point()
        if lp is None:
            # Off the map at first (Dedham): named with the second ring.
            mid = town_shape.representative_point() if town_shape.geom_type == "Polygon" else \
                max(town_shape.geoms, key=lambda q: q.area).representative_point()
            item.update({"lx": round(mid.x, 5), "ly": round(mid.y, 5), "label": b, "ring": 2})
        if lp is not None:
            # Zoomed out, the name slides to the middle of the town.
            mid = town_shape.representative_point() if town_shape.geom_type == "Polygon" else \
                max(town_shape.geoms, key=lambda q: q.area).representative_point()
            item.update({"lx": round(lp.x, 5), "ly": round(lp.y, 5), "label": b,
                         "mx": round(mid.x, 5), "my": round(mid.y, 5)})
        data.append(item)
        print("town", b, "named" if "label" in item else "off the map")
    # Parks and water, drawn over the villages and named when big. Areas in
    # square metres; only what lies within 600 m of the city is kept.
    near_city = shape(city).buffer(0.0075)
    m2 = 111320 * 111320 * K
    for kind, path in (("water", water_path), ("park", parks_path)):
        groups = {}
        for f in json.load(open(path))["features"]:
            if not f["geometry"]:
                continue
            p = f["properties"]
            nm = (p.get("NAME") or p.get("Name") or "").strip()
            if kind == "park" and (not nm or any(w in nm for w in NOT_PARKS)):
                continue
            g = shape(f["geometry"]).buffer(0)
            if not g.intersects(near_city):
                continue
            key = nm if kind == "park" or nm == "Charles River" else "%s#%d" % (nm, p["OBJECTID"])
            groups.setdefault(key, []).append(g)
        n = 0
        for key, gs in sorted(groups.items()):
            name = key.split("#")[0]
            g = unary_union(gs).intersection(near_city)
            area = g.area * m2
            if area < (WATER_M2 if kind == "water" else PARK_M2) and name != "Charles River":
                continue
            g = g.simplify(TOL / 2, preserve_topology=True)
            polys = [q for q in getattr(g, "geoms", [g]) if q.geom_type == "Polygon" and q.area * m2 > 2000]
            if not polys:
                continue
            n += 1
            biggest = max(polys, key=lambda q: q.area)
            lp = biggest.representative_point()
            item = {
                "id": "%s%d" % ("W" if kind == "water" else "P", n), "name": name or "A pond",
                "quiz": False, "cont": [], "deco": kind,
                "shape": "|".join(";".join(enc(list(r.coords)) for r in [q.exterior] + list(q.interiors)) for q in polys),
                "lx": round(lp.x, 5), "ly": round(lp.y, 5),
            }
            # A name that holds a village's (Chestnut Hill Reservoir) is left
            # off, since it would say where the village is.
            if name and area >= (WATER_LABEL_M2 if kind == "water" else PARK_LABEL_M2) and \
                    not any(v.lower() in name.lower() for v in villages):
                item["label"] = name
            data.append(item)
            print(kind, name, round(area), "m2", "(named)" if "label" in item else "")

    segs = {}
    majors = set()
    along = {}  # street name: [metres along a village line, best run, its length]
    for f in json.load(open(streets_path))["features"]:
        g = f["geometry"]
        parts = [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]
        nm = f["properties"]["NAME"]
        segs.setdefault(nm, []).extend(parts)
        if f["properties"]["TYPE"] == "Major":
            majors.add(nm)
        if f["properties"]["TYPE"] not in ("Major", "Minor"):
            continue
        for line in parts:
            run = []
            for i in range(1, len(line)):
                a, b = line[i - 1], line[i]
                m = math.hypot((b[0] - a[0]) * K, b[1] - a[1]) * 111320
                n = max(1, int(m // 10))
                ok = sum(on_line(a[0] + (b[0] - a[0]) * (j + 0.5) / n, a[1] + (b[1] - a[1]) * (j + 0.5) / n) for j in range(n))
                rec = along.setdefault(nm, [0, None, 0])
                rec[0] += m * ok / n
                if ok * 2 > n:
                    run.append((a, b, m))
                if run and (ok * 2 <= n or i == len(line) - 1):
                    total = sum(r[2] for r in run)
                    if total > rec[2]:
                        rec[1], rec[2] = [r[0] for r in run] + [run[-1][1]], total
                    run = []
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
    drawn = {k for k, _, _, _ in STREETS}
    edges = sorted((v[0], k) for k, v in along.items()
                   if v[0] >= BOUNDARY_M and v[2] >= RUN_M and k in majors and k not in drawn and "CARRIAGE" not in k)
    for i, (m, key) in enumerate(reversed(edges)):
        parts = chains(segs[key])
        parts = [dp(c, TOL / 2) for c in parts if length(c) > 0.0005]
        run = along[key][1]
        mid = run[len(run) // 2] if len(run) > 2 else ((run[0][0] + run[-1][0]) / 2, (run[0][1] + run[-1][1]) / 2)
        lx, ly, rot = anchor(parts, mid)
        label = title(key)
        data.append({
            "id": "E%d" % (i + 1), "set": "streets", "name": label, "quiz": False, "cont": [],
            "ref": True, "edge": True, "line": "|".join(enc(c) for c in parts),
            "lx": round(lx, 5), "ly": round(ly, 5), "label": label, "rot": round(rot, 1),
        })
        print("boundary:", label, round(m), "m")
    xs = [p[0] for p in outer]
    ys = [p[1] for p in outer]
    pad = 0.006
    box = [round(min(xs) - pad, 4), round(max(xs) + pad, 4), round(min(ys) - pad, 4), round(max(ys) + pad, 4)]
    # Massachusetts and the states round it, under everything, so the map
    # zoomed right out shows the state, its neighbours and the ocean. They
    # are cut to STATE_BOX, which holds Massachusetts with a margin.
    STATE_NAMES = {"MA": "Massachusetts", "NH": "New Hampshire", "VT": "Vermont", "NY": "New York",
                   "CT": "Connecticut", "RI": "Rhode Island", "ME": "Maine",
                   "NJ": "New Jersey", "PA": "Pennsylvania"}
    STATE_BOX = Polygon([(-76.5, 39.8), (-68.5, 39.8), (-68.5, 44.6), (-76.5, 44.6)])
    states = []
    for f in json.load(open(states_path))["features"]:
        ab = f["properties"]["STUSAB"]
        g = shape(f["geometry"]).buffer(0).intersection(STATE_BOX).simplify(0.002, preserve_topology=True)
        if g.is_empty:
            continue
        parts = [q for q in getattr(g, "geoms", [g]) if q.geom_type == "Polygon" and q.area > 2e-5]
        big = max(parts, key=lambda q: q.area)
        lp = big.representative_point()
        if ab == "MA":
            lp = Point(-72.2, 42.42)  # central Massachusetts, clear of Boston
        states.append({
            "id": "S-" + ab, "name": STATE_NAMES[ab], "quiz": False, "cont": [], "state": True,
            "shape": "|".join(";".join(enc(list(r.coords)) for r in [q.exterior] + list(q.interiors)) for q in parts),
            "lx": round(lp.x, 4), "ly": round(lp.y, 4), "label": STATE_NAMES[ab],
        })
    data = states + data
    out = {"scale": SCALE,
           "views": {"Newton": {"box": box, "lon0": round((box[0] + box[1]) / 2, 4), "lat0": round((box[2] + box[3]) / 2, 4)}},
           "viewNames": ["Newton"],
           "sets": [{"key": "villages", "label": "Villages", "one": "village", "many": "villages"}],
           "key": "geo-newton-settings", "learnPlain": True, "maxOut": 30, "data": data}
    with open(dst, "w", encoding="utf-8") as fh:
        fh.write("/* Generated by _scripts/build-newton.py from the City of Newton's village\n"
                 "   centres and boundary, and Census town shapes. Do not edit by hand. */\n")
        fh.write("window.GEO_QUIZ = ")
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write(";\n")
    print(len(centres), "villages")


if __name__ == "__main__":
    main(*sys.argv[1:10])
