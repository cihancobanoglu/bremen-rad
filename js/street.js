// Strassenraum: Gehwege, roter Radweg, Gleise, Parkrasen, Baeume, Ladenschilder, Cafes, Baenke
import * as THREE from '../lib/three.module.min.js';
import { mergeGeometries } from '../lib/addons/utils/BufferGeometryUtils.js';

const DRIVE = { motorway: 12, trunk: 12, trunk_link: 6, primary: 10, primary_link: 6, secondary: 9, secondary_link: 6, tertiary: 7.5, unclassified: 6.5, residential: 6, living_street: 5.5, service: 3.6 };
const PATHS = { cycleway: 2.4, footway: 2, path: 2, track: 3, pedestrian: 4 };

// Raster fuer schnelle "liegt hier eine Strasse?"-Abfragen
function roadIndex(roads, route, table) {
  const C = 12, grid = new Map(), S = 2;
  for (const r of roads) {
    const w = table[r.k]; if (!w) continue;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const x0 = r.p[i], z0 = r.p[i + 1], dx = r.p[i + 2] - x0, dz = r.p[i + 3] - z0, L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / S));
      for (let k = 0; k <= n; k++) { const x = x0 + dx * k / n, z = z0 + dz * k / n, key = Math.floor(x / C) + ',' + Math.floor(z / C); if (!grid.has(key)) grid.set(key, []); grid.get(key).push(x, z, Math.max(w, (r.l > 2 ? r.l * 3.2 : 0)) / 2 + 0.3); }
    }
  }
  return (x, z, skip) => {
    const cx = Math.floor(x / C), cz = Math.floor(z / C);
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
      const a = grid.get(i + ',' + j); if (!a) continue;
      for (let k = 0; k < a.length; k += 3) if ((a[k] - x) ** 2 + (a[k + 1] - z) ** 2 < a[k + 2] ** 2 && !(skip && skip(a[k], a[k + 1]))) return true;
    }
    return false;
  };
}
const inPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };

// Freier Platz links/rechts der Strecke bis zur naechsten Hauswand (Meter ab Mitte)
export function clearance(route, walls) {
  const out = [new Float32Array(route.N + 1).fill(40), new Float32Array(route.N + 1).fill(40)], P = {};
  const segs = walls.filter(w => w.base < 2.5 && w.W > 0.4).map(w => [w.o[0], w.o[1], w.d[0] * w.W, w.d[1] * w.W]);
  for (let i = 0; i <= route.N; i++) {
    route.at(i * route.step, 0, P); const lx = -P.tz, lz = P.tx;
    for (const [x, z, dx, dz] of segs) {
      const rx = x - P.x, rz = z - P.z; if (rx * rx + rz * rz > 14400) continue;
      const D = lx * dz - lz * dx; if (Math.abs(D) < 1e-6) continue;
      const t = (rx * dz - rz * dx) / D, u = (rx * lz - rz * lx) / D;
      if (u < -0.02 || u > 1.02) continue;
      const k = t > 0 ? 1 : 0; if (Math.abs(t) > 1.5 && Math.abs(t) < out[k][i]) out[k][i] = Math.abs(t);
    }
  }
  return out;
}

