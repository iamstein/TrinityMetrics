"""Three concept sketches for The Numinous and the Mundane, written as SVG.

    python _make-sketches.py     # writes 1-infinity.svg, 2-angel.svg, 3-dipper.svg
"""
import math
import random
from pathlib import Path

HERE = Path(__file__).resolve().parent
INK = "#2b2140"


def mix(a, b, t):
    pa = [int(a[i:i + 2], 16) for i in (1, 3, 5)]
    pb = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(x + (y - x) * t):02x}" for x, y in zip(pa, pb))


def path(pts, **kw):
    return f'<path d="M{" L".join(f"{x:.1f},{y:.1f}" for x, y in pts)}" {at(kw)}/>'


def at(kw):
    return " ".join(f'{k.replace("_", "-")}="{v}"' for k, v in kw.items())


def stars(rng, n, box, keep=lambda x, y: 1.0):
    out = []
    for _ in range(n):
        x, y = rng.uniform(box[0], box[2]), rng.uniform(box[1], box[3])
        o = keep(x, y)
        if o > 0.02:
            out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{rng.choice([.8, 1, 1.3, 1.8, 2.4])}" '
                       f'fill="{rng.choice(["#fff", "#fff3cf", "#cfe0ff"])}" opacity="{o * rng.uniform(.4, 1):.2f}"/>')
    return "".join(out)


def glint(x, y, r, color="#fff6d8", o=1):
    k = r * .12
    return (f'<path d="M{x},{y - r} L{x + k},{y - k} L{x + r},{y} L{x + k},{y + k} L{x},{y + r} '
            f'L{x - k},{y + k} L{x - r},{y} L{x - k},{y - k}Z" fill="{color}" opacity="{o}"/>')


def galaxy(rng, cx, cy, size, squash=.45, tilt=-20, n=1500):
    out = [f'<g transform="translate({cx},{cy}) rotate({tilt}) scale(1,{squash})">',
           f'<circle r="{size * .9}" fill="url(#core)"/>']
    for i in range(n):
        f = rng.random() ** .6
        th = f * 3.4 * math.pi + (i % 2) * math.pi + rng.gauss(0, .24)
        r = size * f + rng.gauss(0, size * .03)
        c = mix("#fff1c9", "#8fb4ff", min(1, f * 1.1))
        out.append(f'<circle cx="{r * math.cos(th):.1f}" cy="{r * math.sin(th):.1f}" r="{rng.uniform(.7, 2.6):.1f}" '
                   f'fill="{c}" opacity="{rng.uniform(.35, .95) * (1 - f * .55):.2f}"/>')
    return "".join(out) + "</g>"


CORE = ('<radialGradient id="core"><stop offset="0" stop-color="#fff4d0" stop-opacity=".95"/>'
        '<stop offset=".25" stop-color="#d9b8ff" stop-opacity=".45"/><stop offset="1" stop-color="#6f7dff" stop-opacity="0"/></radialGradient>'
        '<radialGradient id="glow"><stop offset="0" stop-color="#fffbe8" stop-opacity="1"/>'
        '<stop offset=".35" stop-color="#ffe7a3" stop-opacity=".55"/><stop offset="1" stop-color="#ffd77a" stop-opacity="0"/></radialGradient>')


# ---- everyday things, each drawn around its bottom centre --------------------
def g(x, y, s, body, rot=0):
    return f'<g transform="translate({x},{y}) rotate({rot}) scale({s})" stroke="{INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">{body}</g>'


def gas_pump(x, y, s=1, rot=0):
    return g(x, y, s, '<rect x="-32" y="-120" width="64" height="120" rx="7" fill="#d9583b"/><rect x="-21" y="-107" width="42" height="28" rx="3" fill="#fdf3dc"/>'
             '<rect x="-42" y="-8" width="84" height="9" fill="#7a4b3a"/><path d="M32,-70 h12 q8,0 8,10 v28 q0,11 9,11 q9,0 9,-11 v-52 l-14,-16" fill="none"/>', rot)


def lunchbox(x, y, s=1, rot=0):
    return g(x, y, s, '<path d="M-20,-62 v-12 q0,-8 8,-8 h24 q8,0 8,8 v12" fill="none"/><rect x="-55" y="-62" width="110" height="62" rx="10" fill="#3f9c95"/>'
             '<path d="M-55,-38 h110"/><rect x="-9" y="-46" width="18" height="15" rx="3" fill="#ffd36b"/>', rot)


