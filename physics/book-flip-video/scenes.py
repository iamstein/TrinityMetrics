"""The Tennis Racket Theorem: an explainer video for physics/book-flip.qmd.

Each scene is rendered on its own and build.py joins them. The narration is
in the `with self.voice(...)` blocks: the first argument is the caption, and
`speak=` is what the voice says where the two differ (names and equations).
"""
import numpy as np
from manim import (
    DOWN, LEFT, ORIGIN, RIGHT, UL, UP, UR, Arrow, Axes, Circle, Create, Dot,
    FadeIn, FadeOut, Group, ImageMobject, Indicate, Line, MathTex, Polygon,
    Rectangle, ReplacementTransform, RoundedRectangle, SurroundingRectangle,
    Transform, ValueTracker, VGroup, VMobject, Write, always_redraw, linear,
    smooth, there_and_back, DashedLine, LaggedStart, GrowArrow,
)

import rigid
from common import (
    AXIS, AXIS_NAME, BG, BOOK_LAND, BOOK_MOI, FRAME, GRID, INK, INK2, LOGO,
    RACKET_LAND, LiveGlobe, T, Track, View, VScene, book, globe, landscape,
    live, look, on_globe, polyline, racket, tip,
)

SPIN = 2 * np.pi * 0.5      # half a turn a second
MOI = rigid.MOI


def tex(s, size=40, color=INK):
    return MathTex(s, font_size=size, color=color)


def align(k):
    """World rotation putting body axis k up, k+1 to the right, k+2 at the viewer."""
    R = np.zeros((3, 3))
    R[1, k] = 1
    R[0, (k + 1) % 3] = 1
    R[2, (k + 2) % 3] = 1
    if np.linalg.det(R) < 0:
        R[2, (k + 2) % 3] = -1
    return R


def rot(axis, ang):
    return rigid.qmat(rigid.qaxis(axis, ang))


def spin_chart(track, k, t, origin, w=3.2, h=1.0, tmax=12.0):
    """The share of the spin about body axis k over time, as on the page."""
    o = np.asarray(origin, float)
    g = VGroup()
    g.add(Line(o + LEFT * w / 2, o + RIGHT * w / 2, stroke_color=GRID, stroke_width=2))
    for y in (1, -1):
        g.add(Line(o + LEFT * w / 2 + UP * y * h / 2, o + RIGHT * w / 2 + UP * y * h / 2,
                   stroke_color=GRID, stroke_width=1))
    i = track.i(t)
    if i > 1:
        ts = track.ts[:i + 1]
        ys = track.dirs[:i + 1, k]
        pts = np.stack([o[0] - w / 2 + w * ts / tmax, o[1] + ys * h / 2, 0 * ts], 1)
        g.add(polyline(pts, AXIS[k], 3.5))
    return g


def face_up_track(n0, up, duration, eps_face=(0, 1, 0), **kw):
    """A track whose racket starts with its strings facing world eps_face."""
    best, by = -2, 0
    for yaw in np.linspace(0, 2 * np.pi, 73):
        R = rigid.simulate(n0, up=up, yaw=yaw, duration=0, **kw)[2][0]
        v = R[:, 2] @ np.asarray(eps_face)
        if v > best:
            best, by = v, yaw
    return Track.run(n0, up=up, yaw=by, duration=duration, **kw)


# ---- a wing nut and a satellite -------------------------------------------
def _wingnut():
    th = np.linspace(0, 2 * np.pi, 7)
    hexa = np.stack([0.3 * np.cos(th), 0.3 * np.sin(th), 0 * th], 1)
    wing = np.array([[0.28, 0, -0.18], [0.95, 0, 0.05], [0.9, 0, 0.5], [0.28, 0, 0.18]])
    wings = [wing, wing * np.array([-1, 1, 1])]
    # masses: the barrel as a dense ring, the wings as a grid over their area
    pts = []
    for z in np.linspace(-0.18, 0.18, 7):
        for a in np.linspace(0, 2 * np.pi, 36, endpoint=False):
            pts.append([0.3 * np.cos(a), 0.3 * np.sin(a), z, 1.0])
    for sx in (1, -1):
        for u in np.linspace(0, 1, 20):
            for v in np.linspace(0, 1, 20):
                lo = (1 - u) * wing[0] + u * wing[1]
                hi = (1 - u) * wing[3] + u * wing[2]
                p = (1 - v) * lo + v * hi
                pts.append([sx * p[0], 0, p[2], 0.55])
    pts = np.array(pts)
    zc = (pts[:, 2] * pts[:, 3]).sum() / pts[:, 3].sum()
    p = pts[:, :3] - [0, 0, zc]
    m = pts[:, 3]
    moi = np.array([(m * (p[:, 1] ** 2 + p[:, 2] ** 2)).sum(),
                    (m * (p[:, 0] ** 2 + p[:, 2] ** 2)).sum(),
                    (m * (p[:, 0] ** 2 + p[:, 1] ** 2)).sum()])
    # Reorder to (smallest, middle, largest): x, z (the bolt), y.
    order = np.argsort(moi)
    shift = np.array([0, 0, -zc])
    shapes = dict(hex_lo=hexa + [0, 0, -0.18] + shift, hex_hi=hexa + [0, 0, 0.18] + shift,
                  wings=[w + shift for w in wings])
    return moi, order, shapes


WN_MOI, WN_ORDER, WN = _wingnut()


def wingnut(R, view, scale=1.6):
    """Draw the wing nut. R turns sorted-axis coordinates into the world, so
    the nut's own coordinates are permuted into (small, middle, large) first."""
    P = np.zeros((3, 3))
    for new, old in enumerate(WN_ORDER):
        P[new, old] = 1
    M = R @ P
    w = lambda p: (M @ (np.asarray(p) * scale).T).T
    g = VGroup()
    faces = []
    for wing in WN["wings"]:
        faces.append(wing)
    for i in range(6):
        a, b = WN["hex_lo"][i], WN["hex_lo"][i + 1]
        c, d = WN["hex_hi"][i + 1], WN["hex_hi"][i]
        faces.append(np.array([a, b, c, d]))
    faces.sort(key=lambda f: view.depth(w(f)).mean())
    for f in faces:
        g.add(Polygon(*view.pts(w(f)), fill_color="#b8bcc2", fill_opacity=1,
                      stroke_color=FRAME, stroke_width=2))
    return g


SAT_SIZE = np.array([2.4, 0.42, 0.34])
SAT_MOI = np.array([(SAT_SIZE[1] ** 2 + SAT_SIZE[2] ** 2) / 12,
                    (SAT_SIZE[0] ** 2 + SAT_SIZE[2] ** 2) / 12 * 0.93,
                    (SAT_SIZE[0] ** 2 + SAT_SIZE[1] ** 2) / 12])


def satellite(R, view):
    """A long thin body with four whip antennas, after Explorer 1."""
    h = SAT_SIZE / 2
    w = lambda p: (R @ np.asarray(p).T).T
    g = VGroup()
    th = np.linspace(0, 2 * np.pi, 33)
    for x in np.linspace(-h[0], h[0], 5):
        ring = np.stack([0 * th + x, h[1] * np.cos(th), h[2] * np.sin(th)], 1)
        g.add(polyline(view.pts(w(ring)), FRAME, 2.5))
    for a in np.linspace(0, 2 * np.pi, 8, endpoint=False):
        line = np.array([[-h[0], h[1] * np.cos(a), h[2] * np.sin(a)],
                         [h[0], h[1] * np.cos(a), h[2] * np.sin(a)]])
        g.add(polyline(view.pts(w(line)), FRAME, 2.5))
    for a in (0.785, 2.356, 3.927, 5.498):
        base = np.array([0.1, h[1] * np.cos(a), h[2] * np.sin(a)])
        end = base + np.array([-0.35, 0.9 * np.cos(a), 0.9 * np.sin(a)])
        g.add(polyline(view.pts(w(np.array([base, end]))), LOGO, 3))
    return g


