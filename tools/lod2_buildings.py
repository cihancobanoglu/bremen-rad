#!/usr/bin/env python3
"""Echte Dachformen fuer ein Level aus dem amtlichen 3D-Gebaeudemodell (LoD2) von Bremen.

Quelle: Landesamt GeoInformation Bremen, 3D-Gebaeudemodell LoD2 (Open Data, CC BY 4.0)
  https://gdi2.geo.bremen.de/inspire/download/LoD/data/LOD2_CITYGML_HB.zip
  -> nach data/raw/lod2/ laden (wird nicht ins Repo uebernommen)

Fuer jedes OSM-Gebaeude in data/levelN.json werden die LoD2-Flaechen gesucht, deren
Grundriss-Mittelpunkt im OSM-Grundriss liegt. Das Gebaeude bekommt dann
  lr = Dach-Dreiecke   [x, y, z, ...]   (y = Hoehe ueber dem Boden des Gebaeudes)
  lw = Wand-Dreiecke   [x, y, z, ...]
  lu = Wand-UVs        [u, v, ...]       (u = Meter entlang der Wand, v = Meter Hoehe)
LoD2-Gebaeude ohne OSM-Gegenstueck werden als neue Eintraege (t = 'lod2') angehaengt.

Aufruf:  python3 -I tools/lod2_buildings.py N
"""
import json, math, os, re, sys, zipfile
import xml.etree.ElementTree as ET

N = sys.argv[1]
ZIP = "data/raw/lod2/LOD2_CITYGML_HB_2026_03.zip"
L = json.load(open("data/level%s.json" % N))
lat0, lon0 = L["origin"]; KX, KZ = L["kx"], L["kz"]

# ---------------- UTM 32N (ETRS89) -> WGS84 ----------------
def utm_to_latlon(E, Nn, zone=32):
    a, f = 6378137.0, 1 / 298.257222101
    e2 = f * (2 - f); ep2 = e2 / (1 - e2); k0 = 0.9996
    x = E - 500000.0; y = Nn
    M = y / k0
    mu = M / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256))
    e1 = (1 - math.sqrt(1 - e2)) / (1 + math.sqrt(1 - e2))
    p1 = (mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * math.sin(4 * mu)
          + (151 * e1 ** 3 / 96) * math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * math.sin(8 * mu))
    s1, c1, t1 = math.sin(p1), math.cos(p1), math.tan(p1)
    N1 = a / math.sqrt(1 - e2 * s1 * s1); T1 = t1 * t1; C1 = ep2 * c1 * c1
    R1 = a * (1 - e2) / (1 - e2 * s1 * s1) ** 1.5; D = x / (N1 * k0)
    lat = p1 - (N1 * t1 / R1) * (D * D / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * D ** 4 / 24
                                 + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * D ** 6 / 720)
    lon = (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * D ** 5 / 120) / c1
    return math.degrees(lat), (zone - 1) * 6 - 180 + 3 + math.degrees(lon)

# lokale Spielkoordinaten wie in build_level.py; fuer das kleine Gebiet genuegt eine affine Naeherung
_ref = {}
def to_local(E, Nn):
    if not _ref:
        la, lo = utm_to_latlon(E, Nn)
        la2, lo2 = utm_to_latlon(E + 1000, Nn); la3, lo3 = utm_to_latlon(E, Nn + 1000)
        x0, z0 = (lo - lon0) * KX, -(la - lat0) * KZ
        _ref.update(E=E, N=Nn, x0=x0, z0=z0,
                    dxE=((lo2 - lo) * KX) / 1000, dzE=(-(la2 - la) * KZ) / 1000,
                    dxN=((lo3 - lo) * KX) / 1000, dzN=(-(la3 - la) * KZ) / 1000)
    r = _ref; dE, dN = E - r["E"], Nn - r["N"]
    return r["x0"] + dE * r["dxE"] + dN * r["dxN"], r["z0"] + dE * r["dzE"] + dN * r["dzN"]

def local_to_utm_box(x0, z0, x1, z1):
    # grobe Gegenrichtung ueber lat/lon fuer die Kachelauswahl
    def ll(x, z): return lat0 - z / KZ, lon0 + x / KX
    pts = [ll(x0, z0), ll(x1, z1), ll(x0, z1), ll(x1, z0)]
    lats = [p[0] for p in pts]; lons = [p[1] for p in pts]
    return min(lats), min(lons), max(lats), max(lons)

