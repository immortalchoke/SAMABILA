// SAMABILA 3D stand-up pouch. Plain WebGL2, no library.
//
// mountPouch(element, { front, back, label }) builds the pouch from the front image's outline
// (a cutout photo with a transparent background), so notches and corners match the real bag.
// Depth: flat at the top seal, filling out toward the bottom, closed by a curved base gusset.
// Hover turns it around (spring); the pointer tilts it. Tap or Enter flips on touch and keyboard.

const VERT = `#version 300 es
in vec3 aPos; in vec3 aNor; in vec2 aUv; in float aSide;
uniform mat4 uProj, uView, uModel;
out vec3 vNor; out vec3 vPos; out vec2 vUv; out float vSide;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vPos = w.xyz; vNor = mat3(uModel) * aNor; vUv = aUv; vSide = aSide;
  gl_Position = uProj * uView * w;
}`;

const FRAG = `#version 300 es
precision highp float;
in vec3 vNor; in vec3 vPos; in vec2 vUv; in float vSide;
uniform sampler2D uFront, uBack; uniform vec3 uEye;
out vec4 outColor;
void main() {
  vec4 t = vSide > 0.0 ? texture(uFront, vUv) : texture(uBack, vUv);
  if (t.a < 0.5) discard;                      // outline comes from the cutout
  vec3 n = normalize(vNor);
  if (!gl_FrontFacing) n = -n;
  vec3 base = pow(t.rgb, vec3(2.2));
  vec3 v = normalize(uEye - vPos);
  vec3 key = normalize(vec3(-0.45, 0.7, 1.0));
  vec3 fill = normalize(vec3(0.8, -0.1, 0.6));
  // Photos already carry soft studio light, so the 3D light is gentle.
  float dif = 0.52 + max(dot(n, key), 0.0) * 0.42 + max(dot(n, fill), 0.0) * 0.12;
  float spec = pow(max(dot(n, normalize(key + v)), 0.0), 40.0) * 0.16;
  float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.06;
  vec3 col = base * dif + vec3(spec + fres);
  outColor = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
}`;

// Shape settings, as fractions of the bag's height
const DEPTH = 0.15;      // half-thickness at the fullest point (bottom)
const TOP_FLAT = 0.10;   // top seal and zipper area that stays flat
const SIDE_ROUND = 2.4;  // how square the cross-section is (higher = flatter middle)
const NX = 72, NY = 88, NB = 10;

function loadImage(url) {
  return new Promise((res, rej) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = rej; i.src = url; });
}

// Read the outline: for each row, where the bag starts and ends (as 0..1 of width).
function outline(img) {
  const w = 160, h = Math.round(160 * img.height / img.width);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
  const a = x.getImageData(0, 0, w, h).data;
  const rows = [];
  for (let y = 0; y < h; y++) {
    let l = -1, r = -1;
    for (let i = 0; i < w; i++) if (a[(y * w + i) * 4 + 3] > 128) { if (l < 0) l = i; r = i; }
    rows.push(l < 0 ? null : [l / (w - 1), r / (w - 1)]);
  }
  const at = v => rows[Math.min(h - 1, Math.max(0, Math.round(v * (h - 1))))];
  const inside = (u, v) => { const r = at(v); return r && u >= r[0] && u <= r[1]; };
  // Bottom edge: lowest filled row per column, mirrored (the bag is symmetric) and smoothed,
  // pulled in slightly so the mesh edge, not the cutout's soft edge, makes the silhouette.
  const raw = [];
  for (let i = 0; i < w; i++) { let b = null; for (let y = h - 1; y >= 0; y--) { const a2 = a[(y * w + i) * 4 + 3]; if (a2 > 128) { b = y / (h - 1); break; } } raw.push(b); }
  const sym = raw.map((b, i) => { const m = raw[w - 1 - i]; return b == null || m == null ? null : (b + m) / 2; });
  const smooth = sym.map((b, i) => { if (b == null) return null; let t = 0, n = 0; for (let k = -6; k <= 6; k++) { const q = sym[i + k]; if (q != null) { t += q; n++; } } return t / n - 0.012; });
  const bottom = u => smooth[Math.min(w - 1, Math.max(0, Math.round(u * (w - 1))))];
  return { at, inside, bottom };
}

