// Baut die 3D-Welt aus den echten OpenStreetMap-Daten (data/levelN.json)
import * as THREE from '../lib/three.module.min.js';
import * as T from './textures.js';
import { RGBELoader } from '../lib/addons/loaders/RGBELoader.js';
import { abortError, loadBatch, withTimeout } from './loading.js';
import { facadeMaterials, WallBuf, wallsOf, emitWall, ROW } from './facades.js';
import { assignShops, buildFurniture, buildGreen, buildSigns, buildStreet, clearance } from './street.js';

export const ROAD_HALF = 3.5;      // halbe Fahrbahnbreite der Spielstrecke

const WIDTH = {
  motorway: 12, trunk: 12, trunk_link: 6, primary: 10, primary_link: 6, secondary: 9, secondary_link: 6,
  tertiary: 7.5, unclassified: 6.5, residential: 6, living_street: 5.5, service: 3.6, track: 3,
  cycleway: 2.4, pedestrian: 4.5, footway: 1.8, path: 1.6,
};
const PAVED_LIGHT = new Set(['cycleway', 'pedestrian', 'footway', 'path', 'living_street']);

function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// ---------------- Route ----------------
export function makeRoute(flat) {
  const pts = [];
  for (let i = 0; i < flat.length; i += 2) {
    const v = new THREE.Vector3(flat[i], 0, flat[i + 1]);
    if (!pts.length || pts[pts.length - 1].distanceTo(v) > 1.5) pts.push(v);
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  // Sample every segment, including the short turns on park paths.
  curve.arcLengthDivisions = Math.max(200, pts.length * 12);
  const len = curve.getLength();
  const N = Math.ceil(len / 2);
  const sp = curve.getSpacedPoints(N);
  const step = len / N;
  const xs = new Float32Array(N + 1), zs = new Float32Array(N + 1), tx = new Float32Array(N + 1), tz = new Float32Array(N + 1);
  for (let i = 0; i <= N; i++) { xs[i] = sp[i].x; zs[i] = sp[i].z; }
  for (let i = 0; i <= N; i++) {
    const a = Math.max(0, i - 2), b = Math.min(N, i + 2);
    const dx = xs[b] - xs[a], dz = zs[b] - zs[a], L = Math.hypot(dx, dz) || 1;
    tx[i] = dx / L; tz[i] = dz / L;
  }
  const route = {
    len, N, step, xs, zs, tx, tz,
    // Position auf der Strecke: s = Meter ab Start, l = Meter nach rechts
    at(s, l = 0, out = {}) {
      const f = Math.min(Math.max(s / step, 0), N - 0.001), i = Math.floor(f), k = f - i;
      const x = xs[i] + (xs[i + 1] - xs[i]) * k, z = zs[i] + (zs[i + 1] - zs[i]) * k;
      let ax = tx[i] + (tx[i + 1] - tx[i]) * k, az = tz[i] + (tz[i + 1] - tz[i]) * k;
      const L = Math.hypot(ax, az) || 1; ax /= L; az /= L;
      out.x = x - az * l; out.z = z + ax * l; out.tx = ax; out.tz = az;
      out.yaw = Math.atan2(-ax, -az);
      return out;
    },
    project(x, z) {
      let best = 0, bd = 1e18;
      for (let i = 0; i <= N; i++) { const d = (xs[i] - x) ** 2 + (zs[i] - z) ** 2; if (d < bd) { bd = d; best = i; } }
      const l = -(x - xs[best]) * tz[best] + (z - zs[best]) * tx[best];
      return { s: best * step, l, d: Math.sqrt(bd) };
    },
  };
  // schnelle Entfernung zur Streckenmitte (Raster)
  const C = 24, cells = new Map();
  for (let i = 0; i <= N; i++) { const k = Math.floor(xs[i] / C) + ',' + Math.floor(zs[i] / C); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); }
  route.near = (x, z) => {
    let bd = 1e18; const cx = Math.floor(x / C), cz = Math.floor(z / C);
    for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) for (const i of cells.get(a + ',' + b) || []) { const d = (xs[i] - x) ** 2 + (zs[i] - z) ** 2; if (d < bd) bd = d; }
    return bd < 1e17 ? Math.sqrt(bd) : 999;
  };
  return route;
}

// ---------------- Geometrie-Helfer ----------------
class Buf {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; }
  quad(a, b, c, d, n, uvs, col) { // a,b,c,d = [x,y,z]; Dreiecke a-b-c, a-c-d
    for (const [v, t] of [[a, 0], [b, 1], [c, 2], [a, 0], [c, 2], [d, 3]]) {
      this.p.push(v[0], v[1], v[2]); this.n.push(n[0], n[1], n[2]);
      this.uv.push(uvs[t][0], uvs[t][1]);
      if (col) this.c.push(col.r, col.g, col.b);
    }
  }
  tri(a, b, c, n, col, uvScale = 0.1) {
    for (const v of [a, b, c]) {
      this.p.push(v[0], v[1], v[2]); this.n.push(n[0], n[1], n[2]); this.uv.push(v[0] * uvScale, v[2] * uvScale);
      if (col) this.c.push(col.r, col.g, col.b);
    }
  }
  mesh(mat, shadows = [false, true]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    const m = new THREE.Mesh(g, mat); m.castShadow = shadows[0]; m.receiveShadow = shadows[1];
    return m;
  }
}
const UP = [0, 1, 0];

