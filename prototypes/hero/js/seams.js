// Where sections meet. Keeps the joins between sections seamless as you scroll, and settles the
// page onto the hero.
//  - Intro to hero: the intro is the flat flavor color. One vignette, drawn against the screen and
//    clipped to each section, covers both and fades in as the hero scrolls up to fill the screen.
//  - Values to shop: the values scene's vignette, also drawn against the screen and shared with the
//    shop, fades out as the shop scrolls up, so the scene meets the shop's flat white (the same white).
//  - Magnet: when you stop scrolling with the hero most of the way in view (its top within 35% of a
//    screen of the top), the page glides the rest of the way so the hero sits squarely in view.
import { glideTo, isGliding } from "./nav.js?v=261206130330";

const hero = document.getElementById("hero"), intro = document.getElementById("intro");
const stage = document.querySelector(".v-stage"), shop = document.getElementById("shop");
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);

function frame() {
  const vh = innerHeight;
  // the intro and the hero draw one vignette against the screen, at the same strength
  if (hero) { const t = ease(clamp(1 - hero.getBoundingClientRect().top / vh)); hero.style.setProperty("--vt", t); intro?.style.setProperty("--vt", t); }
  // the values scene and the shop share its vignette too, fading out as the shop comes up
  if (stage && shop) { const t = ease(clamp(shop.getBoundingClientRect().top / vh)); stage.style.setProperty("--vig", t); shop.style.setProperty("--vig", t); }
}
addEventListener("scroll", () => requestAnimationFrame(frame), { passive: true });
addEventListener("resize", frame);
frame();

// ---------- magnet ----------
let idle = 0, byUser = false;
const coarse = matchMedia("(pointer: coarse)").matches;
["wheel", "touchmove", "keydown"].forEach(ev => addEventListener(ev, () => { byUser = true; }, { passive: true }));
addEventListener("scroll", () => {
  clearTimeout(idle);
  idle = setTimeout(() => {
    if (!byUser || isGliding() || !hero || coarse) return;   // phones: no magnet (a scripted scroll fights the flick and ate the first taps)
    byUser = false;
    const busy = document.documentElement.classList.contains("pd-open") || document.getElementById("tnPanel")?.classList.contains("open");
    const top = hero.getBoundingClientRect().top;
    if (!busy && Math.abs(top) > 2 && Math.abs(top) < innerHeight * 0.35) glideTo(scrollY + top);
  }, 160);   // after the scroll (and any fling) has come to rest
}, { passive: true });
