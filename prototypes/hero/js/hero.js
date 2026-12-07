// SAMABILA hero: flavor switcher, 3D pouch, bowl, and a physics playground with 3D ingredients
// you can grab, throw, and break, using a work-glove cursor made from photos.
import { World, Body } from "./physics.js?v=261206230500";
import { createSpriteRenderer } from "./sprites2d.js?v=261206230500";
import { createRing } from "./ring.js?v=261206230500";
import { createSteam } from "./steam.js?v=261206230500";
import { initValues } from "./values.js?v=261206230500";
import { streak } from "./motionblur.js?v=261206230500";
import { badgeHTML, wireBadges } from "./badges.js?v=261206230500";

// Each flavor floats its own ingredients (counts per kind), and every flavor gets a block of
// dried ramen. Bowl photos are cut by tools/cut-bowl-photo.py; rim = where each bowl is widest,
// as a share of its image height, so they all line up on the same rim line.
export const FLAVORS = [
  { id: "korean", name: "Korean", sub: "A medium-spicy Korean ramen seasoning with a beefy flavor.", badges: ["vegan", "gluten-free"], color: "#E23200", dark: true,
    ingredients: { chili: 3, ramen: 1 }, rim: 0.3821 },
  { id: "chicken", name: "Chicken", sub: "A mild, chicken-flavored ramen seasoning.", badges: ["vegan", "gluten-free"], color: "#E69000", light: true,
    ingredients: { shiitake: 1, "green-onion": 1, ginger: 1, ramen: 1 }, rim: 0.327 },
  { id: "lite", name: "Chicken Lite", sub: "Our chicken-flavored ramen seasoning, with 35% less sodium.", badges: ["vegan", "gluten-free"], color: "#B8C34C", light: true,
    ingredients: { lime: 1, garlic: 1, ginger: 1, ramen: 1 }, rim: 0.3276 },
  // Placeholder pouches for these two until real photos exist. "Pho" without the Vietnamese
  // diacritic for now: Gooper has no ở glyph. Purple is dark, so this one uses white body text (dark: true; Korean's red too).
  { id: "pho", name: "Pho", sub: "A ramen seasoning with the flavor of Vietnamese beef pho broth.", badges: ["vegan", "gluten-free"], color: "#814184", dark: true,
    ingredients: { "star-anise": 2, cilantro: 1, lime: 1 }, rim: 0.3516 },
  // Multigrain is a noodle, so a stack of dried blocks stands in for the bowl (placeholder: the
  // blocks are the regular golden ones until multigrain blocks are generated).
  { id: "multigrain", name: "Multigrain", sub: "Multigrain instant ramen noodles, ready in 6 minutes.", badges: ["vegan", "gluten-free"], color: "#B4A178", light: true,
    ingredients: { ramen: 4 }, rim: 0.45, block: true, steam: false, alt: "Stack of dried ramen blocks" },
];
// Longest side of each whole ingredient on the desktop layout, in px (the bowl is 610 wide).
// Roughly true to life against a 20 cm bowl, with the small ones (star anise, garlic) oversized
// so they stay grabbable.
const SIZE = { chili: 175, ramen: 165, shiitake: 135, "green-onion": 260, ginger: 165, lime: 125, garlic: 120, "star-anise": 115, cilantro: 150 };
const SHEET_INGREDIENTS = ["ramen", "shiitake", "green-onion", "ginger", "lime", "garlic", "star-anise", "cilantro"];

const hero = document.getElementById("hero");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = matchMedia("(pointer: fine)").matches;

// ---------- bowls ----------
const pouchWrap = document.getElementById("pouches"), bowlWrap = document.getElementById("bowls");
const bowlEls = {}, bowlBlur = {};
// only the first flavor's bowl loads with the page; the others follow once it has finished loading
const laterBowls = [];
FLAVORS.forEach((f, i) => {
  const b = document.createElement("div"); b.className = "bowl"; b.style.setProperty("--rim", f.rim); b.style.setProperty("--s", 1);
  b.innerHTML = `<img ${i ? "data-src" : "src"}="bowls/${f.id}.webp" decoding="async" alt="${f.alt ?? `Bowl of ramen made with SAMABILA ${f.name} seasoning`}">`;
  if (i) laterBowls.push(b.firstElementChild);
  bowlWrap.append(b); bowlEls[f.id] = b;
  bowlBlur[f.id] = streak(b);                               // motion blur as it turns with the ring
});
const loadLaterBowls = () => laterBowls.forEach(im => { if (im.dataset.src) { im.src = im.dataset.src; delete im.dataset.src; } });
if (document.readyState === "complete") setTimeout(loadLaterBowls, 200); else addEventListener("load", () => setTimeout(loadLaterBowls, 200), { once: true });

// ---------- physics ----------
const canvas = document.getElementById("phys");
let render = { draw() {} };
createSpriteRenderer(canvas, "sprites/", document.getElementById("physBack"), SHEET_INGREDIENTS, ["chili", ...Object.keys(FLAVORS[0].ingredients)]).then(r => {
  render = r;
  // only if the visitor got here before the pictures did: the ingredients fade in instead of popping in
  const hr = hero.getBoundingClientRect();
  if (hr.top < innerHeight && hr.bottom > 0 && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    for (const c of [canvas, document.getElementById("physBack")]) c?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: "cubic-bezier(.2, .8, .3, 1)" });
  dispatchEvent(new Event("hero:ready"));
  // ingredients spawned before the sprites loaded get their real collision shape now
  const reshape = ing => { for (const b of world.bodies) if (b.kind === "whole" && b.ing === ing) Object.assign(b, r.shapeOf(r.metas[ing].views[0].name, b.scale)); };
  for (const ing of Object.keys(r.metas)) if (ing !== "chili") reshape(ing);
  for (const [ing, p] of Object.entries(r.ready || {})) p.then(() => r.metas[ing] && reshape(ing));   // later flavors: real shapes once they arrive
});
const world = new World();
// Objects rest on a line inside the floor band (set in CSS as --floor, the floor's share of the height).
let floorY = 0;
function setBounds() {
  const r = hero.getBoundingClientRect();
  const floorH = r.height * parseFloat(getComputedStyle(hero).getPropertyValue("--floor")) / 100 || 0;
  floorY = r.height - floorH * 0.32;
  world.bounds = { left: 0, top: 0, right: r.width, bottom: floorY };
}
setBounds();

