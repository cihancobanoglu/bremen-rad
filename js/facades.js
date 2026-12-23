// Fassaden: Foto-Mauerwerk (CC0) + Fenster/Schaufenster/Tueren aus einem Atlas.
// Jede Wand wird in Felder (Fensterachse x Geschoss) geteilt; der Shader waehlt je Feld eine Atlas-Zelle.
import * as THREE from '../lib/three.module.min.js';

const COLS = 8, ROWS = 8;
// Atlas-Zeilen
export const ROW = { house: 0, altbau: 1, shop: 2, ground: 3, modern: 4, old: 5, gothic: 6, store: 7 };

const rnd = (a, b) => a + Math.random() * (b - a);
const pickOf = a => a[Math.floor(Math.random() * a.length)];

function windowAtlas(C) {
  const mk = () => { const c = document.createElement('canvas'); c.width = COLS * C; c.height = ROWS * C; return [c, c.getContext('2d')]; };
  const [col, g] = mk(), [msk, m] = mk();
  m.fillStyle = '#000'; m.fillRect(0, 0, msk.width, msk.height);
  let ox = 0, oy = 0;
  const R = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(ox + x * C, oy + y * C, w * C, h * C); };
  const glassMask = (x, y, w, h, v = 1) => { m.fillStyle = `rgb(${v * 255},0,0)`; m.fillRect(ox + x * C, oy + y * C, w * C, h * C); };
  const solidMask = (x, y, w, h) => { m.fillStyle = '#000'; m.fillRect(ox + x * C, oy + y * C, w * C, h * C); };
  const grad = (x, y, w, h, stops) => { const q = g.createLinearGradient(0, oy + y * C, 0, oy + (y + h) * C); stops.forEach(([t, c]) => q.addColorStop(t, c)); g.fillStyle = q; g.fillRect(ox + x * C, oy + y * C, w * C, h * C); };
  const clip = (x, y, w, h, fn) => { g.save(); g.beginPath(); g.rect(ox + x * C, oy + y * C, w * C, h * C); g.clip(); fn(); g.restore(); };
  // Blick in einen Raum: dunkel, oben Decke, Gardinen/Pflanzen/Lampe
  function room(x, y, w, h, i) {
    grad(x, y, w, h, [[0, '#3d4348'], [0.25, '#23282c'], [1, '#15181b']]);
    clip(x, y, w, h, () => {
      if (i % 3 !== 2) { // Gardinen
        const c = pickOf(['235,232,224', '214,205,190', '226,230,233', '190,176,160']), cw = w * rnd(0.12, 0.3);
        for (const [sx, sw] of i % 3 ? [[x, w]] : [[x, cw], [x + w - cw, cw]]) {
          const n = Math.max(4, Math.round(sw * 60));
          for (let k = 0; k < n; k++) { g.fillStyle = `rgba(${c},${rnd(0.45, 0.8)})`; g.fillRect(ox + (sx + sw * k / n) * C, oy + y * C, sw / n * C + 1, h * C); }
        }
      }
      if (i % 4 === 1) { R(x, y, w, h * rnd(0.2, 0.55), 'rgba(222,216,202,0.9)'); }            // Rollo
      if (i % 4 === 3) { for (let k = 0; k < 9; k++) { g.fillStyle = `rgba(${rnd(40, 80)},${rnd(90, 130)},${rnd(40, 60)},0.95)`; g.beginPath(); g.ellipse(ox + (x + w * rnd(0.1, 0.9)) * C, oy + (y + h * rnd(0.72, 0.95)) * C, C * 0.02, C * 0.035, rnd(0, 3), 0, 7); g.fill(); } }
      if (i === 5) { const q = g.createRadialGradient(ox + (x + w / 2) * C, oy + (y + h * 0.35) * C, 0, ox + (x + w / 2) * C, oy + (y + h * 0.35) * C, w * C); q.addColorStop(0, 'rgba(255,205,130,0.85)'); q.addColorStop(1, 'rgba(255,180,90,0.12)'); g.fillStyle = q; g.fillRect(ox + x * C, oy + y * C, w * C, h * C); }
    });
    glassMask(x, y, w, h);
  }
  // Fenster mit Laibung (Schatten oben/links), Rahmen und Sprossen
  function win(x, y, w, h, i, { frame = '#f3f1ec', v = 1, hbar = 0, t = 0.016, reveal = 0.022 } = {}) {
    R(x - reveal, y - reveal, w + 2 * reveal, h + 2 * reveal, 'rgba(38,32,28,0.88)');
    R(x + w, y, reveal, h, 'rgba(120,112,102,0.75)');
    R(x, y, w, h, frame); solidMask(x - reveal, y - reveal, w + 2 * reveal, h + 2 * reveal);
    room(x + t, y + t, w - 2 * t, h - 2 * t, i);
    for (let k = 1; k <= v; k++) { R(x + w * k / (v + 1) - t * 0.6, y, t * 1.2, h, frame); solidMask(x + w * k / (v + 1) - t * 0.6, y, t * 1.2, h); }
    if (hbar) { R(x, y + h * hbar, w, t, frame); solidMask(x, y + h * hbar, w, t); }
    grad(x, y, w, h * 0.16, [[0, 'rgba(0,0,0,0.5)'], [1, 'rgba(0,0,0,0)']]);
    R(x, y, 0.012, h, 'rgba(0,0,0,0.35)');
  }
  const sill = (x, y, w, c = '#cfcac0') => { R(x - 0.03, y, w + 0.06, 0.022, c); R(x - 0.02, y + 0.022, w + 0.04, 0.02, 'rgba(0,0,0,0.35)'); };
  const at = (row, c, fn) => { ox = c * C; oy = row * C; g.save(); g.beginPath(); g.rect(ox, oy, C, C); g.clip(); fn(c); g.restore(); };

  for (let c = 0; c < COLS; c++) {
    at(ROW.house, c, i => {
      R(0.23, 0.155, 0.54, 0.05, 'rgba(70,34,26,0.55)');                       // Rollschicht als Sturz
      for (let k = 0; k < 14; k++) R(0.23 + k * 0.0386, 0.155, 0.004, 0.05, 'rgba(210,200,190,0.35)');
      win(0.26, 0.21, 0.48, 0.47, i, { v: 1 }); sill(0.26, 0.70, 0.48);
    });
    at(ROW.altbau, c, i => {                                                    // Altbremer Haus: hohe Fenster mit Stuck
      const st = '#ebe6da';
      R(0, 0.95, 1, 0.05, st); R(0, 0.94, 1, 0.012, 'rgba(255,255,255,0.8)'); R(0, 0.0, 1, 0.02, 'rgba(0,0,0,0.3)');
      R(0.24, 0.11, 0.52, 0.72, st); R(0.21, 0.07, 0.58, 0.05, st); R(0.19, 0.055, 0.62, 0.02, '#fbf8f0'); R(0.21, 0.12, 0.58, 0.018, 'rgba(0,0,0,0.32)');
      R(0.24, 0.13, 0.012, 0.7, 'rgba(0,0,0,0.15)');
      win(0.31, 0.17, 0.38, 0.62, i, { v: 1, hbar: 0.3 }); sill(0.27, 0.80, 0.46, '#f0ebdf');
      if (i % 2) { R(0.45, 0.075, 0.1, 0.06, '#f6f2e8'); R(0.45, 0.135, 0.1, 0.01, 'rgba(0,0,0,0.35)'); }   // Schlussstein
    });
    at(ROW.shop, c, i => {                                                      // Schaufenster
      const fr = ['#23272a', '#3a3f42', '#1f3a34', '#4b2c22', '#2a3142', '#d9d6cf', '#23272a', '#5b5750'][i];
      R(0, 0, 1, 1, fr); R(0, 0, 0.035, 1, '#a9a299'); R(0.965, 0, 0.035, 1, '#8d867d');
      const warm = i % 3 !== 1, x = 0.06, y = 0.27, w = 0.88, h = 0.63;
      R(0.035, 0.035, 0.93, 0.19, ['#343a3e', '#7a1f22', '#1f4a3f', '#e8e2d5', '#27364f', '#31302d', '#8b6b2f', '#efece4'][i]);      // Blende fuer das Ladenschild
      R(0.035, 0.225, 0.93, 0.02, 'rgba(0,0,0,0.55)');
      grad(x, y, w, h, warm ? [[0, '#d9bd8b'], [0.2, '#8a6c49'], [0.7, '#4a3a2b'], [1, '#241d17']] : [[0, '#c6d0d4'], [0.25, '#707d84'], [0.75, '#3a4348'], [1, '#1f2529']]);
      clip(x, y, w, h, () => {
        for (let k = 0; k < 4; k++) R(x + w * (0.12 + k * 0.25), y + 0.012, 0.05, 0.012, '#fffbe9');                              // Deckenspots
        R(x, y + h * 0.33, w, 0.008, 'rgba(60,45,30,0.6)'); R(x, y + h * 0.55, w, 0.008, 'rgba(60,45,30,0.6)');
        for (let s = 0; s < 2; s++) for (let q = x + 0.01; q < x + w - 0.02;) { const bw = rnd(0.012, 0.045), bh = rnd(0.05, 0.11); R(q, y + h * (0.33 + s * 0.22) - bh, bw, bh, `hsla(${rnd(10, 50)},${rnd(5, 30)}%,${rnd(22, 58)}%,0.8)`); q += bw + rnd(0.002, 0.014); }
        for (let k = 0; k < 3 + i % 2; k++) {                                                                                       // Auslagen/Schaufensterpuppen
          const px = x + w * (0.12 + k * 0.23) + rnd(-0.02, 0.02), hue = rnd(0, 360);
          if (i % 2) { g.fillStyle = '#e4d6c6'; g.beginPath(); g.arc(ox + px * C, oy + (y + h * 0.36) * C, 0.017 * C, 0, 7); g.fill(); g.fillStyle = `hsl(${hue},16%,${rnd(20, 60)}%)`; g.beginPath(); g.ellipse(ox + px * C, oy + (y + h * 0.56) * C, 0.036 * C, 0.095 * C, 0, 0, 7); g.fill(); R(px - 0.02, y + h * 0.68, 0.015, h * 0.25, '#2f3238'); R(px + 0.006, y + h * 0.68, 0.015, h * 0.25, '#2f3238'); }
          else { R(px - 0.06, y + h * 0.78, 0.13, h * 0.22, '#ded4c2'); for (let b = 0; b < 4; b++) R(px - 0.055 + b * 0.03, y + h * 0.78 - rnd(0.03, 0.09), 0.024, 0.09, `hsl(${rnd(0, 360)},22%,45%)`); }
        }
      });
      glassMask(x, y, w, h, 0.72);
      const door = i % 4 === 0 ? 0.36 : i % 4 === 2 ? 0.62 : 0;                                                                     // Glastuer
      for (const b of door ? [door, door + 0.26] : [0.5]) { R(b - 0.007, y, 0.014, h, fr); solidMask(b - 0.007, y, 0.014, h); }
      if (door) { R(door, y + 0.13, 0.26, 0.012, fr); R(door, y + h, 0.26, 0.1, '#77736b'); R(door + 0.22, y + 0.34, 0.012, 0.13, '#d9dbdc'); solidMask(door, y + 0.13, 0.26, 0.012); }
      R(0.035, 0.9, 0.93, 0.02, '#c9c5bc'); if (!door) R(0.035, 0.92, 0.93, 0.08, '#6b665e');
      grad(x, y, w, 0.07, [[0, 'rgba(0,0,0,0.5)'], [1, 'rgba(0,0,0,0)']]);
      if (i === 3 || i === 6) {                                                                                                     // Markise
        const cl = i === 3 ? '#a3262a' : '#2f5d46'; for (let k = 0; k < 14; k++) R(0.035 + k * 0.0664, 0.225, 0.0664, 0.1, k % 2 ? '#efe9dc' : cl);
        grad(0.035, 0.225, 0.93, 0.1, [[0, 'rgba(255,255,255,0.12)'], [1, 'rgba(0,0,0,0.25)']]); R(0.035, 0.325, 0.93, 0.05, 'rgba(0,0,0,0.42)'); solidMask(0.035, 0.225, 0.93, 0.1);
      }
    });
    at(ROW.ground, c, i => {                                                    // Erdgeschoss Wohnhaus: Sockel, 2 von 8 mit Haustuer
      grad(0, 0.84, 1, 0.16, [[0, '#8d8a84'], [1, '#625f5a']]); R(0, 0.835, 1, 0.015, '#b5b1a9');
      if (i < 2) {
        const dc = ['#2f4a3c', '#5a2a22'][i];
        R(0.27, 0.08, 0.46, 0.86, '#e5dfd2'); R(0.24, 0.05, 0.52, 0.04, '#f2ede2'); R(0.27, 0.09, 0.46, 0.015, 'rgba(0,0,0,0.35)');
        R(0.33, 0.13, 0.34, 0.8, '#1b1a18'); room(0.345, 0.145, 0.31, 0.12, 2);
        R(0.345, 0.285, 0.31, 0.64, dc); R(0.375, 0.33, 0.11, 0.27, 'rgba(0,0,0,0.3)'); R(0.515, 0.33, 0.11, 0.27, 'rgba(0,0,0,0.3)'); room(0.385, 0.34, 0.09, 0.25, 0); room(0.525, 0.34, 0.09, 0.25, 0);
        R(0.375, 0.65, 0.11, 0.22, 'rgba(0,0,0,0.22)'); R(0.515, 0.65, 0.11, 0.22, 'rgba(0,0,0,0.22)'); R(0.505, 0.6, 0.012, 0.08, '#d6b770');
        R(0.7, 0.42, 0.035, 0.07, '#c9ccce'); R(0.25, 0.925, 0.5, 0.04, '#b9b5ad'); R(0.22, 0.965, 0.56, 0.035, '#a29e96');
      } else {
        R(0.23, 0.13, 0.54, 0.045, 'rgba(235,230,218,0.9)'); win(0.27, 0.18, 0.46, 0.5, i, { v: 1, hbar: i % 2 ? 0.28 : 0 }); sill(0.27, 0.70, 0.46);
        if (i % 3 === 0) { win(0.38, 0.88, 0.24, 0.08, 2, { v: 0, reveal: 0.01 }); }                                                 // Kellerfenster
        if (i === 4 || i === 7) for (let k = 0; k < 26; k++) { g.fillStyle = k % 4 ? `rgb(${rnd(50, 90)},${rnd(100, 140)},50)` : pickOf(['#d8434f', '#e9b93a', '#e8e2ee']); g.beginPath(); g.arc(ox + rnd(0.27, 0.73) * C, oy + rnd(0.65, 0.72) * C, C * 0.012, 0, 7); g.fill(); }
      }
    });
    at(ROW.modern, c, i => {                                                    // Neubau: breites Fenster, teils Balkon
      win(0.13, 0.12, 0.74, i % 2 ? 0.74 : 0.6, i, { frame: '#3b4146', v: 2, t: 0.012 });
      if (i % 2) { R(0.08, 0.5, 0.84, 0.36, 'rgba(190,210,215,0.32)'); R(0.08, 0.49, 0.84, 0.018, '#5b6166'); for (let k = 0; k < 5; k++) R(0.08 + k * 0.2075, 0.5, 0.01, 0.37, '#5b6166'); R(0.05, 0.87, 0.9, 0.055, '#c9c7c2'); R(0.05, 0.925, 0.9, 0.05, 'rgba(0,0,0,0.4)'); glassMask(0.08, 0.51, 0.84, 0.35, 0.6); }
      else sill(0.13, 0.74, 0.74, '#9b9d9e');
    });
    at(ROW.old, c, i => {                                                       // Altstadt: Sprossenfenster, Sandsteingewaende
      const sd = '#c9b48f'; R(0.2, 0.12, 0.6, 0.72, sd); for (let k = 0; k < 6; k++) R(0.2, 0.12 + k * 0.12, 0.6, 0.005, 'rgba(80,60,35,0.5)');
      R(0.17, 0.09, 0.66, 0.045, '#d8c5a2'); R(0.2, 0.135, 0.6, 0.016, 'rgba(0,0,0,0.4)'); R(0, 0.965, 1, 0.035, sd); R(0, 0, 1, 0.02, 'rgba(0,0,0,0.28)');
      win(0.27, 0.18, 0.46, 0.58, i, { v: 3, hbar: 0.33, t: 0.011 }); R(0.27, 0.18 + 0.58 * 0.66, 0.46, 0.011, '#f3f1ec'); sill(0.25, 0.78, 0.5, '#d9c7a5');
    });
    at(ROW.gothic, c, i => {                                                    // Kirche: Spitzbogen mit Masswerk (ueber hohe Felder gestreckt)
      const path = (q, x, y, w, h) => { const X = ox + x * C, Y = oy + y * C, W = w * C, H = h * C, a = H * 0.3; q.beginPath(); q.moveTo(X, Y + H); q.lineTo(X, Y + a); q.quadraticCurveTo(X, Y + a * 0.25, X + W / 2, Y); q.quadraticCurveTo(X + W, Y + a * 0.25, X + W, Y + a); q.lineTo(X + W, Y + H); q.closePath(); };
      g.fillStyle = '#b9a988'; path(g, 0.26, 0.1, 0.48, 0.78); g.fill(); g.fillStyle = '#5d5340'; path(g, 0.31, 0.14, 0.38, 0.72); g.fill();
      g.fillStyle = '#20262c'; path(g, 0.34, 0.17, 0.32, 0.68); g.fill(); g.save(); path(g, 0.34, 0.17, 0.32, 0.68); g.clip();
      for (let k = 0; k < 90; k++) R(rnd(0.34, 0.65), rnd(0.17, 0.84), 0.028, 0.02, `hsla(${pickOf([210, 220, 350, 45, 150])},35%,${rnd(18, 34)}%,0.55)`);
      g.restore(); R(0.445, 0.24, 0.012, 0.61, '#8f8167'); R(0.545, 0.24, 0.012, 0.61, '#8f8167'); R(0.34, 0.5, 0.32, 0.012, '#8f8167');
      m.fillStyle = 'rgb(130,0,0)'; path(m, 0.34, 0.17, 0.32, 0.68); m.fill();
    });
    at(ROW.store, c, i => {                                                     // Speicher: kleine Fenster, jede 4. Achse Ladeluke
      if (i % 4 === 1) { R(0.27, 0.12, 0.46, 0.84, 'rgba(30,24,20,0.85)'); R(0.3, 0.15, 0.4, 0.8, '#3d5a55'); for (let k = 0; k < 8; k++) R(0.3 + k * 0.05, 0.15, 0.005, 0.8, 'rgba(0,0,0,0.4)'); R(0.495, 0.15, 0.012, 0.8, '#1d2b29'); R(0.25, 0.95, 0.5, 0.04, '#8b8f90'); }
      else { R(0.22, 0.25, 0.56, 0.05, 'rgba(90,45,34,0.7)'); win(0.25, 0.3, 0.5, 0.36, i % 3 === 0 ? 2 : i, { v: 3, hbar: 0.5, t: 0.01, frame: '#d9d7d0' }); sill(0.25, 0.68, 0.5, '#a9a59c'); }
      R(0, 0.96, 1, 0.04, 'rgba(190,184,172,0.65)');
    });
  }
  const tx = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  return { col: tx(col, true), msk: tx(msk, false) };
}

