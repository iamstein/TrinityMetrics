"""Shared pieces for the Book Flip video: colours, the narration helper,
the projection, and the drawing of the racket, the globe and a landscape."""
import hashlib
import json
import os
import subprocess
import wave
from contextlib import contextmanager
from pathlib import Path

import numpy as np
from manim import (
    DOWN, LEFT, ORIGIN, RIGHT, UP, Circle, DashedVMobject, Dot, Group, ImageMobject,
    Line, ManimColor, Polygon, Scene, Text, VGroup, VMobject, always_redraw,
    interpolate_color,
)

import rigid

HERE = Path(__file__).resolve().parent
BUILD = Path(os.environ.get("BF_BUILD", HERE / "build"))

# ---- colours (the page's) --------------------------------------------------
BG = "#fbfaf7"
INK = "#191919"
INK2 = "#666666"
GRID = "#d9d6cf"
AXIS = ["#257de0", "#f47230", "#00b894"]     # long, middle, short
AXIS_NAME = ["long axis", "middle axis", "short axis"]
FRAME = "#2e2e2e"
GRIP = "#6b4a32"
STRING_FRONT = "#e9d9a6"
STRING_BACK = "#cfcac0"
LOGO = "#d1343a"
WATER = "#3f86c9"
FONT = "Avenir Next"

# ---- narration -------------------------------------------------------------
VOICE = os.environ.get("BF_VOICE", "Samantha")
RATE = int(os.environ.get("BF_RATE", "172"))


def tts(text):
    """Speak text into a cached wav file and return (path, seconds)."""
    out = BUILD / "voice"
    out.mkdir(parents=True, exist_ok=True)
    key = hashlib.sha1(f"{VOICE}|{RATE}|{text}".encode()).hexdigest()[:16]
    path = out / f"{key}.wav"
    if not path.exists():
        subprocess.run(["say", "-v", VOICE, "-r", str(RATE), "--file-format=WAVE",
                        "--data-format=LEI16@44100", "-o", str(path), text], check=True)
    with wave.open(str(path)) as w:
        return path, w.getnframes() / w.getframerate()


def T(s, size=34, color=INK, weight="NORMAL", **kw):
    return Text(s, font=FONT, font_size=size, color=color, weight=weight, **kw)


class VScene(Scene):
    """A scene whose narration drives its timing.

    Use `with self.voice("text") as v:` and play animations inside; the block
    waits until the narration ends. v.left() is the time still to run.
    Captions go to build/captions/<Scene>.json for build.py to merge.
    """

    def setup(self):
        self.camera.background_color = BG
        self.cues = []

    def now(self):
        return self.renderer.time

    @contextmanager
    def voice(self, text, speak=None, gap=0.45):
        path, dur = tts(speak or text)
        t0 = self.now()
        self.add_sound(str(path))
        self.cues.append([t0, t0 + dur, text])

        class Track:
            duration = dur
            start = t0

            @staticmethod
            def left(scene=self):
                return max(0.05, t0 + dur - scene.now())

        yield Track
        rest = t0 + dur + gap - self.now()
        if rest > 0.02:
            self.wait(rest)

    def tear_down(self):
        out = BUILD / "captions"
        out.mkdir(parents=True, exist_ok=True)
        (out / f"{type(self).__name__}.json").write_text(json.dumps(self.cues, indent=1))

    def title_card(self, number, title):
        a = T(number, 30, INK2)
        b = T(title, 52, INK, weight="BOLD")
        g = VGroup(a, b).arrange(DOWN, buff=0.3)
        return g


def live(fn):
    """A vector group rebuilt by fn() every frame."""
    return always_redraw(fn)


class LiveGlobe(Group):
    """The globe, redrawn every frame from state() -> dict of globe() keywords.

    The picture is one ImageMobject whose pixels are replaced in place; the
    curves are rebuilt. state() must return G, centre and radius at least.
    """

    def __init__(self, state, px=520):
        self.state, self.px = state, px
        st = state()
        img, vec = globe(px=px, **st)
        super().__init__(img, vec)
        self.img, self.vec = img, vec
        self._key = None
        self.add_updater(lambda m: m.refresh())

    def refresh(self):
        st = self.state()
        key = (tuple(np.round(st["G"].ravel(), 6)), st.get("water"))
        if key != self._key:
            land = st.get("land", BOOK_LAND)
            self.img.pixel_array = land.image(st["G"], self.px, st.get("water"))
            self._key = key
        _, vec = globe(px=8, picture=False, **st)
        self.vec.become(vec)


