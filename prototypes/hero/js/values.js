// "SAMABILA is" value props: a click-through section beside the air pot.
//
// One screen tall, no scroll tricks. A row of small icons sits at the top, centered on the
// window; the selected prop sits at center stage below it (big icon, then title and text).
// Click a small icon (or use the arrow keys in the row) and the current prop shrinks and rolls
// up into its spot in the row while the chosen one grows and rolls out of its spot.
// The first time the section comes into view, the row's icons roll in from the right.
// (The earlier scroll-driven version with the heart dragon intro is shelved in values-dragon.js.)

import { initPour } from "./pour.js";

// Copy is a draft for the owner to approve. "short" labels the small icon in the row.
export const VALUES = [
  { id: "gluten-free", title: "Gluten free", short: "Gluten free", icon: "gluten-free",
    text: "Made without wheat or other gluten ingredients, so more people can share the bowl." },
  { id: "authentic", title: "Authentic Korean flavor", short: "Authentic", icon: "authentic-flavor",
    text: "The bold, savory taste of Korean ramyeon (ramen), right from the scoop." },
  { id: "vegan", title: "Vegan", short: "Vegan", icon: "vegan",
    text: "No meat, fish, egg or dairy, in every flavor. Even the beef and chicken ones." },
  { id: "fast", title: "Ready in minutes", short: "Quick", icon: "boiling-water",
    text: "Boil water, add your noodles and a scoop, and dinner's on." },
  { id: "easy", title: "Scoop, stir, slurp", short: "Easy", icon: "scoop-powder",
    text: "Season to taste: use a little or a lot, for one bowl or a whole pot." },
  { id: "owned", title: "Asian American, woman-owned", short: "Woman-owned", icon: "asian-owned",
    text: "SAMABILA is an Asian American, woman-owned company." },
];

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;          // in-out cubic
const glide = t => t < .5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2;          // in-out quintic
const lerp = (a, b, t) => a + (b - a) * t;

