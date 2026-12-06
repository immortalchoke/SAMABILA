// "SAMABILA is" value props, beside the air pot. The SAMABILA wordmark arcs over a big icon;
// the icon, title ("is vegan") and text spin under it like a slot-machine reel.
//
// Scroll drives it: the section is tall and its stage sticks while you scroll through. Each prop
// holds for a stretch of scroll and then the reel turns to the next (eased, with a small
// overshoot), so it never rests between two props. Motion blur comes from the reel's speed; the
// text trails the icon a little.
// Enter and exit: as the section comes into view the pot slides in from the left, the bowl from
// the right, the icon spins into place and the wordmark and text settle in. Scrolling past it
// (either way) plays that in reverse, and the bowl and spilled powder reset.
// The look of the reel came from the value reel bench.
// (The earlier scroll-driven version with the heart dragon intro is shelved in values-dragon.js.)

import { initPour } from "./pour.js?v=261205165327";
import { initKitchen } from "./kitchen.js?v=261205165327";

// Copy is a draft for the owner to approve. Each title follows the SAMABILA wordmark.
export const VALUES = [
  { id: "gluten-free", title: "is gluten free", icon: "gluten-free",
    text: "Made without wheat or other gluten ingredients, so more people can share the bowl." },
  { id: "authentic", title: "is authentic", icon: "authentic-flavor",
    text: "The bold, savory taste of Korean ramyeon (ramen), right from the scoop." },
  { id: "vegan", title: "is vegan", icon: "vegan",
    text: "No meat, fish, egg or dairy, in every flavor. Even the beef and chicken ones." },
  { id: "fast", title: "is quick", icon: "boiling-water",
    text: "Boil water, add your noodles and a scoop, and dinner's on." },
  { id: "easy", title: "is easy", icon: "scoop-powder",
    text: "Season to taste: use a little or a lot, for one bowl or a whole pot." },
  { id: "owned", title: "is woman-owned", icon: "asian-owned",
    text: "An Asian American, woman-owned company, making the seasoning she grew up loving." },
];

// reel settings (from the bench)
const R = {
  mblur: 1.31, maxBlur: 14,                 // vertical motion blur from speed, and its cap (px)
  dblur: 14.8, fade: 0.62,                  // blur and fade-out distance away from center (spots)
  pitch: 1.08,                              // spacing in window heights
  hold: 0.55,                               // share of each step's scroll where the prop just holds
};
// scroll, in screen heights: a hold before the first prop turns, one step per prop, a hold after
// the last (these add up to the section's CSS height: 100svh + 0.35 + 5 x 0.55 + 0.35)
const LEAD = 0.35, STEP = 0.55, TAIL = 0.35;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smoother = t => t * t * t * (t * (t * 6 - 15) + 10);