function ribbon(buf, flat, width, y) {
  const n = flat.length / 2, h = width / 2;
  let px, pz, plx, plz, prx, prz, acc = 0;
  for (let i = 0; i < n; i++) {
    const x = flat[2 * i], z = flat[2 * i + 1];
    const ax = flat[2 * Math.max(0, i - 1)], az = flat[2 * Math.max(0, i - 1) + 1];
    const bx = flat[2 * Math.min(n - 1, i + 1)], bz = flat[2 * Math.min(n - 1, i + 1) + 1];
    let dx = bx - ax, dz = bz - az; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    const lx = x + dz * h, lz = z - dx * h, rx = x - dz * h, rz = z + dx * h;
    if (i > 0) {
      const d = Math.hypot(x - px, z - pz), v0 = acc / 6, v1 = (acc + d) / 6; acc += d;
      buf.quad([plx, y, plz], [prx, y, prz], [rx, y, rz], [lx, y, lz], UP, [[0, v0], [width / 6, v0], [width / 6, v1], [0, v1]]);
    }
    px = x; pz = z; plx = lx; plz = lz; prx = rx; prz = rz;
  }
}

// LoD2-Dreiecke kommen als (x, Hoehe, z), schon nach aussen gedreht (tools/lod2_buildings.py)
function triNormal(a, b, c) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}
function lod2Roof(buf, r, col) {
  for (let i = 0; i < r.length; i += 9) {
    let a = [r[i], r[i + 1], r[i + 2]], b = [r[i + 3], r[i + 4], r[i + 5]], c = [r[i + 6], r[i + 7], r[i + 8]];
    let n = triNormal(a, b, c);
    if (n[1] < 0) { [b, c] = [c, b]; n = n.map(v => -v); }   // Dachflaechen zeigen immer nach oben
    buf.tri(a, b, c, n, col, 0.15);
  }
}

function polygon(buf, flat, y, col, uvScale) {
  const contour = [];
  for (let i = 0; i < flat.length; i += 2) contour.push(new THREE.Vector2(flat[i], flat[i + 1]));
  if (contour.length > 2 && contour[0].equals(contour[contour.length - 1])) contour.pop();
  if (contour.length < 3) return;
  let tris;
  try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch (e) { return; }
  for (const t of tris) {
    const [a, b, c] = t.map(i => [contour[i].x, y, contour[i].y]);
    buf.tri(a, b, c, UP, col, uvScale);
  }
}

