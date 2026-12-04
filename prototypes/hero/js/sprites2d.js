// 2D renderer for the hero's physics objects, using cut-out photos from the ingredient sheets.
// Each whole ingredient has four views; as it tumbles, its "roll" picks the view so it reads as
// turning in 3D. Pieces (from break patterns), debris (seeds, slices, skins) are their own images.
// Every image is drawn as cut, rotated with its body.

import { blurFor } from "./motionblur.js";

function load(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }

// Two layers: floating ingredients (and ones flying off after a flavor switch) draw on the back
// canvas, between the pouches and the bowl. Everything else (held, dropped, broken) draws on the
// front canvas, in front of the bowl.
export async function createSpriteRenderer(canvas, base = "sprites/", backCanvas = null, ingredients = []) {
  let ctx;
  const meta = await (await fetch(`${base}chili.json`)).json();
  const names = [...meta.views.map(v => v.name), meta.split.a, meta.split.b, "chili-shred", ...meta.seeds.map(s => s.name)];
  for (const b of meta.breaks) names.push(b.stem.name, b.tip.name);
  const img = {}, src = {}, ingOf = {};
  for (const n of names) { src[n] = `${base}${n}.webp`; ingOf[n] = "chili"; }
  // Other ingredients: one folder each, cut by tools/cut-ingredient-sheet.py
  const metas = { chili: meta };
  await Promise.all(ingredients.map(async id => {
    const m = metas[id] = await (await fetch(`${base}ingredients/${id}/${id}.json`)).json();
    const all = [...m.views, ...m.debris, ...m.breaks.flatMap(b => b.pieces)];
    for (const x of all) { src[x.name] = `${base}ingredients/${id}/${x.name}.webp`; ingOf[x.name] = id; }
  }));
  await Promise.all(Object.keys(src).map(async n => { img[n] = await load(src[n]); }));

  let W = 1, H = 1, dpr = 1;
  const layers = [canvas, backCanvas].filter(Boolean).map(c => ({ c, ctx: c.getContext("2d") }));
  function resize() {
    const r = canvas.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    for (const l of layers) { l.c.width = Math.round(W * dpr); l.c.height = Math.round(H * dpr); }
  }
  new ResizeObserver(resize).observe(canvas); resize();
  const isBack = b => b.floating || b.flyOff;

  // Size in px of an image drawn for a chili whose whole length is L px.
  // Pieces keep their size relative to the whole chili on the sheet; the lengthwise halves
  // were shot larger, so they're scaled to the whole length.
  function sizeOf(name, L) {
    const im = img[name];
    const k = name.startsWith("chili-split") ? L / im.height : L / metas[ingOf[name]].length;
    return [im.width * k, im.height * k];
  }

  // Physics shape for an image: a capsule along the image's longest side.
  function shapeOf(name, L) {
    const [w, h] = sizeOf(name, L);
    const wide = w > h, long = wide ? w : h, short = wide ? h : w;
    const r = Math.max(3, short * 0.42);
    return { r, hl: Math.max(0, long / 2 - r), axisX: wide };
  }

  // Soft shadow on the floor under each object, fading as it rises.
  function contactShadow(b, floorY) {
    const c = Math.abs(Math.cos(b.a)), s = Math.abs(Math.sin(b.a));
    const ex = c * b.hl + b.r, low = b.y + s * b.hl + b.r;
    const gap = Math.max(0, floorY - low);
    const k = Math.max(0, 1 - gap / 260);
    if (k <= 0) return;
    const rx = ex * (1.05 + gap / 500), ry = Math.max(3, b.r * 0.32 + gap / 30);
    const g = ctx.createRadialGradient(b.x, floorY, 0, b.x, floorY, rx);
    g.addColorStop(0, `rgba(35, 31, 32, ${0.38 * k})`); g.addColorStop(1, "rgba(35, 31, 32, 0)");
    ctx.save(); ctx.translate(0, floorY); ctx.scale(1, ry / rx); ctx.translate(0, -floorY);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, floorY, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }

  // Motion blur: each body's on-screen speed (from its position each frame, so tweened flights
  // count too) sets a short fading trail of copies behind it, as long as the DOM blur would be.
  let lastT = 0;
  function measureSpeed(bodies) {
    const t = performance.now() / 1000, dt = Math.min(0.1, t - lastT); lastT = t;
    const e = 1 - Math.exp(-dt * 25);
    for (const b of bodies) {
      if (b._lx === undefined || !(dt > 0.001)) { b._lx = b.x; b._ly = b.y; b._vx = b._vy = 0; continue; }
      b._vx += ((b.x - b._lx) / dt - b._vx) * e; b._vy += ((b.y - b._ly) / dt - b._vy) * e;
      b._lx = b.x; b._ly = b.y;
    }
  }
  function draw(bodies, floorY) {
    measureSpeed(bodies);
    const front = backCanvas ? bodies.filter(b => !isBack(b)) : bodies;
    if (backCanvas) { ctx = layers[1].ctx; drawLayer(bodies.filter(isBack), null); }
    ctx = layers[0].ctx; drawLayer(front, floorY);
  }
  function drawLayer(bodies, floorY) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (floorY) for (const b of bodies) if (b.kind !== "seed" && !b.floating) contactShadow(b, floorY);
    const rank = b => (b.kind === "seed" || b.kind === "shred" ? 0 : 1) + (b.grabbed ? 2 : 0);
    const order = [...bodies].sort((a, b) => rank(a) - rank(b));
    for (const b of order) {
      let name = b.img;
      if (b.kind === "whole") {
        const views = metas[b.ing].views, turns = (((b.roll || 0) / (Math.PI / 2)) % 4 + 4) % 4;
        name = views[Math.round(turns) % views.length].name;
      }
      const im = img[name]; if (!im) continue;
      const [w, h] = sizeOf(name, b.scale);
      // the body's own turn and squash
      const pose = () => {
        ctx.rotate(b.a + (b.axisX ? 0 : Math.PI / 2));
        if (b.kind === "seed" || b.kind === "shred") ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(b.roll || 0)));   // flips as it spins
        else if (b.ing === "chili") {
          const turns = (((b.roll || 0) / (Math.PI / 2)) % 1 + 1) % 1;
          ctx.scale(1 - Math.min(turns, 1 - turns) * 0.2, 1);                                                      // narrows between views, like a turn
        }
      };
      // motion trail: faint copies behind it along its travel, about 2.5x the blur radius long
      const sp = Math.hypot(b._vx || 0, b._vy || 0), L = blurFor(sp) * 2.5;
      if (L > 1.5) {
        const n = Math.min(5, Math.ceil(L / 4)), ux = b._vx / sp, uy = b._vy / sp;
        for (let i = n; i >= 1; i--) {
          const d = L * i / n;
          ctx.save();
          ctx.globalAlpha = (b.alpha ?? 1) * 0.32 * (1 - i / (n + 1));
          ctx.translate(b.x - ux * d, b.y - uy * d); pose();
          ctx.drawImage(im, -w / 2, -h / 2, w, h);
          ctx.restore();
        }
      }
      ctx.save();
      ctx.globalAlpha = b.alpha ?? 1;
      ctx.translate(b.x, b.y);
      pose();
      if (b.kind !== "seed" && b.kind !== "shred") {
        ctx.shadowColor = "rgba(35, 31, 32, 0.2)";                      // soft key-light shadow, falling down-right
        ctx.shadowBlur = 10 * dpr; ctx.shadowOffsetX = 3 * dpr; ctx.shadowOffsetY = 6 * dpr;
      }
      const hov = b.hov || 0;
      if (hov > 0.01) {
        ctx.scale(1 + 0.08 * hov, 1 + 0.08 * hov);                     // hover: a little bigger...
        ctx.save();                                                       // ...with a soft light glow
        ctx.shadowColor = `rgba(255, 250, 235, ${hov})`;
        ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
        ctx.shadowBlur = 34 * dpr * hov; ctx.drawImage(im, -w / 2, -h / 2, w, h);    // wide halo
        ctx.shadowBlur = 12 * dpr * hov; ctx.drawImage(im, -w / 2, -h / 2, w, h);    // bright rim
        ctx.restore();
      }
      ctx.drawImage(im, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }
  return { draw, meta, metas, sizeOf, shapeOf };
}
