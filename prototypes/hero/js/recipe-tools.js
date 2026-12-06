// Recipe tools: scaling amounts to a new number of servings, and drawing a recipe as a shareable image.
import { iconPaths, itemIcon } from "./icons.js?v=261206130826";

// ---------- scaling ----------
// Amounts look like "1 Tbsp", "1¾ cups", "½", "2 cloves" or "" (to taste). The number is scaled and written
// back as a kitchen fraction, and units switch between one and many ("1 cup" / "2 cups").
const FRAC = { "¼": 1 / 4, "½": 1 / 2, "¾": 3 / 4, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 1 / 8, "⅜": 3 / 8, "⅝": 5 / 8, "⅞": 7 / 8 };
const PLURAL = { cup: "cups", block: "blocks", clove: "cloves", handful: "handfuls", sheet: "sheets", inch: "inches" };
const SINGULAR = Object.fromEntries(Object.entries(PLURAL).map(([a, b]) => [b, a]));

function parse(a) {
  const m = a.match(/^(\d+)?\s*([¼½¾⅓⅔⅛⅜⅝⅞])?(?=\s|$)\s*(.*)$/);
  if (!m || (!m[1] && !m[2])) return null;
  return { n: (+m[1] || 0) + (FRAC[m[2]] || 0), rest: m[3] };
}
function fraction(n) {
  if (n >= 10) n = Math.round(n * 2) / 2;          // big amounts: nearest half is plenty
  let whole = Math.floor(n + 1e-9), f = n - whole, best = "", err = f;
  for (const [g, v] of Object.entries(FRAC)) if (Math.abs(f - v) < err - 1e-9) { err = Math.abs(f - v); best = g; }
  if (1 - f < err) { whole += 1; best = ""; }
  return whole ? `${whole}${best}` : best || "0";
}
export function scaleAmount(a, k) {
  const p = parse(a);
  if (!p || k === 1) return a;
  const n = p.n * k, [w, ...more] = p.rest.split(" ");
  const unit = n > 1 && PLURAL[w] ? PLURAL[w] : n <= 1 && SINGULAR[w] ? SINGULAR[w] : w;
  return [fraction(n), [unit, ...more].join(" ")].filter(Boolean).join(" ");
}
export const scaleStep = (s, k) => s.replace(/\{([^}]+)\}/g, (_, a) => scaleAmount(a, k));

// ---------- share image ----------
// Draws the recipe on a canvas (1080px wide, as tall as it needs): the photo band, title, time and
// servings, ingredients with their icons, steps, and the SAMABILA wordmark. Returns a PNG blob.
const INK = "#231f20", PAGE = "#F3EEE6", W = 1080, M = 56, PAD = 64;

