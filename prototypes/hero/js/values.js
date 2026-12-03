// "SAMABILA is" value props: a scroll-driven section.
//
// The stage sticks while you scroll through a tall section; scroll progress p (0..1) drives it:
//   0.00–0.12  intro: the giant heart dragon (cropped at the left) beside the wordmark and a line
//   0.12–0.30  the intro turns away (blur, fade, drift) and the first value prop fills the screen
//   0.30–0.42  hold
//   0.42–0.80  the full-screen red panel shrinks into that prop's card in a grid, while the other
//              props scale in around it, nearest first
//   0.80–0.90  hold, card open; after 0.90 it folds back into a plain grid cell
// Hover, tap or keyboard focus on any cell opens its card with the longer description.
// Reduced motion: no scrubbing; the intro and the grid simply sit one after the other.

// Copy is a draft for the owner to approve.
export const VALUES = [
  { id: "gluten-free", title: "Gluten free", icon: "gluten-free",
    text: "Made without wheat or other gluten ingredients, so more people can share the bowl." },
  { id: "authentic", title: "Authentic Korean flavor", icon: "authentic-flavor",
    text: "The bold, savory taste of Korean ramyeon (ramen), right from the scoop." },
  { id: "vegan", title: "Vegan", icon: "vegan",
    text: "No meat, fish, egg or dairy, in every flavor. Even the beef and chicken ones." },
  { id: "fast", title: "Ready in minutes", icon: "boiling-water",
    text: "Boil water, add your noodles and a scoop, and dinner's on." },
  { id: "easy", title: "Scoop, stir, slurp", icon: "scoop-powder",
    text: "Season to taste: use a little or a lot, for one bowl or a whole pot." },
  { id: "owned", title: "Asian American, woman-owned", icon: "asian-owned",
    text: "SAMABILA is an Asian American, woman-owned company." },
];
const FIRST = 0;                                   // the prop that fills the screen first

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;   // in-out cubic
const lerp = (a, b, t) => a + (b - a) * t;

