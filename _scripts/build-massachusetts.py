"""Build geography/massachusetts-data.js for the Massachusetts map quiz.

Usage (download into a fresh directory, then run from the repository, with
a Python that has shapely, for colouring neighbours apart):

    U1=https://services1.arcgis.com/hGdibHYSPO59RG1h/arcgis/rest/services
    curl -s "$U1/Massachusetts_Municipalities/FeatureServer/1/query" \
      --data "where=1%3D1&outFields=TOWN,TOWN_ID,TYPE,COUNTY,POP2020&returnGeometry=true&outSR=4326&maxAllowableOffset=0.0006&geometryPrecision=5&orderByFields=TOWN_ID&resultOffset=0&resultRecordCount=50&f=geojson"
    # (from layer Massachusetts_Municipalities/FeatureServer/1, in pages of 50
    # with resultOffset, joined into one FeatureCollection as towns.geojson;
    # only its attributes are used)
    curl -s "https://tigerweb.geo.census.gov/arcgis/rest/services/Generalized_ACS2025/Places_CouSub_ConCity_SubMCD/MapServer/7/query" \
      --data "where=GEOID+LIKE+%2725%25%27&outFields=BASENAME,GEOID&returnGeometry=true&outSR=4326&maxAllowableOffset=0.0004&geometryPrecision=5&f=geojson" \
      -o shapes.geojson
    curl -s "https://services.arcgis.com/c5WwApDsDjRhIVkH/arcgis/rest/services/MAPC_Towns_poly_2025/FeatureServer/0/query?where=1%3D1&outFields=muni_id,municipal&returnGeometry=false&f=json" \
      -o mapc.json
    # roads: the MassDOT Roads layer, $U1/MassDOTRoads_gdb/FeatureServer/0, every
    # segment whose RT_NUMBER or ALTRTNUM1-3 is one of ROUTES below, fields
    # RT_NUMBER, ROUTE_SYSTEM, ALTRTNUM1-3, ALTRT1TYPE, ROUTE_DIRECTION, as GeoJSON
    # in EPSG:4326 with maxAllowableOffset=0.0004, paged 2000 at a time.
    # rivers: USGS National Hydrography, hydro.nationalmap.gov nhd/MapServer/4
    # (Flowline - Small Scale), GNIS_NAME in RIVERS below, in the box
    # -73.6,41.2,-69.8,42.95, outSR=4326, maxAllowableOffset=0.0003.
    # lakes: the same service, layer 10 (Waterbody - Small Scale), AREASQKM
    # of 2.5 or more, same box. parks: MassGIS Protected and Recreational
    # OpenSpace, arcgisserver.digital.mass.gov AGOL/openspace/FeatureServer/0,
    # SITE_NAME in PARKS below, outSR=4326, maxAllowableOffset=0.0002, pages
    # of 2000 joined. neighbourhoods: City of Boston, Boston_Neighborhoods_BPDA
    # (services.arcgis.com/sFnw0xNflSi8J0uh), field Name, outSR=4326.
    python3 -I _scripts/build-massachusetts.py towns.geojson shapes.geojson mapc.json roads.geojson \
        rivers.geojson lakes.geojson parks.geojson boston-neighborhoods.geojson geography/massachusetts-data.js

Sources, all public:
- Towns: shapes from the US Census Bureau's 1:500,000 cartographic county
  subdivisions, which are clipped to the shoreline; type, county and 2020
  population from MassGIS, Massachusetts Municipalities. Islands under MIN_AREA are dropped
  unless they are a town's largest piece, and outlines are simplified
  (Douglas-Peucker, TOL degrees).
- Metro Boston: the 101 member cities and towns of the Metropolitan Area
  Planning Council (MAPC), from MAPC's own layer.
- Roads: MassDOT Roads via MassGIS. A road piece that carries two routes
  (I-95 and Route 128, say) counts for both. Divided highways are drawn from
  one carriageway (northbound or eastbound) only.

- Rivers, lakes and parks: drawn for reference, not asked. Rivers and the
  bigger lakes from the USGS National Hydrography Dataset; a short list of
  large or well-known parks, state forests and reservations from MassGIS
  open space. A name holding a town's name (Westfield River, Savoy Mountain
  State Forest) is shown in Learn it only, since it would give the town away.
- Boston's neighbourhoods: the Boston Planning and Development Agency's 26,
  drawn as dashed lines and names that show once the map is zoomed in.

Coordinates are stored in ten-thousandths of a degree, delta-encoded, in the
format the quiz code reads: polygons or lines split by "|", rings by ";",
numbers by ",".
"""
import json
import math
import sys