# ---------------- Geometrie-Helfer ----------------
def inside(pt, poly):
    x, z = pt; c = False; j = len(poly) - 1
    for i in range(len(poly)):
        xi, zi = poly[i]; xj, zj = poly[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi:
            c = not c
        j = i
    return c

def ear_clip(pts2):
    """Dreiecke fuer ein einfaches Polygon (Liste von (u, v)); Rueckgabe: Index-Tripel."""
    n = len(pts2)
    if n < 3: return []
    area = sum(pts2[i][0] * pts2[(i + 1) % n][1] - pts2[(i + 1) % n][0] * pts2[i][1] for i in range(n))
    idx = list(range(n)) if area > 0 else list(range(n))[::-1]
    def cross(o, a, b): return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    out, guard = [], 0
    while len(idx) > 3 and guard < 10000:
        guard += 1; ok = False
        for k in range(len(idx)):
            i0, i1, i2 = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
            a, b, c = pts2[i0], pts2[i1], pts2[i2]
            if cross(a, b, c) <= 1e-9: continue
            if any(inside(pts2[j], [a, b, c]) for j in idx if j not in (i0, i1, i2)): continue
            out.append((i0, i1, i2)); idx.pop(k); ok = True; break
        if not ok: break
    if len(idx) == 3: out.append(tuple(idx))
    return out

def triangulate3d(ring):
    """Ebenes 3D-Polygon -> Dreiecke (Liste von 3er-Listen aus Punkten)."""
    if len(ring) > 3 and ring[0] == ring[-1]: ring = ring[:-1]
    if len(ring) < 3: return [], None
    # Normale nach Newell
    nx = ny = nz = 0.0
    for i in range(len(ring)):
        a, b = ring[i], ring[(i + 1) % len(ring)]
        nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1])
    ln = math.sqrt(nx * nx + ny * ny + nz * nz)
    if ln < 1e-6: return [], None
    nx, ny, nz = nx / ln, ny / ln, nz / ln
    ax = max(range(3), key=lambda k: abs((nx, ny, nz)[k]))   # in die dazu passende Ebene projizieren
    keep = [k for k in range(3) if k != ax]
    p2 = [(p[keep[0]], p[keep[1]]) for p in ring]
    tris = []
    for t in ear_clip(p2):
        a, b, c = (ring[i] for i in t)
        u = [b[k] - a[k] for k in range(3)]; v = [c[k] - a[k] for k in range(3)]
        tn = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
        # gleiche Drehrichtung wie der Originalring (CityGML: aussen gegen den Uhrzeigersinn)
        tris.append([a, b, c] if tn[0] * nx + tn[1] * ny + tn[2] * nz >= 0 else [a, c, b])
    return tris, (nx, ny, nz)

# ---------------- CityGML lesen ----------------
NS = {"gml": "http://www.opengis.net/gml", "bldg": "http://www.opengis.net/citygml/building/2.0"}
def tag(e): return e.tag.split("}")[-1]

def rings_of(el):
    out = []
    for lr in el.iter():
        if tag(lr) != "LinearRing": continue
        pl = [x for x in lr.iter() if tag(x) == "posList"]
        if pl:
            v = [float(t) for t in pl[0].text.split()]
            dim = int(pl[0].get("srsDimension", "3"))
            out.append([tuple(v[i:i + 3]) for i in range(0, len(v) - dim + 1, dim)])
        else:
            ps = [x for x in lr.iter() if tag(x) == "pos"]
            out.append([tuple(float(t) for t in p.text.split()[:3]) for p in ps])
    return out

xs = [L["route"][i] for i in range(0, len(L["route"]), 2)]; zs = [L["route"][i] for i in range(1, len(L["route"]), 2)]
bx0, bz0, bx1, bz1 = min(xs) - 450, min(zs) - 450, max(xs) + 450, max(zs) + 450
la0, lo0, la1, lo1 = local_to_utm_box(bx0, bz0, bx1, bz1)

