// Top nav (from the home prototype): the dragon eats as you scroll (its sprite sheet frames advance
// with scroll distance, and run backward when you scroll up), and the phone menu opens and closes.
// Over the hero the bar holds plain white; past it, a difference blend inverts whatever is behind it.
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
function tone() {
  // the product detail sheet covers the hero, so the bar blends over it too
  // measured at the bar's middle (the wordmark itself may be enlarged by the intro)
  // plain white over the hero and the intro above it (one shared backdrop); pages without a hero always blend
  const r = bar.getBoundingClientRect(), mid = r.top + r.height / 2, h = hero?.getBoundingClientRect();
  const top = document.getElementById("intro")?.getBoundingClientRect().top ?? h?.top;
  const sheet = document.documentElement.classList.contains("pd-open");
  const overHero = !!h && !sheet && top < mid && h.bottom > mid;
  const blend = !overHero && !menu.classList.contains("open");
  brand.classList.toggle("blend", blend); bar.classList.toggle("blend", blend);
}
addEventListener("scroll", () => {
  if (!still) f += (scrollY - lastY) / PX_PER_FRAME;
  lastY = scrollY;
  requestAnimationFrame(() => { draw(); tone(); });
}, { passive: true });
addEventListener("resize", tone);
addEventListener("pdtoggle", tone);
draw(); tone();

// phone menu
const btn = document.getElementById("menuBtn"), panel = document.getElementById("tnPanel"), icon = document.getElementById("menuIcon");
function setMenu(open) {
  panel.classList.toggle("open", open); document.documentElement.classList.toggle("menu-open", open); tone();
  btn.setAttribute("aria-expanded", open);
  btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  icon.setAttribute("d", open ? "M6 6l12 12M18 6L6 18" : "M4 8h16M4 16h16");
  document.body.style.overflow = open ? "hidden" : "";
}
btn.addEventListener("click", () => setMenu(!panel.classList.contains("open")));
panel.addEventListener("click", e => { if (e.target.closest("a")) setMenu(false); });
addEventListener("keydown", e => { if (e.key === "Escape") setMenu(false); });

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
