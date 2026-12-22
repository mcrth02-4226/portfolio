/*
  HEXAGON BACKGROUND
  A quiet honeycomb of dark glass over slowly drifting light, made to sit behind
  photographs. The hexagon edges glow softly near the mouse and fade once it has
  moved on. One file, no libraries, no images.

  HOW TO ADD IT TO A WEBSITE (notes for Claude or a developer)
  1. Save this file as hexagons.js and load it with a script tag (src="hexagons.js")
  2. Behind the whole page:      HexBackground();
     Behind one section only:    HexBackground({ target: "#hero" });
  3. Page content sits on top automatically (the canvas is z-index -2 and ignores
     clicks). Page wrappers must have a transparent background or they will cover it.
     The hexagons are dark, so use light text.
  4. React, Next, Vue: call it once after mount and call destroy() on unmount.
       useEffect(() => { const hex = HexBackground(); return () => hex.destroy(); }, []);
     With a bundler, add this as the last line: export default HexBackground;

  OPTIONS (all optional)
    colors      three light colours           ["#6fd3bf", "#7f83e6", "#d583bb"]
    background  dark base colour              "#04060d"
    size        hexagon width in px           120
    reach       cursor reach, in hexagons     2
    strength    how strongly cells react      1     (0 = none, 2 = bold)
    speed       speed of the drifting light   1     (0 = still)
    target      element or selector           whole page

  Change options later:  const hex = HexBackground(); hex.set({ size: 90 });
  Visitors who ask for reduced motion get still light.
  Without WebGL the plain background colour is shown.
*/
function HexBackground(options) {
  const o = Object.assign({
    colors: ["#6fd3bf", "#7f83e6", "#d583bb"], background: "#04060d",
    size: 120, reach: 2, strength: 1, speed: 1, target: null
  }, options);

  const host = typeof o.target === "string" ? document.querySelector(o.target) : o.target;
  if (o.target && !host) throw new Error("HexBackground: target not found: " + o.target);
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;left:0;top:0;width:100%;height:" + (host ? "100%" : "100vh") + ";z-index:-2;pointer-events:none;display:block;background:" + o.background;
  if (host) {
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    host.style.isolation = "isolate";           // keeps the negative z-index inside this section
  }
  (host || document.body).prepend(canvas);

  const FRAGMENT = `precision highp float;
    uniform sampler2D cells;                    // r = how awake each hexagon is, 0 to 1
    uniform vec2 res, mouse, grid, origin;
    uniform float time, size, scroll, shift;    // scroll = page position of the canvas top; shift = hexagon rows above it
    uniform float vh;                           // viewport height in canvas pixels
    uniform float plain;                        // 1 = no hexagons, just black with light leaks
    uniform vec2 par;                           // where the mouse is, -0.5 to 0.5, heavily eased
    uniform vec3 c1, c2, c3, base;
    const vec2 s = vec2(1., 1.7320508);

    float hash(vec2 p) {
      p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33);
      return fract((p.x + p.y) * p.x);
    }
    // a band of light: crisp on its lower edge, fading upwards
    float ribbon(float d, float soft) {
      return d > 0. ? exp(-d * d * 900.) : exp(d * soft);
    }
    vec3 light(vec2 p) {
      vec2 u = vec2(p.x, p.y + scroll) / vh; float t = time;
      float x = u.x + .12 * sin(u.y * 3. + t * .21);
      float y1 = .30 + .13 * sin(x * 2.3 + t * .23) + .05 * sin(x * 5.1 - t * .31);
      float y2 = .76 + .10 * sin(x * 3.1 - t * .27 + 1.5) + .05 * sin(x * 1.3 + t * .17);
      float d1 = mod(u.y - y1 + .65, 1.3) - .65, d2 = mod(u.y - y2 + .65, 1.3) - .65;
      float a = ribbon(d1, 3.4) * smoothstep(.65, .4, abs(d1)) * (.74 + .26 * sin(x * 1.7 - t * .19 + 1.));
      float b = ribbon(d2, 6.) * smoothstep(.65, .4, abs(d2));
      float m = .5 + .5 * sin(x * 1.9 + t * .13 - .8);
      return base + c1 * a * .72 + mix(c2, c3, m) * b * .74;
    }
    // ---- film light leaks: soft warm light with noise-bent edges, on unrelated slow cycles so it never visibly loops
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
    }
    float leak(vec2 w, vec2 c, vec2 tight) {
      vec2 d = w - c; d.y = mod(d.y + 1.1, 2.2) - 1.1;      // repeats down the page
      return exp(-dot(d * d, tight)) * smoothstep(1.1, .8, abs(d.y));
    }
    vec3 leaks(vec2 p) {
      float t = time * .09, asp = res.x / vh;
      vec2 w = p + .8 * (vec2(noise(p * 1.6 + vec2(t * .31, -t * .23)), noise(p * 1.6 + vec2(5.2 - t * .27, t * .19))) - .5);
      w += .16 * (vec2(noise(p * 4.1 - t * .2), noise(p * 4.1 + 9.4 + t * .17)) - .5);
      float a = leak(w, vec2(-.05 + .12 * sin(t * .47) + par.x * .09, .30 + .25 * sin(t * .29) + par.y * .07), vec2(5., 2.2));
      float b = leak(w, vec2(asp + .02 - .10 * sin(t * .37 + 2.) + par.x * .06, 1.25 + .30 * sin(t * .23 + 4.) + par.y * .05), vec2(4., 1.8));
      float c = leak(w, vec2(asp * (.68 + .22 * sin(t * .19 + 1.)) - par.x * .05, -.02 + .12 * sin(t * .31)), vec2(1.3, 9.));
      a *= .55 + .75 * noise(vec2(t * .53, 1.));
      b *= .55 + .75 * noise(vec2(t * .41, 7.));
      c *= .35 + .9 * noise(vec2(t * .61, 13.));
      vec3 amber = vec3(1., .52, .20), red = vec3(.92, .22, .18), rose = vec3(.82, .36, .62);
      return mix(amber, red, clamp(.3 + par.x * .5, 0., 1.)) * a * .24 + mix(red, rose, clamp(.5 + par.y * .6, 0., 1.)) * b * .20 + amber * c * .11;
    }

    void main() {
      vec2 p = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);
      if (plain > .5) {
        vec3 flat_ = base + leaks(vec2(p.x, p.y + scroll) / vh) * (1. - base);
        gl_FragColor = vec4(flat_ + (hash(gl_FragCoord.xy) - .5) / 90., 1.);
        return;
      }
      vec2 anchor = vec2(res.x * .5, 0.);
      vec2 q = (p + vec2(0., scroll) - anchor) / size;

      // which hexagon is this pixel in?
      vec4 hc = floor(vec4(q, q - vec2(.5, .8660254)) / s.xyxy) + .5;
      vec4 hh = vec4(q - hc.xy * s, q - (hc.zw + .5) * s);
      bool first = dot(hh.xy, hh.xy) < dot(hh.zw, hh.zw);
      vec2 g = first ? hh.xy : hh.zw;
      vec2 centre = (first ? hc.xy : hc.zw + .5) * s;
      vec2 id = vec2(floor(centre.x + .01), floor(centre.y / .8660254 + .5));
      float glow = texture2D(cells, (id - vec2(0., shift) + origin + .5) / grid).r;

      float edge = .5 - max(dot(abs(g), s * .5), abs(g.x));
      float gap = .006 + .014 * glow;
      float aa = 1.2 / size;
      float pane = smoothstep(gap - aa, gap + aa, edge);

      // glass: every pane bends the light a little differently
      float r = hash(id * 7. + 3.);
      vec2 tilt = (vec2(r, hash(id * 11. + 9.)) - .5) * .34;
      vec2 mid = centre * size + anchor - vec2(0., scroll);
      vec2 toMouse = mouse - mid; toMouse /= length(toMouse) + size * .25;
      float bevel = smoothstep(.085, 0., edge - gap);
      vec2 bend = (-g * .3 + tilt - g * bevel * .35 + toMouse * glow * .12) * size;
      vec3 a = light(p + bend), glass = a;
      glass.b = mix(a.b, light(p + bend * .8).b, .7);
      vec3 here = light(mid);
      vec3 tint = here * .8 + mix(c1, c3, clamp(.5 + .5 * sin(centre.x * .5 + centre.y * .7 + time * .2), 0., 1.)) * .4;

      float facing = .5 + .5 * dot(normalize(g + 1e-4), normalize(mix(vec2(-.5, -.85), toMouse, clamp(glow * 1.5, 0., 1.))));
      glass *= .7 + (r - .5) * .12;
      glass += (here + .035) * bevel * facing * .16;
      glass += tint * glow * (.05 + .22 * bevel * facing + .12 * dot(g, toMouse));

      // the seam: barely there at rest, a thin lit line near the mouse
      vec3 seam = here * .72 + .022 + tint * glow * .75;
      vec3 col = mix(seam, glass, pane);
      col /= max(1., max(col.r, max(col.g, col.b)));   // keep the hue when it gets bright
      col += leaks(vec2(p.x, p.y + scroll) / vh) * (1. - col);      // "screen" blend, like light on film
      col += (hash(gl_FragCoord.xy) - .5) / 90.;
      gl_FragColor = vec4(col, 1.);
    }`;

  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const ROW = 0.8660254;
  let u = null, W = 0, H = 0, dpr = 1, cols = 0, rows = 0, ox = 0, oy = 0;
  let glow, texels, off = 0;                   // off = hexagon rows the page has scrolled
  let frame = 0, last = 0, debt = 0, clock = 20, visible = true, dead = false;
  const mouse = { x: 0, y: 0, tx: 0, ty: 0, on: 0, to: 0 };

  function rgb(hex) {
    let h = String(hex).replace("#", "");
    if (h.length === 3) h = h.replace(/./g, "$&$&");
    const n = parseInt(h, 16);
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
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    u = {};
    for (const n of ["res", "mouse", "grid", "origin", "time", "size", "scroll", "shift", "vh", "par", "plain", "c1", "c2", "c3", "base"]) u[n] = gl.getUniformLocation(prog, n);
  }

  // The canvas is taller than the screen and scrolls natively with the page. It is only moved
  // (and repainted in the same frame) when the screen gets close to one of its edges.
  let top = 0, V = 0, odd = 0;
  const par = { x: 0, y: 0, tx: 0, ty: 0 };
  const pointer = { x: 0, y: 0 };

  function room() { return Math.max(document.body.offsetHeight, V); }
  function place_canvas(force) {
    if (host) return false;
    const y = Math.max(0, window.scrollY), max = Math.max(0, room() - H), edge = V * .25;
    if (!force && !((top > 0 && y < top + edge) || (top < max && y + V > top + H - edge)) && top <= max) return false;
    const next = Math.round(Math.min(max, Math.max(0, y - (H - V) / 2)));
    if (next === top && !force) return false;
    top = next; canvas.style.top = top + "px";
    return true;
  }

  function resize() {
    if (!u) return;
    V = window.innerHeight;
    if (!host) {
      const want = Math.round(Math.min(V * 2.2, room()));
      if (canvas.style.height !== want + "px") canvas.style.height = want + "px";
    }
    W = canvas.clientWidth; H = canvas.clientHeight;
    dpr = Math.min(1, Math.sqrt(2400000 / (W * H || 1)));       // keeps the work per frame bounded
    const cw = Math.max(1, Math.round(W * dpr)), ch = Math.max(1, Math.round(H * dpr));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    gl.viewport(0, 0, cw, ch);
    ox = Math.ceil(W / o.size / 2) + 2;
    const nc = ox * 2 + 1, nr = Math.ceil(H / o.size / ROW) + 5;
    if (!glow || cols !== nc || rows !== nr) {
      cols = nc; rows = nr; off = 0;
      glow = new Float32Array(cols * rows);
      texels = new Uint8Array(cols * rows * 4);
    }
    place_canvas(true);
    draw();                                     // no black flash on load or resize
  }

  // keep lit hexagons stuck to the page when the canvas moves
  function follow() {
    const next = Math.floor(top / (ROW * o.size)), d = next - off;
    if (!d) return;
    if (d > 0) glow.copyWithin(0, d * cols); else glow.copyWithin(-d * cols, 0);
    off = next;
  }

  // one 1/60 s step: each hexagon eases towards the light, and fades more slowly than it wakes
  function step() {
    const cx = pointer.x, cy = pointer.y + (host ? 0 : window.scrollY - top);
    mouse.tx = cx; mouse.ty = cy;
    mouse.x += (mouse.tx - mouse.x) * .09; mouse.y += (mouse.ty - mouse.y) * .09;
    mouse.on += (mouse.to - mouse.on) * .04;
    par.x += (par.tx - par.x) * .012; par.y += (par.ty - par.y) * .012;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const n = j * cols + i, row = j - 2 + off;
      const x = W / 2 + (i - ox + (row & 1 ? .5 : 0)) * o.size, y = row * ROW * o.size - top;
      const d = Math.hypot(x - mouse.x, y - mouse.y) / (o.size * o.reach);
      const want = Math.min(1, Math.exp(-d * d * 1.4) * mouse.on * o.strength);
      glow[n] += (want - glow[n]) * (want > glow[n] ? .06 : .018);
    }
  }

  function draw() {
    follow();
    for (let n = 0; n < glow.length; n++) {
      texels[n * 4] = Math.round(glow[n] * 255); texels[n * 4 + 3] = 255;
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, texels);
    gl.uniform2f(u.res, canvas.width, canvas.height);
    gl.uniform2f(u.mouse, mouse.x * dpr, mouse.y * dpr);
    gl.uniform2f(u.grid, cols, rows); gl.uniform2f(u.origin, ox, 2);
    gl.uniform1f(u.scroll, top * dpr); gl.uniform1f(u.shift, off); gl.uniform1f(u.vh, V * dpr);
    gl.uniform2f(u.par, par.x, par.y); gl.uniform1f(u.plain, o.plain ? 1 : 0);
    gl.uniform1f(u.time, clock); gl.uniform1f(u.size, o.size * dpr);
    gl.uniform3fv(u.c1, rgb(o.colors[0])); gl.uniform3fv(u.c2, rgb(o.colors[1])); gl.uniform3fv(u.c3, rgb(o.colors[2]));
    gl.uniform3fv(u.base, rgb(o.background));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function loop(now) {
    frame = 0;
    if (dead || !u || !visible || document.hidden) return;
    const dt = Math.min((now - (last || now)) / 1000, .1); last = now;
    if (!still.matches) clock += dt * o.speed * .35;
    follow();
    for (debt += dt; debt >= 1 / 60; debt -= 1 / 60) step();
    if ((odd ^= 1)) draw();                     // 30 pictures a second is plenty for slow light
    frame = requestAnimationFrame(loop);
  }
  function redraw() { if (u && glow && place_canvas()) draw(); }
  function wake() { if (!frame && !dead) { last = 0; frame = requestAnimationFrame(loop); } }

  function place(e) {
    pointer.x = e.clientX; pointer.y = e.clientY;
    if (host) { const r = canvas.getBoundingClientRect(); pointer.x -= r.left; pointer.y -= r.top; }
    mouse.to = 1;
    par.tx = e.clientX / window.innerWidth - .5; par.ty = e.clientY / window.innerHeight - .5;
    if (mouse.on < .05) { mouse.x = pointer.x; mouse.y = pointer.y + (host ? 0 : window.scrollY - top); }
  }
  function up(e) { if (e.pointerType !== "mouse") mouse.to = 0; }
  function leave() { mouse.to = 0; par.tx = par.ty = 0; }
  function lost(e) { e.preventDefault(); u = null; }
  function restored() { setup(); resize(); wake(); }

  const events = [[window, "pointermove", place], [window, "pointerdown", place], [window, "pointerup", up],
    [window, "pointercancel", leave], [window, "scroll", redraw], [window, "resize", resize], [window, "load", resize], [document.documentElement, "mouseleave", leave], [window, "blur", leave],
    [document, "visibilitychange", wake], [canvas, "webglcontextlost", lost], [canvas, "webglcontextrestored", restored]];
  let sizes, seen;
  if (gl) {
    try {
      setup(); resize();
      for (const [el, type, fn] of events) el.addEventListener(type, fn, { passive: type !== "webglcontextlost" });
      sizes = new ResizeObserver(resize); sizes.observe(document.body);   // the page grows as photos load
      seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }); seen.observe(canvas);
      wake();
    } catch (err) { u = null; console.warn("HexBackground: showing a plain background.", err); }
  }

  return {
    canvas,
    set(changes) { Object.assign(o, changes); canvas.style.background = o.background; resize(); },
    destroy() {
      dead = true; cancelAnimationFrame(frame);
      for (const [el, type, fn] of events) el.removeEventListener(type, fn);
      if (sizes) sizes.disconnect(); if (seen) seen.disconnect();
      const lose = gl && gl.getExtension("WEBGL_lose_context"); if (lose) lose.loseContext();
      canvas.remove();
    }
  };
}
