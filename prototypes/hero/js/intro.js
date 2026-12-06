// Intro: the page opens on the dragon and the SAMABILA wordmark, big and centered, with the tagline
// under them. Scrolling shrinks both into their places in the top nav. These are the nav's own
// dragon and wordmark (moved and scaled with a transform), so they land exactly where the nav has them.
// While big, the dragon is the brand's animated "in love" character (hearts for eyes, on a loop) and the
// wordmark is the white-with-black-outline version; each cross-fades into the nav's own (the eating
// dragon, the white wordmark with the red outline) just before it lands.
const intro = document.getElementById("intro");
const link = document.querySelector(".tn-dragon-link"), mark = document.querySelector(".tn-mark");
const tag = intro?.querySelector(".in-tag"), cue = intro?.querySelector(".in-cue"), menu = document.getElementById("tnPanel");
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const HEAD = 0.76;   // the head fills the top 76% of the dragon's square (the bowl sits below it in the nav)
let from = null;

function measure() {
  link.style.transform = mark.style.transform = "";
  const d = link.getBoundingClientRect(), w = mark.getBoundingClientRect();
  if (!w.width) return;
  const vw = innerWidth, vh = intro.offsetHeight;
  const S = Math.min(vh * 0.4, vw * 0.62, 420);            // the dragon's square
  const W = Math.min(vw * 0.72, S * 1.3, 600);             // the wordmark's width
  const H = W * w.height / w.width;
  const gap = S * 0.07, tagGap = Math.max(14, H * 0.3), tagH = tag.offsetHeight;
  const top = (vh - (S * HEAD + gap + H + tagGap + tagH)) / 2 - vh * 0.03;   // the group sits a touch above center
  from = {
    d: { x: (vw - S) / 2 - d.left, y: top - d.top, k: S / d.width },
    w: { x: (vw - W) / 2 - w.left, y: top + S * HEAD + gap - w.top, k: W / w.width },
  };
  tag.style.top = `${top + S * HEAD + gap + H + tagGap}px`;
}

function frame() {
  if (!from) return;
  // the move finishes after scrolling 55% of the intro; the detail sheet and the phone menu always see the small nav
  const done = document.documentElement.classList.contains("pd-open") || menu?.classList.contains("open");
  const p = done ? 1 : clamp(scrollY / (intro.offsetHeight * 0.55));
  // the dragon leads and the wordmark follows a beat behind, so the two never cross over each other
  const T = window.INTRO_T || { d: [0, 0.9], w: [0.1, 1] };
  const ed = ease(clamp((p - T.d[0]) / (T.d[1] - T.d[0]))), ew = ease(clamp((p - T.w[0]) / (T.w[1] - T.w[0])));
  for (const [el, f, e] of [[link, from.d, ed], [mark, from.w, ew]]) {
    const r = 1 - e;
    el.style.transform = e >= 1 ? "" : `translate(${f.x * r}px, ${f.y * r}px) scale(${Math.exp(Math.log(f.k) * r)})`;
  }
  const smile = clamp((0.85 - ed) / 0.25);
  link.style.setProperty("--smile", smile);
  link.classList.toggle("landed", smile === 0);         // stops the animated dragon once it's fully faded
  mark.style.setProperty("--big", clamp((0.85 - ew) / 0.25));
  // the tagline and the scroll cue hold their place on screen while they fade, instead of scrolling up into the wordmark
  tag.style.opacity = cue.style.opacity = 1 - clamp(p * 2.5);
  tag.style.translate = cue.style.transform = `0 ${Math.min(scrollY, intro.offsetHeight)}px`;
}

// the dragon starts as a still of the animation's first frame (small, so it shows right away); the
// animation starts downloading at once and takes over the moment it has arrived
function animateDragon() {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, img = link?.querySelector(".tn-smile");
  if (still || !img || navigator.connection?.saveData) return;
  const small = innerWidth < 760;                       // phones get a lighter copy (300 KB instead of 1 MB)
  const anim = new Image();
  anim.onload = () => { img.src = anim.src; };
  anim.src = small ? "nav/dragon-love-sm.webp" : "nav/dragon-love.webp";
}
animateDragon();

// the scroll arrow waits until the hero below is ready (about a second on a phone), so nobody scrolls
// into an empty hero; it shows anyway after 4 s in case something is slow
const showCue = () => document.documentElement.classList.add("hero-ready");
addEventListener("hero:ready", showCue, { once: true }); setTimeout(showCue, 4000);

window.introFrame = frame;
if (intro && link && mark) {
  const go = () => { measure(); frame(); };
  (mark.decode ? mark.decode() : Promise.resolve()).catch(() => {}).then(go);
  addEventListener("scroll", () => requestAnimationFrame(frame), { passive: true });
  addEventListener("resize", go);
  addEventListener("pdtoggle", frame);
  menu && new MutationObserver(frame).observe(menu, { attributes: true, attributeFilter: ["class"] });
}
