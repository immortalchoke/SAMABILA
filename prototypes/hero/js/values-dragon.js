// "SAMABILA is" value props: a scroll-driven section.
//
// The stage sticks while you scroll through a tall section. A position c runs from -1 (the
// intro) through 0..N-1 (each value prop at center stage); each scroll gesture steps it once:
//  - Intro (c = -1): the giant heart dragon slides in from the left, beside the wordmark.
//  - Each step forward, the current prop shrinks and rolls up into its spot in the row of small
//    icons at the top, and the next one grows and rolls out of its spot to center stage.
// The row of small icons doubles as navigation: click one and the page scrolls to where that
// prop is center stage. Reduced motion: no scrubbing; the intro, then every prop stacked.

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
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;   // in-out cubic
const lerp = (a, b, t) => a + (b - a) * t;

export function initValues(root) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const N = VALUES.length;
  const stage = root.querySelector(".v-stage");
  const dragon = root.querySelector(".v-dragon"), dragonMove = root.querySelector(".v-dragon-move");
  const introCopy = root.querySelector(".v-intro-copy");
  const row = root.querySelector(".v-row"), center = root.querySelector(".v-center");

  row.innerHTML = VALUES.map((v, i) => `
    <button class="v-slot" type="button" data-i="${i}" aria-label="${v.title}">
      <img src="values/${v.icon}.svg" alt=""><span>${v.short}</span>
    </button>`).join("");
  center.innerHTML = VALUES.map((v, i) => `
    <div class="v-prop" data-i="${i}">
      <img class="v-big" src="values/${v.icon}.svg" alt="">
      <div class="v-text"><h3>${v.title}</h3><p>${v.text}</p></div>
    </div>`).join("");
  const slots = [...row.querySelectorAll(".v-slot")];
  const props = [...center.querySelectorAll(".v-prop")];
  const bigs = props.map(p => p.querySelector(".v-big")), texts = props.map(p => p.querySelector(".v-text"));

  // the dragon slides in from the left the first time the section comes into view
  new IntersectionObserver(([e], obs) => {
    if (e.intersectionRatio > 0.35) { dragon.classList.add("in"); obs.disconnect(); }
  }, { threshold: [0, 0.35, 0.6] }).observe(stage);

  if (still) {
    root.classList.add("still");
    dragon.classList.add("in");
    slots.forEach((s, i) => s.addEventListener("click", () => props[i].scrollIntoView({ block: "center" })));
    return;
  }

  // ---------- stepping ----------
  // Inside the section, scrolling doesn't scrub: any scroll forward (or back) commits to the next
  // (or previous) step right away, and c then glides there on its own clock with a strong ease.
  // The page is held at that step's resting scroll spot while it plays, plus a short cooldown
  // (invisible: the stage is sticky), so a trackpad's momentum can't skip through several props.
  // Past the first and last steps, scrolling is normal.
  const span = () => root.offsetHeight - innerHeight;
  const DUR = 0.95;                                         // seconds per step
  // ease-in-out with a long, soft landing (cubic-bezier(.7, 0, .2, 1) shape)
  const glide = t => t < .5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2;
  function restTop(k) {                                     // scroll spot where step k rests
    const top = root.getBoundingClientRect().top + scrollY;
    return top + (k + 1.5) / (N + 1) * span();
  }
  const COOLDOWN = 250;                                    // ms after a step lands before the next can start
  let k = -1, tween = null, holdUntil = 0;
  const holding = () => tween || performance.now() < holdUntil;
  let c = -1, visible = false, raf = 0;
  // Fast scrolling: keep pushing while a step plays and, once you've pushed about a screen's worth,
  // the next step starts right away from wherever this one is, and plays quicker. So a quick
  // flick through the section still lands on every prop, just faster.
  const PUSH = 1.0, FAST = 0.45;                           // screens of push to chain; seconds per chained step
  let push = 0;
  function go(to, fast = false) {
    to = Math.max(-1, Math.min(N - 1, to));
    if (to === k && !tween) return;
    const dur = fast ? FAST : DUR;
    tween = { from: c, to, t0: performance.now(), g: 0, dur, chain: fast };
    k = to; push = 0;
    holdUntil = performance.now() + dur * 1000 + (fast ? 80 : COOLDOWN);
    scrollTo({ top: restTop(k), behavior: "instant" });
    tick();
  }
  let lastY = scrollY, wasInside = false;
  addEventListener("scroll", () => {
    const y = scrollY, dir = Math.sign(y - lastY);
    lastY = y;
    const r = root.getBoundingClientRect(), inside = r.top <= 1 && r.bottom >= innerHeight - 1;
    if (!inside) { wasInside = false; holdUntil = 0; tween = null; k = r.top > 0 ? -1 : N - 1; c = k; return; }
    if (!wasInside) {
      // just arrived: rest on the first step (the intro, from above) or the last (from below),
      // and wait for a fresh gesture before moving on
      wasInside = true; holdUntil = performance.now() + 400; lastY = scrollY;
      scrollTo({ top: restTop(k), behavior: "instant" });
      return;
    }
    if (holding()) {
      // mid-step: stay on this step's spot (the push is counted from the wheel and touch input)
      if (Math.abs(y - restTop(k)) > 2) scrollTo({ top: restTop(k), behavior: "instant" });
      lastY = scrollY;
      return;
    }
    if (!dir) return;
    // leaving through either end is allowed
    if ((dir > 0 && k === N - 1) || (dir < 0 && k === -1)) return;
    go(k + dir);
  }, { passive: true });
  // Count the push from the input itself (the page is held still, so scrolling can't show it)
  function pushBy(dy) {
    if (!wasInside || !holding()) return;
    if (Math.sign(dy) !== Math.sign(push)) push = 0;
    push += dy;
    const d = Math.sign(push);
    if (Math.abs(push) < PUSH * innerHeight || !d) return;
    push = 0;
    // pushing out through either end just lets go, so the page scrolls on
    if ((d > 0 && k === N - 1) || (d < 0 && k === -1)) { holdUntil = 0; tween = null; c = k; tick(); return; }
    go(k + d, true);
  }
  addEventListener("wheel", e => pushBy(e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1)), { passive: true });
  let touchY = null;
  addEventListener("touchstart", e => { touchY = e.touches[0].clientY; }, { passive: true });
  addEventListener("touchmove", e => { if (touchY === null) return; const y = e.touches[0].clientY; pushBy((touchY - y) * 1.5); touchY = y; }, { passive: true });
  addEventListener("touchend", () => { touchY = null; }, { passive: true });

  // clicking a small icon goes straight to that prop
  slots.forEach((sl, i) => sl.addEventListener("click", () => go(i)));

  // little hearts floating off the right whisker heart while the intro shows
  setInterval(() => {
    if (!visible || c > -0.7) return;
    const h = document.createElement("span");
    h.className = "v-heart";
    h.style.setProperty("--dx", `${(Math.random() - 0.3) * 60}px`);
    h.style.setProperty("--s", (0.6 + Math.random() * 0.6).toFixed(2));
    dragonMove.append(h);
    h.addEventListener("animationend", () => h.remove());
  }, 1300);

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) tick(); }, { rootMargin: "100px" }).observe(root);
  addEventListener("scroll", tick, { passive: true });
  addEventListener("resize", () => { geo = null; tick(); });

  let geo = null;
  function measure() {
    const s = stage.getBoundingClientRect();
    const rect = el => { const r = el.getBoundingClientRect(); return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2, w: r.width }; };
    bigs.forEach(b => (b.style.transform = "none"));
    const keep = slots.map(sl => sl.style.transform);         // measure the row at rest, not mid roll-in
    slots.forEach(sl => (sl.style.transform = "none"));
    geo = { big: rect(bigs[0]), slots: slots.map(sl => rect(sl.querySelector("img"))) };
    slots.forEach((sl, i) => (sl.style.transform = keep[i]));
  }

  function tick() { if (!raf) raf = requestAnimationFrame(update); }
  function update() {
    raf = 0;
    if (tween) {
      const t = clamp((performance.now() - tween.t0) / 1000 / tween.dur);
      tween.g = glide(t);
      c = tween.from + (tween.to - tween.from) * tween.g;
      if (t >= 1) { tween = null; c = k; }
      else tick();
    }
    if (!geo) measure();

    // intro: turns away during the first step (blur, fade, the dragon slides back out left)
    const tOut = clamp(c + 1);
    introCopy.style.opacity = 1 - tOut;
    introCopy.style.filter = `blur(${tOut * 10}px)`;
    introCopy.style.transform = `translateX(${-tOut * 60}px)`;   // (its CSS "translate" does the centering)
    dragonMove.style.transform = `translateX(${-tOut * 70}%)`;
    root.querySelector(".v-intro").style.visibility = tOut >= 1 ? "hidden" : "visible";
    // the row's other icons roll in from the right as the first prop arrives, one after another
    const tRow = c + 1;
    slots.forEach((sl, i) => {
      if (i === 0) return;                                  // the first one grows out of center stage
      const t = ease(seg(tRow, 0.15 + i * 0.07, 0.55 + i * 0.07));
      sl.style.transform = `translateX(${(1 - t) * 55}vw)`;
      sl.querySelector("img").style.rotate = `${(1 - t) * 540}deg`;
      sl.dataset.enter = t.toFixed(3);
    });

    // each prop: d = 0 at center stage, -1 rolled up into its spot (done), +1 still in its spot
    // A jump of several steps (clicking a far icon) plays as one step: only the current prop and
    // the chosen one move; the ones in between stay in the row.
    const jump = tween && !tween.chain && Math.abs(tween.to - tween.from) > 1.01 ? tween : null;
    props.forEach((pr, i) => {
      let d = i - c;
      if (jump) {
        const dir = Math.sign(jump.to - jump.from), from = Math.round(jump.from);
        d = i === from ? -dir * jump.g : i === jump.to ? dir * (1 - jump.g) : Math.sign(i - jump.to) || 1;
      }
      const a = Math.abs(d), t = Math.min(1, a);
      const slot = geo.slots[i], big = geo.big;
      // the big icon travels between center stage and its spot, rolling as it goes
      const x = lerp(big.x, slot.x, t), y = lerp(big.y, slot.y, t), sc = lerp(1, slot.w / big.w, t);
      bigs[i].style.transform = `translate(${x - big.x}px, ${y - big.y}px) rotate(${d * 360}deg) scale(${sc})`;
      bigs[i].style.visibility = a < 1 ? "visible" : "hidden";
      // the text blurs out toward the side it's going, and in from the other
      const tt = clamp(a * 1.6);
      texts[i].style.opacity = 1 - tt;
      texts[i].style.filter = `blur(${tt * 10}px)`;
      texts[i].style.translate = `${d * 80}px 0`;
      texts[i].style.visibility = tt < 1 ? "visible" : "hidden";
      // its small spot: hidden while the big icon is in flight, "selected" while it's center stage
      const sl = slots[i];
      const enter = i === 0 ? 1 : +(sl.dataset.enter ?? 1);
      sl.style.opacity = (a < 0.15 ? 1 - seg(a, 0.05, 0.15) : seg(a, 0.85, 1)) * (i === 0 ? clamp(c + 1) : enter);
      sl.classList.toggle("on", a < 0.5);
      if (a < 0.5) sl.setAttribute("aria-current", "true"); else sl.removeAttribute("aria-current");
    });
  }
  tick();
}
