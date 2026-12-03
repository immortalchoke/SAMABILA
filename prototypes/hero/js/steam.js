// Steam rising off the bowls: one small WebGL2 shader, no library.
//
// For each bowl on screen, the shader draws soft wisps rising from the broth: noise that scrolls
// upward and curls (a noise field bent by another noise field), inside a column that starts at
// the rim, widens and sways as it climbs, and fades out near the top. Ingredients moving through
// the steam push it aside (the glove doesn't), and a fresh bowl (after a flavor switch) puffs.

const VS = `#version 300 es
in vec2 p; out vec2 uv;
void main() { uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform vec2 res;              // canvas size in CSS px
uniform float t, puff;
uniform int n;
uniform vec4 bowl[3];          // x (rim center), y (rim line), width, strength (0..1)
uniform int np;
uniform vec4 push[8];          // moving ingredients: x, y, velocity x, y (CSS px, px/s)

float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = .5, s = 0.;
  for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; }
  return s;
}

void main() {
  vec2 px = vec2(uv.x, 1. - uv.y) * res;           // CSS px, y down
  // moving ingredients push the steam the way they're going, near them
  vec2 shift = vec2(0.);
  for (int k = 0; k < 8; k++) {
    if (k >= np) break;
    vec2 dp = px - push[k].xy;
    shift += push[k].zw * .06 * exp(-dot(dp, dp) / (2. * 80. * 80.));
  }
  px -= clamp(shift, vec2(-120.), vec2(120.));

  float total = 0.;
  for (int i = 0; i < 3; i++) {
    if (i >= n) break;
    vec4 b = bowl[i];
    float W = b.z, H = W * .85;                     // the column rises about 3/4 of the bowl's width
    float v = (b.y + W * .14 - px.y) / H;            // 0 at the broth (below the rim line, since we look down into the bowl), 1 at the top
    if (v < -.05 || v > 1.1) continue;
    float sway = .08 * sin(t * .5 + v * 3. + float(i) * 2.) * v;
    float u = (px.x - b.x) / (W * .5) - sway;        // -1..1 across the bowl
    float width = .55 + .35 * v;                     // widens as it climbs
    float column = smoothstep(width, width * .35, abs(u));
    float fade = smoothstep(0., .2, v) * (1. - smoothstep(.4, 1., v));
    // curling wisps: noise warped by noise, all drifting up
    vec2 q = vec2(u * 1.6, v * 2.2);
    vec2 w = vec2(fbm(q * 1.3 + vec2(0., -t * .25)), fbm(q * 1.3 + vec2(5.2, -t * .25)));
    float d = fbm(q * 1.8 + w * 1.6 + vec2(0., -t * .55));
    d = smoothstep(.40 - .08 * puff, .78, d);
    total += d * column * fade * b.w * (.55 + .5 * puff);
  }
  float a = clamp(total, 0., 1.) * .6;
  o = vec4(vec3(1., .985, .96) * a, a);             // warm white, premultiplied
}`;

export function createSteam(canvas) {
  const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog); gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = name => gl.getUniformLocation(prog, name);
  const u = { res: U("res"), t: U("t"), puff: U("puff"), n: U("n"), bowl: U("bowl"), np: U("np"), push: U("push") };

  // Steam is soft, so it renders at half resolution and the browser scales it up.
  const SCALE = 0.5;
  let W = 1, H = 1;
  function resize() {
    const r = canvas.getBoundingClientRect();
    W = r.width; H = r.height;
    canvas.width = Math.max(1, Math.round(W * SCALE)); canvas.height = Math.max(1, Math.round(H * SCALE));
  }
  new ResizeObserver(resize).observe(canvas); resize();

  let bowls = [], puff = 0, pushers = new Float32Array(32), np = 0;
  return {
    setBowls(list) { bowls = list.slice(0, 3); },
    puff() { puff = 1; },
    // the fastest-moving ingredients this frame: [{x, y, vx, vy}]
    setPushers(list) {
      np = Math.min(8, list.length);
      for (let k = 0; k < np; k++) pushers.set([list[k].x, list[k].y, list[k].vx, list[k].vy], k * 4);
    },
    frame(time, dt) {
      puff = Math.max(0, puff - dt * 0.5);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (!bowls.length) return;
      const arr = new Float32Array(12);
      bowls.forEach((b, i) => arr.set([b.x, b.y, b.w, b.a], i * 4));
      gl.uniform2f(u.res, W, H); gl.uniform1f(u.t, time); gl.uniform1f(u.puff, puff);
      gl.uniform1i(u.n, bowls.length); gl.uniform4fv(u.bowl, arr);
      gl.uniform1i(u.np, np); gl.uniform4fv(u.push, pushers);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