export function initValues(root) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const stage = root.querySelector(".v-stage");
  const intro = root.querySelector(".v-intro"), dragon = root.querySelector(".v-dragon");
  const introCopy = root.querySelector(".v-intro-copy");
  const panel = root.querySelector(".v-panel"), full = root.querySelector(".v-full");
  const grid = root.querySelector(".v-grid");

  // build the full-screen prop and the grid
  const f = VALUES[FIRST];
  full.innerHTML = `<img class="v-full-icon" src="values/${f.icon}.svg" alt="">
    <div class="v-full-text"><h3>${f.title}</h3><p>${f.text}</p></div>`;
  grid.innerHTML = VALUES.map((v, i) => `
    <button class="v-cell" type="button" aria-expanded="false" data-i="${i}">
      <span class="v-card" aria-hidden="true"><img src="values/${v.icon}.svg" alt=""><b>${v.title}</b><span>${v.text}</span></span>
      <span class="v-face"><img src="values/${v.icon}.svg" alt=""><b>${v.title}</b></span>
      <span class="sr-only">${v.text}</span>
    </button>`).join("");
  const cells = [...grid.querySelectorAll(".v-cell")];

  // ---------- open / close cards (hover, tap, keyboard) ----------
  let forced = -1;                                 // the cell the scroll animation holds open
  function open(cell, on) {
    for (const c of cells) {
      const want = (c === cell && on) || (+c.dataset.i === forced);
      c.setAttribute("aria-expanded", want);
    }
  }
  grid.addEventListener("pointerover", e => { const c = e.target.closest(".v-cell"); if (c && e.pointerType === "mouse") open(c, true); });
  grid.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") open(null, false); });
  grid.addEventListener("click", e => { const c = e.target.closest(".v-cell"); if (c) open(c, c.getAttribute("aria-expanded") !== "true"); });
  grid.addEventListener("focusin", e => { const c = e.target.closest(".v-cell"); if (c && c.matches(":focus-visible")) open(c, true); });
  grid.addEventListener("focusout", e => { if (!grid.contains(e.relatedTarget)) open(null, false); });
  document.addEventListener("pointerdown", e => { if (!grid.contains(e.target)) open(null, false); });

  if (still) { root.classList.add("still"); return; }

  // ---------- the dragon's little loop: drool drips, hearts float off ----------
  function spawnHeart() {
    const h = document.createElement("span");
    h.className = "v-heart";
    h.style.setProperty("--dx", `${(Math.random() - 0.3) * 60}px`);
    h.style.setProperty("--s", (0.6 + Math.random() * 0.6).toFixed(2));
    dragon.append(h);
    h.addEventListener("animationend", () => h.remove());
  }
  let heartTimer = setInterval(() => { if (p < 0.2 && visible) spawnHeart(); }, 1300);

  // ---------- scroll scrub ----------
  let p = 0, visible = false, raf = 0;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) tick(); }, { rootMargin: "100px" }).observe(root);
  addEventListener("scroll", tick, { passive: true });
  addEventListener("resize", () => { measured = null; tick(); });

  let measured = null;
  function measure() {
    // where the first prop's open card sits in the finished grid
    const keep = forced;
    forced = FIRST; open(null, false);
    grid.style.transform = "none";
    for (const c of cells) c.style.transform = "none";
    const card = cells[FIRST].querySelector(".v-card").getBoundingClientRect();
    const s = stage.getBoundingClientRect();
    measured = { x: card.left - s.left, y: card.top - s.top, w: card.width, h: card.height, W: s.width, H: s.height,
      centers: cells.map(c => { const r = c.querySelector(".v-face img").getBoundingClientRect(); return [r.left + r.width / 2 - s.left, r.top + r.height / 2 - s.top]; }) };
    forced = keep; open(null, false);
  }

  function tick() { if (!raf) raf = requestAnimationFrame(update); }
  function update() {
    raf = 0;
    const r = root.getBoundingClientRect(), H = innerHeight;
    p = clamp(-r.top / Math.max(1, r.height - H));
    if (!measured) measure();
    const m = measured;

    // 1. intro turns away
    const tOut = ease(seg(p, 0.12, 0.26));
    introCopy.style.opacity = 1 - tOut;
    introCopy.style.filter = `blur(${tOut * 10}px)`;
    introCopy.style.translate = `${-tOut * 60}px 0`;
    dragon.style.translate = `${-tOut * 35}% 0`;
    dragon.style.opacity = 1 - seg(p, 0.18, 0.28);
    intro.style.visibility = p > 0.3 ? "hidden" : "visible";

    // 2. the first prop fills the screen (icon rolls in, text blurs in)
    const tIn = ease(seg(p, 0.17, 0.32));
    const tFullOut = ease(seg(p, 0.44, 0.58));
    const fi = full.querySelector(".v-full-icon"), ft = full.querySelector(".v-full-text");
    fi.style.opacity = tIn * (1 - tFullOut);
    fi.style.transform = `translateX(${(1 - tIn) * 120}px) rotate(${(1 - tIn) * 140}deg) scale(${1 - tFullOut * 0.4})`;
    ft.style.opacity = tIn * (1 - tFullOut);
    ft.style.filter = `blur(${(1 - tIn) * 10 + tFullOut * 8}px)`;
    ft.style.translate = `${(1 - tIn) * 80}px 0`;

    // 3. the red panel shrinks into the card
    const tShrink = ease(seg(p, 0.42, 0.78));
    const x = lerp(0, m.x, tShrink), y = lerp(0, m.y, tShrink);
    Object.assign(panel.style, { left: `${x}px`, top: `${y}px`, width: `${lerp(m.W, m.w, tShrink)}px`,
      height: `${lerp(m.H, m.h, tShrink)}px`, borderRadius: `${lerp(0, 24, tShrink)}px`,
      boxShadow: `0 ${16 * tShrink}px ${40 * tShrink}px rgb(35 31 32 / ${0.22 * tShrink})` });
    // the background behind the panel turns from red to the page white as it shrinks
    stage.style.setProperty("--reveal", tShrink.toFixed(3));

    // 4. the grid scales in around it, nearest cells first
    const [cx, cy] = m.centers[FIRST];
    const far = Math.max(...m.centers.map(([a, b]) => Math.hypot(a - cx, b - cy)));
    cells.forEach((c, i) => {
      if (i === FIRST) return;
      const [ax, ay] = m.centers[i], d = Math.hypot(ax - cx, ay - cy) / far;
      const t = ease(seg(p, 0.5 + d * 0.12, 0.72 + d * 0.1));
      c.style.opacity = t;
      c.style.transform = `translate(${(cx - ax) * (1 - t) * 0.6}px, ${(cy - ay) * (1 - t) * 0.6}px) scale(${0.55 + 0.45 * t})`;
    });
    // the first cell takes over from the panel once it has landed, card held open until 0.9
    const landed = p >= 0.78;
    panel.style.visibility = landed ? "hidden" : "visible";
    cells[FIRST].style.opacity = landed ? 1 : 0;
    const hold = p >= 0.7 && p < 0.9 ? FIRST : -1;
    if (hold !== forced) { forced = hold; open(null, false); }
  }
  tick();
}
