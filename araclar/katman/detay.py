"""Mekan penceresindeki katmanlar (detay-katman-3, mavi hali detay-katman-3-mavi) ve puan çubuklarının dokusu (cubuk-3).
Parçaların yerini ve eğimini katman.js'teki tablolardan okur, resmi burger-katman-3'ten keser. Yazdığı KATMAN tablosu ortak/veri.js'e girer.
Tablolar ya da burger-katman-3 değişince yeniden: python araclar/katman/detay.py [--klasor <deneme klasörü>]
Yayındaki resim yerinde değiştirilmez: görünüş değişirse dosyalar yeni adla çıkar (AD)."""
import json
import os
import re
import sys

import cv2
import numpy as np
from PIL import Image

KOK = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
IMG = os.path.join(KOK, "public", "assets", "img")
CIK = sys.argv[sys.argv.index("--klasor") + 1] if "--klasor" in sys.argv else IMG
AD = "3"
JS = open(os.path.join(KOK, "public", "assets", "ana", "katman.js"), encoding="utf-8").read()


def tablo(ad):
    """katman.js'teki 'var AD = ...;' tablosu"""
    s = re.search(r"var %s = ([\[{].*?[\]}]);" % ad, JS, re.S)[1]
    return json.loads(re.sub(r"(\w+):", r'"\1":', s))


KAT, ACIK, SUSAM = tablo("KAT"), tablo("ACIK"), tablo("SUSAM")
SAYFA = np.asarray(Image.open(os.path.join(IMG, "burger-katman-3.webp")).convert("RGBA")).astype(np.float32)
SAYFA = np.dstack([SAYFA[..., :3] * SAYFA[..., 3:] / 255, SAYFA[..., 3]])  # saydamlık renge çarpılı: döndürünce kenar kararmaz
EKSEN = 665  # burgerin ekseni (katman.js: MX)


def parca(ad):
    x, y, w, h = KAT[ad][:4]
    return SAYFA[y : y + h, x : x + w].copy()


def bindir(alt, ust):
    return ust + alt * (1 - ust[..., 3:] / 255)


def dondur(p, derece, olcek=1.0, pay=24):
    q = cv2.copyMakeBorder(p, pay, pay, pay, pay, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0))
    h, w = q.shape[:2]
    m = cv2.getRotationMatrix2D((w / 2, h / 2), derece, olcek)
    return np.clip(cv2.warpAffine(q, m, (w, h), flags=cv2.INTER_CUBIC), 0, 255)


def tohumlar(yalniz_acik):
    """susam şeridindeki taneler; koyu taneler mürekkep zeminde görünmez"""
    sx, sy = KAT["susam"][:2]
    l = []
    for x, y, w, h, _, _ in SUSAM:
        p = SAYFA[sy + y : sy + y + h, sx + x : sx + x + w]
        m = p[..., 3] > 200
        acik = m.sum() > 150 and p[..., :3][m].mean() > 150
        if m.sum() > 60 and (acik or not yalniz_acik):
            l.append(p)
    return l


# ---------- pencere: altı kriterin katmanı ve alt ekmek, 790 piksel genişlikte alt alta ----------
EN, W, ARA = 1040, 790, 8
SIRA = [("hacim", "susam"), ("denge", "ekmek"), ("ozgunluk", "ch1"), ("et", "k1"), ("liste", "domates"), ("memnuniyet", "marul"), ("toplam", "alt")]


def susam_seridi():
    """taneler bir sıra boyunca dağınık durur, her biri başka yöne bakar"""
    h, rg, l = 96, np.random.default_rng(11), tohumlar(False)
    t = np.zeros((h, EN, 4), np.float32)
    for i, p in enumerate(l):
        q = dondur(p, float(rg.uniform(-70, 70)), 1.12, 14)
        a = q[..., 3] > 8
        ys, xs = np.where(a.any(1))[0], np.where(a.any(0))[0]
        q = q[ys[0] : ys[-1] + 1, xs[0] : xs[-1] + 1]
        x = int(118 + (i * 17 % len(l)) * (770 / len(l)))
        y = int(rg.uniform(0, h - q.shape[0]))
        t[y : y + q.shape[0], x : x + q.shape[1]] = bindir(t[y : y + q.shape[0], x : x + q.shape[1]], q)
    return t


def katman(ad):
    if ad == "susam":
        return susam_seridi()
    k, pay = KAT[ad], 24
    q = dondur(parca(ad), -ACIK[ad][0] * 0.6, 1, pay)
    t = np.zeros((q.shape[0], EN + 200, 4), np.float32)
    x = k[4] - EKSEN + (EN + 200) // 2 - pay  # eksen şeridin ortasında
    t[:, x : x + q.shape[1]] = q
    return t[:, 100 : 100 + EN]


