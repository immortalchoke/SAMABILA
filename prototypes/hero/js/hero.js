// SAMABILA hero: flavor switcher, 3D pouch, bowl, and a physics playground with 3D ingredients
// you can grab, throw, and break, using a work-glove cursor made from photos.
import { World, Body } from "./physics.js";
import { createSpriteRenderer } from "./sprites2d.js";
import { createRing } from "./ring.js";

const FLAVORS = [
  { id: "korean", name: "Korean", sub: "Medium beef flavor. Vegan and gluten free.", color: "#EF6E50", dot: "#DF5E42",
    broth: "#C8401F", ingredient: "chili", count: 3, hint: "Grab a chili" },
  { id: "chicken", name: "Chicken", sub: "Mild chicken flavor. Vegan and gluten free.", color: "#F0C266", dot: "#E6B559",
    broth: "#E2A23A", ingredient: null, count: 0, hint: "Ginger and green onion coming soon" },
  { id: "lite", name: "Chicken Lite", sub: "Chicken flavor, 35% less sodium. Vegan and gluten free.", color: "#CBD46A", dot: "#C5CF62",
    broth: "#D9B04A", ingredient: null, count: 0, hint: "Ingredients coming soon" },
];

const hero = document.getElementById("hero");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = matchMedia("(pointer: fine)").matches;

// ---------- pouches and bowls ----------
const pouchWrap = document.getElementById("pouches"), bowlWrap = document.getElementById("bowls");
const pouchEls = {}, bowlEls = {};
for (const f of FLAVORS) {
  const b = document.createElement("div"); b.className = "bowl"; b.innerHTML = bowlSVG(f); bowlWrap.append(b); bowlEls[f.id] = b;
}

// Placeholder bowl drawing, until generated photos are in. Vegan: noodles, green onion, sesame, chili.
function bowlSVG(f) {
  const flakes = f.id === "korean" ? Array.from({ length: 26 }, (_, i) => {
    const a = i * 2.4, r = 40 + (i * 37) % 150; return `<circle cx="${300 + Math.cos(a) * r}" cy="${205 + Math.sin(a) * r * 0.32}" r="3" fill="#8E1B0B"/>`; }).join("") : "";
  const onions = Array.from({ length: 14 }, (_, i) => { const a = i * 1.9 + 0.5, r = 60 + (i * 53) % 140;
    return `<ellipse cx="${300 + Math.cos(a) * r}" cy="${200 + Math.sin(a) * r * 0.3}" rx="9" ry="5" fill="#5E9E3A" stroke="#2F5E1E" stroke-width="2"/>`; }).join("");
  const noodles = Array.from({ length: 9 }, (_, i) => `<path d="M${150 + i * 32} ${190 + (i % 2) * 8} q 14 -18 28 0 t 28 0 t 28 0" fill="none" stroke="#F3D48A" stroke-width="7" stroke-linecap="round"/>`).join("");
  return `<svg viewBox="0 0 600 480" role="img" aria-label="Bowl of ${f.name} ramen (placeholder art)">
    <ellipse cx="300" cy="200" rx="270" ry="88" fill="#231F20"/>
    <ellipse cx="300" cy="204" rx="246" ry="74" fill="${f.broth}"/>
    <g opacity=".95">${noodles}</g>${onions}${flakes}
    <path d="M30 200 Q 40 420 300 440 Q 560 420 570 200 Q 560 290 300 292 Q 40 290 30 200 Z" fill="#231F20"/>
    <path d="M60 240 Q 300 330 540 240" fill="none" stroke="#F6EEE3" stroke-width="6" opacity=".25"/>
    <rect x="230" y="438" width="140" height="22" rx="8" fill="#231F20"/>
    <text x="300" y="400" text-anchor="middle" fill="#F6EEE3" opacity=".55" font-size="16" font-family="Georgia">placeholder: bowl photo</text>
  </svg>`;
}


// ---------- physics ----------
const canvas = document.getElementById("phys");
let render = { draw() {} };
createSpriteRenderer(canvas).then(r => { render = r; });
const world = new World();
// Objects rest on a line inside the floor band (set in CSS as --floor, the floor's share of the height).
let floorY = 0;
function setBounds() {
  const r = hero.getBoundingClientRect();
  const floorH = r.height * parseFloat(getComputedStyle(hero).getPropertyValue("--floor")) / 100;
  floorY = r.height - floorH * 0.32;
  world.bounds = { left: 0, top: 0, right: r.width, bottom: floorY };
}
setBounds();

