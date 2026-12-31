// Long calculations, done in the background so that nothing on screen stops moving meanwhile: forge('heart') and
// forge('light', colors). This file is both the page's side of it and the worker itself. Where workers can't do it, the
// page does.
const jobs = {
  heart: async () => (await import('./heartform.js?v=1ce55cef61')).heartPixels(),
  light: async (fill) => (await import('./light.js?v=1ce55cef61')).lightOn(fill),
};
if (typeof document === 'undefined') {
  onmessage = async ({ data: { id, job, given } }) => {
    try { const made = await jobs[job](given); postMessage({ id, made }, Object.values(made).map((x) => x.buffer)); } catch { postMessage({ id }); }
  };
}
let worker, count = 0; const waiting = new Map();
export function forge(job, given) {
  const here = () => jobs[job](given);
  try {
    if (!worker) {
      worker = new Worker(import.meta.url, { type: 'module' });
      worker.onmessage = ({ data: { id, made } }) => { waiting.get(id)?.(made); waiting.delete(id); };
      worker.onerror = () => { for (const done of waiting.values()) done(); waiting.clear(); };
    }
  } catch { return here(); }
  return new Promise((done) => { waiting.set(++count, done); worker.postMessage({ id: count, job, given }); }).then((made) => made ?? here());
}
// A canvas to calculate with, on the page or in the worker.
export function slate(size) { return typeof document === 'undefined' ? new OffscreenCanvas(size, size) : Object.assign(document.createElement('canvas'), { width: size, height: size }); }
