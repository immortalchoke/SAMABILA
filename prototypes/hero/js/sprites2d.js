// 2D renderer for the hero's physics objects, using cut-out photos from the ingredient sheets.
// A chili has four views around its long axis; as it tumbles, its "roll" picks the view so it
// reads as turning in 3D. Pieces (from break patterns), seeds and shreds are their own images.
// Every image is drawn tip-up, rotated so the tip points along the body's +x axis.

function load(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }

export async function createSpriteRenderer(canvas, base = "sprites/") {
  const ctx = canvas.getContext("2d");
  const meta = await (await fetch(`${base}chili.json`)).json();
  const names = [...meta.views.map(v => v.name), meta.split.a, meta.split.b, "chili-shred", ...meta.seeds.map(s => s.name)];
  for (const b of meta.breaks) names.push(b.stem.name, b.tip.name);
  const img = {};
  await Promise.all(names.map(async n => { img[n] = await load(`${base}${n}.webp`); }));

  let W = 1, H = 1, dpr = 1;
  function resize() {
    const r = canvas.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  new ResizeObserver(resize).observe(canvas); resize();

  // Size in px of an image drawn for a chili whose whole length is L px.
  // Pieces keep their size relative to the whole chili on the sheet; the lengthwise halves
  // were shot larger, so they're scaled to the whole length.
  function sizeOf(name, L) {
    const im = img[name];
    const k = name.startsWith("chili-split") ? L / im.height : L / meta.length;
    return [im.width * k, im.height * k];
  }

  function draw(bodies) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const rank = b => (b.kind === "seed" || b.kind === "shred" ? 0 : 1) + (b.grabbed ? 2 : 0);
    const order = [...bodies].sort((a, b) => rank(a) - rank(b));
    for (const b of order) {
      let name = b.img;
      if (b.kind === "chili") {
        const turns = (((b.roll || 0) / (Math.PI / 2)) % 4 + 4) % 4;
        name = meta.views[Math.round(turns) % 4].name;
      }
      const im = img[name]; if (!im) continue;
      const [w, h] = sizeOf(name, b.scale);
      ctx.save();
      ctx.globalAlpha = b.alpha ?? 1;
      ctx.translate(b.x, b.y);
      ctx.rotate(b.a + Math.PI / 2);
      if (b.kind === "seed" || b.kind === "shred") {
        ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(b.roll || 0)));   // flips as it spins
      } else {
        const turns = (((b.roll || 0) / (Math.PI / 2)) % 1 + 1) % 1;
        if (b.kind === "chili") ctx.scale(1 - Math.min(turns, 1 - turns) * 0.2, 1);   // narrows between views, like a turn
        ctx.shadowColor = "rgba(35, 31, 32, 0.28)";                     // shadows ignore rotation: always fall downward
        ctx.shadowBlur = 16 * dpr; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 10 * dpr;
      }
      ctx.drawImage(im, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }
  return { draw, meta, sizeOf };
}