# ---- projection ------------------------------------------------------------
class View:
    """Orthographic camera looking slightly down on the world.

    World y is up. The screen point of world p is centre + scale * (x, y cos e
    - z sin e); depth towards the viewer is y sin e + z cos e.
    """

    def __init__(self, centre=ORIGIN, scale=1.6, elev=0.36, yaw=0.0):
        self.c = np.array(centre, float)
        self.s = scale
        self.ce, self.se = np.cos(elev), np.sin(elev)
        self.cy, self.sy = np.cos(yaw), np.sin(yaw)
        self.dir = np.array([self.sy * self.ce, self.se, self.cy * self.ce])

    def cam(self, p):
        p = np.atleast_2d(p)
        x = p[:, 0] * self.cy - p[:, 2] * self.sy
        z = p[:, 0] * self.sy + p[:, 2] * self.cy
        y = p[:, 1]
        return x, y * self.ce - z * self.se, y * self.se + z * self.ce

    def pts(self, p):
        x, y, _ = self.cam(p)
        out = np.zeros((len(x), 3))
        out[:, 0] = self.c[0] + self.s * x
        out[:, 1] = self.c[1] + self.s * y
        return out

    def depth(self, p):
        return self.cam(p)[2]


def polyline(pts, color=INK, width=4, closed=False, opacity=1.0):
    m = VMobject(stroke_color=color, stroke_width=width, stroke_opacity=opacity)
    if closed:
        pts = np.vstack([pts, pts[:1]])
    m.set_points_as_corners(pts)
    return m


def tip(at, direction, color, size=0.16):
    d = np.array(direction, float)
    d[2] = 0
    n = np.linalg.norm(d)
    if n < 1e-6:
        return VGroup()
    d /= n
    side = np.array([-d[1], d[0], 0])
    a = np.array(at, float)
    return Polygon(a + d * size, a - d * size * 0.6 + side * size * 0.55,
                   a - d * size * 0.6 - side * size * 0.55,
                   fill_color=color, fill_opacity=1, stroke_width=0)


# ---- the racket ------------------------------------------------------------
def _racket_geometry():
    u0 = -rigid.UC
    th = np.linspace(0, 2 * np.pi, 97)
    head_c = rigid.R_HC + u0
    frame = np.stack([head_c + rigid.RA * np.cos(th), rigid.RB * np.sin(th), 0 * th], 1)
    strings = []
    for k in np.linspace(-0.8, 0.8, 9):
        y = k * rigid.RB
        half = rigid.RA * np.sqrt(1 - (y / rigid.RB) ** 2)
        strings.append(np.array([[head_c - half, y, 0], [head_c + half, y, 0]]))
    for k in np.linspace(-0.82, 0.82, 11):
        x = k * rigid.RA
        half = rigid.RB * np.sqrt(1 - (x / rigid.RA) ** 2)
        strings.append(np.array([[head_c + x, -half, 0], [head_c + x, half, 0]]))
    throat = []
    for sg in (-1, 1):
        t = np.pi + sg * rigid.R_THROAT
        throat.append(np.array([[rigid.R_SHAFT + u0, 0, 0],
                                [head_c + rigid.RA * np.cos(t), rigid.RB * np.sin(t), 0]]))
    shaft = np.array([[u0, 0, 0], [rigid.R_SHAFT + u0, 0, 0]])
    grip = np.array([[u0, 0, 0], [rigid.R_GRIP + u0, 0, 0]])
    ring = np.stack([head_c + 0.17 * np.cos(th), 0.17 * np.sin(th), 0 * th], 1)
    ends = [(u0 - 0.15, head_c + rigid.RA + 0.25), (-rigid.RB - 0.3, rigid.RB + 0.3),
            (-0.75, 0.75)]
    return dict(frame=frame, strings=strings, throat=throat, shaft=shaft, grip=grip,
                ring=ring, ends=ends, head_c=head_c)