export function buildStreet({ add, Buf, route, data, level, ROAD_HALF: H, lt, parkRanges, freeRanges, clear }) {
  const P = {}, drive = roadIndex(data.roads, route, DRIVE), paths = roadIndex(data.roads, route, PATHS);
  const inR = (rs, s) => rs.some(([a, b]) => s >= a && s < b);
  const own = (x, z) => route.near(x, z) < 2.6;        // Achse der eigenen Strasse zaehlt nicht als Querstrasse
  const slabs = new Buf(), red = new Buf(), grass = new Buf(), edge = new Buf(), UP = [0, 1, 0];
  const walk = [new Float32Array(route.N + 1), new Float32Array(route.N + 1)];   // nutzbare Gehwegkante (0 = kein Gehweg)
  const quad = (buf, i, sd, a, b, y, sc) => {
    const s0 = i * route.step, s1 = s0 + route.step, v0 = s0 / sc, v1 = s1 / sc;
    const p = route.at(s0, sd * a, {}), q = route.at(s0, sd * b, {}), r = route.at(s1, sd * b, {}), t = route.at(s1, sd * a, {});
    if (sd > 0) buf.quad([p.x, y, p.z], [q.x, y, q.z], [r.x, y, r.z], [t.x, y, t.z], UP, [[a / sc, v0], [b / sc, v0], [b / sc, v1], [a / sc, v1]]);
    else buf.quad([q.x, y, q.z], [p.x, y, p.z], [t.x, y, t.z], [r.x, y, r.z], UP, [[-b / sc, v0], [-a / sc, v0], [-a / sc, v1], [-b / sc, v1]]);
  };
  const water = data.water || [];
  for (const sd of [-1, 1]) for (let i = 0; i < route.N; i++) {
    const k = sd > 0 ? 1 : 0, s = (i + 0.5) * route.step, c = Math.min(clear[k][i], clear[k][i + 1]);
    if (inR(parkRanges, s)) {
      for (const [a, b] of [[H - 0.25, H + 2.5], [H + 2.5, H + 6], [H + 6, H + 11]]) {
        route.at(s, sd * (a + b) / 2, P);
        if (paths(P.x, P.z, own) || drive(P.x, P.z, own) || water.some(w => inPoly(P.x, P.z, w))) break;
        const n0 = grass.p.length / 3; quad(grass, i, sd, a, Math.min(b, c), 0.13 - (a > H + 3 ? 0.04 : 0), 2.2);
        for (let v = n0; v < grass.p.length / 3; v++) { const l = Math.abs(grass.uv[2 * v] * 2.2); grass.c.push(1, 1, 1, l > H + 10.5 ? 0 : l < H ? 0.0 : 1); }
      }
      continue;
    }
    const free = inR(freeRanges, s), want = Math.min(c + 0.4, free ? 13 : H + 4.9);
    if (want < H + 0.8) continue;
    let ok = true;
    for (const l of [H + 0.9, H + 2.6, H + 4.4]) { if (l > want) break; route.at(s, sd * l, P); if (drive(P.x, P.z, own)) { ok = false; break; } }
    if (!ok && !free) continue;
    walk[k][i] = want;
    const cyc = !free && want > H + 3.6;
    if (cyc) { quad(slabs, i, sd, H, H + 0.55, 0.19, 1.6); quad(red, i, sd, H + 0.55, H + 2.05, 0.192, 1.5); quad(edge, i, sd, H + 2.02, H + 2.12, 0.196, 1); quad(slabs, i, sd, H + 2.1, want, 0.19, 1.6); }
    else quad(slabs, i, sd, H, want, free ? 0.115 : 0.19, 1.6);
  }
  const std = o => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.93, ...o });
  const nv = v => new THREE.Vector2(v, v), O = f => ({ polygonOffset: true, polygonOffsetFactor: f });
  const slabM = std({ map: lt('assets/tex/slabs_diff.jpg', true), normalMap: lt('assets/tex/slabs_nor.jpg'), normalScale: nv(0.7), color: 0xe2ddd6 });
  if (slabs.p.length) add(slabs.mesh(slabM));
  if (red.p.length) add(red.mesh(std({ map: lt('assets/tex/redpave_diff.jpg', true), normalMap: lt('assets/tex/redpave_nor.jpg'), normalScale: nv(0.6), color: 0xffd8cc, ...O(-1) })));
  if (edge.p.length) add(edge.mesh(std({ color: 0xc9c5bd, ...O(-2) })));
  if (grass.p.length) {
    const c4 = grass.c; grass.c = []; const m = grass.mesh(std({ map: lt('assets/tex/grass_diff.jpg', true), normalMap: lt('assets/tex/grass_nor.jpg'), color: new THREE.Color(0.5, 0.78, 0.36), vertexColors: true, transparent: true, roughness: 1 }));
    m.geometry.setAttribute('color', new THREE.Float32BufferAttribute(c4, 4)); m.renderOrder = -1; add(m);
  }
  // Rillenschienen der Strassenbahn (echte Lage), nur in der Naehe der Strecke
  const rail = new Buf(); let tram = [];
  for (const t of data.tram) for (let i = 0; i + 3 < t.length; i += 2) {
    const [x0, z0, x1, z1] = [t[i], t[i + 1], t[i + 2], t[i + 3]], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.1 || Math.min(route.near(x0, z0), route.near(x1, z1), route.near((x0 + x1) / 2, (z0 + z1) / 2)) > 90) continue;
    const nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
    for (const o of [-0.7175, 0.7175]) for (const [w, y, bias] of [[0.075, 0.132, 0]]) rail.quad([x0 + nx * (o - w / 2), y, z0 + nz * (o - w / 2)], [x0 + nx * (o + w / 2), y, z0 + nz * (o + w / 2)], [x1 + nx * (o + w / 2), y, z1 + nz * (o + w / 2)], [x1 + nx * (o - w / 2), y, z1 + nz * (o - w / 2)], UP, [[0, 0], [1, 0], [1, L], [0, L]]);