SCALE = 10000
TOL = 0.0004
MIN_AREA = 1.2e-5  # square degrees, about 0.1 square kilometres
ROUTES = [  # (system, number, name, other names, spoken)
    ("I", "90", "I-90 (Mass Pike)", ["Mass Pike", "Massachusetts Turnpike", "Pike", "the Pike", "I-90", "Interstate 90", "90"], "Interstate 90, the Mass Pike"),
    ("I", "93", "I-93", ["Interstate 93", "93"], None),
    ("I", "95", "I-95", ["Interstate 95", "95"], None),
    ("I", "495", "I-495", ["Interstate 495", "495"], None),
    ("I", "290", "I-290", ["Interstate 290", "290"], None),
    ("I", "190", "I-190", ["Interstate 190", "190"], None),
    ("I", "195", "I-195", ["Interstate 195", "195"], None),
    ("I", "295", "I-295", ["Interstate 295", "295"], None),
    ("I", "395", "I-395", ["Interstate 395", "395"], None),
    ("I", "91", "I-91", ["Interstate 91", "91"], None),
    ("I", "291", "I-291", ["Interstate 291", "291"], None),
    ("I", "391", "I-391", ["Interstate 391", "391"], None),
    ("I", "84", "I-84", ["Interstate 84", "84"], None),
    ("US", "1", "US 1", ["Route 1", "US Route 1", "1"], "U.S. Route 1"),
    ("US", "3", "US 3", ["US Route 3"], "U.S. Route 3"),
    ("US", "5", "US 5", ["Route 5", "US Route 5", "5"], "U.S. Route 5"),
    ("US", "6", "US 6", ["Route 6", "US Route 6", "Mid-Cape Highway", "6"], "U.S. Route 6"),
    ("US", "7", "US 7", ["Route 7", "US Route 7", "7"], "U.S. Route 7"),
    ("US", "20", "US 20", ["Route 20", "US Route 20", "20"], "U.S. Route 20"),
    ("US", "44", "US 44", ["Route 44", "US Route 44", "44"], "U.S. Route 44"),
    ("US", "202", "US 202", ["Route 202", "US Route 202", "202"], "U.S. Route 202"),
    ("SR", "1A", "Route 1A", ["1A"], None),
    ("SR", "2", "Route 2", ["2"], None),
    ("SR", "2A", "Route 2A", ["2A"], None),
    ("SR", "3", "Route 3", ["Pilgrims Highway"], None),
    ("SR", "3A", "Route 3A", ["3A"], None),
    ("SR", "6A", "Route 6A", ["6A"], None),
    ("SR", "9", "Route 9", ["9"], None),
    ("SR", "16", "Route 16", ["16"], None),
    ("SR", "24", "Route 24", ["24"], None),
    ("SR", "25", "Route 25", ["25"], None),
    ("SR", "28", "Route 28", ["28"], None),
    ("SR", "128", "Route 128", ["128", "Yankee Division Highway"], None),
    ("SR", "140", "Route 140", ["140"], None),
    ("SR", "146", "Route 146", ["146"], None),
]
RIVERS = ["Connecticut River", "Merrimack River", "Charles River", "Mystic River", "Neponset River",
          "Concord River", "Sudbury River", "Assabet River", "Nashua River", "Blackstone River",
          "Taunton River", "Housatonic River", "Deerfield River", "Westfield River", "Chicopee River",
          "Millers River", "Ware River", "Ipswich River", "Shawsheen River", "Hoosic River"]