// Wand-Puffer mit den Zusatzattributen fuer den Fassaden-Shader
export class WallBuf {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.cell = []; this.info = []; }
  vert(p, n, uv, cell, info, col) {
    this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.uv.push(uv[0], uv[1]);
    this.cell.push(cell[0], cell[1]); this.info.push(info[0], info[1], info[2], info[3]); this.c.push(col.r, col.g, col.b);
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry(), A = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    A('position', this.p, 3); A('normal', this.n, 3); A('uv', this.uv, 2); A('color', this.c, 3); A('aCell', this.cell, 2); A('aInfo', this.info, 4);
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
  }
}

// kind -> Grundtextur, Kachelgroesse in Metern, Eigenschaften
const BASE = {
  brick: { t: 'brick', w: 1.7, h: 1.7, nrm: 0.8, col: 0xffffff, rough: 0.9, bright: 1.45 },
  darkbrick: { t: 'darkbrick', w: 2.2, h: 2.2, nrm: 0.8, col: 0xffffff, rough: 0.85, bright: 1.5 },
  plaster: { t: 'plaster', w: 4, h: 4, nrm: 0.25, col: 0xffffff, rough: 0.92, bright: 2.9, soft: 0.6 },
  stone: { t: 'stone', w: 3.4, h: 3.4, nrm: 0.6, col: 0xffffff, rough: 0.9, bright: 2.3, soft: 0.35 },
  office1: { t: 'office1', w: 17, h: 12.8, nrm: 0.4, col: 0xffffff, rough: 0.7, bright: 1.9 },
  office2: { t: 'office2', w: 22, h: 28.8, nrm: 0.3, col: 0xffffff, rough: 0.35, bright: 1.6, metal: 0.2 },
  office3: { t: 'office3', w: 17, h: 12.8, nrm: 0.4, col: 0xffffff, rough: 0.7, bright: 1.9 },
};
export const WALL_KINDS = Object.keys(BASE);