for (let k = 0, m = Math.ceil(L / 5); k < m; k++) { const f = (k + 0.5) / m, pr = route.project(x0 + (x1 - x0) * f, z0 + (z1 - z0) * f); if (pr.l < -1.3 && pr.l > -6 && inR(freeRanges, pr.s) && !inR(parkRanges, pr.s)) tram.push([pr.s, pr.l]); }
  }
  if (rail.p.length) add(rail.mesh(std({ color: 0x3b3d3e, metalness: 0.15, roughness: 0.7, envMapIntensity: 0.4, ...O(-3) })));
  // Nachbargleis als Weg (Meter auf der Strecke, seitlicher Abstand), geglaettet in 8-m-Schritten
  let tramPath = null;
  if (tram.length > 4) {
    const b = new Map();      // Gegenrichtung = links
    for (const [s, l] of tram) { const k = Math.round(s / 8); if (!b.has(k)) b.set(k, []); b.get(k).push(l); }
    const pts = [...b].sort((x, y) => x[0] - y[0]).map(([k, v]) => [k * 8, v.reduce((x, y) => x + y) / v.length]);
    if (pts.length > 3 && pts[pts.length - 1][0] - pts[0][0] > 120) tramPath = pts;
  }
  return { walk, slabM, tramPath };
}

