#!/usr/bin/env python3
"""Setzt Baeume dorthin, wo das Luftbild Baumkronen zeigt.

In OpenStreetMap sind Parks oft nur als Flaeche ohne Einzelbaeume eingetragen
(z.B. der Buergerpark). Dieses Werkzeug liest die Luftbild-Kacheln eines Levels,
sucht entlang der Strecke dunkelgruene Kronen und ergaenzt data/levelN.json
um Baumstandorte. Gebaeude, Wasser und die Fahrbahn bleiben frei.

Aufruf (nach fetch_assets.py N ortho):  python3 -I tools/canopy_trees.py N
Braucht nur macOS `sips` (wandelt JPEG in BMP), keine Zusatzpakete.
"""
import json, math, os, random, struct, subprocess, sys, tempfile

N = sys.argv[1]
SPACING = 7.0       # Rasterabstand der Pruefpunkte in Metern
BAND = (8.5, 85.0)  # nur zwischen diesen Abstaenden zur Strecke
MAX_NEW = 3000
L = json.load(open("data/level%s.json" % N))
tiles = json.load(open("data/level%s.ortho.json" % N))
R = L["route"]; route = [(R[i], R[i + 1]) for i in range(0, len(R), 2)]

# ---- Abstand zur Strecke (Raster wie in build_level.py) ----
CELL = 40.0
grid = {}
for a, b in zip(route, route[1:]):
    n = max(1, int(math.dist(a, b) / 4))
    for k in range(n + 1):
        p = (a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)
        grid.setdefault((int(p[0] // CELL), int(p[1] // CELL)), []).append(p)

def dist(p):
    cx, cz = int(p[0] // CELL), int(p[1] // CELL); best = 1e9
    for i in range(cx - 3, cx + 4):
        for j in range(cz - 3, cz + 4):
            for q in grid.get((i, j), ()):
                d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2
                if d < best: best = d
    return math.sqrt(best)

def polys(flat_list):
    return [[(f[i], f[i + 1]) for i in range(0, len(f), 2)] for f in flat_list]

def inside(pt, poly):
    x, z = pt; c = False; j = len(poly) - 1
    for i in range(len(poly)):
        xi, zi = poly[i]; xj, zj = poly[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi:
            c = not c
        j = i
    return c

def bbox(poly):
    xs = [p[0] for p in poly]; zs = [p[1] for p in poly]
    return min(xs), min(zs), max(xs), max(zs)

blocked = [(bbox(p), p) for p in polys([b["p"] for b in L["buildings"]]) + polys(L["water"])]
def is_blocked(p):
    for (x0, z0, x1, z1), poly in blocked:
        if x0 - 2 <= p[0] <= x1 + 2 and z0 - 2 <= p[1] <= z1 + 2 and inside(p, poly):
            return True
    return False

# ---- BMP lesen (24 Bit, von sips erzeugt) ----
def read_bmp(path):
    d = open(path, "rb").read()
    off = struct.unpack_from("<I", d, 10)[0]
    w, h = struct.unpack_from("<ii", d, 18)
    bpp = struct.unpack_from("<H", d, 28)[0] // 8
    row = (w * bpp + 3) & ~3
    return d, off, w, abs(h), bpp, row, h > 0

tmp = tempfile.mkdtemp()
existing = [(L["trees"][i], L["trees"][i + 1]) for i in range(0, len(L["trees"]), 2)]
near_tree = {}
for t in existing:
    near_tree.setdefault((int(t[0] // 5), int(t[1] // 5)), True)

rng = random.Random(11)
found = []
for t in tiles:
    x0, z0, s = t["x"], t["z"], t["s"]
    # nur Kacheln, die das Band beruehren
    if dist((x0 + s / 2, z0 + s / 2)) > s * 0.75 + BAND[1]:
        continue
    bmp = os.path.join(tmp, os.path.basename(t["f"]) + ".bmp")
    subprocess.run(["sips", "-s", "format", "bmp", t["f"], "--out", bmp], capture_output=True, check=True)
    d, off, w, h, bpp, row, bottom_up = read_bmp(bmp)
    mpp = s / w   # Meter pro Pixel

    def px(u, v):
        if bottom_up: v = h - 1 - v
        i = off + v * row + u * bpp
        return d[i + 2], d[i + 1], d[i]   # BGR -> RGB

    x = x0 + SPACING / 2
    while x < x0 + s:
        z = z0 + SPACING / 2
        while z < z0 + s:
            q = (x + rng.uniform(-2.5, 2.5), z + rng.uniform(-2.5, 2.5))
            dd = dist(q)
            if BAND[0] < dd < BAND[1]:
                u0, v0 = int((q[0] - x0) / mpp), int((q[1] - z0) / mpp)
                r = g = b = n = 0
                k = int(1.5 / mpp)   # Flaeche ca. 3 x 3 m
                for du in range(-k, k + 1, max(1, k // 2)):
                    for dv in range(-k, k + 1, max(1, k // 2)):
                        u, v = u0 + du, v0 + dv
                        if 0 <= u < w and 0 <= v < h:
                            pr, pg, pb = px(u, v); r += pr; g += pg; b += pb; n += 1
                if n:
                    r, g, b = r / n, g / n, b / n
                    lum = (r + g + b) / 3
                    # Baumkrone: dunkel und gruenstichig (Rasen ist heller, Asphalt grau)
                    if lum < 92 and g > r + 4 and g > b + 2 and not is_blocked(q):
                        key = (int(q[0] // 5), int(q[1] // 5))
                        if key not in near_tree:
                            near_tree[key] = True; found.append(q)
            z += SPACING
        x += SPACING

rng.shuffle(found)
found.sort(key=dist)   # Strassennahe Baeume zuerst behalten
found = found[:MAX_NEW]
for q in found:
    L["trees"] += [round(q[0], 1), round(q[1], 1)]
json.dump(L, open("data/level%s.json" % N, "w"), ensure_ascii=False, separators=(",", ":"))
print("Baeume vorher %d, aus Luftbild neu %d" % (len(existing), len(found)))
