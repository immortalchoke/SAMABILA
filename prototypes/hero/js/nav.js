// Top nav (from the home prototype): the dragon eats as you scroll (its sprite sheet frames advance
// with scroll distance, and run backward when you scroll up), and the phone menu opens and closes.
// Over the hero the bar holds plain white; past it, a difference blend inverts whatever is behind it.
// ---------- phone menu ----------
// Wired first, before anything else on this page can fail: the menu must always open.
const btn = document.getElementById("menuBtn"), panel = document.getElementById("tnPanel"), icon = document.getElementById("menuIcon");
// Stage for the opening motion (css/chrome.css): two color layers behind the panel, all inside
// one clipped box so nothing waiting offscreen can make the page scroll sideways. Each link's text
// goes in a slot it rises out of. Done here so the three pages' menus stay plain markup.
try {
  const stage = document.createElement("div"); stage.className = "tn-stage";
  panel.before(stage);
  stage.append(Object.assign(document.createElement("div"), { className: "tn-layer l1" }),
               Object.assign(document.createElement("div"), { className: "tn-layer l2" }), panel);
  [...panel.querySelectorAll("a")].forEach((a, i) => {
    a.style.setProperty("--i", i);
    a.innerHTML = `<span class="tn-lbl"><span>${a.innerHTML}</span></span>`;
  });
} catch {}
function setMenu(open) {
  panel.classList.toggle("open", open); document.documentElement.classList.toggle("menu-open", open);
  try { tone(); } catch {}
  btn.setAttribute("aria-expanded", open);
  btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  icon.setAttribute("d", open ? "M6 6l12 12M18 6L6 18" : "M4 8h16M4 16h16");
  document.body.style.overflow = open ? "hidden" : "";
}
btn.addEventListener("click", () => setMenu(!panel.classList.contains("open")));
panel.addEventListener("click", e => { if (e.target.closest("a")) setMenu(false); });
// a nav link (bar or menu) also closes the product sheet, so the page it goes to is actually visible
document.addEventListener("click", e => { if (e.target.closest(".tn a, .tn-panel a, .tn-brand, .tn-dragon-link")) dispatchEvent(new Event("closedetail")); }, true);
addEventListener("keydown", e => { if (e.key === "Escape") setMenu(false); });