// ---------------- Laub und Gras aus Fotos ----------------
async function sprites(loader, name) {
  const [d, a] = await Promise.all(['diff', 'alpha'].map(k => loader.loadAsync('assets/tex/' + name + '_' + k + '.jpg')));
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(a.image, 0, 0, 1024, 1024); const A = g.getImageData(0, 0, 1024, 1024).data;
  g.drawImage(d.image, 0, 0, 1024, 1024); const D = g.getImageData(0, 0, 1024, 1024); for (let i = 0; i < A.length; i += 4) D.data[i + 3] = A[i]; g.putImageData(D, 0, 0); d.dispose(); a.dispose(); return c;
}
function canvasTex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function noFlip(mat, time, amp) {           // Blattkarten: Normalen nicht spiegeln + Wind
  mat.onBeforeCompile = sh => {
    sh.uniforms.uT = time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n vec2 wp = instanceMatrix[3].xz; float w = ${amp} * smoothstep(0.0, 1.0, position.y); transformed.x += sin(uT * 1.3 + wp.x * 0.3 + position.y * 5.0 + position.x * 9.0) * w; transformed.z += cos(uT * 1.1 + wp.y * 0.3 + position.z * 9.0) * w;\n#endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal); nonPerturbedNormal = normal;');
  };
  return mat;
}
// Baumkrone (Einheitsgroesse: Hoehe 1) aus Blattkarten auf mehreren Wolken-Ballen
function crownGeo(R, cards, size) {
  const p = [], n = [], uv = [], c = [], idx = [], lobes = [[0, 0.68, 0, 0.27]];
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + R() * 0.6, r = 0.16 + R() * 0.08; lobes.push([Math.cos(a) * r, 0.52 + R() * 0.24, Math.sin(a) * r, 0.15 + R() * 0.07]); }
  const q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let k = 0; k < cards; k++) {
    const L = lobes[Math.floor(R() * lobes.length)], a = R() * 6.283, b = Math.acos(2 * R() - 1), rr = L[3] * (0.62 + 0.42 * R());
    const dx = Math.sin(b) * Math.cos(a), dy = Math.cos(b), dz = Math.sin(b) * Math.sin(a), cx = L[0] + dx * rr, cy = L[1] + dy * rr * 0.9, cz = L[2] + dz * rr;
    nn.set(cx * 1.6 + dx * 0.4, (cy - 0.5) * 1.5 + dy * 0.4 + 0.25, cz * 1.6 + dz * 0.4).normalize();
    q.setFromEuler(e.set(R() * 6.3, R() * 6.3, R() * 6.3)); const s = size * (0.75 + R() * 0.5), o = p.length / 3;
    const ao = Math.min(1, 0.45 + 1.1 * Math.max(0, cy - 0.38) + 0.8 * Math.max(0, Math.hypot(cx, cz) - 0.12)), t = ao * (0.85 + R() * 0.3);
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(x * s / 2, y * s / 2, 0).applyQuaternion(q); p.push(cx + v.x, cy + v.y, cz + v.z); n.push(nn.x, nn.y, nn.z); uv.push((x + 1) / 2, (y + 1) / 2); c.push(t, t, t * 0.92); }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry(); const A = (k, a, m) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, m)); A('position', p, 3); A('normal', n, 3); A('uv', uv, 2); A('color', c, 3); g.setIndex(idx); return g;
}
function trunkGeo(R) {
  const parts = [], cyl = (a, b, r0, r1, n) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r1, r0, A.distanceTo(B), n, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); const m = A.lerp(B, 0.5); g.translate(m.x, m.y, m.z); parts.push(g); };
  cyl([0, -0.01, 0], [0, 0.04, 0], 0.034, 0.022, 9); cyl([0, 0.04, 0], [0.004, 0.4, 0], 0.022, 0.016, 9); cyl([0.004, 0.4, 0], [0, 0.74, 0.01], 0.016, 0.005, 6);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + R(), y = 0.3 + R() * 0.14; cyl([0, y, 0], [Math.cos(a) * 0.19, y + 0.2 + R() * 0.08, Math.sin(a) * 0.19], 0.0085, 0.003, 5); }
  return mergeGeometries(parts);
}

