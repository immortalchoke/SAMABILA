// Flavor selector: the bags sit on a big circle whose center is off to the lower right, behind
// the bowl, so only its upper-left part shows. The selected pouch floats at the bowl's upper left;
// the next flavor sits above, the previous one below-left. Bags stay upright; the ones not
// selected are smaller and blurred. Drag empty space sideways, use the edge arrows, or arrow keys.

export function createRing({ hero, wrap, flavors, onLive, onSettle }) {
  // about 10 bags around the disc, always a whole number of rounds of the flavors (no repeats side by side)
  const N = flavors.length, slots = N * Math.max(2, Math.round(15 / N)), STEP = Math.PI * 2 / slots;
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
  // Layout: three distinct layouts, one per reference mockup, each in its own design pixels.
  // The window picks one (portrait: phone; 1200 and wider: desktop; otherwise laptop), then the
  // whole layout scales as one picture to fit the window and centers in it, like an image set
  // to "contain". Copy, type, pouch, bowl and ingredients all scale by the same factor k, so
  // nothing can collide or squeeze at in-between sizes.
  //
  // Real-world scale: the pouch holds 5 oz (145 g), so it's about 15 × 18 cm; a ramen bowl is
  // about 20 cm across. The pouch stands a little behind the bowl, so its height is set to 0.8 ×
  // the bowl's width. Swap in measured sizes when we have them.
  //
  // Bags: they sit on one circle (radius ring, in layout pixels) whose center is off to the lower
  // right. The selected pouch sits 60° left of 12 o'clock, its neighbors 24° to either side. The
  // neighbors stay small (nw wide), as in the mockups, and blurred.
  const POUCH_ASPECT = 798 / 656, ARC_A = -60 * Math.PI / 180, POUCH_PER_BOWL = 0.8;
  const LAYOUTS = {
    desktop: { W: 1440, H: 810, copy: { x: 146, y: 405, center: true, w: 384, h1: 96, lead: 28 },
               pouch: { x: 784, y: 356 }, bowl: { w: 610, x: 1117, rim: 340 }, ring: 894, nw: 148, arrowY: 405, chili: 175 },
    laptop:  { W: 1024, H: 768, copy: { x: 118, y: 384, center: true, w: 296, h1: 64, lead: 16 },
               pouch: { x: 600, y: 393 }, bowl: { w: 466, x: 785, rim: 380 }, ring: 683, nw: 118, arrowY: 384, chili: 130 },
    phone:   { W: 390, H: 844, copy: { x: 72, y: 505, center: false, w: 246, h1: 64, lead: 16 },
               pouch: { x: 106, y: 235 }, bowl: { w: 288, x: 242, rim: 240 }, ring: 441, nw: 72, arrowY: 611, chili: 100 },
  };
  const copyEl = hero.querySelector(".copy"), h1El = copyEl.querySelector("h1"),
        subEl = copyEl.querySelector(".sub"), ctaEl = copyEl.querySelector(".cta");
  function measure() {
    const W = hero.clientWidth, H = hero.clientHeight;
    const name = W / H < 0.85 ? "phone" : W >= 1200 ? "desktop" : "laptop", L = LAYOUTS[name];
    const k = Math.min(W / L.W, H / L.H);
    const fx = (W - L.W * k) / 2, fy = (H - L.H * k) / 2;
    const X = v => fx + v * k, Y = v => fy + v * k;
    // copy: placed and sized on the layout; small print never drops below 12px
    const c = L.copy;
    Object.assign(copyEl.style, { left: `${X(c.x)}px`, top: `${Y(c.y)}px`, width: `${c.w * k}px`,
      transform: c.center ? "translateY(-50%)" : "none" });
    h1El.style.fontSize = `${c.h1 * k}px`;
    subEl.style.fontSize = `${Math.max(12, c.lead * k)}px`;
    subEl.style.marginTop = `${16 * k}px`;
    ctaEl.style.fontSize = `${Math.max(12, 16 * k)}px`;
    ctaEl.style.height = `${Math.max(26, 32 * k)}px`;
    ctaEl.style.marginTop = `${24 * k}px`;
    const pouchH = L.bowl.w * POUCH_PER_BOWL * k;
    const pw = pouchH / POUCH_ASPECT;                            // the selected pouch's width
    const sel = pw / (L.nw * k);                                 // how much bigger it is than a neighbor
    geo = { W, H, k, name, arrowY: Y(L.arrowY), pw, sel, bw: L.bowl.w * k, cx: X(L.bowl.x), rimTop: Y(L.bowl.rim),
            bagX: X(L.pouch.x), bagY: Y(L.pouch.y), chili: L.chili * k };
    geo.arcR = L.ring * k; geo.arcA = ARC_A;
    geo.gap = geo.arcR * STEP;                                   // drag distance for one bag
    geo.ox = geo.bagX - geo.arcR * Math.sin(ARC_A);             // circle center, lower right
    geo.oy = geo.bagY + geo.arcR * Math.cos(ARC_A);
    for (const im of imgs) im.style.width = `${pw}px`;
  }
  new ResizeObserver(measure).observe(hero); measure();

  function layout() {
    imgs.forEach((im, k) => {
      const d = mod(k - rot + slots / 2, slots) - slots / 2;       // slots from the center, wrapping round
      const far = Math.min(1, Math.abs(d));
      const near = Math.pow(1 - far, 2);
      const s = 1 / geo.sel + (1 - 1 / geo.sel) * near;          // full size when selected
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
