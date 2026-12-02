// Rotary flavor selector: the pouches float on an invisible ring. The selected flavor sits at the
// front, large and sharp; the others sit around the back, smaller, higher and softly blurred.
// Turn it by dragging empty space (sideways swipe on touch), the arrow buttons, the arrow keys,
// or the flavor buttons. It keeps a little momentum, then snaps to the nearest flavor.

export function createRing({ hero, wrap, count, onLive, onSettle }) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let rot = 0, vel = 0, target = 0, dragging = false, dragX = 0, dragRot = 0, hist = [];
  let live = 0, settled = 0, geo = null;
  const pouches = [...wrap.children];
  const states = [];                       // pouch3d states, filled in as they mount
  const mod = (a, n) => ((a % n) + n) % n;

  function measure() {
    const W = hero.clientWidth, H = hero.clientHeight, phone = W < 760;
    geo = phone
      ? { cx: W * 0.5, cy: H * 0.56, rx: W * 0.33, ry: H * 0.1, pw: W * 0.5 }
      : { cx: W * 0.685, cy: H * 0.36, rx: W * 0.18, ry: H * 0.12, pw: Math.min(W * 0.31, 450) };
    for (const p of pouches) { p.style.width = `${geo.pw}px`; }
  }
  new ResizeObserver(measure).observe(hero); measure();

  function layout(t) {
    const N = count;
    pouches.forEach((p, i) => {
      const th = (i - rot) / N * Math.PI * 2;
      const c = Math.cos(th), s = Math.sin(th), front = (c + 1) / 2;        // front: 1 at the front, 0 at the back
      const scale = 0.5 + 0.5 * front;
      const bob = Math.sin(t * 1.3 + i * 2.1) * 6 * scale;
      const x = geo.cx + s * geo.rx, y = geo.cy - (1 - front) * geo.ry + bob;
      p.style.transform = `translate(${x - geo.pw / 2}px, ${y - geo.pw * 0.625}px) scale(${scale})`;
      p.style.zIndex = String(Math.round(front * 100));
      p.style.filter = front > 0.97 ? "none" : `blur(${((1 - front) * 3).toFixed(2)}px)`;
      p.style.opacity = (0.55 + 0.45 * front).toFixed(3);
      const yaw = -s * 0.9;                                                // side pouches turn with the ring
      if (states[i] && Math.abs((states[i]._yaw ?? 9) - yaw) > 0.002) { states[i]._yaw = yaw; states[i].pose(yaw); }
    });
  }

  function update(dt, t) {
    if (!dragging) {
      if (still) { rot = target; vel = 0; }
      else {
        const k = 70, c = 2 * Math.sqrt(k) * 0.8;                        // springy snap with a hint of overshoot
        vel += ((target - rot) * k - vel * c) * dt;
        rot += vel * dt;
      }
    }
    const near = mod(Math.round(rot), count);
    if (near !== live) { live = near; onLive(near); }
    if (!dragging && Math.abs(target - rot) < 0.003 && Math.abs(vel) < 0.02) {
      rot = target; vel = 0;
      const idx = mod(Math.round(target), count);
      if (idx !== settled) { settled = idx; onSettle(idx); }
    }
    layout(t);
  }

  const step = () => geo.rx * 1.15;                                      // drag distance for one flavor
  return {
    states,
    get dragging() { return dragging; },
    start(x) { dragging = true; dragX = x; dragRot = rot; vel = 0; hist = [[performance.now(), x]]; },
    move(x) {
      if (!dragging) return;
      rot = dragRot - (x - dragX) / step();
      hist.push([performance.now(), x]); if (hist.length > 6) hist.shift();
    },
    end() {
      if (!dragging) return;
      dragging = false;
      const now = performance.now(), r = hist.filter(h => now - h[0] < 100);
      const v = r.length >= 2 ? -((r[r.length - 1][1] - r[0][1]) / step()) / Math.max(0.016, (r[r.length - 1][0] - r[0][0]) / 1000) : 0;
      vel = Math.max(-6, Math.min(6, v));
      target = Math.round(rot + vel * 0.22);                              // a flick carries it on to the next flavor
    },
    by(d) { target = Math.round(target) + d; },
    to(i) {                                                               // shortest way round to flavor i
      const cur = Math.round(target), diff = mod(i - cur + count / 2, count) - count / 2;
      target = cur + Math.round(diff);
    },
    update,
    geo: () => geo,
  };
}
