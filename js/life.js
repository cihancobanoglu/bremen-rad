// Leben in der Stadt: Passanten auf den Gehwegen, Strassenbahn, abgestellte Raeder, Geraeuschkulisse
import * as THREE from '../lib/three.module.min.js';
import * as A from './actors.js';
import { ROAD_HALF as H } from './world.js';

function tramTexture(kind) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), F = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
  F(0, 0, 1024, 512, '#f1f1ee'); F(0, 330, 1024, 182, '#c4161c'); F(0, 455, 1024, 57, '#3a3d40'); F(0, 0, 1024, 44, '#d9dbdb'); F(0, 326, 1024, 6, '#8f1015');
  const glass = (x, y, w, h) => { const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, '#5d6f7a'); q.addColorStop(0.5, '#27323a'); q.addColorStop(1, '#161c21'); g.fillStyle = '#15191c'; g.fillRect(x - 5, y - 5, w + 10, h + 10); g.fillStyle = q; g.fillRect(x, y, w, h); for (let i = 0; i < w / 60; i++) { g.fillStyle = `hsla(${Math.random() * 360},25%,45%,0.55)`; const px = x + 20 + Math.random() * (w - 40); g.beginPath(); g.arc(px, y + h * 0.55, 13, 0, 7); g.fill(); g.fillRect(px - 18, y + h * 0.62, 36, h * 0.38); } };
  if (kind === 'side') { glass(30, 70, 330, 220); glass(664, 70, 330, 220); for (const x of [400, 516]) glass(x, 62, 106, 380); F(395, 445, 232, 8, '#e8c43a'); }
  else { glass(70, 95, 884, 260); F(230, 12, 564, 66, '#0d0d0d'); g.fillStyle = '#ffb521'; g.font = 'bold 52px Arial'; g.textAlign = 'center'; g.fillText(kind === 'front' ? '3  Gröpelingen' : '3', 512, 63); for (const x of [90, 820]) F(x, 385, 114, 46, kind === 'front' ? '#fffbe6' : '#7a0000'); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function makeTram() {
  const M = t => new THREE.MeshStandardMaterial({ map: t, roughness: 0.25, metalness: 0.1 }), side = M(tramTexture('side')), front = M(tramTexture('front')), back = M(tramTexture('back')), roof = new THREE.MeshStandardMaterial({ color: 0xb9bcbe, roughness: 0.6 }), dark = new THREE.MeshStandardMaterial({ color: 0x25282a, roughness: 0.9 });
  const cars = []; const L = 7;
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(2.65, 3.05, L), [side, side, roof, dark, i === 4 ? back : dark, i === 0 ? front : dark]); b.position.y = 1.85;
    if (i === 0 || i === 4) { const p = b.geometry.attributes.position, e = i ? 1 : -1; for (let k = 0; k < p.count; k++) if (Math.sign(p.getZ(k)) === e && p.getY(k) > 0) { p.setZ(k, p.getZ(k) - e * 0.55); p.setX(k, p.getX(k) * 0.94); } b.geometry.computeVertexNormals(); }
    b.castShadow = true; g.add(b);
    const eq = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.35, L * 0.6), roof); eq.position.y = 3.55; eq.castShadow = true; g.add(eq);
    if (i < 4) { const j = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.8, 0.7), dark); j.position.set(0, 1.85, L / 2 + 0.25); g.add(j); }
    cars.push(g);
  }
  return { cars, L: L + 0.45 };
}

