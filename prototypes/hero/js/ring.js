// Rotary flavor selector, seen from directly above: the bags lie flat on an invisible turntable
// whose center sits below the bottom of the hero, so only the top arc shows. The selected flavor
// is at 12 o'clock; neighbors peek in at the sides and the rest curve out of view.
// The flavors repeat around the disc so it always looks full.
// Turn it by dragging empty space (it spins around its center, like a real turntable), the arrow
// buttons, the arrow keys, or the flavor buttons. It keeps a little momentum, then snaps.

export function createRing({ hero, wrap, flavors, onLive, onSettle }) {
  // about 10 bags around the disc, always a whole number of rounds of the flavors (no repeats side by side)
  const N = flavors.length, slots = N * Math.max(2, Math.round(10 / N)), STEP = Math.PI * 2 / slots;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let rot = 0, vel = 0, target = 0, dragging = false, dragA = 0, dragRot = 0, hist = [];
  let live = 0, settled = 0, geo = null;
  const mod = (a, n) => ((a % n) + n) % n;
  const flavorAt = slot => mod(slot, slots) % N;

  // one flat bag image per slot
  wrap.innerHTML = Array.from({ length: slots }, (_, k) =>
    `<img class="bag-slot" src="${flavors[flavorAt(k)].front}" alt="" draggable="false">`).join("");
  const imgs = [...wrap.children];

  // Everything is sized from one unit, taken from whichever side of the window is tighter,
  // so the turntable, the bags and the bowl keep their proportions at any window size.
  const SELECTED = 1.5;                                        // the bag at the top is 50% larger
  function measure() {
    const W = hero.clientWidth, H = hero.clientHeight, phone = W < 760;
    const u = phone ? Math.min(H * 0.58, W * 1.25) : Math.min(H, W * 0.6);
    const R = 0.68 * u;
    geo = { cx: W * (phone ? 0.5 : 0.68), cy: H + (phone ? 0.04 : 0.08) * u, R, pw: 0.34 * R };
    for (const im of imgs) im.style.width = `${geo.pw}px`;
  }
  new ResizeObserver(measure).observe(hero); measure();

  function layout() {
    imgs.forEach((im, k) => {
      const a = (k - rot) * STEP;                              // 0 = 12 o'clock
      const near = Math.pow(Math.max(0, Math.cos(a)), 40);        // 1 only near the top spot
      const s = 1 + (SELECTED - 1) * near;
      const r = geo.R + (s - 1) * geo.pw * 0.6;                    // a bigger bag sits further out, clear of the bowl
      const x = geo.cx + Math.sin(a) * r, y = geo.cy - Math.cos(a) * r;
      im.style.transform = `translate(${x - geo.pw / 2}px, ${y - im.offsetHeight / 2}px) rotate(${a}rad) scale(${s})`;
      im.style.zIndex = near > 0.5 ? "2" : "1";
      im.style.visibility = Math.cos(a) < -0.2 ? "hidden" : "visible";   // skip the ones far below the edge
    });
  }

  function update(dt) {
    if (!dragging) {
      if (still) { rot = target; vel = 0; }
      else {
        const k = 70, c = 2 * Math.sqrt(k) * 0.8;
        vel += ((target - rot) * k - vel * c) * dt;
        rot += vel * dt;
      }
    }
    const near = flavorAt(Math.round(rot));
    if (near !== live) { live = near; onLive(near); }
    if (!dragging && Math.abs(target - rot) < 0.003 && Math.abs(vel) < 0.02) {
      rot = target; vel = 0;
      const idx = flavorAt(Math.round(target));
      if (idx !== settled) { settled = idx; onSettle(idx); }
    }
    layout();
  }

  const angleAt = (x, y) => { const r = hero.getBoundingClientRect(); return Math.atan2(x - r.left - geo.cx, geo.cy - (y - r.top)); };
  return {
    get dragging() { return dragging; },
    start(x, y) { dragging = true; dragA = angleAt(x, y); dragRot = rot; vel = 0; hist = [[performance.now(), rot]]; },
    move(x, y) {
      if (!dragging) return;
      let d = angleAt(x, y) - dragA;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      rot = dragRot - d / STEP;
      hist.push([performance.now(), rot]); if (hist.length > 6) hist.shift();
    },
    end() {
      if (!dragging) return;
      dragging = false;
      const now = performance.now(), r = hist.filter(h => now - h[0] < 100);
      const v = r.length >= 2 ? (r[r.length - 1][1] - r[0][1]) / Math.max(0.016, (r[r.length - 1][0] - r[0][0]) / 1000) : 0;
      vel = Math.max(-8, Math.min(8, v));
      target = Math.round(rot + vel * 0.22);                    // a flick carries on to the next bag
    },
    by(d) { target = Math.round(target) + d; },
    to(i) {                                                     // nearest slot showing flavor i
      const cur = Math.round(target);
      let best = 0;
      for (let d = 0; d <= slots; d++) { if (flavorAt(cur + d) === i) { best = d; break; } if (flavorAt(cur - d) === i) { best = -d; break; } }
      target = cur + best;
    },
    update,
    geo: () => geo,
  };
}