RACKET = _racket_geometry()


def racket(R, view, axes=True, momentum=True, scale_axes=1.0, axis_width=5,
           only_axis=None, alpha=1.0):
    """The racket turned by the world rotation matrix R, seen through view."""
    g = RACKET
    world = lambda p: (R @ np.asarray(p).T).T
    normal = R[:, 2]
    facing = normal @ view.dir
    front, back = VGroup(), VGroup()

    if momentum:
        top = view.pts(np.array([[0, 2.25, 0]]))[0]
        bot = view.pts(np.array([[0, -2.25, 0]]))[0]
        back.add(DashedVMobject(Line(bot, top, stroke_color="#9a9a9a", stroke_width=3),
                                num_dashes=26))
        back.add(tip(top, top - bot, "#9a9a9a", 0.14))

    body = VGroup()
    head = Polygon(*view.pts(world(g["frame"][:-1])), stroke_width=0,
                   fill_color=STRING_FRONT if facing > 0 else STRING_BACK,
                   fill_opacity=0.55 * alpha)
    body.add(head)
    for s in g["strings"]:
        body.add(polyline(view.pts(world(s)), "#a89f8c", 1.6, opacity=alpha))
    if facing > 0.05:
        body.add(polyline(view.pts(world(g["ring"])), LOGO, 4, opacity=alpha))
    body.add(polyline(view.pts(world(g["frame"])), FRAME, 7, opacity=alpha))
    for t in g["throat"]:
        body.add(polyline(view.pts(world(t)), FRAME, 6, opacity=alpha))
    body.add(polyline(view.pts(world(g["shaft"])), FRAME, 7, opacity=alpha))
    body.add(polyline(view.pts(world(g["grip"])), GRIP, 13, opacity=alpha))

    if axes:
        for k in range(3):
            if only_axis is not None and k not in only_axis:
                continue
            lo, hi = g["ends"][k]
            for end in (lo, hi):
                e = np.zeros(3)
                e[k] = end * scale_axes
                p = world(np.array([e]))
                a, b = view.pts(world(np.zeros((1, 3))))[0], view.pts(p)[0]
                seg = VGroup(Line(a, b, stroke_color=AXIS[k], stroke_width=axis_width))
                if end > 0:
                    seg.add(tip(b, b - a, AXIS[k], 0.15))
                (front if view.depth(p)[0] > -0.02 else back).add(seg)
    return VGroup(back, body, front)


class Track:
    """A precomputed motion, read at time t (seconds) by nearest frame."""

    def __init__(self, ts, dirs, mats):
        self.ts, self.dirs, self.mats = ts, dirs, mats
        self.fps = 1.0 / (ts[1] - ts[0])

    def i(self, t):
        return int(np.clip(round(t * self.fps), 0, len(self.ts) - 1))

    def R(self, t):
        return self.mats[self.i(t)]

    def n(self, t):
        return self.dirs[self.i(t)]

    @classmethod
    def run(cls, n0, **kw):
        return cls(*rigid.simulate(n0, **kw))


# ---- the book --------------------------------------------------------------
BOOK_SIZE = np.array([2.3, 1.5, 0.35])
BOOK_MOI = np.array([(1.5**2 + 0.35**2) / 12, (2.3**2 + 0.35**2) / 12, (2.3**2 + 1.5**2) / 12])
COVER, SPINE, PAGE = "#355c8c", "#27466e", "#f4ecd8"


