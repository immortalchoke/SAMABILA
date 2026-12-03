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
  // Layout rules, measured from the three reference mockups (390 × 844, 1024 × 768, 1440 × 810).
  //
  // Desktop and laptop: one composition in design pixels at 1440 × 810. The bag and bowl are
  // pinned to the right edge and to the window's vertical center (the copy shares that center).
  // Scale k follows the window height, until the width runs short; then the images shrink so the
  // copy keeps at least 240px beside the pouch. The copy wraps rather than run under the pouch.
  // On windows wider than the composition, the whole thing centers.
  //
  // Phones and portrait screens: images on top, sized from the width, copy pinned to the bottom.
  // If the phone is short, the images shrink so they never meet the copy.
  //
  // Both: the bags sit on one circle. Its radius is 3.2 × the pouch height; the selected pouch
  // sits 60° left of 12 o'clock, its neighbors 24° to either side. The pouch is 1.55 × a neighbor.
  const SELECTED = 1.55, POUCH_ASPECT = 798 / 656, ARC_A = -60 * Math.PI / 180, ARC_R = 3.2;
  const DESK = { W: 1440, H: 810, pouchH: 285, pouchFromRight: 643, pouchDY: -53, bowlW: 610, bowlFromRight: 323, rimDY: -105, chili: 175 };
  const PHONE = { W: 390, pouchH: 134, pouchX: 84, pouchY: 223, bowlW: 288, bowlX: 242, rimY: 205, bottom: 365, chili: 100 };
  const MIN_COPY = 240, GAP = 32, COPY_BOTTOM = 48, COPY_GAP = 32;
  const copyEl = hero.querySelector(".copy");
  function measure() {
    const W = hero.clientWidth, H = hero.clientHeight;
    const peek = parseFloat(getComputedStyle(hero).getPropertyValue("--peek")) || 0;
    const V = H + peek;                                          // the window height
    const stacked = W < 600 || W / V < 0.85;
    hero.classList.toggle("stacked", stacked);
    const inset = copyEl.offsetLeft;
    let k, pouchH, bagX, bagY, bw, cx, rimTop, chili, yc, copyW = null, arrowY;
    if (!stacked) {
      const pouchLeft = DESK.pouchFromRight + DESK.pouchH / POUCH_ASPECT / 2;   // pouch's left edge, from the right
      k = Math.min(V / DESK.H, W / 1340, (W - inset - MIN_COPY - GAP) / pouchLeft);
      const extra = Math.max(0, (W - DESK.W * k) / 2);           // centering on very wide windows
      const R = v => W - extra - v * k;
      yc = V / 2;
      pouchH = DESK.pouchH * k; bagX = R(DESK.pouchFromRight); bagY = yc + DESK.pouchDY * k;
      bw = DESK.bowlW * k; cx = R(DESK.bowlFromRight); rimTop = yc + DESK.rimDY * k; chili = DESK.chili * k;
      copyW = R(pouchLeft) - GAP - inset - extra;
      copyEl.style.marginLeft = `${extra}px`;
      arrowY = yc;
    } else {
      copyEl.style.marginLeft = "0px";
      const copyTop = H - COPY_BOTTOM - copyEl.offsetHeight;
      k = Math.min(W / PHONE.W, (copyTop - COPY_GAP) / PHONE.bottom);
      const ox = (W - PHONE.W * k) / 2;
      pouchH = PHONE.pouchH * k; bagX = ox + PHONE.pouchX * k; bagY = PHONE.pouchY * k;
      bw = PHONE.bowlW * k; cx = ox + PHONE.bowlX * k; rimTop = PHONE.rimY * k; chili = PHONE.chili * k;
      arrowY = copyTop + copyEl.offsetHeight / 2;
    }
    const pw = pouchH / POUCH_ASPECT / SELECTED;                 // width of a bag that isn't selected
    geo = { W, H, k, stacked, yc, copyW, arrowY, pw, bw, cx, rimTop, bagX, bagY, chili };
    geo.arcR = ARC_R * pouchH; geo.arcA = ARC_A;
    geo.gap = geo.arcR * STEP;                                   // drag distance for one bag
    geo.ox = bagX - geo.arcR * Math.sin(ARC_A);                  // circle center, lower right
    geo.oy = bagY + geo.arcR * Math.cos(ARC_A);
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