def calendar(x, y, s=1, rot=0):
    return g(x, y, s, '<rect x="-46" y="-92" width="92" height="92" rx="6" fill="#fffaf0"/><path d="M-46,-66 h92 v-20 q0,-6 -6,-6 h-80 q-6,0 -6,6z" fill="#c8453a"/>'
             '<path d="M-24,-100 v16 M24,-100 v16"/>'
             f'<text x="0" y="-22" font-family="Georgia" font-size="32" font-weight="bold" text-anchor="middle" fill="{INK}" stroke="none">2034</text>', rot)


def bowl(x, y, s=1, rot=0):
    dots = "".join(f'<circle cx="{a}" cy="{b}" r="7" fill="none" stroke="#c98a2b" stroke-width="5"/>' for a, b in ((-34, -58), (-10, -62), (15, -58), (37, -61), (3, -52)))
    return g(x, y, s, f'<path d="M30,-62 L84,-112" stroke-width="7" stroke="#8d8fa3"/><ellipse cx="0" cy="-56" rx="66" ry="14" fill="#fffaf0"/>{dots}'
             '<path d="M-66,-56 q6,56 46,56 h40 q40,0 46,-56 q-20,14 -66,14 t-66,-14z" fill="#5b8fd0"/>', rot)


def keys(x, y, s=1, rot=0):
    return g(x, y, s, '<circle cx="0" cy="-34" r="20" fill="none" stroke-width="6" stroke="#8d8fa3"/><path d="M12,-20 l34,20 l9,-15 l-34,-18z" fill="#d8b04a"/>'
             '<path d="M-10,-18 l-14,30 l14,6 l13,-31z" fill="#b9bccb"/>', rot)


def mug(x, y, s, color="#e8694a", shade="#c54f35", handle=1, rim="#fff6e4"):
    """A breakfast mug; (x, y) is the centre of its rim."""
    return (f'<g transform="translate({x},{y}) scale({s})" stroke="{INK}" stroke-width="4" stroke-linejoin="round">'
            f'<path d="M{handle * 92},40 q{handle * 78},-6 {handle * 66},62 q{handle * -8},54 {handle * -78},44" fill="none" stroke="{INK}" stroke-width="30"/>'
            f'<path d="M{handle * 92},40 q{handle * 78},-6 {handle * 66},62 q{handle * -8},54 {handle * -78},44" fill="none" stroke="{color}" stroke-width="22"/>'
            f'<path d="M-105,0 L-92,165 q2,20 26,22 h132 q24,-2 26,-22 L105,0z" fill="{color}"/>'
            f'<path d="M50,24 L44,186 h22 q24,-2 26,-22 L105,0 q-10,16 -55,24z" fill="{shade}" stroke="none"/>'
            f'<ellipse rx="105" ry="24" fill="{rim}"/><ellipse rx="92" ry="17" fill="#79c3d6"/></g>')


