// Flavor selector on a big, zoomed-in rotary: the bags sit on the arc of a circle whose center is
// off-screen to the lower right, so only the upper-left part of the arc shows. The selected bag
// stays upright above the bowl; the next ones curve up and away to the upper right, the previous
// ones sweep down to the left behind the text, tilting with the arc. Non-selected bags are
// smaller and blurred. Drag empty space sideways, use the edge arrows, or the arrow keys.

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
    const R = 0.68 * u;                                          // bowl radius comes from this
    const pw = 0.34 * R;
    geo = { cx: W * (phone ? 0.5 : 0.68), cy: H + (phone ? 0.04 : 0.08) * u, R, pw, gap: pw * 1.55, W };
    geo.lineY = geo.cy - R - (SELECTED - 1) * pw * 0.6;            // the selected bag's center, above the bowl
    // the rotary: radius and where the selected bag sits on it (radians left of 12 o'clock)
    geo.arcR = phone ? W * 2.2 : H * 1.7;
    geo.arcA = phone ? -0.45 : -0.6;
    geo.ox = geo.cx - geo.arcR * Math.sin(geo.arcA);              // circle center, off-screen lower right
    geo.oy = geo.lineY + geo.arcR * Math.cos(geo.arcA);
    geo.H = H;
    for (const im of imgs) im.style.width = `${geo.pw}px`;
  }
  new ResizeObserver(measure).observe(hero); measure();

  function layout() {
    imgs.forEach((im, k) => {
      const d = mod(k - rot + slots / 2, slots) - slots / 2;       // slots from the center, wrapping round
      const far = Math.min(1, Math.abs(d));
      const near = Math.pow(1 - far, 2);
      const s = 1 + (SELECTED - 1) * near;
      const a = geo.arcA + d * geo.gap / geo.arcR;                  // angle on the rotary
      const x = geo.ox + geo.arcR * Math.sin(a), y = geo.oy - geo.arcR * Math.cos(a);
      const m = geo.pw * 1.5;
      const off = x < -m || x > geo.W + m || y < -m || y > geo.H + m;
      im.style.visibility = off ? "hidden" : "visible";
      if (off) return;
      im.style.transform = `translate(${x - geo.pw / 2}px, ${y - im.offsetHeight / 2}px) rotate(${a - geo.arcA}rad) scale(${s})`;
      im.style.filter = `blur(${(far * 5).toFixed(2)}px) drop-shadow(4px 10px 10px rgba(35, 31, 32, ${(0.3 * (1 - far * 0.6)).toFixed(2)}))`;
      im.style.opacity = (1 - far * 0.35).toFixed(3);
      im.style.zIndex = near > 0.5 ? "2" : "1";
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


  return {
    get dragging() { return dragging; },
    start(x) { dragging = true; dragA = x; dragRot = rot; vel = 0; hist = [[performance.now(), rot]]; },
    move(x) {
      if (!dragging) return;
      rot = dragRot - (x - dragA) / geo.gap;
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