// ---------------- Welt ----------------
export async function buildWorld(scene, renderer, level, data, { signal, onProgress = () => {} } = {}) {
  const R = rng(level.seed);
  const route = makeRoute(data.route);
  const world = { route, data, group: new THREE.Group(), extra: [], landmarks: [], details: [], disposed: false };
  const controller = new AbortController(), cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  if (signal?.aborted) cancel();
  world.dispose = () => {
    world.disposed = true; controller.abort(); signal?.removeEventListener('abort', cancel);
    scene.remove(world.group, ...world.extra);
    scene.background = null; scene.environment = null; if (world.hdr) world.hdr.dispose();
    world.sun?.shadow.dispose(); world.facades?.dispose();
    world.group.traverse(o => { if (o.userData.shared) return; if (o.geometry) o.geometry.dispose(); if (o.material) for (const m of [].concat(o.material)) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); } });
  };
  const loader = new THREE.TextureLoader(), ORTHO = data.ortho && data.ortho.length ? data.ortho : null;
  scene.add(world.group);
  const add = o => (world.group.add(o), o);
  const loadTexture = async (url, textureLoader = loader) => {
    try {
      const tx = await withTimeout(textureLoader.loadAsync(url), { signal: controller.signal, onLate: t => t.dispose() });
      if (world.disposed) { tx.dispose(); throw abortError(); }
      return tx;
    } catch (e) { if (e.name === 'AbortError') throw e; console.warn('Texture unavailable:', url, e); return null; }
  };
  try {

  // --- Himmel: echtes HDRI-Foto (Poly Haven, CC0) als Hintergrund UND Lichtquelle ---
  onProgress('sky', 0, 1);
  const hdr = await loadTexture('assets/sky/sky_4k.hdr', new RGBELoader());
  if (hdr) hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = hdr || new THREE.Color(0xc4d2e0); scene.environment = hdr; scene.backgroundIntensity = 0.85;
  onProgress('sky', 1, 1);
  world.hdr = hdr;
  const sunDir = new THREE.Vector3(0.45, 0.62, 0.64).normalize();
  if (hdr) { // Sonnenrichtung = hellster Punkt im Himmelsfoto
    const d = hdr.image.data, W = hdr.image.width, H = hdr.image.height; let best = -1, bi = 0;
    for (let k = 0; k < d.length; k += 28) { const v = d[k] + d[k + 1]; if (v > best) { best = v; bi = k / 4; } }
    const u = (bi % W + 0.5) / W, v = 1 - (Math.floor(bi / W) + 0.5) / H, phi = (u - 0.5) * 2 * Math.PI, th = (v - 0.5) * Math.PI;
    if (th > 0.15) sunDir.set(Math.cos(th) * Math.cos(phi), Math.sin(th), Math.cos(th) * Math.sin(phi));
  }
  scene.fog = new THREE.Fog(0xc4d2e0, 180, 1900);
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x6b6a5a, hdr ? 0.18 : 0.8); scene.add(hemi); world.extra.push(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -110; sc.right = 110; sc.top = 110; sc.bottom = -110; sc.near = 10; sc.far = 600;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target); world.extra.push(sun, sun.target); world.sun = sun; world.sunDir = sunDir;

  // --- Boden, Gruen, Wasser ---
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshStandardMaterial({ map: T.groundTexture(), roughness: 1 }));
  ground.position.y = -2; ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; add(ground);

  const asphalt = new THREE.MeshStandardMaterial({ map: T.asphaltTexture(), roughness: 0.95, side: THREE.DoubleSide });
  const paving = new THREE.MeshStandardMaterial({ map: T.pavingTexture(), roughness: 0.95, side: THREE.DoubleSide });
  const tileMats = new Map();
  if (ORTHO) {
    // Echte Luftbilder (DOP20, GeoInformation Bremen) als Boden
    await loadBatch(ORTHO, async t => {
      const tx = await loadTexture(t.f); if (!tx) return;
      tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 16;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(t.s, t.s), new THREE.MeshStandardMaterial({ map: tx, roughness: 1, color: 0xa4a4a4 }));
      m.rotation.x = -Math.PI / 2; m.position.set(t.x + t.s / 2, 0.02, t.z + t.s / 2); m.receiveShadow = true; add(m);
      tileMats.set(Math.floor(t.x / t.s) + ',' + Math.floor(t.z / t.s), { t, tx, buf: new Buf() });
    }, { signal: controller.signal, onProgress: (done, total) => onProgress('ground', done, total) });
    // scharfer Streifen (10 cm/Pixel) direkt an der Strecke
    for (const t of data.orthoHi || []) world.details.push({ s: route.project(t.x + t.s / 2, t.z + t.s / 2).s, load: async () => {
      const tx = await loadTexture(t.f); if (!tx) return;
      tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 16;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(t.s, t.s), new THREE.MeshStandardMaterial({ map: tx, roughness: 1, color: 0xa4a4a4, polygonOffset: true, polygonOffsetFactor: -1 }));
      m.rotation.x = -Math.PI / 2; m.position.set(t.x + t.s / 2, 0.04, t.z + t.s / 2); m.receiveShadow = true; add(m);
    } });
  } else {
    const gb = new Buf(); for (const g of data.green) polygon(gb, g, 0.03, null, 0.12);
    add(gb.mesh(new THREE.MeshStandardMaterial({ map: T.grassTexture(), roughness: 1, side: THREE.DoubleSide })));
    const rb = new Buf(), pb = new Buf();
    for (const r of data.roads) {
      const w = WIDTH[r.k]; if (!w) continue;
      const light = PAVED_LIGHT.has(r.k);
      ribbon(light ? pb : rb, r.p, r.l > 2 ? Math.max(w, r.l * 3.2) : w, light ? 0.07 : 0.09);
    }
    add(rb.mesh(asphalt)); add(pb.mesh(paving));
    const tb = new Buf(); for (const t of data.tram) { ribbon(tb, t, 0.12, 0.115); }
    add(tb.mesh(new THREE.MeshStandardMaterial({ color: 0x8a8d90, metalness: 0.9, roughness: 0.35, side: THREE.DoubleSide })));
  }
  const wb = new Buf(); for (const w of data.water) polygon(wb, w, 0.05, null, 0.02);
  add(wb.mesh(new THREE.MeshStandardMaterial({ color: 0x35607a, roughness: 0.12, metalness: 0.75, envMapIntensity: 1.3, side: THREE.DoubleSide, transparent: !!ORTHO, opacity: ORTHO ? 0.6 : 1 })));

  // --- Spielstrecke (Fahrbahn + Gehwege) ---
  const P = {};
  function strip(buf, l0, l1, y, vTile, s0 = 0, s1 = route.len, uRange = [0, 1]) {
    const i0 = Math.floor(s0 / route.step), i1 = Math.ceil(s1 / route.step);
    for (let i = i0; i < i1; i++) {
      const a0 = route.at(i * route.step, l0, {}), a1 = route.at(i * route.step, l1, {});
      const b0 = route.at((i + 1) * route.step, l0, {}), b1 = route.at((i + 1) * route.step, l1, {});
      const v0 = i * route.step / vTile, v1 = (i + 1) * route.step / vTile;
      buf.quad([a0.x, y, a0.z], [a1.x, y, a1.z], [b1.x, y, b1.z], [b0.x, y, b0.z], UP, [[uRange[0], v0], [uRange[1], v0], [uRange[1], v1], [uRange[0], v1]]);
    }
  }
  // Asphalt: fotogescannte PBR-Textur (Poly Haven, CC0) + Markierungen darueber
  const lt = (f, srgb) => { const t = loader.load(f); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };
  // Fussgaengerzonen (aus levels.js: carFree) bekommen Pflaster statt Asphalt und keine Fahrbahnmarkierung
  const fr = [], st = data.streets;
  st.forEach(([s0, n], i) => { if ((level.carFree || []).includes(n)) fr.push([s0, i + 1 < st.length ? st[i + 1][0] : route.len]); });
  world.freeRanges = fr;
  const park = []; st.forEach(([s0, n], i) => { if ((level.park || []).includes(n)) park.push([s0, i + 1 < st.length ? st[i + 1][0] : route.len]); });
  world.parkRanges = park; const inPark = s => park.some(([a, b]) => s >= a && s < b);
  const drive = []; { let c = 0; for (const [a, b] of fr) { if (a > c) drive.push([c, a]); c = Math.max(c, b); } if (c < route.len) drive.push([c, route.len]); }
  const nv = v => new THREE.Vector2(v, v);
  const plaza = fr.filter(([a, b]) => !inPark((a + b) / 2));
  if (plaza.length) { const pv = new Buf(); for (const [a, b] of plaza) strip(pv, -ROAD_HALF, ROAD_HALF, 0.115, 1.6, a, b, [-ROAD_HALF / 1.6, ROAD_HALF / 1.6]); add(pv.mesh(new THREE.MeshStandardMaterial({ map: lt('assets/tex/slabs_diff.jpg', true), normalMap: lt('assets/tex/slabs_nor.jpg'), normalScale: nv(0.7), roughness: 0.88, color: 0xe2ddd6, side: THREE.DoubleSide }))); }
  // Parkwege: heller, sandiger Belag
  if (park.length) { const pw = new Buf(); for (const [a, b] of park) strip(pw, -ROAD_HALF, ROAD_HALF, 0.11, 2.4, a, b, [0, 7 / 2.4]); add(pw.mesh(new THREE.MeshStandardMaterial({ map: lt('assets/tex/plaster_diff.jpg', true), normalMap: lt('assets/tex/asphalt_nor_gl.jpg'), normalScale: nv(0.12), roughness: 1, color: new THREE.Color(1.2, 0.95, 0.66), side: THREE.DoubleSide }))); }
  const road = new Buf(); for (const [a, b] of drive) strip(road, -ROAD_HALF, ROAD_HALF, 0.11, 3.5, a, b, [0, 2]);
  add(road.mesh(new THREE.MeshStandardMaterial({ map: lt('assets/tex/asphalt_diff.jpg', true), normalMap: lt('assets/tex/asphalt_nor_gl.jpg'), roughnessMap: lt('assets/tex/asphalt_rough.jpg'), color: 0xaaaaaa, normalScale: new THREE.Vector2(0.55, 0.55), side: THREE.DoubleSide })));
  const lines = new Buf(); for (const [a, b] of drive) strip(lines, -ROAD_HALF, ROAD_HALF, 0.118, 9, a, b);
  add(lines.mesh(new THREE.MeshStandardMaterial({ map: T.roadTexture(), transparent: true, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 })));
  if (!ORTHO) {
    const walk = new Buf();
    strip(walk, -ROAD_HALF - 2.6, -ROAD_HALF, 0.2, 3, 0, route.len, [0, 0.9]);
    strip(walk, ROAD_HALF, ROAD_HALF + 2.6, 0.2, 3, 0, route.len, [0, 0.9]);
    add(walk.mesh(paving));
  }
  const kerb = new Buf();
  const kerbed = []; { let c = 0; for (const [a, b] of [...fr].sort((x, y) => x[0] - y[0])) { if (a > c) kerbed.push([c, a]); c = Math.max(c, b); } if (c < route.len) kerbed.push([c, route.len]); }
  for (const [a, b] of kerbed) { strip(kerb, -ROAD_HALF - 0.14, -ROAD_HALF + 0.02, 0.21, 3, a, b); strip(kerb, ROAD_HALF - 0.02, ROAD_HALF + 0.14, 0.21, 3, a, b); }
  // Vertical kerb faces give the pavement a visible edge at rider eye height.
  for (const side of [-1, 1]) {
    const offset = side * (ROAD_HALF - 0.02);
    for (let i = 0; i < route.N; i++) {
      if (!kerbed.some(([a, b]) => i * route.step >= a && i * route.step < b)) continue;
      const a = route.at(i * route.step, offset), b = route.at((i + 1) * route.step, offset);
      kerb.quad([a.x, 0.10, a.z], [a.x, 0.21, a.z], [b.x, 0.21, b.z], [b.x, 0.10, b.z],
        [side * a.tz, 0, -side * a.tx], [[0,0], [0,1], [1,1], [1,0]]);
    }
  }
  if (kerb.p.length) add(kerb.mesh(new THREE.MeshStandardMaterial({ color: 0xb9b7b0, roughness: 0.9, side: THREE.DoubleSide })));
  const zebra = new Buf();
  for (const s of data.crossings) strip(zebra, -ROAD_HALF + 0.2, ROAD_HALF - 0.2, 0.125, 4, s - 2, s + 2, [0, 1]);
  const zt = T.zebraTexture();
  add(zebra.mesh(new THREE.MeshStandardMaterial({ map: zt, transparent: true, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })));

  // Start- und Ziellinie
  const banner = (s, text, bg) => {
    const p = route.at(s, 0, P), g = new THREE.Group();
    const poleM = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.6, roughness: 0.4 });
    for (const l of [-4.2, 4.2]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 6), poleM); m.position.set(l, 3, 0); m.castShadow = true; g.add(m); }
    const b = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 1.5), new THREE.MeshBasicMaterial({ map: T.labelTexture(text, { bg, fg: '#fff', w: 1024, h: 180, font: 'bold 64px Arial' }), side: THREE.DoubleSide }));
    b.position.y = 5.2; g.add(b);
    g.position.set(p.x, 0, p.z); g.rotation.y = p.yaw; add(g);
  };
  banner(14, 'START · ' + level.startName.toUpperCase(), '#c8102e'); banner(route.len - 12, 'ZIEL · ' + level.finishName.toUpperCase(), '#c8102e');

  // --- Gebaeude ---
  const small = matchMedia('(any-pointer: coarse), (max-width: 760px)').matches;
  const fac = facadeMaterials(loader, small); world.facades = fac;
  const metalM = new THREE.MeshStandardMaterial({ map: T.metalFacade(), roughness: 0.55, metalness: 0.3, vertexColors: true });
  const wallBufs = {}, metalBuf = new Buf(), roofs = new Buf();
  const col = new THREE.Color(), rc = new THREE.Color();
  // Bremer Farben: Klinkerrot, Weiss, Sandstein, zarte Putztoene
  const PAL = {
    plaster: [0xffffff, 0xfbf3e2, 0xf1eee8, 0xf6e6c4, 0xe9ddca, 0xdde4e6, 0xf3dfd2, 0xe4e8d8, 0xfaf0d2],
    brick: [0xffffff, 0xf4e2da, 0xe2c6bc, 0xffeadd, 0xd4bdb2], darkbrick: [0xffffff, 0xe6dcd6, 0xffe6da], stone: [0xffffff, 0xf5ead6, 0xe7dfd0],
    office1: [0xffffff, 0xe6e2dc], office2: [0xffffff, 0xdfe8ec], office3: [0xffffff, 0xe8e4de],
  };
  const byName = {}, hash = str => { let h = 7; for (const c of str) h = h * 31 + c.charCodeAt(0) >>> 0; return h; };
  const list = [], fronts = [], nearWalls = [], shopStreets = [];
  st.forEach(([s0, n], i) => { if ((level.shopStreets || []).includes(n)) shopStreets.push([s0, i + 1 < st.length ? st[i + 1][0] : route.len]); });
  // Liegt die Strecke unter/in diesem Grundriss?
  const coversRoute = p => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
    for (let k = 0; k <= route.N; k++) {
      const x = route.xs[k], z = route.zs[k]; if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
      if (c) return true;
    }
    return false;
  };
  for (const b of data.buildings) {
    const p = b.p, n = p.length / 2; if (n < 3) continue;
    let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += p[2 * i]; cz += p[2 * i + 1]; } cx /= n; cz /= n;
    if (b.n) byName[b.n] = { x: cx, z: cz, h: b.h };
    const pr = route.project(cx, cz); if (pr.d < ROAD_HALF + 1) continue;       // Bruecken/Ueberbauten ueber der Strecke weglassen
    if (pr.d < 90 && coversRoute(p)) continue;
    const nm = b.n.toLowerCase(), H1 = hash(b.n || Math.round(cx) + ':' + Math.round(cz)), r = (H1 % 997) / 997, r2 = (H1 >>> 7) % 991 / 991;
    const old = (level.oldTown || []).some(([a, z]) => pr.s >= a && pr.s <= z);
    let kind, st1 = { row: ROW.house, ground: 0, seed: H1 % 512, bay: 3.1, floor: 3.2 };
    if (/kirche|dom$|\bst\. |st\. johann|kapelle|unser lieben frauen/.test(nm)) { kind = /dom$/.test(nm) ? 'stone' : 'brick'; Object.assign(st1, { row: ROW.gothic, ground: 3, bay: 5.2, floor: 11 }); }
    else if (/rathaus|ratskeller|schütting|stadtwaage|börse|gewerbehaus|landherrnamt|glocke/.test(nm)) { kind = /stadtwaage|glocke/.test(nm) ? 'brick' : 'stone'; Object.assign(st1, { row: ROW.old, ground: 3, bay: 3.4, floor: 4.6 }); }
    else if (/speicher|schuppen|kaffee|röster|tabak|kontor|zollamt|werft|feuerwache|halle/.test(nm) || b.t === 'warehouse' || (b.t === 'industrial' && r < 0.7)) { kind = r2 < 0.7 ? 'brick' : 'darkbrick'; Object.assign(st1, { row: ROW.store, ground: 3, bay: 3.8, floor: 3.9 }); }
    else if (['garage', 'garages', 'shed', 'roof', 'hangar', 'service', 'carport', 'hut'].includes(b.t) || b.h < 3.4) { kind = b.t === 'hangar' || b.t === 'industrial' || r < 0.3 ? 'metal' : r < 0.7 ? 'plaster' : 'brick'; Object.assign(st1, { row: -1, ground: 2 }); }
    else if (b.h >= 26 || (['office', 'commercial', 'hotel'].includes(b.t) && r < (old ? 0.3 : 0.75))) { kind = ['office1', 'office2', 'office3'][Math.floor(r2 * 3)]; Object.assign(st1, { row: -1, ground: 2, floor: 3.2, bay: 4 }); }
    else if (old) { kind = r < 0.4 ? 'stone' : r < 0.75 ? 'plaster' : 'brick'; Object.assign(st1, { row: r2 < 0.45 ? ROW.old : r2 < 0.8 ? ROW.altbau : ROW.house, bay: 2.9, floor: 3.5 }); }
    else if (['house', 'detached', 'terrace'].includes(b.t) || (b.t === 'yes' && b.h < 15)) { kind = r < 0.5 ? 'plaster' : r < 0.86 ? 'brick' : 'darkbrick'; Object.assign(st1, { row: level.id === 1 ? ROW.modern : r2 < 0.55 ? ROW.altbau : ROW.house, bay: 2.7, floor: 3.2 }); }
    else { kind = r < 0.42 ? 'plaster' : r < 0.8 ? 'brick' : 'darkbrick'; Object.assign(st1, { row: r2 < (level.id === 1 ? 0.75 : 0.4) ? ROW.modern : ROW.house, bay: 3.8, floor: 3.1 }); }
    if (/bürgerschaft/.test(nm)) { kind = 'office2'; Object.assign(st1, { row: -1, ground: 2 }); }
    if (/brick|klinker/i.test(b.m)) kind = 'brick'; else if (/plaster|stucco/i.test(b.m) && kind !== 'metal') kind = 'plaster';
    const e = { b, cx, cz, pr, kind, st: st1, walls: wallsOf(b), tint: r2 };
    list.push(e);
    if (pr.d < 120) for (const w of e.walls) {
      if (w.base > 2.5 || w.W < 0.4) continue; nearWalls.push(w);
      const mx = w.o[0] + w.d[0] * w.W / 2, mz = w.o[1] + w.d[1] * w.W / 2; w.rd = route.near(mx, mz);
      if (w.rd > 32 || w.W < 2.4 || w.eave < 3) continue;
      const q = route.project(mx, mz), a = route.at(q.s, 0, {}); if ((a.x - mx) * w.n[0] + (a.z - mz) * w.n[2] < w.rd * 0.45) continue;
      w.e = e; w.s = q.s; fronts.push(w);
      if (st1.row >= 0 && st1.ground === 0 && w.rd < 22 && shopStreets.some(([x, y]) => q.s >= x && q.s < y)) w.shop = true;
      if (kind.startsWith('office') && shopStreets.some(([x, y]) => q.s >= x && q.s < y)) w.shop = true;
    }
  }
  const poi = data.poi && !Array.isArray(data.poi) ? data.poi : { shops: [], bikes: [], benches: [] };
  const signs = assignShops(route, fronts, poi.shops || []);
  const clear = clearance(route, nearWalls); world.clear = clear; world.poi = poi;
  for (const { b, cx, cz, kind, st: s1, walls, tint } of list) {
    const pal = PAL[kind] || [0xffffff, 0xdfe8ee, 0xc8d4dc]; col.setHex(pal[Math.floor(tint * 97) % pal.length]);
    if (/^#[0-9a-f]{6}$/i.test(b.c) && kind === 'plaster') col.set(b.c).lerp(rc.setHex(0xffffff), 0.35);
    col.multiplyScalar(0.9 + (tint * 13 % 1) * 0.14);
    if (kind === 'metal') for (const w of walls) for (const t of w.tris) for (const q of t) { metalBuf.p.push(...q); metalBuf.n.push(...w.n); metalBuf.uv.push((q[0] * w.d[0] + q[2] * w.d[1]) / 2, q[1] / 2); metalBuf.c.push(col.r, col.g, col.b); }
    else { const buf = wallBufs[kind] ||= new WallBuf(); for (const w of walls) w.fh = emitWall(buf, w, w.shop && w.base < 1 ? { ...s1, ground: 1 } : s1, col).fh; }
    const tm = ORTHO && tileMats.get(Math.floor(cx / ORTHO[0].s) + ',' + Math.floor(cz / ORTHO[0].s)), rb = tm ? tm.buf : roofs, n0 = rb.p.length / 3;
    if (!tm) rc.setScalar(0.75 + tint * 0.5);
    if (b.lr) lod2Roof(rb, b.lr, tm ? null : rc); else polygon(rb, b.p, b.h, tm ? null : rc, 0.15);
    if (tm) for (let i = n0; i < rb.p.length / 3; i++) { rb.uv[2 * i] = (rb.p[3 * i] - tm.t.x) / tm.t.s; rb.uv[2 * i + 1] = 1 - (rb.p[3 * i + 2] - tm.t.z) / tm.t.s; }
  }
  for (const k in wallBufs) add(wallBufs[k].mesh(fac.mats[k]));
  if (metalBuf.p.length) add(metalBuf.mesh(metalM, [true, true]));
  if (roofs.p.length) add(roofs.mesh(new THREE.MeshStandardMaterial({ map: T.roofTexture(), roughness: 0.95, vertexColors: true, side: THREE.DoubleSide }), [true, true]));
  for (const tm of tileMats.values()) if (tm.buf.p.length) add(tm.buf.mesh(new THREE.MeshStandardMaterial({ map: tm.tx, roughness: 0.9, side: THREE.DoubleSide }), [true, false]));

  // --- Strassenraum ---
  const street = buildStreet({ add, Buf, route, data, level, ROAD_HALF, lt, parkRanges: park, freeRanges: fr, clear });
  world.walk = street.walk; world.tramPath = street.tramPath; world.signs = signs.length;
  { const c = Object.entries(byName).find(([n]) => /Dom$|kirche|Kirche|Unser Lieben Frauen/.test(n) && route.near(byName[n].x, byName[n].z) < 160); world.churchS = c ? route.project(c[1].x, c[1].z).s : 0; }
  buildSigns({ add, Buf, signs });
  buildFurniture({ add, route, data, H: ROAD_HALF, poi, signs, clear, freeRanges: fr, R });
  const green = await buildGreen({ add, route, data, level, loader, R, lt, parkRanges: park, H: ROAD_HALF, clear, small });
  if (controller.signal.aborted) throw abortError();
  world.tick = t => green.tick(t);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), E = new THREE.Euler();

  // --- Laternen entlang der Strecke ---
  const nL = Math.floor(route.len / 45);
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.09, 7, 6), new THREE.MeshStandardMaterial({ color: 0x555b60, metalness: 0.7, roughness: 0.4 }), nL);
  const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.1, 0.9), new THREE.MeshStandardMaterial({ color: 0xdfe3e6, metalness: 0.5, roughness: 0.3 }), nL);
  for (let i = 0; i < nL; i++) {
    const side = i % 2 ? 1 : -1, p = route.at(20 + i * 45, side * (ROAD_HALF + 0.7), P);
    M.compose(V.set(p.x, 3.5, p.z), Q.identity(), S.set(1, 1, 1)); poles.setMatrixAt(i, M);
    const q = route.at(20 + i * 45, side * (ROAD_HALF + 0.25), P);
    Q.setFromEuler(E.set(0, p.yaw + Math.PI / 2, 0)); M.compose(V.set(q.x, 7, q.z), Q, S.set(1, 1, 1)); heads.setMatrixAt(i, M);
  }
  poles.castShadow = true; poles.frustumCulled = heads.frustumCulled = false; add(poles); add(heads);

  // --- Echte Orte: Info-Tafeln mit Foto ---
  const marks = (level.landmarks || []).map(l => ({ ...l, big: true })).concat((data.photos || []).map(p => ({ s: p.s, side: p.side, title: p.title, credit: p.by, photo: p.f })));
  const boardPos = [];
  for (const lm of marks) {
    let s = lm.s ?? (lm.at != null ? lm.at * route.len : null), side = lm.side || 1;
    if (lm.building && byName[lm.building]) { const pr = route.project(byName[lm.building].x, byName[lm.building].z); s = pr.s; side = pr.l < 0 ? -1 : 1; }
    if (s == null) continue;
    s = Math.min(Math.max(s, 40), route.len - 60);
    if (!lm.big && boardPos.some(q => Math.abs(q - s) < 30)) continue;
    boardPos.push(s);
    const p = route.at(s, side * (ROAD_HALF + 4.6), P), g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.6, 0.14), new THREE.MeshStandardMaterial({ color: 0x1d2b3a, roughness: 0.6 }));
    frame.position.y = 3.3; frame.castShadow = true; g.add(frame);
    lm.photo = lm.photo.includes('/') ? lm.photo : 'assets/photos/' + lm.photo;
    const photoMaterial = new THREE.MeshBasicMaterial({ color: 0x5b6975 });
    world.details.push({ s, load: async () => {
      const tex = await loadTexture(lm.photo); if (!tex) return;
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      photoMaterial.map = tex; photoMaterial.color.setHex(0xffffff); photoMaterial.needsUpdate = true;
    } });
    const ph = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.6), photoMaterial);
    ph.position.set(0, 3.65, 0.08); g.add(ph);
    const cap = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.6), new THREE.MeshBasicMaterial({ map: T.labelTexture(lm.title, { bg: '#1d2b3a', fg: '#fff', w: 1024, h: 146, font: 'bold ' + (lm.title.length > 22 ? 44 : lm.title.length > 15 ? 60 : 84) + 'px Arial' }) }));
    cap.position.set(0, 1.95, 0.08); g.add(cap);
    for (const x of [-1.8, 1.8]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.6), frame.material); leg.position.set(x, 0.8, 0); g.add(leg); }
    g.position.set(p.x, 0, p.z); g.rotation.y = p.yaw - side * 0.35;   // dem Fahrer zugewandt
    add(g);
    world.landmarks.push({ ...lm, s, side, shown: false });
  }

  // --- Minimap ---
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i <= route.N; i++) { x0 = Math.min(x0, route.xs[i]); x1 = Math.max(x1, route.xs[i]); z0 = Math.min(z0, route.zs[i]); z1 = Math.max(z1, route.zs[i]); }
  x0 -= 350; x1 += 350; z0 -= 350; z1 += 350;
  const MS = 2048 / Math.max(x1 - x0, z1 - z0);
  const mc = document.createElement('canvas'); mc.width = Math.ceil((x1 - x0) * MS); mc.height = Math.ceil((z1 - z0) * MS);
  const g = mc.getContext('2d');
  const path = (flat, close) => { g.beginPath(); for (let i = 0; i < flat.length; i += 2) g[i ? 'lineTo' : 'moveTo']((flat[i] - x0) * MS, (flat[i + 1] - z0) * MS); if (close) g.closePath(); };
  g.fillStyle = '#e8e4d8'; g.fillRect(0, 0, mc.width, mc.height);
  g.fillStyle = '#bfe0a8'; for (const p of data.green) { path(p, true); g.fill(); }
  g.fillStyle = '#8fc1e8'; for (const p of data.water) { path(p, true); g.fill(); }
  g.fillStyle = '#c9bfb0'; for (const b of data.buildings) { path(b.p, true); g.fill(); }
  g.strokeStyle = '#ffffff'; g.lineCap = 'round';
  for (const r of data.roads) { const w = WIDTH[r.k]; if (!w) continue; g.lineWidth = Math.max(1, w * MS); path(r.p); g.stroke(); }
  g.strokeStyle = '#e2001a'; g.lineWidth = 5; g.beginPath();
  for (let i = 0; i <= route.N; i++) g[i ? 'lineTo' : 'moveTo']((route.xs[i] - x0) * MS, (route.zs[i] - z0) * MS);
  g.stroke();
  world.map = { canvas: mc, x0, z0, scale: MS };
  // Coarse imagery is already present; stream detailed tiles and photos near the rider.
  let active = 0, position = 22;
  const pump = () => {
    if (world.disposed || controller.signal.aborted) return;
    const nearby = world.details.filter(d => !d.started && Math.abs(d.s - position) < 500)
      .sort((a, b) => Math.abs(a.s - position) - Math.abs(b.s - position));
    while (active < 3 && nearby.length) {
      const d = nearby.shift(); d.started = true; active++;
      d.load().catch(e => { if (e.name !== 'AbortError') console.warn('Detail unavailable:', e); })
        .finally(() => { active--; pump(); });
    }
  };
  world.updateDetails = s => { position = s; pump(); };
  if (controller.signal.aborted) throw abortError();
  onProgress('world', 1, 1);
  return world;
  } catch (error) { world.dispose(); throw error; }
}