export function initValues(root) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const N = VALUES.length;
  const stage = root.querySelector(".v-stage"), reel = root.querySelector(".v-reel");
  const iconLayer = reel.querySelector(".icons"), textLayer = reel.querySelector(".texts");

  // each layer's cells sit in an inner wrapper that carries the layer's motion blur, so the
  // layer itself is free for the enter and exit animation
  const wrap = (layer, id) => { const d = document.createElement("div"); d.style.cssText = `position:absolute;inset:0;filter:url(#${id})`; layer.append(d); return d; };
  const iconsIn = wrap(iconLayer, "v-mb-icon"), textsIn = wrap(textLayer, "v-mb-text");
  iconsIn.innerHTML = VALUES.map(v => `<div class="v-cell icon"><img src="values/${v.icon}.svg" alt=""></div>`).join("");
  textsIn.innerHTML = VALUES.map(v => `<div class="v-cell text"><h3>${v.title}</h3><p>${v.text}</p></div>`).join("");
  const icons = [...iconsIn.children], texts = [...textsIn.children];
  const blurI = root.querySelector("#v-mb-icon feGaussianBlur"), blurT = root.querySelector("#v-mb-text feGaussianBlur");

  // easter egg: hold the pot's button to pour into the bowl, and spoon powder in (or everywhere)
  let kitchen = null;
  const pour = initPour(stage, { surface: () => kitchen?.surfaceY(), catches: (x, y) => kitchen?.catches(x, y) });
  // its ~200 sprite pictures load only when the section is about a screen away, not with the page
  new IntersectionObserver(([e], obs) => {
    if (!e.isIntersecting) return; obs.disconnect();
    initKitchen(stage, pour).then(k => { kitchen = k; k.setIn(isIn); }).catch(err => console.warn("kitchen", err));
  }, { rootMargin: "100% 0px" }).observe(stage);

  // ---------- scroll ----------
  // target: where the reel should be for this scroll position, with a hold at every prop;
  // p (icon) and pt (text) follow it on springs, a little underdamped for a soft overshoot
  let target = 0, isIn = false, raf = 0, last = 0;
  const icon = { p: 0, v: 0, m: { v: 0, last: 0 } }, text = { p: 0, v: 0, m: { v: 0, last: 0 } };
  function read() {
    const r = root.getBoundingClientRect(), H = innerHeight;
    const raw = clamp((-r.top - LEAD * H) / (STEP * H), 0, N - 1);
    const i = Math.min(N - 2, Math.floor(raw)), f = raw - i;
    target = i + smoother(clamp((f - R.hold / 2) / (1 - R.hold)));
    // in view: from when the section is half on screen until its stage starts to scroll away
    const nowIn = r.top < H * 0.5 && r.bottom > H * 0.5;
    if (nowIn !== isIn) { isIn = nowIn; stage.classList.toggle("in", isIn); kitchen?.setIn(isIn); }
    if (still) { icon.p = text.p = Math.round(target); }
  }
  // Magnet: when scrolling stops partway through a turn, the page glides to the nearest prop, so
  // the reel never rests on a blur. It waits for the scroll (and any momentum) to settle first.
  let settleTimer = 0, snapping = false;
  function settle() {
    const r = root.getBoundingClientRect(), H = innerHeight;
    const raw = (-r.top - LEAD * H) / (STEP * H);
    if (raw <= 0 || raw >= N - 1 || still) return;                  // holding at either end: nothing to do
    const k = Math.round(raw), f = raw - Math.floor(raw);
    if (Math.abs(raw - k) < R.hold / 2 - 0.02) return;              // already in a prop's hold
    const y = scrollY + r.top + (LEAD + k * STEP) * H;
    snapping = true; scrollTo({ top: y, behavior: "smooth" });
  }
  addEventListener("scroll", () => {
    read(); tick();
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => { if (snapping) { snapping = false; return; } settle(); }, 160);
  }, { passive: true });
  addEventListener("wheel", () => { snapping = false; }, { passive: true });
  addEventListener("touchstart", () => { snapping = false; }, { passive: true });
  addEventListener("resize", () => { read(); tick(); });

  function place(cells, pos, meter, blurEl, now, pitch, moving) {
    const dt = Math.max(1 / 240, now - (meter.last || now)), v = meter.last ? (pos - meter.v) / dt : 0;
    meter.v = pos; meter.last = moving ? now : 0;
    const b = moving && !still ? Math.min(R.maxBlur, Math.abs(v) * pitch * R.mblur / 100) : 0;
    blurEl.setAttribute("stdDeviation", `0 ${b.toFixed(2)}`);
    cells.forEach((c, i) => {
      const o = i - pos, a = Math.abs(o);
      c.style.transform = `translateY(${(o * pitch).toFixed(2)}px)`;
      c.style.opacity = (1 - smooth(R.fade * 0.15, R.fade, a)).toFixed(3);
      c.style.filter = a > 0.001 ? `blur(${(Math.min(a, 1.5) * R.dblur).toFixed(2)}px)` : "none";
      c.style.visibility = a > R.fade + 0.05 ? "hidden" : "visible";
      c.setAttribute("aria-hidden", a < 0.5 ? "false" : "true");
    });
  }
  const spring = (s, k, c, dt) => { s.v += ((target - s.p) * k - s.v * c) * dt; s.p += s.v * dt; };

  function tick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(update); } }
  function update(nowMs) {
    raf = 0;
    const dt = Math.min(0.05, (nowMs - last) / 1000); last = nowMs;
    const now = nowMs / 1000;
    if (!still) {
      // a few small steps keep the springs steady at low frame rates
      for (let i = 0; i < 4; i++) { spring(icon, 170, 21, dt / 4); spring(text, 120, 18, dt / 4); }
    }
    const moving = Math.abs(target - icon.p) > 0.0005 || Math.abs(icon.v) > 0.002 || Math.abs(target - text.p) > 0.0005 || Math.abs(text.v) > 0.002;
    if (!moving) { icon.p = text.p = target; icon.v = text.v = 0; }
    const pitch = R.pitch * reel.clientHeight;
    place(icons, icon.p, icon.m, blurI, now, pitch, moving);
    place(texts, text.p, text.m, blurT, now, pitch, moving);
    if (moving) tick();
  }
  read(); icon.p = text.p = target; tick();
}
