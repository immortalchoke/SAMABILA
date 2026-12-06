import { makeFilter, velocity, blurFor } from "./motionblur.js?v=261205202642";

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
  // motion blur as the bags swing along the ring (they don't rotate, so a blur along x and y does)
  const mb = imgs.map(() => ({ f: makeFilter(), v: velocity() }));

  // Everything is sized from one unit, taken from whichever side of the window is tighter,
  // so the turntable, the bags and the bowl keep their proportions at any window size.
  // Layout: three distinct layouts, one per reference mockup, each in its own design pixels.
  // The window picks one (portrait: phone; 1200 and wider: desktop; otherwise laptop) and a
  // scale k. Within a layout everything scales by k, with these anchors:
  //  - the bowl is big and pinned to the bottom-right corner (cropped by both edges), so it
  //    sits on the same floor the ingredients fall to;
  //  - desktop and laptop: copy pinned left, pouch pinned right, both centered vertically;
  //  - phone: copy pinned to the top, pouch and bowl to the bottom.
  // block: the Multigrain ramen stack, which stands where the bowl does: its size (scale of the bowl's
  // width) and a nudge (design px).
  // Numbers are measured from the mockups (positions are pouch centers; bowl rim = its widest row).
  //
  // Bags sit on one circle (radius ring) whose center is off to the lower right. The selected
  // pouch sits 60° left of 12 o'clock, its neighbors 24° to either side, nw wide and blurred.
  const POUCH_ASPECT = 798 / 656, ARC_A = -60 * Math.PI / 180;   // pouch sizes as before the corner bowl
  const LAYOUTS = {
    desktop: { W: 1440, H: 810, maxW: 1340, copy: { x: 146, w: 384 },
               pouch: { fromRight: 656, dy: -49, h: 488 }, bowl: { w: 1000, fromRight: 223, rimUp: 195 }, block: { scale: 0.75, dx: 0, dy: 0 },
               ring: 894, nw: 148, chili: 175 },
    laptop:  { W: 1024, H: 768, maxW: 1024, copy: { x: 118, w: 296 },
               pouch: { fromRight: 424, dy: 9, h: 373 }, bowl: { w: 825, fromRight: 91, rimUp: 182 }, block: { scale: 0.75, dx: 0, dy: 0 },
               ring: 683, nw: 118, chili: 140 },
    phone:   { W: 390, H: 844, copy: { x: 72, top: 112, w: 246 },
               pouch: { x: 132, up: 290, h: 220 }, bowl: { w: 510, x: 400, rimUp: 184 }, block: { scale: 0.75, dx: -50, dy: 0 },
               ring: 441, nw: 72, chili: 100 },
  };
  const copyEl = hero.querySelector(".copy");
  function measure() {
    const W = hero.clientWidth, H = hero.clientHeight;
    const name = W / H < 0.85 ? "phone" : W >= 1200 ? "desktop" : "laptop", L0 = LAYOUTS[name];
    // the hero layout bench can override the bowl and the ramen block (window.HERO_TUNE, per layout)
    const T = window.HERO_TUNE?.[name] || {}, L = { ...L0, bowl: { ...L0.bowl, ...T.bowl }, block: { ...L0.block, ...T.block } };
    let k, copyLeft, copyTop, center, bagX, bagY, cx, rimY, arrowY;
    const c = L.copy;
    if (name === "phone") {
      k = Math.min(W / L.W, H / 669);                            // copy block + image block must both fit
      const ox = (W - L.W * k) / 2;
      copyLeft = ox + c.x * k; copyTop = c.top * k; center = false;
      bagX = ox + L.pouch.x * k; bagY = H - L.pouch.up * k;
      cx = ox + L.bowl.x * k; rimY = H - L.bowl.rimUp * k;
      arrowY = null;                                             // phone: level with the copy, set each frame
    } else {
      k = Math.min(H / L.H, W / L.maxW);
      const extra = Math.max(0, (W - L.W * k) / 2);              // very wide windows: center the copy and pouch
      copyLeft = extra + c.x * k; copyTop = H / 2; center = true;
      bagX = W - extra - L.pouch.fromRight * k; bagY = H / 2 + L.pouch.dy * k;
      cx = W - L.bowl.fromRight * k; rimY = H - L.bowl.rimUp * k;   // the bowl always hugs the corner
      arrowY = H / 2;
    }
    Object.assign(copyEl.style, { left: `${copyLeft}px`, top: `${copyTop}px`, width: `${c.w * k}px`,
      transform: center ? "translateY(-50%)" : "none" });
    const pouchH = L.pouch.h * k, pw = pouchH / POUCH_ASPECT;   // pw: the selected pouch's width
    geo = { W, H, k, name, arrowY, pw, sel: pw / (L.nw * k), bw: L.bowl.w * k, cx, rimY,
            bagX, bagY, chili: L.chili * k, block: L.block };
    geo.arcR = L.ring * k; geo.arcA = ARC_A;
    geo.gap = geo.arcR * STEP;                                   // drag distance for one bag
    geo.ox = bagX - geo.arcR * Math.sin(ARC_A);                  // circle center, lower right
    geo.oy = bagY + geo.arcR * Math.cos(ARC_A);
    for (const im of imgs) { im.style.width = `${pw}px`; im._h = 0; }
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
      if (off) { mb[k].v.reset(); return; }
      im.style.transform = `translate(${x - geo.pw / 2}px, ${y - (im._h ||= im.offsetHeight) / 2}px) scale(${s})`;   // height read once, not every frame
      const mk = mb[k]; mk.v.push(x, y);
      const sp = Math.hypot(mk.v.vx, mk.v.vy), b = blurFor(sp);
      let streakF = "";
      if (b > 0.3) {
        mk.f.g.setAttribute("stdDeviation", `${(b * Math.abs(mk.v.vx) / sp).toFixed(2)} ${(b * Math.abs(mk.v.vy) / sp).toFixed(2)}`);
        streakF = mk.f.url + " ";
      }
      im.style.filter = streakF + `blur(${(far * 6).toFixed(2)}px) drop-shadow(4px 10px 10px rgba(35, 31, 32, ${(0.3 * (1 - far * 0.6)).toFixed(2)}))`;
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


  // How far flavor i's nearest bag is from the front, in bags (signed; + = still to come, on the
  // right). The bowls follow this, so they turn with the ring, drag included.
  function offsetOf(i) {
    let best = Infinity;
    for (let k = i; k < slots; k += N) {
      const d = mod(k - rot + slots / 2, slots) - slots / 2;
      if (Math.abs(d) < Math.abs(best)) best = d;
    }
    return best;
  }
  return {
    offsetOf,
    remeasure() { measure(); },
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