const FRAMES = 97, COLS = 10, ROWS = 10, PX_PER_FRAME = 7;
const dragon = document.getElementById("tnDragon");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let f = 0, lastY = scrollY, shown = -1;
function draw() {
  const i = ((Math.round(f) % FRAMES) + FRAMES) % FRAMES;
  if (i === shown) return;
  shown = i;
  dragon.style.backgroundPosition = `${(i % COLS) / (COLS - 1) * 100}% ${Math.floor(i / COLS) / (ROWS - 1) * 100}%`;
}
// the bar (wordmark included) stays plain white over the hero, and blends everywhere else
const brand = document.getElementById("tnBrand"), bar = document.querySelector(".tn"), hero = document.getElementById("hero"), menu = document.getElementById("tnPanel");
// Past the hero the bar uses a difference blend, but only where it sits over something on the page
// (a photo, a card, a picture). Over a plain section background it shows its true colors instead:
// the links in ink (or white on a dark background).
const INK = [35, 31, 32];
const items = () => [brand, ...bar.querySelectorAll(".tn-links > li")];
// Which page elements sit under the bar: an IntersectionObserver watches a thin band at the top of the
// screen and keeps the set up to date, so scrolling never has to measure every picture on the page.
const near = new Set(), seen = new WeakSet();
const skip = el => el.closest(".tn, .tn-brand, .tn-dragon-link, .tn-panel, .tn-stage");
let band = null;
function makeBand() {
  band?.disconnect(); near.clear();
  band = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? near.add(e.target) : near.delete(e.target)),
    { rootMargin: `0px 0px ${-(innerHeight - 140)}px 0px` });
  document.querySelectorAll("[data-nav-thing]").forEach(el => band.observe(el));
}
function watch(el) { if (seen.has(el) || skip(el)) return; seen.add(el); el.dataset.navThing = ""; band.observe(el); }
function collect(styles) {                         // pictures always; cards and pills (by their own fill) on a full pass
  document.body.querySelectorAll("img, video, canvas, picture, svg").forEach(watch);
  if (!styles) return;
  const vw = innerWidth;
  document.body.querySelectorAll("*").forEach(el => {
    if (seen.has(el) || skip(el)) return;
    const cs = getComputedStyle(el);
    if (cs.backgroundImage.includes("url(")) return watch(el);
    const bg = cs.backgroundColor.match(/[\d.]+/g);
    if (bg && (bg[3] === undefined || +bg[3] > 0.5) && el.getBoundingClientRect().width < vw * 0.9) watch(el);   // not section backgrounds
  });
}
function overThing(r) {
  const area = r.width * r.height;
  for (const el of near) {
    const b = el.getBoundingClientRect();
    const w = Math.min(r.right, b.right) - Math.max(r.left, b.left), h = Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top);
    if (w > 0 && h > 0 && w * h > area * 0.15 && (el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true)) return true;
  }
  return false;
}
function bgAt(x, y) {                             // the section background color behind a point
  const hit = document.elementsFromPoint(x, y).find(el => !el.closest(".tn, .tn-brand, .tn-dragon-link"));
  for (let el = hit; el; el = el.parentElement) {
    const c = getComputedStyle(el).backgroundColor.match(/[\d.]+/g);
    if (c && (c[3] === undefined || +c[3] > 0.5)) return c.slice(0, 3).map(Number);
  }
  return [255, 255, 255];
}
function tone() {
  // the product detail sheet covers the hero, so the bar blends over it too
  // measured at the bar's middle (the wordmark itself may be enlarged by the intro)
  // plain white over the hero and the intro above it (one shared backdrop)
  const r = bar.getBoundingClientRect(), mid = r.top + r.height / 2, h = hero?.getBoundingClientRect();
  const top = document.getElementById("intro")?.getBoundingClientRect().top ?? h?.top;
  const sheet = document.documentElement.classList.contains("pd-open");
  const overHero = !!h && !sheet && top < mid && h.bottom > mid;
  const blend = !overHero && !menu.classList.contains("open");
  bar.classList.toggle("blend", blend);
  items().forEach(el => {
    if (!blend) { el.classList.remove("blend"); if (el !== brand) el.style.color = ""; return; }
    if (el === brand) { brand.classList.remove("blend"); return; }   // the wordmark never blends: always white with the red outline
    const b = el.getBoundingClientRect(), over = overThing(b);
    if (over) { el.style.color = ""; return; }
    const bg = bgAt(b.left + b.width / 2, b.top + b.height / 2), light = (bg[0] * .3 + bg[1] * .59 + bg[2] * .11) > 128;
    // under the blend a color C shows as |C - background|, so background minus ink shows as ink
    el.style.color = light ? `rgb(${bg.map((v, i) => Math.max(0, v - INK[i])).join(",")})` : "";
  });
}
const safe = fn => (...a) => { try { return fn(...a); } catch (err) { console.warn("nav", err); } };
const toneSafe = safe(tone);
safe(() => { makeBand(); collect(true); })();
addEventListener("load", safe(() => { collect(true); tone(); }));
let mt = 0;                                        // new pictures added later (shop, recipes) join after a short wait
new MutationObserver(() => { clearTimeout(mt); mt = setTimeout(safe(() => { collect(false); tone(); }), 600); }).observe(document.body, { childList: true, subtree: true });
addEventListener("scroll", () => {
  if (!still) f += (scrollY - lastY) / PX_PER_FRAME;
  lastY = scrollY;
  requestAnimationFrame(() => { draw(); toneSafe(); });
}, { passive: true });
addEventListener("resize", safe(() => { makeBand(); tone(); }));
addEventListener("pdtoggle", toneSafe);
draw(); toneSafe();

// ---------- in-page links glide instead of jumping ----------
// A quick eased scroll (about half a second, a little longer for long distances). A wheel, touch or
// key press takes over; reduced motion jumps straight there.
const stillScroll = matchMedia("(prefers-reduced-motion: reduce)").matches;
let glide = 0, gliding = false;
export const isGliding = () => gliding;
export function glideTo(y, onDone) {
  cancelAnimationFrame(glide); gliding = false;
  y = Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight));
  const from = scrollY, dist = y - from;
  if (stillScroll || Math.abs(dist) < 2) { scrollTo(0, y); onDone?.(); return; }
  gliding = true;
  const dur = Math.min(900, 420 + Math.sqrt(Math.abs(dist)) * 4), t0 = performance.now();
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const stop = () => { cancelAnimationFrame(glide); gliding = false; off(); };
  const off = () => ["wheel", "touchstart", "keydown"].forEach(ev => removeEventListener(ev, stop));
  ["wheel", "touchstart", "keydown"].forEach(ev => addEventListener(ev, stop, { passive: true, once: true }));
  const step = now => {
    const t = Math.min(1, (now - t0) / dur);
    scrollTo(0, from + dist * ease(t));
    if (t < 1) glide = requestAnimationFrame(step); else { gliding = false; off(); onDone?.(); }
  };
  glide = requestAnimationFrame(step);
}
export const glideToEl = (el, block = "start") => {
  const r = el.getBoundingClientRect();
  glideTo(scrollY + r.top - (block === "center" ? (innerHeight - r.height) / 2 : 0));
};
document.addEventListener("click", e => {
  if (e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute("href").slice(1), el = id ? document.getElementById(id) : null;
  if (!el && id !== "top" && id !== "") return;
  e.preventDefault();
  if (id === "top" || id === "" || el.id === "top") glideTo(0); else glideToEl(el);
  history.replaceState(null, "", id && id !== "top" ? `#${id}` : location.pathname + location.search);
});
