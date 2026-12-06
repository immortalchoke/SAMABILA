// Easter egg in the values section: hold the air pot's button and hot water pours.
//
// The stream is drawn in code (no video), so it runs whatever length the screen needs:
//  - A WebGL shader draws the stream as a ribbon falling from the nozzle: darker tinted edges
//    (what makes clear water readable on a light background), a cloudy body, a highlight,
//    ripples running down, a gentle wobble, and a rounded head on the first water.
//  - A 2D canvas draws droplets flicked off the stream and steam rising off it.
// Press: after a short pump delay, the head falls from the nozzle. Release: the tail necks
// down, lets go of the nozzle and falls away. Settings came from the pour tuner.
// opts.surface(): where the stream ends (the water in the bowl below), in stage px.
// opts.catches(x, y): true where a stray droplet lands in the bowl instead of falling on.
// Returns { press, release, landing, pouring } so the glove can work the button from a larger target.

const P = {
  delay: 0.12,          // s between the press and the first water
  width: 14,            // design px at the nozzle (1 design px = section height / 810)
  taper: 0.86,          // how much it narrows as it speeds up
  tint: "#7A8F9A", edge: 0.63, body: 0.24, hi: 0.53, hiPos: -0.8, detail: 0.67,
  flow: 1.2, wobble: 1.2, wobSpd: 0.96, gravity: 1.94,
  drops: 0.25, steam: 0.65, steamOp: 0.59, steamColor: "#e1e8ea",
};
const NOZ = { x: 0.896, y: 0.306 };   // nozzle opening, as fractions of the pot photo
const V0 = 260, G = 5200;             // exit speed and gravity, design px/s and px/s²