let boardK = 1;                          // layout scale (1 on the desktop layout), updated on resize
// A whole ingredient: a capsule fitted to its first view.
function makeWhole(ing, x, y, floating) {
  const L = SIZE[ing] * boardK;
  let hl = 0.33 * L, r = 0.15 * L, axisX = false;
  if (ing !== "chili" && render.metas?.[ing]) ({ hl, r, axisX } = render.shapeOf(render.metas[ing].views[0].name, L));
  return world.add(new Body({ x, y, a: Math.random() * Math.PI * 2, hl, r, axisX, scale: L,
    kind: "whole", ing, floating, riseSpeed: 35 + Math.random() * 30, seed: Math.random(), roll: Math.random() * 6, rollV: floating ? 0.6 : 0,
    flavor: current.id, restitution: 0.3 }));
}
const spawnX = () => world.bounds.right * (0.42 + 0.5 * Math.random());

const rand = (a, b) => a + Math.random() * (b - a);
// A physics body for a piece image: a capsule fitted to the image's drawn size.
function pieceBody(name, L, x, y, a, extra) {
  const { r, hl, axisX } = render.shapeOf(name, L);
  return keep(new Body({ x, y, a: axisX ? a - Math.PI / 2 : a, hl, r, axisX, img: name, scale: L, kind: "piece", ...extra }));
}

// The floor pile: whole chilis you've dropped and broken pieces. They stay through flavor
// switches. Past the cap, the oldest fades out so the floor never gets buried.
const PILE_MAX = 12;
let pile = [];
function keep(b) {
  b = world.add(b);
  pile.push(b);
  keep.trim();
  return b;
}
keep.trim = () => {
  pile = pile.filter(x => !x.dead && !x.leaving && !x.floating);
  while (pile.length > PILE_MAX) { const old = pile.shift(); if (!old.grabbed) old.sweep = true; }
};

let litter = [];
function breakChili(b, nx, ny, px, py, speed) {
  if (!render.meta) return;
  b.dead = true;
  const L = b.scale, ax = Math.cos(b.a), ay = Math.sin(b.a), px2 = -ay, py2 = ax;
  const kick = Math.min(520, speed * 0.25);
  const common = { flavor: b.flavor, ing: "chili", restitution: 0.25, roll: b.roll };
  const fly = (sign, side) => ({ vx: b.vx * 0.45 + ax * kick * sign + px2 * kick * side + nx * 140, vy: b.vy * 0.45 + ay * kick * sign + py2 * kick * side + ny * 140,
                                 w: b.w + (sign + side) * rand(3, 8), rollV: rand(-14, 14) });
  const m = render.meta;
  if (Math.random() < 0.2) {
    // split lengthwise: two halves showing the seeds inside
    const off = L * 0.08;
    pieceBody(m.split.a, L, b.x - px2 * off, b.y - py2 * off, b.a, { ...common, ...fly(0, -1) });
    pieceBody(m.split.b, L, b.x + px2 * off, b.y + py2 * off, b.a, { ...common, ...fly(0, 1) });
  } else {
    // snap across: one of the torn patterns from the sheet
    const pat = m.breaks[Math.floor(Math.random() * m.breaks.length)];
    for (const [part, sign] of [[pat.stem, -1], [pat.tip, 1]]) {
      const [x, y] = b.toWorld(part.offset * L, 0);
      pieceBody(part.name, L, x, y, b.a, { ...common, ...fly(sign, 0) });
    }
  }
  // seeds and a shred of skin spray out from the break
  const [bx, by] = b.toWorld(0, 0);
  const seedK = L / m.length;
  for (let i = 0; i < 16; i++) {
    const ang = Math.atan2(ny, nx) + rand(-1.3, 1.3), sp = rand(250, 900);
    const sd = m.seeds[Math.floor(Math.random() * m.seeds.length)];
    litter.push(world.add(new Body({ x: bx + rand(-15, 15), y: by + rand(-6, 6), a: rand(0, 6), hl: 0, r: Math.max(3, sd.size[0] * seedK * 0.4), m: 0.04,
      img: sd.name, scale: L, kind: "seed", flavor: b.flavor, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 220,
      w: rand(-15, 15), roll: rand(0, 6), rollV: rand(-40, 40), restitution: 0.2, friction: 0.8 })));
  }
  if (Math.random() < 0.6) {
    const sh = render.shapeOf("chili-shred", L);
    litter.push(world.add(new Body({ x: bx, y: by, a: rand(0, 6), hl: sh.hl, r: sh.r, axisX: sh.axisX, m: 0.08, img: "chili-shred", scale: L, kind: "shred",
      flavor: b.flavor, vx: nx * 400 + rand(-200, 200), vy: ny * 400 - 300, w: rand(-10, 10), roll: 0, rollV: rand(-20, 20), restitution: 0.1, friction: 0.9 })));
  }
  // keep the scene light: cap the loose bits
  litter = litter.filter(x => !x.dead && !x.leaving && !x.sweep);
  const shreds = litter.filter(x => x.kind === "shred");          // shreds are big: keep only a few
  for (let i = 0; i < shreds.length - 6; i++) shreds[i].sweep = true;
  while (litter.length > 140) litter.shift().sweep = true;
}