def book(R, view, axes=True, momentum=True, scale=0.85):
    """A book (a box) turned by R. Faces are drawn far to near."""
    h = BOOK_SIZE / 2 * scale
    world = lambda p: (R @ np.asarray(p).T).T
    back, faces, front = VGroup(), VGroup(), VGroup()
    if momentum:
        top = view.pts(np.array([[0, 2.25, 0]]))[0]
        bot = view.pts(np.array([[0, -2.25, 0]]))[0]
        back.add(DashedVMobject(Line(bot, top, stroke_color="#9a9a9a", stroke_width=3),
                                num_dashes=26))
        back.add(tip(top, top - bot, "#9a9a9a", 0.14))
    quads = []
    for k in range(3):
        for sg in (1, -1):
            c = np.zeros(3)
            c[k] = sg * h[k]
            i, j = [m for m in range(3) if m != k]
            corners = []
            for a_, b_ in ((1, 1), (1, -1), (-1, -1), (-1, 1)):
                p = c.copy()
                p[i] = a_ * h[i]
                p[j] = b_ * h[j]
                corners.append(p)
            n = np.zeros(3)
            n[k] = sg
            wn = R @ n
            if wn @ view.dir <= 0:
                continue
            color = COVER if k == 2 else (SPINE if (k == 1 and sg < 0) else PAGE)
            light = 0.75 + 0.25 * max(0, wn @ np.array([-0.35, 0.85, 0.55]) / 1.07)
            quads.append((view.depth(world(np.array([c])))[0], corners, color, light))
    for _, corners, color, light in sorted(quads, key=lambda q: q[0]):
        col = interpolate_color(ManimColor("#000000"), ManimColor(color), light)
        faces.add(Polygon(*view.pts(world(np.array(corners))), fill_color=col,
                          fill_opacity=1, stroke_color=FRAME, stroke_width=1.5))
    if axes:
        ends = [1.25, 0.95, 0.65]
        for k in range(3):
            for sg in (1, -1):
                e = np.zeros(3)
                e[k] = sg * ends[k] * 1.0
                p = world(np.array([e]))
                a_, b_ = view.pts(world(np.zeros((1, 3))))[0], view.pts(p)[0]
                seg = VGroup(Line(a_, b_, stroke_color=AXIS[k], stroke_width=5))
                if sg > 0:
                    seg.add(tip(b_, b_ - a_, AXIS[k], 0.15))
                (front if view.depth(p)[0] > 0 else back).add(seg)
    return VGroup(back, faces, front)


# ---- the globe -------------------------------------------------------------
def look(yaw, pitch):
    """Rotation taking body directions to camera (x right, y up, z out):
    body axis 0 (long) to the right, 1 (middle) up, 2 (short) out, then
    turned by yaw about the vertical and tipped by pitch towards the viewer."""
    cy, sy, cp, sp = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch)
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rx = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
    return Rx @ Ry


_RAMP = np.array([[0x2f, 0x3e, 0x52], [0x5d, 0x72, 0x8c], [0xa9, 0xb8, 0xc4],
                  [0xe6, 0xe2, 0xd6], [0xfb, 0xf7, 0xee]], float)


def ramp(x):
    x = np.clip(x, 0, 1) * (len(_RAMP) - 1)
    i = np.minimum(np.floor(x).astype(int), len(_RAMP) - 2)
    f = (x - i)[..., None]
    return _RAMP[i] * (1 - f) + _RAMP[i + 1] * f


class Landscape:
    """The energy landscape on the globe of spin directions for moments moi."""

    def __init__(self, moi):
        self.moi = np.asarray(moi, float)
        self.lo = rigid.energy([0, 0, 1], self.moi)
        self.hi = rigid.energy([1, 0, 0], self.moi)
        self.levels = self._levels()
        self.seps = self._seps()

    def height(self, n):
        """Energy scaled so the pits are 0 and the peaks 1."""
        return (rigid.energy(n, self.moi) - self.lo) / (self.hi - self.lo)

    def _levels(self):
        out = []
        for a in (0.3, 0.6, 0.9):
            for sg in (1, -1):
                out.append(rigid.contour([sg * np.cos(a), np.sin(a), 0], self.moi))
                out.append(rigid.contour([0, np.sin(a), sg * np.cos(a)], self.moi))
        return out

    def _seps(self):
        i1, i2, i3 = self.moi
        k = np.sqrt((1 / i1 - 1 / i2) / (1 / i2 - 1 / i3))
        th = np.linspace(0, 2 * np.pi, 400)
        out = []
        for sg in (1, -1):
            u = np.array([1, 0, sg * k]) / np.sqrt(1 + k * k)
            out.append(np.cos(th)[:, None] * u + np.sin(th)[:, None] * np.array([0, 1, 0]))
        return out

    def image(self, G, px=520, water=None):
        lin = (np.arange(px) + 0.5) / px * 2 - 1
        x, y = np.meshgrid(lin, -lin)
        r2 = x * x + y * y
        z = np.sqrt(np.clip(1 - r2, 0, 1))
        cam = np.stack([x, y, z], -1)
        h = self.height(cam @ G)          # G maps body to camera; G^T maps back
        rgb = ramp(h)
        if water is not None:
            wet = h < water
            rgb[wet] = rgb[wet] * 0.3 + np.array([0x3f, 0x86, 0xc9]) * 0.7
        light = 0.8 + 0.2 * (cam @ np.array([-0.35, 0.5, 0.79]))
        rgb = rgb * light[..., None]
        alpha = np.clip((1 - np.sqrt(r2)) * px / 2, 0, 1) * 255
        return np.concatenate([np.clip(rgb, 0, 255), alpha[..., None]], -1).astype(np.uint8)