# ---- 1. infinity: two cups, one loop of water --------------------------------
def infinity():
    rng = random.Random(4)
    W, H, cx, cy = 1600, 900, 800, 400
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><defs>{CORE}'
         '<linearGradient id="bg"><stop offset="0" stop-color="#0a0d2c"/><stop offset=".36" stop-color="#2c2360"/><stop offset=".5" stop-color="#b8789a"/>'
         '<stop offset=".62" stop-color="#f7c992"/><stop offset="1" stop-color="#fdeecb"/></linearGradient></defs>'
         f'<rect width="{W}" height="{H}" fill="url(#bg)"/>']
    o.append(stars(rng, 520, (0, 0, 800, H), lambda x, y: max(0, 1 - x / 760)))
    o.append(galaxy(rng, 250, 165, 200))
    o += [glint(560, 120, 20), glint(90, 420, 15), glint(620, 700, 14), glint(130, 760, 20)]
    # morning side: window with sun, shelf, table things
    o.append(f'<g stroke="{INK}" stroke-width="5"><rect x="1190" y="50" width="270" height="215" rx="8" fill="#bfe3ee"/><circle cx="1385" cy="135" r="38" fill="#ffd25e" stroke="none"/>'
             '<path d="M1190,225 q70,-50 140,-10 t130,-15 v65 h-270z" fill="#8fbf7f" stroke="none"/><path d="M1325,50 v215 M1190,157 h270" /><rect x="1190" y="50" width="270" height="215" rx="8" fill="none"/></g>')
    o.append(f'<path d="M880,900 Q960,790 1100,785 H1600 V900Z" fill="#b9794b"/><path d="M905,868 Q975,790 1100,785 H1600" fill="none" stroke="{INK}" stroke-width="4"/>')
    o += [bowl(1010, 850, .95), calendar(1500, 800, 1.05), keys(1405, 852, .8), gas_pump(1545, 640, .0)]
    # the loop
    a, b = 525, 430
    strands = []
    for k in range(-10, 11):
        off = k * 3.4
        pts = []
        for i in range(401):
            t = 2 * math.pi * i / 400
            d = 1 + math.sin(t) ** 2
            wob = 5 * math.sin(3 * t + k * .7)
            pts.append((cx + (a + off + wob) * math.cos(t) / d, cy + (b + off * 1.5 + wob) * math.sin(t) * math.cos(t) / d))
        strands.append((k, pts))
    for k, pts in strands:
        for i in range(0, 400, 4):
            seg = pts[i:i + 5]
            f = min(1, max(0, (seg[2][0] - 420) / 760))
            col = mix(mix("#ffffff", "#7fb0ff", abs(k) / 10), mix("#2f93b5", "#8fd6df", abs(k) / 10), f)
            o.append(path(seg, fill="none", stroke=col, stroke_width=4.2, stroke_linecap="round", opacity=.8))
    for _ in range(170):
        k, pts = rng.choice(strands)
        x, y = rng.choice(pts)
        if x < 790:
            o.append(f'<circle cx="{x + rng.gauss(0, 13):.1f}" cy="{y + rng.gauss(0, 13):.1f}" r="{rng.uniform(1, 3):.1f}" fill="#fff6d8"/>')
    # star cup, hiding the bottom of the left loop
    X, Y = 425, 455
    prof = [(-170, 0), (-150, 90), (-95, 160), (-28, 185), (-24, 260), (-90, 300), (90, 300), (24, 260), (28, 185), (95, 160), (150, 90), (170, 0)]
    P = [(X + p, Y + q) for p, q in prof]
    o.append(path(P + [P[0]], fill="#141440", opacity=.97))
    o.append(stars(rng, 60, (X - 120, Y + 25, X + 120, Y + 150)))
    o.append(path(P, fill="none", stroke="#bcd0ff", stroke_width=2.2))
    for i, j in ((1, 10), (2, 9), (1, 9), (3, 8), (4, 7), (0, 2), (11, 9)):
        o.append(path([P[i], P[j]], fill="none", stroke="#bcd0ff", stroke_width=1.1, opacity=.55))
    o.append(f'<ellipse cx="{X}" cy="{Y}" rx="170" ry="24" fill="none" stroke="#dfe8ff" stroke-width="2.5"/>')
    o += [glint(x, y, 15 if i % 3 else 22) for i, (x, y) in enumerate(P)]
    o.append(mug(1175, 455, 1.62))
    o.append(f'<circle cx="{cx}" cy="{cy}" r="150" fill="url(#glow)"/>' + glint(cx, cy, 62, "#ffffff"))
    return "".join(o) + "</svg>"


