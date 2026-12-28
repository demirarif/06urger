# small exact-vector drawing kit on shapely: painter's algorithm -> clean, transparent, layered SVG
import math, json
import numpy as np
from shapely.geometry import Polygon, MultiPolygon, LineString, MultiLineString, Point, box, GeometryCollection
from shapely.ops import unary_union
from shapely import affinity as AF, set_precision
import shapely

C = dict(visne='#6E0F22', kiraz='#B3183A', cheddar='#FFB627', krem='#FFF3DC', gece='#14090B', lacivert='#0D0F1A',
         mavi='#1457FF', tursu='#7FA32E', tomato='#FF5A3C')
D = math.pi / 180

def poly_only(g):
    if g.is_empty: return g
    if g.geom_type in ('Polygon', 'MultiPolygon'): return g
    ps = [x for x in getattr(g, 'geoms', []) if x.geom_type in ('Polygon', 'MultiPolygon') and not x.is_empty]
    return unary_union(ps) if ps else Polygon()

class Art:
    def __init__(s): s.r = {}; s.seq = []
    def paint(s, g, col):
        g = poly_only(g.buffer(0))
        if g.is_empty: return
        for k in s.r:
            if k != col: s.r[k] = s.r[k].difference(g)
        s.r[col] = s.r[col].union(g) if col in s.r else g
    def erase(s, g):
        for k in s.r: s.r[k] = s.r[k].difference(g)
    def all(s): return unary_union([g for g in s.r.values()])
    def merge(s, o):
        for k, g in o.items(): s.paint(g, k)
    def moved(s, sx=1, sy=None, dx=0, dy=0, rot=0, about=(0, 0)):
        o = {}
        for k, g in s.r.items():
            g = AF.scale(g, sx, sy or sx, origin=about)
            if rot: g = AF.rotate(g, rot, origin=about)
            o[k] = AF.translate(g, dx, dy)
        return o

def circle(x, y, r, n=64): return Point(x, y).buffer(r, quad_segs=n)
def ring(x, y, r1, r2, n=64): return circle(x, y, r2, n).difference(circle(x, y, r1, n))
def sector(x, y, r, a0, a1, n=90):
    """a in degrees, 0 = up, clockwise"""
    t = np.linspace(a0, a1, n) * D
    return Polygon([(x, y)] + [(x + r * math.sin(a), y - r * math.cos(a)) for a in t])
def ringsec(x, y, r1, r2, a0, a1, n=None):
    n = n or max(3, int(abs(a1 - a0) * 1.2) + 2)
    t = np.linspace(a0, a1, n) * D
    return Polygon([(x + r2 * math.sin(a), y - r2 * math.cos(a)) for a in t] + [(x + r1 * math.sin(a), y - r1 * math.cos(a)) for a in t[::-1]])
def earc(cx, cy, rx, ry, a0, a1, n=60):
    """ellipse arc, a in degrees, 0 = right, counter-clockwise on screen (90 = top)"""
    t = np.linspace(a0, a1, n) * D
    return [(cx + rx * math.cos(a), cy - ry * math.sin(a)) for a in t]
def line(pts, w, cap='flat', join='mitre'):
    c = dict(flat=2, round=1, square=3)[cap]; j = dict(round=1, mitre=2, bevel=3)[join]
    return LineString(pts).buffer(w / 2, cap_style=c, join_style=j, quad_segs=24)
def rrect(x, y, w, h, r, n=24):
    if r <= 0: return box(x, y, x + w, y + h)
    return box(x + r, y + r, x + w - r, y + h - r).buffer(r, quad_segs=n)