// Any other ingredient: one of its sheet's break patterns, laid out as on the sheet and flying
// apart, plus debris (seeds, slices, skins, crumbs). A pattern with a single piece (a lime half,
// a peeled clove) spawns it twice, the second turned around.
function breakWhole(b, nx, ny, speed) {
  const m = render.metas?.[b.ing]; if (!m || !m.breaks.length) return;
  b.dead = true;
  const L = b.scale, k = L / m.length;
  const imgA = b.a + (b.axisX ? 0 : Math.PI / 2);                // the whole image's on-screen angle
  const c = Math.cos(imgA), sn = Math.sin(imgA);
  const kick = Math.min(520, speed * 0.25);
  const pat = m.breaks[Math.floor(Math.random() * m.breaks.length)];
  const pieces = pat.pieces.length > 1 ? pat.pieces.map(p => [p, 0]) : [[pat.pieces[0], 0], [pat.pieces[0], Math.PI]];
  pieces.forEach(([p, turn], i) => {
    let [ox, oy] = p.offset.map(v => v * k);
    if (turn) { ox = -ox + L * 0.12; oy = -oy; }
    if (pieces.length === 2 && !ox && !oy) ox = (i ? 1 : -1) * L * 0.12;
    const wx = b.x + ox * c - oy * sn, wy = b.y + ox * sn + oy * c;
    const d = Math.hypot(wx - b.x, wy - b.y) || 1;
    const ang = imgA + turn, wide = render.shapeOf(p.name, L).axisX;
    pieceBody(p.name, L, wx, wy, wide ? ang + Math.PI / 2 : ang - Math.PI / 2, { flavor: b.flavor, ing: b.ing, restitution: 0.25, roll: 0,
      vx: b.vx * 0.45 + (wx - b.x) / d * kick + nx * 140, vy: b.vy * 0.45 + (wy - b.y) / d * kick + ny * 140,
      w: b.w + rand(-8, 8), rollV: rand(-6, 6) });
  });
  const n = Math.min(12, m.debris.length ? 10 : 0);
  for (let i = 0; i < n; i++) {
    const dbr = m.debris[Math.floor(Math.random() * m.debris.length)];
    const ang = Math.atan2(ny, nx) + rand(-1.3, 1.3), sp = rand(250, 800);
    litter.push(world.add(new Body({ x: b.x + rand(-15, 15), y: b.y + rand(-6, 6), a: rand(0, 6), hl: 0, r: Math.max(3, Math.min(dbr.size[0], dbr.size[1]) * k * 0.4), m: 0.05,
      img: dbr.name, scale: L, kind: "seed", flavor: b.flavor, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 220,
      w: rand(-12, 12), roll: rand(0, 6), rollV: rand(-30, 30), restitution: 0.2, friction: 0.8 })));
  }
  litter = litter.filter(x => !x.dead && !x.leaving);
  while (litter.length > 140) litter.shift().sweep = true;
}

world.onImpact = (b, speed, nx, ny, px, py) => {
  if (b.kind === "whole" && !b.grabbed && b.age > 0.15 && speed > 2400) {
    if (b.ing === "chili") breakChili(b, nx, ny, px, py, speed); else breakWhole(b, nx, ny, speed);
  }
  if (speed > 300 && (b.kind === "whole" || b.kind === "piece")) b.rollV += (Math.random() - 0.5) * speed * 0.01;
};

// ---------- flavors ----------
let current = FLAVORS[0];

// The ring: while it turns, the color, name and buttons follow the pouch at the front;
// once it settles, the bowl and floating ingredients change.
const ring = createRing({
  hero, wrap: pouchWrap, flavors: FLAVORS.map(f => ({ front: `packets/${f.id}-front.webp` })),
  // ingredients and text swap as soon as a new flavor reaches the front (dragging), or right on
  // the click (arrows and keys, see step()), without flickering through the ones passed on the way
  onLive: i => { if (pending === null) setFlavor(FLAVORS[i].id); },
  onSettle: () => { pending = null; steam?.puff(); },
});
function step(d) {
  const N = FLAVORS.length, from = pending ?? liveIndex;
  pending = ((from + d) % N + N) % N;
  ring.by(d);
  forcedDir = d;
  setFlavor(FLAVORS[pending].id);
  forcedDir = 0;
}
document.getElementById("prevFlavor").addEventListener("click", () => step(-1));
document.getElementById("nextFlavor").addEventListener("click", () => step(1));
hero.addEventListener("keydown", e => {
  if (e.key === "ArrowLeft") { step(-1); e.preventDefault(); }
  if (e.key === "ArrowRight") { step(1); e.preventDefault(); }
});

// Every flavor's title is the same size: the fluid size, unless the longest word among all the
// flavor names wouldn't fit between the copy's left edge and the window's right edge (it may run
// past the copy column into the scene, since the copy sits in front); then all of them shrink to
// the size where that word fits.
const titleEl = document.getElementById("flavorName");
const titleProbe = document.createElement("span");
titleProbe.setAttribute("aria-hidden", "true");
titleProbe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;left:0;top:0";
function fitTitle() {
  titleEl.style.fontSize = "";
  if (!titleProbe.isConnected) titleEl.parentElement.append(titleProbe);
  const cs = getComputedStyle(titleEl);
  titleProbe.style.font = cs.font; titleProbe.style.letterSpacing = cs.letterSpacing;
  let widest = 0;
  for (const f of FLAVORS) for (const w of f.name.split(/\s+/)) { titleProbe.textContent = w; widest = Math.max(widest, titleProbe.getBoundingClientRect().width); }
  const room = innerWidth - titleEl.getBoundingClientRect().left - 24;
  const over = widest / room;
  if (over > 1.001) titleEl.style.fontSize = `${parseFloat(cs.fontSize) / over}px`;
  titleEl.style.maxWidth = `${room}px`;
}
addEventListener("resize", fitTitle);
new ResizeObserver(fitTitle).observe(document.querySelector(".copy"));

