// About page: the story of the name, played by scrolling. Every step is a pure function of how far
// the visitor has scrolled (u, counted in "beats" of about one screen), so scrolling back plays it
// in reverse. Steps:
//   1. "SAMHWA VILLA" in the sky; its letters slide together into SAMABILA (H, W and one L drop out,
//      V turns into B), then the real wordmark takes over.
//   2. The view pans down the building and one window lights up.
//   3. We zoom into that window and land inside the room (1988).
//   4. Five photos hang in the room; each lifts out of its frame, grows beside its words, then goes back.
//   5. The years count up to 2026 while the room changes around the photos.
//   6. A bag of SAMABILA drops onto the table. Shop and recipe links.
import { makeFilter } from "./motionblur.js?v=261206230758";

const $ = id => document.getElementById(id);
const run = $("abRun"), ext = $("abExt"), lit = ext.querySelector(".ab-lit"), nameBox = $("abName"), letters = $("abLetters");
const mark = nameBox.querySelector(".ab-mark"), sub = nameBox.querySelector(".ab-sub"), ko = nameBox.querySelector(".ab-ko");
const hint = $("abHint"), room = $("abRoom"), now = room.querySelector(".ab-now"), framesBox = room.querySelector(".ab-frames");
const frames = [...room.querySelectorAll(".ab-frame")], cards = [...document.querySelectorAll(".ab-card")];
const scrim = $("abScrim"), year = $("abYear"), bag = $("abBag"), bagImg = bag.querySelector("img"), shadow = bag.querySelector(".ab-shadow"), end = $("abEnd");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- the pictures, in their own pixels ----
const EXT = { w: 744, h: 1172, win: { x: 308, y: 657, w: 70 }, roof: 300 };
const ROOM = { w: 1376, h: 768, table: { x: 688, y: 520 } };
// each frame's picture corners: top-left, top-right, bottom-right, bottom-left (found from the green areas)
const QUADS = [
  [[95, 494], [139, 488], [161, 578], [116, 589]],      // on the TV stand
  [[328, 213], [417, 212], [418, 338], [328, 338]],     // back wall, left
  [[585, 372], [645, 372], [642, 446], [581, 445]],     // windowsill
  [[957, 214], [1047, 213], [1047, 339], [957, 339]],   // back wall, right
  [[1264, 424], [1321, 427], [1301, 527], [1245, 517]], // on the shelf
];

// ---- timeline, in beats ----
const BEAT = 1.3, B0 = 3.7;                       // photo beats: start, length
const T = { morph: [0.12, 0.8], mark: [0.85, 1.15], pan: [1.2, 2.2], light: [2.2, 2.5], zoom: [2.55, 3.6],
            years: [B0 + 5 * BEAT, B0 + 5 * BEAT + 1.2] };
T.drop = [T.years[1], T.years[1] + 1.0]; T.end = [T.drop[1], T.drop[1] + 0.5];
const TOTAL = T.end[1] + 0.6;

// ---- easing ----
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (u, [a, b]) => clamp((u - a) / (b - a));
function bezier(x1, y1, x2, y2) {                // CSS cubic-bezier, solved for x
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const X = t => ((ax * t + bx) * t + cx) * t, dX = t => (3 * ax * t + 2 * bx) * t + cx, Y = t => ((ay * t + by) * t + cy) * t;
  return x => { if (x <= 0) return 0; if (x >= 1) return 1; let t = x; for (let i = 0; i < 6; i++) t -= (X(t) - x) / (dX(t) || 1e-6); return Y(clamp(t)); };
}
const ease = bezier(.2, .8, .3, 1), spring = bezier(.3, 1.4, .5, 1), inOut = bezier(.6, 0, .3, 1), inQ = t => t * t;
const blur = px => (still || px < .05 ? "none" : `blur(${px.toFixed(2)}px)`);

