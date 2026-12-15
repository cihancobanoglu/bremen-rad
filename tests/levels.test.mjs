import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { LEVELS } from '../js/levels.js';
import { LANGS, setLang, t } from '../js/i18n.js';

const read = path => readFile(new URL('../' + path, import.meta.url));
const walle = LEVELS.find(level => level.id === 4);
const data = JSON.parse(await read(walle.data));
const points = Array.from({ length: data.route.length / 2 }, (_, i) => data.route.slice(i * 2, i * 2 + 2));

test('Walle route connects the park to the Kulturhaus without doubling back', () => {
  assert.ok(data.length > 2400 && data.length < 2700);
  assert.equal(new Set(points.map(p => p.join(','))).size, points.length);
  const latlon = ([x, z]) => [data.origin[0] - z / data.kz, data.origin[1] + x / data.kx];
  const near = (actual, expected) => Math.hypot((actual[0] - expected[0]) * data.kz, (actual[1] - expected[1]) * data.kx) < 80;
  assert.ok(near(latlon(points[0]), [53.1062769, 8.7761335]));
  assert.ok(near(latlon(points.at(-1)), [53.099132, 8.791331]));
  for (let i = 1; i < points.length; i++) {
    const gap = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    assert.ok(gap > 0 && gap < 120, `Disconnected route at point ${i}`);
  }
  const streets = new Set(data.streets.map(s => s[1]));
  for (const street of ['Vegesacker Straße', 'Wartburgstraße', 'Schleswiger Straße', ...walle.carFree]) assert.ok(streets.has(street), street);
});

test('Walle imagery exists and covers the whole route', async () => {
  const tiles = JSON.parse(await read('data/level4.ortho.json'));
  assert.ok(tiles.length > 0);
  for (const tile of tiles) {
    const bytes = await read(tile.f);
    assert.equal(bytes.readUInt16BE(), 0xffd8, tile.f);
  }
  for (const [x, z] of points) assert.ok(tiles.some(tile => x >= tile.x && x <= tile.x + tile.s && z >= tile.z && z <= tile.z + tile.s), `Uncovered route point: ${x}, ${z}`);
});

test('Walle landmarks reference local JPEGs, actual buildings and recorded credits', async () => {
  const credits = (await read('assets/photos/CREDITS_L4.md')).toString();
  for (const landmark of walle.landmarks) {
    const bytes = await read(landmark.photo);
    assert.equal(bytes.readUInt16BE(), 0xffd8, landmark.photo);
    assert.ok(credits.includes(landmark.photo.split('/').at(-1)));
    if (landmark.building) assert.ok(data.buildings.some(b => b.n === landmark.building));
    if (landmark.s != null) assert.ok(landmark.s >= 0 && landmark.s < data.length);
  }
});

test('every selectable level and surprise has text in all three languages', () => {
  const originalDocument = globalThis.document;
  globalThis.document = { documentElement: {} };
  try {
    for (const [language] of LANGS) {
      setLang(language);
      for (const level of LEVELS) {
        const label = t('levels.' + level.id);
        assert.ok(Array.isArray(label) && label.length === 2 && label.every(text => typeof text === 'string' && text.length > 0));
        for (const surprise of level.surprises) {
          assert.equal(typeof t('warn.' + surprise.type), 'string');
          assert.ok(Array.isArray(t('kid.' + surprise.type)));
        }
      }
      assert.equal(t('levels.4')[0], 'Walle');
    }
  } finally {
    globalThis.document = originalDocument;
  }
});

test('Bürgerpark has a continuous, loop-free track with park crossings and aerial coverage', async () => {
  const park = LEVELS.find(level => level.id === 3);
  const route = JSON.parse(await read(park.data));
  const tiles = JSON.parse(await read('data/level3.ortho.json'));
  const pts = Array.from({length: route.route.length / 2}, (_, i) => route.route.slice(2*i, 2*i+2));
  assert.equal(new Set(pts.map(p=>p.join(','))).size, pts.length);
  assert.ok(route.length > 4000 && route.length < 4600);
  for (const [i,[x,z]] of pts.entries()) {
    if (i) assert.ok(Math.hypot(x-pts[i-1][0],z-pts[i-1][1]) < 130);
    assert.ok(tiles.some(t => x >= t.x && x <= t.x+t.s && z >= t.z && z <= t.z+t.s));
  }
  assert.deepEqual(park.surprises.map(s=>s.type), ['fil','zuerafe']);
  for (const s of park.surprises) {
    const street = route.streets.filter(([m])=>m <= s.at*route.length).at(-1)[1];
    assert.ok(park.carFree.includes(street));
  }
  for (const name of ['elephant','giraffe']) {
    const bytes=await read('assets/models/indirilenler/'+name+'.glb');
    assert.equal(bytes.toString('ascii',0,4),'glTF');
    assert.equal(bytes.readUInt32LE(8), bytes.length);
  }
});

test('Bürgerpark photos and both aerial layers are complete', async () => {
  const d = JSON.parse(await read('data/level3.json'));
  const photos = JSON.parse(await read('data/level3.photos.json'));
  const credits = (await read('assets/photos/CREDITS_L3.md')).toString();
  assert.ok(photos.length >= 20);
  for (const [i,p] of photos.entries()) {
    assert.ok(p.s >= 0 && p.s < d.length && (!i || p.s >= photos[i-1].s + 30));
    assert.ok(p.by && p.lic && credits.includes(p.f));
    assert.equal((await read(p.f)).readUInt16BE(),0xffd8);
  }
  for (const layer of ['ortho','orthohi']) {
    const tiles = JSON.parse(await read('data/level3.'+layer+'.json'));
    for (const tile of tiles) assert.equal((await read(tile.f)).readUInt16BE(),0xffd8);
    for(let i=0;i<d.route.length;i+=2) {
      const [x,z]=d.route.slice(i,i+2);
      assert.ok(tiles.some(t=>x>=t.x && x<=t.x+t.s && z>=t.z && z<=t.z+t.s),layer);
    }
  }
});