export function facadeMaterials(loader, small) {
  const atlas = windowAtlas(small ? 256 : 384), out = {};
  const img = (f, srgb, r) => { const t = loader.load('assets/tex/' + f + '.jpg'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / r.w, 1 / r.h); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  for (const [k, b] of Object.entries(BASE)) {
    const mat = new THREE.MeshStandardMaterial({ map: img(b.t + '_diff', true, b), normalMap: img(b.t + '_nor', false, b), normalScale: new THREE.Vector2(b.nrm, b.nrm), color: b.col, roughness: b.rough, metalness: b.metal || 0, vertexColors: true });
    mat.color.multiplyScalar(b.bright || 1.12); const soft = (b.soft || 0).toFixed(2);
    mat.userData.atlas = atlas;
    mat.onBeforeCompile = sh => {
      sh.uniforms.tWin = { value: atlas.col }; sh.uniforms.tMsk = { value: atlas.msk };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aCell; attribute vec4 aInfo; varying vec2 vCell; varying vec4 vInfo; varying float vHy;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCell = aCell; vInfo = aInfo; vHy = position.y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D tWin; uniform sampler2D tMsk; varying vec2 vCell; varying vec4 vInfo; varying float vHy;
        float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * vec3(0.27, 0.262, 0.245), ${soft});   // Putz: Flecken abmildern`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        // aInfo = (Zufallszahl, Anzahl Fenstergeschosse, Erdgeschoss: 0 Wohnen 1 Laden 2 nichts 3 wie oben, Atlas-Zeile oben oder -1)
        vec4 win = vec4(0.0); float glass = 0.0;
        { vec2 id = floor(vCell), f = vCell - id, dx = dFdx(vCell) * 0.125, dy = dFdy(vCell) * 0.125;
          float seed = floor(vInfo.x + 0.5), gt = floor(vInfo.z + 0.5), up = floor(vInfo.w + 0.5), row = up;
          if (id.y < 0.5) row = gt > 2.5 ? up : gt > 1.5 ? -1.0 : gt > 0.5 ? 2.0 : 3.0;
          if (row > -0.5 && vCell.x >= 0.0 && id.y < vInfo.y - 0.01) {
            float col = floor(h21(vec2(id.x + 0.13, seed * 0.37 + id.y * 1.7)) * 7.999);
            if (row > 1.5 && row < 2.5) col = floor(mod(h21(vec2(seed, 3.1)) * 8.0 + id.x * 2.0, 8.0));
            if (row > 3.5 && row < 4.5) col = floor(mod(col, 4.0)) * 2.0 + step(0.45, h21(vec2(id.x, seed)));   // Balkone uebereinander
            f = clamp(f, 0.004, 0.996);
            vec2 uvw = vec2((col + f.x) * 0.125, 1.0 - (row + 1.0 - f.y) * 0.125);
            win = textureGrad(tWin, uvw, dx, dy); glass = textureGrad(tMsk, uvw, dx, dy).r * win.a;
          } }
        diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0, 1.6, vHy)) * (0.93 + 0.07 * sin(vHy * 0.7 + vInfo.x));   // Schmutz und Schatten am Boden
        diffuseColor.rgb = mix(diffuseColor.rgb, win.rgb * mix(0.8, 1.0, smoothstep(0.0, 0.8, vHy)), win.a);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, 0.75, win.a), 0.06, glass);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor * (1.0 - win.a), 0.12, glass);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, win.a));');
      // Glas spiegelt den Himmel staerker als normales Material
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = mix(material.specularColor, vec3(0.16), glass);');
    };
    mat.customProgramCacheKey = () => 'facade3' + soft;
    out[k] = mat;
  }
  return { mats: out, dispose() { atlas.col.dispose(); atlas.msk.dispose(); } };
}