// ---- the name: one span per letter, slid between the two spellings ----
const SRC = "SAMHWA VILLA", DST = "SAMABILA";
const MAP = { 0: 0, 1: 1, 2: 2, 5: 3, 7: 4, 8: 5, 9: 6, 11: 7 };      // source letter -> wordmark letter (V at 7 becomes B)
const glyphs = [...mark.querySelectorAll(".ab-g")];
const spans = [...SRC].map(ch => { const s = document.createElement("span"); s.textContent = ch; letters.append(s); return s; });
const bSpan = Object.assign(document.createElement("span"), { textContent: "B" }); bSpan.style.opacity = 0; letters.append(bSpan);
let srcX = [], srcW = [], gX = [], gScale = 1;
function measure(text) {
  const m = document.createElement("div"); m.className = "ab-letters"; m.style.cssText = "position:absolute;visibility:hidden;white-space:pre;height:auto";
  m.innerHTML = [...text].map(c => `<b style="font-weight:inherit">${c}</b>`).join(""); nameBox.append(m);
  const r0 = m.getBoundingClientRect(), bs = [...m.children].map(b => b.getBoundingClientRect()), w = r0.width; m.remove();
  return { xs: bs.map(b => b.left - r0.left), ws: bs.map(b => b.width), w };
}

// ---- sizes (recomputed on resize) ----
let vw, vh, unit, s0, tx0, ty0, ty1, kFrame = [], r0;
function layout() {
  vw = innerWidth; vh = innerHeight; unit = vh * 0.9;
  run.style.height = `${vh}px`;                 // the story plays in place; the page scrolls only after it ends
  s0 = Math.max(vw / EXT.w, vh / EXT.h);
  tx0 = (vw - EXT.w * s0) / 2;
  ty0 = Math.max(0, 0.58 * vh - EXT.roof * s0);                     // leave the top of the screen to the sky
  ty1 = clamp(vh * 0.5 - EXT.win.y * s0, vh - EXT.h * s0, ty0);
  r0 = Math.max(vw / ROOM.w, vh / ROOM.h);
  kFrame = QUADS.map(q => clamp(0.24 * vh / ((q[2][1] - q[0][1]) * r0), 1, 2.2));
  const a = measure(SRC); srcX = a.xs.map(x => x - a.w / 2); srcW = a.ws;
  // the wordmark sits where the letters are; each letter slides to the center of its wordmark letter
  const lh = letters.getBoundingClientRect().height, mh = lh * 1.05;
  mark.style.height = `${mh}px`; mark.style.top = `${letters.offsetTop - lh * 0.03}px`;
  const vb = mark.viewBox.baseVal, mw = mh * vb.width / vb.height;
  gX = glyphs.map(g => (+g.dataset.cx - vb.x) / vb.width * mw - mw / 2);   // centers, from the middle of the screen
  gScale = 1.12;                                                         // the wordmark's letters are a little bigger than the type
  QUADS.forEach((q, i) => warp(frames[i], q));
  draw();
}

// ---- matrix3d that maps a w x h box onto four corners (a perspective warp) ----
function warp(el, q) {
  const pad = 3, cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4;
  const p = q.map(([x, y]) => { const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy); return [x + dx / d * pad, y + dy / d * pad]; });
  const w = 200, h = 200 * (q[2][1] - q[0][1]) / (q[1][0] - q[0][0]);
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p;
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den, k = (dx1 * sy - sx * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3;
  el.style.width = `${w}px`; el.style.height = `${h}px`;
  el.style.transform = `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${k / h},0,0,1,0,${x0},${y0},0,1)`;
}

