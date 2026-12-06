// 2D renderer for the hero's physics objects, using cut-out photos from the ingredient sheets.
// Each whole ingredient has four views; as it tumbles, its "roll" picks the view so it reads as
// turning in 3D. Pieces (from break patterns), debris (seeds, slices, skins) are their own images.
// Every image is drawn as cut, rotated with its body.

import { blurFor } from "./motionblur.js?v=261206105157";

function load(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }

// Two layers: floating ingredients (and ones flying off after a flavor switch) draw on the back
// canvas, between the pouches and the bowl. Everything else (held, dropped, broken) draws on the
// front canvas, in front of the bowl.
export async function createSpriteRenderer(canvas, base = "sprites/", backCanvas = null, ingredients = [], first = ["chili"]) {
  let ctx;
  const meta = await (await fetch(`${base}chili.json`)).json();
  const names = [...meta.views.map(v => v.name), meta.split.a, meta.split.b, "chili-shred", ...meta.seeds.map(s => s.name)];
  for (const b of meta.breaks) names.push(b.stem.name, b.tip.name);
  const img = {}, src = {}, ingOf = {};
  for (const n of names) { src[n] = `${base}${n}.webp`; ingOf[n] = "chili"; }
  // Other ingredients: one folder each, cut by tools/cut-ingredient-sheet.py
  const metas = { chili: meta };
  const loadMeta = async id => {
    const m = await (await fetch(`${base}ingredients/${id}/${id}.json`)).json();
    const all = [...m.views, ...m.debris, ...m.breaks.flatMap(b => b.pieces)];
    for (const x of all) { src[x.name] = `${base}ingredients/${id}/${x.name}.webp`; ingOf[x.name] = id; }
    for (const [n, [, , w, h]] of Object.entries(m.atlas || {})) dims[n] = [w, h];
    metas[id] = m;
  };
  const dims = {};
  for (const [n, [, , w, h]] of Object.entries(meta.atlas || {})) dims[n] = [w, h];
  // only the opening flavor's descriptions are waited for; the others follow in the background
  await Promise.all(ingredients.filter(id => first.includes(id)).map(loadMeta));
  // each ingredient's pieces come packed in one sheet (tools/pack-sprites.py); cut them back out
  // as separate bitmaps, so the drawing code below doesn't change. Loose files are the fallback.
  const sheetOf = id => id === "chili" ? `${base}chili-atlas.webp` : `${base}ingredients/${id}/${id}-atlas.webp`;
  // Only the opening flavor's ingredients are waited for; the rest load right after, in the background.
  // (Before, the hero waited for all nine sheets, about 1.8 MB, before showing anything.) Sizes come
  // from the sheet layout, so shapes are right even for pieces whose picture hasn't arrived yet;
  // a piece is simply not drawn until its picture is in.
  const loadSheet = async id => {
    const m = metas[id];
    if (!m.atlas) return Promise.all(Object.keys(src).filter(n => ingOf[n] === id && !img[n]).map(async n => { img[n] = await load(src[n]); }));
    // decode the sheet once, then cut pieces from the decoded copy (cutting from the <img> decoded
    // the whole sheet again for every piece: about a second on a phone)
    const sheet = await createImageBitmap(await load(sheetOf(id)));
    await Promise.all(Object.entries(m.atlas).map(async ([n, [x, y, w, h]]) => { img[n] = await createImageBitmap(sheet, x, y, w, h); }));
  };
  await Promise.all(Object.keys(metas).map(loadSheet));
  const rest = ingredients.filter(id => !first.includes(id));
  const ready = {};                                   // id -> promise, for flavors still loading
  let chain = Promise.resolve();
  for (const id of rest) ready[id] = chain = chain.then(() => loadMeta(id)).then(() => loadSheet(id)).catch(() => {});   // one after another, so they don't crowd the page's other downloads

  let W = 1, H = 1, dpr = 1;
  // phones: fewer pixels and no soft drop shadows (a blurred shadow per ingredient, every frame, is the
  // slowest thing a phone can be asked to draw here)
  const coarse = matchMedia("(pointer: coarse)").matches;
  const layers = [canvas, backCanvas].filter(Boolean).map(c => ({ c, ctx: c.getContext("2d") }));
  function resize() {
    const r = canvas.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2);
    W = r.width; H = r.height;
    for (const l of layers) { l.c.width = Math.round(W * dpr); l.c.height = Math.round(H * dpr); }
  }
  new ResizeObserver(resize).observe(canvas); resize();
  const isBack = b => b.floating || b.flyOff;

  // Size in px of an image drawn for a chili whose whole length is L px.
  // Pieces keep their size relative to the whole chili on the sheet; the lengthwise halves
  // were shot larger, so they're scaled to the whole length.
  function sizeOf(name, L) {
    const [iw, ih] = img[name] ? [img[name].width, img[name].height] : dims[name];
    const k = name.startsWith("chili-split") ? L / ih : L / metas[ingOf[name]].length;
    return [iw * k, ih * k];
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

  let scratch = null;
  function scratchFor(S) {
    const px = Math.ceil(S * dpr);
    if (!scratch) scratch = document.createElement("canvas").getContext("2d");
    if (scratch.canvas.width < px || scratch.canvas.height < px) { scratch.canvas.width = scratch.canvas.height = Math.max(px, 256); }
    return scratch;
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
        if (!metas[b.ing]) continue;                                    // its flavor's pictures are still on the way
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
      // motion blur: a fast body is drawn several times along its path into a scratch canvas,
      // averaged (each copy at 1/(k+1) over the ones before), then placed as one smeared image
      const sp = Math.hypot(b._vx || 0, b._vy || 0), L = coarse ? 0 : blurFor(sp) * 2.5;   // no motion smear on phones
      if (L > 1.5) {
        const ux = b._vx / sp, uy = b._vy / sp, n = Math.min(9, Math.ceil(L / 3) + 2);
        const S = Math.ceil(Math.hypot(w, h) * 1.1 + L + 6), sc = scratchFor(S);
        sc.setTransform(1, 0, 0, 1, 0, 0); sc.clearRect(0, 0, sc.canvas.width, sc.canvas.height);
        for (let k = 0; k < n; k++) {
          const t = (k / (n - 1) - 0.5) * L;
          sc.globalAlpha = 1 / (k + 1);
          sc.setTransform(dpr, 0, 0, dpr, (S / 2 + ux * t) * dpr, (S / 2 + uy * t) * dpr);
          const c = ctx; ctx = sc; pose(); ctx = c;
          sc.drawImage(im, -w / 2, -h / 2, w, h);
        }
        ctx.save();
        ctx.globalAlpha = b.alpha ?? 1;
        if (!coarse && b.kind !== "seed" && b.kind !== "shred") {
          ctx.shadowColor = "rgba(35, 31, 32, 0.2)"; ctx.shadowBlur = 10 * dpr; ctx.shadowOffsetX = 3 * dpr; ctx.shadowOffsetY = 6 * dpr;
        }
        ctx.drawImage(sc.canvas, 0, 0, S * dpr, S * dpr, b.x - S / 2, b.y - S / 2, S, S);
        ctx.restore();
        continue;
      }
      ctx.save();
      ctx.globalAlpha = b.alpha ?? 1;
      ctx.translate(b.x, b.y);
      pose();
      if (!coarse && b.kind !== "seed" && b.kind !== "shred") {
        ctx.shadowColor = "rgba(35, 31, 32, 0.2)";                      // soft key-light shadow, falling down-right
        ctx.shadowBlur = 10 * dpr; ctx.shadowOffsetX = 3 * dpr; ctx.shadowOffsetY = 6 * dpr;
      }
      const grow = b.hov || 0, hov = Math.max(grow, b.hint || 0);    // hint: the first-time pulse (glow only)
      if (hov > 0.01) {
        ctx.scale(1 + 0.08 * grow, 1 + 0.08 * grow);                   // hover: a little bigger...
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
  return { draw, meta, metas, sizeOf, shapeOf, ready };
}