zf = zipfile.ZipFile(ZIP)
names = [n for n in zf.namelist() if n.lower().endswith((".gml", ".xml"))]
print("CityGML-Dateien im Archiv:", len(names))

# Kachelauswahl: Dateinamen enthalten meist die UTM-Koordinaten in km (z.B. ..._32_487_5881_...)
def tile_ok(name):
    m = re.findall(r"(\d{3})_(\d{4})", os.path.basename(name))
    if not m: return True
    e_km, n_km = int(m[-1][0]), int(m[-1][1])
    ok = False
    for dE in (0, 1, 2):
        for dN in (0, 1, 2):
            la, lo = utm_to_latlon((e_km + dE) * 1000, (n_km + dN) * 1000)
            ok |= la0 - 0.02 < la < la1 + 0.02 and lo0 - 0.03 < lo < lo1 + 0.03
    return ok

CACHE = "data/raw/lod2/L%s.cache.json" % N
def parse():
    lod = []   # je LoD2-Gebaeude: {"roof": [...tris], "wall": [...tris], "c": (x, z), "g": Boden}
    for nm in names:
        if not tile_ok(nm): continue
        with zf.open(nm) as fh:
            for ev, el in ET.iterparse(fh, events=("end",)):
                if tag(el) != "Building": continue
                roofs, walls, grounds = [], [], []
                for s in el.iter():
                    t = tag(s)
                    if t == "RoofSurface": roofs += rings_of(s)
                    elif t in ("WallSurface", "ClosureSurface"): walls += rings_of(s)
                    elif t == "GroundSurface": grounds += rings_of(s)
                el.clear()
                if not roofs: continue
                allp = [p for r in roofs + walls + grounds for p in r]
                g = min(p[2] for p in (grounds[0] if grounds else allp))
                # nur Gebaeude im Levelbereich
                loc = lambda p: (*to_local(p[0], p[1]), p[2] - g)
                fp = [to_local(p[0], p[1]) for r in (grounds or roofs) for p in r]
                cx = sum(p[0] for p in fp) / len(fp); cz = sum(p[1] for p in fp) / len(fp)
                if not (bx0 < cx < bx1 and bz0 < cz < bz1): continue
                lod.append({"roof": [[loc(p) for p in r] for r in roofs], "wall": [[loc(p) for p in r] for r in walls],
                            "c": (cx, cz), "fp": [to_local(p[0], p[1]) for p in (grounds[0] if grounds else [])]})
    return lod

if os.path.exists(CACHE):
    lod = json.load(open(CACHE))
else:
    lod = parse()
    json.dump(lod, open(CACHE, "w"))
print("LoD2-Gebaeude im Levelbereich:", len(lod))