# =============================================================================
class S1Opening(VScene):
    def construct(self):
        title = T("The Tennis Racket Theorem", 60, weight="BOLD").to_edge(UP, buff=0.6)
        sub = T("Why a spin about the middle axis flips over", 32, INK2).next_to(title, DOWN)
        self.play(FadeIn(title), FadeIn(sub), run_time=1.2)

        # One end-over-end toss: the spin axis points away to the left, so the
        # racket turns in a plane seen at an angle, logo towards the viewer.
        L = -np.array([0.7, 0, 0.7]) / np.sqrt(0.98)
        fn = np.array([-0.7, 0, 0.7]) / np.sqrt(0.98)
        toss = face_up_track(rigid.off_axis(1, 0.015), L, 9, eps_face=fn, spin_rate=SPIN)
        CATCH = 2.05
        t = ValueTracker(0)
        view = View(DOWN * 0.7, 1.0, elev=0.12, yaw=-0.785)
        r = live(lambda: racket(toss.R(t.get_value()), view, axes=False, momentum=False))
        with self.voice("Hold a tennis racket by the handle, with the strings facing you. "
                        "Toss it so that it turns end over end, once around, "
                        "and catch it by the handle again.") as v:
            self.add(r)
            self.wait(max(0.1, v.left() - 4.2))
            self.play(t.animate.set_value(CATCH), run_time=4.1, rate_func=linear)
        self.play(FadeOut(title), FadeOut(sub), run_time=0.6)

        # Before and after, side by side.
        def snap(R, x, label):
            vw = View(RIGHT * x + DOWN * 0.5, 1.0, elev=0.12, yaw=-0.785)
            return VGroup(racket(R, vw, axes=False, momentum=False),
                          T(label, 30).move_to(RIGHT * x + UP * 2.6))
        before = snap(toss.R(0), -3.2, "Thrown: logo facing you")
        after = snap(toss.R(CATCH), 3.2, "Caught: logo facing away")
        with self.voice("Something strange has happened. The racket has also turned over. "
                        "The face that pointed at you now points away, and nobody twisted it.") as v:
            self.play(FadeOut(r), FadeIn(before), run_time=1)
            self.play(FadeIn(after), run_time=1)
        self.play(FadeOut(before), FadeOut(after), run_time=0.6)

        # Three spins side by side.
        tracks = [Track.run(rigid.off_axis(k, 0.01), spin_rate=SPIN, duration=40) for k in range(3)]
        t3 = ValueTracker(0)
        xs = [-4.6, 0, 4.6]
        views = [View(RIGHT * x + DOWN * 0.4, 0.95) for x in xs]
        rk = [live(lambda k=k: racket(tracks[k].R(t3.get_value()), views[k])) for k in range(3)]
        labels = VGroup(*[T(["About the handle", "End over end", "Flat, like a frisbee"][k], 28,
                            AXIS[k], weight="BOLD").move_to(RIGHT * xs[k] + UP * 2.7)
                          for k in range(3)])
        with self.voice("Spin it the other two ways, and nothing strange happens. "
                        "Spun about the handle, it stays steady. "
                        "Spun flat, like a frisbee, it stays steady too.") as v:
            self.add(rk[0], rk[2])
            self.play(FadeIn(labels[0]), FadeIn(labels[2]), run_time=0.8)
            self.play(t3.animate.set_value(v.left()), run_time=v.left(), rate_func=linear)
        with self.voice("Only the end-over-end spin goes wrong. That spin is about the middle "
                        "of the racket's three axes. The rule is called the tennis racket "
                        "theorem, or the intermediate axis theorem.") as v:
            self.add(rk[1])
            self.play(FadeIn(labels[1]), run_time=0.8)
            t0 = t3.get_value()
            self.play(t3.animate.set_value(t0 + v.left()), run_time=v.left(), rate_func=linear)
        self.play(*[FadeOut(m) for m in rk + [labels]], run_time=0.6)

        # The wing nut.
        wn = face_up_track(rigid.off_axis(1, 0.003), (0, 1, 0), 30, moi=np.sort(WN_MOI),
                           spin_rate=2 * np.pi * 0.7)
        tw = ValueTracker(0)
        wview = View(RIGHT * 2.8 + DOWN * 0.2, 1.0)
        nut = live(lambda: wingnut(wn.R(tw.get_value()), wview, scale=2.0))
        cap = VGroup(T("Salyut 7, 1985", 34, weight="BOLD"),
                     T("Vladimir Dzhanibekov's wing nut", 28, INK2)).arrange(DOWN, aligned_edge=LEFT)
        cap.to_edge(LEFT, buff=0.9).shift(UP * 0.4)
        with self.voice("In 1985, the cosmonaut Vladimir Dzhanibekov was working on the "
                        "Salyut 7 space station. He spun a wing nut off its bolt and watched "
                        "it drift across the cabin, flipping over, and back, again and again.",
                        speak="In 1985, the cosmonaut Vladimir Janibekov was working on the "
                        "Salyoot 7 space station. He spun a wing nut off its bolt and watched "
                        "it drift across the cabin, flipping over, and back, again and again.") as v:
            self.add(nut)
            self.play(FadeIn(cap), run_time=0.8)
            self.play(tw.animate.set_value(v.left()), run_time=v.left(), rate_func=linear)

        bk = Track.run(rigid.off_axis(1, 0.01), moi=BOOK_MOI, spin_rate=SPIN, duration=30)
        tb = ValueTracker(0)
        bview = View(RIGHT * 3.6 + DOWN * 0.2, 1.4)
        bob = live(lambda: book(bk.R(tb.get_value()), bview, axes=False, momentum=False))
        cap2 = VGroup(T("A phone does it.", 34, weight="BOLD"),
                      T("So does a book with a rubber band round it.", 28, INK2)
                      ).arrange(DOWN, aligned_edge=LEFT).to_edge(LEFT, buff=0.9).shift(UP * 0.4)
        with self.voice("A phone does the same, and so does a book with a rubber band around it.") as v:
            self.play(FadeOut(nut), FadeOut(cap), run_time=0.5)
            self.add(bob)
            self.play(FadeIn(cap2), run_time=0.6)
            self.play(tb.animate.set_value(v.left()), run_time=v.left(), rate_func=linear)

        plan = VGroup(
            T("This video", 34, weight="BOLD"),
            T("0.  A refresher on spinning", 30),
            T("1.  Ride along with the racket", 30),
            T("2.  A globe with peaks, pits and passes", 30),
            T("3.  Euler's equations", 30),
        ).arrange(DOWN, aligned_edge=LEFT, buff=0.32).move_to(ORIGIN)
        with self.voice("This video explains why, in three different ways. "
                        "First, a short refresher on how things spin.") as v:
            self.play(FadeOut(bob), FadeOut(cap2), run_time=0.5)
            self.play(LaggedStart(*[FadeIn(m) for m in plan], lag_ratio=0.25), run_time=2.5)
        self.play(FadeOut(plan), run_time=0.6)


