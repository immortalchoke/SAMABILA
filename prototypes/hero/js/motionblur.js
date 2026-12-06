// Motion blur from speed, shared by the hero (glove, bowls, pouches, ingredients) and matching
// the value reel: blur grows with speed (px of blur per px/s), up to a cap.
//
// Directional streak for a DOM element (streak()): the element's content is wrapped in two
// layers. The outer one is turned to face the direction of travel and blurred along its own x
// axis only (an SVG blur, which can blur one axis); the inner one is turned back, so the picture
// itself doesn't rotate but smears along its motion. Off when it's still, so it costs nothing at rest.

export const MB = { k: 0.0131, cap: 14, min: 140 };   // blur px per px/s; cap px; no blur under min px/s
export const blurFor = speed => Math.min(MB.cap, Math.max(0, speed - MB.min) * MB.k);

const NS = "http://www.w3.org/2000/svg";
let defs = null, uid = 0;
export function makeFilter() {
  if (!defs) {
    defs = document.createElementNS(NS, "svg");
    defs.setAttribute("width", "0"); defs.setAttribute("height", "0"); defs.setAttribute("aria-hidden", "true");
    defs.style.position = "absolute";
    document.body.append(defs);
  }
  const id = `mb-${uid++}`, f = document.createElementNS(NS, "filter"), g = document.createElementNS(NS, "feGaussianBlur");
  Object.entries({ id, x: "-50%", y: "-50%", width: "200%", height: "200%", "color-interpolation-filters": "sRGB" })
    .forEach(([k, v]) => f.setAttribute(k, v));
  g.setAttribute("stdDeviation", "0 0");
  f.append(g); defs.append(f);
  return { id, g, url: `url(#${id})` };
}

// Smoothed velocity from positions over time (its own clock)
export function velocity(rate = 25) {
  let lx = null, ly = null, lt = 0, vx = 0, vy = 0;
  return {
    get vx() { return vx; }, get vy() { return vy; },
    push(x, y) {
      const t = performance.now() / 1000, dt = Math.min(0.1, t - lt); lt = t;
      if (lx === null || !(dt > 0.001)) { lx = x; ly = y; return; }
      const e = 1 - Math.exp(-dt * rate);
      vx += ((x - lx) / dt - vx) * e; vy += ((y - ly) / dt - vy) * e;
      lx = x; ly = y;
    },
    reset() { lx = ly = null; vx = vy = 0; },
  };
}

// el: the moving element. fill: true when its content is absolutely positioned to fill it.
// strength: scales the blur (the gloves use half, so the cursor stays readable).
// Phones: off. An SVG blur can't use the graphics chip, so on a high-density phone screen every
// moving frame repaints the whole picture (a flavor switch dropped to a few frames a second).
const coarse = matchMedia("(pointer: coarse)").matches;
export function streak(el, { fill = false, strength = 1 } = {}) {
  if (coarse) return { update() {}, reset() {} };
  const f = makeFilter(), outer = document.createElement("div"), inner = document.createElement("div");
  const box = fill ? "position:absolute;inset:0;" : "position:relative;display:block;";
  outer.style.cssText = inner.style.cssText = box + "transform-origin:50% 50%;";
  inner.append(...el.childNodes); outer.append(inner); el.append(outer);
  const v = velocity();
  let on = false;
  const off = () => { if (!on) return; on = false; outer.style.filter = outer.style.transform = inner.style.transform = ""; };
  return {
    // x, y: screen position; rot: the element's own rotation in degrees; sx: -1 when it's mirrored
    update(x, y, rot = 0, sx = 1) {
      v.push(x, y);
      const b = blurFor(Math.hypot(v.vx, v.vy)) * strength;
      if (b < 0.3) return off();
      // the direction of travel, in the element's own (rotated, maybe mirrored) coordinates
      const r = -rot * Math.PI / 180, ux = v.vx * sx, uy = v.vy;
      const a = Math.atan2(ux * Math.sin(r) + uy * Math.cos(r), ux * Math.cos(r) - uy * Math.sin(r));
      outer.style.transform = `rotate(${a.toFixed(3)}rad)`;
      inner.style.transform = `rotate(${(-a).toFixed(3)}rad)`;
      f.g.setAttribute("stdDeviation", `${b.toFixed(2)} 0`);
      if (!on) { on = true; outer.style.filter = f.url; }
    },
    reset() { v.reset(); off(); },
  };
}