const CHILI = 175;                       // whole chili length in px
let boardChili = CHILI;                  // updated from the layout board on resize
function chiliScale() { return boardChili; }
function makeChili(x, y, floating) {
  const s = chiliScale();
  return world.add(new Body({ x, y, a: Math.random() * Math.PI * 2, hl: 0.33 * s, r: 0.15 * s, scale: s,
    kind: "chili", floating, riseSpeed: 35 + Math.random() * 30, seed: Math.random(), roll: Math.random() * 6, rollV: floating ? 0.6 : 0,
    flavor: current.id, restitution: 0.3 }));
}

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
  while (pile.length > PILE_MAX) { const old = pile.shift(); if (!old.grabbed) old.leaving = true; }
};

let litter = [];
function breakChili(b, nx, ny, px, py, speed) {
  if (!render.meta) return;
  b.dead = true;
  const L = b.scale, ax = Math.cos(b.a), ay = Math.sin(b.a), px2 = -ay, py2 = ax;
  const kick = Math.min(520, speed * 0.25);
  const common = { flavor: b.flavor, restitution: 0.25, roll: b.roll };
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
  litter = litter.filter(x => !x.dead && !x.leaving);
  const shreds = litter.filter(x => x.kind === "shred");          // shreds are big: keep only a few
  for (let i = 0; i < shreds.length - 6; i++) shreds[i].leaving = true;
  while (litter.length > 140) litter.shift().dead = true;
}

world.onImpact = (b, speed, nx, ny, px, py) => {
  if (b.kind === "chili" && !b.grabbed && b.age > 0.15 && speed > 2400) breakChili(b, nx, ny, px, py, speed);
  if (speed > 300 && (b.kind === "chili" || b.kind === "piece")) b.rollV += (Math.random() - 0.5) * speed * 0.01;
};

// ---------- flavors ----------
let current = FLAVORS[0];

// The ring: while it turns, the color, name and buttons follow the pouch at the front;
// once it settles, the bowl and floating ingredients change.
const ring = createRing({
  hero, wrap: pouchWrap, flavors: FLAVORS.map(f => ({ front: `packets/${f.id}-front.webp` })),
  onLive: i => showFlavor(FLAVORS[i]),
  onSettle: i => setFlavor(FLAVORS[i].id),
});
document.getElementById("prevFlavor").addEventListener("click", () => ring.by(-1));
document.getElementById("nextFlavor").addEventListener("click", () => ring.by(1));
hero.addEventListener("keydown", e => {
  if (e.key === "ArrowLeft") { ring.by(-1); e.preventDefault(); }
  if (e.key === "ArrowRight") { ring.by(1); e.preventDefault(); }
});

function showFlavor(f) {
  hero.style.setProperty("--bg", f.color);
  document.getElementById("flavorName").textContent = f.name;
  document.getElementById("flavorSub").textContent = f.sub;
  document.getElementById("ctaName").textContent = `Shop ${f.name}, `;
}

