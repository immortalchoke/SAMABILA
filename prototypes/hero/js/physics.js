// Small 2D physics engine for the hero playground. Units are CSS pixels, y points down.
// Bodies are capsules (a segment with a radius). A circle is a capsule with zero length.

export class Body {
  constructor(o) {
    Object.assign(this, {
      x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0,
      hl: 0, r: 10,                  // half length of the segment, radius
      restitution: 0.32, friction: 0.45,
      kind: "chili", floating: false, grabbed: false, dead: false,
      roll: 0, rollV: 0,             // visual spin around the long axis (3D)
      age: 0,
    }, o);
    const len = 2 * this.hl, area = Math.PI * this.r * this.r + 2 * this.r * len;
    this.m = o.m ?? area * 0.001;
    this.I = o.I ?? this.m * ((len * len) / 12 + this.r * this.r / 2);
    this.im = 1 / this.m; this.iI = 1 / this.I;
  }
  ends() {
    const c = Math.cos(this.a), s = Math.sin(this.a);
    return [[this.x - c * this.hl, this.y - s * this.hl], [this.x + c * this.hl, this.y + s * this.hl]];
  }
  toWorld(lx, ly) { const c = Math.cos(this.a), s = Math.sin(this.a); return [this.x + c * lx - s * ly, this.y + s * lx + c * ly]; }
  toLocal(wx, wy) { const c = Math.cos(this.a), s = Math.sin(this.a), dx = wx - this.x, dy = wy - this.y; return [c * dx + s * dy, -s * dx + c * dy]; }
}

// closest points between segments p1-q1 and p2-q2
function segSeg(p1, q1, p2, q2) {
  const d1 = [q1[0] - p1[0], q1[1] - p1[1]], d2 = [q2[0] - p2[0], q2[1] - p2[1]], r = [p1[0] - p2[0], p1[1] - p2[1]];
  const a = d1[0] * d1[0] + d1[1] * d1[1], e = d2[0] * d2[0] + d2[1] * d2[1], f = d2[0] * r[0] + d2[1] * r[1];
  let s, t;
  if (a < 1e-9 && e < 1e-9) { s = t = 0; }
  else if (a < 1e-9) { s = 0; t = Math.min(1, Math.max(0, f / e)); }
  else {
    const c = d1[0] * r[0] + d1[1] * r[1];
    if (e < 1e-9) { t = 0; s = Math.min(1, Math.max(0, -c / a)); }
    else {
      const b = d1[0] * d2[0] + d1[1] * d2[1], den = a * e - b * b;
      s = den > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); }
      else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
    }
  }
  return [[p1[0] + d1[0] * s, p1[1] + d1[1] * s], [p2[0] + d2[0] * t, p2[1] + d2[1] * t]];
}

export class World {
  constructor() {
    this.bodies = [];
    this.gravity = 2600;
    this.bounds = { left: 0, top: 0, right: 800, bottom: 600 };
    this.onImpact = null;   // (body, speed, normal, point) => void
    this.time = 0;
  }
  add(b) { this.bodies.push(b); return b; }

  // Apply an impulse at a contact; returns the normal speed of impact.
  _contact(A, B, nx, ny, px, py, depth) {
    const rax = px - A.x, ray = py - A.y;
    const rbx = B ? px - B.x : 0, rby = B ? py - B.y : 0;
    const va = [A.vx - A.w * ray, A.vy + A.w * rax];
    const vb = B ? [B.vx - B.w * rby, B.vy + B.w * rbx] : [0, 0];
    const rvx = va[0] - vb[0], rvy = va[1] - vb[1];
    const vn = rvx * nx + rvy * ny;                 // n points from B (or wall) into A
    // positional correction
    const imA = A.grabbed ? A.im * 0.2 : A.im, imB = B ? (B.grabbed ? B.im * 0.2 : B.im) : 0;
    const corr = Math.max(depth - 0.5, 0) * 0.8 / (imA + imB);
    A.x += nx * corr * imA; A.y += ny * corr * imA;
    if (B) { B.x -= nx * corr * imB; B.y -= ny * corr * imB; }
    if (vn >= 0) return 0;
    const raXn = rax * ny - ray * nx, rbXn = rbx * ny - rby * nx;
    const kn = imA + imB + raXn * raXn * A.iI + (B ? rbXn * rbXn * B.iI : 0);
    const e = vn < -120 ? Math.min(A.restitution, B ? B.restitution : 0.35) : 0;
    const jn = -(1 + e) * vn / kn;
    A.vx += nx * jn * imA; A.vy += ny * jn * imA; A.w += raXn * jn * A.iI;
    if (B) { B.vx -= nx * jn * imB; B.vy -= ny * jn * imB; B.w -= rbXn * jn * B.iI; }
    // friction
    const tx = -ny, ty = nx, vt = rvx * tx + rvy * ty;
    const raXt = rax * ty - ray * tx, rbXt = rbx * ty - rby * tx;
    const kt = imA + imB + raXt * raXt * A.iI + (B ? rbXt * rbXt * B.iI : 0);
    let jt = -vt / kt; const mu = Math.sqrt(A.friction * (B ? B.friction : 0.5));
    jt = Math.max(-jn * mu, Math.min(jn * mu, jt));
    A.vx += tx * jt * imA; A.vy += ty * jt * imA; A.w += raXt * jt * A.iI;
    if (B) { B.vx -= tx * jt * imB; B.vy -= ty * jt * imB; B.w -= rbXt * jt * B.iI; }
    return -vn;
  }

