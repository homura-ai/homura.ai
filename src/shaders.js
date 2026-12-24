const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 v; out vec4 o;`;
const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.03 + 17.) * .3 + noise(p * 4.1 + 41.) * .15; }`;
const TONE = `
vec3 tone(vec3 c) { c = 1. - exp(-c * 1.25); return pow(c, vec3(1. / 2.2)); }`;

export const SCREEN_VS = `#version 300 es
out vec2 v; void main() { v = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(v * 2. - 1., 0., 1.); }`;
// A rotated square in CSS pixels, y down. q runs 0..1 with y up.
export const QUAD_VS = `#version 300 es
uniform vec2 u_res; uniform vec4 u_box; uniform float u_turn; out vec2 v; out vec2 q;
void main() {
  q = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 d = (q - .5) * u_box.zw; float c = cos(u_turn), s = sin(u_turn);
  d = vec2(d.x * c + d.y * s, d.y * c - d.x * s);
  v = vec2(u_box.x + d.x, u_res.y - u_box.y + d.y) / u_res;
  gl_Position = vec4(v * 2. - 1., 0., 1.);
}`;

// Heat comes in four channels: first fire, second fire, hearts, cursor.
export const BED = `${HEAD}${NOISE}
uniform float u_time, u_aspect, u_level, u_power;
void main() {
  vec2 p = vec2(v.x * u_aspect, v.y);
  float wide = mix(11., 5., clamp(u_level * 1.3, 0., 1.));
  float n = fbm(vec2(p.x * wide, u_time * 1.15)), m = noise(vec2(p.x * wide * 3.1 + 9., u_time * 2.6));
  float tongue = smoothstep(mix(.24, .38, u_level), .7, n * .75 + m * .32);
  float bed = smoothstep(.018 + .05 * u_level, 0., v.y);
  // Fine flicker at the base stretches into filaments as it rises.
  float fine = noise(vec2(p.x * 34., u_time * 7.)) * .6 + noise(vec2(p.x * 80. + 5., u_time * 12.)) * .4;
  float side = smoothstep(.35, .65, .5 + .5 * sin(p.x * 27. + 1.3 * sin(p.x * 5.3 - u_time * .23) + u_time * .3) + .3 * (noise(vec2(p.x * 18., u_time * .6)) - .5));
  float heat = bed * (.25 + tongue * mix(1.2, .95, u_level)) * smoothstep(.05, .7, fine + tongue * .12) * u_power;
  o = vec4(heat * (1. - side), heat * side, 0., 0.);
}`;
export const EMIT = `${HEAD.replace('in vec2 v;', 'in vec2 v; in vec2 q;')}${NOISE}
uniform sampler2D u_shape; uniform vec4 u_heat; uniform float u_time, u_soft;
void main() {
  float s = u_soft > .5 ? smoothstep(1., 0., length(q - .5) * 2.) : smoothstep(.08, .95, texture(u_shape, vec2(q.x, 1. - q.y)).r);
  s *= u_soft > .5 || u_time == 0. ? 1. : smoothstep(.1, .62, q.y);
  o = u_heat * s * (u_soft > .5 ? 1. : .5 + .75 * noise(q * vec2(6., 4.) + vec2(u_heat.x * 9., -u_time * 5.)));
}`;
export const ADVECT = `${HEAD}
uniform sampler2D u_vel, u_src; uniform float u_dt, u_aspect;
void main() { o = texture(u_src, v - u_dt * texture(u_vel, v).xy / vec2(u_aspect, 1.)); }`;
// MacCormack step: advect forward, back, and correct the blur, so the flames keep their fine edges.
export const SHARPEN = `${HEAD}${NOISE}
uniform sampler2D u_vel, u_src, u_fwd, u_back, u_emit; uniform vec4 u_cool; uniform float u_dt, u_aspect, u_level, u_main, u_time; uniform vec2 u_px;
void main() {
  vec2 at = v - u_dt * texture(u_vel, v).xy / vec2(u_aspect, 1.);
  vec4 c = texture(u_fwd, v) + .5 * (texture(u_src, v) - texture(u_back, v));
  vec2 g = (floor(at / u_px - .5) + .5) * u_px;
  vec4 a = texture(u_src, g), b = texture(u_src, g + vec2(u_px.x, 0.)), d = texture(u_src, g + vec2(0., u_px.y)), e = texture(u_src, g + u_px);
  c = clamp(c, min(min(a, b), min(d, e)), max(max(a, b), max(d, e)));
  vec4 cool = u_cool;
  cool.xy *= 1. + 5. * smoothstep(u_level * .95, u_level * 1.7 + .05, v.y);
  // Uneven cooling eats holes into the flames, so they lick and tear.
  vec2 p = vec2(v.x * u_aspect, v.y - u_time * mix(.35, .8, u_level)) * mix(15., 6.5, u_level);
  float gap = noise(p) * .6 + noise(p * 2.7 + 7.) * .4;
  cool *= .3 + 3.2 * gap * gap;
  float dx = (v.x - .5) * u_aspect / u_main;
  cool.z = mix(cool.z, cool.z * .3, exp(-dx * dx * 2.5) * smoothstep(.5 - u_main * .5, .5, v.y));
  c = max(c - u_dt * (cool * (.55 + .45 * c) + 4. * max(c - .95, 0.)), 0.);
  vec4 fresh = texture(u_emit, v); o = max(c, fresh);
  // Where the two fires meet they share their heat rather than adding it up.
  o.xy *= max(c.x + c.y, fresh.x + fresh.y) / max(o.x + o.y, 1e-4);
}`;
export const FORCE = `${HEAD}${NOISE}
uniform sampler2D u_vel, u_heat, u_solid; uniform float u_dt, u_aspect, u_time, u_wind, u_level; uniform vec2 u_px;
uniform vec4 u_hand; uniform vec4 u_blast; // xy, then velocity / xy, strength, radius
float curl(vec2 p) {
  return texture(u_vel, p + vec2(u_px.x, 0.)).y - texture(u_vel, p - vec2(u_px.x, 0.)).y
       - texture(u_vel, p + vec2(0., u_px.y)).x + texture(u_vel, p - vec2(0., u_px.y)).x;
}
void main() {
  vec2 u = texture(u_vel, v).xy; vec4 h = texture(u_heat, v);
  float hot = min(h.x + h.y + h.z + h.w, 1.3);
  vec2 g = vec2(abs(curl(v + vec2(u_px.x, 0.))) - abs(curl(v - vec2(u_px.x, 0.))), abs(curl(v + vec2(0., u_px.y))) - abs(curl(v - vec2(0., u_px.y))));
  float w = curl(v);
  u += u_dt * 14. * (g / (length(g) + 1e-4)).yx * vec2(1., -1.) * w;
  vec2 p = vec2(v.x * u_aspect, v.y);
  u.y += u_dt * hot * mix(1.7, 3.1, u_level);
  u.y += u_dt * (h.z + h.w) * 1.6;
  float k = mix(20., 8., u_level);
  u += u_dt * hot * 11. * (vec2(noise(p * k + vec2(0., -u_time * 2.6)), noise(p * k + vec2(31., -u_time * 2.6))) - .5) * vec2(1.5, .7);
  u.x += u_dt * u_wind * hot;
  vec2 d = p - u_hand.xy; u = mix(u, u_hand.zw, exp(-dot(d, d) * 900.) * min(1., length(u_hand.zw) * 1.5) * .5);
  d = p - u_blast.xy; float r = length(d) + 1e-3;
  u += d / r * u_blast.z * smoothstep(u_blast.w, 0., r) * u_dt;
  u *= exp(-u_dt * 2.1) * (1. - texture(u_solid, v).r);
  o = vec4(clamp(u, -3., 3.), 0., 1.);
}`;
export const DIVERGE = `${HEAD}
uniform sampler2D u_vel, u_heat; uniform vec2 u_px;
// Fire draws air in, which pinches its tongues to points.
void main() { vec4 h = texture(u_heat, v); o = vec4(min(h.x + h.y + h.z + h.w, 1.) * 1.5 * u_px.y + .5 * (texture(u_vel, v + vec2(u_px.x, 0.)).x - texture(u_vel, v - vec2(u_px.x, 0.)).x + texture(u_vel, v + vec2(0., u_px.y)).y - texture(u_vel, v - vec2(0., u_px.y)).y)); }`;
export const JACOBI = `${HEAD}
uniform sampler2D u_p, u_div; uniform vec2 u_px;
void main() {
  float e = step(u_px.x, v.x) * step(v.x, 1. - u_px.x) * step(v.y, 1. - u_px.y);
  o = vec4(e * .25 * (texture(u_p, v + vec2(u_px.x, 0.)).r + texture(u_p, v - vec2(u_px.x, 0.)).r + texture(u_p, v + vec2(0., u_px.y)).r + texture(u_p, v - vec2(0., u_px.y)).r - texture(u_div, v).r));
}`;
export const PROJECT = `${HEAD}
uniform sampler2D u_p, u_vel, u_solid; uniform vec2 u_px;
void main() {
  vec2 g = vec2(texture(u_p, v + vec2(u_px.x, 0.)).r - texture(u_p, v - vec2(u_px.x, 0.)).r, texture(u_p, v + vec2(0., u_px.y)).r - texture(u_p, v - vec2(0., u_px.y)).r);
  o = vec4((texture(u_vel, v).xy - .5 * g) * (1. - texture(u_solid, v).r), 0., 1.);
}`;

