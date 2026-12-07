// The values section's kitchen: a bowl of dry ramen under the air pot, a work-glove cursor,
// and SAMABILA powder you can spoon into the bowl (or all over the place).
//
// Layers, back to front (two canvases around the pour's stream):
//  back canvas: the bowl (with its noodle block), the water inside it, powder that fell in
//  [the stream, its droplets and steam: js/pour.js]
//  front canvas: the bowl's front wall (hides the stream and anything below the near rim),
//                steam off the water, powder in the air, dust, and spilled piles on the floor
//  glove: follows the pointer.
//
// The glove: it holds a spoon of powder anywhere in the scene (the default cursor here); click to tip
// it. Near the pot's button (a large target) it points instead, and snaps its fingertip to the
// button; press and hold to pour. A fresh spoonful appears after each pour.
//
// The powder: clumps and fine grains fall from the spoon tip. In the bowl they sink and dissolve,
// turning the water to broth (or wait on the dry noodles until water arrives). Anything that
// misses glance off the bowl's rim, puffs dust where it lands and piles up on the floor;
// nearby piles merge into bigger ones (capped). It all resets when the section leaves the screen.

import { streak } from "./motionblur.js?v=261206230758";

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const load = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

// the photos' own geometry
// depth: how far below the rim the bottom shows (in photo px; tuned so the water shows as soon as it
// starts and covers the noodle block about halfway up); noodles: the block's top face in the photo
const BOWL = { w: 1100, h: 653, cx: 550, cy: 158, rx: 543, ry: 150, depth: 170 };
// The noodles, from the noodle sheet, at the bowl photo's scale and their own proportions: they
// sit low in the bowl and only show through its opening (the walls hide the rest). They soften in
// stages as they soak (dry block, soaking, loosening, a loose nest), then take on the broth's
// color. Water is drawn under them, so it pools around.
const NOODLES = { cx: 550, bottom: 580, stages: ["dry", "damp", "soft", "nest"],
  size: { dry: [500, 439.6], damp: [503.5, 438.3], soft: [571.4, 472], nest: [604.2, 461.9], broth: [606.8, 470.7] } };
const BOX = { w: 640, h: 500 };                // the canvas the stages are layered in
const NOZ = { x: 0.896 }, BTN = { x: 1012 / 1200, y: 221 / 2009 };
const GLOVE_PX = 88 / 260;                     // CSS px per sprite px (same as the hero glove)
const OPEN = { file: "glove-open", w: 260, h: 353, anchor: [130, 148] };

// broth color: clear hot water to SAMABILA broth
// broth: an ordinary brown ramen broth, not red
// Shadows (from the shadow bench): everything sits on the floor, so each shadow is straight under
// it, with no cast direction: a tight, darker contact oval where it touches and a wider, lighter
// one around it. Widths are fractions of the object's width; heights are fractions of the oval's
// own width. Powder in the air shadows the floor straight below it, fainter and wider the higher it is.
const SHADOW = {
  // the pot's base is seen at an angle: both ovals tilt a little, and the wide one shifts off-center
  pot: { x: 0.5, y: -11.5, c: 0.5, cw: 0.84, ch: 0.185, cr: -1.5, a: 0.29, aw: 1.12, ah: 0.14, ar: -3, ax: 0.03, ay: -3 },
  // the bowl's ovals follow its round foot, lifted so the shadow wraps around it
  bowl: { y: 6, lift: 0.75, c: 0.46, cw: 0.52, ch: 0.26, a: 0.19, aw: 0.74, ah: 0.36 },
  pile: { c: 0.48, w: 1.09, h: 0.115, lift: 0.34 },        // lift: the oval's center sits this far up the pile's height
  air: { c: 0.11, s: 1.2, fade: 260, grow: 0.35 },
};
// one soft oval: darkest in the middle, fading to nothing at its edge
function oval(c, x, y, w, h, a, rot = 0) {
  if (a <= 0 || w <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, w / 2);
  g.addColorStop(0, `rgba(35,31,32,${a})`); g.addColorStop(0.55, `rgba(35,31,32,${a * 0.45})`); g.addColorStop(1, "rgba(35,31,32,0)");
  c.save(); c.translate(x, y); c.rotate(rot * Math.PI / 180); c.scale(1, h / w); c.translate(-x, -y);
  c.fillStyle = g; c.beginPath(); c.arc(x, y, w / 2, 0, 6.2832); c.fill(); c.restore();
}
const WATER = [196, 192, 180, 0.34], BROTH = [146, 90, 44, 0.82];

