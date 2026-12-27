"""Tiny signed-distance-field modelling kit (kept in step by hand with tools/presenter/sdf.py): primitives, smooth booleans,
a surface-nets mesher, plus the mesh passes the part library needs: decimation, level-set painting, decals."""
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


# -- mesh passes: attributes travel in one matrix, one row per vertex ---------------
def decimate(verts, faces, ratio):
    import bpy
    me = bpy.data.meshes.new('tmp')
    me.from_pydata(verts.tolist(), [], [tuple(dict.fromkeys(q)) for q in faces.tolist()])
    ob = bpy.data.objects.new('tmp', me)
    bpy.context.collection.objects.link(ob)
    if ratio < 1:
        ob.modifiers.new('d', 'DECIMATE').ratio = ratio
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    ev.calc_loop_triangles()
    v = np.array([x.co[:] for x in ev.vertices])
    t = np.array([x.vertices[:] for x in ev.loop_triangles])
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    return v, t


def _edges(T):
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    u, inv = np.unique(np.sort(e, 1), axis=0, return_inverse=True)
    return u, inv.reshape(3, -1).T


def _subdivide(A, T, M, edges, of, mark, where):
    """splits marked edges at parameter `where`, re-triangulating without cracks"""
    ids = np.full(len(edges), -1)
    ids[mark] = len(A) + np.arange(mark.sum())
    t = where[mark, None]
    A = np.concatenate([A, A[edges[mark, 0]] * (1 - t) + A[edges[mark, 1]] * t])
    out, mats = [], []
    m = ids[of]  # new vertex on edges ab, bc, ca
    n = (m >= 0).sum(1)
    out.append(T[n == 0])
    mats.append(M[n == 0])
    for r in range(3):
        R = np.roll(T, -r, 1)
        E = np.roll(m, -r, 1)
        a, b, c = R.T
        ab, bc, ca = E.T
        one = (n == 1) & (ab >= 0)
        two = (n == 2) & (bc < 0)  # corner a is cut off
        for sel, tris in ((one, ((a, ab, c), (ab, b, c))), (two, ((a, ab, ca), (ab, b, c), (ab, c, ca)))):
            for tri in tris:
                out.append(np.stack(tri, 1)[sel])
                mats.append(M[sel])
    three = n == 3
    a, b, c = T.T
    ab, bc, ca = m.T
    for tri in ((a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca)):
        out.append(np.stack(tri, 1)[three])
        mats.append(M[three])
    return A, np.concatenate(out), np.concatenate(mats)


def split(A, T, M, g, fine=0.024):
    """cuts the mesh along g(P)=0 -> (A, T, M, inside mask per triangle)"""
    for _ in range(3):  # finer triangles near the line keep small motifs crisp
        edges, of = _edges(T)
        p, q = A[edges[:, 0], :3], A[edges[:, 1], :3]
        size = np.linalg.norm(p - q, axis=1)
        near = np.minimum(np.abs(g(p)), np.minimum(np.abs(g(q)), np.abs(g((p + q) / 2)))) < size * 0.5
        mark = near & (size > fine)
        if not mark.any():
            break
        A, T, M = _subdivide(A, T, M, edges, of, mark, np.full(len(edges), 0.5))
    d = g(A[:, :3])
    d = np.where(np.abs(d) < 1e-5, 1e-5, d)
    edges, of = _edges(T)
    a, b = d[edges[:, 0]], d[edges[:, 1]]
    cross = (a < 0) != (b < 0)
    A, T, M = _subdivide(A, T, M, edges, of, cross, np.where(cross, a / np.where(cross, a - b, 1), 0))
    # new vertices sit on the line: judge a triangle by its largest distance
    d = np.concatenate([d, np.zeros(len(A) - len(d))])
    corner = d[T]
    pick = np.take_along_axis(corner, np.abs(corner).argmax(1)[:, None], 1)[:, 0]
    return A, T, M, pick < 0


def tidy(A, T, M, short=0.068, reach=0.14, slack=0.004):
    """collapses the slivers that `split` leaves behind, never moving a painted line or the silhouette"""
    P, N = A[:, :3], A[:, 3:6]
    T, M = T.copy(), M.copy()
    alive = np.ones(len(T), bool)
    for _ in range(8):
        ring = [[] for _ in range(len(A))]
        for i in np.nonzero(alive)[0]:
            for v in T[i]:
                ring[v].append(i)
        edges, of = _edges(T[alive])
        length = np.linalg.norm(P[edges[:, 0]] - P[edges[:, 1]], axis=1)
        uses = np.bincount(of.ravel(), minlength=len(edges))
        ids = np.unique(M, return_inverse=True)[1][alive]
        lo, hi = np.full(len(edges), 10**6), np.full(len(edges), -1)
        np.minimum.at(lo, of.ravel(), np.repeat(ids, 3))
        np.maximum.at(hi, of.ravel(), np.repeat(ids, 3))
        line = (lo != hi) | (uses != 2)  # painted border or open rim
        onto = [[] for _ in range(len(A))]
        for a, b in edges[line]:
            onto[a].append(b)
            onto[b].append(a)
        keys = {tuple(e) for e in edges[line].tolist()}
        busy = np.zeros(len(A), bool)
        done = 0
        for e in np.argsort(length):
            if length[e] > short:
                break
            for u, v in (edges[e], edges[e][::-1]):
                if busy[u] or busy[v] or N[u] @ N[v] < 0.86:
                    continue
                if onto[u]:
                    if len(onto[u]) != 2 or (min(u, v), max(u, v)) not in keys:
                        continue
                    a, b = P[onto[u][0]] - P[u], P[onto[u][1]] - P[u]
                    c = b - a
                    if a @ b > 0 or np.linalg.norm(np.cross(a, c)) > slack * np.linalg.norm(c):
                        continue
                ok, moved = True, []
                for i in ring[u]:
                    if not alive[i] or v in T[i]:
                        continue
                    old = T[i]
                    new = np.where(old == u, v, old)
                    p, q = P[old], P[new]
                    n0, n1 = np.cross(p[1] - p[0], p[2] - p[0]), np.cross(q[1] - q[0], q[2] - q[0])
                    s1 = np.linalg.norm(n1)
                    if s1 < 1e-9 or n0 @ n1 < 0.7 * np.linalg.norm(n0) * s1 or max(np.linalg.norm(q[k] - q[k - 1]) for k in range(3)) > reach:
                        ok = False
                        break
                    moved.append((i, new))
                if not ok:
                    continue
                for i in ring[u]:
                    busy[T[i]] = True
                    if v in T[i]:
                        alive[i] = False
                for i, new in moved:
                    T[i] = new
                done += 1
                break
        if done < 10:
            break
    used, T = np.unique(T[alive], return_inverse=True)
    return A[used], T.reshape(-1, 3), M[alive]
