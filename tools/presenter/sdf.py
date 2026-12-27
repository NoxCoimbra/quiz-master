"""Tiny signed-distance-field modelling kit: primitives, smooth booleans and a
surface-nets mesher that returns even quads projected onto the true surface."""
import numpy as np


def V(*a):
    return np.array(a, float)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# -- booleans ---------------------------------------------------------------
def union(a, b, k=0.0):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * h * k / 6


def cut(a, b, k=0.0):
    """a minus b"""
    return -union(-a, b, k)


def inter(a, b, k=0.0):
    return -union(-a, -b, k)


# -- primitives (P is (n, 3)) -------------------------------------------------
def ellipsoid(P, c, r):
    q = P - np.asarray(c)
    r = np.asarray(r, float)
    k0 = np.linalg.norm(q / r, axis=1)
    k1 = np.linalg.norm(q / (r * r), axis=1) + 1e-9
    return np.where(k0 < 1e-3, -r.min(), k0 * (k0 - 1) / k1)


def sphere(P, c, r):
    return np.linalg.norm(P - np.asarray(c), axis=1) - r


def segment(P, a, b):
    """distance to the segment and parameter 0..1 along it"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    ab = b - a
    t = np.clip((P - a) @ ab / (ab @ ab), 0, 1)
    return np.linalg.norm(P - a - t[:, None] * ab, axis=1), t


def cone(P, a, b, ra, rb=None):
    d, t = segment(P, a, b)
    return d - (ra + ((ra if rb is None else rb) - ra) * t)


def spline(points, n=10):
    """Catmull-Rom through (x, y, z, radius) control points"""
    p = np.asarray(points, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(p) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            a, b, c, d = p[i - 1 : i + 3]
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    return np.array(out + [p[-2]])


def tube(P, points, n=8, flat=None):
    """swept tube with varying radius; flat=(axis, factor) squashes it"""
    s = spline(points, n)
    d = np.full(len(P), 9.0)
    for a, b in zip(s[:-1], s[1:]):
        d = np.minimum(d, cone(P, a[:3], b[:3], a[3], b[3]))
    return d


def polygon(P, pts, axes=(0, 2)):
    """2D polygon extruded along the remaining axis"""
    q = P[:, axes]
    v = np.asarray(pts, float)
    d = np.full(len(q), 1e9)
    s = np.ones(len(q))
    for i in range(len(v)):
        a, b = v[i], v[i - 1]
        e, w = b - a, q - a
        t = np.clip(w @ e / (e @ e), 0, 1)
        d = np.minimum(d, ((w - t[:, None] * e) ** 2).sum(1))
        c1, c2 = q[:, 1] >= a[1], q[:, 1] < b[1]
        c3 = e[0] * w[:, 1] > e[1] * w[:, 0]
        s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
    return s * np.sqrt(d)


def box(P, c, h, r=0.0):
    q = np.abs(P - np.asarray(c)) - np.asarray(h) + r
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r


def mirror(P):
    Q = P.copy()
    Q[:, 0] = np.abs(Q[:, 0])
    return Q


# -- meshing ------------------------------------------------------------------
def gradient(f, P, e=2e-3):
    g = np.stack([f(P + d) - f(P - d) for d in np.eye(3) * e], 1) / (2 * e)
    return g


def project(f, P, steps=4, limit=0.02):
    for _ in range(steps):
        g = gradient(f, P)
        n2 = np.maximum((g * g).sum(1), 0.05)
        step = (f(P) / n2)[:, None] * g
        size = np.linalg.norm(step, axis=1, keepdims=True)
        P = P - step * np.minimum(1, limit / np.maximum(size, 1e-9))
    return P


def neighbours(faces, n):
    e = np.concatenate([faces[:, [i, (i + 1) % faces.shape[1]]] for i in range(faces.shape[1])])
    e = np.unique(np.sort(e, 1), axis=0)
    e = e[e[:, 0] != e[:, 1]]
    a = np.concatenate([e[:, 0], e[:, 1]])
    b = np.concatenate([e[:, 1], e[:, 0]])
    count = np.maximum(np.bincount(a, minlength=n), 1)
    return a, b, count


def average(values, nb):
    a, b, count = nb
    out = np.zeros_like(values)
    np.add.at(out, a, values[b])
    return out / count.reshape(-1, *[1] * (values.ndim - 1))


def surface(f, lo, hi, cell, relax=8):
    """naive surface nets + tangential relaxation -> (verts, quads)"""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    n = np.ceil((hi - lo) / cell).astype(int) + 1
    axes = [lo[i] + np.arange(n[i]) * cell for i in range(3)]
    G = np.stack(np.meshgrid(*axes, indexing='ij'), -1)
    D = np.concatenate([f(chunk) for chunk in np.array_split(G.reshape(-1, 3), max(1, G.size // 600000))]).reshape(n)
    inside = D < 0
    acc = np.zeros((*(n - 1), 3))
    cnt = np.zeros(n - 1)
    corners = np.array([[i, j, k] for i in (0, 1) for j in (0, 1) for k in (0, 1)])
    sl = lambda o: tuple(slice(o[i], n[i] - 1 + o[i]) for i in range(3))
    for a in corners:
        for ax in range(3):
            if a[ax]:
                continue
            b = a.copy()
            b[ax] = 1
            da, db = D[sl(a)], D[sl(b)]
            cross = (da < 0) != (db < 0)
            t = np.where(cross, da / np.where(cross, da - db, 1), 0)
            p = np.broadcast_to(a.astype(float), acc.shape).copy()
            p[..., ax] += t
            acc += p * cross[..., None]
            cnt += cross
    used = cnt > 0
    ids = -np.ones(n - 1, int)
    ids[used] = np.arange(used.sum())
    idx = np.argwhere(used)
    P = lo + (idx + acc[used] / cnt[used][:, None]) * cell
    quads = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3
        s0 = [slice(None)] * 3
        s1 = [slice(None)] * 3
        s0[ax], s1[ax] = slice(0, -1), slice(1, None)
        A, B = inside[tuple(s0)], inside[tuple(s1)]
        e = np.argwhere(A != B)
        e = e[(e[:, u] > 0) & (e[:, v] > 0) & (e[:, u] < n[u] - 1) & (e[:, v] < n[v] - 1)]
        flip = ~A[tuple(e.T)]
        q = []
        for du, dv in ((1, 1), (0, 1), (0, 0), (1, 0)):
            c = e.copy()
            c[:, u] -= du
            c[:, v] -= dv
            q.append(ids[tuple(c.T)])
        q = np.stack(q, 1)
        q[flip] = q[flip][:, ::-1]
        quads.append(q)
    F = np.concatenate(quads)
    nb = neighbours(F, len(P))
    for _ in range(relax):
        g = gradient(f, P)
        g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-9
        move = average(P, nb) - P
        move -= (move * g).sum(1, keepdims=True) * g
        P = project(f, P + 0.6 * move, 1, cell)
    return project(f, P, 3, cell * 0.5), F