BOOK_LAND = Landscape(BOOK_MOI)
RACKET_LAND = Landscape(rigid.MOI)


def sphere_curve(body_pts, G, centre, radius, color, width=3, dashed=False, opacity=1.0):
    """A curve on the globe, front part only."""
    cam = np.asarray(body_pts) @ G.T
    out = VGroup()
    run = []

    def flush():
        if len(run) >= 2:
            pts = np.array(run)
            p = np.zeros((len(pts), 3))
            p[:, :2] = np.asarray(centre)[:2] + radius * pts[:, :2]
            m = polyline(p, color, width, opacity=opacity)
            out.add(DashedVMobject(m, num_dashes=max(2, len(pts) // 7)) if dashed else m)

    for c in cam:
        if c[2] < 0:
            flush()
            run = []
        else:
            run.append(c)
    flush()
    return out


def on_globe(n, G, centre, radius):
    cam = G @ np.asarray(n, float)
    return np.array([centre[0] + radius * cam[0], centre[1] + radius * cam[1], 0]), cam[2]


def globe(G, centre, radius, land=BOOK_LAND, water=None, contours=True, seps=True,
          markers=True, trail=None, dot=None, px=520, picture=True, extra=None):
    """The globe: its picture (an ImageMobject, or None) and its curves."""
    centre = np.asarray(centre, float)
    img = None
    if picture:
        img = ImageMobject(land.image(G, px, water))
        img.height = 2 * radius
        img.move_to(centre)
    vec = VGroup()
    if contours:
        for c in land.levels:
            vec.add(sphere_curve(c, G, centre, radius, "#ffffff", 1.8, opacity=0.9))
    if seps:
        for c in land.seps:
            vec.add(sphere_curve(c, G, centre, radius, INK, 2.6, dashed=True))
    if markers:
        for k in range(3):
            for sg in (1, -1):
                e = np.zeros(3)
                e[k] = sg
                p, z = on_globe(e, G, centre, radius)
                if z > -0.02:
                    vec.add(Dot(p, radius=0.09, color=AXIS[k]).set_stroke(BG, 2))
    vec.add(Circle(radius=radius, stroke_color=INK2, stroke_width=1.5).move_to(centre))
    if trail is not None and len(trail) > 1:
        vec.add(sphere_curve(trail, G, centre, radius, LOGO, 4))
    if dot is not None:
        p, z = on_globe(dot, G, centre, radius)
        op = 1.0 if z >= 0 else 0.3
        vec.add(Dot(p, radius=0.11, color=INK, fill_opacity=op).set_stroke("#ffffff", 3, op))
    if extra is not None:
        vec.add(extra)
    return img, vec


# ---- a landscape -----------------------------------------------------------
def landscape(f, view, extent=1.0, n=13, color=INK2, width=2):
    """A wireframe of the surface y = f(x, z), seen through view."""
    out = VGroup()
    s = np.linspace(-extent, extent, 60)
    for v in np.linspace(-extent, extent, n):
        pa = np.stack([s, f(s, 0 * s + v), 0 * s + v], 1)
        pb = np.stack([0 * s + v, f(0 * s + v, s), s], 1)
        out.add(polyline(view.pts(pa), color, width))
        out.add(polyline(view.pts(pb), color, width))
    return out
