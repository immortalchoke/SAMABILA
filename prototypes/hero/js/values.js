// "SAMABILA is" value props: a click-through section beside the air pot.
//
// One screen tall, no scroll tricks. A row of small icons sits at the top, centered on the
// window; the selected prop sits at center stage below it (big icon, then title and text).
// Center stage is a slot-machine reel: click a small icon (or use the arrow keys in the row)
// and the reel spins the chosen prop in vertically, with motion blur from its speed, a fade
// away from center and a small overshoot as it lands. It wraps around, so it's endless.
// The first time the section comes into view, the row's icons roll in from the right.
// Settings came from the value reel bench.
// (The earlier scroll-driven version with the heart dragon intro is shelved in values-dragon.js.)

import { initPour } from "./pour.js";
import { initKitchen } from "./kitchen.js";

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

// reel settings (from the bench)
const R = {
  dur: 0.62, perStep: 0.09, maxDur: 1.4,   // s for one spot, extra per extra spot, longest spin
  over: 1.1, curve: 3,                      // overshoot on landing, ease strength
  mblur: 1.31, maxBlur: 14,                 // vertical motion blur from speed, and its cap (px)
  dblur: 14.8, fade: 0.62,                  // blur and fade-out distance away from center (spots)
  lag: 0.05, pitch: 1.08,                   // text trails the icon (s); spacing in window heights
};

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;          // in-out cubic
// in-out ease that passes the target a little and settles back
function landing(t) {
  if (t < 0.5) return 0.5 * Math.pow(t * 2, R.curve + 1);
  const u = (1 - t) * 2; return 1 - 0.5 * (Math.pow(u, R.curve) * ((R.over + 1) * u - R.over));
}

