/*
  FILM BACKGROUND
  The dark of an unexposed film frame: deep black, fine moving grain, and warm light
  leaking in from the edges. It sits behind the page and never over photos or videos.
  One file, no libraries, no images. (It replaces hexagons.js.)

  FilmBackground({ ... })   all options are optional
    background  the black                          "#0b0b0c"
    leaks       how bright the light leaks are     1     (0 = none, 1.5 = strong)
    grain       how visible the film grain is      1     (0 = none, 2 = rough)
    speed       how fast the light drifts          1     (0 = still)
    seed        a number; every page looks a little different. Default: made from the page address

  Visitors who ask for reduced motion get a still picture.
  Without WebGL, the plain black with grain from style.css is shown.
*/
function FilmBackground(options) {
  const o = Object.assign({ background: "#0b0b0c", leaks: 1, grain: 1, speed: 1, seed: null }, options);
  if (o.seed === null) {
    const page = location.pathname.replace(/\.html$/, "");
    o.seed = 0;
    for (const ch of page) o.seed = (o.seed * 31 + ch.charCodeAt(0)) % 97;
  }

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "film";
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;

  const FRAGMENT = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform vec2 res;
    uniform vec3 base;
    uniform float time, scroll, seed, amount, grain, tick;

    float hash(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
    }

    // light that got in at one side of the frame: brightest at the very edge, uneven along it
    float edge(float d, float along, float width, float n) {
      float body = noise(vec2(along * 1.15 + n, time * .11 + n * 3.1));
      float w = width * (.42 + .9 * body);
      return exp(-pow(max(d, 0.) / w, 1.35)) * smoothstep(.18, .85, body);
    }

    // the way film overexposes: deep red first, then orange, then a pale amber
    vec3 burn(float x) {
      vec3 c = mix(vec3(0.), vec3(.40, .055, .045), smoothstep(0., .45, x));
      c = mix(c, vec3(.74, .24, .075), smoothstep(.35, .8, x));
      return mix(c, vec3(.95, .55, .26), smoothstep(.78, 1.15, x));
    }

    void main() {
      vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
      vec2 p = px / res.y;
      float wide = res.x / res.y, s = seed * 1.37;
      float unit = clamp(wide * .72, .3, 1.3);                  // leaks stay slim on phones
      p.x += .05 * (noise(p * 2.3 + s + time * .05) - .5);
      float y = p.y + scroll * .35;                       // the light moves slower than the page

      float l = edge(p.x, y, .20 * unit, s);
      float r = edge(wide - p.x, y, .21 * unit, s + 17.);
      float t = edge(p.y + .06, p.x + scroll * .2, .15, s + 41.) * .55;
      float haze = noise(vec2(p.x * .9 + s, y * .8 - time * .06)) * noise(vec2(p.x * .5 - time * .04, y * .6 + s + 9.));

      float x = (l + r * .9 + t) * .78 * amount;
      vec3 col = base + burn(x) * .56 * (1. - base);
      col += vec3(.085, .030, .026) * haze * amount;      // a breath of warmth, so the black is never flat

      // grain: two sizes, new for every film frame, strongest where there is some light
      vec2 g = px + vec2(hash(vec2(tick, 3.)), hash(vec2(7., tick))) * 311.;
      float n = (hash(g) - .5) * .7 + (noise(mat2(.8, .6, -.6, .8) * g * .62) - .5) * .6;
      float lum = dot(col, vec3(.3, .59, .11));
      col += n * grain * (.040 + .16 * lum);
      gl_FragColor = vec4(max(col, 0.), 1.);
    }`;

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const NAMES = ["res", "base", "time", "scroll", "seed", "amount", "grain", "tick"];
  let u = null, frame = 0, last = 0, clock = 0, tick = 0, lastY = -1;

  function rgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }
  function setup() {
    const compile = (type, source) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, source); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || "shader failed");
      return sh;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    u = {};
    for (const n of NAMES) u[n] = gl.getUniformLocation(prog, n);
  }
  function resize() {
    if (!u) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const k = Math.min(1, Math.sqrt(2400000 / (w * h || 1)));      // keeps the work per picture bounded on huge screens
    const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    gl.viewport(0, 0, cw, ch);
    draw();
  }
  function draw() {
    if (!u) return;
    lastY = window.scrollY;
    gl.uniform2f(u.res, canvas.width, canvas.height);
    gl.uniform3fv(u.base, rgb(o.background));
    gl.uniform1f(u.time, 20 + clock); gl.uniform1f(u.scroll, Math.max(0, lastY) / (window.innerHeight || 1));
    gl.uniform1f(u.seed, o.seed); gl.uniform1f(u.amount, o.leaks); gl.uniform1f(u.grain, o.grain);
    gl.uniform1f(u.tick, tick);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(now) {
    frame = 0;
    if (!u || document.hidden) return;
    if (now - last >= 40) {                                        // about 24 pictures a second, like film
      const dt = last ? Math.min((now - last) / 1000, .1) : 0;
      last = now;
      if (/\b(lb-open|film-open)\b/.test(document.documentElement.className)) { frame = requestAnimationFrame(loop); return; }   // covered by a photo or film: rest
      if (!still.matches) { clock += dt * o.speed; tick = Math.floor(clock * 12) % 240; draw(); }
      else if (window.scrollY !== lastY) draw();
    }
    frame = requestAnimationFrame(loop);
  }
  function wake() { if (!frame) { last = 0; frame = requestAnimationFrame(loop); } }

  try { setup(); } catch (err) { console.warn("FilmBackground: showing the plain background.", err); return null; }
  document.body.prepend(canvas);
  document.documentElement.classList.add("has-film");
  resize();
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", wake);
  canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); u = null; });
  canvas.addEventListener("webglcontextrestored", function () { setup(); resize(); wake(); });
  wake();

  return { canvas, set(changes) { Object.assign(o, changes); draw(); } };
}