// ---------- diet badges (shared with the shop: js/badges.js) ----------
const badgeRow = document.getElementById("badges");
let shownBadges = null;
function renderBadges(list) {
  if (shownBadges === list.join()) return;          // same badges: keep any open card as it is
  shownBadges = list.join();
  badgeRow.innerHTML = badgeHTML(list);
}
const openBadge = wireBadges(badgeRow);

function applyCopy(f) {
  document.getElementById("flavorName").textContent = f.name;
  fitTitle();
  document.getElementById("flavorSub").textContent = f.sub;
  document.getElementById("ctaName").textContent = ` ${f.name}`;
  document.getElementById("cta").dataset.flavor = f.id;            // the shop highlights this flavor
  shownBadges = null; renderBadges(f.badges);
}

// The copy turns on its own little lazy Susan: on a flavor change each line blurs and fades out
// toward the side the ring turned to, the new one blurs in from the other side, one line after
// another. The badges roll as they go. (Reduced motion: the text just swaps.)
const copyParts = () => [document.getElementById("flavorName"), badgeRow, document.getElementById("flavorSub"), document.getElementById("cta")];
let copyTurn = 0, shownCopy = null;
function turnCopy(f, dir) {
  if (shownCopy === f) return;
  shownCopy = f;
  if (still || !copyParts()[0].isConnected) { applyCopy(f); return; }
  const turn = ++copyTurn, DX = 36, OUT = 170, IN = 320, STAGGER = 45;
  const roll = deg => [...badgeRow.querySelectorAll(".badge img")].map(im => im.animate(
    [{ rotate: "0deg" }, { rotate: `${deg}deg` }], { duration: OUT, easing: "ease-in" }));
  const outs = copyParts().map((el, i) => el.animate(
    [{ opacity: 1, filter: "blur(0)", translate: "0 0" }, { opacity: 0, filter: "blur(8px)", translate: `${-dir * DX}px 0` }],
    { duration: OUT, delay: i * STAGGER * 0.5, easing: "ease-in", fill: "forwards" }));
  roll(-dir * 140);
  Promise.all(outs.map(a => a.finished.catch(() => {}))).then(() => {
    if (turn !== copyTurn) return;                       // a newer turn took over
    applyCopy(shownCopy);
    copyParts().forEach((el, i) => {
      el.getAnimations().forEach(a => a.cancel());
      el.animate([{ opacity: 0, filter: "blur(8px)", translate: `${dir * DX}px 0` }, { opacity: 1, filter: "blur(0)", translate: "0 0" }],
        { duration: IN, delay: i * STAGGER, easing: "cubic-bezier(.2, .8, .3, 1)", fill: "backwards" });
    });
    badgeRow.querySelectorAll(".badge img").forEach((im, k) => im.animate(
      [{ rotate: `${dir * 160}deg` }, { rotate: "0deg" }],
      { duration: IN + 80, delay: STAGGER + k * 40, easing: "cubic-bezier(.2, .8, .3, 1)", fill: "backwards" }));
  });
}

let liveIndex = 0, liveDir = 1, pending = null, forcedDir = 0;
function showFlavor(f) {
  hero.style.setProperty("--bg", f.color);
  hero.classList.toggle("dark", !!f.dark);
  hero.classList.toggle("light", !!f.light);          // light backgrounds get a dark title
  const intro = document.getElementById("intro");      // the intro shares the hero's backdrop
  if (intro) { intro.style.setProperty("--bg", f.color); intro.classList.toggle("light", !!f.light); }
  // which way did the ring turn? the flavor we're leaving is now on the left (-) or right (+)
  const prev = liveIndex; liveIndex = FLAVORS.indexOf(f);
  let dir = 1;
  if (forcedDir) dir = forcedDir;
  else try { dir = ring.offsetOf(prev) > 0 ? -1 : 1; } catch { /* ring not built yet (first paint) */ }
  liveDir = dir;
  turnCopy(f, dir);
}

function setFlavor(id, first = false) {
  // phones: the pouches' and bowls' soft shadows repaint on every moving frame, so they're dropped
  // while the ring turns and come back when it settles
  if (!first && !fine) { hero.classList.add("switching"); clearTimeout(setFlavor.t); setFlavor.t = setTimeout(() => hero.classList.remove("switching"), 1200); }
  const f = FLAVORS.find(x => x.id === id); if (!f || (f === current && !first)) return;
  const prev = current; current = f;
  showFlavor(f);
  document.getElementById("announce").textContent = `${f.name} selected`;
  // previous flavor's ingredients fly up and out; the new flavor's float in from below
  if (!first) {
    const dir = liveDir;
    let k = 0;
    for (const b of world.bodies) if (b.flavor === prev.id && b.floating) {
      // a scripted exit: up and off the top, drifting the way the ring turned
      b.flyOff = true; b.grabbed = false;
      const size = (b.hl || 0) + b.r;
      b.exit = { x0: b.x, y0: b.y, a0: b.a, t: -k++ * 0.05,
        x1: b.x - dir * world.bounds.right * (0.15 + 0.1 * Math.random()), y1: -size * 2 - 60,
        spin: (Math.random() - 0.5) * 3, dur: 0.6 + Math.random() * 0.15 };
    }
  }
  const list = Object.entries(f.ingredients).flatMap(([ing, n]) => Array(n).fill(ing)).sort(() => Math.random() - 0.5);
  list.forEach((ing, i) => {
    const H = world.bounds.bottom;
    const c = makeWhole(ing, spawnX(), first ? H * (0.2 + 0.65 * i / list.length) : H + 100 + i * 160, true);
    if (!first) c.vy = -400;
  });
}
setFlavor("korean", true);

