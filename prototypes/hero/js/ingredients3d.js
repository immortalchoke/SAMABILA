// 3D renderer for the hero's physics objects (chilis, chili halves, seeds).
// Draws in CSS-pixel space with an orthographic camera, so physics and visuals line up.
// Meshes are built in code. Chili units: length 1 along x, stem end at x = -0.5.

const VS = `#version 300 es
in vec3 aPos; in vec3 aNor; in vec3 aCol; in float aCut;
uniform mat4 uModel; uniform vec2 uView;     // view size in px
out vec3 vNor; out vec3 vCol; out float vCut; out vec3 vObj; out vec3 vWpos;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vWpos = w.xyz;
  vNor = normalize(mat3(uModel) * aNor);
  vCol = aCol; vCut = aCut; vObj = aPos;
  gl_Position = vec4(w.x / uView.x * 2.0 - 1.0, 1.0 - w.y / uView.y * 2.0, -w.z / 2000.0, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
in vec3 vNor; in vec3 vCol; in float vCut; in vec3 vObj; in vec3 vWpos;
uniform float uAlpha;
out vec4 o;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 envLight(vec3 r) {
  // soft studio: big softbox top-left, a strip on the right, dim surroundings
  float key = smoothstep(0.55, 0.9, dot(r, normalize(vec3(-0.5, -0.7, 0.55))));
  float strip = smoothstep(0.85, 0.95, dot(r, normalize(vec3(0.85, -0.1, 0.5))));
  return vec3(1.0) * key * 2.4 + vec3(1.0, 0.95, 0.9) * strip * 1.4 + vec3(0.12);
}
void main() {
  vec3 n = normalize(vNor);
  if (!gl_FrontFacing) n = -n;
  vec3 base = vCol;
  float gloss = 1.0;
  if (vCut > 1.5) {
    float fz = noise(vObj * 140.0);
    base *= 0.85 + 0.3 * fz;
    n = normalize(n + (vec3(noise(vObj * 60.0), noise(vObj * 61.0 + 3.0), noise(vObj * 62.0 + 7.0)) - 0.5) * 0.4);
    gloss = 0.08;
  } else if (vCut > 0.5) {
    // cut face: pale flesh, a darker wall ring, seeds clustered near the core
    float rr = length(vObj.yz - vec2(0.13, 0.0)) / 0.2;
    base = mix(vec3(0.96, 0.86, 0.62), vec3(0.85, 0.18, 0.08), smoothstep(0.78, 0.9, rr));
    float seeds = smoothstep(0.62, 0.72, noise(vObj * 90.0)) * (1.0 - smoothstep(0.35, 0.55, rr));
    base = mix(base, vec3(1.0, 0.93, 0.7), seeds);
    gloss = 0.35;
  } else {
    // subtle wrinkles along the skin
    float wr = noise(vec3(vObj.x * 9.0, vObj.y * 22.0, vObj.z * 22.0));
    n = normalize(n + vec3(0.0, wr - 0.5, 0.0) * 0.12);
  }
  vec3 lin = pow(base, vec3(2.2));
  vec3 L = normalize(vec3(-0.5, -0.7, 0.6));     // screen y is down, so "up" light has negative y
  vec3 V = vec3(0.0, 0.0, 1.0);
  float dif = max(dot(n, L), 0.0) * 0.9 + max(dot(n, normalize(vec3(0.8, 0.2, 0.5))), 0.0) * 0.3 + 0.22;
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(n, H), 0.0), 90.0) * 1.6 * gloss;
  float fres = pow(1.0 - max(dot(n, V), 0.0), 4.0);
  vec3 col = lin * dif + envLight(reflect(-V, n)) * (0.04 + fres * 0.35) * gloss + vec3(spec);
  col = col / (1.0 + col * 0.6);
  o = vec4(pow(col, vec3(1.0 / 2.2)) * uAlpha, uAlpha);
}`;

// ---------- mesh building ----------
const RED = [0.80, 0.07, 0.03], GREEN = [0.26, 0.48, 0.12], STEM = [0.42, 0.55, 0.22];

function chiliCurve(t) {                 // t 0 (stem) .. 1 (tip)
  const x = t - 0.5;
  const y = 0.13 * Math.sin(t * Math.PI * 0.95) + 0.05 * t * t;    // plump banana curve
  return [x, y, 0];
}
const BODY_R = 0.285;
function chiliRadius(t) {
  const shoulder = Math.sqrt(Math.min(1, (t + 0.02) / 0.1));       // rounded where it meets the cap
  const taper = 1 - 0.52 * Math.pow(t, 1.7);                       // fullest near the cap, narrower to the tip
  const D = 0.2, u = Math.max(0, (t - (1 - D)) / D);
  const tip = Math.sqrt(Math.max(0, 1 - u * u));                    // round dome at the tip
  return BODY_R * shoulder * taper * tip + 0.002;
}

