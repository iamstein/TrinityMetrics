"""Rigid-body physics for the Book Flip video.

The racket is the one on the page (physics/book-flip.js): point masses along
the handle, the throat, the frame and the strings. Body axis 0 runs along the
handle (smallest moment), axis 1 across the strings (middle), axis 2 through
them (largest). The state is the angular momentum in the body frame and a
quaternion turning the body frame into the world frame.
"""
import numpy as np

RA, RB = 0.6, 0.45            # head half-axes, along and across the handle
R_GRIP, R_SHAFT = 0.55, 1.0   # grip length, handle length from the butt
R_HC = 1.25 + RA              # head centre, from the butt
R_THROAT = 0.9                # angle where the throat arms meet the frame


def racket_masses():
    pts = []

    def seg(u0, v0, u1, v1, mass, count):
        for j in range(count):
            f = (j + 0.5) / count
            pts.append((u0 + (u1 - u0) * f, v0 + (v1 - v0) * f, mass / count))

    seg(0, 0, R_SHAFT, 0, 0.45, 60)
    for sg in (-1, 1):
        th = np.pi + sg * R_THROAT
        seg(R_SHAFT, 0, R_HC + RA * np.cos(th), RB * np.sin(th), 0.05, 20)
    for i in range(180):
        th = 2 * np.pi * (i + 0.5) / 180
        pts.append((R_HC + RA * np.cos(th), RB * np.sin(th), 0.38 / 180))
    grid = []
    for i in range(40):
        for n in range(40):
            x, y = -1 + (i + 0.5) / 20, -1 + (n + 0.5) / 20
            if x * x + y * y < 1:
                grid.append((R_HC + RA * x, RB * y))
    for g in grid:
        pts.append((g[0], g[1], 0.07 / len(grid)))
    return np.array(pts)


def racket_moments():
    p = racket_masses()
    m = p[:, 2].sum()
    uc = (p[:, 2] * p[:, 0]).sum() / m
    i0 = (p[:, 2] * p[:, 1] ** 2).sum()
    i1 = (p[:, 2] * (p[:, 0] - uc) ** 2).sum()
    thick = 0.0004 * m
    return uc, np.array([i0 + thick, i1 + thick, i0 + i1])


UC, MOI = racket_moments()


# ---- quaternions -----------------------------------------------------------
def qmul(a, b):
    return np.array([
        a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
        a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
        a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
        a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]])


def qaxis(ax, ang):
    ax = np.asarray(ax, float)
    ax = ax / np.linalg.norm(ax)
    return np.concatenate([[np.cos(ang / 2)], ax * np.sin(ang / 2)])


def qmat(q):
    w, x, y, z = q
    return np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
        [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
        [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]])


# ---- the simulation --------------------------------------------------------
def simulate(n0, moi=MOI, spin_rate=2 * np.pi * 0.5, duration=20.0, fps=60,
             substeps=8, damping=0.0, yaw=0.0, up=(0, 1, 0)):
    """Integrate a torque-free body whose spin starts along body direction n0.

    The body is turned so the angular momentum points along `up` in the world.
    Returns times, body-frame unit spin directions, and world rotation
    matrices, sampled at fps. `damping` > 0 drains energy while keeping the
    size of the angular momentum, as a slightly flexible body would.
    """
    a = 1.0 / np.asarray(moi, float)
    n0 = np.asarray(n0, float)
    n0 = n0 / np.linalg.norm(n0)
    w = n0 * a
    L0 = spin_rate / np.linalg.norm(w)
    up = np.asarray(up, float)
    ax = np.cross(n0, up)
    s, c = np.linalg.norm(ax), n0 @ up
    if s < 1e-12:
        q = np.array([1.0, 0, 0, 0]) if c > 0 else np.array([0.0, 1, 0, 0])
    else:
        q = qaxis(ax / s, np.arctan2(s, c))
    q = qmul(qaxis(up, yaw), q)
    y = np.concatenate([L0 * n0, q])

    def deriv(y):
        L = y[:3]
        w = L * a
        dL = np.cross(L, w)
        if damping:
            dL = dL + damping * np.cross(L, np.cross(L, w)) / (L @ L)
        dq = qmul(y[3:], np.concatenate([[0.0], w])) / 2
        return np.concatenate([dL, dq])

    h = 1.0 / fps / substeps
    count = int(round(duration * fps)) + 1
    ts = np.arange(count) / fps
    dirs = np.zeros((count, 3))
    mats = np.zeros((count, 3, 3))
    for i in range(count):
        dirs[i] = y[:3] / np.linalg.norm(y[:3])
        mats[i] = qmat(y[3:])
        for _ in range(substeps):
            k1 = deriv(y)
            k2 = deriv(y + h / 2 * k1)
            k3 = deriv(y + h / 2 * k2)
            k4 = deriv(y + h * k3)
            y = y + h / 6 * (k1 + 2 * k2 + 2 * k3 + k4)
            y[3:] /= np.linalg.norm(y[3:])
    return ts, dirs, mats


def off_axis(k, eps):
    """A unit direction eps off body axis k, as the page's buttons make it."""
    n = np.zeros(3)
    n[k] = 1
    n[(k + 1) % 3] = 0.8 * eps
    n[(k + 2) % 3] = 0.6 * eps
    return n / np.linalg.norm(n)


def energy(n, moi=MOI):
    """Energy of a unit angular momentum along n (any trailing shape)."""
    n = np.asarray(n)
    return 0.5 * (n ** 2 / np.asarray(moi)).sum(axis=-1)


def contour(n0, moi=MOI, steps=4000):
    """The closed path on the globe through n0: a contour of constant energy."""
    a = 1.0 / np.asarray(moi)
    n = np.asarray(n0, float) / np.linalg.norm(n0)
    h = 2 * np.pi / np.abs(a).max() / 120
    out = [n.copy()]

    def f(n):
        return np.cross(n, n * a)

    for _ in range(steps):
        k1 = f(n)
        k2 = f(n + h / 2 * k1)
        k3 = f(n + h / 2 * k2)
        k4 = f(n + h * k3)
        n = n + h / 6 * (k1 + 2 * k2 + 2 * k3 + k4)
        n /= np.linalg.norm(n)
        out.append(n.copy())
        if len(out) > 60 and np.linalg.norm(n - out[0]) < 0.6 * np.linalg.norm(out[1] - out[0]):
            break
    return np.array(out)


def growth_rate(moi=MOI):
    """lambda / Omega for a spin about the middle axis."""
    i1, i2, i3 = moi
    return np.sqrt((i2 - i1) * (i3 - i2) / (i1 * i3))


if __name__ == "__main__":
    print("centre of mass from butt", round(UC, 4))
    print("moments", np.round(MOI, 4))
    print("lambda / Omega", round(growth_rate(), 3))
    ts, d, _ = simulate(off_axis(1, 0.01), duration=8)
    flip = ts[np.argmax(d[:, 1] < 0)]
    print("first flip at", round(flip, 2), "s for 0.5 turns a second")