// ---------- pointer: grab, drag, throw ----------
let grabbed = null, pointer = { x: 0, y: 0, inside: false, down: false }, hist = [];
const local = e => { const r = hero.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const onControls = e => e.target.closest("a, button");

hero.addEventListener("pointerdown", e => {
  if (onControls(e)) return;
  pointer.down = true;
  if (e.pointerType !== "mouse") touchGlove(e);
  const [x, y] = local(e);
  const b = world.pick(x, y, e.pointerType === "mouse" ? 16 : 30);   // a little forgiving: ingredients move
  if (b) {
    if (b.floating && b.flavor === current.id) makeWhole(b.ing, spawnX(), world.bounds.bottom + 140, true);   // a replacement floats up
    grabbed = b; b.grabbed = true; b.floating = false; b.leaving = false; b.alpha = 1;
    hintDone();
    b.grabLocal = b.toLocal(x, y); b.target = [x, y];
    b.rollV = 0; b.w *= 0.2;                    // start the hold calm
    hero.setPointerCapture(e.pointerId);
    e.preventDefault();
  } else if (onBowl(e.clientX, e.clientY)) {
    // the bowl (or Multigrain stack) is scenery: a press on it does nothing
    pointer.down = false;
  } else {
    // a press on empty space does nothing: only the arrows change flavors (a near miss on an
    // ingredient used to start spinning the ring)
    pointer.down = false;
  }
  hist = [[performance.now(), x, y]];
});
// Is a point on the visible bowl? Checks the actual pixels of the front bowl photo (its alpha),
// so the empty space around the bowl still spins the ring.
const bowlMasks = new Map();
function maskOf(img) {
  if (!img.complete || !img.naturalWidth) return null;
  let m = bowlMasks.get(img);
  if (!m) {
    const w = 240, h = Math.round(240 * img.naturalHeight / img.naturalWidth);
    const c = new OffscreenCanvas(w, h), x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(img, 0, 0, w, h);
    m = { w, h, a: x.getImageData(0, 0, w, h).data };
    bowlMasks.set(img, m);
  }
  return m;
}
function onBowl(cx, cy) {
  for (const f of FLAVORS) {
    const el = bowlEls[f.id];
    if (el.style.visibility === "hidden") continue;
    const img = el.querySelector("img"), r = img.getBoundingClientRect();
    if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) continue;
    const m = maskOf(img); if (!m) return true;
    const px = Math.floor((cx - r.left) / r.width * m.w), py = Math.floor((cy - r.top) / r.height * m.h);
    if (m.a[(py * m.w + px) * 4 + 3] > 40) return true;
  }
  return false;
}

// No native image dragging anywhere in the hero (it would steal the grab).
hero.addEventListener("dragstart", e => e.preventDefault());

// Hover: the ingredient under a mouse pointer grows a little and glows, inviting a grab.
let hovered = null;
hero.addEventListener("pointermove", e => {
  const [x, y] = local(e);
  // the frame can miss "pointerenter" (page loaded under the mouse, or a fast re-entry), which
  // used to leave the glove stuck in the corner: any mouse move inside the hero shows it here
  if (e.pointerType === "mouse" && !pointer.inside) showGlove(e);
  gloveEl.classList.toggle("away", !!onControls(e) && !grabbed);
  hovered = e.pointerType === "mouse" && !grabbed && !ring.dragging ? world.pick(x, y, 6) : null;
  if (hovered && hovered.kind === "seed") hovered = null;
  pointer.x = e.clientX; pointer.y = e.clientY;
  if (ring.dragging) ring.move(e.clientX, e.clientY);
  if (grabbed) { grabbed.target = [x, y]; hist.push([performance.now(), x, y]); if (hist.length > 8) hist.shift(); }
});
const release = e => {
  pointer.down = false;
  ring.end();
  if (!grabbed) return;
  const now = performance.now(), recent = hist.filter(h => now - h[0] < 90);
  if (recent.length >= 2) {
    const a = recent[0], z = recent[recent.length - 1], dt = Math.max(0.016, (z[0] - a[0]) / 1000);
    grabbed.vx = (z[1] - a[1]) / dt; grabbed.vy = (z[2] - a[2]) / dt;
    const sp = Math.hypot(grabbed.vx, grabbed.vy); if (sp > 4200) { grabbed.vx *= 4200 / sp; grabbed.vy *= 4200 / sp; }
    grabbed.rollV += (Math.random() - 0.5) * Math.min(20, sp / 150);
  }
  grabbed.grabbed = false; grabbed.target = null;
  if (!pile.includes(grabbed)) { pile.push(grabbed); keep.trim(); }
  grabbed = null;
};
hero.addEventListener("pointerup", release);
hero.addEventListener("pointercancel", release);
// A grab must never get stuck (it used to freeze the glove): the release can go missing when the
// button comes up outside the frame or the browser drops the pointer capture, so end it on any of these too.
hero.addEventListener("lostpointercapture", release);
addEventListener("pointerup", release);
addEventListener("blur", release);
document.addEventListener("pointermove", e => { if (e.pointerType === "mouse" && e.buttons === 0 && (grabbed || ring.dragging)) release(e); });
// on touch, only block scrolling when a finger lands on an ingredient
hero.addEventListener("touchstart", e => {
  const t = e.touches[0], r = hero.getBoundingClientRect();
  if (world.pick(t.clientX - r.left, t.clientY - r.top, 24)) e.preventDefault();
}, { passive: false });

