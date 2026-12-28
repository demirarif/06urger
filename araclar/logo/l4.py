# 06urger "Kule Sapı" logosu: ölçülerden kurulan tek çizim; roller sonradan renge bağlanır
from kule import *
from PIL import Image, ImageDraw
X, FH, S, Y, G = 250, 372, 64, 34, 14        # küçük harf boyu, rakam boyu, dikme, yarık, harf arası
CO, CI = 34, 11
T, HS = 92, 446                              # kule gövdesi = 6'nın sapı; gövdenin boyu
V = (-40, 54)                                # derinlik yönü
BOS = 7                                      # yüzle derinlik arasındaki boşluk
def pah(P, keep=()): return chamfer(P, CO, CI, keep)
def h0():
    w = 2 * S + Y; return pah(box(0, -FH, w, 0).difference(box(S, -FH + 86, S + Y, -86))), w
def h6(mod):
    """mod: 'kule' = sap kule gövdesi, 'yazi' = kısa bayraklı 6"""
    w = T + Y + S; c = pah(box(0, -X, w, 0).difference(box(T, -X + 106, T + Y, -72)), keep=[(0, -X)])
    if mod == 'kule': return unary_union([c, box(0, -HS, T, -X + 60)]), w
    b = box(0, -FH, T, -X + 60).union(box(0, -FH, w - 26, -FH + 66))
    return pah(unary_union([box(0, -X, w, 0), b]).difference(box(T, -X + 106, T + Y, -72)), keep=[(T, -FH + 66)]), w
def hu():
    w = 2 * S + Y; return pah(box(0, -X, w, 0).difference(box(S, -X - 5, S + Y, -68)), keep=[(0, -X), (S, -X), (S + Y, -X), (w, -X), (w, 0)]), w
def hr():
    w = 130; return pah(box(0, -X, 66, 0).union(box(60, -X, w, -X + 106)), keep=[(0, -X), (0, 0), (66, 0)]), w
def hg():
    w, d = 2 * S + Y, 98
    P = box(0, -X, w, 0).union(box(w - S, -40, w, d)).union(box(0, d - 60, w, d)).difference(box(S, -X + 106, S + Y, -72)).difference(box(-1, 0, w - S, d - 60))
    return pah(P, keep=[(w, -X), (0, d - 60), (0, d)]), w
def he():
    w = 2 * S + Y + 2; return pah(box(0, -X, w, 0).difference(box(S, -X + 98, S + 42, -X + 130)).difference(box(S, -80, w + 1, -52)), keep=[(w, -80), (w, -52)]), w
def harfler(mod):
    L, x, xs = [], 0, []
    for f in (h0, lambda: h6(mod), hu, hr, hg, he, hr):
        p, w = f(); L.append(AF.translate(p, x, 0)); xs.append((x, w)); x += w + G
    return L, xs, x - G