export async function buildGreen({ add, route, data, level, loader, R, lt, parkRanges, H, clear, small }) {
  const time = { value: 0 }, [leaf, blade] = await Promise.all([sprites(loader, 'leaf'), sprites(loader, 'blades')]);
  // Zweig-Karte: viele Fotoblaetter uebereinander, unten dunkler
  const lc = document.createElement('canvas'); lc.width = lc.height = 512; const lg = lc.getContext('2d');
  for (let i = 0; i < 95; i++) {
    const a = R() * 6.283, r = Math.sqrt(R()) * 200, s = 62 + R() * 40, q = Math.floor(R() * 4);
    lg.save(); lg.translate(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); lg.rotate(R() * 6.283); lg.filter = `brightness(${(0.5 + 0.6 * i / 95).toFixed(2)}) saturate(0.85)`;
    lg.drawImage(leaf, (q % 2) * 512, Math.floor(q / 2) * 512, 512, 512, -s / 2, -s / 2, s, s); lg.restore();
  }
  const leafM = noFlip(new THREE.MeshStandardMaterial({ map: canvasTex(lc), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.75, vertexColors: true, color: 0xffffff, envMapIntensity: 0.8 }), time, 0.004);
  const barkM = new THREE.MeshStandardMaterial({ map: lt('assets/tex/bark_diff.jpg', true), normalMap: lt('assets/tex/bark_nor.jpg'), roughness: 1, color: 0xd8cbbb });
  barkM.map.repeat.set(2, 5); barkM.normalMap.repeat.set(2, 5);
  const V = 3, near = [], far = [], stems = [], nc = small ? 80 : 150, fc = small ? 22 : 34;
  for (let v = 0; v < V; v++) { near.push(crownGeo(R, nc, 0.2)); far.push(crownGeo(R, fc, 0.36)); stems.push(trunkGeo(R)); }
  const bins = new Map();
  for (let i = 0; i < data.trees.length; i += 2) {
    const x = data.trees[i], z = data.trees[i + 1], pr = route.project(x, z); if (pr.d < H + 0.7) continue;
    const lod = pr.d < 22 ? 0 : 1, key = [Math.floor(pr.s / 220), pr.l < 0 ? 0 : 1, lod, i / 2 % V].join(); if (!bins.has(key)) bins.set(key, []); bins.get(key).push([x, z, pr.d]);
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), T = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();
  for (const [key, list] of bins) {
    const [, , lod, v] = key.split(',').map(Number), cr = new THREE.InstancedMesh((lod ? far : near)[v], leafM, list.length), st = new THREE.InstancedMesh(stems[v], barkM, list.length);
    list.forEach(([x, z, d], i) => {
      const h = 8 + R() * 8, w = h * (0.85 + R() * 0.35); M.compose(T.set(x, 0, z), Q.setFromEuler(E.set(0, R() * 6.283, 0)), S.set(w, h, w)); cr.setMatrixAt(i, M); st.setMatrixAt(i, M);
      const g = 0.72 + R() * 0.4; cr.setColorAt(i, C.setRGB(g * (0.72 + R() * 0.35), g * 0.95, g * (0.55 + R() * 0.2)));
    });
    cr.castShadow = st.castShadow = lod === 0; cr.receiveShadow = true; add(cr); add(st);
  }
  // Grashalme am Wegrand
  const water = data.water || [], nearPath = roadIndex(data.roads, route, { ...PATHS, ...DRIVE });
  if (parkRanges.length) {
    const bc = document.createElement('canvas'); bc.width = 512; bc.height = 256; const bg = bc.getContext('2d');
    for (let i = 0; i < 70; i++) { const q = Math.floor(R() * 8), h = 110 + R() * 140; bg.save(); bg.translate(20 + R() * 472, 258); bg.rotate((R() - 0.5) * 0.55); bg.filter = `brightness(${(0.65 + R() * 0.7).toFixed(2)})`; bg.drawImage(blade, q * 128, 0, 128, 1024, -13, -h, 26, h); bg.restore(); }
    const card = []; for (const a of [0, 1.05, 2.1]) { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0); g.rotateY(a); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); card.push(g); }
    const tuft = mergeGeometries(card), gm = noFlip(new THREE.MeshStandardMaterial({ map: canvasTex(bc), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1, color: 0xc9d8a4 }), time, 0.05), gb = new Map(), P = {};
    for (const [a, b] of parkRanges) for (let s = a; s < b; s += small ? 0.9 : 0.42) for (const sd of [-1, 1]) {
      const l = H + 0.25 + Math.pow(R(), 1.6) * 6.5; route.at(s + R(), sd * l, P); if (nearPath(P.x, P.z, (x, z) => route.near(x, z) < 2.6) || water.some(w => inPoly(P.x, P.z, w))) continue;
      const k = Math.floor(s / 120); if (!gb.has(k)) gb.set(k, []); gb.get(k).push([P.x, P.z]);
    }
    for (const list of gb.values()) {
      const m = new THREE.InstancedMesh(tuft, gm, list.length); m.receiveShadow = true;
      list.forEach(([x, z], i) => { const h = 0.13 + R() * 0.22; M.compose(T.set(x, 0.1, z), Q.setFromEuler(E.set(0, R() * 6.3, 0)), S.set(0.7 + R() * 0.5, h, 0.7 + R() * 0.5)); m.setMatrixAt(i, M); const g = 0.7 + R() * 0.45; m.setColorAt(i, C.setRGB(g, g, g * 0.8)); }); add(m);
    }
  }
  return { tick(t) { time.value = t; } };
}