export function initValues(root) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const N = VALUES.length;
  const stage = root.querySelector(".v-stage");
  const row = root.querySelector(".v-row"), reel = root.querySelector(".v-reel");
  const [iconLayer, textLayer] = reel.querySelectorAll(".v-layer");

  row.innerHTML = VALUES.map((v, i) => `
    <button class="v-slot" type="button" data-i="${i}" aria-label="${v.title}" aria-controls="v-reel">
      <img src="values/${v.icon}.svg" alt=""><span>${v.short}</span>
    </button>`).join("");
  iconLayer.innerHTML = VALUES.map(v => `<div class="v-cell icon"><img src="values/${v.icon}.svg" alt=""></div>`).join("");
  textLayer.innerHTML = VALUES.map(v => `<div class="v-cell text"><h3>${v.title}</h3><p>${v.text}</p></div>`).join("");
  // easter egg: hold the pot's button to pour into the bowl, and spoon powder in (or everywhere)
  let kitchen = null;
  const pour = initPour(stage, { surface: () => kitchen?.surfaceY(), catches: (x, y) => kitchen?.catches(x, y) });
  initKitchen(stage, pour).then(k => (kitchen = k)).catch(err => console.warn("kitchen", err));
  const slots = [...row.querySelectorAll(".v-slot")];
  const icons = [...iconLayer.children], texts = [...textLayer.children];
  iconLayer.style.filter = "url(#v-mb-icon)"; textLayer.style.filter = "url(#v-mb-text)";
  const blurI = root.querySelector("#v-mb-icon feGaussianBlur"), blurT = root.querySelector("#v-mb-text feGaussianBlur");

  // p: the reel's position in spots (a float); prop i sits (i - p) spots from center, wrapped
  let p = 0, k = 0, tween = null, raf = 0;
  const meters = [{ v: 0, last: 0 }, { v: 0, last: 0 }];
  const wrapOff = o => ((o % N) + N * 1.5) % N - N / 2;
  const ROW_IN = still ? 0 : 1.4;                       // seconds for the row to roll in
  let rowT0 = null, rowIn = still ? 1 : 0;

  function go(to) {
    if (to === k && !tween) return;
    // spin by order: later props come up from below, earlier ones down from above
    const cur = p, curMod = ((Math.round(cur) % N) + N) % N;
    const delta = to - curMod + (Math.round(cur) - cur);
    const dur = still ? 0 : Math.min(R.maxDur, R.dur + Math.max(0, Math.abs(delta) - 1) * R.perStep);
    tween = { from: cur, to: cur + delta, t0: performance.now() / 1000, dur };
    k = to;
    slots.forEach((s, i) => {
      s.classList.toggle("on", i === k);
      if (i === k) s.setAttribute("aria-current", "true"); else s.removeAttribute("aria-current");
    });
    tick();
  }
  slots.forEach((sl, i) => sl.addEventListener("click", () => go(i)));
  slots[0].classList.add("on"); slots[0].setAttribute("aria-current", "true");
  // arrow keys move through the row (focus follows the selection), wrapping at the ends
  row.addEventListener("keydown", e => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    go((k + d + N) % N);
    slots[k].focus();
  });

  // the row rolls in the first time the section is mostly in view
  new IntersectionObserver(([e], obs) => {
    if (e.intersectionRatio > 0.45) { rowT0 = performance.now(); obs.disconnect(); tick(); }
  }, { threshold: [0, 0.45, 0.7] }).observe(stage);
  addEventListener("resize", () => tick());

  const posAt = time => {
    if (!tween) return p;
    const t = tween.dur ? clamp((time - tween.t0) / tween.dur) : 1;
    return tween.from + (tween.to - tween.from) * landing(t);
  };
  function place(cells, pos, meter, blurEl, now, pitch, moving) {
    const dt = Math.max(1 / 240, now - (meter.last || now)), v = meter.last ? (pos - meter.v) / dt : 0;
    meter.v = pos; meter.last = moving ? now : 0;
    const b = moving ? Math.min(R.maxBlur, Math.abs(v) * pitch * R.mblur / 100) : 0;
    blurEl.setAttribute("stdDeviation", `0 ${b.toFixed(2)}`);
    cells.forEach((c, i) => {
      const o = wrapOff(i - pos), a = Math.abs(o);
      c.style.transform = `translateY(${(o * pitch).toFixed(2)}px)`;
      c.style.opacity = (1 - smooth(R.fade * 0.15, R.fade, a)).toFixed(3);
      c.style.filter = a > 0.001 ? `blur(${(Math.min(a, 1.5) * R.dblur).toFixed(2)}px)` : "none";
      c.style.visibility = a > R.fade + 0.05 ? "hidden" : "visible";
      c.setAttribute("aria-hidden", a < 0.5 ? "false" : "true");
    });
  }

  function tick() { if (!raf) raf = requestAnimationFrame(update); }
  function update() {
    raf = 0;
    const nowMs = performance.now(), now = nowMs / 1000;
    if (rowT0 !== null && rowIn < 1) {
      rowIn = ROW_IN ? clamp((nowMs - rowT0) / 1000 / ROW_IN) : 1;
      if (rowIn < 1) tick();
    }
    // the row's icons roll in from the right, one after another
    slots.forEach((sl, i) => {
      const t = ease(seg(rowIn, i * 0.08, 0.5 + i * 0.08));
      sl.style.transform = `translateX(${(1 - t) * 55}vw)`;
      sl.querySelector("img").style.rotate = `${(1 - t) * 540}deg`;
      sl.style.opacity = t.toFixed(3);
    });

    const pitch = R.pitch * reel.clientHeight;
    let pi = p, pt = p, moving = false;
    if (tween) {
      pi = posAt(now); pt = posAt(now - R.lag);
      if (now - tween.t0 >= tween.dur + R.lag) {        // landed (text included)
        p = ((Math.round(tween.to) % N) + N) % N; tween = null; pi = pt = p;
      } else { moving = true; tick(); }
    }
    place(icons, pi, meters[0], blurI, now, pitch, moving);
    place(texts, pt, meters[1], blurT, now, pitch, moving);
  }
  tick();
}