# ---- 2. the angel: a new Temperance card -------------------------------------
def angel():
    rng = random.Random(9)
    W, H, cx = 1000, 1600, 500
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><defs>{CORE}'
         '<linearGradient id="n" x2="0" y2="1"><stop offset="0" stop-color="#0a0d2c"/><stop offset="1" stop-color="#43347f"/></linearGradient>'
         '<linearGradient id="d" x2="0" y2="1"><stop offset="0" stop-color="#ffe6ad"/><stop offset="1" stop-color="#f6b98a"/></linearGradient>'
         '<clipPath id="card"><rect x="50" y="50" width="900" height="1350" rx="14"/></clipPath></defs>'
         f'<rect width="{W}" height="{H}" rx="34" fill="#f6ecd6"/><g clip-path="url(#card)"><rect x="50" y="50" width="450" height="1350" fill="url(#n)"/><rect x="500" y="50" width="450" height="1350" fill="url(#d)"/>']
    o.append(stars(rng, 330, (50, 50, 500, 1150)))
    for i in range(48):   # rays of the halo
        th = 2 * math.pi * i / 48
        r = 300 if i % 2 else 235
        c = "#ffe9ae" if math.cos(th) < 0 else "#e8893e"
        o.append(f'<path d="M{cx + 105 * math.cos(th):.1f},{330 + 105 * math.sin(th):.1f} L{cx + r * math.cos(th):.1f},{330 + r * math.sin(th):.1f}" stroke="{c}" stroke-width="4" opacity=".75"/>')
    # ground: water on the night side, kitchen tile on the morning side
    o.append('<rect x="50" y="1180" width="450" height="220" fill="#1c3f7a"/>')
    for j in range(8):
        y = 1200 + j * 25
        o.append(path([(50 + i * 10, y + 6 * math.sin(i * .55 + j)) for i in range(46)], fill="none", stroke="#8fb4ff", stroke_width=2.5, opacity=.6))
    for r in range(4):
        for c in range(8):
            o.append(f'<rect x="{500 + c * 58}" y="{1180 + r * 56}" width="58" height="56" fill="{"#fff6e2" if (r + c) % 2 else "#d9764f"}" stroke="{INK}" stroke-width="2"/>')
    # wings, feather by feather
    for side in (-1, 1):
        for row, (n, L, w) in enumerate(((9, 400, 62), (8, 290, 54), (6, 180, 46))):
            for i in range(n):
                f = i / (n - 1)
                ang = math.radians(-68 + 118 * f)
                l = L * (1 - .28 * abs(f - .3))
                bx, by = cx + side * 75, 560 + f * 70
                if side < 0:
                    col, line = mix(("#2b3aa0", "#5a4fc4", "#8d7be6")[row], "#121548", f * .5), "#cfdcff"
                else:
                    col, line = mix(("#e2683f", "#f3a24e", "#ffd57d")[row], "#b8452f", f * .3), INK
                o.append(f'<g transform="translate({bx:.1f},{by:.1f}) rotate({math.degrees(ang) if side > 0 else 180 - math.degrees(ang):.1f})">'
                         f'<path d="M0,0 C{l * .3:.0f},{-w} {l * .85:.0f},{-w * .8:.0f} {l:.0f},0 C{l * .85:.0f},{w * .8:.0f} {l * .3:.0f},{w} 0,0Z" fill="{col}" stroke="{line}" stroke-width="2.5"/>'
                         f'<path d="M{l * .2:.0f},0 L{l * .9:.0f},0" stroke="{line}" stroke-width="1.5" opacity=".6"/></g>')
    o += [glint(cx - 75 - 330 * math.cos(math.radians(a)), 585 + 330 * math.sin(math.radians(a)), 17) for a in (-62, -44, -26, -8, 10, 28, 44)]
    # the robe: half night, half morning
    o.append(f'<path d="M500,470 C430,480 405,540 400,640 C390,850 350,1080 320,1235 Q410,1265 500,1250Z" fill="#dfe5ff" stroke="{INK}" stroke-width="4"/>'
             f'<path d="M500,470 C570,480 595,540 600,640 C610,850 650,1080 680,1235 Q590,1265 500,1250Z" fill="#fffaf0" stroke="{INK}" stroke-width="4"/>'
             '<path d="M455,700 Q440,980 400,1240 M478,760 Q475,1000 458,1250" fill="none" stroke="#8d9ad8" stroke-width="3"/>'
             '<path d="M545,700 Q560,980 600,1240 M522,760 Q525,1000 542,1250" fill="none" stroke="#dba877" stroke-width="3"/>')
    o.append(f'<ellipse cx="415" cy="1262" rx="44" ry="17" fill="#d9a27c" stroke="{INK}" stroke-width="3"/><ellipse cx="415" cy="1272" rx="85" ry="16" fill="none" stroke="#cfdcff" stroke-width="3"/>'
             f'<ellipse cx="585" cy="1262" rx="44" ry="17" fill="#d9a27c" stroke="{INK}" stroke-width="3"/>')
    # water from the high star cup to the low mug
    x0, y0, x1, y1 = 372, 742, 652, 938
    for k in range(-6, 7):
        pts = []
        for i in range(61):
            t = i / 60
            x = x0 + (x1 - x0) * t
            y = y0 + (y1 - y0) * (1.0 * t * t) + -40 * math.sin(math.pi * t) * (1 - t)
            pts.append((x + k * 1.0, y + k * 2.6 + 3 * math.sin(t * 9 + k)))
        for i in range(0, 60, 3):
            o.append(path(pts[i:i + 4], fill="none", stroke=mix("#ffffff" if k % 2 else "#9fc0ff", "#2f93b5" if k % 2 else "#8fd6df", i / 60), stroke_width=4, stroke_linecap="round"))
    # arms over the robe
    for d, c in (("M428,560 C330,640 290,690 318,742", "#dfe5ff"), ("M572,560 C700,680 765,830 722,960", "#fffaf0")):
        o.append(f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="62" stroke-linecap="round"/><path d="{d}" fill="none" stroke="{c}" stroke-width="54" stroke-linecap="round"/>')
    # cups
    o.append(f'<g transform="translate(345,735) rotate(62)"><path d="M-62,-10 Q-58,72 0,82 Q58,72 62,-10Z" fill="#141440" stroke="#dfe8ff" stroke-width="4"/><path d="M0,82 V120 M-34,122 H34" stroke="#dfe8ff" stroke-width="7"/>'
             f'<ellipse cy="-10" rx="62" ry="14" fill="#9fc0ff" stroke="#dfe8ff" stroke-width="4"/>{glint(-22, 28, 15)}{glint(20, 40, 12)}{glint(0, 62, 9)}</g>')
    o.append(mug(655, 942, .68))
    for x, y in ((300, 762), (738, 1002)):
        o.append(f'<circle cx="{x}" cy="{y}" r="27" fill="#d9a27c" stroke="{INK}" stroke-width="4"/>')
    # head: face half in each light, no features
    o.append(f'<circle cx="{cx}" cy="330" r="112" fill="#ffe08a" stroke="{INK}" stroke-width="4"/><rect x="474" y="400" width="52" height="85" fill="#d9a27c" stroke="{INK}" stroke-width="4"/>'
             f'<path d="M{cx},252 a62,78 0 0 0 0,156z" fill="#a8809a"/><path d="M{cx},252 a62,78 0 0 1 0,156z" fill="#e8b48c"/><ellipse cx="{cx}" cy="330" rx="62" ry="78" fill="none" stroke="{INK}" stroke-width="4"/>'
             f'<path d="M436,335 Q425,240 500,236 Q575,240 564,335 Q552,275 500,272 Q448,275 436,335Z" fill="#4a2f3a" stroke="{INK}" stroke-width="3"/>'
             f'<path d="M462,335 q13,9 26,0 M512,335 q13,9 26,0 M482,374 q18,12 36,0" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>')
    o.append(f'<circle cx="{cx}" cy="600" r="75" fill="url(#glow)"/>' + glint(cx, 600, 36, "#fff"))
    o.append(galaxy(rng, 165, 1010, 95, .5, -25, 520))
    o += [lunchbox(845, 1270, .95), calendar(872, 1125, .95), gas_pump(690, 1385, .72), bowl(845, 1382, .72)]
    o.append(f'</g><rect x="50" y="50" width="900" height="1350" rx="14" fill="none" stroke="{INK}" stroke-width="7"/>'
             f'<text x="500" y="1498" font-family="Georgia" font-size="62" letter-spacing="9" text-anchor="middle" fill="{INK}">TEMPERANCE</text>'
             f'<text x="500" y="1550" font-family="Georgia" font-style="italic" font-size="30" text-anchor="middle" fill="{INK}">the numinous and the mundane</text>')
    return "".join(o) + "</svg>"


# ---- 3. the dipper over breakfast --------------------------------------------
def dipper():
    rng = random.Random(21)
    W, H, mx, my = 1600, 1000, 800, 640
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><defs>{CORE}'
         '<linearGradient id="sky" x2="0" y2="1"><stop offset="0" stop-color="#070a26"/><stop offset=".45" stop-color="#2a2562"/><stop offset=".68" stop-color="#a5668f"/><stop offset=".83" stop-color="#f6b77f"/></linearGradient>'
         '<linearGradient id="fall" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#8fd6df" stop-opacity=".95"/></linearGradient></defs>'
         f'<rect width="{W}" height="{H}" fill="url(#sky)"/>']
    o.append(stars(rng, 800, (0, 0, W, 640), lambda x, y: max(0, 1 - y / 600)))
    o.append(galaxy(rng, 1230, 215, 260, .42, -18, 1900))
    # Big Dipper, turned so the bowl pours over the mug: handle to the left
    B = [(130, 95), (265, 130), (380, 190), (500, 235), (565, 375), (775, 345), (745, 175)]
    o.append(path([B[3], B[4], B[5], B[6], B[3]], fill="#9fc0ff", opacity=.13))
    o.append(path(B + [B[3]], fill="none", stroke="#cfdcff", stroke_width=3, opacity=.85))
    # starlight pours from the lip of the bowl into the mug
    lx, ly = B[5]
    for k in range(-8, 9):
        pts = []
        for i in range(81):
            t = i / 80
            x = lx + (mx - lx) * (1 - (1 - t) ** 2) + k * (.6 + 2.0 * t) + 3 * math.sin(6 * t + k)
            pts.append((x, ly + (my - ly) * t))
        for i in range(0, 80, 4):
            o.append(path(pts[i:i + 5], fill="none", stroke=mix("#ffffff", "#8fd6df", i / 80), stroke_width=2.4, opacity=round(.45 + .5 * i / 80, 2), stroke_linecap="round"))
    for _ in range(150):
        t = rng.random()
        o.append(f'<circle cx="{lx + (mx - lx) * (1 - (1 - t) ** 2) + rng.gauss(0, 7 + 9 * t):.1f}" cy="{ly + (my - ly) * t:.1f}" r="{rng.uniform(.9, 2.8):.1f}" fill="#fff6d8" opacity="{1 - .5 * t:.2f}"/>')
    o += [f'<circle cx="{x}" cy="{y}" r="38" fill="url(#glow)" opacity=".55"/>' + glint(x, y, 25) for x, y in B]
    # table, with the steam going up to the galaxy
    o.append(f'<path d="M0,800 H1600 V1000 H0Z" fill="#a9673f"/><path d="M0,800 H1600" stroke="{INK}" stroke-width="5"/>')
    for y in (850, 905, 962):
        o.append(path([(i * 40, y + 4 * math.sin(i * .5 + y)) for i in range(41)], fill="none", stroke="#8a4f30", stroke_width=3, opacity=.7))
    for k in range(7):
        pts = []
        for i in range(101):
            t = i / 100
            x = mx + 45 + (1230 - mx - 45) * t ** 1.5 + (26 + 34 * t) * math.sin(5.5 * t + k * .5) + (k - 3) * (5 + 13 * t)
            pts.append((x, my - 8 + (235 - my) * t))
        for i in range(0, 100, 5):
            o.append(path(pts[i:i + 6], fill="none", stroke=mix("#fff3df", "#c9b8ff", i / 100), stroke_width=round(7 - 4 * i / 100, 1), stroke_linecap="round", opacity=round(.5 - .28 * i / 100, 2)))
    for _ in range(170):
        t = rng.random() ** .6
        x = mx + 45 + (1230 - mx - 45) * t ** 1.5 + (26 + 34 * t) * math.sin(5.5 * t + 1.5) + rng.gauss(0, 8 + 30 * t)
        o.append(f'<circle cx="{x:.1f}" cy="{my - 8 + (235 - my) * t:.1f}" r="{rng.uniform(.8, 2.4):.1f}" fill="#fff3cf" opacity="{t:.2f}"/>')
    o.append(f'<ellipse cx="{mx + 10}" cy="872" rx="215" ry="24" fill="#6d3b25" opacity=".45"/>')
    o.append(f'<circle cx="{mx}" cy="{my}" r="190" fill="url(#glow)" opacity=".8"/>')
    o.append(mug(mx, my, 1.25))
    o += [glint(mx, my, 34, "#fff"), bowl(470, 890, 1.35), lunchbox(1130, 880, 1.45), calendar(1390, 868, 1.4, 3), keys(265, 905, 1.2)]
    return "".join(o) + "</svg>"


for name, fn in (("1-infinity", infinity), ("2-angel", angel), ("3-dipper", dipper)):
    (HERE / f"{name}.svg").write_text(fn(), encoding="utf-8")