// ---------------- Laeden, Cafes, Baenke ----------------
// Ordnet jeden echten Laden der passenden Hauswand an der Strecke zu
export function assignShops(route, fronts, shops) {
  const signs = [];
  for (const [x, z, name, kind] of shops) {
    let best = null, bd = 24;
    for (const w of fronts) {
      const rx = x - w.o[0], rz = z - w.o[1], u = Math.max(0, Math.min(w.W, rx * w.d[0] + rz * w.d[1])), d = Math.hypot(x - w.o[0] - w.d[0] * u, z - w.o[1] - w.d[1] * u) + w.rd * 0.25;
      if (d < bd) { bd = d; best = { w, u }; }
    }
    if (!best) continue;
    const w = best.w, sw = Math.min(w.W - 0.3, 1.3 + name.length * 0.24); if (sw < 1.6) continue;
    const used = w.used ||= []; let u = Math.max(sw / 2 + 0.1, Math.min(w.W - sw / 2 - 0.1, best.u)), ok = false;
    for (const d of [0, 1.5, -1.5, 3, -3, 5, -5, 7, -7]) { const q = u + d; if (q - sw / 2 < 0 || q + sw / 2 > w.W || used.some(([a, b]) => q - sw / 2 < b + 0.3 && q + sw / 2 > a - 0.3)) continue; u = q; ok = true; break; }
    if (!ok) continue;
    used.push([u - sw / 2, u + sw / 2]); w.shop = true; signs.push({ w, u, sw, name, kind });
  }
  return signs;
}
const SIGN = [['#16324f', '#fff'], ['#f4f1ea', '#1b1b1b'], ['#7a1420', '#fff'], ['#1d1d1f', '#f2e6c9'], ['#0f5a43', '#fff'], ['#ffffff', '#b3121d'], ['#2b2b2b', '#fff'], ['#e9e2d0', '#4a2d17'], ['#e6b422', '#1d1d1d'], ['#3a4650', '#fff']];
export function buildSigns({ add, Buf, signs }) {
  if (!signs.length) return;
  const cols = 3, rh = 80, rows = Math.ceil(signs.length / cols), c = document.createElement('canvas'); c.width = 2048; c.height = Math.min(4096, rows * rh); const g = c.getContext('2d'), cw = c.width / cols, buf = new Buf(), side = new Buf();
  signs.forEach((q, i) => {
    const X = (i % cols) * cw, Y = Math.floor(i / cols) * rh; if (Y + rh > c.height) return; let h = 0; for (const ch of q.name) h = h * 31 + ch.charCodeAt(0) >>> 0;
    const [bg, fg] = SIGN[h % SIGN.length], aspect = q.sw / (q.w.fh * 0.17), w = Math.min(cw, rh * aspect); q.w.fh ||= 3.3;
    g.fillStyle = bg; g.fillRect(X, Y, cw, rh); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const f = ['600 %px "Helvetica Neue", Arial', '700 %px Georgia', '700 %px "Avenir Next", Arial', '500 %px Futura, Arial'][(h >>> 4) % 4]; let fs = 50; g.font = f.replace('%', fs); const tw = g.measureText(q.name).width; if (tw > w * 0.9) { fs = Math.max(16, fs * w * 0.9 / tw); g.font = f.replace('%', fs); }
    g.fillText(q.name, X + w / 2, Y + rh / 2 + 2);
    const W = q.w, y1 = W.fh * 0.955, y0 = W.fh * 0.785, o = 0.09, p = u => [W.o[0] + W.d[0] * u + W.n[0] * o, W.o[1] + W.d[1] * u + W.n[2] * o], a = p(q.u - q.sw / 2), b = p(q.u + q.sw / 2);
    const u0 = X / c.width, u1 = (X + w) / c.width, v1 = 1 - Y / c.height, v0 = 1 - (Y + rh) / c.height;
    buf.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], W.n, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    // Ausleger-Schild quer zur Wand, von weitem lesbar
    if (h % 3 === 0 && q.name.length < 16) { const e0 = [a[0], a[1]], e1 = [a[0] + W.n[0] * 0.95, a[1] + W.n[2] * 0.95], hh = 0.95 * rh / w; for (const [r, t, uu] of [[e0, e1, [u0, u1]], [e1, e0, [u0, u1]]]) side.quad([r[0], y1 + 0.35, r[1]], [t[0], y1 + 0.35, t[1]], [t[0], y1 + 0.35 + hh, t[1]], [r[0], y1 + 0.35 + hh, r[1]], [W.d[0], 0, W.d[1]], [[uu[0], v0], [uu[1], v0], [uu[1], v1], [uu[0], v1]]); }
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.22 });
  add(buf.mesh(m)); if (side.p.length) add(side.mesh(m));
}

