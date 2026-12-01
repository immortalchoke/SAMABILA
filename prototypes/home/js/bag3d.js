// SAMABILA 3D seasoning pouch. Plain WebGL2, no library.
// mountBag(element, { front, back, label }) draws a puffy pouch with the print art on
// front and back. Hover (or tap / Enter on the button) turns it around; the pointer tilts it.

const VERT = `#version 300 es
in vec3 aPos; in vec3 aNor; in vec2 aUv; in float aSide; in float aSeal;
uniform mat4 uProj, uView, uModel;
out vec3 vNor; out vec3 vPos; out vec2 vUv; out float vSide; out float vSeal;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vPos = w.xyz; vNor = mat3(uModel) * aNor; vUv = aUv; vSide = aSide; vSeal = aSeal;
  gl_Position = uProj * uView * w;
}`;

const FRAG = `#version 300 es
precision highp float;
in vec3 vNor; in vec3 vPos; in vec2 vUv; in float vSide; in float vSeal;
uniform sampler2D uFront, uBack; uniform vec3 uEye;
out vec4 outColor;
vec3 toLin(vec3 c) { return pow(c, vec3(2.2)); }
void main() {
  vec3 n = normalize(vNor);
  if (!gl_FrontFacing) n = -n;
  // Crimped seals: fine ridges across the top and bottom seal strips
  if (vSeal > 0.0) {
    float r = sin(vUv.x * 520.0);
    n = normalize(n + vec3(r * 0.22 * vSeal, 0.0, 0.0));
  }
  vec3 base = toLin(vSide > 0.0 ? texture(uFront, vUv).rgb : texture(uBack, vUv).rgb);
  vec3 v = normalize(uEye - vPos);
  vec3 key = normalize(vec3(-0.5, 0.8, 1.0));
  vec3 fill = normalize(vec3(0.8, -0.2, 0.6));
  float dif = max(dot(n, key), 0.0) * 0.85 + max(dot(n, fill), 0.0) * 0.25 + 0.22;
  float spec = pow(max(dot(n, normalize(key + v)), 0.0), 48.0) * 0.28
             + pow(max(dot(n, normalize(fill + v)), 0.0), 24.0) * 0.06;
  float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.10;
  vec3 col = base * dif * (1.0 - 0.12 * vSeal) + vec3(spec + fres);
  outColor = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
}`;

// Pouch shape. Width/height match the print art (414.85 x 378 pt).
const W = 1.097, H = 1.0, PUFF = 0.085, SEAL = 0.075, NX = 72, NY = 64;

function buildPouch() {
  const pos = [], nor = [], uv = [], side = [], seal = [], idx = [];
  const sealEdge = 1 - (2 * SEAL) / H;        // |sy| beyond this is flat seal
  const surf = (sx, sy, s) => {               // sx, sy in [-1, 1]; s = +1 front, -1 back
    const fx = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(sx), 6)));
    const t = Math.min(1, Math.max(0, (sealEdge - Math.abs(sy)) / 0.42));
    const g = 1 - (1 - t) * (1 - t);
    const z = s * PUFF * fx * g;
    const pinch = 1 - 0.04 * g * (1 - sy * sy);  // sides pull in where it's fullest
    return [sx * W / 2 * pinch, sy * H / 2, z];
  };
  for (const s of [1, -1]) {
    const start = pos.length / 3;
    for (let j = 0; j <= NY; j++) {
      for (let i = 0; i <= NX; i++) {
        const sx = -1 + 2 * i / NX, sy = -1 + 2 * j / NY, e = 1e-3;
        const p = surf(sx, sy, s);
        const ax = surf(sx + e, sy, s), bx = surf(sx - e, sy, s);
        const ay = surf(sx, sy + e, s), by = surf(sx, sy - e, s);
        const dx = ax.map((v, k) => v - bx[k]), dy = ay.map((v, k) => v - by[k]);
        let n = [dx[1] * dy[2] - dx[2] * dy[1], dx[2] * dy[0] - dx[0] * dy[2], dx[0] * dy[1] - dx[1] * dy[0]];
        const L = Math.hypot(...n) || 1; n = n.map(v => v / L * s);
        pos.push(...p); nor.push(...n);
        const u = (sx + 1) / 2;
        uv.push(s > 0 ? u : 1 - u, 1 - (sy + 1) / 2);
        side.push(s);
        seal.push(Math.abs(sy) > sealEdge ? 1 : 0);
      }
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const a = start + j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
      if (s > 0) idx.push(a, b, d, a, d, c); else idx.push(a, d, b, a, c, d);  // back faces outward too
    }
  }
  return { pos, nor, uv, side, seal, idx };
}