const loadImg = src => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = src; });
const svgImg = (inner, attrs) => loadImg("data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${inner}</svg>`));
const lineIcon = name => svgImg(iconPaths(name), `width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`);

function wrap(ctx, text, width) {
  const words = text.split(" "), lines = [];
  let line = "";
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > width && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

export async function recipeImage(r, { serves, color, minutes }) {
  const k = serves / r.serves;
  const family = getComputedStyle(document.body).fontFamily;
  await document.fonts?.ready;
  const font = (w, px) => `${w} ${px}px ${family}`;
  // the art: placeholder dragon (or photo), dark wordmark, ingredient icons
  const [ph, mark] = await Promise.all([
    loadImg(r.photo || "recipes/placeholder.svg").catch(() => null),
    fetch("nav/wordmark.svg").then(x => x.text()).then(t => loadImg("data:image/svg+xml," + encodeURIComponent(t.replace(/#ffffff/gi, INK)))).catch(() => null),
  ]);
  const icons = {};
  await Promise.all([...new Set(r.ingredients.map(([, i]) => itemIcon(i)).filter(Boolean))].map(n => lineIcon(n).then(img => { icons[n] = img; }).catch(() => {})));

  const x0 = M + PAD, inner = W - 2 * (M + PAD), band = 340;
  // lay everything out once to measure, then draw for real
  const layout = (ctx, draw) => {
    let y = M + band + 120;   // first title baseline, with room above it
    const text = (t, x, yy, f, c = INK, spacing = 0) => { if (!draw) return; ctx.font = f; ctx.fillStyle = c; ctx.letterSpacing = `${spacing}px`; ctx.fillText(t, x, yy); ctx.letterSpacing = "0px"; };
    const rule = (yy, h = 4, a = 1) => { if (draw) { ctx.globalAlpha = a; ctx.fillStyle = INK; ctx.fillRect(x0, yy, inner, h); ctx.globalAlpha = 1; } };
    ctx.textBaseline = "alphabetic";
    // title
    ctx.font = font(600, 80);
    for (const l of wrap(ctx, r.title.toUpperCase(), inner)) { y += 0; text(l, x0, y, font(600, 80)); y += 84; }
    // blurb
    ctx.font = font(400, 34); y += 6;
    for (const l of wrap(ctx, r.blurb, inner)) { text(l, x0, y, font(400, 34)); y += 46; }
    y += 10;
    text(`${minutes}   ·   SERVES ${serves}   ·   ${r.type.toUpperCase()}`, x0, y, font(600, 26), INK, 2);
    y += 34; rule(y); y += 66;
    // ingredients
    text("INGREDIENTS", x0, y, font(600, 24), "#7a7576", 3); y += 26;
    const amtW = 210, iconX = x0 + amtW, nameX = iconX + 58, nameW = x0 + inner - nameX;
    for (const [a, i] of r.ingredients) {
      ctx.font = font(600, 28);
      const lines = wrap(ctx, i.toUpperCase(), nameW), h = Math.max(70, 26 + lines.length * 36);
      const mid = y + h / 2;
      text(scaleAmount(a, k).toUpperCase(), x0, mid + 10, font(600, 28), "#6b6667", 1);
      const ic = icons[itemIcon(i)];
      if (draw && ic) ctx.drawImage(ic, iconX, mid - 20, 40, 40);
      lines.forEach((l, j) => text(l, nameX, mid + 10 - (lines.length - 1) * 18 + j * 36, font(600, 28), INK, 1));
      y += h; rule(y - 2, 2, .12);
    }
    y += 64;
    // steps
    text("STEPS", x0, y, font(600, 24), "#7a7576", 3); y += 52;
    r.steps.forEach((s, j) => {
      ctx.font = font(400, 32);
      const lines = wrap(ctx, scaleStep(s, k), inner - 64);
      text(`${j + 1}.`, x0, y, font(600, 32));
      lines.forEach((l, n) => text(l, x0 + 64, y + n * 46, font(400, 32)));
      y += lines.length * 46 + 26;
    });
    // footer: the wordmark and the address
    y += 30; rule(y, 2, .15); y += 52;
    if (draw && mark) ctx.drawImage(mark, x0, y, 240, 240 * mark.height / mark.width);
    text("samabila.com", x0 + inner - (ctx.font = font(600, 28), ctx.measureText("samabila.com").width), y + 30, font(600, 28));
    return y + 36 + 56 + M;
  };

  const probe = document.createElement("canvas").getContext("2d");
  const H = Math.ceil(layout(probe, false));
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = canvas.getContext("2d");
  // page, then the card with its colored photo band
  ctx.fillStyle = PAGE; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(M, M, W - 2 * M, H - 2 * M, 40); ctx.fillStyle = "#fff"; ctx.fill(); ctx.clip();
  ctx.fillStyle = color; ctx.fillRect(M, M, W - 2 * M, band);
  if (ph) {
    if (r.photo) {   // cover the band
      const s = Math.max((W - 2 * M) / ph.width, band / ph.height);
      ctx.drawImage(ph, M + (W - 2 * M - ph.width * s) / 2, M + (band - ph.height * s) / 2, ph.width * s, ph.height * s);
    } else {
      const h = band * .72, w = h * ph.width / ph.height;
      ctx.drawImage(ph, (W - w) / 2, M + (band - h) / 2, w, h);
    }
  }
  ctx.fillStyle = INK; ctx.fillRect(M, M + band - 2, W - 2 * M, 4);
  ctx.restore();
  ctx.beginPath(); ctx.roundRect(M, M, W - 2 * M, H - 2 * M, 40); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  layout(ctx, true);
  return new Promise(ok => canvas.toBlob(ok, "image/png"));
}