// How much flame is on each heart: one pixel per heart, averaged over two rings around its middle.
export const PROBES = 64;
export const PROBE = `${HEAD}
uniform sampler2D u_heat; uniform vec4 u_spot[${PROBES}]; // centre, then ring radius, all in 0..1 screen units
void main() {
  vec4 s = u_spot[int(gl_FragCoord.x)]; float sum = 0.;
  for (int i = 0; i < 16; i++) {
    float a = float(i) * .7854 + .39, r = i < 8 ? 1. : .5;
    vec4 h = texture(u_heat, s.xy + vec2(cos(a), sin(a)) * s.zw * r);
    sum += min(h.x + h.y + h.z + h.w, 1.);
  }
  o = vec4(sum / 16.);
}`;

// Heat to light. Palettes run from the cool edge to the hot core, in linear colour.
export const GLOW = `${HEAD}${NOISE}
uniform sampler2D u_heat, u_vel; uniform vec3 u_one[4], u_two[4], u_vio[4]; uniform vec2 u_hand; uniform float u_aspect, u_time, u_level;
vec3 ramp(vec3 c[4], float h) {
  vec3 k = mix(c[0], c[1], smoothstep(.2, .62, h));
  k = mix(k, c[2], smoothstep(.62, 1., h)); k = mix(k, c[3], smoothstep(.98, 1.4, h));
  float a = smoothstep(.0, .5, h);
  return k * (a * a * (.55 + .95 * h));
}
void main() {
  vec4 h = texture(u_heat, v); vec2 u = texture(u_vel, v).xy;
  // Thin bright sheets inside the flames, leaning with the flow and rising with it.
  vec2 p = vec2(v.x * u_aspect, v.y); p.x -= clamp(u.x / (abs(u.y) + .35), -1.5, 1.5) * .05;
  float k = mix(1.7, 1., u_level), flow = u_time * mix(.55, .95, u_level);
  vec2 a = vec2(p.x * 9., (p.y - flow) * 2.6) * k; a.x += 1.5 * (noise(vec2(p.x * 5., (p.y - flow * .8) * 4.) * k) - .5) + 1.2 * h.x;
  float sheet = 1. - abs(2. * noise(a) - 1.), fine = 1. - abs(2. * noise(a * vec2(2.7, 1.9) + 13.) - 1.);
  h.xy *= .36 + .48 * sheet * sheet + .26 * fine * fine * (.4 + sheet);
  h.xy *= mix(1., .86, u_level); h.zw *= .8;
  float fire = h.x + h.y, s = fire > 1e-4 ? h.y / fire : 0.;
  s = smoothstep(.36, .64, s);
  vec3 c = mix(ramp(u_one, fire), ramp(u_two, fire), s) + ramp(u_vio, h.z);
  float t = smoothstep(.35, .65, .5 + (v.x - u_hand.x) * u_aspect * 9. + .9 * (noise(vec2(v.x * u_aspect, v.y - u_time * .3) * 14.) - .5));
  c += mix(ramp(u_one, h.w), ramp(u_two, h.w), t);
  o = vec4(c, 1.);
}`;
export const SHRINK = `${HEAD}
uniform sampler2D u_src; uniform vec2 u_px;
void main() {
  o = texture(u_src, v) * .25;
  for (int i = 0; i < 4; i++) { vec2 d = vec2(i & 1, i >> 1) * 2. - 1.; o += texture(u_src, v + d * u_px) * .1875; }
}`;
export const GROW = `${HEAD}
uniform sampler2D u_src; uniform vec2 u_px;
void main() {
  vec4 c = vec4(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture(u_src, v + vec2(x, y) * u_px) * float((2 - abs(x)) * (2 - abs(y)));
  o = c / 16.;
}`;
export const FINAL = `${HEAD}${NOISE}${TONE}
uniform sampler2D u_glow, u_bloom; uniform float u_time;
void main() {
  vec3 c = texture(u_glow, v).rgb + texture(u_bloom, v).rgb * .045;
  o = vec4(tone(c) + (hash(gl_FragCoord.xy + fract(u_time) * 61.) - .5) / 160., 1.);
}`;
// The hearts have no outline: each is a cloud of light in the shape of a heart, dense in the middle and
// thinning into the dark. Only the cursor's heart has a surface.
export const HEART_ROOM = 2; // the quad is this much wider than the heart, to hold its glow
export const HEART_FS = `${HEAD.replace('in vec2 v;', 'in vec2 v; in vec2 q;')}${NOISE}${TONE}
uniform sampler2D u_shape, u_form, u_aura, u_b1, u_b2; uniform vec3 u_dye[7]; uniform int u_n; uniform float u_glyph, u_lit, u_beat, u_time, u_solid;
void main() {
  vec2 e = (q - .5) * ${HEART_ROOM.toFixed(2)} + .5, t = vec2(e.x, 1. - e.y), id = 7. * vec2(u_n) + u_dye[0].x;
  float border = smoothstep(.5, .4, max(abs(q.x - .5), abs(q.y - .5)));
  if (u_solid > .5) {
    vec3 n = normalize(texture(u_form, t).xyz + vec3(0., 0., 1e-3));
    float f = clamp((t.y - .08) / .84, 0., 1.) * float(u_n); int i = clamp(int(f), 0, u_n - 1), j = min(i + 1, u_n - 1);
    vec3 c = mix(u_dye[i], u_dye[j], smoothstep(.55, 1., fract(f))) * 1.3 + .5 * pow(max(dot(n, normalize(vec3(-.42, .62, 1.35))), 0.), 90.);
    float a = smoothstep(.2, .8, texture(u_shape, t).r) * step(max(abs(e.x - .5), abs(e.y - .5)), .5);
    o = vec4(tone(c), 1.) * a; return;
  }
  // The heart keeps its true shape; only the glow around it wavers.
  vec2 w = vec2(noise(e * 2.6 + id + vec2(0., -u_time * .3)), noise(e * 3.2 + id + vec2(19., -u_time * .26))) - .5;
  vec2 a = texture(u_aura, vec2(q.x, 1. - q.y)).rg * border;
  vec2 far = texture(u_aura, vec2(q.x, 1. - q.y) + w * .11).rg * border;
  float mist = fbm((e - .5) * 2.2 + w * .8 + id + vec2(0., -u_time * .17));
  float core = a.r * a.r * (.62 + .6 * mist), halo = far.g * (.55 + .75 * mist);
  vec3 base = u_dye[0], pale = mix(base, vec3(.6, .3, 1.), .55);
  // Colour drifts between blue-violet and rose, so no two parts are quite the same.
  vec3 hue = mix(vec3(.12, .03, .95), vec3(.45, .05, .8), smoothstep(.3, .7, noise(e * 1.9 + id + u_time * .07) + (e.y - .5) * .25));
  float glow = 1. + .45 * u_beat + .55 * u_lit;
  vec3 body = mix(mix(base, hue, .55), pale, core * core * (.3 + .45 * u_lit)) * glow * .95;
  body += (texture(u_b1, v).rgb * .04 + texture(u_b2, v).rgb * .08) * core;
  // The violet corona that hugs the heart, as if it were already burning.
  float ring = smoothstep(.08, .95, texture(u_aura, (vec2(q.x, 1. - q.y) - .5) / 1.17 + .5 + w * .012).r) * border;
  vec3 corona = tone(mix(vec3(.09, .01, .9), vec3(.3, .06, 1.1), ring) * (.7 + .5 * ring + .25 * u_beat)) * ring * (.8 + .3 * mist) * (.62 + .38 * u_lit);
  float veil = clamp(core * .92 + halo * (.36 + .12 * u_beat), 0., 1.);
  vec4 s = texture(u_shape, t); float ink = s.g * u_glyph, shine = s.b * u_glyph * (.4 + .35 * u_beat);
  vec3 c = tone(body) * veil + tone(vec3(.6, .35, 1.)) * shine * .5 * (1. - ink);
  c += corona * (1. - veil * .85);
  float cover = max(veil * .92, ring * .85);
  o = vec4(mix(c, vec3(1., .98, 1.), ink * .96), mix(cover, 1., ink));
}`;
export const EMBER_VS = `#version 300 es
layout(location=0) in vec4 a_p; layout(location=1) in float a_k; uniform vec2 u_res; uniform float u_dpr; out vec2 k;
void main() { k = vec2(a_p.w, a_k); gl_PointSize = a_p.z * u_dpr * 5.; gl_Position = vec4(a_p.x / u_res.x * 2. - 1., 1. - a_p.y / u_res.y * 2., 0., 1.); }`;
export const EMBER_FS = `#version 300 es
precision highp float; in vec2 k; out vec4 o; uniform vec3 u_ink[3];
void main() {
  float d = length(gl_PointCoord - .5) * 2.; vec3 c = u_ink[int(k.y + .5)];
  o = vec4((mix(c, vec3(1.), .55) * smoothstep(.34, .12, d) + c * .3 * pow(max(1. - d, 0.), 2.5)) * k.x, 0.);
}`;

