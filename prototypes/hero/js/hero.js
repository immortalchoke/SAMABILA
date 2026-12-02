// SAMABILA hero: flavor switcher, 3D pouch, bowl, and a physics playground with 3D ingredients
// you can grab, throw, and break, using a 3D work-glove cursor.
import { World, Body } from "./physics.js";
import { createSpriteRenderer } from "./sprites2d.js";
import { createGlove } from "./glove3d.js";
import { mountPouch } from "./pouch3d.js";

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
  const p = document.createElement("div"); p.className = "pouch"; pouchWrap.append(p); pouchEls[f.id] = p;
  mountPouch(p, { front: `packets/${f.id}-front.webp`, back: `packets/${f.id}-back.webp`, label: `${f.name} seasoning pouch` });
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
function setBounds() { const r = hero.getBoundingClientRect(); world.bounds = { left: 0, top: 0, right: r.width, bottom: r.height - 14 }; }
new ResizeObserver(setBounds).observe(hero); setBounds();

const CHILI = 165;                       // chili length in px
function chiliScale() { return Math.max(115, Math.min(CHILI, world.bounds.right * 0.12)); }
function makeChili(x, y, floating) {
  const s = chiliScale();
  return world.add(new Body({ x, y, a: Math.random() * Math.PI * 2, hl: 0.27 * s, r: 0.2 * s, mesh: "chili", scale: s,
    kind: "chili", floating, riseSpeed: 35 + Math.random() * 30, seed: Math.random(), roll: Math.random() * 6, rollV: floating ? 0.6 : 0,
    tilt: 0.35, flavor: current.id, restitution: 0.3 }));
}

let seedsAlive = [];
function breakChili(b, nx, ny, px, py, speed) {
  b.dead = true;
  const s = b.scale, ax = Math.cos(b.a), ay = Math.sin(b.a);
  const kick = Math.min(500, speed * 0.25);
  const mk = (mesh, lo, along, sign) => {
    const [x, y] = b.toWorld(along * s, 0);
    const big = mesh === "half1";
    return world.add(new Body({ x, y, a: b.a, hl: big ? 0.12 * s : 0.06 * s, r: big ? 0.19 * s : 0.17 * s, mesh, lo, scale: s, kind: "half", flavor: b.flavor,
      vx: b.vx * 0.5 + ax * kick * sign + nx * 120, vy: b.vy * 0.5 + ay * kick * sign + ny * 120, w: b.w + sign * 6,
      roll: b.roll, rollV: (Math.random() - 0.5) * 14, tilt: b.tilt, restitution: 0.25 }));
  };
  mk("half1", 0, -0.2, -1); mk("half2", 0, 0.3, 1);
  // seeds spray out from the break
  const [bx, by] = b.toWorld(0, 0);
  for (let i = 0; i < 18; i++) {
    const ang = Math.atan2(ny, nx) + (Math.random() - 0.5) * 2.6, sp = 250 + Math.random() * 650;
    const sd = world.add(new Body({ x: bx + (Math.random() - 0.5) * 30, y: by + (Math.random() - 0.5) * 12, a: Math.random() * 6,
      hl: 0, r: 4.5, m: 0.04, mesh: "seed", kind: "seed", flavor: b.flavor, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 200,
      w: (Math.random() - 0.5) * 30, roll: Math.random() * 6, rollV: (Math.random() - 0.5) * 40, tilt: 0.2, restitution: 0.2, friction: 0.8 }));
    seedsAlive.push(sd);
  }
  // keep the scene light: cap the number of seeds
  seedsAlive = seedsAlive.filter(x => !x.dead);
  while (seedsAlive.length > 120) seedsAlive.shift().dead = true;
}

world.onImpact = (b, speed, nx, ny, px, py) => {
  if (b.kind === "chili" && !b.grabbed && b.age > 0.15 && speed > 1500) breakChili(b, nx, ny, px, py, speed);
  if (speed > 300 && b.kind !== "seed") b.rollV += (Math.random() - 0.5) * speed * 0.01;
};

// ---------- flavors ----------
let current = FLAVORS[0];
const flavorsEl = document.getElementById("flavors");
flavorsEl.innerHTML = FLAVORS.map(f => `<button type="button" data-id="${f.id}" style="--c:${f.dot}" aria-pressed="false"><i></i>${f.name}</button>`).join("");
flavorsEl.addEventListener("click", e => { const b = e.target.closest("button"); if (b) setFlavor(b.dataset.id); });