satirlar, tablo_, y = [], {}, 0
for kriter, ad in SIRA:
    p = katman(ad)
    dolu = np.where((p[..., 3] > 8).any(1))[0]
    p = p[dolu[0] : dolu[-1] + 1]
    p = np.clip(cv2.resize(p, (W, round(p.shape[0] * W / EN)), interpolation=cv2.INTER_AREA), 0, 255)
    xs = np.where((p[..., 3] > 60).any(0))[0]
    tablo_[kriter] = [y, p.shape[0], round(float(xs[0]) / W, 3), round(float(xs[-1] + 1) / W, 3)]
    satirlar += [p, np.zeros((ARA, W, 4), np.float32)]
    y += p.shape[0] + ARA
T = np.vstack(satirlar)
a = T[..., 3:]
R = np.where(a > 0, T[..., :3] / np.maximum(a, 1) * 255, 0).clip(0, 255)
# mavi hali: sahnedeki sönük katmanla aynı renkler (katman.js: duo)
l = R @ np.array([0.34, 0.52, 0.14], np.float32) / 255
t = np.clip((l - 0.02) / 0.9, 0, 1)
t = t * t * (3 - 2 * t)
M = np.array([0x06, 0x2A, 0x55], np.float32) + (np.array([0x5F, 0xA6, 0xEA], np.float32) - np.array([0x06, 0x2A, 0x55], np.float32)) * t[..., None]


def yaz(ad, im, **k):
    yol = os.path.join(CIK, ad + ".webp")
    im.save(yol, "WEBP", method=6, **k)
    print(ad + ".webp", im.size, os.path.getsize(yol) // 1024, "KB")


for ad, renk, kalite in (("detay-katman-" + AD, R, 84), ("detay-katman-" + AD + "-mavi", M, 66)):
    yaz(ad, Image.fromarray(np.dstack([renk, a]).round().astype(np.uint8)), quality=kalite, alpha_quality=88)
print("KATMAN (%d x %d):" % (W, T.shape[0]), json.dumps(tablo_))

# ---------- puan çubuğu: altı satır, her biri 60 piksel; sırası Veri.DOKU: et, denge, özgünlük, memnuniyet, liste, hacim ----------
G = 60


def serit(ad, x0, x1, y0, y1, dolgu, carp=(1, 1, 1)):
    """katmanın içinden bir şerit; saydam yer dolgu rengine boyanır, sağ yarı sol yarının aynasıdır ki yan yana dizilince ek yeri görünmesin"""
    p = parca(ad)[y0:y1, x0:x1]
    r = p[..., :3] + np.array(dolgu, np.float32) * (1 - p[..., 3:] / 255)
    r = cv2.resize(r * np.array(carp, np.float32), (512, G), interpolation=cv2.INTER_AREA)
    return np.hstack([r, r[:, ::-1]])


def susam_dokusu():
    z = np.zeros((G, 1024, 4), np.float32)
    z[:] = (0x1B, 0x1D, 0x24, 255)
    rg, ak, x, i = np.random.default_rng(3), tohumlar(True), -6, 0
    while x < 1024:
        q = dondur(ak[i % len(ak)], float(rg.uniform(60, 120)), 0.86, 16)
        yy, xx = [2, 22][i % 2] + int(rg.integers(-4, 5)) - 10, int(x)
        y0, y1, x0, x1 = max(yy, 0), min(yy + q.shape[0], G), max(xx, 0), min(xx + q.shape[1], 1024)
        if x1 > x0:
            z[y0:y1, x0:x1] = bindir(z[y0:y1, x0:x1], q[y0 - yy : y1 - yy, x0 - xx : x1 - xx])
        x, i = x + 15, i + 1
    return z[..., :3]


C = [
    serit("k1", 60, 860, 44, 142, (52, 26, 18)),
    serit("ekmek", 120, 760, 268, 346, (170, 92, 34), (0.86, 0.74, 0.6)),
    serit("ch1", 120, 820, 14, 66, (246, 170, 30), (1.02, 1.05, 1.1)),
    serit("marul", 40, 980, 26, 128, (44, 92, 16)),
    serit("domates", 330, 846, 62, 122, (196, 34, 26)),
    susam_dokusu(),
]
yaz("cubuk-" + AD, Image.fromarray(np.vstack(C).clip(0, 255).round().astype(np.uint8)), quality=82)