// The page burns away from a heart-shaped hole.
export const BURN = `${HEAD}${NOISE}
uniform float u_t, u_time; uniform vec2 u_res, u_at; uniform float u_from, u_to;
float d2(vec2 p) { return dot(p, p); }
float heart(vec2 p) {
  p.x = abs(p.x); p.y += .637; // the origin is the heart's centre of mass, so it grows evenly around it
  if (p.y + p.x > 1.) return sqrt(d2(p - vec2(.25, .75))) - sqrt(2.) / 4.;
  return sqrt(min(d2(p - vec2(0., 1.)), d2(p - .5 * max(p.x + p.y, 0.)))) * sign(p.x - p.y);
}
void main() {
  vec2 px = v * u_res - u_at; float size = mix(u_from, u_to, u_t * u_t * u_t);
  float d = heart(px / size) * size;
  float reach = min(14. + 90. * u_t, size * .13) * smoothstep(0., .3, u_t);
  d += (fbm(px / (40. + 60. * u_t) + vec2(0., -u_time * .9)) - .5) * reach * 1.6 + (noise(px / 11.) - .5) * 4. * smoothstep(0., .2, u_t);
  float hole = smoothstep(1., -1., d), rim = exp(-abs(d) / (3. + 7. * u_t)), haze = exp(-max(d, 0.) / (18. + 75. * u_t)), inner = exp(min(d, 0.) / (10. + 40. * u_t)) * hole;
  float live = smoothstep(0., .14, u_t); // the heart itself darkens into the hole
  vec3 c = vec3(.32, .08, .95) * (haze * .9 * (1. - hole) + inner * .75) + vec3(.95, .75, 1.) * rim * 1.15;
  float char = smoothstep(reach, 0., d) * .75;
  float a = clamp(max(hole, max(char, rim)), 0., 1.) * live;
  o = vec4(c * live, a);
}`;