// Sweep a lobed circle along the curve from t0 to t1. Caps: rounded at the stem, point at the tip,
// flat "cut" disc where the chili was broken.
function sweep(t0, t1, out, cutStart, cutEnd) {
  const RINGS = 56, SEG = 28, start = out.pos.length / 3;
  const frame = t => {
    const p = chiliCurve(t), q = chiliCurve(Math.min(1, t + 0.001)), pr = chiliCurve(Math.max(0, t - 0.001));
    let T = [q[0] - pr[0], q[1] - pr[1], 0]; const L = Math.hypot(T[0], T[1]); T = [T[0] / L, T[1] / L, 0];
    return { p, T, N: [-T[1], T[0], 0], B: [0, 0, 1] };
  };
  for (let i = 0; i <= RINGS; i++) {
    const t = t0 + (t1 - t0) * i / RINGS, f = frame(t), R = chiliRadius(t);
    for (let j = 0; j <= SEG; j++) {
      const th = j / SEG * Math.PI * 2;
      const lobe = 1 + 0.035 * Math.cos(3 * th) + 0.012 * Math.cos(5 * th + 1);
      const c = Math.cos(th) * R * lobe, s = Math.sin(th) * R * lobe;
      const P = [f.p[0] + f.N[0] * c + f.B[0] * s, f.p[1] + f.N[1] * c + f.B[1] * s, f.p[2] + f.N[2] * c + f.B[2] * s];
      out.pos.push(...P);
      const n = [f.N[0] * Math.cos(th) + f.B[0] * Math.sin(th), f.N[1] * Math.cos(th) + f.B[1] * Math.sin(th), Math.sin(th)];
      out.nor.push(...n); out.col.push(...RED); out.cut.push(0);
    }
  }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) {
    const a = start + i * (SEG + 1) + j, b = a + 1, c = a + SEG + 1, d = c + 1;
    out.idx.push(a, c, b, b, c, d);
  }
  const cap = (t, sign) => {
    const f = frame(t), R = chiliRadius(t), ci = out.pos.length / 3;
    out.pos.push(...f.p); out.nor.push(f.T[0] * sign, f.T[1] * sign, 0); out.col.push(...RED); out.cut.push(1);
    for (let j = 0; j <= SEG; j++) {
      const th = j / SEG * Math.PI * 2, lobe = 1 + 0.035 * Math.cos(3 * th);
      const c = Math.cos(th) * R * lobe * 0.98, s = Math.sin(th) * R * lobe * 0.98;
      out.pos.push(f.p[0] + f.N[0] * c, f.p[1] + f.N[1] * c, s);
      out.nor.push(f.T[0] * sign, f.T[1] * sign, 0); out.col.push(...RED); out.cut.push(1);
    }
    for (let j = 0; j < SEG; j++) out.idx.push(ci, ci + 1 + j, ci + 2 + j);
  };
  if (cutStart) cap(t0, -1);
  if (cutEnd) cap(t1, 1);
}

// Green cap (calyx): a cup with five pointed leaves that wrap up around the base. Thick short stem.
function calyx(out) {
  const start = out.pos.length / 3, RINGS = 16, SEG = 60, y0 = chiliCurve(0)[1];
  const leaf = th => Math.pow(Math.max(0, Math.cos(2.5 * th)), 1.6);    // five points around
  for (let i = 0; i <= RINGS; i++) {
    const u = i / RINGS;                                                 // 0 at the stem, 1 at the leaf tips
    for (let j = 0; j <= SEG; j++) {
      const th = j / SEG * Math.PI * 2, lf = leaf(th);
      const reach = 0.07 + 0.12 * lf;                                    // leaves reach further up the body
      const x = -0.56 + u * (0.05 + reach);
      const r = (0.08 + 0.25 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.5)) * (1 + 0.05 * lf) + 0.015 * u;
      const ty = y0 + 0.02 * u;
      out.pos.push(x, ty + Math.cos(th) * r, Math.sin(th) * r);
      const n = [-0.7 + u * 0.6, Math.cos(th), Math.sin(th)], L = Math.hypot(...n);
      out.nor.push(n[0] / L, n[1] / L, n[2] / L); out.col.push(...GREEN); out.cut.push(2);
    }
  }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) {
    const a = start + i * (SEG + 1) + j, b = a + 1, c = a + SEG + 1, d = c + 1;
    out.idx.push(a, b, c, b, d, c);
  }
  // stem: short, thick, with a slight bend
  const s0 = out.pos.length / 3, SR = 12, SS = 14;
  for (let i = 0; i <= SR; i++) {
    const u = i / SR, x = -0.55 - u * 0.17, y = y0 - 0.025 * u * u;
    const r = 0.072 * (1 - 0.15 * u) * (i === SR ? 0.6 : 1);
    for (let j = 0; j <= SS; j++) {
      const th = j / SS * Math.PI * 2;
      out.pos.push(x, y + Math.cos(th) * r, Math.sin(th) * r);
      out.nor.push(i === SR ? -1 : 0, Math.cos(th), Math.sin(th)); out.col.push(...STEM); out.cut.push(2);
    }
  }
  for (let i = 0; i < SR; i++) for (let j = 0; j < SS; j++) {
    const a = s0 + i * (SS + 1) + j, b = a + 1, c = a + SS + 1, d = c + 1;
    out.idx.push(a, b, c, b, d, c);
  }
}

