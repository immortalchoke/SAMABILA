// 3D work-glove cursor (the classic Korean red-palm knit glove). Raymarched in a small canvas
// that follows the pointer. Back of the hand faces the viewer; the red rubber coats the palm
// and wraps over the fingertips; yellow hem on the cuff. uGrab 0 = open, 1 = fist.

const VS = `#version 300 es
in vec2 aP; out vec2 vUv; void main() { vUv = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }`;

const FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform float uGrab, uTilt, uTime;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float sdCapsule(vec3 p, vec3 a, vec3 b, float ra, float rb) {
  vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float sdRoundBox(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1, 0, 0, 0, c, s, 0, -s, c); }
mat3 rotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0, -s, c, 0, 0, 0, 1); }
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0, -s, 0, 1, 0, s, 0, c); }

// id: 0 palm, 1 finger, 2 thumb, 3 cuff. t: how far along a finger (0 base .. 1 tip)
float gId, gT;
float hand(vec3 p) {
  // palm: back of hand toward +z
  float d = sdRoundBox(p - vec3(0.0, 0.0, 0.0), vec3(0.30, 0.30, 0.075), 0.075);
  gId = 0.0; gT = 0.0;
  // fingers: index (x -0.21) .. pinky (x 0.22)
  for (int f = 0; f < 4; f++) {
    float fi = float(f);
    float bx = mix(-0.215, 0.225, fi / 3.0);
    float len = f == 0 ? 0.47 : (f == 1 ? 0.53 : (f == 2 ? 0.50 : 0.39));
    float rad = f == 3 ? 0.058 : 0.068;
    float spread = (fi - 1.5) * 0.07 * (1.0 - uGrab);
    vec3 a = vec3(bx, 0.29 - abs(fi - 1.3) * 0.025, 0.0);
    mat3 R = rotZ(-spread);
    float L[3] = float[3](0.46, 0.30, 0.24);
    float bendOpen[3] = float[3](0.12, 0.14, 0.10);
    float bendFist[3] = float[3](1.35, 1.55, 1.05);
    float acc = 0.0, tacc = 0.0;
    for (int k = 0; k < 3; k++) {
      acc += mix(bendOpen[k], bendFist[k], uGrab);
      vec3 dir = R * (rotX(acc) * vec3(0.0, 1.0, 0.0));          // curl toward -z (the palm side)
      vec3 b = a + dir * len * L[k];
      float r0 = rad * (1.0 - 0.07 * float(k)), r1 = rad * (1.0 - 0.07 * float(k + 1));
      float dc = sdCapsule(p, a, b, r0, r1);
      if (dc < d) { gId = 1.0; vec3 pa = p - a, ba = b - a; gT = (tacc + clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0) * L[k]); }
      d = smin(d, dc, 0.035);
      tacc += L[k]; a = b;
    }
  }
  // thumb: from the lower inside edge, swinging across the palm when grabbing
  {
    vec3 a = vec3(-0.27, -0.12, -0.03);
    vec3 d0 = normalize(mix(vec3(-0.75, 0.62, -0.1), vec3(-0.25, 0.75, -0.62), uGrab));
    vec3 b = a + d0 * 0.24;
    vec3 d1 = normalize(mix(vec3(-0.35, 0.92, -0.05), vec3(0.55, 0.45, -0.7), uGrab));
    vec3 c = b + d1 * 0.21;
    float dc = min(sdCapsule(p, a, b, 0.085, 0.072), sdCapsule(p, b, c, 0.072, 0.064));
    if (dc < d) { gId = 2.0; gT = clamp(length(p - a) / 0.45, 0.0, 1.0); }
    d = smin(d, dc, 0.05);
  }
  // cuff: knit ribbing below the palm, slightly flared
  {
    vec3 q = p - vec3(0.0, -0.45, 0.0);
    float rx = 0.3 + 0.02 * (-q.y), rz = 0.17;
    float dc = max(length(vec2(q.x / rx, q.z / rz)) - 1.0, abs(q.y) - 0.17) * 0.17;
    if (dc < d) { gId = 3.0; gT = q.y; }
    d = smin(d, dc, 0.06);
  }
  return d;
}