# =============================================================================
class S2Refresher(VScene):
    def construct(self):
        head = T("A refresher on spinning", 40, weight="BOLD").to_edge(UP, buff=0.4)
        self.play(FadeIn(head), run_time=0.6)

        # Momentum.
        puck = Circle(0.35, color=INK, fill_color="#9aa7b4", fill_opacity=1).move_to(LEFT * 5 + DOWN * 0.5)
        vel = always_redraw(lambda: Arrow(puck.get_right(), puck.get_right() + RIGHT * 1.3,
                                          buff=0, color=LOGO, stroke_width=6))
        eq1 = tex(r"p = m\,v", 54).move_to(UP * 1.6)
        with self.voice("Newton's first law says that something moving keeps moving, in a "
                        "straight line at a steady speed, unless a force acts on it. "
                        "What stays fixed is its momentum: its mass times its velocity.") as v:
            self.add(puck, vel)
            self.play(FadeIn(eq1), run_time=0.8)
            self.play(puck.animate.move_to(RIGHT * 4 + DOWN * 0.5), run_time=v.left(), rate_func=linear)
        self.play(FadeOut(puck), FadeOut(vel), FadeOut(eq1), run_time=0.5)

        # Angular momentum: a spinning wheel.
        ang = ValueTracker(0)
        def wheel():
            c = LEFT * 2.5 + DOWN * 0.4
            g = VGroup(Circle(1.2, color=INK, stroke_width=6).move_to(c))
            a = ang.get_value()
            for k in range(3):
                d = np.array([np.cos(a + k * 2.094), np.sin(a + k * 2.094), 0])
                g.add(Line(c, c + 1.2 * d, color=INK, stroke_width=4))
            g.add(Dot(c, color=INK))
            return g
        wh = always_redraw(wheel)
        eq2 = VGroup(T("Angular momentum stays fixed", 32),
                     T("unless a torque (a twist) acts", 32, INK2)).arrange(DOWN).move_to(RIGHT * 3 + UP * 0.5)
        with self.voice("Spinning has its own first law. Something spinning keeps spinning, "
                        "unless a twist, called a torque, acts on it. "
                        "What stays fixed is its angular momentum.") as v:
            self.add(wh)
            self.play(FadeIn(eq2), ang.animate.set_value(6), run_time=v.left(), rate_func=linear)
        self.play(FadeOut(wh), FadeOut(eq2), run_time=0.5)

        # A thrown racket: gravity moves it, the angular momentum arrow stays put.
        tr = Track.run(rigid.off_axis(1, 0.01), spin_rate=SPIN, duration=20)
        t = ValueTracker(0)
        def flying():
            s = t.get_value()
            f = (s % 8) / 8
            c = np.array([-4.5 + 9 * f, -2.0 + 6.0 * f * (1 - f), 0])
            vw = View(c, 0.95)
            return racket(tr.R(s), vw)
        fl = always_redraw(flying)
        note = T("The dashed arrow is the angular momentum.", 28, INK2).to_edge(DOWN, buff=0.4)
        with self.voice("Gravity pulls a thrown racket down, but it pulls on its centre of mass, "
                        "so it does not twist it. In the air, the racket's angular momentum "
                        "stays the same: the same size, pointing the same way, for the whole "
                        "flight. The racket can turn over. The arrow cannot.") as v:
            self.add(fl)
            self.play(FadeIn(note), run_time=0.6)
            self.play(t.animate.set_value(v.left()), run_time=v.left(), rate_func=linear)
        self.play(FadeOut(fl), FadeOut(note), run_time=0.5)

        # Moment of inertia.
        pair = VGroup(tex(r"F = m\,a", 64), T("Mass:", 30, weight="BOLD"),
                      T("how hard to get it moving", 28, INK2)
                      ).arrange(DOWN, buff=0.25).move_to(LEFT * 3.5 + UP * 0.2)
        pair2 = VGroup(tex(r"\tau = I\,\alpha", 64), T("Moment of inertia:", 30, weight="BOLD"),
                       T("how hard to get it turning", 28, INK2)
                       ).arrange(DOWN, buff=0.25).move_to(RIGHT * 3.5 + UP * 0.2)
        with self.voice("For straight-line motion, mass says how hard it is to get something "
                        "moving. For spinning, the matching quantity is the moment of inertia: "
                        "how hard it is to get something turning, about a particular axis.") as v:
            self.play(FadeIn(pair), run_time=1)
            self.wait(max(0.1, v.left() - 3.5))
            self.play(FadeIn(pair2), run_time=1)
        self.play(FadeOut(pair), FadeOut(pair2), run_time=0.5)

        # Dumbbell: I = sum m r^2.
        r = ValueTracker(1.0)
        spin = ValueTracker(0)
        def dumbbell():
            c = LEFT * 2.6 + DOWN * 0.6
            a = spin.get_value()
            d = np.array([np.cos(a), np.sin(a) * 0.18, 0])
            R = r.get_value() * 1.3
            g = VGroup(DashedLine(c + UP * 2.0, c + DOWN * 2.0, color=INK2),
                       Line(c - d * 2.8, c + d * 2.8, color=INK2, stroke_width=4))
            for sg in (1, -1):
                g.add(Dot(c + sg * d * R, radius=0.26, color=FRAME))
            return g
        db = always_redraw(dumbbell)
        eqI = tex(r"I = \sum m\,r^2", 56).move_to(RIGHT * 3 + UP * 1.4)
        readout = VGroup(T("Twice the distance:", 30, INK2),
                         T("four times the moment of inertia", 30, INK2)
                         ).arrange(DOWN).move_to(RIGHT * 3 + DOWN * 0.4)
        with self.voice("It depends on where the mass is. Each bit of mass counts its mass "
                        "times the square of its distance from the axis. Take two weights on a "
                        "rod. Slide them out to twice the distance, and the moment of inertia "
                        "goes up four times.") as v:
            self.add(db)
            self.play(FadeIn(eqI), run_time=0.8)
            self.wait(max(0.1, v.left() - 4.5))
            self.play(r.animate.set_value(2.0), run_time=2.5)
            self.play(FadeIn(readout), run_time=0.8)
        self.play(FadeOut(readout), run_time=0.4)

        # Skater: L = I omega fixed.
        def rate():
            return 1.6 / r.get_value() ** 2
        spin.add_updater(lambda m, dt: m.increment_value(rate() * dt))
        self.add(spin)
        eqL = tex(r"L = I\,\omega", 56).move_to(RIGHT * 3 + DOWN * 0.3)
        with self.voice("A figure skater uses this. Arms out: a large moment of inertia, and a "
                        "slow spin. Arms in: a small moment of inertia, and a fast spin. "
                        "The angular momentum, the moment of inertia times the spin rate, "
                        "stays the same.") as v:
            self.play(FadeIn(eqL), run_time=0.8)
            self.wait(1.5)
            self.play(r.animate.set_value(0.55), run_time=2.5)
            self.wait(max(0.1, v.left() - 2.6))
            self.play(r.animate.set_value(1.6), run_time=2.5)

        eqE = tex(r"E = \tfrac{1}{2} I\,\omega^2 = \frac{L^2}{2I}", 56).move_to(RIGHT * 3 + DOWN * 2.1)
        with self.voice("Energy has its own formula. The energy of a spin is one half times the "
                        "moment of inertia times the spin rate squared. With the angular momentum "
                        "fixed, that comes to L squared over twice the moment of inertia. "
                        "So a small moment of inertia means a fast spin with a lot of energy, "
                        "and a large one means a slow spin with little energy. That comes back "
                        "in explanation two.") as v:
            self.play(Write(eqE), run_time=2)
            self.play(r.animate.set_value(0.6), run_time=3)
            self.play(r.animate.set_value(1.6), run_time=3)
        spin.clear_updaters()
        self.play(FadeOut(db), FadeOut(eqI), FadeOut(eqL), FadeOut(eqE), run_time=0.6)

        # The three axes of the racket.
        turn = ValueTracker(0)
        R0 = rot([1, 0, 0], -0.9) @ align(2) @ rot([0, 0, 1], 0.5)
        hv = View(LEFT * 2.3 + DOWN * 0.3, 1.35, elev=0.25)
        show = ValueTracker(0)
        def three():
            k = int(show.get_value())
            only = [0, 1, 2] if k == 3 else ([k] if k >= 0 else [])
            return racket(rot([0, 1, 0], turn.get_value()) @ R0, hv, momentum=False,
                          only_axis=only, axis_width=7)
        rr = always_redraw(three)
        turn.add_updater(lambda m, dt: m.increment_value(0.25 * dt))
        self.add(turn, rr)
        lines = []
        texts = [("Long axis", "along the handle", "smallest moment"),
                 ("Middle axis", "across the strings", "in between"),
                 ("Short axis", "through the strings", "largest moment")]
        for k, (a, b, c) in enumerate(texts):
            lines.append(VGroup(T(a, 32, AXIS[k], weight="BOLD"), T(b + ":  " + c, 26, INK2)
                                ).arrange(DOWN, aligned_edge=LEFT, buff=0.12))
        col = VGroup(*lines).arrange(DOWN, aligned_edge=LEFT, buff=0.5).move_to(RIGHT * 3.6 + DOWN * 0.2)
        say = [
            "A rigid object has three special axes through its centre of mass, at right angles "
            "to each other. On a racket, the long axis runs along the handle. Nearly all the mass "
            "is close to it, so its moment of inertia is the smallest.",
            "The short axis goes straight through the strings. Every part of the racket is far "
            "from it, so its moment of inertia is the largest.",
            "The middle axis lies across the strings, in the plane of the face. Its moment of "
            "inertia is in between.",
        ]
        for k, idx in enumerate([0, 2, 1]):
            with self.voice(say[k]) as v:
                show.set_value(idx)
                self.play(FadeIn(lines[idx]), run_time=0.8)
        show.set_value(3)
        order = tex(r"I_1 < I_2 < I_3", 56).move_to(RIGHT * 3.6 + UP * 2.2)
        with self.voice("Call the three moments I one, I two and I three, from smallest to "
                        "largest. The theorem says that a spin about the axis of the smallest or "
                        "the largest moment is steady, and a spin about the middle one is not.") as v:
            self.play(FadeIn(order), run_time=1)
        turn.clear_updaters()
        self.play(FadeOut(rr), FadeOut(col), FadeOut(order), FadeOut(head), run_time=0.6)

        # The simulation, three panels with their charts.
        tracks = [Track.run(rigid.off_axis(k, 0.01), spin_rate=SPIN, duration=40) for k in range(3)]
        t3 = ValueTracker(0)
        xs = [-4.6, 0, 4.6]
        views = [View(RIGHT * x + UP * 1.0, 0.85) for x in xs]
        rk = [always_redraw(lambda k=k: racket(tracks[k].R(t3.get_value()), views[k])) for k in range(3)]
        ch = [always_redraw(lambda k=k: spin_chart(tracks[k], k, t3.get_value(),
                                                   RIGHT * xs[k] + DOWN * 2.6, w=3.6, h=1.1,
                                                   tmax=16)) for k in range(3)]
        lab = VGroup(*[T(AXIS_NAME[k].capitalize(), 28, AXIS[k], weight="BOLD"
                         ).move_to(RIGHT * xs[k] + UP * 3.4) for k in range(3)])
        ctitle = T("Share of the spin about the axis, from +1 to -1", 24, INK2).move_to(DOWN * 1.6)
        with self.voice("Here is a simulation of all three, each started one percent off its "
                        "axis. The charts show how much of the spin is about that axis. "
                        "The long and short axes wobble a little and stay put. The middle axis "
                        "flips, and flips back, over and over.") as v:
            self.add(*rk, *ch)
            self.play(FadeIn(lab), FadeIn(ctitle), run_time=0.8)
            self.play(t3.animate.set_value(v.left()), run_time=v.left(), rate_func=linear)
        self.play(*[FadeOut(m) for m in rk + ch + [lab, ctitle]], run_time=0.6)


