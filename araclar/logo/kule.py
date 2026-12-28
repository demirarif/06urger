# Atakule as exact geometry, seen from below (orthographic). local units: ring radius = 100, y down, shaft top at y=0
from cizim import *
SF = .20                     # how much a horizontal circle opens (sin of the view angle)

def near(r, h, a0=180, a1=0, n=72):   # front edge of a circle of radius r at height h, left -> right
    return earc(0, -h, r, r * SF, a0, a1, n)
def far(r, h, a0=180, a1=360, n=72):
    return earc(0, -h, r, r * SF, a0, a1, n)
def npoly(r, h, k=12, rot=15):        # front corner points of a k-sided deck, left -> right
    p = []
    for i in range(k):
        t = (rot + i * 360 / k) * D
        x, z = r * math.sin(t), r * math.cos(t)
        if z >= -1e-6: p.append((x, -h - z * SF))
    p.sort(); return p

def wall(r1, h1, r2, h2, kind='c', k=12, rot=15):
    """front surface between circle (r1,h1) below and (r2,h2) above"""
    f = near if kind == 'c' else (lambda r, h: npoly(r, h, k, rot))
    a, b = f(r1, h1), f(r2, h2)
    return Polygon(b + a[::-1]).buffer(0)

def under(r_in, h_in, r_out, h_out, kind='c', bulge=0, k=12, rot=15):
    """visible underside from an inner lower circle to an outer upper one"""
    f = near if kind == 'c' else (lambda r, h: npoly(r, h, k, rot))
    top = f(r_out, h_out)
    if bulge:                       # bowl shaped profile
        R = []; n = 14
        for i in range(n + 1):
            t = i / n * 90 * D
            r = r_in + (r_out - r_in) * math.sin(t); h = h_in + (h_out - h_in) * (1 - math.cos(t))
            R.append((r, h))
        L = [(-r, -h) for r, h in R][::-1]; Rr = [(r, -h) for r, h in R]
        low = near(r_in, h_in)
        return Polygon(top + Rr[::-1] + low[::-1] + L[::-1]).buffer(0)
    low = f(r_in, h_in)
    return Polygon(top + low[::-1]).buffer(0)

def kule(shaft_h=300, sw=35, sw2=37, lw=3.0, ol=5.0, glass='gece', rib='gece', dark='gece', body='krem', shade='cheddar', wire='krem', wirew=2.6,
         rows=(0, 23, 45, 66), N=16, ribs=30, mull=(16, 13), antenna=True, outline=True, detail=2, face2=None, strip=True, ticks=13, tickw=2.2, domeh=90,
         linecol=None, bowlline=True, antw=1.0, foot=False):
    A = Art(); lc = linecol or dark
    face2 = face2 or shade
    d2u, d2l, d2w = 4, 17, 34; d1u, d1l, d1w = 45, 58, 76; ru, rb, rt = 95, 97, 124; db = 127
    R = 92; H = domeh
    def put(g, col, ln=True):
        A.paint(g, col)
        if ln and lw: A.paint(g.boundary.buffer(lw / 2, join_style=1, quad_segs=6), lc)
    if antenna:
        y0 = -(db + H); aw = antw
        A.paint(Polygon([(-7 * aw, y0 + 4), (-3.6 * aw, y0 - 11), (3.6 * aw, y0 - 11), (7 * aw, y0 + 4)]), body)
        A.paint(Polygon([(-2.3 * aw, y0 - 10), (-1.2 * aw, y0 - 46), (1.2 * aw, y0 - 46), (2.3 * aw, y0 - 10)]), body)
        A.paint(circle(0, y0 - 47, 3.9 * aw), body)
    sil = Polygon(earc(0, -db, R, H, 0, 180, 120) + near(R, db)).buffer(0)
    A.paint(sil, glass)
    def P(al, th):
        al *= D; th *= D
        return (R * math.cos(al) * math.sin(th), -(db + H * math.sin(al)) - R * math.cos(al) * math.cos(th) * SF * .98)
    segs = []; rr = list(rows)
    for i, al in enumerate(rr):
        off = 0 if i % 2 == 0 else 180 / N
        ts = [off + j * 360 / N for j in range(-N, N)]
        ts = [t for t in ts if -90 - 200 / N <= t <= 90 + 200 / N]
        q = [P(al, t) for t in ts]
        if i > 0: segs.append(q)
        if i + 1 < len(rr):
            for t in ts:
                for s_ in (-180 / N, 180 / N): segs.append([P(al, t), P(rr[i + 1], t + s_)])
        else:
            for t in ts: segs.append([P(al, t), P(90, 0)])
    net = unary_union([line(q, wirew, 'round', 'round') for q in segs]).intersection(sil)
    A.paint(net, wire)
    A.paint(sil.difference(sil.buffer(-wirew * 1.15)), wire)
    w = wall(100, rb, 100, rt); put(w, body)
    if ribs:
        g = []
        for i in range(ribs):
            t = (-90 + (i + .5) * 180 / ribs) * D
            x = 100 * math.sin(t); y = -100 * math.cos(t) * SF; q = tickw * .75 * max(.4, math.cos(t))
            g.append(box(x - q, -rt + y + 5.5, x + q, -rb + y - 6))
        A.paint(unary_union(g).intersection(w.buffer(-lw * .5)), rib)
    b = under(70, d1w, 99, rb, bulge=1); put(b, shade)
    if bowlline:
        A.paint(line(near(92, d1w + 13.5, 177, 3), lw * .8, 'round').intersection(b), lc)
    def deck(rw, h0, h1, rl, hl0, hl1, m, ru_, hu):
        put(wall(rw, h0, rw, h1, 'p'), dark)
        inner = wall(rw - .5, h0 + 1, rw - .5, h1 - 4.5, 'p')
        g = []
        for i in range(m):
            x = rw * math.sin((-90 + (i + .5) * 180 / m) * D)
            g.append(box(x - tickw * .5, -h1 - rw * SF, x + tickw * .5, -h0 + 4))
        if m: A.paint(unary_union(g).intersection(inner), body)
        put(under(ru_, hu, rl, hl0, 'p'), shade)
        put(wall(rl, hl0, rl, hl1, 'p'), body)
    deck(70, d1l, d1w, 77, d1u, d1l, mull[0], 51, d2w)
    deck(50, d2l, d2w, 56, d2u, d2l, mull[1], sw + 1, -9)
    e = sw * .30
    sh = Polygon([(-sw, 6), (e, -7.5), (sw, 2), (sw2, shaft_h), (-sw2, shaft_h)])
    f2 = Polygon([(e, -7.5), (sw, 2), (sw2, shaft_h), (e * sw2 / sw, shaft_h)])
    put(sh, body); put(f2, face2)
    if strip:
        s0, s1 = -sw * .58, -sw * .02
        q = Polygon([(s0, 23), (s1, 17), (s1 * sw2 / sw, shaft_h + 5), (s0 * sw2 / sw, shaft_h + 5)]).intersection(box(-99, -99, 99, shaft_h)); A.paint(q, dark)
        if ticks:
            st = (shaft_h - 20) / ticks
            for i in range(1, ticks):
                y = 20 + i * st
                A.paint(box(s0 * 1.2, y - tickw / 2, s1 + 3, y + tickw / 2).intersection(q), body)
    a = A.all()
    if outline:
        o = a.buffer(ol, join_style=1, quad_segs=16)
        if not foot: o = o.difference(box(-400, shaft_h, 400, shaft_h + 100))
        A.paint(o.difference(a), lc)
        A.out = o
    if not foot:
        A.erase(box(-400, shaft_h, 400, shaft_h + 100))
    return A