function setFlavor(id, first = false) {
  const f = FLAVORS.find(x => x.id === id); if (!f || (f === current && !first)) return;
  const prev = current; current = f;
  hero.style.setProperty("--bg", f.color);
  document.getElementById("flavorName").textContent = f.name;
  document.getElementById("flavorSub").textContent = f.sub;
  document.getElementById("cta").firstChild.textContent = `Shop ${f.name} `;
  document.getElementById("hint").textContent = f.hint;
  for (const b of flavorsEl.children) b.setAttribute("aria-pressed", b.dataset.id === id);
  for (const k in pouchEls) pouchEls[k].classList.toggle("on", k === id);
  for (const k in bowlEls) {
    const el = bowlEls[k];
    if (k === id) { el.classList.remove("out"); el.classList.add("on"); }
    else if (el.classList.contains("on")) { el.classList.remove("on"); el.classList.add("out"); setTimeout(() => el.classList.remove("out"), 1000); }
  }
  // previous flavor's ingredients fly up and out; the new flavor's float in from below
  if (!first) for (const b of world.bodies) if (b.flavor === prev.id) { b.floating = false; b.grabbed = false; b.leaving = true; b.vy = -1800 - Math.random() * 600; b.vx *= 0.3; }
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
  const [x, y] = local(e);
  const b = world.pick(x, y, e.pointerType === "mouse" ? 10 : 24);
  if (b) {
    grabbed = b; b.grabbed = true; b.floating = false; b.leaving = false;
    b.grabLocal = b.toLocal(x, y); b.target = [x, y];
    b.rollV += (Math.random() - 0.5) * 4;
    hero.setPointerCapture(e.pointerId);
    e.preventDefault();
  }
  hist = [[performance.now(), x, y]];
});
hero.addEventListener("pointermove", e => {
  const [x, y] = local(e);
  pointer.x = e.clientX; pointer.y = e.clientY;
  if (grabbed) { grabbed.target = [x, y]; hist.push([performance.now(), x, y]); if (hist.length > 8) hist.shift(); }
});
const release = e => {
  pointer.down = false;
  if (!grabbed) return;
  const now = performance.now(), recent = hist.filter(h => now - h[0] < 90);
  if (recent.length >= 2) {
    const a = recent[0], z = recent[recent.length - 1], dt = Math.max(0.016, (z[0] - a[0]) / 1000);
    grabbed.vx = (z[1] - a[1]) / dt; grabbed.vy = (z[2] - a[2]) / dt;
    const sp = Math.hypot(grabbed.vx, grabbed.vy); if (sp > 4200) { grabbed.vx *= 4200 / sp; grabbed.vy *= 4200 / sp; }
    grabbed.rollV += (Math.random() - 0.5) * Math.min(20, sp / 150);
  }
  grabbed.grabbed = false; grabbed.target = null; grabbed = null;
};
hero.addEventListener("pointerup", release);
hero.addEventListener("pointercancel", release);
// on touch, only block scrolling when a finger lands on an ingredient
hero.addEventListener("touchstart", e => {
  const t = e.touches[0], r = hero.getBoundingClientRect();
  if (world.pick(t.clientX - r.left, t.clientY - r.top, 24)) e.preventDefault();
}, { passive: false });

// ---------- glove cursor ----------
const gloveCanvas = document.getElementById("glove");
const glove = fine ? createGlove(gloveCanvas) : null;
let gx = 0, gy = 0, gGrab = 0, gTilt = 0;
if (glove) {
  hero.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { pointer.inside = true; hero.classList.add("glove-on"); gloveCanvas.classList.add("on"); gx = e.clientX; gy = e.clientY; } });
  hero.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !grabbed) { pointer.inside = false; hero.classList.remove("glove-on"); gloveCanvas.classList.remove("on"); } });
}

// ---------- loop ----------
let last = 0, running = false, raf = 0;
function frame(t) {
  const dt = Math.min(0.033, last ? (t - last) / 1000 : 0.016); last = t;
  if (!still) world.step(dt);
  for (const b of world.bodies) {
    if (b.leaving) { b.alpha = Math.max(0, (b.alpha ?? 1) - dt * 1.5); if (b.alpha <= 0 || b.y < -300) b.dead = true; }
  }
  render.draw(world.bodies);
  if (glove && pointer.inside) {
    const k = 1 - Math.pow(0.0001, dt);                       // quick follow
    const ngx = gx + (pointer.x - gx) * k, vx = (ngx - gx) / dt; gx = ngx; gy += (pointer.y - gy) * k;
    gGrab += ((pointer.down ? 1 : 0) - gGrab) * (1 - Math.pow(0.0005, dt));
    gTilt += (Math.max(-0.5, Math.min(0.5, -vx / 3000)) - gTilt) * (1 - Math.pow(0.02, dt));
    const w = gloveCanvas.offsetWidth;
    gloveCanvas.style.transform = `translate(${gx - w * 0.5}px, ${gy - w * 0.5}px)`;
    glove.draw(gGrab, gTilt, t / 1000);
  }
  raf = requestAnimationFrame(frame);
}
new IntersectionObserver(([e]) => {
  if (e.isIntersecting && !running) { running = true; last = 0; raf = requestAnimationFrame(frame); }
  else if (!e.isIntersecting && running) { running = false; cancelAnimationFrame(raf); }
}).observe(hero);
window.__hero = { world, setFlavor };     // for testing
