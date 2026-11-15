// Bounded, cancellable loading shared by map data, textures and models.
export function abortError() { return new DOMException('Loading cancelled', 'AbortError'); }

export function withTimeout(promise, { signal, timeoutMs = 45000, onLate } = {}) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true; clearTimeout(timer); signal?.removeEventListener('abort', cancel); fn(value);
    };
    const cancel = () => finish(reject, abortError());
    const timer = setTimeout(() => finish(reject, new Error('Asset loading timed out')), timeoutMs);
    Promise.resolve(promise).then(value => {
      if (settled) onLate?.(value); else finish(resolve, value);
    }, error => finish(reject, error));
    signal?.addEventListener('abort', cancel, { once: true });
    if (signal?.aborted) cancel();
  });
}

export async function fetchJSON(url, { optional = false, signal, timeoutMs = 30000 } = {}) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(cancel, timeoutMs);
  try {
    if (signal?.aborted) throw abortError();
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
    return await response.json();
  } catch (error) {
    if (signal?.aborted) throw abortError();
    if (optional) return [];
    throw error;
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', cancel); }
}

export function validateLevel(data) {
  if (!data || !Array.isArray(data.route) || data.route.length < 4 || data.route.length % 2 ||
      !data.route.every(Number.isFinite) || !['streets', 'signals', 'crossings', 'roads', 'buildings', 'water', 'green', 'trees'].every(k => Array.isArray(data[k]))) {
    throw new Error('Invalid level data');
  }
  return data;
}

export async function loadBatch(items, load, { signal, concurrency = 4, onProgress = () => {} } = {}) {
  let next = 0, done = 0;
  onProgress(0, items.length);
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      if (signal?.aborted) throw abortError();
      const item = items[next++];
      await load(item);
      onProgress(++done, items.length);
    }
  }));
}

export const SURPRISE_MODELS = { ufo: ['alien'], affen: ['chimp'], pinguine: ['penguin'], dino: ['trex'], fil: ['elephant'], zuerafe: ['giraffe'] };
export function modelsForLevel(level) {
  return [...new Set(['nathan', 'sophia', 'bicycle', 'boy', 'helmet', 'mansit', 'milano', 'kiri', 'bmw', 'shvan', 'eurovan',
    ...(level.surprises || []).flatMap(s => SURPRISE_MODELS[s.type] || [])])];
}
