// "SAMABILA is" value props: a scroll-driven section.
//
// The stage sticks while you scroll through a tall section. Scroll progress picks a continuous
// position c, from -1 (the intro) through 0..N-1 (each value prop at center stage):
//  - Intro (c = -1): the giant heart dragon slides in from the left, beside the wordmark.
//  - Each step forward, the current prop shrinks and rolls up into its spot in the row of small
//    icons at the top, and the next one grows and rolls out of its spot to center stage.
//  - Each prop holds for a while before the next step, so scrolling feels like turning pages.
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
const HOLD = 0.3, MOVE_END = 0.85;   // within each step: hold until 30%, move until 85%, then rest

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

  // scroll position <-> c
  const span = () => root.offsetHeight - innerHeight;
  function cOf(p) {
    const raw = clamp(p) * N - 1;                            // -1 .. N-1
    const i = Math.min(N - 2, Math.floor(raw));
    return i + ease(seg(raw - i, HOLD, MOVE_END));
  }
  // clicking a small icon: scroll to the middle of that prop's resting time
  slots.forEach((s, i) => s.addEventListener("click", () => { snapping = true; scrollTo({ top: restTop(i), behavior: "smooth" }); }));

  // Magnet: when scrolling stops partway through a change, glide to the nearest resting point
  // (a prop at center stage, or the intro), so you never land mid-transition.
  let snapping = false, settleTimer = 0;
  function restTop(k) {                                     // scroll position where c rests at k
    const top = root.getBoundingClientRect().top + scrollY;
    return top + (k + 1 + (k === N - 1 ? 0 : HOLD / 2)) / N * span();
  }
  function magnet() {
    const r = root.getBoundingClientRect(), p = -r.top / Math.max(1, span());
    if (snapping || p <= 0 || p >= 1) return;
    const k = Math.round(c);
    if (Math.abs(c - k) < 0.002) return;                    // already resting
    snapping = true;
    scrollTo({ top: restTop(k), behavior: "smooth" });
  }
  const settle = () => { clearTimeout(settleTimer); settleTimer = setTimeout(magnet, 140); };
  addEventListener("scroll", settle, { passive: true });
  addEventListener("scrollend", () => { snapping = false; settle(); });
  addEventListener("wheel", () => { snapping = false; }, { passive: true });
  addEventListener("touchstart", () => { snapping = false; }, { passive: true });

  // little hearts floating off the right whisker heart while the intro shows
  let c = -1, visible = false, raf = 0;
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
    geo = { big: rect(bigs[0]), slots: slots.map(sl => rect(sl.querySelector("img"))) };
  }

  function tick() { if (!raf) raf = requestAnimationFrame(update); }
  function update() {
    raf = 0;
    const r = root.getBoundingClientRect();
    c = cOf(-r.top / Math.max(1, span()));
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
    props.forEach((pr, i) => {
      const d = i - c, a = Math.abs(d), t = Math.min(1, a);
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