# Parks: MassGIS site name, and the name shown, where shorter.
PARKS = {
    "Cape Cod National Seashore": None, "October Mountain State Forest": None,
    "Savoy Mountain State Forest": None, "Mount Greylock State Reservation": "Mount Greylock",
    "Myles Standish State Forest": None, "Beartown State Forest": None, "Pittsfield State Forest": None,
    "Mohawk Trail State Forest": None, "Douglas State Forest": None, "Blue Hills Reservation": "Blue Hills",
    "Freetown-Fall River State Forest": None, "Manuel F. Correllus State Forest": "Correllus State Forest",
    "Mount Holyoke Range State Park": "Mount Holyoke Range", "Leominster State Forest": None,
    "Parker River National Wildlife Refuge": "Parker River Wildlife Refuge", "Wompatuck State Park": None,
    "Great Meadows National Wildlife Refuge": "Great Meadows", "Harold Parker State Forest": None,
    "Middlesex Fells Reservation": "Middlesex Fells", "City and LWSC - Lynn Woods CR": "Lynn Woods",
    "Nickerson State Park": None, "Mount Tom State Reservation": "Mount Tom",
    "Wachusett Mountain State Reservation": "Wachusett Mountain", "Borderland State Park": None,
    "Walden Pond State Reservation": "Walden Pond", "Minute Man National Historical Park": "Minute Man Park",
    "Franklin Park": None, "Arnold Arboretum I": "Arnold Arboretum", "Arnold Arboretum II": "Arnold Arboretum",
    "Breakheart Reservation": None, "Boston Common": None, "Boston Public Garden": "Public Garden",
    "Mount Washington State Forest": None, "Erving State Forest": None, "Wendell State Forest": None,
    "Warwick State Forest": None,
}
# Lakes of LAKE_KM2 or more inside the state are drawn; these are named.
# The USGS layer leaves the two biggest unnamed, so they are found by a
# point inside each.
LAKE_KM2 = 2.5
# Boston neighbourhoods known by another name: the BPDA's "South Boston
# Waterfront" is what nearly everyone calls the Seaport.
NBHD_RENAME = {"South Boston Waterfront": "Seaport"}
LAKE_NAMES = [("Quabbin Reservoir", (-72.30, 42.40)), ("Wachusett Reservoir", (-71.74, 42.37)),
              ("Assawompset Pond", (-70.916, 41.834))]
ALT_TYPE = {1: "I", 2: "US", 3: "SR"}
I_NUMS = {r[1] for r in ROUTES if r[0] == "I"}
US_NUMS = {r[1] for r in ROUTES if r[0] == "US"}
MAPC_NAMES = {"Manchester": "Manchester-by-the-Sea"}
# Metro Boston in parts, so a round need not hold all 101 towns: MAPC's
# eight subregions, as listed on https://2024.mapc.org/subregions. MAPC puts
# a few towns in two subregions; each is kept in one here: Medford, Milton
# and Needham in the Inner Core rather than Three Rivers, Dover in Three
# Rivers rather than the Southwest, Sherborn in the Southwest rather than
# MetroWest, and Dedham in Three Rivers (MAPC's Inner Core page also lists
# it). Medfield, missing from that page, is in Three Rivers, as the Boston
# Region MPO lists it (https://ctps.org/mpo_communities). Listed from the
# centre, then clockwise from the north.
SUBREGIONS = [
    ("ICC", "Inner Core: Boston and round it", "Arlington Belmont Boston Brookline Cambridge Chelsea Everett Lynn Malden Medford Melrose Milton Needham Newton Quincy Revere Saugus Somerville Waltham Watertown Winthrop"),
    ("NSPC", "North Suburban: north", "Burlington Lynnfield North_Reading Reading Stoneham Wakefield Wilmington Winchester Woburn"),
    ("NSTF", "North Shore: northeast", "Beverly Danvers Essex Gloucester Hamilton Ipswich Manchester-by-the-Sea Marblehead Middleton Nahant Peabody Rockport Salem Swampscott Topsfield Wenham"),
    ("SSC", "South Shore: southeast", "Braintree Cohasset Duxbury Hanover Hingham Holbrook Hull Marshfield Norwell Pembroke Rockland Scituate Weymouth"),
    ("TRIC", "Three Rivers: south", "Canton Dedham Dover Foxborough Medfield Norwood Randolph Sharon Stoughton Walpole Westwood"),
    ("SWAP", "Southwest", "Bellingham Franklin Hopkinton Medway Milford Millis Norfolk Sherborn Wrentham"),
    ("MWRC", "MetroWest: west", "Ashland Framingham Holliston Marlborough Natick Southborough Wayland Wellesley Weston"),
    ("MAGIC", "Minuteman: northwest", "Acton Bedford Bolton Boxborough Carlisle Concord Hudson Lexington Lincoln Littleton Maynard Stow Sudbury"),
]