// ---------- glove cursor ----------
// Four photo poses stacked in one element; the grab amount picks the pose, motion tilts it.
const gloveEl = document.getElementById("glove");
const POSES = ["open", "curl", "near", "fist", "pinch"];
// Where the pointer sits on each pose, as a fraction of the image: the palm for most,
// the meeting fingertips for the pinch.
const ANCHOR = { default: [0.5, 0.42], pinch: [0.8, 0.35] };
// The sheet shows a left hand. On the right half of the screen it's mirrored into a right hand.
// Pinch: rotate so the hand reaches in from its own side with the pinch point at the bottom.
// In the image, the cuff-to-fingertips direction points about 70 degrees above horizontal;
// turning it 105 degrees points it 35 degrees below horizontal, toward the center.
const PINCH_TURN = 105;
let mirrored = false;
const gEase = { rot: -12, ax: 0.5, ay: 0.42 };
let glove = null, gloveBlur = null, showGlove = () => {};
{
  gloveEl.innerHTML = POSES.map(p => `<img src="sprites/glove-${p}.webp" alt="" data-pose="${p}">`).join("");
  glove = [...gloveEl.children];
  gloveBlur = streak(gloveEl, { fill: true, strength: 0.5 });   // motion blur along its travel (half strength)
  showGlove = e => { pointer.x = e.clientX; pointer.y = e.clientY; gx = e.clientX; gy = e.clientY; pointer.inside = true; hero.classList.add("glove-on"); gloveEl.classList.add("on"); };
  hero.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") showGlove(e); });
  const hideGlove = () => { if (grabbed) return; pointer.inside = false; hero.classList.remove("glove-on"); gloveEl.classList.remove("on"); };
  hero.addEventListener("pointerleave", e => { hovered = null; if (e.pointerType === "mouse") hideGlove(); });
  // Inside an embedded frame the "left" event can get lost when the mouse exits fast, leaving the
  // glove frozen. So also hide it when the pointer is seen outside the hero, or leaves the page.
  document.addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse" || !pointer.inside) return;
    const r = hero.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) hideGlove();
  });
  document.documentElement.addEventListener("mouseleave", hideGlove);
  addEventListener("blur", hideGlove);
}
let gx = 0, gy = 0, gGrab = 0, gTilt = 0, shownPose = -1;

// Touch: there's no hovering pointer, so the glove zooms to wherever the screen is tapped
// (like the game's jet) and from there works exactly like the mouse version.
let zoom = null;
const ZOOM_MS = 170;
function touchGlove(e) {
  const r = hero.getBoundingClientRect();
  if (!pointer.inside) { gx = r.left + r.width * 0.85; gy = r.top + r.height * 0.8; }   // first tap: fly in from the lower right
  zoom = { x: gx, y: gy, t0: performance.now() };
  pointer.x = e.clientX; pointer.y = e.clientY;
  pointer.inside = true; gloveEl.classList.add("on");
}
// After a touch, hide the glove once the hero scrolls away under it.
let lastScroll = scrollY;
addEventListener("scroll", () => {
  if (!pointer.down && pointer.inside && !fine && Math.abs(scrollY - lastScroll) > 40) { pointer.inside = false; gloveEl.classList.remove("on"); }
  if (pointer.down || !pointer.inside) lastScroll = scrollY;
}, { passive: true });

// Arrows sit at the far edges; the bowl sits in front of the selected bag.
const prevBtn = document.getElementById("prevFlavor"), nextBtn = document.getElementById("nextFlavor");
let lastKey = "";
function placeArrows() {
  const g = ring.geo(), edge = 16;
  const copyBox = document.querySelector(".copy");
  if (g.arrowY === null) g.arrowY = copyBox.offsetTop + copyBox.offsetHeight / 2;
  // round arrows at the window's left and right edges, level with the copy
  // positioned with "translate", not "transform": the hover scale then grows the button in place
  prevBtn.style.translate = `${edge}px ${g.arrowY - 22}px`;
  nextBtn.style.translate = `${g.W - 44 - edge}px ${g.arrowY - 22}px`;
  // Bowl photo: lined up on its widest row (the rim), pinned to the bottom-right corner.
  bowlWrap.style.width = `${g.bw}px`;
  bowlWrap.style.transform = `translate(${g.cx - g.bw / 2}px, ${g.rimY}px)`;
  // the Multigrain ramen stack stands in the bowl's place, with its own size and nudge per layout
  for (const f of FLAVORS) if (f.block) {
    const s = bowlEls[f.id].style;
    s.setProperty("--s", g.block.scale); s.setProperty("--dx", `${g.block.dx * g.k}px`); s.setProperty("--dy", `${g.block.dy * g.k}px`);
  }
  // Bowls turn with the ring, like dishes on a lazy Susan seen from your seat at the table: the
  // next one comes in from the right and a little up (further away, so a bit smaller); the
  // current one swings out to the lower left (toward you, so a bit bigger), along an oval.
  // No fading: one step away, each bowl is fully off screen.
  const steamBowls = [];
  FLAVORS.forEach((f, i) => {
    const d = Math.max(-1.3, Math.min(1.3, ring.offsetOf(i))), el = bowlEls[f.id];
    const vis = Math.abs(d) < 1.2;
    el.style.visibility = vis ? "visible" : "hidden";
    if (!vis) { bowlBlur[f.id].reset(); return; }
    const x = d > 0 ? d * 0.95 * g.bw : d * 1.25 * g.bw;
    const y = d > 0 ? (-0.16 * d + 0.05 * d * d) * g.bw : (-0.95 * d - 0.1 * d * d) * g.bw;
    const sc = 1 - (d > 0 ? 0.1 : 0.15) * d;
    el.style.transform = `translate(${x}px, ${y}px) scale(${sc}) rotate(${-4 * d}deg)`;
    el.style.zIndex = Math.round(10 - Math.abs(d) * 4);
    bowlBlur[f.id].update(g.cx + x, g.rimY + y, -4 * d);
    // steam rides along with every hot bowl on screen (not the dry noodle stack)
    if (f.steam !== false) steamBowls.push({ x: g.cx + x, y: g.rimY + y, w: g.bw * sc, a: Math.max(0, 1 - Math.abs(d) * 0.8) });
  });
  steam?.setBowls(steamBowls);
  // the hole starts where the bowl's body meets the floor (the wall narrows from the rim to the
  // foot), so anything past it is already hidden behind the bowl
  const depth = Math.min(1, (floorY - g.rimY) / (0.49 * g.bw));
  holeX = g.cx - g.bw * (0.5 - 0.3 * depth) + 20;
  const key = `${g.W}x${g.H}`;
  if (key === lastKey) return;
  lastKey = key;
  boardK = g.chili / 175;
  // Floor: dropped things rest along the bottom of the hero.
  floorY = g.H - Math.max(8, g.H * 0.02);
  world.bounds = { left: 0, top: 0, right: g.W, bottom: floorY };
}

