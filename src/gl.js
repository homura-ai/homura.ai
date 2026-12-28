// Small WebGL2 helpers.
// begin() has the browser start building a program, which it can do in the background; program() finishes it.
export function begin(gl, vs, fs) {
  const p = gl.createProgram(), parts = [];
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); parts.push([s, src]);
  }
  gl.linkProgram(p);
  return { p, parts };
}
export function program(gl, { p, parts }) {
  for (const [s, src] of parts) if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) + src.slice(0, 400));
  const u = {}, units = {};
  let unit = 0;
  gl.useProgram(p);
  for (let i = 0; i < (gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0); i++) {
    const { name, type } = gl.getActiveUniform(p, i), key = name.replace('[0]', '');
    u[key] = { at: gl.getUniformLocation(p, name), type };
    if (type === gl.SAMPLER_2D) { gl.uniform1i(u[key].at, unit); units[key] = unit++; }
  }
  // set({ name: number | array | texture })
  const set = (values) => {
    gl.useProgram(p);
    for (const k in values) {
      const x = u['u_' + k], val = values[k];
      if (!x) continue;
      if (x.type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + units['u_' + k]); gl.bindTexture(gl.TEXTURE_2D, val.tex ?? val); }
      else if (x.type === gl.INT) gl.uniform1i(x.at, val);
      else if (x.type === gl.FLOAT) gl.uniform1f(x.at, val);
      else if (x.type === gl.FLOAT_VEC2) gl.uniform2fv(x.at, val);
      else if (x.type === gl.FLOAT_VEC3) gl.uniform3fv(x.at, val);
      else gl.uniform4fv(x.at, val);
    }
  };
  return { p, set };
}
export function target(gl, w, h, format = gl.RGBA16F) {
  const tex = gl.createTexture(), fbo = gl.createFramebuffer();
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
  for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  return { tex, fbo, w, h, px: [1 / w, 1 / h], free() { gl.deleteTexture(tex); gl.deleteFramebuffer(fbo); } };
}