const norm = (a, b, c) => {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l];
};
// Zerlegt die LoD2-Dreiecke in ebene Waende: { tris:[[a,b,c]], n, u0, W, eave, top, base, o, d }
export function wallsOf(b) {
  const out = []; let cur = null;
  const push = (A, B, C) => {
    const n = norm(A, B, C); if (Math.abs(n[1]) > 0.5 || (!n[0] && !n[2])) return;
    const off = n[0] * A[0] + n[2] * A[2];
    if (!cur || n[0] * cur.n[0] + n[2] * cur.n[2] < 0.999 || Math.abs(off - cur.off) > 0.12 || !shares(cur, A, B, C)) { cur = { tris: [], n, off, pts: [] }; out.push(cur); }
    cur.tris.push([A, B, C]); cur.pts.push(A, B, C);
  };
  const shares = (w, ...P) => P.some(p => w.pts.some(q => Math.abs(p[0] - q[0]) < 0.11 && Math.abs(p[1] - q[1]) < 0.11 && Math.abs(p[2] - q[2]) < 0.11));
  if (b.lw) for (let i = 0; i < b.lw.length; i += 9) push(b.lw.slice(i, i + 3), b.lw.slice(i + 3, i + 6), b.lw.slice(i + 6, i + 9));
  else { // OSM-Umriss (im Uhrzeigersinn aufbereitet) -> einfache Rechteckwaende
    const p = b.p, n = p.length / 2; let A = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; A += p[2 * i] * p[2 * j + 1] - p[2 * j] * p[2 * i + 1]; }
    for (let i = 0; i < n; i++) {
      let j = (i + 1) % n, k = i; if (A < 0) [k, j] = [j, k];
      const a = [p[2 * k], 0, p[2 * k + 1]], c = [p[2 * j], 0, p[2 * j + 1]]; if (Math.hypot(a[0] - c[0], a[2] - c[2]) < 0.05) continue;
      const a1 = [a[0], b.h, a[2]], c1 = [c[0], b.h, c[2]]; push(a, a1, c1); push(a, c1, c); cur = null;
    }
  }
  for (const w of out) {
    const d = w.d = [w.n[2], -w.n[0]], us = w.pts.map(q => q[0] * d[0] + q[2] * d[1]), ys = w.pts.map(q => q[1]);
    w.u0 = Math.min(...us); w.W = Math.max(...us) - w.u0; w.base = Math.min(...ys); w.top = Math.max(...ys);
    // Traufe = groesste Hoehe, in der die Wand noch fast volle Breite hat (darueber liegt der Giebel)
    const widthAt = y => { let lo = 1e9, hi = -1e9; for (let i = 0; i < w.pts.length; i += 3) for (let e = 0; e < 3; e++) { const p = i + e, q = i + (e + 1) % 3, a = ys[p] - y, c = ys[q] - y; if (a * c > 0 || a === c) continue; const u = us[p] + (us[q] - us[p]) * a / (a - c); lo = Math.min(lo, u); hi = Math.max(hi, u); } return hi - lo; };
    w.eave = w.base; for (let k = 1; k <= 24; k++) { const y = w.base + (w.top - w.base) * (k - 0.02) / 24; if (widthAt(y) > w.W * 0.8) w.eave = w.base + (w.top - w.base) * k / 24; }
    const P0 = w.pts[us.indexOf(w.u0)]; w.o = [P0[0], P0[2]];
  }
  return out;
}

// Eine Wand in den Puffer schreiben. st = { row, ground, seed, bay, floor }
export function emitWall(buf, w, st, col) {
  const blank = w.W < 1.7 || w.top - w.base < 2.2 || w.base > 4 && w.eave - w.base < 2.6, bays = Math.max(1, Math.round(w.W / st.bay));
  const floors = Math.max(1, Math.round((w.eave - Math.max(0, w.base > 4 ? w.base : 0)) / st.floor)), y0 = w.base > 4 ? w.base : 0, fh = Math.max(2.2, (w.eave - y0) / floors);
  const info = [st.seed, blank ? 0 : floors, w.base > 4 ? 3 : st.ground, blank ? -1 : st.row];
  for (const t of w.tris) for (const q of t) {
    const u = q[0] * w.d[0] + q[2] * w.d[1] - w.u0;
    buf.vert(q, w.n, [u + st.seed * 0.37 % 5, q[1]], [blank ? -1 : u / w.W * bays, (q[1] - y0) / fh], info, col);
  }
  return { bays, fh };
}
