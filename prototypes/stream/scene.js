// SAMABILA "Why SAMABILA" test scene: a hot water dispenser spout pouring a stream,
// a glass slammer tablet that scrolls into the stream, water sheeting over it,
// splashes and steam. Plain WebGL2, no library.
//
// Pass 1 raymarches the scene (dispenser, spout, tablet, water) into a texture, with
//        a blur amount per pixel based on distance from the focus.
// Pass 2 applies the depth-of-field blur.
// Pass 3 draws steam and droplets as particles on top.

const FS_HEAD = `#version 300 es
precision highp float;`;

const QUAD_VS = `#version 300 es
in vec2 aP; out vec2 vUv;
void main() { vUv = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }`;

const SCENE_FS = FS_HEAD + `
in vec2 vUv; out vec4 outColor;
uniform vec2 uRes; uniform float uTime;
uniform vec3 uRo, uFwd, uRight, uUp; uniform float uTanHalf, uFocus;
uniform vec3 uTabC; uniform mat3 uTabR;          // tablet center and world-to-local rotation
uniform float uWet, uFill, uLinger;             // water on the tablet: amount, how far down the sheet has run, leftover wetness
uniform sampler2D uArt;                         // R red disc, G white shapes, B ink
const vec3 SPOUT = vec3(0.55, 1.0, 0.0);
const float TR = 0.42, TH = 0.055, TRB = 0.045; // tablet radius, half thickness, edge rounding
const float ART = 0.37;                          // art radius under the glass

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float sdRoundBox(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float sdRoundCylY(vec3 p, float ra, float h, float rb) { vec2 d = vec2(length(p.xz) - ra + rb, abs(p.y) - h + rb); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - rb; }
float sdRoundCylZ(vec3 p, float ra, float h, float rb) { vec2 d = vec2(length(p.xy) - ra + rb, abs(p.z) - h + rb); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - rb; }
float sdEllipsoid(vec3 p, vec3 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / k1; }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }

float sdTabletLocal(vec3 q) {
  float d = sdRoundCylZ(q, TR, TH, TRB);
  d = smin(d, sdEllipsoid(q - vec3(0, 0, TH - 0.025), vec3(0.38, 0.38, 0.075)), 0.02);   // front glass dome
  d = smin(d, sdEllipsoid(q + vec3(0, 0, TH - 0.025), vec3(0.38, 0.38, 0.075)), 0.02);   // back dome
  return d;
}

// Solid things. Material: 1 dispenser body, 2 spout, 3 spout opening, 4 tablet
vec2 mapBase(vec3 p) {
  float body = sdRoundBox(p - vec3(1.35, 1.78, -0.25), vec3(1.05, 0.56, 0.95), 0.42);
  vec2 res = vec2(body, 1.0);
  float collar = sdRoundCylY(p - vec3(SPOUT.x, 1.19, SPOUT.z), 0.15, 0.05, 0.03);
  float nozzle = sdRoundCylY(p - vec3(SPOUT.x, 1.08, SPOUT.z), 0.075, 0.08, 0.025);
  float spout = smin(collar, nozzle, 0.03);
  float hole = sdRoundCylY(p - vec3(SPOUT.x, 1.0, SPOUT.z), 0.038, 0.02, 0.01);
  spout = max(spout, -hole);
  if (spout < res.x) res = vec2(spout, 2.0);
  if (hole < 0.004 && abs(p.y - 1.0) < 0.03 && length(p.xz - SPOUT.xz) < 0.042) res.y = 3.0;
  float tab = sdTabletLocal(uTabR * (p - uTabC));
  if (tab < res.x) res = vec2(tab, 4.0);
  return res;
}

// Water: the stream from the spout, and the sheet that runs over the tablet's face.
float mapWater(vec3 p) {
  float fall = max(0.0, SPOUT.y - p.y);
  float grow = smoothstep(0.15, 2.6, fall);                       // instability grows as it falls
  float wob = (0.0015 + 0.009 * grow) * sin(p.y * 13.0 + uTime * 21.0)
            + 0.004 * grow * sin(p.y * 29.0 - uTime * 17.0);
  vec2 c = vec2(SPOUT.x + wob, SPOUT.z + wob * 0.5);
  vec2 d2 = p.xz - c;
  float ang = atan(d2.y, d2.x);
  float r = 0.048 / (1.0 + 0.3 * fall);
  r *= 1.0 - 0.12 * smoothstep(0.0, 0.12, fall);                 // narrows just below the nozzle
  r *= 1.0 + 0.07 * grow * sin(p.y * 40.0 + uTime * 40.0) + 0.025 * grow * sin(p.y * 17.0 + uTime * 22.0);
  r += 0.0004 * sin(p.y * 90.0 + uTime * 55.0 + ang * 2.0);      // faint surface ripple
  float stream = length(d2) - r;
  stream = max(stream, p.y - SPOUT.y + 0.005);
  if (uWet > 0.01) {
    // The tablet breaks the stream: remove it where the tablet is, let it fall again below.
    vec3 q = uTabR * (p - uTabC);
    float span = TR * 0.86;
    float gap = abs(p.y - uTabC.y + 0.03) - span;
    stream = max(stream, 0.02 - gap - (1.0 - uWet) * 2.0);   // cut the stream only where the tablet is
    // Sheet over both faces: a band that fans out as it runs down from the top of the rim.
    float top = TR - 0.02, run = top - q.y;
    float w = 0.05 + 0.22 * clamp(run / 0.75, 0.0, 1.0);
    w *= 1.0 + 0.45 * (noise(vec2(q.y * 7.0 - uTime * 5.0, floor(q.x * 3.0))) - 0.5);
    float band = abs(q.x) - w;
    float reach = run - uFill * (2.0 * TR + 0.1);
    float ripple = (0.004 * sin(q.y * 46.0 + uTime * 24.0 + 6.0 * noise(vec2(q.x * 9.0, q.y * 4.0 - uTime * 3.0)))
                  + 0.002 * sin(q.x * 70.0 + q.y * 20.0 - uTime * 9.0)) * clamp(run * 3.0, 0.0, 1.0);
    float tab = sdTabletLocal(q);
    float sheet = max(max(tab - 0.018 * uWet + ripple, -tab), max(band, reach));   // a thin shell on the surface
    sheet = max(sheet, -run - 0.02);
    stream = smin(stream, sheet, 0.035);
  }
  return stream;
}

// A rectangular light: az/el center and half-size in radians, with crisp edges.
float softbox(vec3 d, float az0, float el0, float haz, float hel) {
  float az = atan(d.x, -d.z), el = asin(clamp(d.y, -1.0, 1.0));
  float da = abs(az - az0), de = abs(el - el0);
  return smoothstep(haz, haz - 0.012, da) * smoothstep(hel, hel - 0.03, de);
}
vec3 env(vec3 d) {
  // Dark studio lit like a beverage shoot: two tall strip lights behind at the sides (they
  // draw the bright lines down the water's edges), a softbox overhead, a key in front-left.
  vec3 c = vec3(0.012, 0.011, 0.011);
  c += vec3(1.0, 0.98, 0.95) * 5.0 * softbox(d, 1.25, 0.15, 0.07, 0.75);
  c += vec3(1.0, 0.93, 0.85) * 3.5 * softbox(d, -1.3, 0.1, 0.06, 0.7);
  c += vec3(1.0) * 1.6 * softbox(d, 0.0, 1.25, 0.9, 0.22);
  c += vec3(1.0, 0.96, 0.9) * 2.2 * softbox(d, -2.5, 0.5, 0.35, 0.3);
  c += vec3(0.9, 0.55, 0.3) * 0.18 * exp(-6.0 * dot(d.xy, d.xy)) * step(d.z, 0.0);
  return c;
}

vec3 background(vec3 rd) {
  vec3 c = vec3(0.02, 0.018, 0.019) + vec3(0.012, 0.01, 0.01) * smoothstep(-0.2, 0.6, rd.y);
  vec2 g = rd.xy - vec2(0.06, 0.02);
  c += vec3(0.6, 0.34, 0.18) * 0.32 * exp(-14.0 * dot(g, g));
  return c;
}

vec3 normalBase(vec3 p) { vec2 e = vec2(0.0015, 0.0);
  return normalize(vec3(mapBase(p + e.xyy).x - mapBase(p - e.xyy).x, mapBase(p + e.yxy).x - mapBase(p - e.yxy).x, mapBase(p + e.yyx).x - mapBase(p - e.yyx).x)); }
vec3 normalWater(vec3 p) { vec2 e = vec2(0.0015, 0.0);
  return normalize(vec3(mapWater(p + e.xyy) - mapWater(p - e.xyy), mapWater(p + e.yxy) - mapWater(p - e.yxy), mapWater(p + e.yyx) - mapWater(p - e.yyx))); }

vec2 marchBase(vec3 ro, vec3 rd) { float t = 0.0; for (int i = 0; i < 110; i++) { vec2 h = mapBase(ro + rd * t); if (h.x < 0.0008 * t) return vec2(t, h.y); t += h.x; if (t > 12.0) break; } return vec2(-1.0, 0.0); }
float marchWater(vec3 ro, vec3 rd, float tmax) { float t = 0.0; for (int i = 0; i < 90; i++) { float h = mapWater(ro + rd * t); if (h < 0.0006 * t) return t; t += h * 0.9; if (t > tmax) break; } return -1.0; }

float ao(vec3 p, vec3 n) { float o = 0.0, s = 1.0; for (int i = 1; i <= 4; i++) { float h = 0.04 * float(i); o += (h - mapBase(p + n * h).x) * s; s *= 0.6; } return clamp(1.0 - 2.5 * o, 0.0, 1.0); }

vec3 lightDiffuse(vec3 n) {
  vec3 key = normalize(vec3(-0.55, 0.55, 0.65)), rim = normalize(vec3(0.9, 0.25, -0.35));
  return vec3(1.0, 0.96, 0.9) * max(dot(n, key), 0.0) * 1.05 + vec3(1.0, 0.75, 0.5) * max(dot(n, rim), 0.0) * 0.6
       + vec3(0.55, 0.47, 0.42) * max(-n.y, 0.0) * 0.55 + vec3(0.12, 0.11, 0.11);
}

// Moving caustics: the bright web of light water throws onto what's under it.
float caustic(vec2 p) {
  vec2 i = p; float c = 1.0, inten = 0.005;
  for (int k = 0; k < 4; k++) {
    float t = uTime * 0.9 * (1.0 - 3.5 / float(k + 1));
    i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + t) / inten), p.y / (cos(i.y + t) / inten)));
  }
  c = 1.17 - pow(c / 4.0, 1.4);
  return pow(abs(c), 8.0);
}
vec3 shadeTablet(vec3 p, vec3 rd, vec3 n) {
  vec3 q = uTabR * (p - uTabC), nl = uTabR * n, rl = uTabR * rd;
  float fres = 0.05 + 0.95 * pow(1.0 - max(dot(-rd, n), 0.0), 5.0);
  vec3 refl = env(reflect(rd, n));
  float spec = pow(max(dot(reflect(rd, n), normalize(vec3(-0.55, 0.55, 0.65))), 0.0), 140.0) * 9.0
             + pow(max(dot(reflect(rd, n), normalize(vec3(0.9, 0.25, -0.35))), 0.0), 60.0) * 2.5;
  float face = abs(nl.z);
  bool front = nl.z > 0.0;
  if (face > 0.35 && length(q.xy) < 0.38) {
    // Through the glass: refract, then find the first layer the ray meets (ink, white, red).
    vec3 rr = refract(rl, nl, 1.0 / 1.5);
    float s = front ? 1.0 : -1.0;
    vec3 col = vec3(0.86, 0.84, 0.8);
    float base = TH - 0.02;
    float depths[3] = float[3](base - 0.004, base - 0.016, base - 0.03);
    vec3 cols[3] = vec3[3](vec3(0.137, 0.122, 0.125), vec3(0.98), vec3(0.886, 0.196, 0.0));
    bool hit = false;
    for (int k = 0; k < 3; k++) {
      float zk = s * depths[k];
      float t = (zk - q.z) / rr.z;
      vec2 xy = q.xy + rr.xy * t;
      if (!front) xy.x = -xy.x;
      vec2 uv = xy / (2.0 * ART) * vec2(1.0, -1.0) + 0.5;
      vec4 a = texture(uArt, uv);
      float m = k == 0 ? a.b : (k == 1 ? a.g : a.r);
      if (!front) m = k == 2 ? a.r : 0.0;               // the back shows the red disc only
      if (m > 0.5 && uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) { col = cols[k]; hit = true; break; }
    }
    vec3 lit = pow(col, vec3(2.2)) * (lightDiffuse(n) * 0.75 + 0.18);
    if (front && uWet > 0.01) {
      float run = (TR - 0.02) - q.y;
      float w = 0.05 + 0.22 * clamp(run / 0.75, 0.0, 1.0);
      float inBand = smoothstep(w + 0.01, w - 0.03, abs(q.x)) * step(run, uFill * (2.0 * TR + 0.1)) * step(-0.02, run) * uWet;
      lit *= 1.0 + inBand * (min(caustic(q.xy * 7.0 + vec2(0.0, uTime * 2.4)), 1.5) * 0.45 - 0.05);
    }
    // leftover droplets on the glass after the water passes
    float dots = smoothstep(0.82, 0.9, noise(q.xy * 34.0)) * uLinger;
    return lit * (1.0 - fres) + refl * (fres + dots * 0.5) + vec3(spec * (1.0 + dots * 3.0));
  }
  // Pearly edge
  vec3 alb = pow(vec3(0.9, 0.87, 0.82), vec3(2.2));
  return alb * lightDiffuse(n) * ao(p, n) + refl * (0.06 + fres * 0.5) + vec3(spec * 0.5);
}

vec3 shadeBase(vec3 p, vec3 rd, float m) {
  vec3 n = normalBase(p);
  if (m > 3.5) return shadeTablet(p, rd, n);
  vec3 alb = m < 1.5 ? vec3(0.9, 0.89, 0.86) : (m < 2.5 ? vec3(0.78, 0.78, 0.77) : vec3(0.05));
  alb = pow(alb, vec3(2.2));
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(-rd, n), 0.0), 5.0);
  return alb * lightDiffuse(n) * ao(p, n) + env(reflect(rd, n)) * (0.03 + fres * 0.35);
}

void main() {
  vec2 uv = (vUv * 2.0 - 1.0) * vec2(uRes.x / uRes.y, 1.0);
  vec3 rd = normalize(uFwd + uv.x * uRight * uTanHalf + uv.y * uUp * uTanHalf);
  vec2 hb = marchBase(uRo, rd);
  float tBase = hb.x < 0.0 ? 1e5 : hb.x;
  vec3 col = hb.x < 0.0 ? background(rd) : shadeBase(uRo + rd * hb.x, rd, hb.y);
  float tw = marchWater(uRo, rd, min(tBase, 12.0));
  float depth = tBase;
  if (tw > 0.0) {
    vec3 p = uRo + rd * tw, n = normalWater(p);
    float fres = 0.03 + 0.97 * pow(1.0 - max(dot(-rd, n), 0.0), 5.0);
    // What's behind the water, seen bent through it
    vec3 r1 = refract(rd, n, 1.0 / 1.33);
    vec3 pe = p; vec3 rOut = r1;
    float ti = 0.004;
    for (int i = 0; i < 28; i++) { float h = -mapWater(p + r1 * ti); if (h < 0.0006) break; ti += max(h, 0.002); if (ti > 0.35) break; }
    pe = p + r1 * ti;
    vec3 ne = normalWater(pe);
    rOut = refract(r1, -ne, 1.33);
    if (dot(rOut, rOut) < 0.5) rOut = reflect(r1, -ne);          // total internal reflection
    vec2 hb2 = marchBase(pe + rOut * 0.01, rOut);
    vec3 behind = hb2.x < 0.0 ? background(rOut) : shadeBase(pe + rOut * (0.01 + hb2.x), rOut, hb2.y);
    behind += env(rOut) * 0.25;                                   // strip lights seen through the water
    vec3 refl = env(reflect(rd, n));
    float spec = pow(max(dot(reflect(rd, n), normalize(vec3(-0.55, 0.55, 0.65))), 0.0), 300.0) * 8.0;
    vec3 hitTop = uTabC + vec3(0.0, 0.40, 0.0);
    float foam = uWet * exp(-pow(length(p - hitTop) / 0.13, 2.0)) * (0.5 + 0.5 * sin(uTime * 37.0 + p.y * 70.0));
    col = behind * vec3(0.97, 0.99, 1.0) * (1.0 - fres) + refl * fres + vec3(spec) * 0.6
        + vec3(0.92, 0.95, 1.0) * foam * 0.35;
    depth = tw;
  }
  // Blur amount from distance to the focus plane (the tablet)
  float coc = clamp(abs(depth - uFocus) / max(depth, 0.1) * 2.2, 0.0, 1.0);
  if (depth > 1e4) coc = 0.75;
  col = clamp((col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14), 0.0, 1.0);   // filmic tone curve
  col = pow(col, vec3(1.0 / 2.2));
  outColor = vec4(col, coc);
}`;