// ---------- knockouts ----------
// Floating ingredients don't collide with anything, so they're checked here: a thrown (or
// swung) ingredient that hits one knocks it out of the air. It takes some of the hit's speed and
// spin, starts falling, and a replacement floats up from below.
function segDist(p, [a, b]) {
  const vx = b[0] - a[0], vy = b[1] - a[1], L = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L));
  return Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vy * t);
}
function knockouts() {
  const movers = world.bodies.filter(b => !b.dead && !b.floating && b.kind !== "seed" && Math.hypot(b.vx, b.vy) > 500);
  if (!movers.length) return;
  const floaters = world.bodies.filter(b => !b.dead && b.floating && !b.flyOff);
  for (const m of movers) {
    const [ma, mb] = m.ends();
    for (const f of floaters) {
      if (!f.floating) continue;
      const seg = f.ends(), reach = m.r + f.r;
      let hit = false;
      for (let i = 0; i <= 4 && !hit; i++) {
        const p = [ma[0] + (mb[0] - ma[0]) * i / 4, ma[1] + (mb[1] - ma[1]) * i / 4];
        hit = segDist(p, seg) < reach;
      }
      if (!hit) continue;
      f.floating = false; f.age = 0;
      const nx = f.x - m.x, ny = f.y - m.y, n = Math.hypot(nx, ny) || 1;
      f.vx = m.vx * 0.6 + nx / n * 250; f.vy = m.vy * 0.6 + ny / n * 250 - 150;
      f.w = (m.w || 0) * 0.5 + (Math.random() - 0.5) * 14; f.rollV = (Math.random() - 0.5) * 20;
      m.vx *= 0.7; m.vy *= 0.7;
      if (!pile.includes(f)) { pile.push(f); keep.trim(); }
      if (f.flavor === current.id && f.kind === "whole") makeWhole(f.ing, spawnX(), world.bounds.bottom + 140, true);
    }
  }
}

// ---------- steam ----------
let steam = null, steamTime = 0;
try { steam = createSteam(document.getElementById("steam")); } catch (err) { console.warn("steam off:", err); }

// ---------- the hole ----------
// An invisible hole on the floor behind the bowl, in the bottom-right corner: anything resting or
// sliding on the floor past holeX drops out of sight (a quick fade), so you can sweep the floor clean.
let holeX = Infinity;
function swallow(dt) {
  for (const b of world.bodies) {
    if (b.dead || b.floating || b.grabbed || b.sinking) continue;
    const low = b.y + Math.abs(Math.sin(b.a)) * (b.hl || 0) + b.r;
    if (b.x > holeX && low > floorY - 6) { b.sinking = true; b.leaving = true; }
  }
}

// ---------- first-time hint ----------
// Until a visitor first grabs an ingredient, one floating ingredient at a time gets a bouncing caret
// above it and a bright pulsing glow, and the other floaters glow faintly. Once they've grabbed one (now or on an earlier visit), never again.
const HINT_KEY = "samabila-grabbed";
let hintOn = (() => { try { return !localStorage.getItem(HINT_KEY); } catch { return true; } })();
let hinted = null;
const caretEl = Object.assign(document.createElement("img"), { className: "hint-caret hero-caret", src: "icons/kitchen/caret-down.svg", alt: "" });
caretEl.setAttribute("aria-hidden", "true"); caretEl.hidden = true; hero.append(caretEl);
function hintDone() {
  if (!hintOn) return; hintOn = false;
  for (const b of world.bodies) b.hint = 0;
  hinted = null; caretEl.hidden = true;
  try { localStorage.setItem(HINT_KEY, "1"); } catch {}
}
function hintFrame(t) {
  if (!hintOn) return;
  const W = hero.clientWidth, H = hero.clientHeight, r = hero.getBoundingClientRect();
  const free = b => b && !b.dead && !b.grabbed && !b.exit && !b.sinking && !b.flyOff && b.floating && b.kind === "whole" && b.flavor === current.id;
  // keep the same ingredient while it's anywhere on screen; only pick a new one (well inside the frame,
  // nearest the middle) when it's gone, so the caret never hops between pieces
  const keep = b => free(b) && b.x > W * 0.04 && b.x < W * 0.96 && b.y > H * 0.1 && b.y < H * 0.92;
  const pick = b => free(b) && b.x > W * 0.15 && b.x < W * 0.85 && b.y > H * 0.25 && b.y < H * 0.8;
  if (!keep(hinted)) hinted = world.bodies.filter(pick).sort((a, b) => Math.abs(a.x - W / 2) - Math.abs(b.x - W / 2))[0] || null;
  // every other grabbable floater gets a faint, slow pulse (each a little out of step); the marked one glows brightest
  const sec = t / 1000;
  for (const b of world.bodies) {
    if (b === hinted) continue;
    b._ph ??= Math.random() * Math.PI * 2;
    b.hint = free(b) ? 0.22 + 0.14 * Math.sin(sec * Math.PI * 0.9 + b._ph) : 0;
  }
  const show = hinted && r.bottom > 0 && r.top < innerHeight;
  caretEl.hidden = !show;
  if (!hinted) return;
  hinted.hint = 0.6 + 0.4 * Math.sin(t / 1000 * Math.PI * 1.4);         // a steady pulse, never fully off
  const top = hinted.y - (Math.abs(Math.sin(hinted.a)) * hinted.hl + hinted.r);
  caretEl.style.left = `${hinted.x - 18}px`; caretEl.style.top = `${top - 52}px`;
}

