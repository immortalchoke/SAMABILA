// 2D renderer for the hero's physics objects, using cut-out photos.
// A chili has three views (left, front, right); as it tumbles, the "roll" picks the view,
// so it reads as turning in 3D. Broken chilis use pre-torn tip and stem pieces.
// Sprites are drawn with the tip pointing along the body's +x axis.

const VIEWS = ["front", "right", "front", "left"];       // one turn around the long axis

function load(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }

export async function createSpriteRenderer(canvas, base = "sprites/") {
  const ctx = canvas.getContext("2d");
  const img = {};
  const names = [];
  for (const v of ["left", "front", "right"]) names.push(`chili-${v}`, `chili-${v}-tip`, `chili-${v}-stem`);
  names.push("seed");
  await Promise.all(names.map(async n => { img[n] = await load(`${base}${n}.webp`); }));
  const full = img["chili-front"];
  const aspect = full.width / full.height;               // width / length of a whole chili

  let W = 1, H = 1, dpr = 1;
  function resize() {
    const r = canvas.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  new ResizeObserver(resize).observe(canvas); resize();

  function view(b) {
    const turns = ((b.roll || 0) / (Math.PI / 2)) % 4;
    const k = (Math.floor(turns + 4.5)) % 4;               // nearest view
    const near = Math.abs(turns - Math.round(turns));     // 0 at a view, 0.5 between views
    return { v: VIEWS[k], squash: 1 - near * 0.18 };      // narrow a little between views, like a turn
  }

  function draw(bodies) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // pieces and seeds behind, whole chilis on top, grabbed one last
    const order = [...bodies].sort((a, b) => (a.kind === "seed" ? -1 : 0) - (b.kind === "seed" ? -1 : 0) || (a.grabbed ? 1 : 0) - (b.grabbed ? 1 : 0));
    for (const b of order) {
      ctx.save();
      ctx.globalAlpha = b.alpha ?? 1;
      ctx.translate(b.x, b.y);
      ctx.rotate(b.a + Math.PI / 2);                      // image "up" (the tip) points along +x
      if (b.mesh === "seed") {
        const s = b.r * 2.4;
        ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(b.roll || 0)));     // flips as it spins
        ctx.drawImage(img.seed, -s / 2, -s / 2, s, s);
        ctx.restore(); continue;
      }
      const { v, squash } = view(b);
      ctx.shadowColor = "rgba(35, 31, 32, 0.28)";        // shadows ignore the rotation: always fall downward
      ctx.shadowBlur = 18 * dpr; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 10 * dpr;
      const L = b.scale;                                  // length of a whole chili in px
      let im = img[`chili-${v}`], h = L;
      if (b.mesh === "half1") { im = img[`chili-${v}-stem`]; h = L * im.height / full.height; }
      if (b.mesh === "half2") { im = img[`chili-${v}-tip`]; h = L * im.height / full.height; }
      const w = h * im.width / im.height;
      ctx.scale(squash, 1);
      ctx.drawImage(im, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }
  return { draw, aspect };
}