const DOF_FS = FS_HEAD + `
in vec2 vUv; out vec4 outColor;
uniform sampler2D uTex; uniform vec2 uRes; uniform float uMaxBlur; uniform float uTime; uniform vec2 uStream;
float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float nz(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hsh(i), hsh(i + vec2(1, 0)), f.x), mix(hsh(i + vec2(0, 1)), hsh(i + vec2(1, 1)), f.x), f.y); }
void main() {
  // heat shimmer: the air near the hot stream wavers
  float near = exp(-pow((vUv.x - uStream.x) / 0.07, 2.0)) * smoothstep(0.0, 0.3, uStream.y - vUv.y + 0.3);
  vec2 sh = (vec2(nz(vUv * vec2(26.0, 9.0) + vec2(0.0, -uTime * 1.6)), nz(vUv * vec2(9.0, 26.0) + vec2(3.1, -uTime * 1.3))) - 0.5) * 0.004 * near;
  vec2 uv0 = vUv + sh;
  vec4 c0 = texture(uTex, uv0);
  float r0 = c0.a * uMaxBlur;
  vec3 acc = c0.rgb; float wsum = 1.0;
  const float GA = 2.39996;
  for (int i = 1; i < 40; i++) {
    float f = sqrt(float(i) / 40.0);
    vec2 o = vec2(cos(float(i) * GA), sin(float(i) * GA)) * f * r0 / uRes;
    vec4 s = texture(uTex, uv0 + o);
    float w = smoothstep(0.0, 1.0, s.a * uMaxBlur / max(f * r0, 0.001));   // sharp pixels don't smear outward
    acc += s.rgb * w; wsum += w;
  }
  vec3 col = acc / wsum;
  // gentle vignette and grain for a filmic finish
  vec2 q = vUv - 0.5; col *= 1.0 - 0.45 * dot(q, q);
  col += (fract(sin(dot(vUv * uRes, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.015;
  outColor = vec4(col, 1.0);
}`;