def chamfer(P, cx, cc=None, keep=()):
    """cut the corners of a polygon: convex by cx, concave by cc; corners listed in keep stay sharp"""
    cc = cx if cc is None else cc
    def go(co, hole):
        co = list(co)[:-1]; n = len(co); out = []
        area = sum(co[i][0] * co[(i + 1) % n][1] - co[(i + 1) % n][0] * co[i][1] for i in range(n))
        for i in range(n):
            p, a, b = co[i], co[i - 1], co[(i + 1) % n]
            va = (a[0] - p[0], a[1] - p[1]); vb = (b[0] - p[0], b[1] - p[1])
            la, lb = math.hypot(*va), math.hypot(*vb)
            cr = (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])
            convex = (cr * area > 0) != hole
            c = cx if convex else cc
            if any(math.hypot(p[0] - k[0], p[1] - k[1]) < 1.5 for k in keep): c = 0
            c = min(c, la * .49, lb * .49)
            if c <= .01 or abs(cr) < 1e-6: out.append(p); continue
            out.append((p[0] + va[0] / la * c, p[1] + va[1] / la * c)); out.append((p[0] + vb[0] / lb * c, p[1] + vb[1] / lb * c))
        return out
    P = P.simplify(1e-6)
    ps = [P] if P.geom_type == 'Polygon' else list(P.geoms)
    return unary_union([Polygon(go(q.exterior.coords, False), [go(h.coords, True) for h in q.interiors]) for q in ps])

def path(g, k=10, ox=0., oy=0., tol=0.0):
    if tol: g = g.simplify(tol)
    ps = [g] if g.geom_type == 'Polygon' else [q for q in getattr(g, 'geoms', []) if q.geom_type == 'Polygon']
    o = []
    def j(vals):
        s = ''
        for v in vals: t = str(v); s += t if (t[0] == '-' or not s) else ' ' + t
        return s
    for q in ps:
        for r in [q.exterior] + list(q.interiors):
            pts = [(int(round((x - ox) * k)), int(round((y - oy) * k))) for x, y in r.coords[:-1]]
            pp = [pts[0]]
            for p in pts[1:]:
                if p != pp[-1]: pp.append(p)
            if len(pp) < 3: continue
            x, y = pp[0]; o.append('M' + j([x, y])); last = 'M'
            for a, b in pp[1:]:
                if b == y: s = ('h' + str(a - x)); last = 'h'
                elif a == x: s = ('v' + str(b - y)); last = 'v'
                else:
                    body = j([a - x, b - y]); s = (body if body[0] == '-' else ' ' + body) if last == 'l' else 'l' + body; last = 'l'
                o.append(s); x, y = a, b
            o.append('z')
    return ''.join(o)

def layers(r, order, t):
    """each colour slides under every later colour, but stays t inside edges against background or earlier colours"""
    out = []
    for i, c in enumerate(order):
        G = r[c].buffer(0)
        up = [r[d] for d in order[i + 1:]]
        if up:
            U = unary_union(up); A = unary_union([G, U])
            ext = unary_union([G, U.intersection(A.buffer(-t, join_style=2)), U.intersection(G.buffer(t * .9)).intersection(A.buffer(-t * .25))]).buffer(0)
            ps = [ext] if ext.geom_type == 'Polygon' else list(poly_only(ext).geoms) if not poly_only(ext).is_empty else []
            ps = [p for p in ps if p.intersects(G) and p.intersection(G).area > .01]
            G = unary_union(ps)
        out.append((c, G))
    return out

def save(art, fn, order, trap=1.2, margin=.04, k=10, tol=0.02, title='06urger', extra=None, bbox=None):
    r = {c: poly_only(art.r[c]) for c in order if c in art.r and not art.r[c].is_empty}
    miss = [c for c in art.r if c not in order and not art.r[c].is_empty]
    assert not miss, miss
    order = [c for c in order if c in r]
    b = bbox or unary_union(list(r.values())).bounds
    m = margin * max(b[2] - b[0], b[3] - b[1]); ox, oy = b[0] - m, b[1] - m
    vw, vh = b[2] - b[0] + 2 * m, b[3] - b[1] + 2 * m
    s = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {vw:.0f} {vh:.0f}" role="img" aria-label="{title}"><title>{title}</title><g transform="scale({1/k:g})">'
    for c, G in layers(r, order, trap):
        s += f'<path fill="{C.get(c, c)}" d="{path(G, k, ox, oy, tol)}"/>'
    s += '</g></svg>'
    open(fn, 'w', encoding='utf8').write(s)
    print(fn.split('/')[-1], len(s) // 1024, 'KB', f'{vw:.0f}x{vh:.0f}')
    return (ox, oy, vw, vh)