function buildPouch(shape, W) {
  const H = 1, pos = [], uv = [], side = [], idx = [];
  // Depth profile down the bag (v = 0 top, 1 bottom): flat at the top, fullest at the bottom.
  const P = v => { const t = Math.min(1, Math.max(0, (v - TOP_FLAT) / (1 - TOP_FLAT))); const s = t * t * (3 - 2 * t); return DEPTH * Math.pow(s, 1.15); };
  // Across the width: round at the side seals, full in the middle.
  const across = (u, v) => {
    const r = shape.at(v); if (!r) return 0;
    const c = (r[0] + r[1]) / 2, hw = (r[1] - r[0]) / 2; if (hw <= 0) return 0;
    const s = Math.min(1, Math.abs(u - c) / hw);
    return Math.pow(Math.max(0, 1 - Math.pow(s, SIDE_ROUND)), 0.6);
  };
  const point = (u, v, s) => [(u - 0.5) * W, (0.5 - v) * H, s * P(v) * across(u, v)];

  const grids = [];
  for (const s of [1, -1]) {                   // front, back
    const start = pos.length / 3;
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const u = i / NX, v = (j / NY) * (shape.bottom(u) ?? 1);
      pos.push(...point(u, v, s));
      uv.push(s > 0 ? u : 1 - u, v); side.push(s);
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const a = start + j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
      if (s > 0) idx.push(a, b, d, a, d, c); else idx.push(a, d, b, a, c, d);
    }
    grids.push(start);
  }

  // Base gusset: joins the front's bottom edge to the back's, bowing down a little.
  const baseStart = pos.length / 3;
  const cols = [];
  for (let i = 0; i <= NX; i++) {
    const u = i / NX, vb = shape.bottom(u);
    cols.push(vb);
    for (let k = 0; k <= NB; k++) {
      const s = 1 - 2 * k / NB;                // +1 front edge to -1 back edge
      if (vb == null) { pos.push(0, 0, 0); uv.push(u, 0); side.push(1); continue; }
      const p = point(u, vb, 1), d = p[2];
      pos.push(p[0], p[1] - 0.35 * d * (1 - s * s), s * d);
      uv.push(u, Math.max(0, vb - 0.01)); side.push(1);
    }
  }
  for (let i = 0; i < NX; i++) {
    if (cols[i] == null || cols[i + 1] == null) continue;
    for (let k = 0; k < NB; k++) {
      const a = baseStart + i * (NB + 1) + k, b = a + 1, c = a + NB + 1, d = c + 1;
      idx.push(a, c, d, a, d, b);
    }
  }

  // Normals from neighbouring vertices
  const nor = new Array(pos.length).fill(0);
  const P3 = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]];
    const A = P3(a), B = P3(b), C = P3(c);
    const e1 = B.map((x, k) => x - A[k]), e2 = C.map((x, k) => x - A[k]);
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) nor[v * 3 + k] += n[k];
  }
  for (let i = 0; i < nor.length; i += 3) {
    const L = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1;
    nor[i] /= L; nor[i + 1] /= L; nor[i + 2] /= L;
  }
  return { pos, nor, uv, side, idx };
}

const persp = (fov, asp, n, f) => { const t = 1 / Math.tan(fov / 2); return [t / asp,0,0,0, 0,t,0,0, 0,0,(f + n) / (n - f),-1, 0,0,2 * f * n / (n - f),0]; };
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const rotX = a => [1,0,0,0, 0,Math.cos(a),Math.sin(a),0, 0,-Math.sin(a),Math.cos(a),0, 0,0,0,1];
const rotY = a => [Math.cos(a),0,-Math.sin(a),0, 0,1,0,0, Math.sin(a),0,Math.cos(a),0, 0,0,0,1];
const trans = (x, y, z) => [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1];

export async function mountPouch(el, { front, back, label }) {
  if (!el.hasAttribute("aria-label")) el.setAttribute("aria-label", label);
  const canvas = document.createElement("canvas");
  const coarse = matchMedia("(pointer: coarse)").matches;      // phones: no extra smoothing pass, fewer pixels
  const gl = canvas.getContext("webgl2", { antialias: !coarse, alpha: true, premultipliedAlpha: true });
  if (!gl) { const img = new Image(); img.src = front; img.alt = ""; img.className = "bag-fallback"; el.append(img); return {}; }
  canvas.setAttribute("aria-hidden", "true");
  el.append(canvas);

  const [fImg, bImg] = await Promise.all([loadImage(front), loadImage(back)]);
  const W = fImg.width / fImg.height;
  const mesh = buildPouch(outline(fImg), W);

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog); gl.useProgram(prog);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const attr = (name, data, size) => {
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  };
  attr("aPos", mesh.pos, 3); attr("aNor", mesh.nor, 3); attr("aUv", mesh.uv, 2); attr("aSide", mesh.side, 1);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(mesh.idx), gl.STATIC_DRAW);

  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  const tex = (unit, img) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  };
  tex(0, fImg); tex(1, bImg);
  const U = n => gl.getUniformLocation(prog, n);
  gl.uniform1i(U("uFront"), 0); gl.uniform1i(U("uBack"), 1);
  gl.enable(gl.DEPTH_TEST);

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let angle = 0, vel = 0, target = 0, tiltX = 0, tiltY = 0, tx = 0, ty = 0, raf = 0, last = 0;
  const state = { flipped: false };

  function resize() {
    const r = el.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2);
    canvas.width = Math.max(1, Math.round(r.width * dpr)); canvas.height = Math.max(1, Math.round(r.height * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  function draw() {
    const asp = canvas.width / canvas.height;
    const dist = Math.max(2.95, 2.95 * 0.9 / asp);       // fit the bag's height (and width on narrow canvases)
    gl.uniformMatrix4fv(U("uProj"), false, persp(0.5, asp, 0.1, 20));
    gl.uniformMatrix4fv(U("uView"), false, trans(0, 0, -dist));
    gl.uniformMatrix4fv(U("uModel"), false, mul(rotX(0.12 + tiltX), rotY(angle + tiltY - 0.18)));
    gl.uniform3f(U("uEye"), 0, 0, dist);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, mesh.idx.length, gl.UNSIGNED_INT, 0);
  }
  function frame(t) {
    const dt = Math.min(3, last ? (t - last) / 16.67 : 1); last = t;
    if (still) { angle = target; tiltX = tiltY = 0; }
    else {
      for (let i = 0; i < Math.max(1, Math.round(dt)); i++) { vel += (target - angle) * 0.05; vel *= 0.84; angle += vel; }
      tiltX += (tx - tiltX) * 0.12; tiltY += (ty - tiltY) * 0.12;
    }
    draw();
    const moving = Math.abs(target - angle) > 1e-3 || Math.abs(vel) > 1e-4 || Math.abs(tx - tiltX) > 1e-4 || Math.abs(ty - tiltY) > 1e-4;
    raf = moving ? requestAnimationFrame(frame) : 0;
    if (!moving) last = 0;
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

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