const PART_VS = `#version 300 es
in vec4 aA; in vec4 aB; in vec4 aC;   // A: xyz, size (world). B: alpha, kind (0 steam, 1 droplet), seed, age. C: velocity
uniform vec3 uRo, uFwd, uRight, uUp; uniform float uTanHalf; uniform vec2 uRes;
out float vAlpha; out float vKind; out float vSeed; out float vAge; out vec2 vDir; out float vLen; out float vRad;
vec3 proj(vec3 P) { vec3 d = P - uRo; float z = dot(d, uFwd); vec2 s = vec2(dot(d, uRight), dot(d, uUp)) / (z * uTanHalf); s.x *= uRes.y / uRes.x; return vec3(s, z); }
void main() {
  vec3 a = proj(aA.xyz);
  gl_Position = vec4(a.xy, 0.0, 1.0);
  if (a.z < 0.05) gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
  float sizePx = max(1.5, aA.w / (a.z * uTanHalf) * uRes.y * 0.5);
  // Motion blur: how far it moves during a film camera's shutter (1/48 s)
  vec3 b = proj(aA.xyz - aC.xyz / 48.0);
  vec2 dpx = (a.xy - b.xy) * uRes * 0.5;
  float lenPx = aB.y > 0.5 ? length(dpx) : 0.0;
  float ps = clamp(sizePx + lenPx, 1.0, 512.0);
  gl_PointSize = ps;
  vDir = lenPx > 0.01 ? normalize(vec2(dpx.x, -dpx.y)) : vec2(0.0, 1.0);
  vLen = lenPx / ps; vRad = 0.5 * sizePx / ps;
  vAlpha = aB.x; vKind = aB.y; vSeed = aB.z; vAge = aB.w;
}`;