# =============================================================================
def cross_model(R, view, forces=False, a=1.5, b=0.7, axes=True):
    """Four weights on a cross: two far apart along the long axis (body 0),
    two closer along the middle axis (body 1). Centrifugal arrows push each
    weight away from the world vertical, the spin axis."""
    w = lambda p: (R @ np.asarray(p, float).T).T
    pts = np.array([[a, 0, 0], [-a, 0, 0], [0, b, 0], [0, -b, 0]])
    wp = w(pts)
    g = VGroup()
    top, bot = view.pts(np.array([[0, 2.4, 0], [0, -2.4, 0]]))
    g.add(DashedLine(bot, top, color="#9a9a9a", stroke_width=3))
    g.add(tip(top, top - bot, "#9a9a9a", 0.14))
    if axes:
        g.add(Line(*view.pts(w(np.array([[0, 0, -1.1], [0, 0, 1.1]]))), color=AXIS[2],
                   stroke_width=3, stroke_opacity=0.7))
    for i, j, k in ((0, 1, 0), (2, 3, 1)):
        g.add(Line(*view.pts(wp[[i, j]]), color=AXIS[k], stroke_width=6))
    order = np.argsort(view.depth(wp))
    for i in order:
        p = view.pts(wp[[i]])[0]
        g.add(Dot(p, radius=0.2, color=FRAME))
        if forces:
            radial = wp[i] * np.array([1, 0, 1])
            if np.linalg.norm(radial) > 0.03:
                q = view.pts((wp[i] + 0.8 * radial)[None])[0]
                g.add(Arrow(p, q, buff=0.18, color=LOGO, stroke_width=6,
                            max_tip_length_to_length_ratio=0.35))
    return g


