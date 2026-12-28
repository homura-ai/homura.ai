const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 v; out vec4 o;`;
// ease() is like smoothstep(0, 1, x), and sm() like smoothstep, but continuous in every derivative.
const NOISE = `
float ease(float x) { x = clamp(x, 1e-3, .999); return 1. / (1. + exp(clamp(1. / x - 1. / (1. - x), -40., 40.))); }
float sm(float a, float b, float x) { return ease((x - a) / (b - a)); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = vec2(ease(f.x), ease(f.y));
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.03 + 17.) * .3 + noise(p * 4.1 + 41.) * .15; }`;
const TONE = `
vec3 tone(vec3 c) { c = 1. - exp(-c * 1.25); return pow(c, vec3(1. / 2.2)); }`;

// Cubic B-spline sampling. Plain texture filtering joins straight segments; this has a continuous second derivative.
const SOFT = `
float soft(sampler2D t, vec2 uv) {
  vec2 n = vec2(textureSize(t, 0)), p = uv * n - .5, f = fract(p); p -= f;
  vec2 w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f * f + 3. * f * f * f) / 6., w3 = f * f * f / 6., w2 = 1. - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3, a = (p - .5 + w1 / g0) / n, b = (p + 1.5 + w3 / g1) / n;
  return g0.y * (g0.x * textureLod(t, a, 0.).r + g1.x * textureLod(t, vec2(b.x, a.y), 0.).r) + g1.y * (g0.x * textureLod(t, vec2(a.x, b.y), 0.).r + g1.x * textureLod(t, b, 0.).r);
}`;

// Heat to light. Palettes run from the cool edge to the hot core, in linear colour.
const RAMP = `vec3 ramp(vec3 c[4], float h) {
  vec3 k = mix(c[0], c[1], sm(.2, .62, h));
  k = mix(k, c[2], sm(.62, 1., h)); k = mix(k, c[3], sm(.98, 1.4, h));
  float a = sm(.0, .5, h);
  return k * (a * a * (.55 + .95 * h));
}`;
const VEIL = `
// The same light without an edge: one hue that only grows fainter as the heat falls.
vec3 veil(vec3 c[4], float h) {
  vec3 k = mix(mix(c[0], c[1], .75), c[2], ease((h - .25) / 1.2)); k = mix(k, c[3], ease((h - .9) / 1.3));
  k = max(mix(vec3(dot(k, vec3(.25, .6, .15))), k, 1.3), 0.); // faint light looks grey unless its colour is stronger
  return k * 2.5 * h * h / (h + .3);
}`;

// The black hole: a Schwarzschild one, seen from far away. u_hole is its centre in screen heights (y up), the radius of
// its shadow, and how far open it is. Distances here are in shadow radii, which are 3 * sqrt(3) / 2 horizon radii.
const LENS = `
uniform vec4 u_hole;
const float DEEP = 5.; // how far behind the hole the scene lies
// The angle light is turned by when it passes at 1 / x: the exact integral to within a hundredth of a radian.
float bend(float x) { return -log(1. - x) - x * (.2302 + x * (.0637 + x * (.0292 + x * .0167))) - .0604 * pow(x, 7.); }
// Where light seen at distance r left something that far behind the hole. Below 0 is across the hole, on its other side.
// Light turned by nearly a right angle or more never came from the scene.
float origin(float r, float deep) { return r - deep * tan(min(bend(min(1. / r, .999)), 1.5)); }
float seen(float r) { return sm(1.45, 1.25, bend(min(1. / r, .999))); }
// Things fall in beside the hole rather than behind it, so near it their light is less bent.
float behind(float s) { return DEEP * sm(2., 6., s); }
// Light that climbs out from r loses energy: blue goes first, and what was blue arrives as red, until that too is dark. It
// skips green on the way, or a violet heart, which a screen makes from red and blue, would turn grey before it reddens.
vec3 redshift(vec3 c, float r) {
  float g = sqrt(max(1. - 1. / (r * r), 1e-4)), by = -log(g) / .15; c = pow(max(c, 0.), vec3(2.2));
  c = vec3(mix(c.r, max(c.r, c.b), sm(0., 1.2, by)), c.g, c.b) * exp(-by * vec3(.2, 1.1, 1.3)) * g * g;
  return pow(c, vec3(1. / 2.2));
}`;

export const SCREEN_VS = `#version 300 es
out vec2 v; void main() { v = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(v * 2. - 1., 0., 1.); }`;
// A rotated square in CSS pixels, y down. q runs 0..1 with y up.
export const QUAD_VS = `#version 300 es
uniform vec2 u_res; uniform vec4 u_box; uniform float u_turn, u_grow; out vec2 v; out vec2 q; // u_grow makes room around it
void main() {
  q = (vec2(gl_VertexID & 1, gl_VertexID >> 1) - .5) * (1. + u_grow) + .5;
  vec2 d = (q - .5) * u_box.zw; float c = cos(u_turn), s = sin(u_turn);
  d = vec2(d.x * c + d.y * s, d.y * c - d.x * s);
  v = vec2(u_box.x + d.x, u_res.y - u_box.y + d.y) / u_res;
  gl_Position = vec4(v * 2. - 1., 0., 1.);
}`;

// Heat comes in four channels: first fire, second fire, hearts, cursor.
export const BED = `${HEAD}${NOISE}
uniform float u_mood, u_time, u_aspect, u_level, u_power, u_gradual;
void main() {
  vec2 p = vec2(v.x * u_aspect, v.y);
  float wide = mix(13., 8., clamp(u_mood * 1.3, 0., 1.));
  float n = fbm(vec2(p.x * wide, u_time * 1.15)), m = noise(vec2(p.x * wide * 3.1 + 9., u_time * 2.6));
  float tongue = sm(mix(.24, .38, u_level), .7, n * .75 + m * .32);
  float bed = sm(.018 + .05 * u_level, 0., v.y);
  // Fine flicker at the base stretches into filaments as it rises.
  float fine = noise(vec2(p.x * 34., u_time * 7.)) * .6 + noise(vec2(p.x * 80. + 5., u_time * 12.)) * .4;
  float mixed = .5 + .5 * sin(p.x * 27. + 1.3 * sin(p.x * 5.3 - u_time * .23) + u_time * .3) + .3 * (noise(vec2(p.x * 18., u_time * .6)) - .5);
  float side = mix(sm(.4, .6, mixed), clamp(mixed, 0., 1.), u_gradual);
  float heat = bed * (.25 + tongue * mix(1.2, .95, u_level)) * sm(.05, .7, fine + tongue * .12) * u_power;
  o = vec4(heat * (1. - side), heat * side, 0., 0.);
}`;
export const EMIT = `${HEAD.replace('in vec2 v;', 'in vec2 v; in vec2 q;')}${NOISE}
uniform sampler2D u_aura; uniform vec4 u_heat; uniform float u_time, u_seed, u_fine, u_whole;
void main() {
  if (u_whole > .5) {
    // A heart burns across its whole width, as separate tongues that flare, wander and die. The strength follows the
    // heart's own soft falloff, so the fire has no edge where it begins.
    float a = texture(u_aura, vec2(q.x, 1. - q.y)).r, id = u_seed * 53.;
    float x = q.x * u_fine + .9 * (noise(vec2(q.x * 3. + id, u_time * .7)) - .5);
    float tongue = noise(vec2(x * 2. + id, u_time * 1.5 + q.y * 2.)) * .65 + noise(vec2(x * 4.6 - id, u_time * 3.1 + q.y * 3.)) * .35;
    o = u_heat * a * a * (.12 + 1.5 * sm(.3, .8, tongue)) * mix(.35, 1., sm(.3, .62, q.y));
    return;
  }
  // A soft, uneven ember bed.
  float r = length(q - .5) * 2., n = fbm(q * u_fine + vec2(u_seed * 37., u_seed * 11. - u_time * .55 * u_fine));
  o = u_heat * exp(-r * r * 3.2) * sm(1., .7, r) * (.35 + 1.3 * n);
}`;
// Air near the black hole, as seen from outside: time runs slower the nearer it is (`lapse`, as for the hearts in fire.js),
// so what streams in piles up at the edge and never disappears. What is held there moves along with the hole (u_haul).
const DRIFT = `
uniform vec4 u_hole; uniform vec2 u_haul; uniform sampler2D u_vel; uniform float u_aspect;
float lapse(vec2 at) { return u_hole.w > 0. ? max(1. - u_hole.z / (length(vec2(at.x * u_aspect, at.y) - u_hole.xy) + 1e-5), 0.) : 1.; }
vec2 drift(vec2 at) { return mix(u_haul, texture(u_vel, at).xy, lapse(at)); }`;
// Air let go by the hole expands: u_swell is where (in screen heights), how many times its own volume a second, and how
// wide. Air that expands cools by the 0.4th power of its volume, as it does work on the air around it.
const SWELL = `
uniform vec4 u_swell;
float swelling(vec2 p) { vec2 d = (p - u_swell.xy) / u_swell.w; return u_swell.z * exp(-dot(d, d)); }`;
export const ADVECT = `${HEAD}${DRIFT}
uniform sampler2D u_src; uniform float u_dt;
// Follow the flow through its midpoint, so curved paths stay smooth.
void main() {
  vec2 k = u_dt / vec2(u_aspect, 1.), m = v - .5 * k * drift(v);
  o = texture(u_src, v - k * drift(m));
}`;
// MacCormack step: advect forward, back, and correct the blur, so the flames keep their fine edges.
export const SHARPEN = `${HEAD}${NOISE}${DRIFT}${SWELL}
uniform sampler2D u_src, u_fwd, u_back, u_emit, u_was; uniform vec4 u_cool, u_keep; uniform float u_dt, u_level, u_time, u_mood, u_flow; uniform vec2 u_px;
void main() {
  vec2 k = u_dt / vec2(u_aspect, 1.), at = v - k * drift(v - .5 * k * drift(v)); float dt = u_dt * lapse(v); // it burns down slower there too
  vec4 c = texture(u_fwd, v) + vec4(.3, .3, .2, .2) * (texture(u_src, v) - texture(u_back, v));
  vec2 g = (floor(at / u_px - .5) + .5) * u_px;
  vec4 a = texture(u_src, g), b = texture(u_src, g + vec2(u_px.x, 0.)), d = texture(u_src, g + vec2(0., u_px.y)), e = texture(u_src, g + u_px);
  c = clamp(c, min(min(a, b), min(d, e)), max(max(a, b), max(d, e)));
  vec4 cool = u_cool;
  cool.xy *= 1. + 5. * sm(u_level * .95, u_level * 1.7 + .05, v.y);
  vec2 off = vec2(v.x * u_aspect, v.y) - u_hole.xy; float fall = length(off);
  cool.xy *= 1. - .75 * u_hole.w * exp(-2.5 * fall * fall); // the fire lasts longer on its way into the hole
  cool.z *= 1. + .45 * u_hole.w * exp(-6. * fall * fall); // the hearts' own flames, all drawn together there, would drown it
  // Uneven cooling eats holes into the flames, so they lick and tear.
  vec2 p = vec2(v.x * u_aspect, v.y) * mix(15., 6.5, u_mood) - vec2(0., u_flow);
  float gap = noise(p) * .6 + noise(p * 2.7 + 7.) * .4;
  cool *= .3 + 3.2 * gap * gap;
  c = max(c - dt * (cool * (.55 + .45 * c) + 4. * max(c - .95, 0.)), 0.);
  // Everything burns continuously while the air moves, so follow the air along its path through this step, heating it bit by
  // bit from what burns there and then (u_was is the end of the last step). Two halves of a step add up to the whole, so
  // steps leave no seams. Air that rushes past is heated less. Where the two fires meet they share their heat.
  vec4 fresh = vec4(0.); vec2 fire = c.xy; float part = 1. - exp(-u_dt * 90. / 12.);
  for (int i = 0; i < 12; i++) {
    float t = (float(i) + hash(gl_FragCoord.xy + u_time)) / 12.; vec2 p = mix(at, v, t); vec4 e = mix(texture(u_was, p), texture(u_emit, p), t); fresh += e / 12.;
    float all = fire.x + fire.y, more = all + max(e.x + e.y - all, 0.) * part; fire += max(e.xy - fire, 0.) * part; fire *= more / max(fire.x + fire.y, 1e-4);
  }
  o.xy = fire;
  // The hearts' and cursor's flames have no contour: they spread a little as they travel and lose a share of their
  // heat rather than a fixed amount, so they thin out forever instead of stopping, at their root as much as their tip.
  vec2 near = vec2(0.); for (int i = 0; i < 8; i++) { float w = float(i) * .7854; near += texture(u_src, at + vec2(cos(w), sin(w)) * u_px * 2.2).zw; }
  vec2 soft = mix(texture(u_fwd, v).zw, near / 8., 1. - exp(-dt * 34.));
  o.zw = soft * exp(-dt * cool.zw) + fresh.zw * (1. - exp(-dt * 13.)) * .62;
  o *= exp(-.4 * u_dt * swelling(vec2(v.x * u_aspect, v.y)));
  o *= u_keep; // the home page has only the cursor's flame
}`;
export const FORCE = `${HEAD}${NOISE}
uniform sampler2D u_vel, u_heat; uniform float u_mood, u_dt, u_aspect, u_time, u_wind, u_level; uniform vec2 u_px;
uniform vec4 u_hand; uniform vec4 u_hole; uniform vec4 u_blast; // xy, then velocity / xy, strength, radius
float curl(vec2 p) {
  return texture(u_vel, p + vec2(u_px.x, 0.)).y - texture(u_vel, p - vec2(u_px.x, 0.)).y
       - texture(u_vel, p + vec2(0., u_px.y)).x + texture(u_vel, p - vec2(0., u_px.y)).x;
}
void main() {
  vec2 u = texture(u_vel, v).xy; vec4 h = texture(u_heat, v);
  float hot = min(h.x + h.y + h.z + h.w, 1.3);
  vec2 g = vec2(abs(curl(v + vec2(u_px.x, 0.))) - abs(curl(v - vec2(u_px.x, 0.))), abs(curl(v + vec2(0., u_px.y))) - abs(curl(v - vec2(0., u_px.y))));
  float w = curl(v);
  u += u_dt * 4. * (g / (length(g) + 1e-4)).yx * vec2(1., -1.) * w;
  vec2 p = vec2(v.x * u_aspect, v.y);
  u.y += u_dt * hot * mix(1.7, 3.1, u_level);
  u.y += u_dt * (h.z * 2.3 + h.w) * 1.6;
  float k = mix(20., 8., u_mood);
  u += u_dt * (hot - .45 * min(h.z, hot)) * 11. * (vec2(noise(p * k + vec2(0., -u_time * 2.6)), noise(p * k + vec2(31., -u_time * 2.6))) - .5) * vec2(1.5, .7);
  // Small flames flicker on their own finer scale.
  u += u_dt * (h.z + h.w) * 7. * (vec2(noise(p * 34. + vec2(7., -u_time * 4.)), noise(p * 34. + vec2(53., -u_time * 4.))) - .5) * vec2(1., .6);
  u.x *= exp(-u_dt * 3.5 * min(h.z, 1.));
  u.x += u_dt * u_wind * hot;
  vec2 d = p - u_hand.xy; u = mix(u, u_hand.zw, exp(-dot(d, d) * 900.) * min(1., length(u_hand.zw) * 1.5) * .5);
  d = p - u_blast.xy; float r = length(d) + 1e-3;
  u += d / r * u_blast.z * sm(u_blast.w, 0., r) * u_dt;
  d = u_hole.xy - p; r = length(d) + .04; u += u_hole.w * u_dt * (d * 1.1 + vec2(-d.y, d.x) * .4) / (r * r) * sm(1.3, .1, r) * 1.1; // in, and round and round
  // Nothing drives the air as a whole sideways, but little stops it either: a chance push would grow into a gale across the
  // screen. So each height's overall wind dies down soon, and only what differs from it, the swirls, goes on.
  float gale = 0.; for (int i = 0; i < 16; i++) gale += texture(u_vel, vec2((float(i) + .5) / 16., v.y)).x / 16.;
  u.x -= gale * (1. - exp(-u_dt * 6.));
  // Thin air: slow swirls lose little to its viscosity and go on for long, while fast winds are held back by their own
  // turbulence, which grows with their speed. Without that the whole sky would end up as one gale.
  u *= exp(-u_dt * (.21 + 1.9 * length(u)));
  o = vec4(clamp(u, -3., 3.), 0., 1.);
}`;
export const DIVERGE = `${HEAD}${SWELL}
uniform sampler2D u_vel, u_heat; uniform vec2 u_px; uniform float u_aspect; uniform vec4 u_hole;
// Fire draws air in, which pinches its tongues to points. All the air around streams towards the hole.
void main() { vec4 h = texture(u_heat, v); vec2 d = (vec2(v.x * u_aspect, v.y) - u_hole.xy) / (u_hole.z + 1e-4); o = vec4((80. * u_hole.w * exp(-dot(d, d)) - swelling(vec2(v.x * u_aspect, v.y))) * u_px.y + (min(h.x + h.y + h.w * .2, 1.) - .9 * min(h.z, 1.)) * 1.5 * u_px.y + .5 * (texture(u_vel, v + vec2(u_px.x, 0.)).x - texture(u_vel, v - vec2(u_px.x, 0.)).x + texture(u_vel, v + vec2(0., u_px.y)).y - texture(u_vel, v - vec2(0., u_px.y)).y)); }`;
export const JACOBI = `${HEAD}
uniform sampler2D u_p, u_div; uniform vec2 u_px;
void main() {
  float e = step(u_px.x, v.x) * step(v.x, 1. - u_px.x) * step(v.y, 1. - u_px.y);
  o = vec4(e * .25 * (texture(u_p, v + vec2(u_px.x, 0.)).r + texture(u_p, v - vec2(u_px.x, 0.)).r + texture(u_p, v + vec2(0., u_px.y)).r + texture(u_p, v - vec2(0., u_px.y)).r - texture(u_div, v).r));
}`;
export const PROJECT = `${HEAD}
uniform sampler2D u_p, u_vel; uniform vec2 u_px;
void main() {
  vec2 g = vec2(texture(u_p, v + vec2(u_px.x, 0.)).r - texture(u_p, v - vec2(u_px.x, 0.)).r, texture(u_p, v + vec2(0., u_px.y)).r - texture(u_p, v - vec2(0., u_px.y)).r);
  o = vec4(texture(u_vel, v).xy - .5 * g, 0., 1.);
}`;

// How much flame is on each heart, and how the air moves there: one pixel per heart, averaged over two rings around its middle.
export const PROBES = 64;
export const PROBE = `${HEAD}
uniform sampler2D u_heat, u_vel; uniform vec4 u_count, u_spot[${PROBES}]; // centre, then ring radius, all in 0..1 screen units
void main() {
  vec4 s = u_spot[int(gl_FragCoord.x)]; float sum = 0., fire = 0.; vec2 air = vec2(0.);
  for (int i = 0; i < 16; i++) {
    float a = float(i) * .7854 + .39, r = i < 8 ? 1. : .5;
    vec4 h = texture(u_heat, s.xy + vec2(cos(a), sin(a)) * s.zw * r);
    sum += min(dot(h, u_count), 1.); fire += min(h.x + h.y, 1.); air += texture(u_vel, s.xy + vec2(cos(a), sin(a)) * s.zw * r).xy;
  }
  o = vec4(sum / 16., air / 16. / 6. + .5, fire / 16.); // the air moves at up to 3 screen heights a second either way
}`;

// Heat to light. Palettes run from the cool edge to the hot core, in linear colour.
export const GLOW = `${HEAD}${NOISE}
uniform sampler2D u_heat; uniform vec3 u_one[4], u_two[4], u_vio[4], u_vio2[4]; uniform float u_time, u_level, u_gradual, u_mood, u_flow;
${DRIFT}${RAMP}${VEIL}
void main() {
  vec4 h = texture(u_heat, v); vec2 u = texture(u_vel, v).xy;
  // Thin bright sheets inside the flames, leaning with the flow and rising with it.
  vec2 p = vec2(v.x * u_aspect, v.y); p.x -= tanh(u.x / (sqrt(u.y * u.y + .02) + .3) / 1.5) * .075;
  float k = mix(1.7, 1., u_mood);
  vec2 a = vec2(p.x * 9. * k, (p.y * k - u_flow) * 2.6); a.x += 1.5 * (noise(vec2(p.x * 5. * k, (p.y * k - u_flow * .8) * 4.)) - .5) + 1.2 * h.x;
  float n1 = 2. * noise(a) - 1., n2 = 2. * noise(a * vec2(2.7, 1.9) + 13.) - 1., sheet = exp(-1.7 * n1 * n1), fine = exp(-1.7 * n2 * n2);
  h.xy *= .36 + .48 * sheet * sheet + .26 * fine * fine * (.4 + sheet);
  h.xy *= mix(.95, .76, u_level); h.zw *= .8;
  if (u_hole.w > 0.) {
    // Air that falls towards the hole slows down and so is squeezed, as many times as its time runs slow, and heats up by
    // the 0.4th power of that: flames burn hotter, and plain air begins to glow, in two arms that wind inwards.
    vec2 d = vec2(v.x * u_aspect, v.y) - u_hole.xy; float r = length(d) / (u_hole.z + 1e-5) + 1e-3;
    float hotter = pow(max(lapse(v), .02), -.4 * u_hole.w), arm = .5 + .5 * sin(2. * atan(d.y, d.x) + 5. * log(r) + u_time * 3.);
    h = (h * hotter + vec4(1. - arm, arm, 0., 0.) * .75 * (hotter - 1.) * (.7 + .6 * noise(vec2(9. * log(r) + u_time * 5., arm * 3.)))) * mix(1., sm(.9, 1.1, r), u_hole.w);
  }
  float fire = h.x + h.y, s = fire > 1e-4 ? h.y / fire : 0.;
  s = mix(sm(.4, .6, s), s, u_gradual); // stripes, or one fire shading into the other
  vec3 c = mix(ramp(u_one, fire), ramp(u_two, fire), s) 
    + mix(veil(u_vio, h.z), veil(u_vio2, h.z), sm(.05, .95, noise(vec2(v.x * u_aspect * 13., (v.y - u_time * .16) * 5.))));
  o = vec4(c, 1.);
}`;
// The cursor's flame, drawn over whatever page is showing.
export const HAND = `${HEAD}${NOISE}${TONE}${VEIL}${LENS}
uniform sampler2D u_heat; uniform vec3 u_one[4], u_two[4]; uniform vec2 u_hand; uniform float u_aspect, u_time;
void main() {
  float h = texture(u_heat, v).w * .8;
  float t = sm(.2, .8, .5 + (v.x - u_hand.x) * u_aspect * 8. + .9 * (noise(vec2(v.x * u_aspect, v.y - u_time * .3) * 14.) - .5));
  vec3 c = tone(mix(veil(u_one, h), veil(u_two, h), t));
  if (u_hole.w > 0.) { float r = length(vec2(v.x * u_aspect, v.y) - u_hole.xy) / (u_hole.z + 1e-5); c = redshift(c, max(r, 1.)) * sm(1., 1.12, r); }
  o = vec4(c, max(c.r, max(c.g, c.b)) * .6);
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
const EDGE = `
uniform sampler2D u_edge; uniform float u_turn;
// Distance to the hearts' own outline, with its tip and notch rounded into curves.
float heart(vec2 p) { vec2 q = clamp(p, -1.45, 1.45); return soft(u_edge, vec2(q.x, -q.y) / 3. + .5) + length(p - q); }
// Turned the way the great heart is turned.
vec2 turned(vec2 p) { float c = cos(u_turn), s = sin(u_turn); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
// How far p is outside the burning ring, which wavers. t is how far the ring has come, from 0 to 1.
float outside(vec2 p, float size, float t, float time) {
  return heart(p / size) * size + (noise(p / (size * .42) + vec2(0., -time * .45)) - .5) * size * .07 * ease(t / .5);
}
// What is inside the ring, up to where it glows brightest.
float within(float d, float size) { return 1. / (1. + exp(clamp(d / (size * .05) * 4., -40., 40.))); }`;
// For the recording in past.js: heat in eight bits, and back again somewhere between two pictures.
export const PACK = `${HEAD}
uniform sampler2D u_src;
void main() { o = sqrt(texture(u_src, v) / 3.); }`;
export const BLEND = `${HEAD}
uniform sampler2D u_a, u_b; uniform float u_k;
void main() { o = mix(texture(u_a, v), texture(u_b, v), u_k); }`;
export const UNPACK = `${HEAD}
${DRIFT}
uniform sampler2D u_a, u_b, u_va, u_vb, u_now; uniform float u_k, u_span, u_fresh;
void main() {
  vec2 went = mix(u_haul, mix(texture(u_va, v).xy, texture(u_vb, v).xy, u_k), lapse(v)) / vec2(u_aspect, 1.) * u_span;
  vec4 a = texture(u_a, v - went * u_k), b = texture(u_b, v + went * (1. - u_k));
  o = mix(texture(u_now, v), mix(a * a, b * b, u_k) * 3., u_fresh);
}`;
// The fire on the screen.
// Light is bent as it passes the hole, and none comes back from within: the scene beside it is pushed outwards, and seen
// again, mirrored, on the other side.
export const FINAL = `${HEAD}${NOISE}${TONE}${LENS}
uniform sampler2D u_glow, u_bloom; uniform float u_time, u_aspect;
// The scene's light at a place given from the hole's middle, in its radii. Past the edges of the screen it goes on as its
// own mirror image, and fades.
vec3 fire(vec2 p) {
  vec2 at = (u_hole.xy + p * u_hole.z) / vec2(u_aspect, 1.), past = max(abs(at - .5) - .5, 0.); at = 1. - abs(1. - mod(at, 2.));
  return (texture(u_glow, at).rgb + texture(u_bloom, at).rgb * .045) * exp(-3. * dot(past, past));
}
void main() {
  vec3 c = vec3(0.); float halo = 0.;
  if (u_hole.w > 0.) {
    vec2 away = (vec2(v.x * u_aspect, v.y) - u_hole.xy) / u_hole.z; float r = length(away) + 1e-3, wide = fwidth(r);
    // What is near the hole is seen in place, reddened: "from" is where the light seen here set out.
    float from = r; for (int i = 0; i < 5; i++) from = origin(r, behind(max(from, 0.)));
    c = redshift(tone(fire(away / r * from)), max(from, 1.)) * sm(1., 1.12, r);
    // The rest of the scene is seen once more across the hole. It is squeezed into a few pixels there, so each takes the
    // average of what falls in it.
    vec3 across = vec3(0.);
    for (int i = 0; i < 8; i++) { float near = max(r + (float(i) - 3.5) / 8. * wide * 1.5, 1e-3), far = origin(near, DEEP); across += fire(away / r * far) * seen(near) * sm(-2., -6., far) / 8.; }
    c = 1. - (1. - c) * (1. - tone(across));
    // The light that went round and round before it got away.
    float x = (r - 1.05) / .13; halo = exp(.05 - sqrt(x * x + .0025)) * sm(.94, 1.03, r) * u_hole.w;
  } else c = tone(texture(u_glow, v).rgb + texture(u_bloom, v).rgb * .045);
  c = 1. - (1. - c) * exp(-(vec3(.75, .3, 1.5) * halo * halo + 2.6 * pow(halo, 16.)));
  o = vec4(c + (hash(gl_FragCoord.xy + fract(u_time) * 61.) - .5) / 160., 1.);
}`;
// A heart is one shape. Its opacity is highest in the middle and falls smoothly to nothing. The cursor's heart is
// the same shape and fade, wearing the fire's colours.
export const HEART_ROOM = 2; // the quad is this much wider than the heart, to hold the fade
export const HEART_FS = `${HEAD.replace('in vec2 v;', 'in vec2 v; in vec2 q;')}${NOISE}${TONE}${SOFT}${LENS}
uniform vec2 u_res; uniform vec4 u_box; uniform float u_turn;
uniform sampler2D u_shape, u_aura; uniform vec3 u_dye[7], u_next[7]; uniform int u_n, u_m; uniform float u_turned, u_many; uniform float u_glyph, u_lit, u_beat, u_solid, u_gradual, u_clear, u_fade, u_star, u_dim; uniform vec3 u_vio[4], u_rest;
// The cursor's stripes. Gradual: every colour spreads softly over its neighbours. Striped: each keeps to its band.
vec3 flag(vec3 dye[7], int n, float y) {
  float f = (y - .226) / mix(.6, .66, u_gradual); f = mix(clamp(f, 0., 1.), f, u_gradual); // every stripe lands where the heart is solid enough to show it
  float spread = mix(.08, .62, u_gradual), g = mix(floor(f * float(n) * .999), f * float(n - 1), u_gradual), sum = 0.;
  vec3 c = vec3(0.);
  for (int i = 0; i < n; i++) { float k = (g - float(i)) / spread, w = exp(-.5 * k * k); c += dye[i] * w; sum += w; }
  return c / max(sum, 1e-6);
}
void main() {
  vec2 q = q; float r = 0.;
  if (u_hole.w > 0.) {
    // Seen past the hole: bent like the fire behind it, and once near, drawn out towards it by the tide.
    vec2 mid = u_hole.xy * u_res.y, own = vec2(u_box.x, u_res.y - u_box.y), away = v * u_res - mid; float size = u_hole.z * u_res.y + 1e-3;
    r = length(away) / size; if (r < 1.001) discard;
    float s = length(own - mid) / size, deep = behind(s), from = origin(r, deep) + .35 * (1. - deep / DEEP) / (r * r);
    vec2 d = mid + away / r * from - own; float c = cos(u_turn), n = sin(u_turn);
    q = vec2(d.x * c - d.y * n, d.x * n + d.y * c) / u_box.zw + .5;
    if (max(abs(q.x - .5), abs(q.y - .5)) > .5 || from < -7.) discard;
  }
  vec2 e = (q - .5) * ${HEART_ROOM.toFixed(2)} + .5, t = vec2(e.x, 1. - e.y);
  vec4 s = texture(u_shape, t);
  // Solid in the middle, then fading outwards along the heart's own shape.
  vec2 mid = e - vec2(.5);
  float a = soft(u_aura, vec2(q.x, 1. - q.y));
  a *= 1. + (hash(gl_FragCoord.xy) - .5) * .012; // hides the 256 steps of the screen's own brightness
  if (u_solid > .5) {
    vec3 dye = mix(flag(u_dye, u_n, t.y), flag(u_next, u_m, t.y), u_turned);
    o = vec4(pow(dye, vec3(1. / 2.2)), 1.) * a * u_fade; return;
  }
  // Hearts wear their own fire's colours: a calm one at rest, a brighter one when lit.
  vec3 c = mix(u_rest, pow(u_vio[2], vec3(1. / 2.2)), u_lit); c = min(c * (1. + .13 * u_beat), 1.);
  // A lit heart is a little deeper in the middle, so the glyph stands out, but always brighter than one at rest.
  c = mix(c, pow(u_vio[1], vec3(1. / 2.2)), a * a * .22 * u_lit);
  // With a palette of many colours it is striped from top to bottom like the flag.
  vec3 many = pow(mix(flag(u_dye, u_n, t.y), flag(u_next, u_m, t.y), u_turned), vec3(1. / 2.2));
  many *= 1. - .15 * min(many.r, min(many.g, many.b)); // whites a little dimmer, or the sign would vanish in them
  c = mix(c, min(mix(many, vec3(1.), .1 + .08 * u_lit) * (1. + (.13 * u_beat + .1 * u_lit)), 1.), u_many);

  // The glyph is the same light, only paler: soft-edged like the heart, and melting into it as it thins outwards.
  float ink = s.g;
  // The glyph thins outwards more steeply than the heart, down to half of itself at the stroke tips.
  vec2 hub = e - vec2(.5, .4676);
  float melt = .5 + .5 / (1. + exp((dot(hub, hub) - .0157) / .0025));
  vec3 pale = mix(c, vec3(1., .985, 1.), .94);
  c = mix(c, pale, (1. - (1. - ink) * exp(-s.b * 1.1)) * melt * u_glyph);
  if (r > 0.) { a *= sm(1., 1.12, r) * mix(1., seen(r), behind(length(vec2(u_box.x, u_res.y - u_box.y) - u_hole.xy * u_res.y) / (u_hole.z * u_res.y + 1e-3)) / DEEP); c = redshift(c, r); }
  // The one that leads a flight (u_star) glows white, with its own colour as a halo around it, and the rest are dimmer.
  float far = length(q - .5), halo = u_star * (.55 * exp(-far * far * 9.) + .35 * exp(-far * far * 3.)) * sm(1.2, .5, far);
  vec3 own = c; c = mix(c, vec3(1., .97, 1.), .85 * u_star * a);
  a *= 1. - u_dim;
  o = vec4(c * a + own * halo * (1. - a), a * (1. - u_clear)); // u_clear is how much of the fire behind shows through

}`;
export const EMBER_VS = `#version 300 es
precision highp float;${NOISE}${LENS}
layout(location=0) in vec4 a_p; layout(location=1) in float a_k; uniform vec2 u_res; uniform float u_dpr; out vec2 k; out float near;
void main() {
  k = vec2(a_p.w, a_k); near = 0.; vec2 p = vec2(a_p.x, u_res.y - a_p.y);
  if (u_hole.w > 0.) {
    vec2 mid = u_hole.xy * u_res.y, away = p - mid; float size = u_hole.z * u_res.y + 1e-3, s = length(away) / size + 1e-3;
    p = mid + away * .5 * (1. + sqrt(1. + 3.08 * behind(s) / (s * s))); near = max(s, 1.); // a point's image outside the ring
  }
  gl_PointSize = a_p.z * u_dpr * 5.; gl_Position = vec4(p / u_res * 2. - 1., 0., 1.);
}`;
export const EMBER_FS = `#version 300 es
precision highp float;${NOISE}${LENS} in vec2 k; in float near; out vec4 o; // near: how far from the hole, if there is one
 uniform vec3 u_ink[3];
void main() {
  float d = length(gl_PointCoord - .5) * 2.; vec3 c = u_ink[int(k.y + .5)];
  o = vec4((mix(c, vec3(1.), .55) * sm(.34, .12, d) + c * .3 * exp(-d * d * 5.) * sm(1., .6, d)) * k.x, 0.);
  if (near > 0.) o.rgb = redshift(o.rgb, near);
}`;

// The scene shows only through a burning heart-shaped hole; the other page is underneath. Red, green and blue
// are the light of the burning edge, alpha is how much of the scene remains.
export const BURN = `${HEAD}${NOISE}${SOFT}
${EDGE}
uniform float u_t, u_time; uniform vec2 u_res, u_at; uniform float u_from, u_to;
void main() {
  // Grows by the same proportion every moment, so opening and closing are exact mirrors of each other.
  vec2 px = turned(v * u_res - u_at);
  float size = u_from * pow(u_to / u_from, u_t);
  float d = outside(px, size, u_t, u_time), glow = size * .05;
  // The edge is a glow like the hearts' own, and it is fully transparent at its smallest, which is still outside the heart.
  float light = ease(u_t / .16) * ease((1. - u_t) / .15), scene = ease(u_t / .16);
  float hole = within(d, size);
  // The ring's light is one sharp peak, like a pointed bell curve: white at the very tip, violet down its long sides.
  float x = d / glow, peak = exp(.05 - sqrt(x * x * .8 + .0025)), tip = pow(peak, 22.);
  vec3 ring = 1. - exp(-(vec3(.62, .2, 1.5) * peak * peak + vec3(.3, .1, .75) * peak + 3.2 * tip));
  o = vec4(ring * light, hole * scene);
}`;

// The clock (its face is in clock.js). It unfurls clockwise from the top as u_on goes from 0 to 1, inside the
// burning ring, which uncovers it on its way out and covers it on its way back: u_ring is the ring's size in pixels, how far it has come and the time it wavers by. The hands and gears
// go by the fire's own time: they stand still with it, and run backwards when it does (u_back, which also warms the light).
export const CLOCK = `${HEAD.replace('in vec2 v;', 'in vec2 v; in vec2 q;')}${NOISE}${SOFT}
${EDGE}
uniform sampler2D u_face; uniform float u_on, u_time, u_back; uniform vec3 u_rest, u_ring; uniform vec2 u_res, u_at; uniform vec4 u_box;
const float TAU = 6.2831853;
float face(vec2 p, float turn, int part, float blur) { float c = cos(turn), s = sin(turn); p = vec2(p.x * c - p.y * s, p.x * s + p.y * c); return textureLod(u_face, vec2(p.x, -p.y) * .5 + .5, blur)[part]; }
float hand(vec2 p, float turn, float from, float to, float wide) {
  vec2 u = vec2(sin(turn), cos(turn)); float k = (dot(p, u) - from) / (to - from), side = abs(p.x * u.y - p.y * u.x);
  return k < 0. || k > 1. ? 0. : sm(.006, -.002, side - wide * (1. - k) * sm(0., .12, k));
}
void main() {
  vec2 px = v * u_res - u_at, p = px * 2. / u_box.z; float r = length(p); if (r > 1.) discard; // upright, however the heart and its ring are turned
  float shown = within(outside(turned(px), u_ring.x, u_ring.y, u_ring.z), u_ring.x) * ease(u_ring.y / .16), turn = atan(p.x, p.y) / TAU, drawn = sm(0., .12, u_on * 1.12 - turn - step(turn, 0.)), fine = max(log2(length(vec2(dFdx(p.x), dFdy(p.x))) * 512.), 0.);
  p /= mix(.82, 1., u_on); // it opens out a little as it does
  float lines = 0., glow = 0., a = -u_time * .16, b = u_time * .24;
  lines = face(p, 0., 0, fine) * .95 + face(p, a, 1, fine) * .55 + face(p, b, 2, fine) * .6;
  glow = face(p, 0., 0, 4.5) + face(p, a, 1, 4.5) * .6 + face(p, b, 2, 4.5) * .6;
  glow *= sm(1., .97, length(p));
  float hands = hand(p, u_time * TAU / 10., .5, .92, .017) + hand(p, u_time * TAU / 120., .5, .76, .026);
  vec3 c = mix(u_rest, vec3(1., .55, .8), u_back * .8);
  o = vec4((c * (lines * 1.5 + glow * 1.1) + vec3(1., .94, 1.) * hands * 1.2) * drawn, min((lines + hands) * drawn * .6, 1.) + sm(1., .8, r) * .3) * shown;
}`;