const VS = `attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
const FS = `precision highp float;
uniform vec2 uRes; uniform float uDpr, uK, uHead, uTail, uT;
uniform vec2 uNoz;
uniform float uW, uTaper, uWob, uWobSpd, uFlow, uEdge, uBody, uHi, uHiPos, uDetail;
uniform vec3 uTint;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  float K = uK, d = p.y - uNoz.y;
  if (d < max(uTail, 0.) || d > uHead) discard;
  float hw = 0.5 * uW * K * pow(1. + d / (120. * K), -0.5 * uTaper);
  float hd = uHead - d;                                   // rounded head
  if (hd < hw) { float c = (hw - hd) / hw; hw *= sqrt(max(0., 1. - c * c)); }
  if (uTail > 0.) hw *= sqrt(smoothstep(0., 40. * K, d - uTail));   // the tail necks to a thread
  float fy = d - uT * uFlow * 700. * K;                   // ripples running down
  hw *= 1. + 0.24 * uDetail * (noise(vec2(0.5, fy / (26. * K))) - 0.5);
  float amp = uWob * K * smoothstep(0., 180. * K, d), w = uT * uWobSpd;
  float cx = uNoz.x + amp * (0.7 * sin(d * 0.016 / K - w * 2.6) + 0.3 * sin(d * 0.043 / K + w * 4.1));
  float u = (p.x - cx) / max(hw, 0.3);
  float aa = 1. / max(hw, 0.5);
  float mask = smoothstep(1. + aa, 1. - aa, abs(u));
  if (mask <= 0.) discard;
  float n = noise(vec2(u * 1.5 + 3., fy / (14. * K)));
  float e = smoothstep(0.4, 1., abs(u)) * uEdge * (1. - uDetail * 0.4 + uDetail * 0.8 * n);
  float hi = exp(-pow((u - uHiPos) / 0.2, 2.)) * uHi * (1. - uDetail * 0.6 + uDetail * 1.2 * n);
  float dk = exp(-pow((u + uHiPos * 0.8) / 0.25, 2.)) * uEdge * 0.45;
  vec3 col = mix(uTint, vec3(1.), 0.7); float a = uBody;
  float dark = clamp(e + dk, 0., 1.);
  col = mix(col, uTint * 0.85, dark); a = max(a, dark);
  col = mix(col, vec3(1.), clamp(hi, 0., 1.)); a = max(a, clamp(hi, 0., 1.) * 0.9);
  a = clamp(a, 0., 1.) * mask;
  gl_FragColor = vec4(col * a, a);
}`;

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function initPour(stage, opts = {}) {
  const btn = stage.querySelector(".v-pot-btn"), pot = stage.querySelector(".v-pot");
  const [glc, fxc] = stage.querySelectorAll(".v-pour");
  const gl = glc.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
  const fx = fxc.getContext("2d");
  if (!gl || !btn) { btn?.remove(); return null; }

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { btn.remove(); return null; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aLoc = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(aLoc); gl.vertexAttribPointer(aLoc, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const U = {};
  ["uRes","uDpr","uK","uHead","uTail","uT","uNoz","uW","uTaper","uWob","uWobSpd","uFlow","uEdge","uBody","uHi","uHiPos","uDetail","uTint"]
    .forEach(n => (U[n] = gl.getUniformLocation(prog, n)));
  gl.uniform1f(U.uW, P.width); gl.uniform1f(U.uTaper, P.taper); gl.uniform1f(U.uWob, P.wobble); gl.uniform1f(U.uWobSpd, P.wobSpd);
  gl.uniform1f(U.uFlow, P.flow); gl.uniform1f(U.uEdge, P.edge); gl.uniform1f(U.uBody, P.body); gl.uniform1f(U.uHi, P.hi);
  gl.uniform1f(U.uHiPos, P.hiPos); gl.uniform1f(U.uDetail, P.detail); gl.uniform3fv(U.uTint, hex(P.tint));
  const [sr, sg, sb] = hex(P.steamColor).map(v => Math.round(v * 255));
  const [tr, tg, tb] = hex(P.tint).map(v => Math.round(v * 255 * 0.85));

  // geometry, in the stage's own pixels
  let W = 0, H = 0, dpr = 1, K = 1, noz = { x: 0, y: 0 }, maxD = 0;
  function geom() {
    const s = stage.getBoundingClientRect(), r = pot.getBoundingClientRect();
    if (s.width !== W || s.height !== H) {
      W = s.width; H = s.height; dpr = Math.min(2, devicePixelRatio || 1);
      for (const c of [glc, fxc]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      gl.viewport(0, 0, glc.width, glc.height);
    }
    K = H / 810;
    noz = { x: r.left - s.left + r.width * NOZ.x, y: r.top - s.top + r.height * NOZ.y };
    const sy = opts.surface?.();
    maxD = sy != null ? Math.max(0, sy - noz.y) : H - noz.y + 20;
  }
  const g = () => G * P.gravity * K;
  const fall = s => s <= 0 ? 0 : (V0 * s + 0.5 * G * P.gravity * s * s) * K * Math.sqrt(P.gravity);
  const speedAt = d => Math.sqrt((V0 * K) ** 2 + 2 * g() * d);
  const halfW = d => 0.5 * P.width * K * Math.pow(1 + Math.max(d, 0) / (120 * K), -0.5 * P.taper);
  function centerX(d, t) {
    const amp = P.wobble * K * smooth(0, 180 * K, d), w = t * P.wobSpd;
    return noz.x + amp * (0.7 * Math.sin(d * 0.016 / K - w * 2.6) + 0.3 * Math.sin(d * 0.043 / K + w * 4.1));
  }

  // pour state: idle, pouring (button held), stopping (tail falling away)
  let state = "idle", tStart = 0, tStop = 0, raf = 0, last = 0;
  let drops = [], puffs = [];
  const now = () => performance.now() / 1000;
  let landing = null;                                  // where the stream meets the water this frame
  function start() {
    if (state === "pouring") return;
    state = "pouring"; tStart = now() + P.delay; run();
    stage.dispatchEvent(new CustomEvent("pourstart"));   // wakes the bowl's loop (on touch nothing else does)
  }
  function stop() { if (state !== "pouring") return; state = "stopping"; tStop = Math.max(now(), tStart); }
  // the photo's button shows pressed in while held
  const setDown = on => pot.classList.toggle("pressed", on);
  const run = () => { if (!raf) { last = now(); raf = requestAnimationFrame(frame); } };

  btn.addEventListener("pointerdown", e => {
    if (e.button > 0) return;
    e.preventDefault();
    btn.setPointerCapture?.(e.pointerId);
    setDown(true); start();
    pot.classList.add("tried");                         // stops the button's glow for good
  });
  const release = () => { setDown(false); stop(); };
  btn.addEventListener("pointerup", release);
  btn.addEventListener("pointercancel", release);
  btn.addEventListener("lostpointercapture", release);
  btn.addEventListener("contextmenu", e => e.preventDefault());
  const isKey = e => e.key === " " || e.key === "Enter";
  btn.addEventListener("keydown", e => { if (isKey(e)) { e.preventDefault(); if (!e.repeat) { setDown(true); start(); } } });
  btn.addEventListener("keyup", e => { if (isKey(e)) release(); });
  btn.addEventListener("blur", release);

  function frame() {
    raf = 0;
    const t = now(), dt = Math.min(0.05, t - last); last = t;
    geom();
    let head = 0, tail = -1;
    if (state !== "idle") {
      head = Math.min(maxD, fall(t - tStart));
      if (state === "stopping") { tail = fall(t - tStop); if (tail >= maxD) state = "idle"; }
    }
    const live = state !== "idle" && head > 0, tt = t % 1000;
    landing = live && head >= maxD - 1 && tail < maxD ? { x: centerX(maxD, tt), y: noz.y + maxD } : null;

    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (live) {
      gl.uniform2f(U.uRes, glc.width, glc.height); gl.uniform1f(U.uDpr, dpr); gl.uniform1f(U.uK, K);
      gl.uniform1f(U.uHead, head); gl.uniform1f(U.uTail, tail); gl.uniform1f(U.uT, tt);
      gl.uniform2f(U.uNoz, noz.x, noz.y);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // droplets flicked off the stream, and steam rising off it (mostly near the top, where it's hottest)
      const lo = Math.max(tail, 0), span = head - lo;
      for (let n = P.drops * 30 * dt * Math.min(1, span / (200 * K)); n > 0; n--) if (Math.random() < n) {
        const d = lo + Math.random() * span, side = Math.random() < 0.5 ? -1 : 1;
        drops.push({ x: centerX(d, tt) + side * halfW(d) * 0.8, y: noz.y + d, vx: side * (20 + Math.random() * 50) * K,
                     vy: speedAt(d) * (0.85 + Math.random() * 0.1), r: (0.7 + Math.random() * 1.3) * K * Math.max(0.6, P.width / 7) });
      }
      for (let n = P.steam * 22 * dt * Math.min(1, span / (150 * K)); n > 0; n--) if (Math.random() < n) {
        const d = lo + Math.pow(Math.random(), 1.8) * span;
        puffs.push({ x: centerX(d, tt) + (Math.random() - 0.5) * 10 * K, y: noz.y + d, vx: (Math.random() - 0.3) * 14 * K,
                     vy: -(18 + Math.random() * 30) * K, r: (6 + Math.random() * 8) * K, age: 0, life: 2 + Math.random() * 1.8,
                     seed: Math.random() * 6.28 });
      }
    }

    fx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fx.clearRect(0, 0, W, H);
    puffs = puffs.filter(p => (p.age += dt) < p.life);
    for (const p of puffs) {
      p.x += (p.vx + Math.sin(p.age * 1.7 + p.seed) * 10 * K) * dt; p.y += p.vy * dt; p.vy *= 1 - 0.25 * dt;
      const k = p.age / p.life, r = p.r * (1 + k * 3.2);
      const a = P.steamOp * Math.sin(Math.PI * Math.min(1, k * 1.15)) * 0.5;
      const gr = fx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      gr.addColorStop(0, `rgba(${sr},${sg},${sb},${a})`); gr.addColorStop(1, `rgba(${sr},${sg},${sb},0)`);
      fx.fillStyle = gr; fx.beginPath(); fx.arc(p.x, p.y, r, 0, 6.283); fx.fill();
    }
    drops = drops.filter(p => p.y < H + 20 && !opts.catches?.(p.x, p.y));
    for (const p of drops) {
      p.vy += g() * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      fx.save(); fx.translate(p.x, p.y); fx.scale(1, Math.min(3, 1 + p.vy / (1500 * K)));
      fx.fillStyle = `rgba(${tr},${tg},${tb},${0.25 + P.edge * 0.4})`;
      fx.beginPath(); fx.arc(0, 0, p.r, 0, 6.283); fx.fill();
      fx.fillStyle = `rgba(255,255,255,${0.6 * P.hi})`;
      fx.beginPath(); fx.arc(-p.r * 0.3, -p.r * 0.3, p.r * 0.35, 0, 6.283); fx.fill();
      fx.restore();
    }
    // keep animating only while there's something to draw
    if (state !== "idle" || drops.length || puffs.length) raf = requestAnimationFrame(frame);
  }
  return {
    press() { setDown(true); start(); },
    release,
    get landing() { return landing; },
    get pouring() { return state === "pouring"; },
  };
}