def pencere(P, mod=None):
    y0, h, w, gp = -X + 38, 27, 16, 7
    m = P.intersection(LineString([(-50, y0 + h / 2), (3000, y0 + h / 2)])); o = []
    for q in ([m] if m.geom_type == 'LineString' else m.geoms):
        a, b = q.bounds[0], q.bounds[2]; pay = 14 if b - a > 120 else 9; n = int((b - a - 2 * pay + gp) // (w + gp)); t = n * w + (n - 1) * gp
        o += [box((a + b) / 2 - t / 2 + i * (w + gp), y0, (a + b) / 2 - t / 2 + i * (w + gp) + w, y0 + h) for i in range(n)]
    return unary_union(o) if o else Polygon()
def derinlik(A, L, ara=5):
    fs = []
    for P in L:
        for q in ([P] if P.geom_type == 'Polygon' else P.geoms):
            q = shapely.geometry.polygon.orient(q)
            for r in [q.exterior] + list(q.interiors):
                c = list(r.simplify(.01).coords)
                for a, b in zip(c[:-1], c[1:]):
                    n = (b[1] - a[1], a[0] - b[0])
                    if n[0] * V[0] + n[1] * V[1] <= 1e-6: continue
                    l = math.hypot(*n); nx, ny = n[0] / l, n[1] / l
                    fs.append(((a[0] + b[0]) / 2 * V[0] + (a[1] + b[1]) / 2 * V[1], Polygon([a, b, (b[0] + V[0], b[1] + V[1]), (a[0] + V[0], a[1] + V[1])]), 'yan' if nx < -.9 else 'alt' if ny > .9 else 'pah'))
    for m, f, rol in sorted(fs, key=lambda f: f[0]):
        if ara: A.erase(f.buffer(ara / 2, join_style=2))
        A.paint(f.buffer(-ara / 2, join_style=2) if ara else f.buffer(.3), rol)
def kafa(cx, sade=False):
    """kulenin yuvarlak kısmı: tam karşıdan, simetrik, harflerle aynı pencere ölçüsü; (0,0) gövdenin tepesi"""
    A = Art(); P = lambda pts: Polygon([(x, y) for x, y in pts] + [(-x, y) for x, y in pts[::-1]])
    def pen(gen, y, h, w=16, gp=7):
        n = int((gen + gp) // (w + gp)); t = n * w + (n - 1) * gp; return unary_union([box(-t / 2 + i * (w + gp), y, -t / 2 + i * (w + gp) + w, y + h) for i in range(n)])
    A.paint(P([(68, -30), (68, -23), (T / 2, -7)]), 'golge')                               # gövdeye oturan koni
    A.paint(box(-68, -74, 68, -37), 'yuz'); cam = [pen(112, -66, 21)]                       # alt cam halka
    if sade: A.paint(P([(110, -114), (110, -98), (80, -82)]), 'yuz')                        # teras
    else: A.paint(P([(104, -90), (78, -81)]), 'golge'); A.paint(box(-108, -113, 108, -97), 'yuz')
    A.paint(box(-48, -135, 48, -120), 'golge')                                             # boyun
    if sade: A.paint(P([(147, -213), (147, -186), (124, -161), (88, -146), (62, -142)]), 'yuz')  # çanak
    else: A.paint(P([(143, -190), (143, -181), (122, -160), (88, -146), (62, -142)]), 'golge'); A.paint(box(-147, -213, 147, -197), 'yuz')
    A.paint(box(-141, -263, 141, -220), 'yuz'); cam.append(pen(256, -255, 27))
    R, H, yb = 132, 118, -270; N, sat, kal = (10, (0, 30, 58), 6.4) if sade else (14, (0, 23, 45, 66), 5.0)
    sil = Polygon(earc(0, yb, R, H, 0, 180, 180)); nk = lambda al, th: (R * math.cos(al * D) * math.sin(th * D), yb - H * math.sin(al * D)); C = []
    for i, al in enumerate(sat):
        ts = [(0 if i % 2 == 0 else 180 / N) + j * 360 / N for j in range(-N, N)]; ts = [t for t in ts if -90.01 <= t <= 90.01]
        if i: C.append([nk(al, -90), nk(al, 90)])
        for t in ts:
            if i + 1 < len(sat): C += [[nk(al, t), nk(sat[i + 1], u)] for u in (t - 180 / N, t + 180 / N) if -90.01 <= u <= 90.01 and not (sade and abs(t) > 70 and abs(u) > 70)]
            elif not sade: C.append([nk(al, t), nk(90, 0)])                       # tek renkte tepe dolu kalır
    ag = unary_union([line(c, kal, 'round', 'round') for c in C]).intersection(sil)
    if sade: A.paint(sil, 'yuz'); A.erase(ag); A.r['yuz'] = unary_union([q for q in (A.r['yuz'].geoms if A.r['yuz'].geom_type != 'Polygon' else [A.r['yuz']]) if q.buffer(-2.2).area > 8])
    else: A.paint(sil, 'isik'); A.paint(ag, 'yuz'); A.paint(sil.difference(sil.buffer(-6.5)), 'yuz')
    A.paint(P([(9, -406), (20, -388 + 6)]).difference(sil.buffer(5)), 'yuz'); A.paint(P([(2.6, -470), (5.4, -405)]), 'yuz'); A.paint(circle(0, -474, 7.5), 'yuz')
    for c in cam: A.erase(c) if sade else A.paint(c, 'isik')
    return A.moved(1, dx=cx, dy=-HS)
def kur(mod='kule', derin=True, sade=False, isin=False):
    A = Art(); L, xs, en = harfler(mod); cx = xs[1][0] + T / 2; cy = -(HS + 226)
    if isin:
        R = 236; alan = box(cx, cy - R, en, -X - 34).difference(circle(cx, cy, R + 16, 128)); A.paint(circle(cx, cy, R, 128), 'gunes'); A.erase(ring(cx, cy, R - 24, R - 17, 128))
        st = 11.25
        for i in range(2, 15):                                                    # ilk dilim güneşin köşesine, son dilim gövdeye kadar uzar: kırpıntı kalmaz
            m = i * st + st / 2; A.paint(sector(cx, cy, 2400, 8 if i == 2 else m - 3.6, 179 if i == 14 else m + 3.6, 12).intersection(alan), 'isin')
            if i < 14: A.paint(sector(cx, cy, 2400, m + st / 2 - .7, m + st / 2 + .7, 6).intersection(alan), 'isin2')
    if derin:
        if isin: A.erase(unary_union([P.buffer(12, join_style=2) for P in L] + [AF.translate(P, *V).buffer(8, join_style=2) for P in L]).intersection(box(-200, -HS + 8, xs[1][0] + T + 14, 200)))
        derinlik(A, L)
    U = unary_union(L); A.erase(U.buffer(BOS if derin else 0, join_style=2)); 
    if isin and not derin: A.erase(U.buffer(10, join_style=2))
    for P in L: A.paint(P, 'yuz')
    for r in ('yan', 'alt', 'pah'):
        if r in A.r: g = A.r[r].buffer(-2.6, join_style=2, mitre_limit=20).buffer(2.6, join_style=2, mitre_limit=20).intersection(A.r[r]); A.r[r] = unary_union([q for q in (poly_only(g).geoms if g.geom_type != 'Polygon' else [g]) if q.area > 110 and not q.buffer(-3.6).is_empty])
    if mod == 'kule':
        K = {r: poly_only(set_precision(g.buffer(0), .01)).buffer(0) for r, g in kafa(cx, sade).items()}; sil = unary_union(list(K.values())).buffer(5).buffer(-5); dol = unary_union([Polygon(g.exterior) for g in ([sil] if sil.geom_type == 'Polygon' else sil.geoms)])
        A.erase(dol.buffer(BOS + 2, join_style=1).difference(box(cx - T / 2, -HS, cx + T / 2, 0)))
        for r, g in K.items():
            if r != 'bos': A.paint(g, r)
        for r, g in K.items():
            if r == 'bos': A.erase(g)
        w, h, gp = 27, 22, 7; y = -HS + 16                                       # asansör camları
        while y + h < -X - 4: A.erase(box(cx - w / 2, y, cx + w / 2, y + h)) if sade else A.paint(box(cx - w / 2, y, cx + w / 2, y + h), 'isik'); y += h + gp
    for P in L:
        p = pencere(P); A.erase(p) if sade else A.paint(p, 'isik')
    A.r.pop('bos', None); return A, en
def resim(A, renk, zemin, gen, pay=.06, ss=3, kutu=None):
    g = [A.r[k] for k in A.r if renk.get(k) and not A.r[k].is_empty]; b = kutu or unary_union(g).bounds; m = pay * (b[2] - b[0]); s = gen * ss / (b[2] - b[0] + 2 * m)
    im = Image.new('RGBA', (gen * ss, int((b[3] - b[1] + 2 * m) * s)), zemin or (0, 0, 0, 0)); f = lambda r: [((x - b[0] + m) * s, (y - b[1] + m) * s) for x, y in r.coords]
    for k in A.r:
        if not renk.get(k): continue
        P = poly_only(A.r[k]); mk = Image.new('L', im.size, 0); d = ImageDraw.Draw(mk)
        for q in sorted([P] if P.geom_type == 'Polygon' else P.geoms, key=lambda q: -Polygon(q.exterior).area):
            d.polygon(f(q.exterior), fill=255); [d.polygon(f(i), fill=0) for i in q.interiors]
        im.paste(Image.new('RGBA', im.size, renk[k]), (0, 0), mk)
    return im.resize((gen, round(im.height / ss)), Image.LANCZOS)

def png(A, renk, yol, gen=2000, pay=.03, ss=4):
    """her rengin kapladığı alan ayrı ölçülür; kenar yumuşatması renkleri kaydırmaz"""
    import numpy as np
    ks = [k for k in A.r if renk.get(k) and not A.r[k].is_empty]; b = unary_union([A.r[k] for k in ks]).bounds; m = pay * (b[2] - b[0]); s = gen * ss / (b[2] - b[0] + 2 * m)
    h = round((b[3] - b[1] + 2 * m) * s / ss); rs = sorted(set(renk[k] for k in ks)); no = Image.new('L', (gen * ss, h * ss), 0); f = lambda r: [((x - b[0] + m) * s, (y - b[1] + m) * s) for x, y in r.coords]
    for k in ks:
        P = poly_only(A.r[k]); mk = Image.new('L', no.size, 0); d = ImageDraw.Draw(mk)
        for q in sorted([P] if P.geom_type == 'Polygon' else P.geoms, key=lambda q: -Polygon(q.exterior).area):
            d.polygon(f(q.exterior), fill=255); [d.polygon(f(i), fill=0) for i in q.interiors]
        no.paste(rs.index(renk[k]) + 1, (0, 0) + no.size, mk)
    n = np.asarray(no); al = np.zeros((h, gen), np.float32); tp = np.zeros((h, gen, 3), np.float32)
    for i, c in enumerate(rs):
        o = (n == i + 1).reshape(h, ss, gen, ss).mean(axis=(1, 3), dtype=np.float32); al += o; tp += o[..., None] * np.array([int(c[j:j + 2], 16) for j in (1, 3, 5)], np.float32)
    c = np.where(al[..., None] > 0, tp / np.maximum(al, 1e-6)[..., None], 0); Image.fromarray(np.dstack([c, al * 255]).round().clip(0, 255).astype(np.uint8), 'RGBA').save(yol, optimize=True)