# ---------------- Strecke + Korridor ----------------
CORR = float(sys.argv[2]) if len(sys.argv) > 2 else 330.0   # Meter links/rechts der Strecke
route = [(L["route"][i], L["route"][i + 1]) for i in range(0, len(L["route"]), 2)]
RC = 40.0; rgrid = {}
for a, b in zip(route, route[1:]):
    n = max(1, int(math.dist(a, b) / 10))
    for k in range(n + 1):
        q = (a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)
        rgrid.setdefault((int(q[0] // RC), int(q[1] // RC)), []).append(q)
def route_dist(p):
    cx, cz = int(p[0] // RC), int(p[1] // RC); k = int(CORR // RC) + 1; best = 1e18
    for i in range(cx - k, cx + k + 1):
        for j in range(cz - k, cz + k + 1):
            for q in rgrid.get((i, j), ()):
                d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2
                if d < best: best = d
    return math.sqrt(best)

# ---------------- OSM-Merkmale (Name, Typ, Material, Farbe) uebernehmen ----------------
# Alte LoD2-Ergebnisse entfernen, damit das Werkzeug mehrfach laufen kann
src = [b for b in L["buildings"] if b.get("t") != "lod2" and "lr" not in b and not b.get("src")]
if len(src) != len(L["buildings"]):
    print("Hinweis: Level enthielt schon LoD2-Daten; bitte vorher build_level.py neu laufen lassen.")
osm = []
for b in src:
    p = [(b["p"][k], b["p"][k + 1]) for k in range(0, len(b["p"]), 2)]
    osm.append((min(q[0] for q in p), min(q[1] for q in p), max(q[0] for q in p), max(q[1] for q in p), p, b))
CELL = 50.0; grid = {}
for i, (x0, z0, x1, z1, _, _) in enumerate(osm):
    for gx in range(int(x0 // CELL), int(x1 // CELL) + 1):
        for gz in range(int(z0 // CELL), int(z1 // CELL) + 1):
            grid.setdefault((gx, gz), []).append(i)

def osm_for(c, fp):
    for i in grid.get((int(c[0] // CELL), int(c[1] // CELL)), []):
        x0, z0, x1, z1, p, b = osm[i]
        if x0 <= c[0] <= x1 and z0 <= c[1] <= z1 and inside(c, p): return b
    # umgekehrt: liegt ein OSM-Mittelpunkt im LoD2-Grundriss?
    if len(fp) >= 3:
        xs_ = [q[0] for q in fp]; zs_ = [q[1] for q in fp]
        for gx in range(int(min(xs_) // CELL), int(max(xs_) // CELL) + 1):
            for gz in range(int(min(zs_) // CELL), int(max(zs_) // CELL) + 1):
                for i in grid.get((gx, gz), []):
                    p = osm[i][4]; oc = (sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p))
                    if inside(oc, fp): return osm[i][5]
    return None

def R1(v): return round(v, 1)
out, named = [], 0
for b in lod:
    if route_dist(b["c"]) > CORR: continue
    fp = [tuple(q) for q in b["fp"]]
    if len(fp) > 3 and fp[0] == fp[-1]: fp = fp[:-1]
    if len(fp) < 3:
        continue
    rt, wt, wu = [], [], []
    for r in b["roof"]:
        for tri in triangulate3d([tuple(q) for q in r])[0]:
            for q in tri: rt += [R1(q[0]), R1(q[2]), R1(q[1])]   # (x, z, h) -> (x, y=h, z)
    for r in b["wall"]:
        tris, nrm = triangulate3d([tuple(q) for q in r])
        if not tris: continue
        hx, hz = -nrm[1], nrm[0]; hl = math.hypot(hx, hz) or 1; hx, hz = hx / hl, hz / hl
        for tri in tris:
            for q in tri:
                wt += [R1(q[0]), R1(q[2]), R1(q[1])]; wu += [R1(q[0] * hx + q[1] * hz), R1(q[2])]
    if not rt: continue
    o = osm_for(b["c"], fp)
    e = {"p": [R1(v) for q in fp for v in q], "h": R1(max(rt[1::3])), "src": "lod2",
         "t": o["t"] if o else "yes", "n": o["n"] if o else "", "c": o["c"] if o else "", "m": o["m"] if o else "",
         "lr": rt, "lw": wt, "lu": wu}
    named += bool(e["n"])
    out.append(e)

# Benannte OSM-Gebaeude (fuer Fotos/Landmarken) duerfen nicht verloren gehen:
# Name an das LoD2-Gebaeude geben, das im OSM-Grundriss liegt oder ihm am naechsten ist
have = {e["n"] for e in out if e["n"]}
def cen(flat): n = len(flat) // 2; return sum(flat[0::2]) / n, sum(flat[1::2]) / n
for x0, z0, x1, z1, p, ob in osm:
    if not ob["n"] or ob["n"] in have: continue
    oc = cen(ob["p"]); best, bd = None, 40.0
    for e in out:
        c = cen(e["p"]); d = math.hypot(c[0] - oc[0], c[1] - oc[1])
        if inside(c, p): d = 0
        if d < bd: best, bd = e, d
    if best is not None and not best["n"]:
        best["n"] = ob["n"]; best["t"] = ob["t"]; best["m"] = ob["m"]; best["c"] = ob["c"]; have.add(ob["n"]); named += 1

L["buildings"] = out
L["lod2"] = "Landesamt GeoInformation Bremen, 3D-Gebäudemodell LoD2 (CC BY 4.0)"
json.dump(L, open("data/level%s.json" % N, "w"), ensure_ascii=False, separators=(",", ":"))
print("Gebaeude im Korridor (%d m): %d, davon mit OSM-Namen: %d" % (CORR, len(out), named))
print("Dateigroesse: %.1f MB" % (os.path.getsize("data/level%s.json" % N) / 1e6))
