// Pointer IDs keep simultaneous steering and braking independent of keyboard input.
export function bindHold(button, code, held, enabled = () => true) {
  const pointers = new Set();
  const update = () => { held[code] = pointers.size > 0; button.classList.toggle('pressed', held[code]); };
  const release = e => { pointers.delete(e.pointerId); update(); };
  button.addEventListener('pointerdown', e => {
    if (!enabled() || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault(); pointers.add(e.pointerId); button.setPointerCapture(e.pointerId); update();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, release);
  button.addEventListener('contextmenu', e => e.preventDefault());
  return () => { pointers.clear(); update(); };
}
