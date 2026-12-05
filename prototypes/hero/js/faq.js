// FAQ: answers open and close by animating their real height, so the list below moves smoothly to
// make room (and closes back up), with the answer's text easing in with a light blur. One answer is
// open at a time: opening one closes the other, with the same motion. (Reduced motion: no animation.)
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE = "cubic-bezier(.2, .8, .3, 1)";
const items = [...document.querySelectorAll(".faq details")];

function open(d) {
  items.forEach(o => { if (o !== d && o.classList.contains("is-open")) close(o); });
  const body = d.querySelector("summary + div");
  d.classList.add("is-open");
  d.open = true;
  if (still) return;
  body.getAnimations().forEach(a => a.cancel());
  const h = body.scrollHeight;
  body.animate([{ height: "0px" }, { height: `${h}px` }], { duration: 460, easing: EASE });
  body.firstElementChild?.animate([{ opacity: 0, translate: "0 -8px", filter: "blur(4px)" }, { opacity: 1, translate: "0 0", filter: "blur(0)" }],
    { duration: 420, delay: 60, easing: EASE, fill: "backwards" });
}
function close(d) {
  const body = d.querySelector("summary + div");
  d.classList.remove("is-open");
  if (still) { d.open = false; return; }
  body.getAnimations().forEach(a => a.cancel());
  const h = body.offsetHeight;
  body.firstElementChild?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: "ease-in", fill: "forwards" });
  body.animate([{ height: `${h}px` }, { height: "0px" }], { duration: 360, easing: "cubic-bezier(.4, 0, .2, 1)", fill: "forwards" })
    .finished.then(() => {
      if (d.classList.contains("is-open")) return;            // reopened while closing
      d.open = false;
      body.getAnimations().forEach(a => a.cancel());
      body.firstElementChild?.getAnimations().forEach(a => a.cancel());
    }).catch(() => {});
}
items.forEach(d => d.querySelector("summary").addEventListener("click", e => {
  e.preventDefault();
  d.classList.contains("is-open") ? close(d) : open(d);
}));