export async function initKitchen(stage, pour) {
  const [backC, frontC] = stage.querySelectorAll(".v-kitchen"), shadowC = stage.querySelector(".v-shadow");
  const shade = shadowC.getContext("2d");
  const potEl = stage.querySelector(".v-pot"), btnEl = stage.querySelector(".v-pot-btn");
  const gloveEl = stage.querySelector(".v-glove");
  const back = backC.getContext("2d"), front = frontC.getContext("2d");

  const tools = await (await fetch("sprites/glove-tools.json")).json();
  const powderMeta = await (await fetch("sprites/powder/powder.json")).json();
  const [bowlImg, bowlFront, potImg] = await Promise.all(["values/bowl-empty.webp", "values/bowl-front.webp", "values/pot.webp"].map(load));
  const N = {};
  await Promise.all(NOODLES.stages.map(async n => { N[n] = await load(`values/noodles-${n}.webp`); }));
  const blockC = document.createElement("canvas").getContext("2d");   // the noodles, tinted where they're wet
  const P = {};
  await Promise.all(Object.keys(powderMeta).map(async n => { P[n] = await load(`sprites/powder/${n}.webp`); }));

  // alpha masks for "did that land on the pot / the bowl's wall" tests (small copies)
  const maskOf = (img, w) => {
    const h = Math.round(img.height * w / img.width), c = document.createElement("canvas");
    c.width = w; c.height = h; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data;
    return { w, h, at(u, v) { const i = Math.floor(v * h) * w + Math.floor(u * w); return u >= 0 && u < 1 && v >= 0 && v < 1 ? d[i * 4 + 3] : 0; } };
  };
  const wallMask = maskOf(bowlFront, 275);

  // ---------- glove poses ----------
  // Each pose: an image, its size in CSS px, and the point that sits on the pointer.
  const poses = {};
  const addPose = (name, file, w, h, anchor, tip) => {
    const im = document.createElement("img"); im.src = `sprites/${file}.webp`; im.alt = "";
    im.style.width = `${w * GLOVE_PX}px`; im.style.height = `${h * GLOVE_PX}px`;
    gloveEl.append(im);
    poses[name] = { im, w: w * GLOVE_PX, h: h * GLOVE_PX, ax: anchor[0] * GLOVE_PX, ay: anchor[1] * GLOVE_PX,
                    tx: (tip?.[0] ?? anchor[0]) * GLOVE_PX, ty: (tip?.[1] ?? anchor[1]) * GLOVE_PX };
  };
  addPose("open", OPEN.file, OPEN.w, OPEN.h, OPEN.anchor);
  for (const [g, info] of Object.entries(tools.groups))
    for (const [n, p] of Object.entries(info.poses)) addPose(n, `glove-${n}`, info.frame[0], info.frame[1], info.anchor, p.tip);
  const gloveBlur = streak(gloveEl, { strength: 0.5 });
  let shown = null;
  const show = name => { if (shown === name) return; if (shown) poses[shown].im.style.opacity = 0; poses[name].im.style.opacity = 1; shown = name; };

  // ---------- enter and exit ----------
  // enterT runs 0 to 1 as the scene comes in (eased out) and back to 0 as it leaves (eased in);
  // the scene only takes clicks once it's all the way in, and resets once it's all the way out
  let enterT = 0, enterE = 0, enterTo = 0;
  const active = () => enterTo === 1 && enterT > 0.85;

  // ---------- geometry ----------
  let W = 1, H = 1, K = 1, dpr = 1;
  const g = {};                                  // bowl, opening, nozzle, button, pot box in stage px
  function measure() {
    const s = stage.getBoundingClientRect(), r = potEl.getBoundingClientRect();
    if (s.width !== W || s.height !== H) {
      W = s.width; H = s.height; dpr = Math.min(2, devicePixelRatio || 1);
      for (const c of [backC, frontC, shadowC]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    }
    K = H / 810;
    g.pot = { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height };
    g.noz = g.pot.x + g.pot.w * NOZ.x;
    g.btn = { x: g.pot.x + g.pot.w * BTN.x, y: g.pot.y + g.pot.h * BTN.y };
    // the bowl sits on the bottom edge, centered under the nozzle, about bowl-sized next to the pot
    const bw = Math.min(H * 0.44, W * 0.64), sc = bw / BOWL.w, bh = BOWL.h * sc;
    // entering, the bowl slides in from the right edge (and back out that way)
    const dx = (1 - enterE) * (W - (g.noz - bw / 2) + 40);
    g.bowl = { x: g.noz - bw / 2 + dx, y: H * 0.995 - bh, w: bw, h: bh, s: sc };
    g.open = { x: g.noz + dx, y: g.bowl.y + BOWL.cy * sc, rx: BOWL.rx * sc, ry: BOWL.ry * sc };
    g.floor = H - 2;
  }

  // ---------- water ----------
  // level 0..1 of the bowl's depth; the surface is an oval that rises and widens with it
  let level = 0, dissolved = 0, ripples = [], clouds = [], lastRipple = 0;
  function surface(L = level) {
    const k = 0.62 + 0.38 * L, o = g.open;
    return { x: o.x, y: o.y + BOWL.depth * g.bowl.s * (1 - L), rx: o.rx * k, ry: o.ry * k };
  }
  const conc = () => clamp(dissolved / (level * 1.6 + 0.15));
  const brothRGBA = (aMul = 1) => {
    const t = conc(), c = WATER.map((v, i) => lerp(v, BROTH[i], i < 3 ? Math.pow(t, 0.7) : t));
    return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${(c[3] * aMul).toFixed(3)})`;
  };
  const inOpening = (x, y) => ((x - g.open.x) / g.open.rx) ** 2 + ((y - g.open.y) / g.open.ry) ** 2 < 1;
  // where the stream ends: the water (or the noodles, before there's any)
  // the noodles: they soak (soak 0..1 runs through the stages), settle a little and bob once wet,
  // and jolt when the stream hits them
  const bob = { y: 0, v: 0 }; let wet = 0, soak = 0, drips = [];
  const stageAt = () => { const v = soak * (NOODLES.stages.length - 1), i = Math.min(NOODLES.stages.length - 2, Math.floor(v)); return [i, v - i]; };
  const curSize = () => { const [i, t] = stageAt(), a = NOODLES.size[NOODLES.stages[i]], b = NOODLES.size[NOODLES.stages[i + 1]]; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; };
  const blockY = () => g.bowl.y + bob.y;                                     // the bowl's top, shifted by the noodles' motion
  const blockCX = () => g.bowl.x + NOODLES.cx * g.bowl.s;
  const onBlock = x => Math.abs(x - blockCX()) < curSize()[0] / 2 * g.bowl.s * 0.85;
  const topOf = () => NOODLES.bottom - curSize()[1];                          // the top of the noodles, in photo px
  const blockTop = () => blockY() + (topOf() + 40) * g.bowl.s;                // where the stream lands on them
  // where the stream ends: the block's top until the water rises past it, then the water
  const surfaceY = () => Math.min(surface(Math.max(level, 0.05)).y, onBlock(g.noz) ? blockTop() : Infinity);

  // ---------- powder ----------
  let bits = [], sunk = [], dust = [], piles = [], splats = [];
  const POWDER = [176, 64, 22];
  const clumps = ["clump-a", "clump-b", "clump-c"];
  function emit(x, y, n, vx0 = 0, dir = 1) {
    for (let i = 0; i < n; i++) {
      const big = Math.random() < 0.28;
      bits.push({ x: x + rand(-4, 4) * K, y: y + rand(-2, 3) * K, vx: vx0 * 0.25 + dir * rand(-30, 70) * K, vy: rand(-10, 90) * K,
                  big, img: big ? clumps[(Math.random() * 3) | 0] : null, size: big ? rand(7, 13) * K : rand(1.2, 2.6) * K,
                  a: Math.random() * 6.28, va: rand(-6, 6), mass: big ? 1 : 0.12, inBowl: false });
    }
  }
  function puff(x, y, s = 1) {
    for (let i = 0; i < 3; i++)
      dust.push({ x: x + rand(-8, 8) * K, y: y - rand(0, 6) * K, vx: rand(-40, 40) * K, vy: -rand(10, 40) * K,
                  r: rand(6, 12) * K * s, age: 0, life: rand(0.8, 1.4) });
  }
  // spilled powder: piles on the floor that grow and merge; the picture changes as one grows
  const pileW = m => (m < 2.5 ? 26 : m < 9 ? 34 + m * 3 : m < 24 ? 48 + m * 2.2 : 92 + Math.min(70, (m - 24) * 1.4)) * K;
  const pileImg = m => m < 2.5 ? "sprinkle-a" : m < 9 ? "pile-s" : m < 24 ? "pile-m" : "spread";
  function addToPile(x, m) {
    let p = piles.find(p => Math.abs(p.x - x) < pileW(p.mass) * 0.45 + 6 * K);
    if (p) { p.x = (p.x * p.mass + x * m) / (p.mass + m); p.mass += m; }
    else piles.push(p = { x, mass: m, flip: Math.random() < 0.5 });
    // merge piles that now overlap, and keep at most 30 by folding the smallest into its neighbor
    piles.sort((a, b) => a.x - b.x);
    for (let i = 0; i < piles.length - 1; i++) {
      const a = piles[i], b = piles[i + 1];
      if (b.x - a.x < (pileW(a.mass) + pileW(b.mass)) * 0.33) {
        a.x = (a.x * a.mass + b.x * b.mass) / (a.mass + b.mass); a.mass += b.mass; piles.splice(i + 1, 1); i--;
      }
    }
    while (piles.length > 30) {
      let k = 0; piles.forEach((p, i) => { if (p.mass < piles[k].mass) k = i; });
      const s = piles.splice(k, 1)[0], n = piles.reduce((a, b) => Math.abs(b.x - s.x) < Math.abs(a.x - s.x) ? b : a);
      n.mass += s.mass;
    }
  }

  // where powder that fell into the bowl comes to rest: the water, or the top of the dry noodle block
  function landingY(x, surf) {
    const water = surf.y + (Math.random() - 0.5) * surf.ry * 0.6;
    if (!onBlock(x)) return water;
    const t = topOf();
    return Math.min(water, blockY() + rand(t + 8, Math.min(t + curSize()[1] * 0.35, 296)) * g.bowl.s);
  }
  function stepBits(dt) {
    const G = 2300 * K, open = g.open, surf = surface(Math.max(level, 0.12));
    for (const b of bits) {
      b.vy += G * dt; b.vx *= 1 - 0.6 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
      if (!b.inBowl) {
        // into the bowl: once it passes the near rim inside the opening, it's behind the front wall
        if (b.vy > 0 && inOpening(b.x, b.y) && b.y > open.y - open.ry * 0.2) { b.inBowl = true; continue; }
        // the bowl's outer wall or rim: glance off it, outward
        const u = (b.x - g.bowl.x) / g.bowl.w, v = (b.y - g.bowl.y) / g.bowl.h;
        if (wallMask.at(u, v) > 120) {
          b.vx = (b.x < g.bowl.x + g.bowl.w / 2 ? -1 : 1) * rand(60, 140) * K; b.vy *= -0.15;
          b.x += Math.sign(b.vx) * 2;
        }
        // (the pot stands behind the powder's plane, so powder falls past it to the floor)
        // the floor: a little dust, then it joins a pile
        if (b.y >= g.floor) {
          b.dead = true;
          addToPile(b.x, b.mass);
          if (b.big) { puff(b.x, g.floor, 0.8); if (Math.random() < 0.35) splats.push({ x: b.x, age: 0 }); }
        }
      } else if (b.y >= (b.landY ??= landingY(b.x, surf))) {
        // reached the water (or the noodles): sinks and dissolves, or waits on the dry noodles
        b.dead = true;
        if (level > 0.08 && !(onBlock(b.x) && b.landY < surface().y - 2)) {
          dissolved += b.mass * 0.035;               // about two spoonfuls make a full-strength bowl
          if (b.big) { clouds.push({ x: b.x, y: surf.y + rand(-0.4, 0.4) * surf.ry, r: b.size * 1.2, age: 0 });
                       ripples.push({ x: b.x, y: surf.y, age: 0, s: 0.5 }); }
        } else sunk.push({ x: b.x, y: b.y - blockY(), size: b.size, img: b.img, a: b.a, mass: b.mass * 0.035, melt: 0 });
      }
    }
    bits = bits.filter(b => !b.dead && b.x > -40 && b.x < W + 40);
  }

  // ---------- spoon ----------
  // mode: "open" | "point" | "spoon"; a pour plays the tilt frames and drops powder from the tip
  let mode = "open", pressing = false, spoonT = -1, refilled = true, mirrored = false, queued = false;
  const POUR = [["spoon-tilt1", 0.08, 0], ["spoon-tilt2", 0.16, 0.45], ["spoon-tilt3", 0.2, 0.55], ["spoon-done", 0.22, 0], ["spoon-empty", 0.3, 0]];
  const POUR_LEN = POUR.reduce((a, p) => a + p[1], 0);
  function spoonPose(dt, tipAt) {
    if (spoonT < 0) return refilled ? "spoon-full" : "spoon-empty";
    const before = spoonT; spoonT += dt;
    let t0 = 0;
    for (const [name, d, share] of POUR) {
      if (spoonT < t0 + d) {
        // drop this frame's share of the spoonful, spread over the frame
        const part = clamp((spoonT - t0) / d) - clamp((before - t0) / d);
        if (share && part > 0) { const tp = tipAt(name); emit(tp.x, tp.y, Math.round(part * share * 70), vel.vx, mirrored ? -1 : 1); }
        return name;
      }
      t0 += d;
    }
    // a press that came in mid-pour goes again straight away, so no press is ever ignored
    if (queued) { queued = false; spoonT = 0; refilled = false; return "spoon-full"; }
    spoonT = -1; refilled = true; return "spoon-full";
  }

  // ---------- pointer ----------
  const ptr = { x: 0, y: 0, inside: false, fine: matchMedia("(pointer: fine)").matches };
  const vel = { vx: 0, lx: 0 };
  const nearButton = () => Math.hypot(ptr.x - g.btn.x, ptr.y - g.btn.y) < Math.max(70, 120 * K);
  const local = e => { const s = stage.getBoundingClientRect(); return [e.clientX - s.left, e.clientY - s.top]; };

  stage.addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse" || !active()) return;
    [ptr.x, ptr.y] = local(e); ptr.inside = true;
    stage.classList.add("glove-on"); gloveEl.classList.add("on");
    run();
  });
  stage.addEventListener("pointerleave", e => {
    if (e.pointerType !== "mouse") return;
    ptr.inside = false; stage.classList.remove("glove-on"); gloveEl.classList.remove("on");
    if (pressing) { pressing = false; pour?.release(); }
    if (mode !== "point") mode = "open";
  });
  stage.addEventListener("pointerdown", e => {
    if (!active()) return;
    [ptr.x, ptr.y] = local(e);
    if (e.pointerType !== "mouse") {
      // touch on the pot's button: the glove comes in and presses it for as long as it's held
      // (the pour itself is started by js/pour.js)
      if (e.target.closest(".v-pot-btn")) {
        ptr.x = g.btn.x; ptr.y = g.btn.y; ptr.inside = true; gloveEl.classList.add("on");
        mode = "point"; pressing = true; spoonT = -1; touchUntil = Infinity; run();
        return;
      }
      // touch: a touch anywhere in the scene tips a spoonful right there (made easy to find on
      // purpose). If a spoonful is still pouring, the next touch waits for it to finish.
      if (!e.target.closest("a, button")) {
        ptr.inside = true; gloveEl.classList.add("on"); touchUntil = performance.now() + 1400;
        if (mode === "spoon" && spoonT >= 0) { queued = true; touchUntil += POUR_LEN * 1000; }
        else { mode = "spoon"; refilled = true; spoonT = 0; }
        run();
      }
      return;
    }
    if (e.button > 0) return;
    e.preventDefault();                                    // no text selection or image drag from a press-and-hold
    if (mode === "point") { pressing = true; pour?.press(); }
    else if (mode === "spoon") { if (spoonT < 0) { refilled = false; spoonT = 0; } else queued = true; }
    run();
  });
  const lift = () => { if (pressing) { pressing = false; pour?.release(); if (!ptr.fine) touchUntil = performance.now() + 500; run(); } };
  addEventListener("pointerup", lift); addEventListener("pointercancel", lift);
  let touchUntil = 0;

  // ---------- loop ----------
  let raf = 0, last = 0, visible = false, awaySince = 0, steamPuffs = [];
  const run = () => { if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) { if (awaySince && performance.now() - awaySince > 800) reset(); awaySince = 0; run(); }
    else awaySince = performance.now();
  }).observe(stage);
  function reset() { level = dissolved = wet = soak = 0; bob.y = bob.v = 0; drips = []; bits = []; sunk = []; dust = []; piles = []; splats = []; ripples = []; clouds = []; steamPuffs = []; }
  new ResizeObserver(() => { measure(); run(); }).observe(stage);
  stage.addEventListener("pourstart", run);           // the water starts: keep the bowl updating while it fills
  measure();

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (enterT !== enterTo) {
      enterT = enterTo ? Math.min(1, enterT + dt / 1.1) : Math.max(0, enterT - dt / 0.6);
      enterE = enterTo ? 1 - Math.pow(1 - enterT, 4) : enterT * enterT * enterT;
      if (enterT === 0 && !enterTo) reset();
    }
    measure();

    // the stream fills the bowl; where it lands: ripples on water, splashes off the noodles
    const land = pour?.landing;
    if (land) {
      level = Math.min(0.86, level + dt * 0.16);
      const onWater = land.y >= surface().y - 3;
      if (onWater && now - lastRipple > 110) { lastRipple = now; ripples.push({ x: land.x, y: surface().y, age: 0, s: 1 }); }
      // splash: little drops bouncing up and out (a lot off the dry block, a few off the water)
      let n = (onWater ? 10 : 45) * dt;
      for (; n > 0; n--) if (Math.random() < n)
        drips.push({ x: land.x + rand(-3, 3) * K, y: land.y, vx: rand(-120, 120) * K, vy: -rand(onWater ? 40 : 70, onWater ? 120 : 210) * K,
                     r: rand(1, 2.4) * K, floor: land.y + rand(4, 16) * K });
      if (!onWater) { bob.v += (50 + rand(-30, 30)) * K * dt; wet = Math.min(1, wet + dt * 0.6); }
    }
    if (surface().y < blockY() + (NOODLES.bottom - curSize()[1] * 0.5) * g.bowl.s) wet = Math.min(1, wet + dt * 0.3);
    // soaking: the noodles soften while they sit in hot water (faster under the stream)
    soak = Math.min(1, soak + dt * ((level > 0.2 ? 0.09 : 0) + (land && land.y < surface().y - 3 ? 0.05 : 0)));
    // the block settles a few px as it soaks, then floats gently
    const sink = 5 * K * clamp((level - 0.25) * 2.5), float = wet * Math.sin(now / 700) * 1.2 * K * clamp((level - 0.3) * 3);
    bob.v += ((sink + float - bob.y) * 70 - bob.v * 9) * dt; bob.y += bob.v * dt;
    drips = drips.filter(d => { d.vy += 1900 * K * dt; d.x += d.vx * dt; d.y += d.vy * dt; return !(d.vy > 0 && d.y > d.floor); });
    // dry powder on the noodles dissolves once the water reaches it
    // powder sitting on the noodles dissolves where water gets to it: fast under the stream, once the
    // water rises to it, and slowly as the noodles soak through
    const sY = surface().y;
    for (const p of sunk) {
      if (land && Math.abs(p.x - land.x) < 55 * K) p.melt += dt * 2.2;
      if (level > 0.05 && p.y + blockY() >= sY - 3) p.melt += dt * 1.4;
      if (wet > 0.6) p.melt += dt * 0.25;
      if (p.melt >= 1) { dissolved += p.mass; p.gone = true; if (level > 0.05) clouds.push({ x: p.x, y: sY, r: p.size, age: 0 }); }
    }
    sunk = sunk.filter(p => !p.gone);

    // glove: which pose, and where
    if (ptr.inside) {
      // mouse: near the button the glove points at it. Touch: it points only while the button itself
      // is held (set on pointerdown), so a touch anywhere else, even right by the pot, is a spoonful.
      if (ptr.fine && nearButton()) { if (mode !== "point") { mode = "point"; spoonT = -1; refilled = true; } }
      else if (!(mode === "point" && (pressing || !ptr.fine))) mode = "spoon";   // the spoon is the default cursor here
      vel.vx = lerp(vel.vx, (ptr.x - vel.lx) / Math.max(dt, 1e-3), 0.3); vel.lx = ptr.x;
      // left or right hand, like the hero's glove: it faces the middle of the scene, and at the
      // button it faces the button (from whichever side the pointer is on); a small dead zone stops
      // flicker. Holding the spoon it never flips.
      const pivot = mode === "point" ? g.btn.x : W / 2, dz = mode === "point" ? 8 : 30;
      if (ptr.x > pivot + dz) mirrored = true; else if (ptr.x < pivot - dz) mirrored = false;
      if (mode === "point" && !pressing) mirrored = ptr.x > pivot;
      if (mode === "spoon") mirrored = true;     // with the spoon it always faces one way: hand on the right, pouring to the left
      const sx = mirrored ? -1 : 1;
      let ax = ptr.x, ay = ptr.y, pose;
      if (mode === "point") {
        // the fingertip snaps toward the button (a big, forgiving target)
        const m = pressing ? 1 : 0.65;
        ax = lerp(ptr.x, g.btn.x, m); ay = lerp(ptr.y, g.btn.y, m);
        pose = pressing ? "press" : "point";
      } else if (mode === "spoon") {
        const tipAt = n => ({ x: ax + sx * (poses[n].tx - poses["spoon-full"].ax), y: ay - poses["spoon-full"].ay + poses[n].ty });
        pose = spoonPose(dt, tipAt);
      } else pose = "open";
      show(pose);
      const p = poses[pose];
      // every pose in a group shares one anchor, so frames swap in place
      const ref = mode === "point" ? poses.point : mode === "spoon" ? poses["spoon-full"] : p;
      let x = ax - ref.ax, y = ay - ref.ay;
      if (mode === "point" && pressing) { x += sx * (poses.point.tx - poses.press.tx); y += poses.point.ty - poses.press.ty; }   // press: the bent fingertip lands on the button
      // flipped around its anchor, so the point on the pointer stays put
      gloveEl.style.transformOrigin = `${ref.ax}px ${ref.ay}px`;
      gloveEl.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scaleX(${sx})`;
      gloveEl.style.width = `${p.w}px`; gloveEl.style.height = `${p.h}px`;
      gloveBlur.update(x, y, 0, sx);
      if (!ptr.fine && now > touchUntil && spoonT < 0) { ptr.inside = false; gloveEl.classList.remove("on"); mode = "open"; }
    } else gloveBlur.reset();

    stepBits(dt);
    drawBack(dt);
    drawFront(dt, now);

    const busy = enterT !== enterTo || ptr.inside || drips.length || Math.abs(bob.v) > 0.5 || bits.length || dust.length || ripples.length || clouds.length || splats.length || level > 0.02 || land || pour?.pouring;   // pouring: stay awake while the stream falls toward the bowl
    if (busy && visible) raf = requestAnimationFrame(frame);
  }

  function drawBack(dt) {
    const c = back; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const b = g.bowl, s = surface();
    // the pot's shadow (on its own layer under the pot) and the bowl's, straight under them
    const sh = shade; sh.setTransform(dpr, 0, 0, dpr, 0, 0); sh.clearRect(0, 0, W, H);
    const P0 = SHADOW.pot, pot = g.pot, px = pot.x + pot.w * P0.x, py = pot.y + pot.h * 0.995 + P0.y * K;
    oval(sh, px + pot.w * P0.ax, py + P0.ay * K, pot.w * P0.aw, pot.w * P0.aw * P0.ah, P0.a, P0.ar);
    oval(sh, px, py, pot.w * P0.cw, pot.w * P0.cw * P0.ch, P0.c, P0.cr);
    const B0 = SHADOW.bowl, bx0 = b.x + b.w / 2, by0 = b.y + b.h * 0.985 + B0.y * K - b.w * B0.cw * B0.ch / 2 * B0.lift;
    oval(c, bx0, by0, b.w * B0.aw, b.w * B0.aw * B0.ah, B0.a);
    oval(c, bx0, by0, b.w * B0.cw, b.w * B0.cw * B0.ch, B0.c);
    c.drawImage(bowlImg, b.x, b.y, b.w, b.h);
    const water = level > 0.01;
    if (water) {
      c.save();
      c.beginPath(); c.ellipse(g.open.x, g.open.y, g.open.rx, g.open.ry, 0, 0, 6.2832); c.clip();
      c.beginPath(); c.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, 6.2832); c.clip();
      // the surface: tinted by how much powder has dissolved, a little lighter toward the back
      c.fillStyle = brothRGBA(clamp(level * 6));
      c.fillRect(s.x - s.rx, s.y - s.ry, s.rx * 2, s.ry * 2);
      const gr = c.createLinearGradient(0, s.y - s.ry, 0, s.y + s.ry);
      gr.addColorStop(0, "rgba(255,255,255,0.28)"); gr.addColorStop(0.45, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(60,50,40,0.1)");
      c.fillStyle = gr; c.fillRect(s.x - s.rx, s.y - s.ry, s.rx * 2, s.ry * 2);
      // a soft reflected highlight across the back of the surface
      const hl = c.createRadialGradient(s.x - s.rx * 0.25, s.y - s.ry * 0.45, 0, s.x - s.rx * 0.25, s.y - s.ry * 0.45, s.rx * 0.5);
      hl.addColorStop(0, "rgba(255,255,255,0.35)"); hl.addColorStop(1, "rgba(255,255,255,0)");
      c.save(); c.translate(0, s.y); c.scale(1, 0.35); c.translate(0, -s.y);
      c.fillStyle = hl; c.fillRect(s.x - s.rx, s.y - s.ry * 3, s.rx * 2, s.ry * 6); c.restore();
      // powder dissolving: soft clouds that spread into the broth
      clouds = clouds.filter(k => (k.age += dt) < 2.4);
      for (const k of clouds) {
        const r = k.r * (1 + k.age * 3.5), a = 0.5 * (1 - k.age / 2.4);
        const rg = c.createRadialGradient(k.x, k.y, 0, k.x, k.y, r);
        rg.addColorStop(0, `rgba(${BROTH[0]},${BROTH[1]},${BROTH[2]},${a})`); rg.addColorStop(1, `rgba(${BROTH[0]},${BROTH[1]},${BROTH[2]},0)`);
        c.save(); c.translate(k.x, k.y); c.scale(1, s.ry / s.rx); c.translate(-k.x, -k.y);
        c.fillStyle = rg; c.beginPath(); c.arc(k.x, k.y, r, 0, 6.2832); c.fill(); c.restore();
      }
      // ripples from the stream and from sinking clumps
      ripples = ripples.filter(r => (r.age += dt) < 0.9);
      c.lineWidth = Math.max(1, 1.2 * K);
      for (const r of ripples) {
        const k = r.age / 0.9, rr = (6 + k * 70 * r.s) * K;
        c.strokeStyle = `rgba(255,255,255,${(0.45 * (1 - k)).toFixed(3)})`;
        c.beginPath(); c.ellipse(r.x, s.y, rr, rr * s.ry / s.rx, 0, 0, 6.2832); c.stroke();
      }
      c.restore();
      // the waterline on the bowl's inner wall (drawn before the noodles, so it passes behind them)
      c.save();
      c.beginPath(); c.ellipse(g.open.x, g.open.y, g.open.rx, g.open.ry, 0, 0, 6.2832); c.clip();
      c.strokeStyle = "rgba(255,255,255,0.7)"; c.lineWidth = Math.max(1, 1.6 * K);
      c.beginPath(); c.ellipse(s.x, s.y, s.rx, s.ry, 0, Math.PI, 2 * Math.PI); c.stroke();
      c.strokeStyle = "rgba(90,80,70,0.18)"; c.lineWidth = Math.max(1, 1 * K);
      c.beginPath(); c.ellipse(s.x, s.y + 1.5 * K, s.rx, s.ry, 0, Math.PI, 2 * Math.PI); c.stroke();
      c.restore();
    } else ripples = [];

    // the noodles sit in the water: drawn over the surface, so the water pools around them;
    // the soak stages cross-fade, broth color comes in once they've loosened, they darken where
    // wet, and the water tints them below the waterline
    const bw = BOX.w * b.s, bh = BOX.h * b.s, bx = b.x + (NOODLES.cx - BOX.w / 2) * b.s, by = blockY() + (NOODLES.bottom - BOX.h) * b.s;
    const bc = blockC, pw = Math.ceil(bw * dpr), ph = Math.ceil(bh * dpr), u = pw / BOX.w;
    if (bc.canvas.width !== pw || bc.canvas.height !== ph) { bc.canvas.width = pw; bc.canvas.height = ph; }
    bc.globalCompositeOperation = "source-over"; bc.clearRect(0, 0, pw, ph);
    const stamp = (name, alpha) => {
      if (alpha <= 0.002) return;
      const [w, h] = NOODLES.size[name];
      bc.globalAlpha = alpha; bc.drawImage(N[name], (BOX.w - w) / 2 * u, (BOX.h - h) * u, w * u, h * u);
    };
    const [si, st] = stageAt();
    // stages change quickly (a short cross-fade in the middle of each step), so two different
    // tangles of noodles are never seen half-and-half for long
    const sw = clamp((st - 0.42) / 0.16);
    stamp(NOODLES.stages[si], 1); stamp(NOODLES.stages[si + 1], sw * sw * (3 - 2 * sw));
    bc.globalAlpha = 1;
    bc.globalCompositeOperation = "source-atop";
    if (wet > 0) { bc.fillStyle = `rgba(150,110,50,${(0.16 * wet * (1 - soak * 0.6)).toFixed(3)})`; bc.fillRect(0, 0, pw, ph); }
    // soaked noodles pick up the broth's color
    const tint = 0.3 * clamp(conc() * 1.3) * clamp((soak - 0.5) / 0.5);
    if (tint > 0.005) { bc.fillStyle = `rgba(${BROTH[0]},${BROTH[1]},${BROTH[2]},${tint.toFixed(3)})`; bc.fillRect(0, 0, pw, ph); }
    if (water) {
      const wl = (s.y + s.ry * 0.25 - by) * dpr;                 // the waterline across the noodles' near side
      if (wl < ph) {
        // deeper noodles show the water's color more: a soft ramp from the waterline down
        const depth = 40 * K * dpr, a0 = clamp(level * 6);
        const wg = bc.createLinearGradient(0, wl, 0, wl + depth);
        wg.addColorStop(0, brothRGBA(a0 * 0.35)); wg.addColorStop(1, brothRGBA(a0 * 0.95));
        bc.fillStyle = wg; bc.fillRect(0, Math.max(0, wl), pw, ph);
      }
    }
    bc.globalCompositeOperation = "source-over";
    // only the part inside the bowl's opening shows
    c.save();
    c.beginPath(); c.ellipse(g.open.x, g.open.y, g.open.rx * 0.985, g.open.ry * 0.97, 0, 0, 6.2832); c.clip();
    c.drawImage(bc.canvas, bx, by, bw, bh);
    c.restore();
    // powder waiting on the dry noodles (rides along with them, and melts where water reaches it)
    const oy = blockY();
    for (const p of sunk) {
      const m = 1 - p.melt * 0.6, sz = p.size * m;
      c.globalAlpha = 1 - p.melt * 0.85;
      if (p.img) { c.save(); c.translate(p.x, p.y + oy); c.rotate(p.a); c.drawImage(P[p.img], -sz / 2, -sz / 2, sz, sz * 0.8); c.restore(); }
      else { c.fillStyle = `rgb(${POWDER})`; c.fillRect(p.x, p.y + oy, sz, sz); }
    }
    c.globalAlpha = 1;
    // powder falling inside the bowl, behind the front wall
    drawBits(c, bits.filter(x => x.inBowl));
    // splash drops off the noodles and the water
    for (const d of drips) {
      c.fillStyle = "rgba(122,143,154,0.45)"; c.beginPath(); c.ellipse(d.x, d.y, d.r * 1.15, d.r * 1.5, 0, 0, 6.2832); c.fill();
      c.fillStyle = "rgba(255,255,255,0.9)"; c.beginPath(); c.arc(d.x - d.r * 0.25, d.y - d.r * 0.3, d.r * 0.55, 0, 6.2832); c.fill();
    }
  }

  function drawBits(c, list) {
    for (const b of list) {
      if (b.img) {
        const im = P[b.img], w = b.size, h = b.size * im.height / im.width;
        c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.drawImage(im, -w / 2, -h / 2, w, h); c.restore();
      } else { c.fillStyle = `rgba(${POWDER},0.9)`; c.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size, b.size); }
    }
  }

  function drawFront(dt, now) {
    const c = front; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const b = g.bowl;
    c.drawImage(bowlFront, b.x, b.y, b.w, b.h);
    // steam off hot water
    if (level > 0.05 && Math.random() < dt * 9 * Math.min(1, level * 2)) {
      const s = surface();
      steamPuffs.push({ x: s.x + rand(-0.7, 0.7) * s.rx, y: Math.min(s.y, g.open.y + g.open.ry * 0.6), vx: rand(-10, 10) * K, vy: -rand(20, 40) * K,
                        r: rand(10, 18) * K, age: 0, life: rand(2.2, 3.4), seed: Math.random() * 6.28 });
    }
    steamPuffs = steamPuffs.filter(p => (p.age += dt) < p.life);
    for (const p of steamPuffs) {
      p.x += (p.vx + Math.sin(p.age * 1.5 + p.seed) * 10 * K) * dt; p.y += p.vy * dt;
      const k = p.age / p.life, r = p.r * (1 + k * 3), a = 0.28 * Math.sin(Math.PI * Math.min(1, k * 1.15));
      const gr = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      gr.addColorStop(0, `rgba(225,232,234,${a})`); gr.addColorStop(1, "rgba(225,232,234,0)");
      c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y, r, 0, 6.2832); c.fill();
    }
    // spilled piles on the floor, each with a soft shadow under it
    for (const p of piles) {
      const im = P[pileImg(p.mass)], w = pileW(p.mass), h = w * im.height / im.width;
      const PS = SHADOW.pile, sy = g.floor + 2 - h * 0.96 * PS.lift;
      oval(c, p.x, sy, w * PS.w, w * PS.w * PS.h, PS.c);
      c.save(); c.translate(p.x, g.floor + 2); if (p.flip) c.scale(-1, 1);
      c.drawImage(im, -w / 2, -h * 0.96, w, h); c.restore();
    }
    // a quick splash where a clump hits the floor
    splats = splats.filter(s => (s.age += dt) < 0.22);
    for (const s of splats) {
      const im = P.splash, w = 30 * K * (0.7 + s.age * 2), h = w * im.height / im.width;
      c.globalAlpha = 1 - s.age / 0.22; c.drawImage(im, s.x - w / 2, g.floor - h + 2, w, h); c.globalAlpha = 1;
    }
    // dust: soft powder-colored puffs that drift and settle out
    dust = dust.filter(d => (d.age += dt) < d.life);
    for (const d of dust) {
      d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= 1 - 2 * dt; d.vy *= 1 - 2 * dt;
      const k = d.age / d.life, r = d.r * (1 + k * 2.2), a = 0.22 * (1 - k);
      const gr = c.createRadialGradient(d.x, d.y, 0, d.x, d.y, r);
      gr.addColorStop(0, `rgba(214,132,84,${a})`); gr.addColorStop(1, "rgba(214,132,84,0)");
      c.fillStyle = gr; c.beginPath(); c.arc(d.x, d.y, r, 0, 6.2832); c.fill();
    }
    // powder in the air (in front of everything but the copy)
    // powder in the air shadows the floor straight below it
    const A0 = SHADOW.air;
    for (const b of bits) {
      if (b.inBowl || !b.big) continue;
      const hgt = g.floor - b.y, k2 = Math.max(0, 1 - hgt / (A0.fade * K)), w = b.size * A0.s * (1 + A0.grow * hgt / (A0.fade * K));
      oval(c, b.x, g.floor, w, w * 0.3, A0.c * k2);
    }
    drawBits(c, bits.filter(x => !x.inBowl));
  }

  function setIn(on) {
    enterTo = on ? 1 : 0;
    if (!on) {
      // leaving: let go of everything and hide the glove; the reset happens once it's out
      if (pressing) { pressing = false; pour?.release(); }
      ptr.inside = false; gloveEl.classList.remove("on"); stage.classList.remove("glove-on"); mode = "open"; spoonT = -1; refilled = true; queued = false;
    }
    run();
  }
  return { surfaceY, catches: (x, y) => inOpening(x, y) && y > surfaceY() - 4, setIn };
}