export function initValues(root) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const N = VALUES.length;
  const stage = root.querySelector(".v-stage");
  const row = root.querySelector(".v-row"), center = root.querySelector(".v-center");

  row.innerHTML = VALUES.map((v, i) => `
    <button class="v-slot" type="button" data-i="${i}" aria-label="${v.title}" aria-controls="v-prop-${i}">
      <img src="values/${v.icon}.svg" alt=""><span>${v.short}</span>
    </button>`).join("");
  center.innerHTML = VALUES.map((v, i) => `
    <div class="v-prop" id="v-prop-${i}" data-i="${i}">
      <img class="v-big" src="values/${v.icon}.svg" alt="">
      <div class="v-text"><h3>${v.title}</h3><p>${v.text}</p></div>
    </div>`).join("");
  initPour(stage);                                      // easter egg: hold the pot's button to pour
  const slots = [...row.querySelectorAll(".v-slot")];
  const props = [...center.querySelectorAll(".v-prop")];
  const bigs = props.map(p => p.querySelector(".v-big")), texts = props.map(p => p.querySelector(".v-text"));

  const DUR = still ? 0 : 0.95;                         // seconds per change
  const ROW_IN = still ? 0 : 1.4;                       // seconds for the row to roll in
  let k = 0, c = 0, tween = null, raf = 0, geo = null;
  let rowT0 = null, rowIn = still ? 1 : 0;              // 0..1: the row's roll-in

  function go(to) {
    to = clamp(to, 0, N - 1);
    if (to === k && !tween) return;
    tween = { from: c, to, t0: performance.now(), g: 0 };
    k = to;
    tick();
  }
  slots.forEach((sl, i) => sl.addEventListener("click", () => go(i)));
  // arrow keys move through the row (focus follows the selection)
  row.addEventListener("keydown", e => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    go(k + d);
    slots[k].focus();
  });

  // the row rolls in the first time the section is mostly in view
  new IntersectionObserver(([e], obs) => {
    if (e.intersectionRatio > 0.45) { rowT0 = performance.now(); obs.disconnect(); tick(); }
  }, { threshold: [0, 0.45, 0.7] }).observe(stage);
  addEventListener("resize", () => { geo = null; tick(); });

  function measure() {
    const s = stage.getBoundingClientRect();
    const rect = el => { const r = el.getBoundingClientRect(); return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2, w: r.width }; };
    bigs.forEach(b => (b.style.transform = "none"));
    const keep = slots.map(sl => sl.style.transform);   // measure the row at rest, not mid roll-in
    slots.forEach(sl => (sl.style.transform = "none"));
    geo = { bigs: bigs.map(rect), slots: slots.map(sl => rect(sl.querySelector("img"))) };
    slots.forEach((sl, i) => (sl.style.transform = keep[i]));
  }

  function tick() { if (!raf) raf = requestAnimationFrame(update); }
  function update() {
    raf = 0;
    const now = performance.now();
    if (tween) {
      const t = DUR ? clamp((now - tween.t0) / 1000 / DUR) : 1;
      tween.g = glide(t);
      c = lerp(tween.from, tween.to, tween.g);
      if (t >= 1) { tween = null; c = k; } else tick();
    }
    if (rowT0 !== null && rowIn < 1) {
      rowIn = ROW_IN ? clamp((now - rowT0) / 1000 / ROW_IN) : 1;
      if (rowIn < 1) tick();
    }
    if (!geo) measure();

    // the row's other icons roll in from the right, one after another
    slots.forEach((sl, i) => {
      const t = ease(seg(rowIn, i * 0.08, 0.5 + i * 0.08));
      sl.style.transform = `translateX(${(1 - t) * 55}vw)`;
      sl.querySelector("img").style.rotate = `${(1 - t) * 540}deg`;
      sl.dataset.enter = t.toFixed(3);
    });

    // each prop: d = 0 at center stage, otherwise rolled into its spot in the row.
    // A jump of several spots plays as one handoff: only the current prop and the chosen one move.
    const jump = tween && Math.abs(tween.to - tween.from) > 1.01 ? tween : null;
    props.forEach((pr, i) => {
      let d = i - c;
      if (jump) {
        const dir = Math.sign(jump.to - jump.from), from = Math.round(jump.from);
        d = i === from ? -dir * jump.g : i === jump.to ? dir * (1 - jump.g) : Math.sign(i - jump.to) || 1;
      }
      const a = Math.abs(d), t = Math.min(1, a);
      const big = geo.bigs[i], slot = geo.slots[i];
      // the big icon travels between center stage and its spot, rolling as it goes
      const x = lerp(big.x, slot.x, t), y = lerp(big.y, slot.y, t), sc = lerp(1, slot.w / big.w, t);
      bigs[i].style.transform = `translate(${x - big.x}px, ${y - big.y}px) rotate(${d * 360}deg) scale(${sc})`;
      bigs[i].style.visibility = a < 1 ? "visible" : "hidden";
      // the text blurs out toward the side it's going, and in from the other
      const tt = clamp(a * 1.6);
      texts[i].style.opacity = 1 - tt;
      texts[i].style.filter = tt ? `blur(${tt * 10}px)` : "none";
      texts[i].style.translate = `${d * 80}px 0`;
      texts[i].style.visibility = tt < 1 ? "visible" : "hidden";
      pr.setAttribute("aria-hidden", a < 0.5 ? "false" : "true");
      // its small spot: hidden while the big icon is in flight or on stage
      const sl = slots[i];
      sl.style.opacity = (a < 0.15 ? 1 - seg(a, 0.05, 0.15) : seg(a, 0.85, 1)) * +(sl.dataset.enter ?? 1);
      sl.classList.toggle("on", a < 0.5);
      if (a < 0.5) sl.setAttribute("aria-current", "true"); else sl.removeAttribute("aria-current");
    });
  }
  tick();
}