// ---- the room camera: a point to look at and a zoom; always keeps the room covering the screen ----
function cam(fx, fy, k) {
  const S = r0 * k;
  return { S, x: clamp(vw / 2 - fx * S, vw - ROOM.w * S, 0), y: clamp(vh / 2 - fy * S, vh - ROOM.h * S, 0) };
}
const center = q => [q.reduce((s, p) => s + p[0], 0) / 4, q.reduce((s, p) => s + p[1], 0) / 4];
function shots() {                                 // [time, x, y, zoom]
  const list = [[B0 - 0.4, ROOM.w / 2, ROOM.h / 2, 1]];
  QUADS.forEach((q, i) => { const [x, y] = center(q), t = B0 + i * BEAT; list.push([t, ...list.at(-1).slice(1)]); list.push([t + 0.32, x, y, kFrame[i]]); });
  list.push([T.years[0], ...list.at(-1).slice(1)], [T.years[0] + 0.35, ROOM.w / 2, ROOM.h / 2, 1]);
  list.push([T.drop[0], ROOM.w / 2, ROOM.h / 2, 1], [T.drop[0] + 0.35, ROOM.table.x, ROOM.table.y, vw < 700 ? 1.5 : 1.35]);
  return list;
}
function camAt(u) {
  const L = shots();
  if (u <= L[0][0]) return L[0].slice(1);
  for (let i = 1; i < L.length; i++) if (u <= L[i][0]) {
    const [t0, ...a] = L[i - 1], [t1, ...b] = L[i], t = inOut(clamp((u - t0) / (t1 - t0 || 1)));
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), Math.exp(lerp(Math.log(a[2]), Math.log(b[2]), t))];
  }
  return L.at(-1).slice(1);
}

