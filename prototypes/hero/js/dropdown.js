// Styled dropdowns. Each enhanced <select> stays in the page (hidden) and keeps its value, so code
// that reads it or listens for "change" works as before; this draws the button and the open list.
//
// Motion follows the rest of the site: the list drops open from the button with a short vertical
// motion blur that settles as it lands, its options blur in one after another, the chevron turns
// over with a little overshoot, and closing is quicker than opening. Reduced motion: no animation.
//
// Keyboard: Enter, Space or the arrow keys open it; arrows, Home and End move; typing a letter jumps
// to the next option starting with it; Enter or Space picks; Escape or Tab closes.
import { icon } from "./icons.js?v=261206124053";
import { makeFilter } from "./motionblur.js?v=261206124053";

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE_OUT = "cubic-bezier(.2, .8, .3, 1)";
let uid = 0, openOne = null;

export function enhance(select, { label } = {}) {
  const id = `dd${uid++}`, wrap = document.createElement("div");
  wrap.className = "dd";
  wrap.innerHTML = `
    <button type="button" class="dd-btn" aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}-list"${label ? ` aria-label="${label}"` : ""}>
      <span class="dd-text"><span class="dd-full"></span><span class="dd-short"></span></span>${icon("chevron", "ic dd-chev")}
    </button>
    <ul class="dd-list" id="${id}-list" role="listbox" tabindex="-1" hidden${label ? ` aria-label="${label}"` : ""}></ul>`;
  select.after(wrap); select.hidden = true; select.tabIndex = -1;
  // the label part ("Made with", "Type:") in regular weight, the choice in bold
  const esc = t => t.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const show = (el, text) => {
    const m = label && text.match(new RegExp(`^(${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}:?)\\s*(.*)$`));
    el.innerHTML = m ? `<span class="dd-pre">${esc(m[1])}</span> ${esc(m[2])}` : esc(text);
  };
  const btn = wrap.querySelector(".dd-btn"), full = wrap.querySelector(".dd-full"), short = wrap.querySelector(".dd-short"), list = wrap.querySelector(".dd-list");
  const opts = () => [...select.options];
  let active = 0, blur = null;

  function build() {
    list.innerHTML = opts().map((o, i) => `
      <li role="option" id="${id}-o${i}" data-i="${i}" aria-selected="${o.selected}">
        <span>${o.dataset.short || o.textContent}</span>${icon("check", "ic dd-check")}
      </li>`).join("");
  }
  function refresh() {   // match the button and the list to the select's value
    const o = select.options[select.selectedIndex];
    show(full, o ? o.textContent : "");
    short.textContent = o ? o.dataset.short || o.textContent : "";   // narrow screens show this once a filter is picked
    btn.classList.toggle("on", select.selectedIndex > 0);   // a filter in use shows filled in
    list.querySelectorAll("[role=option]").forEach((li, i) => li.setAttribute("aria-selected", i === select.selectedIndex));
  }
  function setActive(i) {
    const items = list.querySelectorAll("[role=option]");
    active = (i + items.length) % items.length;
    items.forEach((li, k) => li.classList.toggle("active", k === active));
    list.setAttribute("aria-activedescendant", items[active].id);
    items[active].scrollIntoView({ block: "nearest" });
  }
  function pick(i) {
    if (select.selectedIndex !== i) { select.selectedIndex = i; select.dispatchEvent(new Event("change", { bubbles: true })); }
    refresh(); close(true);
  }

  // ---------- open and close, with motion ----------
  function blurPanel(from, to, ms) {   // a vertical-only blur on the list, eased from one amount to another
    if (still) return;
    blur ||= makeFilter();
    list.style.filter = blur.url;
    const t0 = performance.now();
    const step = now => {
      const t = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - t, 3);
      blur.g.setAttribute("stdDeviation", `0 ${(from + (to - from) * e).toFixed(2)}`);
      if (t < 1) requestAnimationFrame(step); else if (to === 0) list.style.filter = "";
    };
    requestAnimationFrame(step);
  }
  function open() {
    if (openOne && openOne !== api) openOne.close();
    openOne = api;
    list.hidden = false; btn.setAttribute("aria-expanded", "true"); wrap.classList.add("open");
    setActive(Math.max(0, select.selectedIndex));
    list.focus({ preventScroll: true });
    if (still) return;
    list.getAnimations().forEach(a => a.cancel());
    list.animate([{ opacity: 0, transform: "translateY(-12px) scaleY(.88)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: EASE_OUT });
    blurPanel(7, 0, 300);
    list.querySelectorAll("[role=option]").forEach((li, i) => li.animate(
      [{ opacity: 0, translate: "0 -6px", filter: "blur(4px)" }, { opacity: 1, translate: "0 0", filter: "blur(0)" }],
      { duration: 260, delay: 40 + i * 24, easing: EASE_OUT, fill: "backwards" }));
  }
  function close(focusBtn) {
    if (list.hidden) return;
    if (openOne === api) openOne = null;
    btn.setAttribute("aria-expanded", "false"); wrap.classList.remove("open");
    if (focusBtn) btn.focus({ preventScroll: true });
    if (still) { list.hidden = true; return; }
    list.getAnimations().forEach(a => a.cancel());
    blurPanel(0, 4, 140);
    list.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-6px) scaleY(.96)" }], { duration: 150, easing: "ease-in" })
      .finished.then(() => { if (btn.getAttribute("aria-expanded") === "false") { list.hidden = true; list.style.filter = ""; } }).catch(() => {});
  }

  // ---------- input ----------
  btn.addEventListener("click", () => (list.hidden ? open() : close(true)));
  btn.addEventListener("keydown", e => { if (["ArrowDown", "ArrowUp"].includes(e.key)) { e.preventDefault(); open(); } });
  list.addEventListener("click", e => { const li = e.target.closest("[role=option]"); if (li) pick(+li.dataset.i); });
  list.addEventListener("pointermove", e => { const li = e.target.closest("[role=option]"); if (li && +li.dataset.i !== active) setActive(+li.dataset.i); });
  list.addEventListener("keydown", e => {
    const n = select.options.length;
    if (e.key === "ArrowDown") setActive(active + 1);
    else if (e.key === "ArrowUp") setActive(active - 1);
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(n - 1);
    else if (e.key === "Enter" || e.key === " ") pick(active);
    else if (e.key === "Escape") close(true);
    else if (e.key === "Tab") { close(false); return; }
    else if (e.key.length === 1) {   // jump to the next option starting with that letter
      const k = e.key.toLowerCase(), labels = opts().map(o => (o.dataset.short || o.textContent).toLowerCase());
      for (let s = 1; s <= n; s++) if (labels[(active + s) % n].startsWith(k)) { setActive((active + s) % n); break; }
      return;
    } else return;
    e.preventDefault();
  });
  document.addEventListener("pointerdown", e => { if (!list.hidden && !wrap.contains(e.target)) close(false); });

  // size the button to its longest label, so the row doesn't shift when the choice changes
  function fit() {
    if (matchMedia("(max-width: 560px)").matches) { btn.style.minWidth = ""; return; }
    const keep = full.innerHTML; let w = 0;
    btn.style.minWidth = "0";
    for (const o of opts()) { show(full, o.textContent); w = Math.max(w, btn.scrollWidth); }
    full.innerHTML = keep; btn.style.minWidth = `${Math.ceil(w) + 2}px`;
  }
  const api = { refresh, close, open };
  build(); refresh(); fit();
  document.fonts?.ready.then(fit); addEventListener("resize", fit);
  select.dd = api;
  return api;
}