export function createLife(group, world, level, R, small) {
  const route = world.route, len = route.len, P = {}, step = route.step, walkers = [];
  const inPark = s => world.parkRanges.some(([a, b]) => s >= a && s < b), free = s => world.freeRanges.some(([a, b]) => s >= a && s < b) && !inPark(s);
  const width = (s, k) => world.walk[k][Math.min(route.N, Math.max(0, Math.floor(s / step)))];
  const N = small ? 6 : 14;
  for (let i = 0; i < N; i++) { const obj = A.person(R); group.add(obj); walkers.push({ obj, s: -999, l: 0, dir: 1, v: 1.2, ph: R() * 9 }); }
  function spawn(w, ps, first) {
    for (let k = 0; k < 6; k++) {
      const s = ps + (first ? 8 + R() * 110 : 70 + R() * 55), sd = R() < 0.5 ? -1 : 1; if (s > len - 5 || s < 2) continue;
      const lim = width(s, sd > 0 ? 1 : 0); if (inPark(s) || lim < H + 1.8) continue;
      w.s = s; w.sd = sd; w.off = free(s) ? H + 1.1 + R() * Math.max(0.3, lim - H - 2) : H + 2.6 + R() * Math.max(0, lim - H - 3.3); if (free(s) && sd === tram.side) w.off = Math.max(w.off, Math.min(lim - 0.6, 5.2));
      w.dir = R() < 0.5 ? 1 : -1; w.v = 1 + R() * 0.55; w.obj.visible = true; return;
    }
    w.s = -999; w.obj.visible = false; w.retry = 1 + R();
  }
  // Strassenbahn auf dem echten Nachbargleis
  const tram = { side: 0, path: null, s: 0, on: false, wait: 3 };
  if (world.tramPath) { tram.path = world.tramPath; tram.side = Math.sign(tram.path[0][1]); const t = makeTram(); tram.cars = t.cars; tram.L = t.L; t.cars.forEach(c => { c.visible = false; group.add(c); }); }
  const lat = s => { const p = tram.path; if (s <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (s < p[i][0]) { const k = (s - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k; } return p[p.length - 1][1]; };
  let first = true;
  return {
    // naechste Bahn: Abstand entlang der Strecke (vorn .. hinten) und seitliche Lage
    tramAt(s) { return tram.on && s > tram.s - 38 && s < tram.s + 5 * tram.L + 4; },
    update(dt, t, player, sound, hooks = {}) {
      for (const w of walkers) {
        const d = w.s - player.s;
        if (w.s < 0 || d < -14 || d > 140) { if (w.retry > 0 && !first) { w.retry -= dt; continue; } spawn(w, player.s, first); if (w.s < 0) continue; }
        w.s += w.dir * w.v * dt; const lim = width(w.s, w.sd > 0 ? 1 : 0); if (lim < H + 1.2) { w.dir *= -1; w.s += w.dir * w.v * dt * 3; }
        const off = Math.min(w.off, Math.max(H + 0.8, lim - 0.5)); w.cur = w.cur === undefined || Math.abs(w.cur - off) > 3 ? off : w.cur + (off - w.cur) * Math.min(1, dt * 2);
        route.at(w.s, w.sd * w.cur, P); w.obj.position.set(P.x, free(w.s) ? 0.115 : 0.19, P.z); w.obj.rotation.y = P.yaw + (w.dir > 0 ? 0 : Math.PI);
        if (d < 70) w.obj.userData.anim(t + w.ph, w.v / 1.25);
      }
      first = false;
      if (tram.path) {
        const a = tram.path[0][0], b = tram.path[tram.path.length - 1][0];
        if (!tram.on) { tram.wait -= dt; if (tram.wait <= 0 && !hooks.busy && player.s > a - 90 && player.s < b - 60) { tram.on = true; tram.s = Math.min(b, player.s + 170); tram.rung = false; } }
        if (tram.on) {
          tram.s -= 6.5 * dt; const d = tram.s - player.s;
          tram.cars.forEach((c, i) => { const s = tram.s + i * tram.L; c.visible = s > a - 40 && s < b && s > 0 && s < len; if (!c.visible) return; const l = lat(s), q = route.at(s, l, P), x = q.x, z = q.z, e = route.at(s - 3, lat(s - 3), {}); c.position.set(x, 0.12, z); c.rotation.y = Math.atan2(-(e.x - x), -(e.z - z)); });
          if (!tram.rung && d < 75) { tram.rung = true; sound.tramBell(); hooks.warn?.(); }
          if (d < 3.6 && d > -(5 * tram.L - 3) && player.l < lat(player.s) + 1.3 + (hooks.half || 0.4)) hooks.crash?.();
          sound.tramHum(Math.max(0, 1 - Math.abs(d + 14) / 60));
          if (d < -90 || tram.s < a - 80) { tram.on = false; tram.wait = 14; tram.cars.forEach(c => c.visible = false); sound.tramHum(0); }
        }
      }
      const s = player.s; sound.ambience(dt, inPark(s) ? 'park' : free(s) ? 'plaza' : 'street', world.churchS && Math.abs(s - world.churchS) < 260 ? 1 : 0);
    },
  };
}

// Raeder an den echten Fahrradstaendern
export function parkedBikes(add, world, R, small) {
  const parts = A.bikeParts(); if (!parts) return; const list = [], route = world.route, P = {};
  for (const [x, z, n] of world.poi.bikes || []) {
    const pr = route.project(x, z); if (pr.d < H + 1.4) continue; route.at(pr.s, 0, P); const count = Math.min(small ? 3 : 6, n);
    for (let i = 0; i < count; i++) if (R() < 0.8) { const o = (i - count / 2) * 0.62; if (route.near(x + P.tx * o, z + P.tz * o) < H + 1.2) continue; list.push([x + P.tx * o, z + P.tz * o, P.yaw + (R() - 0.5) * 0.25]); }
  }
  if (!list.length) return;
  const bins = new Map(); for (const q of list) { const k = Math.floor(q[0] / 150) + ',' + Math.floor(q[1] / 150); if (!bins.has(k)) bins.set(k, []); bins.get(k).push(q); }
  const M = new THREE.Matrix4(), T = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(1, 1, 1);
  for (const l of bins.values()) for (const p of parts) { const m = new THREE.InstancedMesh(p.geometry, p.material, l.length); m.userData.shared = true; l.forEach(([x, z, y], i) => { M.compose(T.set(x, 0.16, z), Q.setFromEuler(E.set(0, y, 0.05)), S).multiply(p.matrix); m.setMatrixAt(i, M); }); m.receiveShadow = true; add(m); }
}
