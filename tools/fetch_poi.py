#!/usr/bin/env python3
"""Echte Laeden, Cafes, Fahrradstaender und Baenke entlang der Strecke (OpenStreetMap, ODbL).
Aufruf:  python3 -I tools/fetch_poi.py N        -> data/levelN.poi.json   (Rohdaten: data/raw/poiN.json)
"""
import json, math, os, sys, time, urllib.parse, urllib.request
n = sys.argv[1]
L = json.load(open(f"data/level{n}.json")); la, lo = L["origin"]; r = L["route"]; kx, kz = L["kx"], L["kz"]
xs, zs = r[0::2], r[1::2]; raw = f"data/raw/poi{n}.json"
if not os.path.exists(raw):
    bb = f'({la-(max(zs)+60)/kz},{lo+(min(xs)-60)/kx},{la-(min(zs)-60)/kz},{lo+(max(xs)+60)/kx})'
    q = ('[out:json][timeout:60];(nwr["shop"]["name"]%s;nwr["amenity"~"cafe|restaurant|bar|pub|fast_food|bank|pharmacy|ice_cream|theatre|cinema|post_office"]["name"]%s;'
         'nwr["tourism"~"hotel|artwork|museum"]["name"]%s;nwr["amenity"="bicycle_parking"]%s;nwr["amenity"="bench"]%s;);out center tags;') % ((bb,) * 5)
    S = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter"]
    for k in range(12):
        try:
            d = json.load(urllib.request.urlopen(urllib.request.Request(S[k % 3], urllib.parse.urlencode({"data": q}).encode(), {"User-Agent": "osm-game-prototype/0.1"}), timeout=75)); break
        except Exception as e: print(S[k % 3], e, flush=True); time.sleep(6)
    else: sys.exit("Overpass nicht erreichbar")
    json.dump(d, open(raw, "w"))
pts = []
for a, b in zip(zip(xs, zs), zip(xs[1:], zs[1:])):
    m = max(1, int(math.dist(a, b) / 4)); pts += [(a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m) for k in range(m)]
out = {"shops": [], "bikes": [], "benches": []}
for e in json.load(open(raw))["elements"]:
    c = e.get("center", e); x, z = (c["lon"] - lo) * kx, -(c["lat"] - la) * kz; t = e["tags"]
    d = math.sqrt(min((p[0] - x) ** 2 + (p[1] - z) ** 2 for p in pts))
    x, z = round(x, 1), round(z, 1)
    if t.get("amenity") == "bench": d < 25 and out["benches"].append([x, z])
    elif t.get("amenity") == "bicycle_parking": d < 30 and out["bikes"].append([x, z, min(12, int(t["capacity"]) if t.get("capacity", "").isdigit() else 6)])
    elif t.get("tourism") != "artwork" and d < 45: out["shops"].append([x, z, t["name"], t.get("shop") or t.get("amenity") or t.get("tourism")])
json.dump(out, open(f"data/level{n}.poi.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(n, {k: len(v) for k, v in out.items()}, [s[2] for s in out["shops"][:12]])