class S3RideAlong(VScene):
    def construct(self):
        card = self.title_card("Explanation 1", "Ride along with the racket")
        with self.voice("Explanation one: ride along with the racket. Picture sitting on it as "
                        "it spins. From there the racket looks still, but two pretend forces "
                        "appear, the kind that throw you outwards on a merry-go-round.") as v:
            self.play(FadeIn(card), run_time=1)
        self.play(card.animate.scale(0.6).to_edge(UP, buff=0.3), run_time=0.8)

        yaw = ValueTracker(0.3)
        yaw.add_updater(lambda m, dt: m.increment_value(0.15 * dt))
        self.add(yaw)
        tilt = ValueTracker(0)
        # st: which body axis is up, which world axis the tilt turns about,
        # whether to draw the forces, the landscape, and where its ball is.
        st = {"k": 2, "about": np.array([1.0, 0, 0]), "forces": False,
              "f": lambda x, z: 0.55 * (x * x + z * z), "ball": lambda: (0.0, 0.0)}

        def model():
            R = rot(st["about"], tilt.get_value()) @ align(st["k"])
            vw = View(LEFT * 3.4 + DOWN * 0.5, 1.45, elev=0.42, yaw=yaw.get_value())
            return cross_model(R, vw, forces=st["forces"])
        cm = always_redraw(model)

        side = VGroup(T("Two weights far apart along the handle", 26, AXIS[0]),
                      T("Two weights closer together across the face", 26, AXIS[1]),
                      T("The same three axes, in the same order", 26, INK2)
                      ).arrange(DOWN, aligned_edge=LEFT, buff=0.3).move_to(RIGHT * 3.3 + UP * 0.6)
        with self.voice("Strip the racket down to four weights: two far apart along the handle, "
                        "and two closer together across the face. Its three axes line up with "
                        "the racket's, and their moments of inertia come in the same order.") as v:
            self.add(cm)
            self.play(LaggedStart(*[FadeIn(m) for m in side], lag_ratio=0.5), run_time=v.left())
        self.play(FadeOut(side), run_time=0.5)

        cf = VGroup(T("Centrifugal force:", 30, LOGO, weight="BOLD"),
                    T("straight out from the spin axis", 28, LOGO)).arrange(DOWN).move_to(RIGHT * 3.6 + UP * 1.2)
        with self.voice("The first pretend force is centrifugal force. It pushes each weight "
                        "straight out from the spin axis, harder the farther out the weight sits.") as v:
            st["forces"] = True
            self.play(FadeIn(cf), tilt.animate.set_value(0.3), run_time=v.left())

        lview = View(RIGHT * 3.4 + DOWN * 1.3, 1.25, elev=0.55, yaw=0.5)

        def inset():
            f = st["f"]
            g = landscape(f, lview, extent=1.0, n=11, color="#9a9a9a", width=1.6)
            x, z = st["ball"]()
            p = lview.pts(np.array([[x, f(x, z) + 0.06, z]]))[0]
            g.add(Dot(p, radius=0.13, color=LOGO).set_stroke(BG, 2))
            return g
        ins = always_redraw(inset)

        def word(s, color):
            return T(s, 34, color, weight="BOLD").move_to(RIGHT * 3.4 + UP * 0.7)

        # Short axis: a valley. The ball follows the tilt.
        st.update(k=2, about=np.array([1.0, 0, 0]),
                  ball=lambda: (0.0, 0.9 * tilt.get_value()))
        w1 = word("Short axis: a valley", AXIS[2])
        with self.voice("Spin about the short axis, through the face. All four weights are as far "
                        "from the axis as they can be. Tilt it a little, and the weights move "
                        "inwards. Centrifugal force pushes them back out, and the tilt shrinks. "
                        "The short axis sits in a valley.") as v:
            self.play(FadeOut(cf), FadeIn(ins), FadeIn(w1), tilt.animate.set_value(0), run_time=0.8)
            self.wait(max(0.1, v.left() - 5))
            for _ in range(2):
                self.play(tilt.animate.set_value(0.5), run_time=1.1)
                self.play(tilt.animate.set_value(0.0), run_time=1.1)

        # Long axis: a hilltop.
        st.update(k=0, about=np.array([1.0, 0, 0]), f=lambda x, z: -0.55 * (x * x + z * z),
                  ball=lambda: (0.0, min(0.95, 0.85 * tilt.get_value())))
        tilt.set_value(0.03)
        w2 = word("Long axis: a hilltop", AXIS[0])
        with self.voice("Spin about the long axis, along the handle. The far weights sit right on "
                        "the axis. Tilt it, and they swing outwards, where centrifugal force "
                        "pushes them farther. The tilt grows. By this force alone, the long axis "
                        "is a hilltop.") as v:
            self.play(FadeOut(w1), FadeIn(w2), run_time=0.6)
            self.wait(max(0.1, v.left() - 4))
            self.play(tilt.animate.set_value(1.15), run_time=3.2, rate_func=lambda s: s ** 2.2)

        # Middle axis: a saddle. Towards the long axis comes back; towards the short runs away.
        st.update(k=1, about=np.array([1.0, 0, 0]), f=lambda x, z: 0.55 * (x * x - z * z),
                  ball=lambda: (0.9 * tilt.get_value(), 0.0))
        tilt.set_value(0)
        w3 = word("Middle axis: a saddle", AXIS[1])
        with self.voice("Now the middle axis, across the face. Tilt it towards the long axis, and "
                        "mass moves inwards, so that tilt comes back. Tilt it towards the short "
                        "axis, and the weights swing out, so that tilt runs away. Uphill two ways "
                        "and downhill the other two: a saddle, like a mountain pass.") as v:
            self.play(FadeOut(w2), FadeIn(w3), run_time=0.6)
            self.wait(max(0.1, v.left() - 7.2))
            self.play(tilt.animate.set_value(0.45), run_time=1.2)
            self.play(tilt.animate.set_value(0.0), run_time=1.2)
            st.update(about=np.array([0, 0, 1.0]),
                      ball=lambda: (0.0, min(0.95, 0.85 * tilt.get_value())))
            tilt.set_value(0.03)
            self.play(tilt.animate.set_value(1.15), run_time=3.2, rate_func=lambda s: s ** 2.2)

        with self.voice("So centrifugal force alone says the long axis is unstable too. "
                        "But a racket spun along its handle is steady. You saw it. "
                        "Something is missing.") as v:
            self.play(FadeOut(w3), tilt.animate.set_value(0), run_time=1)
            st.update(k=0, f=lambda x, z: -0.55 * (x * x + z * z), ball=lambda: (0.0, 0.0))

        # Coriolis: circling the hilltop.
        cor = VGroup(T("Coriolis force:", 30, AXIS[0], weight="BOLD"),
                     T("sideways to the motion", 28, AXIS[0])).arrange(DOWN).move_to(RIGHT * 3.4 + UP * 1.5)
        ph = ValueTracker(0)

        def circ():
            a = ph.get_value()
            r = 0.36 + 0.04 * np.sin(3 * a)
            return r * np.cos(a), r * np.sin(a)

        def about_circ():
            a = ph.get_value()
            return np.array([-np.sin(a), 0, np.cos(a)])
        with self.voice("The missing piece is the second pretend force: the Coriolis force. "
                        "It acts only on parts that are moving in the spinning frame, and it "
                        "pushes them sideways to their motion. As the racket starts to roll off "
                        "the hilltop, the Coriolis force turns that motion sideways, so it "
                        "circles the hilltop instead of falling off. Winds do the same around a "
                        "high-pressure system on the turning Earth.",
                        speak="The missing piece is the second pretend force: the Coriolis force. "
                        "It acts only on parts that are moving in the spinning frame, and it "
                        "pushes them sideways to their motion. As the racket starts to roll off "
                        "the hilltop, the Coriolis force turns that motion sideways, so it "
                        "circles the hilltop instead of falling off. Winds do the same around a "
                        "high pressure system on the turning Earth.") as v:
            self.play(FadeIn(cor), run_time=0.8)
            st["ball"] = circ
            tilt.set_value(0.3)
            ph.add_updater(lambda m: st.__setitem__("about", about_circ()))
            self.add(ph)
            self.play(ph.animate.set_value(2.5 * np.pi), run_time=v.left(), rate_func=linear)
            ph.clear_updaters()

        # The saddle cannot be saved: the ball curves, then runs off downhill.
        st.update(k=1, f=lambda x, z: 0.55 * (x * x - z * z))
        es = ValueTracker(0)

        def esc():
            s = es.get_value()
            z = min(0.97, 0.03 * np.exp(1.9 * s))
            x = 0.22 * np.sin(2.6 * s) * np.exp(-0.2 * s)
            return x, z
        st["ball"] = esc
        kt = T("Kelvin and Tait, 1870s", 26, INK2).move_to(RIGHT * 3.4 + DOWN * 3.4)
        w4 = word("Middle axis: a saddle", AXIS[1])
        with self.voice("On a hilltop, every direction is downhill, and steering sideways can "
                        "keep the racket going round. On a saddle it cannot. One direction is "
                        "uphill and one is downhill, and whatever the steering does, the downhill "
                        "direction wins. The racket tips into it, and that is the flip. "
                        "Kelvin and Tait proved this rule in the 1870s.") as v:
            self.play(FadeOut(cor), FadeIn(w4), tilt.animate.set_value(0), run_time=0.6)
            self.wait(max(0.1, v.left() - 7))
            st["about"] = np.array([0, 0, 1.0])
            es.add_updater(lambda m: tilt.set_value(1.2 * np.hypot(*esc())))
            self.add(es)
            self.play(es.animate.set_value(1.85), run_time=4, rate_func=linear)
            es.clear_updaters()
            self.play(FadeIn(kt), run_time=0.8)
        yaw.clear_updaters()
        self.play(*[FadeOut(m) for m in self.mobjects], run_time=0.8)