// ---- photo cards ----
const pics = cards.map(c => c.querySelector(".ab-pic")), caps = cards.map(c => c.querySelector("figcaption"));
const imgs = pics.map(p => p.querySelector("img"));
function bigRect(i) {
  const im = imgs[i], ar = (im.naturalWidth || 4) / (im.naturalHeight || 3), wide = vw >= 860;
  const maxW = wide ? vw * 0.46 : vw - 48, maxH = wide ? vh * 0.62 : vh * 0.44;
  let w = maxW, h = w / ar; if (h > maxH) { h = maxH; w = h * ar; }
  const x = wide ? vw * 0.42 - w : (vw - w) / 2, y = wide ? (vh - h) / 2 : Math.max(84, vh * 0.12);
  return { x, y, w, h, wide };
}
function frameRect(i, c) {
  const xs = QUADS[i].map(p => p[0] * c.S + c.x), ys = QUADS[i].map(p => p[1] * c.S + c.y);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

// ---- the bag's motion blur, along the fall only ----
const mb = makeFilter();

let lastU = -1;
function draw() {
  const u = clamp(cur, 0, TOTAL);
  lastU = u;

  // 1. the name
  hint.style.opacity = 0;                                            // the story plays itself: no "scroll" prompt
  ko.style.opacity = 0.7 * (1 - seg(u, [0.25, 0.6]));
  // letters slide to their wordmark letter and grow to its size, then each one turns into it, one after another
  const e = seg(u, T.morph);
  mark.style.opacity = u > T.morph[0] ? 1 : 0;
  spans.forEach((s, i) => {
    const j = MAP[i];
    if (j === undefined) {                       // H, W, the second L (and the space) drop away
      const d = ease(clamp(e * 2.2));
      s.style.transform = `translate(${vw / 2 + srcX[i]}px, ${d * 0.5}em)`;
      s.style.opacity = 1 - d; s.style.filter = blur(d * 6);
      return;
    }
    const st = ease(clamp(e * 1.3 - j * 0.04)), sc = lerp(1, gScale, st);
    const x = vw / 2 + lerp(srcX[i] + srcW[i] / 2, gX[j], st) - srcW[i] * sc / 2;
    const c = seg(u, [T.mark[0] - 0.25 + j * 0.035, T.mark[0] + j * 0.035]), ce = ease(c);  // this letter's swap
    const tf = `translate(${x}px, 0) scale(${sc * lerp(1, 1.08, ce)})`;
    const op = i === 7 ? 1 - seg(st, [0.3, 0.6]) : 1;                    // V turns into a B on the way
    s.style.transform = tf; s.style.opacity = op * (1 - ce); s.style.filter = blur(ce * 5);
    if (i === 7) { bSpan.style.transform = tf; bSpan.style.opacity = seg(st, [0.3, 0.6]) * (1 - ce); bSpan.style.filter = s.style.filter; }
    const g = glyphs[j], gs = lerp(0.82, 1, spring(c));
    g.style.opacity = ce; g.style.filter = blur((1 - ce) * 5); g.style.transform = `scale(${gs})`;
  });
  const sb = ease(seg(u, [1.0, 1.25])); sub.style.opacity = sb; sub.style.transform = `translateY(${(1 - sb) * 14}px)`;

  // 2. pan down the building, light the window
  const p = inOut(seg(u, T.pan)), ty = lerp(ty0, ty1, p);
  const roofOnScreen = EXT.roof * s0 + ty0, nh = nameBox.offsetHeight;
  const nameTop = Math.max(84, (76 + roofOnScreen) / 2 - nh / 2);
  nameBox.style.transform = `translateY(${nameTop + (ty - ty0) - p * vh * 0.25}px)`;
  nameBox.style.opacity = 1 - seg(u, [1.3, 1.9]);
  const L = seg(u, T.light);                     // a little flicker as the lamp comes on
  lit.style.opacity = L < 0.25 ? L * 2.4 : L < 0.45 ? 0.6 - (L - 0.25) * 2.2 : clamp(0.16 + (L - 0.45) * 1.6);

  // 3. zoom into the window
  const z = seg(u, T.zoom), zi = Math.pow(z, 1.6), Z = Math.max(vw, vh) * 1.6 / (EXT.win.w * s0);
  const S = s0 * Math.pow(Z, zi), wx0 = tx0 + EXT.win.x * s0, wy0 = ty + EXT.win.y * s0;
  const cx = lerp(wx0, vw / 2, inOut(z)), cy = lerp(wy0, vh / 2, inOut(z));
  ext.style.transform = z > 0 ? `translate(${cx - EXT.win.x * S}px, ${cy - EXT.win.y * S}px) scale(${S})` : `translate(${tx0}px, ${ty}px) scale(${s0})`;
  ext.style.opacity = 1 - seg(u, [3.3, 3.6]);
  ext.style.visibility = u > 3.62 ? "hidden" : "";

  // 4. the room
  const inR = seg(u, [3.25, 3.6]), settle = ease(seg(u, [3.25, 4.0]));
  room.style.opacity = inR; room.style.visibility = inR ? "" : "hidden";
  let [fx, fy, k] = camAt(u); k *= lerp(1.5, 1, settle);
  const c = cam(fx, fy, k);
  room.style.transform = `translate(${c.x}px, ${c.y}px) scale(${c.S})`;
  room.style.filter = blur((1 - settle) * 10);

  let sc = 0;
  cards.forEach((card, i) => {
    const t = (u - (B0 + i * BEAT)) / BEAT, done = t > 0.94;
    if (t < 0.15 || done) { card.style.opacity = 0; card.style.visibility = "hidden"; return; }
    card.style.visibility = "";
    const a = ease(seg(t, [0.16, 0.36])), f = inOut(seg(t, [0.64, 0.9]));
    const B = bigRect(i), F = frameRect(i, c);
    // the photo lifts out of its frame, grows to full size beside its words, then goes back
    const k = a * (1 - f);
    const x = lerp(F.x, B.x, k), y = lerp(F.y, B.y, k), w = lerp(F.w, B.w, k), h = lerp(F.h, B.h, k);
    const pic = pics[i];
    pic.style.width = `${w}px`; pic.style.height = `${h}px`;
    pic.style.transform = `translate(${x}px, ${y}px)`;
    pic.style.filter = ""; pic.style.borderRadius = `${lerp(1, 6, k)}px`;
    card.style.opacity = seg(t, [0.15, 0.19]) * (1 - seg(t, [0.9, 0.94]));
    const ca = ease(seg(t, [0.24, 0.42])) * (1 - seg(t, [0.58, 0.7])), cap = caps[i];
    const capX = B.wide ? B.x + B.w + 44 : 24, capY = B.wide ? vh / 2 - cap.offsetHeight / 2 : B.y + B.h + 24;
    cap.style.width = B.wide ? `${Math.min(420, vw - capX - 40)}px` : `${vw - 48}px`;
    cap.style.transform = `translate(${capX}px, ${capY + (1 - ca) * 16}px)`; cap.style.opacity = ca; cap.style.filter = blur((1 - ca) * 5);
    sc = Math.max(sc, a * (1 - seg(t, [0.6, 0.86])));
  });
  scrim.style.opacity = sc;

  // 5. the years
  const yr = seg(u, T.years);
  year.textContent = Math.round(lerp(1988, 2026, inOut(seg(yr, [0.2, 0.75]))));
  year.style.opacity = seg(yr, [0.05, 0.2]) * (1 - seg(yr, [0.85, 1]));
  now.style.opacity = inOut(seg(yr, [0.25, 0.75]));
  framesBox.style.filter = yr > 0 ? `sepia(${(0.45 * seg(yr, [0.25, 0.75])).toFixed(2)})` : "";
  const ys = seg(yr, [0.05, 0.85]); scrim.style.opacity = Math.max(sc, 0.35 * Math.sin(Math.PI * ys));

  // 6. the bag drops onto the table
  const d = seg(u, [T.drop[0] + 0.3, T.drop[0] + 0.85]), fall = clamp(d / 0.6), land = seg(d, [0.6, 1]);
  bag.style.opacity = d > 0 ? 1 : 0;
  const lift = (vh / c.S + 400) * (1 - inQ(fall));
  const squash = land > 0 ? lerp(0.86, 1, spring(land)) : 1;
  bag.style.transform = `translateY(${-lift}px) rotate(${(1 - fall) * -10}deg) scale(${2 - squash}, ${squash})`;
  bag.style.transformOrigin = "50% 100%";
  const speed = fall < 1 && d > 0 ? fall : 0;
  mb.g.setAttribute("stdDeviation", `0 ${still ? 0 : (speed * 9).toFixed(1)}`);
  bagImg.style.filter = speed > 0.05 ? `${mb.url}` : "";
  shadow.style.opacity = seg(fall, [0.4, 1]);
  shadow.style.transform = `scale(${lerp(0.4, 1, seg(fall, [0.4, 1]))})`;

  // the end
  const en = ease(seg(u, T.end));
  end.style.opacity = en; end.style.transform = `translateY(${(1 - en) * 24}px)`; end.classList.toggle("on", en > 0.5);
}

let queued = false;
// ---- the player: the story plays itself, resting at each stop, then moving on with a smooth transition.
// Scrolling or swiping takes over completely: the story follows the finger or wheel directly. When the
// visitor lets go between stops, it carries on by itself to the next stop in the direction they were
// going, then keeps playing. Arrow keys jump stop to stop. After the end the page scrolls to the footer;
// scrolling back up from the very top goes back into the story.
const STOPS = [
  { u: 0.06, hold: 1400 },                       // "SAMHWA VILLA"
  { u: 1.25, hold: 2600 },                       // the wordmark and the line about the name
  ...[0, 1, 2, 3, 4].map(i => ({ u: B0 + i * BEAT + BEAT * 0.48, hold: 3800 })),   // each photo, big, with its words
  { u: T.years[0] + 1.2 * 0.8, hold: 1600 },     // 2026
  { u: TOTAL, hold: Infinity },                  // the bag on the table, shop links
];
let cur = 0, at = -1, tween = null, waitT = 0, locked = true;
const lock = on => { locked = on; document.documentElement.style.overflow = on ? "hidden" : ""; };
function goTo(i) {
  i = clamp(i, 0, STOPS.length - 1);
  clearTimeout(waitT);
  const from = cur, to = STOPS[i].u, dist = Math.abs(to - from);
  at = i; lock(true); if (scrollY) scrollTo(0, 0);
  tween = { from, to, t0: performance.now(), dur: still ? 0 : clamp(dist * 1800, 900, 4800) };
  requestAnimationFrame(play);
}
function play(now) {
  if (!tween) return;
  const k = tween.dur ? clamp((now - tween.t0) / tween.dur) : 1;
  cur = lerp(tween.from, tween.to, inOut(k)); draw();
  if (k < 1) return requestAnimationFrame(play);
  tween = null;
  if (at === STOPS.length - 1) { lock(false); return; }        // the end: let the page scroll on to the footer
  waitT = setTimeout(() => goTo(at + 1), STOPS[at].hold);
}
// manual control
const PX = () => vh * 1.1;                        // finger or wheel distance for one step of the story
let dir = 1, relT = 0;
function hold() { clearTimeout(waitT); clearTimeout(relT); tween = null; lock(true); }
function scrub(du) {
  hold();
  if (du) dir = Math.sign(du);
  cur = clamp(cur + du, 0, TOTAL); draw();
}
function release() {                              // let go: settle on the next stop in the direction of travel
  const eps = 0.02;
  let i = dir > 0 ? STOPS.findIndex(st => st.u >= cur - eps) : STOPS.map(st => st.u <= cur + eps).lastIndexOf(true);
  if (i < 0) i = dir > 0 ? STOPS.length - 1 : 0;
  goTo(i);
}
addEventListener("wheel", e => {
  if (!locked) { if (e.deltaY < 0 && scrollY <= 0) { e.preventDefault(); scrub(e.deltaY / PX()); relT = setTimeout(release, 220); } return; }
  e.preventDefault();
  scrub(e.deltaY / PX());
  if (cur >= TOTAL && e.deltaY > 0) { lock(false); return; }   // scrolled past the end: on to the footer
  relT = setTimeout(release, 220);
}, { passive: false });
let ty = null, tu = 0;
addEventListener("touchstart", e => { ty = e.touches[0].clientY; tu = cur; }, { passive: true });
addEventListener("touchmove", e => {
  if (ty === null) return;
  const dy = ty - e.touches[0].clientY;
  if (!locked) { if (dy < 0 && scrollY <= 0) { e.preventDefault(); scrub((tu - dy / PX()) - cur); } return; }
  e.preventDefault();
  scrub((tu + dy / PX()) - cur);
}, { passive: false });
addEventListener("touchend", () => {
  if (ty === null) return; ty = null;
  if (!locked) return;
  if (cur >= TOTAL && dir > 0) { lock(false); return; }
  release();
});
addEventListener("keydown", e => {
  if (!locked && !(e.key === "ArrowUp" && scrollY <= 0)) return;
  const k = { ArrowDown: 1, PageDown: 1, " ": 1, ArrowRight: 1, ArrowUp: -1, PageUp: -1, ArrowLeft: -1 }[e.key];
  if (!k) return; e.preventDefault();
  const i = k > 0 ? STOPS.findIndex(st => st.u > cur + 0.02) : STOPS.map(st => st.u < cur - 0.02).lastIndexOf(true);
  goTo(i < 0 ? (k > 0 ? STOPS.length - 1 : 0) : i);
});
addEventListener("scroll", () => { if (locked && scrollY) scrollTo(0, 0); }, { passive: true });
addEventListener("resize", layout);
imgs.forEach(im => im.complete || im.addEventListener("load", draw, { once: true }));
document.fonts.ready.then(layout);
layout();
lock(true); goTo(0);