def title(s):
    out = []
    for w in s.lower().split(" "):
        out.append("-".join(p if p in ("by", "the") and i else p.capitalize() for i, p in enumerate(w.split("-"))))
    return " ".join(out)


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
    """Simplify a closed ring: split it at the point farthest from its start,
    since a ring's first and last points are the same."""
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


def polys_of(g):
    return [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]


def ring_area(r):
    a = 0
    for i in range(len(r)):
        x1, y1 = r[i - 1]
        x2, y2 = r[i]
        a += x1 * y2 - x2 * y1
    return a / 2


def inside(x, y, rings):
    n = 0
    for r in rings:
        for i in range(len(r)):
            x1, y1 = r[i - 1]
            x2, y2 = r[i]
            if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
                n += 1
    return n % 2 == 1


def edge_dist(x, y, rings, k):
    best = 1e9
    for r in rings:
        for i in range(len(r)):
            x1, y1 = r[i - 1]
            x2, y2 = r[i]
            ax, ay, bx, by, px = x1 * k, y1, x2 * k, y2, x * k
            dx, dy = bx - ax, by - ay
            t = max(0, min(1, ((px - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy or 1e-12)))
            best = min(best, math.hypot(px - ax - t * dx, y - ay - t * dy))
    return best


def label_point(rings, k):
    """The point of the largest polygon farthest from its edges, on a grid."""
    xs = [p[0] for p in rings[0]]
    ys = [p[1] for p in rings[0]]
    best, bp = -1, (sum(xs) / len(xs), sum(ys) / len(ys))
    for i in range(1, 24):
        for j in range(1, 24):
            x = min(xs) + (max(xs) - min(xs)) * i / 24
            y = min(ys) + (max(ys) - min(ys)) * j / 24
            if inside(x, y, rings):
                d = edge_dist(x, y, rings, k)
                if d > best:
                    best, bp = d, (x, y)
    return bp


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
            for j in starts.get(key(line[-1]), []):
                if j not in used:
                    used.add(j); line += segs[j][1:]; grew = True; break
            if grew:
                continue
            for j in ends.get(key(line[0]), []):
                if j not in used:
                    used.add(j); line = segs[j][:-1] + line; grew = True; break
        out.append(line)
    return out


def nature(shapes, town_names, rivers_path, lakes_path, parks_path, nbhd_path):
    """Rivers, lakes, parks and Boston's neighbourhoods, for reference."""
    from shapely.geometry import LineString, Point, shape as to_shape
    from shapely.ops import linemerge, unary_union
    import re
    k = math.cos(math.radians(42.1))
    state = unary_union([to_shape(g).buffer(0) for g in shapes.values()])
    within = state.buffer(0.002)
    town_re = re.compile(r"\b(%s)\b" % "|".join(re.escape(n) for n in sorted(town_names, key=len, reverse=True)))

    def hint(name):
        return bool(town_re.search(name))

    def polys_enc(g, tol, min_area):
        g = g.simplify(tol, preserve_topology=True)
        ps = [q for q in getattr(g, "geoms", [g]) if q.geom_type == "Polygon" and q.area >= min_area]
        return ps, "|".join(";".join(enc(list(r.coords)) for r in [q.exterior] + [i for i in q.interiors if Polygon_area(i) >= min_area]) for q in ps)

    def Polygon_area(ring):
        return abs(ring_area(list(ring.coords)))

    out = []
    # Lakes
    n = 0
    for f in json.load(open(lakes_path))["features"]:
        p = f["properties"]
        if p["FTYPE"] != "LakePond" or not f["geometry"]:
            continue
        g = to_shape(f["geometry"]).buffer(0).intersection(state)
        if g.area * 111.32 ** 2 * k < LAKE_KM2:
            continue
        ps, enc_ = polys_enc(g, 0.0004, 2e-6)
        if not ps:
            continue
        n += 1
        big = max(ps, key=lambda q: q.area)
        lp = big.representative_point()
        item = {"id": "W%d" % n, "name": "Lake", "quiz": False, "cont": [], "deco": "water", "shape": enc_,
                "lx": round(lp.x, 4), "ly": round(lp.y, 4)}
        for nm, pt in LAKE_NAMES:
            if g.contains(Point(pt)):
                item["label"] = nm
        out.append(item)
        print("lake", item.get("label", (p["GNIS_NAME"] or "").strip()), round(g.area * 111.32 ** 2 * k, 1), "km2")
    # Parks, each site's pieces joined
    sites = {}
    for f in json.load(open(parks_path))["features"]:
        if not f["geometry"]:
            continue
        nm = f["properties"]["SITE_NAME"]
        label = PARKS[nm] or nm
        sites.setdefault(label, []).append(to_shape(f["geometry"]).buffer(0))
    assert len(sites) == len(set(v or k_ for k_, v in PARKS.items())), set(v or k_ for k_, v in PARKS.items()) - set(sites)
    for i, (label, gs) in enumerate(sorted(sites.items())):
        g = unary_union(gs).buffer(0.0003).buffer(-0.0003).intersection(within)
        ps, enc_ = polys_enc(g, 0.0002, 4e-7)
        big = max(ps, key=lambda q: q.area)
        lp = big.representative_point()
        item = {"id": "P%d" % (i + 1), "name": label, "quiz": False, "cont": [], "deco": "park", "shape": enc_,
                "lx": round(lp.x, 4), "ly": round(lp.y, 4), "label": label}
        if hint(label):
            item["hint"] = True
        out.append(item)
        print("park", label, len(ps), "pieces", "(Learn it only)" if hint(label) else "")
    # Boston's neighbourhoods: a name for each, and the lines between them:
    # only where two meet, so not along the shore and piers, and not along
    # the town's own edge.
    boston = to_shape(shapes["BOSTON"]).buffer(0)
    nb = [(NBHD_RENAME.get(f["properties"]["Name"], f["properties"]["Name"]), to_shape(f["geometry"]).buffer(0)) for f in json.load(open(nbhd_path))["features"]]
    edge = boston.boundary.buffer(0.0012)
    shared = []
    for i, (_, g) in enumerate(nb):
        others = unary_union([h for j, (_, h) in enumerate(nb) if j != i]).buffer(0.0003)
        shared.append(g.boundary.intersection(others))
    inner = unary_union(shared).difference(edge).intersection(boston.buffer(0.001))
    inner = linemerge(inner) if inner.geom_type == "MultiLineString" else inner
    parts = [list(l.simplify(0.00008).coords) for l in getattr(inner, "geoms", [inner]) if l.length > 0.0004]
    for i, (name, g) in enumerate(sorted(nb)):
        if name == "Harbor Islands":
            continue
        land = g.intersection(boston)
        land = land if not land.is_empty else g
        big = max(getattr(land, "geoms", [land]), key=lambda q: q.area)
        lp = big.representative_point() if big.geom_type == "Polygon" else land.representative_point()
        ps, enc_ = polys_enc(land, 0.0002, 2e-7)
        out.append({"id": "N%d" % (i + 1), "name": name, "quiz": False, "cont": [], "deco": "nbhd", "shape": enc_,
                    "lx": round(lp.x, 4), "ly": round(lp.y, 4), "label": name})
    out.append({"id": "N-lines", "name": "Boston neighbourhood lines", "quiz": False, "cont": [], "deco": "nbhdline",
                "line": "|".join(enc(c) for c in parts), "lx": -71.06, "ly": 42.33})
    # Rivers, joined end to end, clipped to the state
    segs = {}
    for f in json.load(open(rivers_path))["features"]:
        g = f["geometry"]
        if not g:
            continue
        lines = [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]
        segs.setdefault(f["properties"]["GNIS_NAME"], []).extend([[tuple(pt[:2]) for pt in l] for l in lines])
    assert sorted(segs) == sorted(RIVERS), set(RIVERS) ^ set(segs)
    for i, name in enumerate(RIVERS):
        merged = linemerge([LineString(c) for c in chains(segs[name]) if len(c) > 1])
        clipped = merged.intersection(within)
        pieces = [l for l in getattr(clipped, "geoms", [clipped]) if l.geom_type == "LineString" and l.length > 0.01]
        pieces = [dp(list(l.coords), 0.0003) for l in pieces]
        longest = max(pieces, key=lambda c: sum(math.hypot((c[j][0] - c[j - 1][0]) * k, c[j][1] - c[j - 1][1]) for j in range(1, len(c))))
        # The label at the middle of the longest piece, along it.
        j = len(longest) // 2
        a, b = longest[max(0, j - 2)], longest[min(len(longest) - 1, j + 2)]
        ang = math.degrees(math.atan2(-(b[1] - a[1]), (b[0] - a[0]) * k))
        ang = ang - 180 if ang > 90 else ang + 180 if ang <= -90 else ang
        item = {"id": "V%d" % (i + 1), "name": name, "quiz": False, "cont": [], "deco": "river",
                "line": "|".join(enc(c) for c in pieces), "lx": round(longest[j][0], 4), "ly": round(longest[j][1], 4),
                "label": name, "rot": round(ang, 1)}
        if hint(name):
            item["hint"] = True
        out.append(item)
        print("river", name, len(pieces), "pieces", sum(len(c) for c in pieces), "points", "(Learn it only)" if hint(name) else "")
    return out


def main(towns_path, shapes_path, mapc_path, roads_path, rivers_path, lakes_path, parks_path, nbhd_path, dst):
    k = math.cos(math.radians(42.1))
    mapc = {MAPC_NAMES.get(f["attributes"]["municipal"], f["attributes"]["municipal"]).upper()
            for f in json.load(open(mapc_path))["features"]}
    # Shapes from the Census, clipped to the shore; matched to MassGIS by name.
    # The Census adds " Town" to the names of cities that keep a town form.
    attrs = {f["properties"]["TOWN"]: f["properties"] for f in json.load(open(towns_path))["features"]}
    shapes = {}
    for f in json.load(open(shapes_path))["features"]:
        b = f["properties"]["BASENAME"].upper()
        if b not in attrs and b.endswith(" TOWN"):
            b = b[:-5]
        assert b in attrs, b
        shapes[b] = f["geometry"]
    assert len(shapes) == len(attrs) == 351
    towns, metro_rings = [], []
    for name_uc, p in sorted(attrs.items()):
        polys = sorted(polys_of(shapes[name_uc]), key=lambda rs: -abs(ring_area(rs[0])))
        polys = [polys[0]] + [rs for rs in polys[1:] if abs(ring_area(rs[0])) >= MIN_AREA]
        polys = [[dp_ring(r, TOL) for r in rs if r is rs[0] or abs(ring_area(r)) >= MIN_AREA] for rs in polys]
        polys = [[r for r in rs if len(r) >= 4] for rs in polys]
        metro = p["TOWN"] in mapc
        if metro:
            metro_rings.append(polys)
        lx, ly = label_point(polys[0], k)
        kind = {"C": "city", "T": "town", "TC": "city"}[p["TYPE"]]
        name = title(p["TOWN"])
        towns.append({
            "id": "T%d" % p["TOWN_ID"], "set": "towns", "name": name, "quiz": True,
            "cont": ["Massachusetts"] + (["Metro Boston"] if metro else []),
            "info": "A %s in %s County, %s people in 2020." % (kind, title(p["COUNTY"]), format(p["POP2020"], ",")),
            "pop": p["POP2020"],
            "shape": "|".join(";".join(enc(r) for r in rs) for rs in polys),
            "lx": round(lx, 4), "ly": round(ly, 4),
        })
    assert len(towns) == 351, len(towns)

    # Colours, as in a school atlas: towns that share a border get different
    # tints, from at most TINTS. The Census shapes are generalized one town
    # at a time, so neighbours do not share their points exactly; instead
    # two towns are neighbours when their outlines, each widened by NEAR
    # degrees, overlap by more than a corner would (TOUCH square degrees,
    # a strip about 150 m long). Colouring is DSatur: the town with the most
    # differently coloured neighbours goes next, ties to most neighbours.
    # This step needs shapely.
    from shapely.geometry import shape as to_shape
    from shapely.strtree import STRtree
    TINTS, NEAR, TOUCH = 5, 3e-4, 1e-6
    order = sorted(attrs)
    wide = [to_shape(shapes[n]).buffer(0).buffer(NEAR) for n in order]
    tree = STRtree(wide)
    nbrs = {n: set() for n in attrs}
    for i, g in enumerate(wide):
        for j in tree.query(g):
            j = int(j)
            if j > i and g.intersection(wide[j]).area > TOUCH:
                nbrs[order[i]].add(order[j])
                nbrs[order[j]].add(order[i])
    tint = {}
    while len(tint) < len(attrs):
        n = max((m for m in attrs if m not in tint),
                key=lambda m: (len({tint[o] for o in nbrs[m] if o in tint}), len(nbrs[m]), m))
        used = {tint[o] for o in nbrs[n] if o in tint}
        tint[n] = min(t for t in range(TINTS) if t not in used)
    for t in towns:
        t["tint"] = tint[t["name"].upper() if t["name"].upper() in tint else [k for k in attrs if title(k) == t["name"]][0]]
    print("tints used:", sorted(set(tint.values())), "towns with no neighbour:", [n for n in nbrs if not nbrs[n]])
    assert sum("Metro Boston" in t["cont"] for t in towns) == 101

    segs = {(r[0], r[1]): [] for r in ROUTES}
    for f in json.load(open(roads_path))["features"]:
        p = f["properties"]
        if p["ROUTE_DIRECTION"] in ("SB", "WB") or not f["geometry"]:
            continue
        g = f["geometry"]
        lines = [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]
        lat = lines[0][0][1]
        on = set()
        on.add((p["ROUTE_SYSTEM"], p["RT_NUMBER"]))
        for n, alt in enumerate(("ALTRTNUM1", "ALTRTNUM2", "ALTRTNUM3")):
            num = p[alt]
            if not num:
                continue
            if n == 0 and p["ALTRT1TYPE"] in ALT_TYPE:
                sys_ = ALT_TYPE[p["ALTRT1TYPE"]]
            elif num in I_NUMS:
                sys_ = "I"
            elif num == "3":
                sys_ = "US" if lat > 42.37 else "SR"
            else:
                sys_ = "US" if num in US_NUMS else "SR"
            on.add((sys_, num))
        for r in on:
            if r in segs:
                segs[r] += [[tuple(pt) for pt in l] for l in lines]

    def in_metro(x, y):
        return any(inside(x, y, rs) for polys in metro_rings for rs in polys)

    roads = []
    for sys_, num, name, alt, spoken in ROUTES:
        parts = [dp(c, 0.0003) for c in chains(segs[(sys_, num)])]
        parts = [c for c in parts if len(c) > 1]
        assert parts, name
        pts = [pt for c in parts for pt in c]
        metro = any(in_metro(*pt) for pt in pts[::7])
        longest = max(parts, key=len)
        mx, my = longest[len(longest) // 2]
        roads.append({
            "id": "R-%s-%s" % (sys_, num), "set": "roads", "name": name, "quiz": True, "alt": alt,
            "say": spoken or name, "cont": ["Massachusetts"] + (["Metro Boston"] if metro else []),
            "line": "|".join(enc(c) for c in parts), "lx": round(mx, 4), "ly": round(my, 4),
            "major": sys_ == "I",
        })
        print(name, len(parts), "pieces", len(pts), "points", "metro" if metro else "")

    def box(items):
        xs, ys = [], []
        for t in items:
            for poly in t["shape"].split("|"):
                for ring in poly.split(";"):
                    n = list(map(int, ring.split(",")))
                    x = y = 0
                    for i in range(0, len(n), 2):
                        x += n[i]; y += n[i + 1]
                        xs.append(x / SCALE); ys.append(y / SCALE)
        pad = 0.03
        return [round(min(xs) - pad, 3), round(max(xs) + pad, 3), round(min(ys) - pad, 3), round(max(ys) + pad, 3)]

    sub = {}
    for key, _, names in SUBREGIONS:
        for n in names.split():
            assert n.replace("_", " ") not in sub, n
            sub[n.replace("_", " ")] = key
    metro_towns = [t for t in towns if "Metro Boston" in t["cont"]]
    assert sorted(sub) == sorted(t["name"] for t in metro_towns), set(sub) ^ {t["name"] for t in metro_towns}
    for t in metro_towns:
        t["grp"] = sub[t["name"]]
    groups = [{"key": key, "label": label, "box": box([t for t in metro_towns if t["grp"] == key])}
              for key, label, _ in SUBREGIONS]

    views = {}
    for v, items in (("Metro Boston", [t for t in towns if "Metro Boston" in t["cont"]]), ("Massachusetts", towns)):
        b = box(items)
        views[v] = {"box": b, "lon0": round((b[0] + b[1]) / 2, 3), "lat0": round((b[2] + b[3]) / 2, 3)}
    out = {"scale": SCALE, "views": views, "viewNames": ["Metro Boston", "Massachusetts"],
           "sets": [{"key": "towns", "label": "Cities and towns", "one": "town", "many": "towns"},
                    {"key": "roads", "label": "Major roads", "one": "road", "many": "roads"}],
           "key": "geo-massachusetts-settings", "learnPlain": True, "learnNames": True,
           "groups": groups, "groupView": "Metro Boston",
           "data": towns + nature(shapes, [t["name"] for t in towns], rivers_path, lakes_path, parks_path, nbhd_path) + roads}
    with open(dst, "w", encoding="utf-8") as fh:
        fh.write("/* Generated by _scripts/build-massachusetts.py from MassGIS towns, the MAPC\n"
                 "   member list, MassDOT Roads, USGS hydrography, MassGIS open space and\n"
                 "   Boston's neighbourhoods. Do not edit by hand. */\n")
        fh.write("window.GEO_QUIZ = ")
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write(";\n")
    print(len(towns), "towns,", len(roads), "roads")


if __name__ == "__main__":
    main(*sys.argv[1:10])