# =============================================================================
class S4Globe(VScene):
    def construct(self):
        card = self.title_card("Explanation 2", "A globe with peaks, pits and passes")
        with self.voice("Explanation two uses no forces at all, only the two things that stay "
                        "fixed: the angular momentum and the energy.") as v:
            self.play(FadeIn(card), run_time=1)
        self.play(FadeOut(card), run_time=0.6)

        bk = Track.run(rigid.off_axis(1, 0.01), moi=BOOK_MOI, spin_rate=SPIN, duration=60)
        tb = ValueTracker(0)
        bview = View(LEFT * 4.4 + DOWN * 0.9, 0.95)
        state = {"track": bk}
        bob = always_redraw(lambda: book(state["track"].R(tb.get_value()), bview))
        note = T("A book's three moments are more evenly spread.", 26, INK2).to_edge(DOWN, buff=0.4)
        with self.voice("This one is easier to see with a book, whose three moments of inertia "
                        "are more evenly spread. A racket gives the same picture, squashed.") as v:
            self.add(bob)
            self.play(FadeIn(note), tb.animate.set_value(v.left()), run_time=v.left(), rate_func=linear)
        self.play(FadeOut(note), run_time=0.4)

        yaw = ValueTracker(-0.55)
        pitch = ValueTracker(0.45)
        gs = {"contours": False, "seps": False, "markers": False, "shade": 0.0, "trail": False,
              "dot": True, "water": None}
        centre = RIGHT * 2.5 + DOWN * 0.1
        RAD = 2.9

        def gstate():
            s = tb.get_value()
            tr = state["track"]
            i = tr.i(s)
            lo = max(0, i - 6 * 60)
            return dict(G=look(yaw.get_value(), pitch.get_value()), centre=centre, radius=RAD,
                        contours=gs["contours"], seps=gs["seps"], markers=gs["markers"],
                        trail=tr.dirs[lo:i + 1:2] if gs["trail"] else None,
                        dot=tr.n(s) if gs["dot"] else None, water=gs["water"])

        plain = Circle(RAD, stroke_color=INK2, stroke_width=1.5, fill_color="#e8e4da",
                       fill_opacity=1).move_to(centre)
        dot0 = always_redraw(lambda: globe(picture=False, **{**gstate(), "contours": False,
                                                             "seps": False})[1])
        with self.voice("From the book's own point of view, its angular momentum can point in "
                        "any direction. Its size is fixed, so each direction is a point on a "
                        "globe, and the book's spin at any moment is a dot on that globe.") as v:
            self.play(FadeIn(plain), run_time=1)
            self.add(dot0)
            self.play(tb.animate.set_value(tb.get_value() + v.left()), run_time=v.left(),
                      rate_func=linear)
        with self.voice("The six places where the axes meet the globe are spins purely about "
                        "one axis: blue for the long axis, orange for the middle, and green for "
                        "the short. Each axis shows up twice, once for each direction of spin.") as v:
            gs["markers"] = True
            self.play(tb.animate.set_value(tb.get_value() + v.left()), run_time=v.left(),
                      rate_func=linear)

        lg = LiveGlobe(gstate, px=560)
        eq = tex(r"E = \frac{L_1^2}{2I_1} + \frac{L_2^2}{2I_2} + \frac{L_3^2}{2I_3}", 40
                 ).move_to(LEFT * 4.0 + UP * 2.6)
        with self.voice("Now the energy. With the angular momentum fixed, the energy is L squared "
                        "over twice the moment of inertia, added up over the three axes. Spinning "
                        "about the long axis, with the smallest moment, takes the most energy. "
                        "Spinning about the short axis takes the least. Shade the globe by "
                        "energy, and treat energy as height.") as v:
            self.play(Write(eq), run_time=2)
            self.add(lg)
            self.remove(dot0)
            self.play(FadeOut(plain), run_time=1.5)
            self.play(tb.animate.set_value(tb.get_value() + v.left()), run_time=v.left(),
                      rate_func=linear)

        def label(n, text, color, d):
            p, _ = on_globe(n, look(yaw.get_value(), pitch.get_value()), centre, RAD)
            return T(text, 28, color, weight="BOLD").next_to(p, d, buff=0.18)
        gs["dot"] = False
        labs = VGroup(label([1, 0, 0], "peak", AXIS[0], RIGHT),
                      label([0, 0, 1], "pit", AXIS[2], LEFT),
                      label([0, 1, 0], "pass", AXIS[1], UP))
        for m in labs:
            m.set_stroke(BG, 6, background=True)
        with self.voice("The ends of the long axis are two peaks. The ends of the short axis "
                        "are two pits. The ends of the middle axis are mountain passes: uphill "
                        "towards the peaks, and downhill towards the pits.") as v:
            for m in labs:
                self.play(FadeIn(m), run_time=0.7)
                self.wait(max(0.1, v.left() / 3 - 0.7) if v.left() > 1 else 0.1)
        with self.voice("Energy is fixed as well, so the dot can never go uphill or downhill. "
                        "It can only walk along a contour line: a path of constant height.") as v:
            gs["contours"] = True
            self.wait(v.left())
        self.play(FadeOut(labs), FadeOut(eq), run_time=0.6)

        # Near a peak, then near a pit.
        gs.update(dot=True, trail=True)
        state["track"] = Track.run(rigid.off_axis(0, 0.12), moi=BOOK_MOI, spin_rate=SPIN, duration=60)
        tb.set_value(0)
        with self.voice("Near a peak, the contours are small rings. A book spun close to its long "
                        "axis walks a small circle around the peak and never leaves. That is a "
                        "steady spin with a small wobble. The same happens near a pit.") as v:
            self.play(tb.animate.set_value(v.left() * 0.55), run_time=v.left() * 0.55, rate_func=linear)
            state["track"] = Track.run(rigid.off_axis(2, 0.12), moi=BOOK_MOI, spin_rate=SPIN, duration=60)
            tb.set_value(0)
            self.play(tb.animate.set_value(v.left()), run_time=v.left(), rate_func=linear)

        # Through a pass.
        mid = Track.run(rigid.off_axis(1, 0.01), moi=BOOK_MOI, spin_rate=SPIN, duration=60)
        state["track"] = mid
        tb.set_value(0)
        # Turn the globe so the first flip runs down its front: look straight
        # at the point where the dot first crosses the globe's equator.
        first = mid.dirs[np.argmax(mid.dirs[:, 1] < 0)]
        with self.voice("Through a pass, the contour is an X. Start the dot a hair away from the "
                        "pass, and it follows that line away, across the globe, to the pass on "
                        "the far side, which is the middle axis pointing the other way. That "
                        "journey is the flip. Then the dot walks back, and the book flips again.") as v:
            gs["seps"] = True
            self.play(yaw.animate.set_value(np.arctan2(-first[0], first[2])),
                      pitch.animate.set_value(0.25), run_time=1.5)
            self.play(tb.animate.set_value(v.left() * 0.9), run_time=v.left(), rate_func=linear)
        self.play(FadeOut(bob), run_time=0.5)

        # Flooding.
        gs.update(dot=False, trail=False)
        lvl = ValueTracker(0)
        gs_water = lambda: lvl.get_value()
        orig_state = gstate

        def flooded():
            d = orig_state()
            d["water"] = gs_water()
            return d
        lg.state = flooded
        pass_h = BOOK_LAND.height(np.array([0, 1, 0]))
        with self.voice("Why must there be a pass at all? Flood the globe slowly from the two pits. "
                        "Two lakes form, and they grow as the water rises. The place where they "
                        "first touch is a pass: from there, the ground rises in two directions "
                        "and falls in two.") as v:
            self.play(yaw.animate.set_value(0.0), pitch.animate.set_value(1.0), run_time=1.2)
            self.play(lvl.animate.set_value(pass_h + 0.004), run_time=v.left() - 1.0, rate_func=linear)
            p, _ = on_globe([0, 1, 0], look(yaw.get_value(), pitch.get_value()), centre, RAD)
            self.play(Indicate(Dot(p, radius=0.2, color=AXIS[1]), color=AXIS[1], scale_factor=1.6),
                      run_time=1)

        rule = VGroup(T("peaks + pits − passes = 2", 36, weight="BOLD"),
                      T("2 + 2 − 2 = 2", 36, INK2)).arrange(DOWN, buff=0.35).move_to(LEFT * 3.6 + UP * 0.4)
        with self.voice("A theorem of topology says that on any landscape shaped like a globe, "
                        "the number of peaks plus the number of pits, minus the number of passes, "
                        "is always two. Two peaks and two pits need two passes, and the only flat "
                        "places left are the two ends of the middle axis.",
                        speak="A theorem of topology says that on any landscape shaped like a globe, "
                        "the number of peaks, plus the number of pits, minus the number of passes, "
                        "is always two. Two peaks and two pits need two passes, and the only flat "
                        "places left are the two ends of the middle axis.") as v:
            self.play(FadeIn(rule[0]), run_time=1)
            self.wait(max(0.1, v.left() - 4))
            self.play(FadeIn(rule[1]), run_time=1)
        self.play(FadeOut(rule), FadeOut(lg), run_time=0.8)