// Small matrix helpers (column-major 4x4)
const persp = (fov, asp, n, f) => { const t = 1 / Math.tan(fov / 2); return [t / asp,0,0,0, 0,t,0,0, 0,0,(f + n) / (n - f),-1, 0,0,2 * f * n / (n - f),0]; };
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const rotX = a => [1,0,0,0, 0,Math.cos(a),Math.sin(a),0, 0,-Math.sin(a),Math.cos(a),0, 0,0,0,1];
const rotY = a => [Math.cos(a),0,-Math.sin(a),0, 0,1,0,0, Math.sin(a),0,Math.cos(a),0, 0,0,0,1];
const rotZ = a => [Math.cos(a),Math.sin(a),0,0, -Math.sin(a),Math.cos(a),0,0, 0,0,1,0, 0,0,0,1];
const trans = (x, y, z) => [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1];

let MESH;

export function mountBag(el, { front, back, label }) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) {                                   // fallback: flat front image
    const img = new Image(); img.src = front; img.alt = label; img.className = "bag-fallback"; el.append(img); return;
  }
  canvas.setAttribute("aria-hidden", "true");   // the container carries the label
  if (!el.hasAttribute("aria-label")) el.setAttribute("aria-label", label);
  el.append(canvas);

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog); gl.useProgram(prog);

  MESH = MESH || buildPouch();
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const attr = (name, data, size) => {
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  };
  attr("aPos", MESH.pos, 3); attr("aNor", MESH.nor, 3); attr("aUv", MESH.uv, 2); attr("aSide", MESH.side, 1); attr("aSeal", MESH.seal, 1);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(MESH.idx), gl.STATIC_DRAW);

  const U = n => gl.getUniformLocation(prog, n);
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  let loaded = 0;
  const tex = (unit, url) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([226, 50, 0, 255]));
    const img = new Image(); img.crossOrigin = "anonymous";
    img.onload = () => {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      loaded++; kick();
    };
    img.src = url;
  };
  tex(0, front); tex(1, back);
  gl.uniform1i(U("uFront"), 0); gl.uniform1i(U("uBack"), 1);
  gl.enable(gl.DEPTH_TEST);

  // Motion: a spring chases the target angle (0 = front, PI = back) plus a pointer tilt.
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let angle = 0, vel = 0, target = 0, tiltX = 0, tiltY = 0, tx = 0, ty = 0, raf = 0, last = 0;
  const state = { flipped: false };

  function resize() {
    const r = el.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(r.width * dpr)); canvas.height = Math.max(1, Math.round(r.height * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  function draw() {
    const asp = canvas.width / canvas.height;
    const proj = persp(0.52, asp, 0.1, 20);
    const dist = Math.max(2.7, 2.7 * 1.25 / asp);      // keep the whole pouch in frame, with breathing room
    const view = trans(0, 0, -dist);
    const model = mul(rotZ(-0.04), mul(rotX(0.10 + tiltX), rotY(angle + tiltY)));
    gl.uniformMatrix4fv(U("uProj"), false, proj); gl.uniformMatrix4fv(U("uView"), false, view);
    gl.uniformMatrix4fv(U("uModel"), false, model); gl.uniform3f(U("uEye"), 0, 0, dist);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, MESH.idx.length, gl.UNSIGNED_SHORT, 0);
  }
  function frame(t) {
    const dt = Math.min(3, last ? (t - last) / 16.67 : 1); last = t;
    if (still) { angle = target; tiltX = tiltY = 0; }
    else {
      for (let i = 0; i < Math.round(dt); i++) { vel += (target - angle) * 0.055; vel *= 0.84; angle += vel; }
      tiltX += (tx - tiltX) * 0.12; tiltY += (ty - tiltY) * 0.12;
    }
    draw();
    const moving = Math.abs(target - angle) > 1e-3 || Math.abs(vel) > 1e-4 || Math.abs(tx - tiltX) > 1e-4 || Math.abs(ty - tiltY) > 1e-4;
    raf = moving ? requestAnimationFrame(frame) : 0;
    if (!moving) last = 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  state.set = flipped => { state.flipped = flipped; target = flipped ? Math.PI : 0; el.dispatchEvent(new CustomEvent("bagflip", { detail: flipped })); kick(); };
  state.pose = a => { angle = target = a; vel = 0; kick(); };   // for testing: jump to an angle
  el.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") state.set(true); });
  el.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") { state.set(false); tx = ty = 0; kick(); } });
  el.addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    ty = ((e.clientX - r.left) / r.width - 0.5) * 0.5;
    tx = ((e.clientY - r.top) / r.height - 0.5) * 0.3;
    kick();
  });
  el.addEventListener("click", e => { if (e.pointerType !== "mouse") state.set(!state.flipped); });

  new ResizeObserver(() => { resize(); kick(); }).observe(el);
  resize(); kick();
  return state;
}