vec3 nrm(vec3 p) { vec2 e = vec2(0.002, 0.0);
  return normalize(vec3(hand(p + e.xyy) - hand(p - e.xyy), hand(p + e.yxy) - hand(p - e.yxy), hand(p + e.yyx) - hand(p - e.yyx))); }

void main() {
  vec2 uv = vUv * 2.0 - 1.0;
  vec3 ro = vec3(0.0, 0.12, 3.6), rd = normalize(vec3(uv * 0.27, -1.0));
  // pose the hand: lean like a pointer, sway with motion, tip toward the viewer a touch when grabbing
  mat3 M = rotZ(0.32 + uTilt) * rotX(-0.25 - 0.25 * uGrab) * rotY(-0.18);
  mat3 Mi = transpose(M);
  float t = 0.0, d = 1.0;
  for (int i = 0; i < 90; i++) { d = hand(Mi * (ro + rd * t - vec3(0.0, 0.08, 0.0))); if (d < 0.001) break; t += d; if (t > 6.0) break; }
  if (d > 0.002) { o = vec4(0.0); return; }
  vec3 pw = ro + rd * t, p = Mi * (pw - vec3(0.0, 0.08, 0.0));
  hand(p);
  float id = gId, ft = gT;
  vec3 n = nrm(p), nw = M * n;

  // Material: rubber where the palm side faces away (-z) and over the fingertips, with a dipped, uneven edge.
  float edgeN = (noise(p * 14.0) - 0.5) * 0.25;
  float rubber = 0.0;
  if (id == 0.0) rubber = step(n.z, -0.25 + edgeN);
  if (id == 1.0) rubber = max(step(n.z, -0.05 + edgeN), step(0.82 + edgeN * 0.3, ft));
  if (id == 2.0) rubber = max(step(n.z, 0.05 + edgeN), step(0.72, ft));
  bool hem = id == 3.0 && ft < -0.12;

  vec3 knit = vec3(0.90, 0.86, 0.74), red = vec3(0.86, 0.22, 0.15), yellow = vec3(0.96, 0.72, 0.12);
  vec3 alb = rubber > 0.5 ? red : (hem ? yellow : knit);
  // knit texture: rows of small V stitches, with fuzz; ribbing on the cuff
  if (rubber < 0.5) {
    float rows = sin(p.y * 260.0), cols = sin(p.x * 180.0 + sign(sin(p.y * 130.0)) * 1.2);
    float st = 0.5 + 0.5 * rows * cols;
    if (id == 3.0) st = 0.5 + 0.5 * sin(p.x * 90.0);
    alb *= 0.86 + 0.14 * st + (noise(p * 120.0) - 0.5) * 0.08;
    n = normalize(n + (vec3(cols, rows, 0.0) * 0.06));
  } else {
    alb *= 0.95 + (noise(p * 40.0) - 0.5) * 0.1;          // slightly bumpy dipped rubber
  }
  vec3 lin = pow(alb, vec3(2.2));
  vec3 L = normalize(vec3(-0.5, 0.65, 0.6)), V = -rd;
  float dif = max(dot(nw, L), 0.0) * 0.9 + max(dot(nw, normalize(vec3(0.7, -0.2, 0.6))), 0.0) * 0.25 + 0.24;
  float spec = rubber > 0.5 ? pow(max(dot(nw, normalize(L + V)), 0.0), 40.0) * 0.45 : 0.0;
  float rim = pow(1.0 - max(dot(nw, V), 0.0), 3.0) * (rubber > 0.5 ? 0.25 : 0.12);
  // soft self shadow in creases
  float ao = clamp(hand(p + n * 0.05) / 0.05, 0.0, 1.0);
  vec3 col = lin * dif * (0.6 + 0.4 * ao) + vec3(spec + rim);
  col = col / (1.0 + col * 0.5);
  o = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
}`;

export function createGlove(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  const l = gl.getAttribLocation(prog, "aP"); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(prog, n);
  function size() { const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr); }
  size();
  return {
    draw(grab, tilt, time) {
      if (canvas.width < 8) size();          // it was hidden when created
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog); gl.bindVertexArray(vao);
      gl.uniform1f(U("uGrab"), grab); gl.uniform1f(U("uTilt"), tilt); gl.uniform1f(U("uTime"), time);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    },
  };
}