# =============================================================================
class S5Euler(VScene):
    def construct(self):
        card = self.title_card("Explanation 3", "Euler's equations")
        with self.voice("Explanation three is the one in textbooks. It uses the equations "
                        "Leonhard Euler wrote down for a spinning body, more than 250 years ago.",
                        speak="Explanation three is the one in textbooks. It uses the equations "
                        "Leonhard Oiler wrote down for a spinning body, more than 250 years ago.") as v:
            self.play(FadeIn(card), run_time=1)
        self.play(FadeOut(card), run_time=0.5)

        e1 = tex(r"I_1\,\dot\omega_1 = (I_2 - I_3)\,\omega_2\,\omega_3", 46)
        e2 = tex(r"I_2\,\dot\omega_2 = (I_3 - I_1)\,\omega_3\,\omega_1", 46)
        e3 = tex(r"I_3\,\dot\omega_3 = (I_1 - I_2)\,\omega_1\,\omega_2", 46)
        eqs = VGroup(e1, e2, e3).arrange(DOWN, buff=0.4).move_to(UP * 1.5)
        eqs.scale(1.2)
        with self.voice("Write omega one, omega two and omega three for how fast the racket spins "
                        "about each of its three axes. With no torque, Euler's equations say how "
                        "those rates change. Each one changes in proportion to the other two "
                        "multiplied together.",
                        speak="Write omega one, omega two and omega three for how fast the racket "
                        "spins about each of its three axes. With no torque, Oiler's equations say "
                        "how those rates change. Each one changes in proportion to the other two "
                        "multiplied together.") as v:
            self.play(LaggedStart(*[Write(e) for e in eqs], lag_ratio=0.4), run_time=4)

        setup = VGroup(tex(r"\omega_a \approx \Omega", 44),
                       tex(r"\omega_b,\ \omega_c\ \text{small}", 44)).arrange(RIGHT, buff=1.2
                                                                              ).move_to(DOWN * 0.9)
        with self.voice("Spin the racket about one axis, call it a, at a steady rate, capital "
                        "omega, and add small wobbles about the other two axes, b and c. "
                        "The product of two small wobbles is tiny, so the main spin hardly "
                        "changes. But each wobble drives the other. The wobble about b makes the "
                        "wobble about c change, and that change feeds back on b.") as v:
            self.play(FadeIn(setup), run_time=1)
        loop = tex(r"\ddot\omega_b = -\,\frac{(I_a - I_b)(I_a - I_c)}{I_b\,I_c}\,\Omega^2\,\omega_b", 50
                   ).move_to(DOWN * 2.5)
        with self.voice("Following the loop once gives this.") as v:
            self.play(Write(loop), run_time=2)
        self.play(FadeOut(eqs), FadeOut(setup), loop.animate.move_to(UP * 2.9), run_time=1)
        k_form = tex(r"\ddot x = -k\,x", 56).next_to(loop, DOWN, buff=0.4)

        # Spring and pencil.
        st = ValueTracker(0)

        def spring():
            c = LEFT * 3.6 + DOWN * 0.6
            x = 0.6 * np.cos(2.2 * st.get_value())
            wall = Line(c + LEFT * 2.2 + UP * 0.6, c + LEFT * 2.2 + DOWN * 0.6, color=INK, stroke_width=6)
            end = c + RIGHT * x
            n = 14
            pts = [c + LEFT * 2.2]
            for i in range(1, n):
                f = i / n
                p = (c + LEFT * 2.2) * (1 - f) + (end + LEFT * 0.35) * f
                pts.append(p + UP * (0.22 if i % 2 else -0.22))
            pts.append(end + LEFT * 0.35)
            box = Rectangle(width=0.7, height=0.7, color=INK, fill_color="#9aa7b4", fill_opacity=1).move_to(end)
            return VGroup(wall, polyline(np.array(pts), INK, 3), box)

        pt = ValueTracker(0)

        def pencil():
            base = RIGHT * 3.6 + DOWN * 1.6
            th = min(1.45, 0.03 * np.exp(2.0 * pt.get_value()))
            d = np.array([np.sin(th), np.cos(th), 0])
            n = np.array([d[1], -d[0], 0])
            L = 2.2
            body = Polygon(base, base + d * 0.35 + n * 0.1, base + d * L + n * 0.1,
                           base + d * L - n * 0.1, base + d * 0.35 - n * 0.1,
                           color=INK, fill_color="#e8b84a", fill_opacity=1, stroke_width=2)
            ground = Line(base + LEFT * 1.2, base + RIGHT * 2.6, color=INK2, stroke_width=3)
            return VGroup(ground, body)

        sp = always_redraw(spring)
        pe = always_redraw(pencil)
        ls = T("k positive: a spring", 30, AXIS[2], weight="BOLD").move_to(LEFT * 3.6 + UP * 0.5)
        lp = T("k negative: a pencil on its point", 30, LOGO, weight="BOLD").move_to(RIGHT * 3.6 + UP * 0.5)
        with self.voice("You may have met this equation before. When k is positive, it is a "
                        "spring: pull it, and it pulls back, so the wobble swings to and fro "
                        "and stays small. When k is negative, it is a pencil balanced on its "
                        "point: lean it a little, and the lean grows on itself until it falls.") as v:
            self.play(FadeIn(k_form), run_time=0.8)
            self.add(sp)
            self.play(FadeIn(ls), st.animate.set_value(5.0), run_time=5.0, rate_func=linear)
            self.add(pe)
            self.play(FadeIn(lp), st.animate.set_value(5.0 + v.left()), pt.animate.set_value(2.0),
                      run_time=v.left(), rate_func=linear)
        self.play(*[FadeOut(m) for m in (sp, pe, ls, lp, k_form)], run_time=0.6)

        # The sign of the product.
        prod = tex(r"(I_a - I_b)\,(I_a - I_c)", 56).move_to(UP * 1.2)
        with self.voice("So everything comes down to the sign of one product: the spin axis's "
                        "moment minus each of the other two.") as v:
            self.play(FadeIn(prod), run_time=1)
            self.play(Indicate(prod, color=AXIS[1]), run_time=1.2)

        rows = [
            (2, r"(+)\times(+) = +", "spring: steady"),
            (0, r"(-)\times(-) = +", "spring: steady"),
            (1, r"(+)\times(-) = -", "pencil: flips"),
        ]
        lines = VGroup()
        for k, s, w in rows:
            lines.add(VGroup(T(AXIS_NAME[k].capitalize() + " (" +
                               ["smallest", "middle", "largest"][k] + ")", 30, AXIS[k], weight="BOLD"),
                             tex(s, 44), T(w, 30, LOGO if k == 1 else INK)))
        for ln in lines:
            ln.arrange(RIGHT, buff=0.6)
        lines.arrange(DOWN, buff=0.45, aligned_edge=LEFT).move_to(DOWN * 1.3)
        say = ["Spin about the largest moment, and both differences are positive. The product is "
               "positive: a spring.",
               "Spin about the smallest, and both are negative. Negative times negative is "
               "positive: a spring again.",
               "Spin about the middle one, and one difference is positive while the other is "
               "negative. The product is negative: the pencil. The middle axis is the only one "
               "that is larger than one axis and smaller than the other, so it is the only one "
               "where the two differences disagree."]
        for ln, s in zip(lines, say):
            with self.voice(s) as v:
                self.play(FadeIn(ln), run_time=1)
        self.play(FadeOut(lines), FadeOut(prod), FadeOut(loop), run_time=0.6)

        lam = tex(r"\omega_b \propto e^{\lambda t}, \qquad \lambda = \Omega\,"
                  r"\sqrt{\frac{(I_2 - I_1)(I_3 - I_2)}{I_1\,I_3}}", 50).move_to(UP * 2.4)
        nums = VGroup(tex(r"\text{Racket: } \lambda \approx 0.91\,\Omega", 44),
                      tex(r"\text{one turn: } e^{2\pi \times 0.91} \approx 300\times", 44)
                      ).arrange(DOWN, buff=0.35).move_to(UP * 0.2)
        with self.voice("On the pencil, the wobble grows like e to the lambda t, with lambda equal "
                        "to capital omega times this square root. For the racket, lambda is about "
                        "nine tenths of the spin rate. Each full turn, the wobble grows about three "
                        "hundred times, so a racket thrown one percent off its middle axis flips "
                        "before it finishes its first turn.") as v:
            self.play(Write(lam), run_time=2.5)
            self.wait(max(0.1, v.left() - 9))
            self.play(FadeIn(nums[0]), run_time=1)
            self.wait(2.5)
            self.play(FadeIn(nums[1]), run_time=1)
        self.play(FadeOut(nums), run_time=0.5)

        tr = Track.run(rigid.off_axis(1, 0.01), spin_rate=SPIN, duration=40)
        t = ValueTracker(0)
        rv = View(LEFT * 3.6 + DOWN * 1.0, 1.0)
        rr = always_redraw(lambda: racket(tr.R(t.get_value()), rv))
        ch = always_redraw(lambda: spin_chart(tr, 1, t.get_value(), RIGHT * 3.0 + DOWN * 1.1,
                                              w=5.4, h=2.4, tmax=16))
        with self.voice("The equation holds only while the wobble is small. Once it is large, the "
                        "racket swings over to its upside-down spin, along the path the globe "
                        "showed, and then comes back.") as v:
            self.add(rr, ch)
            self.play(t.animate.set_value(v.left() + 2), run_time=v.left() + 2, rate_func=linear)
        self.play(FadeOut(rr), FadeOut(ch), FadeOut(lam), run_time=0.6)


