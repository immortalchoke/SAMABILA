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
  const r = brand.getBoundingClientRect(), overHero = hero.getBoundingClientRect().bottom > r.top + r.height / 2;
  const blend = !overHero && !menu.classList.contains("open");
  brand.classList.toggle("blend", blend); bar.classList.toggle("blend", blend);
}
addEventListener("scroll", () => {
  if (!still) f += (scrollY - lastY) / PX_PER_FRAME;
  lastY = scrollY;
  requestAnimationFrame(() => { draw(); tone(); });
}, { passive: true });
addEventListener("resize", tone);
draw(); tone();

// phone menu
const btn = document.getElementById("menuBtn"), panel = document.getElementById("tnPanel"), icon = document.getElementById("menuIcon");
function setMenu(open) {
  panel.classList.toggle("open", open); tone();
  btn.setAttribute("aria-expanded", open);
  btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  icon.setAttribute("d", open ? "M6 6l12 12M18 6L6 18" : "M4 8h16M4 16h16");
  document.body.style.overflow = open ? "hidden" : "";
}
btn.addEventListener("click", () => setMenu(!panel.classList.contains("open")));
panel.addEventListener("click", e => { if (e.target.closest("a")) setMenu(false); });
addEventListener("keydown", e => { if (e.key === "Escape") setMenu(false); });