function instanced(add, geo, mat, list, shadow = true) { if (!list.length) return; const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((M, i) => m.setMatrixAt(i, M)); m.castShadow = shadow; m.receiveShadow = true; add(m); }
export function buildFurniture({ add, route, data, H, poi, signs, clear, freeRanges, R }) {
  const at = (x, z, yaw, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, 0.12, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(s, s, s)), P = {};
  const box = (w, h, d, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.translate(x, y, z); return g; }, cyl = (a, b, h, x, y, z, n = 10) => { const g = new THREE.CylinderGeometry(a, b, h, n); g.translate(x, y, z); return g; };
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a5f3a, roughness: 0.75 }), steel = new THREE.MeshStandardMaterial({ color: 0x3c4246, metalness: 0.7, roughness: 0.4 });
  const bench = [], tables = [], shades = [];
  for (const [x, z] of poi.benches || []) { const pr = route.project(x, z); if (pr.d < H + 0.9) continue; route.at(pr.s, 0, P); bench.push(at(x, z, Math.atan2(P.x - x, P.z - z))); }
  instanced(add, mergeGeometries([0, 1, 2].map(i => box(1.8, 0.035, 0.12, 0, 0.45, -0.15 + i * 0.14)).concat([0, 1].map(i => box(1.8, 0.12, 0.03, 0, 0.64 + i * 0.16, -0.27, -0.15)))), wood, bench);
  instanced(add, mergeGeometries([-0.7, 0.7].flatMap(x => [box(0.05, 0.45, 0.42, x, 0.22, 0), box(0.05, 0.5, 0.05, x, 0.65, -0.24, -0.15)])), steel, bench);
  for (const q of signs) if (/cafe|restaurant|ice_cream|bar|pub|bakery/.test(q.kind)) {
    const n = Math.min(4, Math.max(2, Math.floor(q.sw / 1.6)));
    for (let i = 0; i < n; i++) { const u = q.u + (i - (n - 1) / 2) * 2.3, x = q.w.o[0] + q.w.d[0] * u + q.w.n[0] * 1.7, z = q.w.o[1] + q.w.d[1] * u + q.w.n[2] * 1.7; if (route.near(x, z) < H + 0.9) continue; tables.push(at(x, z, R() * 3)); if (i % 2 === 0) shades.push(at(x, z, R() * 3)); }
  }
  const chair = a => { const c = [box(0.42, 0.03, 0.42, 0, 0.45, 0), box(0.42, 0.4, 0.03, 0, 0.7, 0.21), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => box(0.03, 0.45, 0.03, x * 0.19, 0.22, z * 0.19))]; const g = mergeGeometries(c); g.translate(0, 0, 0.68); g.rotateY(a); return g; };
  instanced(add, mergeGeometries([cyl(0.36, 0.36, 0.03, 0, 0.73, 0, 18), cyl(0.03, 0.03, 0.72, 0, 0.36, 0), cyl(0.22, 0.24, 0.03, 0, 0.02, 0, 14), chair(0), chair(2.1), chair(4.2)]), steel, tables);
  const sun = new THREE.ConeGeometry(1.45, 0.5, 8, 1, true); sun.translate(0, 2.55, 0);
  instanced(add, sun, new THREE.MeshStandardMaterial({ color: 0xb8262b, roughness: 0.85, side: THREE.DoubleSide }), shades.filter((_, i) => i % 2)); instanced(add, sun, new THREE.MeshStandardMaterial({ color: 0xece4d2, roughness: 0.85, side: THREE.DoubleSide }), shades.filter((_, i) => !(i % 2)));
  instanced(add, cyl(0.025, 0.025, 2.7, 0, 1.35, 0), steel, shades);
}