function setFlavor(id, first = false) {
  const f = FLAVORS.find(x => x.id === id); if (!f || (f === current && !first)) return;
  const prev = current; current = f;
  showFlavor(f);
  document.getElementById("hint").textContent = f.hint;
  document.getElementById("announce").textContent = `${f.name} selected`;
  for (const k in bowlEls) {
    const el = bowlEls[k];
    if (k === id) { el.classList.remove("out"); el.classList.add("on"); }
    else if (el.classList.contains("on")) { el.classList.remove("on"); el.classList.add("out"); setTimeout(() => el.classList.remove("out"), 1000); }
  }
  // previous flavor's ingredients fly up and out; the new flavor's float in from below
  if (!first) for (const b of world.bodies) if (b.flavor === prev.id && b.floating) { b.floating = false; b.grabbed = false; b.leaving = true; b.vy = -1800 - Math.random() * 600; b.vx *= 0.3; }
  for (let i = 0; i < f.count; i++) {
    const W = world.bounds.right, H = world.bounds.bottom;
    const c = makeChili(W * (0.42 + 0.5 * Math.random()), first ? H * (0.25 + 0.6 * i / f.count) : H + 100 + i * 160, true);
    if (!first) c.vy = -400;
  }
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
  const b = world.pick(x, y, e.pointerType === "mouse" ? 10 : 24);
  if (b) {
    if (b.floating && b.flavor === current.id) {
      const W = world.bounds.right, H = world.bounds.bottom;
      makeChili(W * (0.42 + 0.5 * Math.random()), H + 140, true);
    }
    grabbed = b; b.grabbed = true; b.floating = false; b.leaving = false; b.alpha = 1;
    b.grabLocal = b.toLocal(x, y); b.target = [x, y];
    b.rollV = 0; b.w *= 0.2;                    // start the hold calm
    hero.setPointerCapture(e.pointerId);
    e.preventDefault();
  } else {
    ring.start(e.clientX, e.clientY);
    if (e.pointerType === "mouse") hero.setPointerCapture(e.pointerId);
  }
  hist = [[performance.now(), x, y]];
});
hero.addEventListener("pointermove", e => {
  const [x, y] = local(e);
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
let glove = null;
{
  gloveEl.innerHTML = POSES.map(p => `<img src="sprites/glove-${p}.webp" alt="" data-pose="${p}">`).join("");
  glove = [...gloveEl.children];
  hero.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { pointer.inside = true; hero.classList.add("glove-on"); gloveEl.classList.add("on"); gx = e.clientX; gy = e.clientY; } });
  hero.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !grabbed) { pointer.inside = false; hero.classList.remove("glove-on"); gloveEl.classList.remove("on"); } });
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
const copyEl = document.querySelector(".copy"), h1El = copyEl.querySelector("h1"), subEl = copyEl.querySelector(".sub"), ctaEl = document.getElementById("cta");
let lastKey = "";
function placeArrows() {
  const g = ring.geo(), f = g.f, k = g.k;
  // carousel arrows at the window's left and right edges, level with the selected bag
  const y = g.Y(f.arrowY), edge = 14;
  prevBtn.style.transform = `translate(${edge}px, ${y - 22}px)`;
  nextBtn.style.transform = `translate(${g.W - 44 - edge}px, ${y - 22}px)`;
  // Side-view bowl; its rim crosses the selected bag's lower part, so the bag reads as standing
  // behind it. (Rim top sits 112/480 of the way down the drawing.)
  const bh = g.bw / 1.25;
  bowlWrap.style.width = `${g.bw}px`;
  bowlWrap.style.transform = `translate(${g.cx - g.bw / 2}px, ${g.rimTop - bh * 112 / 480}px)`;
  // Only on resize: the copy is placed and sized on the same board as the images. Small print
  // never drops below 13px so it stays readable.
  const key = `${g.W}x${g.H}`;
  if (key === lastKey) return;
  lastKey = key;
  boardChili = g.chili;
  Object.assign(copyEl.style, { left: `${g.X(f.copyX)}px`, top: `${g.Y(f.copyY)}px`, width: `${f.copyW * k}px`,
    transform: f.center ? "translateY(-50%)" : "none" });
  h1El.style.fontSize = `${f.h1 * k}px`;
  subEl.style.fontSize = `${Math.max(13, f.sub * k)}px`;
  ctaEl.style.fontSize = `${Math.max(13, f.pill * k)}px`;
  ctaEl.style.minHeight = `${Math.max(28, 34 * k)}px`;
  // Floor: dropped things rest level with the bowl's foot; the backdrop's floor starts a bit above it.
  floorY = g.rimTop - bh * 112 / 480 + bh * 0.97;
  world.bounds = { left: 0, top: 0, right: g.W, bottom: floorY };
  hero.style.setProperty("--floor", ((g.H - floorY) / g.H * 100 + 9).toFixed(1));
}

// ---------- loop ----------
let last = 0, running = false, raf = 0;
function frame(t) {
  const dt = Math.min(0.033, last ? (t - last) / 1000 : 0.016); last = t;
  if (!still) world.step(dt);
  for (const b of world.bodies) {
    if (b.leaving) { b.alpha = Math.max(0, (b.alpha ?? 1) - dt * 1.5); if (b.alpha <= 0 || b.y < -300) b.dead = true; }
  }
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
  }
  raf = requestAnimationFrame(frame);
}
new IntersectionObserver(([e]) => {
  if (e.isIntersecting && !running) { running = true; last = 0; raf = requestAnimationFrame(frame); }
  else if (!e.isIntersecting && running) { running = false; cancelAnimationFrame(raf); }
}).observe(hero);
window.__hero = { world, setFlavor };     // for testing