// ---------- loop ----------
let last = 0, running = false, raf = 0;
function frame(t) {
  const dt = Math.min(0.033, last ? (t - last) / 1000 : 0.016); last = t;
  if (!still) world.step(dt);
  swallow(dt);
  knockouts();
  for (const b of world.bodies) {
    const t = b === hovered && !b.grabbed ? 1 : 0;
    if (t || b.hov) b.hov = (b.hov || 0) + (t - (b.hov || 0)) * (1 - Math.pow(1e-7, dt));   // about 0.06 s
  }
  for (const b of world.bodies) {
    // only things already hidden behind the bowl (sinking into the hole) fade; nothing in view does
    if (b.sinking) { b.alpha = Math.max(0, (b.alpha ?? 1) - dt * 5); if (b.alpha <= 0) b.dead = true; }
    // flavor change: eased flight off the top. Ease-in-back: it dips a touch, then speeds away.
    if (b.exit) {
      const e = b.exit; e.t += dt;
      const p = Math.min(1, Math.max(0, e.t / e.dur)), c = 1.6, q = p * p * ((c + 1) * p - c);
      b.x = e.x0 + (e.x1 - e.x0) * q; b.y = e.y0 + (e.y1 - e.y0) * q; b.a = e.a0 + e.spin * q;
      b.vx = b.vy = b.w = 0;
      if (p >= 1) b.dead = true;
    }
    // over the floor cap: the oldest pieces get swept along the floor into the hole behind the bowl
    if (b.sweep && !b.grabbed && !b.sinking) { b.vx = Math.max(b.vx, 650); if (b.y < floorY - 200) b.vy = Math.max(b.vy, 200); }
  }
  hintFrame(t);
  render.draw(world.bodies, floorY);
  ring.update(dt);
  placeArrows();
  if (glove && pointer.inside) {
    // The glove sits exactly on the pointer every frame: no follow lag, so a pinched
    // ingredient always hangs from the fingertips even during fast moves.
    let tx = pointer.x, ty = pointer.y;
    if (zoom) {
      const p = Math.min(1, (performance.now() - zoom.t0) / ZOOM_MS), e3 = 1 - Math.pow(1 - p, 3);
      tx = zoom.x + (pointer.x - zoom.x) * e3; ty = zoom.y + (pointer.y - zoom.y) * e3;
      if (p >= 1) zoom = null;
    }
    const vx = (tx - gx) / dt; gx = tx; gy = ty;
    gGrab += ((pointer.down ? 1 : 0) - gGrab) * (1 - Math.pow(0.00002, dt));
    gTilt += (Math.max(-0.35, Math.min(0.35, vx / 4000)) - gTilt) * (1 - Math.pow(0.02, dt));
    // holding an ingredient: pinch it. Pressing on empty space: make a fist.
    const pose = grabbed ? (gGrab < 0.35 ? 1 : 4) : Math.min(3, Math.round(gGrab * 3));
    if (pose !== shownPose) { glove.forEach((im, i) => im.style.opacity = i === pose ? 1 : 0); shownPose = pose; }
    const half = hero.getBoundingClientRect().left + hero.offsetWidth / 2;
    if (gx > half + 30) mirrored = true; else if (gx < half - 30) mirrored = false;   // small dead zone so it doesn't flicker
    const pinch = POSES[pose] === "pinch";
    // Ease toward the target pose, so entering the pinch swings the hand into place
    // (rotation, the point it hangs from, and the left/right flip) instead of snapping.
    const [tax, tay] = pinch ? ANCHOR.pinch : ANCHOR.default;
    const tRot = (pinch ? PINCH_TURN : -12) + (mirrored ? -1 : 1) * gTilt * 57;
    const e = 1 - Math.pow(0.0008, dt);                             // about 0.2 s to settle
    gEase.rot += (tRot - gEase.rot) * e;
    gEase.ax += (tax - gEase.ax) * e; gEase.ay += (tay - gEase.ay) * e;
    const sx = mirrored ? -1 : 1;                                   // left/right switch is instant
    gloveEl.style.transformOrigin = `${gEase.ax * 100}% ${gEase.ay * 100}%`;
    gloveEl.style.transform = `translate(${gx - gloveEl.offsetWidth * gEase.ax}px, ${gy - gloveEl.offsetHeight * gEase.ay}px) scaleX(${sx}) rotate(${gEase.rot}deg)`;
    gloveBlur.update(gx, gy, gEase.rot, sx);
  } else gloveBlur?.reset();
  if (steam) {
    if (!still) steamTime += dt;
    steam.setPushers(world.bodies.filter(b => !b.dead && b.kind !== "seed" && Math.hypot(b.vx, b.vy) > 60)
      .sort((a, c) => Math.hypot(c.vx, c.vy) - Math.hypot(a.vx, a.vy)).slice(0, 8)); steam.frame(steamTime + 20, still ? 0 : dt); }
  raf = requestAnimationFrame(frame);
}
new IntersectionObserver(([e]) => {
  if (e.isIntersecting && !running) { running = true; last = 0; raf = requestAnimationFrame(frame); }
  else if (!e.isIntersecting && running) { running = false; cancelAnimationFrame(raf); }
}).observe(hero);
window.__hero = { world, setFlavor };     // for testing

initValues(document.getElementById("values"));

// The hero layout bench (a separate page) drives this hero in frames: it sends layout overrides
// for the bowl and the ramen block, and which flavor to show.
addEventListener("message", e => {
  const m = e.data;
  if (!m || typeof m !== "object") return;
  if (m.type === "hero-tune") { window.HERO_TUNE = m.tune; ring.remeasure(); }
  if (m.type === "hero-flavor") {
    const to = FLAVORS.findIndex(f => f.id === m.id), from = pending ?? liveIndex;
    if (to >= 0 && to !== from) step(((to - from) % FLAVORS.length + FLAVORS.length) % FLAVORS.length);
  }
});