  step(dt) {
    const SUB = 4, h = dt / SUB, bd = this.bounds;
    for (let s = 0; s < SUB; s++) {
      this.time += h;
      for (const b of this.bodies) {
        if (b.dead) continue;
        b.age += h;
        if (b.grabbed && b.target) {
          // Pinched: gravity still pulls on the body, and a pin joint holds the pinched point
          // at the pointer, so the ingredient hangs and swings from the fingertips.
          // Lighter gravity and real damping keep the swing slow and readable, not a whirl.
          b.vy += this.gravity * 0.45 * h;
          const [gx, gy] = b.toWorld(b.grabLocal[0], b.grabLocal[1]);
          const rx = gx - b.x, ry = gy - b.y;
          const pvx = b.vx - b.w * ry, pvy = b.vy + b.w * rx;          // velocity of the pinched point
          const beta = 0.25 / h;                                        // how hard it corrects position
          const cx = -pvx - (gx - b.target[0]) * beta, cy = -pvy - (gy - b.target[1]) * beta;
          const k11 = b.im + b.iI * ry * ry, k12 = -b.iI * rx * ry, k22 = b.im + b.iI * rx * rx;
          const det = k11 * k22 - k12 * k12 || 1e-9;
          const jx = (k22 * cx - k12 * cy) / det, jy = (k11 * cy - k12 * cx) / det;
          b.vx += jx * b.im; b.vy += jy * b.im; b.w += (rx * jy - ry * jx) * b.iI;
          b.w *= 1 - 13 * h;                                            // heavy damping: a gentle sway, then still
          b.w = Math.max(-1.5, Math.min(1.5, b.w));                     // never whips around
          b.rollV *= 1 - 8 * h;                                         // and doesn't flip through its views
        } else if (b.floating) {
          // drift upward, swaying, in the background
          const sway = Math.sin(this.time * 0.8 + b.seed * 9) * 14;
          b.vx += (sway - b.vx) * 0.8 * h;
          b.vy += (-b.riseSpeed - b.vy) * 0.8 * h;
          b.w += (Math.sin(this.time * 0.5 + b.seed * 5) * 0.35 - b.w) * 0.6 * h;
          if (b.y < bd.top - 160) { b.y = bd.bottom + 120; b.x = bd.left + (bd.right - bd.left) * (0.45 + Math.random() * 0.5); }
        } else {
          b.vy += this.gravity * h;
          b.vx *= 1 - 0.05 * h; b.vy *= 1 - 0.05 * h; b.w *= 1 - 0.4 * h;
          // resting on the floor: tip over to lie flat on its long side, like a real object would
          if (b.hl > 0 && this.time - (b.floorT ?? -9) < 0.05 && Math.hypot(b.vx, b.vy) < 220) {
            const flat = Math.round(b.a / Math.PI) * Math.PI;
            b.w += ((flat - b.a) * 55 - b.w * 9) * h;
            b.rollV *= 1 - 4 * h;
          }
        }
        b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h;
        b.roll += b.rollV * h; b.rollV *= 1 - 0.6 * h;
      }
      // walls (floor, sides, ceiling) for active bodies
      for (const b of this.bodies) {
        if (b.dead || b.floating) continue;
        for (const [px, py] of b.ends()) {
          const tests = [
            [py + b.r - bd.bottom, 0, -1, px, bd.bottom],
            [bd.left - (px - b.r), 1, 0, bd.left, py],
            [(px + b.r) - bd.right, -1, 0, bd.right, py],
            [bd.top - 400 - (py - b.r), 0, 1, px, bd.top - 400],
          ];
          for (const [depth, nx, ny, cx, cy] of tests) {
            if (depth > 0) {
              if (ny < 0) b.floorT = this.time;
              const sp = this._contact(b, null, nx, ny, cx, cy, depth);
              if (sp > 0 && this.onImpact) this.onImpact(b, sp, nx, ny, cx, cy);
            }
          }
        }
      }
      // body vs body
      const act = this.bodies.filter(b => !b.dead && !b.floating);
      for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) {
        const A = act[i], B = act[j];
        const rr = A.r + B.r;
        if (Math.abs(A.x - B.x) > A.hl + B.hl + rr || Math.abs(A.y - B.y) > A.hl + B.hl + rr) continue;
        const [ea0, ea1] = A.ends(), [eb0, eb1] = B.ends();
        const [pa, pb] = segSeg(ea0, ea1, eb0, eb1);
        let dx = pa[0] - pb[0], dy = pa[1] - pb[1], d = Math.hypot(dx, dy);
        if (d >= rr) continue;
        if (d < 1e-6) { dx = 0; dy = -1; d = 1e-6; }
        const nx = dx / d, ny = dy / d;
        const cx = pb[0] + nx * B.r, cy = pb[1] + ny * B.r;
        const sp = this._contact(A, B, nx, ny, cx, cy, rr - d);
        if (sp > 0 && this.onImpact) { this.onImpact(A, sp, nx, ny, cx, cy); this.onImpact(B, sp, -nx, -ny, cx, cy); }
      }
    }
    this.bodies = this.bodies.filter(b => !b.dead);
  }

  // Topmost body under a point (within a little slack)
  pick(x, y, slack = 12) {
    let best = null, bestD = Infinity;
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i]; if (b.dead || b.kind === "seed" || b.exit || b.leaving) continue;
      const [p0, p1] = b.ends();
      const [, q] = segSeg([x, y], [x, y], p0, p1);
      const d = Math.hypot(x - q[0], y - q[1]) - b.r;
      if (d < slack && d < bestD) { best = b; bestD = d; }
    }
    return best;
  }
}
