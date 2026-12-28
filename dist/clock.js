// The clock around the great heart while time stands still: its face as one texture. Red holds what stands still, green and
// blue two gears that turn against each other (see CLOCK in shaders.js).
// Numerals: outlines from Noto Serif CJK JP, Copyright Adobe, SIL Open Font License 1.1 (https://openfontlicense.org),
// centred on the origin, 1000 units per em.
const NUMERALS = {
  一: 'M320 -74L238 42L-468 42L-460 74L438 74C454 74 466 70 468 58C414 6 320 -74 320 -74ZM496 464',
  二: 'M-462 317L-454 345L432 345C448 345 458 340 462 329C410 283 324 216 324 216L248 317ZM-364 -247L-356 -218L332 -218C346 -218 358 -223 360 -234C310 -278 226 -345 226 -345L154 -247ZM498 409',
  三: 'M288 -405L216 -314L-419 -314L-411 -286L390 -286C404 -286 416 -291 418 -302C369 -344 288 -405 288 -405ZM211 -72L141 15L-351 15L-343 43L309 43C323 43 335 38 337 27C289 -13 211 -72 211 -72ZM339 284L265 377L-472 377L-464 405L443 405C458 405 469 400 472 389C422 346 339 284 339 284ZM495 413',
  四: 'M272 -351L272 405L292 405C332 405 388 379 388 370L388 -304C410 -308 422 -317 430 -325L318 -413L262 -351ZM-430 -351L-430 413L-410 413C-362 413 -316 385 -316 372L-316 -323L326 -323L326 -351L-306 -351L-430 -402ZM-366 289L-366 318L326 318L326 289ZM-186 -351C-188 -145 -182 21 -322 150L-310 165C-90 50 -80 -123 -74 -351ZM8 -351L8 16C8 82 18 104 92 104L140 104C236 104 268 83 268 42C268 23 262 10 238 -2L234 -102L224 -102C212 -61 200 -17 192 -6C188 1 182 2 176 3C170 4 160 4 150 4L126 4C112 4 110 0 110 -13L110 -318C110 -326 110 -339 110 -351ZM482 360',
  五: 'M-412 -328L-404 -298L386 -298C400 -298 412 -304 414 -314C368 -358 290 -420 290 -420L222 -328ZM-474 390L-466 420L446 420C460 420 470 414 474 404C432 360 356 294 356 294L290 390ZM-106 -328C-140 -130 -212 212 -264 402L-140 402C-92 214 -20 -124 18 -328ZM-364 -28L-356 0L210 0L210 -28ZM138 -28L138 406L256 406L256 18C278 14 290 6 298 -2L184 -90L128 -28ZM498 392',
  六: 'M-112 -472L-112 -223L10 -223L10 -431C38 -435 46 -445 48 -459ZM-502 -239L-494 -210L386 -210C400 -210 410 -215 414 -226C366 -268 286 -327 286 -327L216 -239ZM-240 -93C-294 106 -408 283 -524 389L-514 399C-348 318 -216 192 -124 -11C-100 -8 -86 -16 -82 -28ZM52 -75L42 -67C148 44 252 211 280 355C426 472 524 133 52 -75ZM452 358',
  七: 'M-175 -438L-175 312C-175 416 -126 438 0 438L133 438C357 438 413 416 413 358C413 334 402 320 362 304L358 134L347 134C322 216 302 276 287 298C278 312 268 316 250 316C229 318 191 318 144 318L13 318C-37 318 -54 310 -54 278L-54 -394C-28 -396 -19 -408 -18 -422ZM-470 -10L-457 16L445 -154C459 -156 469 -164 470 -174C411 -210 321 -260 321 -260L261 -148ZM500 394',
  八: 'M-231 -376L-222 -348L141 -348L141 -376ZM72 -376L72 -360C101 4 167 266 354 432C372 384 417 334 472 318L478 306C254 186 146 -56 101 -328C148 -332 183 -342 198 -358L85 -442L42 -376ZM-211 -218C-232 56 -314 296 -478 432L-467 442C-242 328 -128 110 -78 -162C-55 -164 -43 -174 -40 -186ZM495 374',
  九: 'M112 -214L112 322C112 401 134 424 224 424L300 424C432 424 476 402 476 354C476 333 470 321 440 307L436 147L426 147C408 213 390 278 380 299C374 310 368 312 358 313C350 314 332 314 312 314L256 314C234 314 228 308 228 292L228 -173C250 -176 260 -183 268 -190L158 -280L100 -214ZM-180 -467C-180 -82 -158 220 -476 452L-466 467C-42 272 -60 -37 -52 -423C-28 -427 -18 -437 -16 -452ZM-430 -214L-422 -185L172 -185L172 -214ZM496 378',
  十: 'M-70 -464L-70 464L-46 464C6 464 60 432 60 418L60 -414C92 -418 100 -430 102 -448ZM-468 -90L-460 -62L440 -62C454 -62 466 -68 468 -78C420 -124 336 -192 336 -192L262 -90ZM500 380',
};
const HOURS = ['十二', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一'], TAU = Math.PI * 2;

export function clockFace(gl) {
  const size = 1024, c = document.createElement('canvas'), h = size / 2; c.width = c.height = size;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, size, size); g.translate(h, h); g.scale(h, h);
  g.globalCompositeOperation = 'lighter';
  const line = (width, points) => { g.lineWidth = width / h; g.beginPath(); for (const [a, r] of points) g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); g.stroke(); };
  const loop = (width, points) => line(width, [...points, points[0], points[1]]);
  const ring = (r, width) => { g.lineWidth = width / h; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); };
  const gear = (n, inner, outer, width) => loop(width, Array.from({ length: n * 4 }, (_, i) => [((Math.floor(i / 4) + [0, 0.18, 0.5, 0.68][i % 4]) / n) * TAU, i % 4 === 1 || i % 4 === 2 ? outer : inner]));
  g.strokeStyle = g.fillStyle = '#f00';
  ring(0.975, 4); ring(0.945, 1.6); ring(0.8, 1.6);
  for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU; line(i % 5 ? 2 : 4, [[a, i % 5 ? 0.925 : 0.9], [a, 0.945]]); }
  HOURS.forEach((hour, i) => [...hour].forEach((numeral, j) => {
    const two = hour.length > 1, k = 0.072 / 1000;
    g.save(); g.rotate((i / 12) * TAU); g.translate((j - (hour.length - 1) / 2) * 0.066, -0.858); g.scale(two ? k * 0.85 : k, k); g.fill(new Path2D(NUMERALS[numeral])); g.restore();
  }));
  g.strokeStyle = '#0f0'; gear(48, 0.735, 0.775, 2.2); ring(0.7, 1.5);
  g.strokeStyle = '#00f'; gear(24, 0.62, 0.68, 2.2);
  for (const turn of [0, TAU / 12]) loop(1.5, Array.from({ length: 6 }, (_, i) => [(i / 6) * TAU + turn, 0.69]));

  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
