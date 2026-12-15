import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { withTimeout, fetchJSON, validateLevel, loadBatch, modelsForLevel } from '../js/loading.js';
import { bindHold } from '../js/controls.js';
import { LEVELS } from '../js/levels.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
test('only the selected level’s surprise models are loaded', () => {
  const expected = [['alien','chimp'], ['penguin','trex'], ['elephant','giraffe'], ['penguin','alien']];
  const all = expected.flat();
  LEVELS.forEach((level, i) => {
    const models = modelsForLevel(level);
    assert.deepEqual(models.filter(n => all.includes(n)), expected[i]);
    assert.ok(models.includes('bicycle') && models.includes('mansit') && models.includes('boy'));
    assert.equal(models.length, new Set(models).size);
  });
});
test('timeouts settle and dispose resources that arrive late', async () => {
  let disposed = false;
  await assert.rejects(withTimeout(wait(25).then(() => ({ dispose() { disposed = true; } })), { timeoutMs: 5, onLate: x => x.dispose() }), /timed out/);
  await wait(30); assert.equal(disposed, true);
});
test('abort cancels resource waiting', async () => {
  const c = new AbortController();
  const p = withTimeout(wait(20), { signal:c.signal }); c.abort();
  await assert.rejects(p, { name: 'AbortError' });
});
test('required JSON errors reject, optional manifests fall back, explicit abort propagates', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({ok:false, status:404});
    await assert.rejects(fetchJSON('/missing'), /HTTP 404/);
    assert.deepEqual(await fetchJSON('/optional',{optional:true}), []);
    globalThis.fetch = async () => ({ok:true, json:async()=>{throw new SyntaxError('bad JSON');}});
    await assert.rejects(fetchJSON('/bad'), /bad JSON/);
    const c = new AbortController();c.abort();
    await assert.rejects(fetchJSON('/optional',{optional:true,signal:c.signal}), {name:'AbortError'});
  } finally { globalThis.fetch = original; }
});
test('data validation rejects broken routes and accepts all existing levels', async () => {
  assert.throws(()=>validateLevel({route:[0,1,2]}), /Invalid level/);
  for (const level of LEVELS) validateLevel(JSON.parse(await readFile(new URL('../'+level.data, import.meta.url),'utf8')));
});
test('asset queue limits parallel requests and reports completions', async () => {
  let active = 0, peak = 0;const progress=[];
  await loadBatch([1,2,3,4,5,6,7], async()=>{active++;peak=Math.max(peak,active);await wait(5);active--;}, {concurrency:3,onProgress:(done)=>progress.push(done)});
  assert.equal(peak,3);assert.deepEqual(progress,[0,1,2,3,4,5,6,7]);
});
class Button extends EventTarget {
  classes = new Set(); classList = {toggle:(c,on)=>on?this.classes.add(c):this.classes.delete(c)};
  setPointerCapture() {}
  send(type,id=1) { const e = new Event(type,{cancelable:true});Object.assign(e,{pointerId:id,pointerType:'touch',button:0});this.dispatchEvent(e); }
}
test('steering and brake can be held together; cancel/reset never leaves a key held', () => {
  const left=new Button(),brake=new Button(),held={};
  const resetLeft=bindHold(left,'left',held),resetBrake=bindHold(brake,'brake',held);
  left.send('pointerdown',1);brake.send('pointerdown',2);assert.deepEqual(held,{left:true,brake:true});
  left.send('pointerup',1);assert.equal(held.brake,true);assert.equal(held.left,false);
  brake.send('pointercancel',2);assert.equal(held.brake,false);
  left.send('pointerdown',3);left.send('pointerdown',4);left.send('lostpointercapture',3);assert.equal(held.left,true);
  resetLeft();resetBrake();assert.deepEqual(held,{left:false,brake:false});
});
test('touch input is ignored while game is paused',()=>{
  const b=new Button(), held={};bindHold(b,'left',held,()=>false);b.send('pointerdown');assert.equal(held.left,undefined);
});
const src = await readFile(new URL('../js/main.js',import.meta.url),'utf8');
function gameContext() {
  const elements = new Map();
  const $=id=>{if(!elements.has(id)){const classes=new Set(['hidden']);elements.set(id,{classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)},removeAttribute(){},focus(){},textContent:'',disabled:false});}return elements.get(id);};
  let builds=0;
  const world={dispose(){this.disposed=true;},updateDetails(){},route:{}};
  const context=vm.createContext({$, G:{state:'menu',levelIndex:0,actors:{clear(){}}}, LEVELS:[{id:1,data:'level.json'}],
    fetchJSON:async()=>({route:[0,0,1,1]}),validateLevel:x=>x,abortError:()=>new DOMException('cancel','AbortError'),
    AbortController, setTimeout:(f)=>setTimeout(f,0), clearTimeout, console:{error(){}},
    document:{hidden:false,hasFocus:()=>true,body:{classList:{remove(){}}}},t:k=>k,resetControls(){},initAudio(){},silence(){},
    buildWorld:async()=>{builds++;return world;},A:{loadAssets:async()=>{},cockpit:()=>({})},camera:{remove(){},add(){}},
    scene:{},populate(){},player:{},hudHearts(){},hudNitro(){},updateCamera(){},renderer:{compile(){},render(){}},kidSay(){},setPaused(){},toast:{}});
  vm.runInContext('let loadController=null, lossTimer=null,kidNext=0,warnT=0,kidT=0,lmT=0;'+src.slice(src.indexOf('function loadingProgress('),src.indexOf('\nfunction endGame(')),context);
  return {context,elements,world,get builds(){return builds;}};
}
test('failed required load shows retry UI, then retry succeeds', async()=>{
  const h=gameContext();h.context.fetchJSON=async()=>{throw new Error('offline');};
  await vm.runInContext('startGame()',h.context);
  assert.equal(h.context.G.state,'error');assert.equal(h.elements.get('loadError').classList.contains('hidden'),false);
  assert.equal(h.elements.get('loading').classList.contains('hidden'),true);
  h.context.fetchJSON=async()=>({});await vm.runInContext('startGame()',h.context);
  assert.equal(h.context.G.state,'countdown');assert.equal(h.elements.get('loadError').classList.contains('hidden'),true);
});
test('repeated Start calls share one load; cancelling returns to menu',async()=>{
  const h=gameContext();await vm.runInContext('Promise.all([startGame(),startGame()])',h.context);assert.equal(h.builds,1);
  const h2=gameContext();await vm.runInContext('(async()=>{const p=startGame();loadController.abort();await p;})()',h2.context);
  assert.equal(h2.context.G.state,'menu');assert.equal(h2.builds,0);
});
test('braking cancels nitro and decelerates',()=>{
  const context=vm.createContext({keys:{},touchKeys:{ArrowDown:true},veh:{vmax:8.5,cruise:5.5,accel:2.4,brake:8},player:{v:8.5,nitroT:4,steer:0},NITRO:{factor:2.3},dt:0.05,document:{body:{classList:{remove(){}}}},hudNitro(){}});
  vm.runInContext(src.slice(src.indexOf('  const left = keys.ArrowLeft'),src.indexOf('  let lat = veh.steer')),context);
  assert.equal(context.player.nitroT,0);assert.ok(context.player.v<8.5);
});
test('cancellation after world construction disposes that world',async()=>{
  const h=gameContext();
  h.context.A.loadAssets=async(_level,{signal})=>new Promise((resolve,reject)=>{
    signal.addEventListener('abort',()=>reject(new DOMException('cancel','AbortError')),{once:true});
    setTimeout(()=>vm.runInContext('loadController.abort()',h.context),5);
  });
  await vm.runInContext('startGame()',h.context);
  assert.equal(h.context.G.state,'menu');assert.equal(h.world.disposed,true);assert.equal(h.context.G.world,undefined);
});
test('focus loss pauses countdown and preserves it when resuming',()=>{
  const h=gameContext();h.context.releaseTouches=[];h.context.keys={ArrowUp:true};h.context.windGain=null;h.context.ufoGain=null;
  vm.runInContext(src.slice(src.indexOf('function resetControls()'),src.indexOf("$('touchNitro').onclick")),h.context);
  let stopped = false; h.context.stopAnnouncement = () => { stopped = true; };
  h.context.G.state='countdown';vm.runInContext('setPaused(true)',h.context);
  assert.equal(stopped, true);
  assert.equal(h.context.G.state,'pause');assert.equal(h.context.keys.ArrowUp,false);
  vm.runInContext('setPaused(false)',h.context);assert.equal(h.context.G.state,'countdown');
});

test('loading finishes paused when the visible window has lost focus', async () => {
  const h = gameContext(); let paused = false;
  h.context.document.hasFocus = () => false;
  h.context.setPaused = value => { paused = value; };
  await vm.runInContext('startGame()', h.context);
  assert.equal(paused, true);
});