const PART_FS = FS_HEAD + `
in float vAlpha; in float vKind; in float vSeed; in float vAge; in vec2 vDir; in float vLen; in float vRad; out vec4 outColor;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c);
  if (vKind < 0.5) {
    // steam: soft, wispy, warm where the backlight catches it
    float n = fbm(c * 3.0 + vec2(vSeed * 17.0, vSeed * 9.0 - vAge * 0.35));
    float a = smoothstep(0.5, 0.0, r) * smoothstep(0.25, 0.75, n) * vAlpha;
    vec3 col = mix(vec3(0.95, 0.88, 0.8), vec3(1.0, 0.78, 0.55), 0.35);
    outColor = vec4(col * a, a);
  } else {
    // droplet: a short streak along its motion, brighter at the leading end
    vec2 h = vDir * vLen * 0.5;
    float t = clamp(dot(c + h, 2.0 * h) / max(dot(2.0 * h, 2.0 * h), 1e-5), 0.0, 1.0);
    float dist = length(c + h - 2.0 * h * t);
    float a = smoothstep(vRad, vRad * 0.35, dist) * vAlpha * (0.45 + 0.55 * t) / (1.0 + vLen * 2.5);
    vec3 col = vec3(0.9, 0.95, 1.0) * 1.4;
    outColor = vec4(col * a, a);
  }
}`;

