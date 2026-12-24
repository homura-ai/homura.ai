// Page transition: a burning heart-shaped hole opens onto black. dir 1 opens it, -1 closes it.
import { program } from './gl.js';
import { BURN, SCREEN_VS } from './shaders.js';

let gl, prog;
const canvas = document.getElementById('iris');
export function prepare() {
  if (gl !== undefined) return;
  gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (gl) { prog = program(gl, SCREEN_VS, BURN); gl.bindVertexArray(gl.createVertexArray()); }
}
export function burn(dir, box, calm) {
  prepare();
  canvas.style.display = 'block';
  const end = () => { if (dir < 0) canvas.style.display = 'none'; };
  if (!gl || calm) {
    if (gl) { gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    canvas.style.background = '#000';
    return canvas.animate({ opacity: dir > 0 ? [0, 1] : [1, 0] }, 350).finished.then(end);
  }
  const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 1.5);
  canvas.width = w * dpr; canvas.height = h * dpr; gl.viewport(0, 0, canvas.width, canvas.height);
  // Start as the page's own heart: same size, same place.
  const from = box.width * 0.76, at = [box.x + box.width / 2, h - box.y - box.height / 2 + from * 0.087], ms = 1300;
  return new Promise((done) => {
    let t0;
    const step = (now) => {
      t0 ??= now;
      const raw = Math.min(1, (now - t0) / ms);
      prog.set({ t: dir > 0 ? raw : 1 - raw, time: now / 1000, res: [w, h], at, from, to: Math.hypot(w, h) * 2.3 });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (raw < 1) requestAnimationFrame(step); else { end(); done(); }
    };
    requestAnimationFrame(step);
  });
}