# =============================================================================
class S6Leak(VScene):
    def construct(self):
        head = T("When energy leaks away", 40, weight="BOLD").to_edge(UP, buff=0.4)
        damp = Track.run(rigid.off_axis(0, 0.05), moi=BOOK_MOI, spin_rate=SPIN, duration=120,
                         damping=0.05, fps=30)
        t = ValueTracker(0)
        G = look(-0.7, 0.45)
        centre = LEFT * 3.2 + DOWN * 0.3

        def st():
            s = t.get_value()
            i = damp.i(s)
            return dict(G=G, centre=centre, radius=2.5, trail=damp.dirs[:i + 1], dot=damp.n(s))
        lg = LiveGlobe(st, px=520)
        with self.voice("Real objects add one more twist. Nothing is perfectly rigid. A spinning "
                        "object flexes a little, and turns some of its energy into heat. "
                        "Its angular momentum stays fixed, but its energy drains away.") as v:
            self.play(FadeIn(head), run_time=0.8)
            self.add(lg)
            self.play(t.animate.set_value(12), run_time=v.left(), rate_func=linear)
        with self.voice("On the globe, the dot slowly walks downhill, off its contour line, until "
                        "it settles in a pit. In the long run, only the axis with the largest "
                        "moment is steady.") as v:
            self.play(t.animate.set_value(110), run_time=v.left(), rate_func=linear)

        sat = Track.run(rigid.off_axis(0, 0.03), moi=SAT_MOI, spin_rate=2 * np.pi * 0.4,
                        duration=200, damping=0.035, fps=30)
        ts = ValueTracker(0)
        sv = View(RIGHT * 3.6 + DOWN * 0.3, 1.6)
        sm = always_redraw(lambda: satellite(sat.R(ts.get_value()), sv))
        cap = T("Explorer 1, 1958", 32, weight="BOLD").move_to(RIGHT * 3.4 + UP * 2.4)
        with self.voice("Explorer 1, the first American satellite, launched in 1958, was set "
                        "spinning about its long axis: a peak. Its four wire antennas flexed and "
                        "lost energy, and the satellite soon tumbled end over end, spinning about "
                        "its largest moment instead. Since then, a satellite that is spun to keep "
                        "it steady is spun about its axis of largest moment.") as v:
            self.add(sm)
            self.play(FadeIn(cap), run_time=0.8)
            self.play(ts.animate.set_value(190), run_time=v.left(), rate_func=linear)
        self.play(*[FadeOut(m) for m in (lg, sm, cap, head)], run_time=0.8)


# =============================================================================
class S7Close(VScene):
    def construct(self):
        xs = [-4.6, 0, 4.6]
        # Panel 1: a saddle.
        lv = View(RIGHT * xs[0] + UP * 0.6, 1.5, elev=0.55, yaw=0.5)
        sad = landscape(lambda x, z: 0.55 * (x * x - z * z), lv, n=9, color="#9a9a9a", width=1.6)
        # Panel 2: the globe.
        img, vec = globe(look(-0.6, 0.45), RIGHT * xs[1] + UP * 0.4, 1.8, px=420)
        # Panel 3: the sign.
        sgn = tex(r"(+)\times(-) < 0", 58).move_to(RIGHT * xs[2] + UP * 0.4)
        caps = VGroup(T("Riding along: a saddle", 26, weight="BOLD"),
                      T("The globe: a pass", 26, weight="BOLD"),
                      T("Euler: a negative sign", 26, weight="BOLD"))
        for c, x in zip(caps, xs):
            c.move_to(RIGHT * x + DOWN * 2.0)
        with self.voice("Three explanations of the same fact. Riding along with the racket, the "
                        "middle axis is a saddle, and the Coriolis force can rescue a hilltop but "
                        "not a saddle. On the globe of spin directions, the middle axis is a "
                        "mountain pass, and a globe has to have one. And in Euler's equations, the "
                        "middle axis is the only one where the sign comes out negative.",
                        speak="Three explanations of the same fact. Riding along with the racket, "
                        "the middle axis is a saddle, and the Coriolis force can rescue a hilltop "
                        "but not a saddle. On the globe of spin directions, the middle axis is a "
                        "mountain pass, and a globe has to have one. And in Oiler's equations, the "
                        "middle axis is the only one where the sign comes out negative.") as v:
            each = v.left() / 3
            self.play(FadeIn(sad), FadeIn(caps[0]), run_time=1)
            self.wait(max(0.1, each - 1))
            self.play(FadeIn(img), FadeIn(vec), FadeIn(caps[1]), run_time=1)
            self.wait(max(0.1, each - 1))
            self.play(FadeIn(sgn), FadeIn(caps[2]), run_time=1)
        self.play(*[FadeOut(m) for m in (sad, img, vec, sgn, caps)], run_time=0.8)

        tr = Track.run(rigid.off_axis(1, 0.01), spin_rate=SPIN, duration=40)
        t = ValueTracker(0)
        rv = View(DOWN * 0.6, 1.25)
        rr = always_redraw(lambda: racket(tr.R(t.get_value()), rv))
        end = VGroup(T("Try it yourself", 44, weight="BOLD"),
                     T("trinitymetrics.com/physics/book-flip", 30, AXIS[0])
                     ).arrange(DOWN).to_edge(UP, buff=0.5)
        with self.voice("Find a book, put a rubber band around it, and toss it. Or spin the "
                        "racket yourself on the Book Flip page, linked below.") as v:
            self.add(rr)
            self.play(FadeIn(end), t.animate.set_value(v.left()), run_time=v.left(), rate_func=linear)
        self.play(t.animate.set_value(t.get_value() + 4), run_time=4, rate_func=linear)
        self.play(FadeOut(rr), FadeOut(end), run_time=1)