// ---------- small math ----------
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => a.map((x, i) => x - b[i]);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
const clamp01 = t => Math.min(1, Math.max(0, t));
// rotation matrices (row-major 3x3, returned as column-major array for GLSL)
function rotXYZ(ax, ay, az) {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)];
  // R = Rz * Ry * Rx (local to world). We need world to local = R^T.
  const R = [
    [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx],
    [sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx],
    [-sy, cy * sx, cy * cx],
  ];
  // GLSL mat3 is column-major; to pass R^T, pass R's rows as columns.
  return [R[0][0], R[0][1], R[0][2], R[1][0], R[1][1], R[1][2], R[2][0], R[2][1], R[2][2]];
}

export function mountStream(canvas, { art, onProgress } = {}) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
  if (!gl) return null;

  const compile = (vs, fs) => {
    const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const U = {}; return { p, u: n => U[n] ?? (U[n] = gl.getUniformLocation(p, n)) };
  };
  const scene = compile(QUAD_VS, SCENE_FS), dof = compile(QUAD_VS, DOF_FS), part = compile(PART_VS, PART_FS);

  // full-screen triangle pair
  const quadVao = gl.createVertexArray(); gl.bindVertexArray(quadVao);
  const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  for (const pr of [scene, dof]) { const l = gl.getAttribLocation(pr.p, "aP"); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); }

  // art texture
  const artTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, artTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 0, 0, 255]));
  const img = new Image(); img.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, artTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }; img.src = art;

  // offscreen target for the scene pass
  let fbo, fboTex, W = 1, H = 1;
  const SCALE = 0.75;                                   // render the raymarch below screen resolution; the blur pass hides it
  function resize() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    W = Math.max(1, Math.round(canvas.width * SCALE)); H = Math.max(1, Math.round(canvas.height * SCALE));
    if (fboTex) gl.deleteTexture(fboTex); if (fbo) gl.deleteFramebuffer(fbo);
    fboTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, fboTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  new ResizeObserver(resize).observe(canvas); resize();

  // Camera: about 25 degrees to the side, slightly below the spout, looking up a little.
  const target = [-0.28, 0.24, 0.0];
  const yaw = 25 * Math.PI / 180;
  const ro = [target[0] + Math.sin(yaw) * 3.1, target[1] - 0.35, target[2] + Math.cos(yaw) * 3.1];
  const fwd = norm(sub(target, ro)), right = norm(cross(fwd, [0, 1, 0])), up = cross(right, fwd);
  const tanHalf = Math.tan(22 * Math.PI / 180);
  const spoutOnScreen = () => {           // screen position (0..1) of the spout, for the heat shimmer
    const d = sub([0.55, 1.0, 0.0], ro), z = d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2];
    const sx = (d[0] * right[0] + d[1] * right[1] + d[2] * right[2]) / (z * tanHalf) * (canvas.height / canvas.width);
    const sy = (d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) / (z * tanHalf);
    return [sx * 0.5 + 0.5, sy * 0.5 + 0.5];
  };
  let spoutUv = [0.7, 0.9];

  // Particles
  const MAXP = 900;
  const P = [];
  const pa = new Float32Array(MAXP * 12);
  const partVao = gl.createVertexArray(); gl.bindVertexArray(partVao);
  const pbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pbuf); gl.bufferData(gl.ARRAY_BUFFER, pa.byteLength, gl.DYNAMIC_DRAW);
  const la = gl.getAttribLocation(part.p, "aA"), lb = gl.getAttribLocation(part.p, "aB"), lc = gl.getAttribLocation(part.p, "aC");
  gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 4, gl.FLOAT, false, 48, 0);
  gl.enableVertexAttribArray(lb); gl.vertexAttribPointer(lb, 4, gl.FLOAT, false, 48, 16);
  gl.enableVertexAttribArray(lc); gl.vertexAttribPointer(lc, 4, gl.FLOAT, false, 48, 32);
  const rnd = (a, b) => a + Math.random() * (b - a);
  function emitSteam(x, y, z, spread, strength) {
    if (P.length >= MAXP) return;
    P.push({ k: 0, x: x + rnd(-spread, spread), y, z: z + rnd(-spread, spread), vx: rnd(-0.05, 0.05), vy: rnd(0.12, 0.28), vz: rnd(-0.04, 0.04),
             s: rnd(0.12, 0.22), gs: rnd(0.18, 0.35), life: rnd(2.6, 4.2), age: 0, a: rnd(0.10, 0.20) * strength, seed: Math.random() });
  }
  function emitDrop(x, y, z, vx, vy, vz) {
    if (P.length >= MAXP) return;
    P.push({ k: 1, x, y, z, vx, vy, vz, s: rnd(0.008, 0.016), gs: 0, life: 2.0, age: 0, a: rnd(0.6, 1.0), seed: Math.random() });
  }

  // Scroll state
  let progress = 0;
  const state = {
    setProgress(p) { progress = clamp01(p); },
  };

  // Tablet path from scroll: slide in from the left, sit under the stream tilted back, then drop away.
  function tabletPose(p) {
    const a = ease(clamp01(p / 0.35)), b = ease(clamp01((p - 0.7) / 0.3));
    let c = [lerp(0.05, 0.55, a), lerp(-2.1, 0.18, a), lerp(0.45, 0.0, a)];
    c = [lerp(c[0], 1.5, b), lerp(c[1], -1.9, b), lerp(c[2], 0.35, b)];
    const hold = clamp01((p - 0.35) / 0.35);
    const rx = lerp(0.15, -0.38, ease(clamp01((p - 0.25) / 0.2))) + b * 1.2;    // tip back so water runs over the face
    const ry = lerp(1.6, yaw * 0.85, a) + b * 0.8;                                 // face the camera when it arrives
    const rz = lerp(-0.6, 0.0, a) + Math.sin(hold * Math.PI * 2) * 0.04 - b * 0.9;
    return { c, rx, ry, rz };
  }

  let wet = 0, fill = 0, linger = 0, last = 0, steamAcc = 0, dropAcc = 0, wobble = 0;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function frame(tms) {
    const t = tms / 1000, dt = Math.min(0.05, last ? t - last : 0.016); last = t;
    const pose = tabletPose(progress);
    const c = pose.c;
    // Is the tablet's top rim in the stream?
    const inStream = Math.abs(c[0] - 0.55) < 0.22 && c[1] > -0.2 && c[1] < 0.45 && Math.abs(c[2]) < 0.2;
    wet += ((inStream ? 1 : 0) - wet) * Math.min(1, dt * 6);
    fill = inStream ? Math.min(1, fill + dt * 1.6) : Math.max(0, fill - dt * 2.5);
    linger = Math.max(linger * Math.exp(-dt / 6), wet);
    // a small knock when water first hits
    wobble = wobble * Math.exp(-dt * 3) + (inStream && fill < 0.08 ? 0.03 : 0);
    const rz = pose.rz + Math.sin(t * 9) * wobble;
    const R = rotXYZ(pose.rx, pose.ry, rz);

    if (!still) {
      // steam from the spout and along the stream
      steamAcc += dt * 9;
      while (steamAcc > 1) { steamAcc--; emitSteam(0.55, 0.95, 0, 0.04, 0.7); emitSteam(0.55 + rnd(-0.06, 0.06), rnd(-1.2, 0.9), rnd(-0.05, 0.05), 0.03, 0.55); }
      if (wet > 0.3) {
        const top = [0.55, c[1] + 0.4, c[2]];
        dropAcc += dt * 140 * wet;
        while (dropAcc > 1) {
          dropAcc--;
          if (Math.random() < 0.7) emitDrop(top[0] + rnd(-0.04, 0.04), top[1], top[2] + rnd(-0.03, 0.03), rnd(-0.9, 0.9), rnd(0.2, 1.1), rnd(-0.5, 0.7));
          else emitDrop(0.55 + rnd(-0.18, 0.18) * fill, c[1] - 0.4 * fill, c[2] + 0.06, rnd(-0.15, 0.15), rnd(-0.3, 0.0), rnd(0, 0.25));
        }
        if (Math.random() < dt * 14) emitSteam(top[0], top[1], top[2], 0.06, 1.0);
      }
      for (let i = P.length - 1; i >= 0; i--) {
        const q = P[i]; q.age += dt;
        if (q.k === 0) { q.vx += Math.sin(t * 0.7 + q.seed * 20) * 0.02 * dt; q.s += q.gs * dt; }
        else q.vy -= 4.2 * dt;
        q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        if (q.age > q.life || q.y < -2.5) P.splice(i, 1);
      }
    }
    let n = 0;
    for (const q of P) {
      const life = q.age / q.life;
      const a = q.k === 0 ? q.a * Math.sin(Math.PI * Math.min(1, life)) : q.a * (1 - life * 0.5);
      pa.set([q.x, q.y, q.z, q.s, a, q.k, q.seed, q.age, q.vx, q.vy, q.vz, 0], n * 12); n++;
    }

    // Pass 1: scene to texture
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, W, H);
    gl.useProgram(scene.p); gl.bindVertexArray(quadVao);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, artTex); gl.uniform1i(scene.u("uArt"), 0);
    gl.uniform2f(scene.u("uRes"), W, H); gl.uniform1f(scene.u("uTime"), still ? 0 : t);
    gl.uniform3fv(scene.u("uRo"), ro); gl.uniform3fv(scene.u("uFwd"), fwd); gl.uniform3fv(scene.u("uRight"), right); gl.uniform3fv(scene.u("uUp"), up);
    gl.uniform1f(scene.u("uTanHalf"), tanHalf);
    gl.uniform1f(scene.u("uFocus"), Math.hypot(...sub(c, ro)));
    gl.uniform3fv(scene.u("uTabC"), c); gl.uniformMatrix3fv(scene.u("uTabR"), false, R);
    gl.uniform1f(scene.u("uWet"), wet); gl.uniform1f(scene.u("uFill"), fill); gl.uniform1f(scene.u("uLinger"), linger);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Pass 2: depth of field to screen
    spoutUv = spoutOnScreen();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(dof.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fboTex); gl.uniform1i(dof.u("uTex"), 0);
    gl.uniform2f(dof.u("uRes"), W, H); gl.uniform1f(dof.u("uMaxBlur"), H * 0.022);
    gl.uniform1f(dof.u("uTime"), still ? 0 : t); gl.uniform2fv(dof.u("uStream"), spoutUv);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Pass 3: particles
    if (n) {
      gl.useProgram(part.p); gl.bindVertexArray(partVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, pbuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pa.subarray(0, n * 12));
      gl.uniform3fv(part.u("uRo"), ro); gl.uniform3fv(part.u("uFwd"), fwd); gl.uniform3fv(part.u("uRight"), right); gl.uniform3fv(part.u("uUp"), up);
      gl.uniform1f(part.u("uTanHalf"), tanHalf); gl.uniform2f(part.u("uRes"), canvas.width, canvas.height);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.POINTS, 0, n);
      gl.disable(gl.BLEND);
    }
    if (onProgress) onProgress({ wet, fill });
    raf = requestAnimationFrame(frame);
  }
  let raf = 0, running = false;
  state.start = () => { if (!running) { running = true; raf = requestAnimationFrame(frame); } };
  state.stop = () => { running = false; cancelAnimationFrame(raf); };
  state.step = tms => frame(tms);     // for testing: render one frame at a given time
  return state;
}
