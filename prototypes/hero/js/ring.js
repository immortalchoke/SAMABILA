// Flavor selector on a big rotary seen up close: the bags sit on a circle whose center is near the
// lower right corner, behind the bowl, so only its upper-left part shows. The selected bag floats
// at the bowl's upper left; the next flavor sits above, the previous one below-left. Bags stay
// upright; the ones not selected are smaller and blurred. Drag empty space sideways, use the edge
// arrows, or the arrow keys.

export function createRing({ hero, wrap, flavors, onLive, onSettle }) {
  // about 10 bags around the disc, always a whole number of rounds of the flavors (no repeats side by side)
  const N = flavors.length, slots = N * Math.max(2, Math.round(12 / N)), STEP = Math.PI * 2 / slots;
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
  const SELECTED = 1.6;                                        // the selected bag vs. the blurred ones
  // Two artboards, in design pixels. The whole composition (copy, bags, bowl, ingredients) is laid
  // out on one of them and scaled as a unit, so the proportions between text and images hold.
  // Wide windows use the desktop board; narrow ones the stacked portrait board, whichever is bigger.
  const FRAMES = {
    wide: { W: 1440, H: 735, copyX: 146, copyY: 362, center: true, copyW: 380, h1: 72, sub: 17, pill: 18,
            bowlW: 600, bowlCX: 1080, rimTop: 306, bagW: 242, bagCX: 752, bagCY: 300, arcR: 720, arcA: -1.01, chili: 175, arrowY: 367 },
    tall: { W: 390, H: 844, copyX: 26, copyY: 92, center: false, copyW: 340, h1: 46, sub: 15, pill: 16,
            bowlW: 360, bowlCX: 205, rimTop: 540, bagW: 160, bagCX: 105, bagCY: 495, arcR: 420, arcA: -0.8, chili: 110, arrowY: 495 },
  };
  // Desktop: height sets the scale, so the bowl always fills about half the section's height.
  // Width only limits it once the copy would run into the bag. The board sits on the section's
  // bottom edge. If the window is wider than the board, the board is centered; if it's narrower,
  // the copy stays pinned left and the bag and bowl pinned right, closing the empty gap between.
  const MIN_W = 1330;                                          // the narrowest the desktop board can squeeze to
  function boardFor(name, W, H) {
    const f = FRAMES[name];
    if (name === "tall") {
      const k = Math.min(W / f.W, H / f.H), fx = (W - f.W * k) / 2, fy = H - f.H * k;
      const X = v => fx + v * k;
      return { f, k, X, XC: X, Y: v => fy + v * k, area: k * k * f.W * f.H };
    }
    const k = Math.min(H / f.H, W / MIN_W), fy = H - f.H * k;
    let X, XC;
    if (W >= f.W * k) { const fx = (W - f.W * k) / 2; X = XC = v => fx + v * k; }
    else { XC = v => v * k; X = v => W - (f.W - v) * k; }
    return { f, k, X, XC, Y: v => fy + v * k, area: k * k * MIN_W * f.H };
  }
  function measure() {
    const W = hero.clientWidth, H = hero.clientHeight;
    const wide = boardFor("wide", W, H), tall = boardFor("tall", W, H);
    const name = wide.area >= tall.area ? "wide" : "tall", { f, k, X, XC, Y } = name === "wide" ? wide : tall;
    const pw = f.bagW * k / SELECTED;                          // width of a bag that isn't selected
    geo = { W, H, name, k, f, X, XC, Y, pw, bw: f.bowlW * k, cx: X(f.bowlCX), rimTop: Y(f.rimTop),
            bagX: X(f.bagCX), bagY: Y(f.bagCY), arcR: f.arcR * k, arcA: f.arcA, chili: f.chili * k };
    geo.gap = geo.arcR * STEP;                                   // drag distance for one bag
    geo.ox = geo.bagX - geo.arcR * Math.sin(geo.arcA);          // circle center, lower right
    geo.oy = geo.bagY + geo.arcR * Math.cos(geo.arcA);
    for (const im of imgs) im.style.width = `${pw}px`;
  }
  new ResizeObserver(measure).observe(hero); measure();

  function layout() {
    imgs.forEach((im, k) => {
      const d = mod(k - rot + slots / 2, slots) - slots / 2;       // slots from the center, wrapping round
      const far = Math.min(1, Math.abs(d));
      const near = Math.pow(1 - far, 2);
      const s = 1 + (SELECTED - 1) * near;
      const a = geo.arcA + d * STEP;                                // angle on the rotary
      const x = geo.ox + geo.arcR * Math.sin(a), y = geo.oy - geo.arcR * Math.cos(a);
      const m = geo.pw * 1.5;
      const off = x < -m || x > geo.W + m || y < -m || y > geo.H + m;
      im.style.visibility = off ? "hidden" : "visible";
      if (off) return;
      im.style.transform = `translate(${x - geo.pw / 2}px, ${y - im.offsetHeight / 2}px) scale(${s})`;
      im.style.filter = `blur(${(far * 6).toFixed(2)}px) drop-shadow(4px 10px 10px rgba(35, 31, 32, ${(0.3 * (1 - far * 0.6)).toFixed(2)}))`;
      im.style.opacity = (1 - far * 0.3).toFixed(3);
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