function seedMesh(out) {
  // a flat, slightly cupped disc
  const SEG = 18, c0 = out.pos.length / 3;
  for (const side of [1, -1]) {
    const ci = out.pos.length / 3;
    out.pos.push(0, 0, 0.18 * side); out.nor.push(0, 0, side); out.col.push(0.98, 0.9, 0.62); out.cut.push(0);
    for (let j = 0; j <= SEG; j++) {
      const th = j / SEG * Math.PI * 2;
      out.pos.push(Math.cos(th), Math.sin(th) * 0.85, 0);
      out.nor.push(Math.cos(th) * 0.5, Math.sin(th) * 0.5, side); out.col.push(0.95, 0.85, 0.55); out.cut.push(0);
    }
    for (let j = 0; j < SEG; j++) side > 0 ? out.idx.push(ci, ci + 1 + j, ci + 2 + j) : out.idx.push(ci, ci + 2 + j, ci + 1 + j);
  }
}

const newMesh = () => ({ pos: [], nor: [], col: [], cut: [], idx: [] });

export function createRenderer(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  const U = n => gl.getUniformLocation(prog, n);

  const upload = m => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const at = (name, data, size) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      const l = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0); };
    at("aPos", m.pos, 3); at("aNor", m.nor, 3); at("aCol", m.col, 3); at("aCut", m.cut, 1);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.idx), gl.STATIC_DRAW);
    return { vao, n: m.idx.length };
  };
  const whole = newMesh(); sweep(0, 1, whole, false, false); calyx(whole);
  const half1 = newMesh(); sweep(0, 0.48, half1, false, true); calyx(half1);
  const half2 = newMesh(); sweep(0.48, 1, half2, true, false);
  const seed = newMesh(); seedMesh(seed);
  const meshes = { chili: upload(whole), half1: upload(half1), half2: upload(half2), seed: upload(seed) };

  let W = 1, H = 1;
  function resize() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  new ResizeObserver(resize).observe(canvas); resize();

  // model matrix: translate(x, y) * rotZ(a) * rotX(roll) * scale(s, s, s), then a fixed tilt toward the viewer
  function model(x, y, a, roll, s, tilt) {
    const ca = Math.cos(a), sa = Math.sin(a), cr = Math.cos(roll), sr = Math.sin(roll), ct = Math.cos(tilt), st = Math.sin(tilt);
    // R = Rz(a) * Rx(roll) * Ry(tilt)
    const ry = [[ct, 0, st], [0, 1, 0], [-st, 0, ct]];
    const rx = [[1, 0, 0], [0, cr, -sr], [0, sr, cr]];
    const rz = [[ca, -sa, 0], [sa, ca, 0], [0, 0, 1]];
    const mm = (A, B) => A.map((row, i) => [0, 1, 2].map(j => row[0] * B[0][j] + row[1] * B[1][j] + row[2] * B[2][j]));
    const R = mm(rz, mm(rx, ry));
    return [R[0][0] * s, R[1][0] * s, R[2][0] * s, 0, R[0][1] * s, R[1][1] * s, R[2][1] * s, 0, R[0][2] * s, R[1][2] * s, R[2][2] * s, 0, x, y, 0, 1];
  }

  function draw(bodies) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(prog); gl.uniform2f(U("uView"), W, H);
    for (const b of bodies) {
      const m = meshes[b.mesh]; if (!m) continue;
      const s = b.mesh === "seed" ? b.r : b.scale;
      // halves are offset meshes: shift so the mesh point at b.lo (mesh units) sits on the body's center
      const lo = (b.lo || 0) * s, ox = b.x - Math.cos(b.a) * lo, oy = b.y - Math.sin(b.a) * lo;
      gl.uniformMatrix4fv(U("uModel"), false, model(ox, oy, b.a, b.roll, s, b.tilt || 0));
      gl.uniform1f(U("uAlpha"), b.alpha ?? 1);
      gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0);
    }
  }
  return { draw, resize };
}
