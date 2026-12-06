// Recipes page: renders every recipe as a card, then narrows them as you type or pick filters.
// Search matches the title, description, ingredients, steps, type and SAMABILA product names, and
// highlights the words it matched. The "Made with" and "Type" dropdowns each pick one option. The
// search and filters are kept in the page address (?q=&made=&type=), so a filtered view can be
// shared or bookmarked, and #<recipe id> links to a single recipe.
import { RECIPES } from "./recipes-data.js?v=261206102215";
import { icon, itemIcon } from "./icons.js?v=261206102215";
import { enhance } from "./dropdown.js?v=261206102215";
import { scaleAmount, scaleStep, recipeImage } from "./recipe-tools.js?v=261206102215";

// SAMABILA products: name, and packet color (used for the photo placeholders)
const PRODUCTS = {
  korean: { name: "Korean", color: "#DF5E42" },
  chicken: { name: "Chicken", color: "#E6B559" },
  lite: { name: "Chicken Lite", color: "#C5CF62" },
  pho: { name: "Pho", color: "#814184" },
  multigrain: { name: "Multigrain", color: "#B4A178" },
};
const TYPES = ["Noodles", "Soups", "Rice", "Sides & snacks"];

const list = document.getElementById("rpList"), empty = document.getElementById("rpEmpty"), count = document.getElementById("rpCount");
const query = document.getElementById("rpQuery"), made = document.getElementById("rpMade"), type = document.getElementById("rpType"), reset = document.getElementById("rpReset");
const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// a SAMABILA product in the ingredients links to it in the shop ("any SAMABILA seasoning" links to the shop)
function shopLink(item, inner) {
  const m = item.match(/samabila (chicken lite|korean|chicken|pho|multigrain)/i);
  const href = m ? `index.html#product-${{ "chicken lite": "lite" }[m[1].toLowerCase()] || m[1].toLowerCase()}` : /samabila/i.test(item) ? "index.html#shop" : "";
  return href ? `<a class="rc-shop" href="${href}">${inner}</a>` : inner;
}
const mins = m => m >= 60 ? `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`;

// ---------- cards ----------
list.innerHTML = RECIPES.map(r => {
  const c = PRODUCTS[r.products[0]]?.color || "#F3EEE6";
  return `
  <article class="rc" id="${r.id}" aria-labelledby="${r.id}-t">
    <div class="rc-photo" style="--c:${c}">
      ${r.photo ? `<img class="photo" src="${esc(r.photo)}" alt="" loading="lazy">`
        : `<img class="ph" src="recipes/placeholder.svg" alt="" loading="lazy"><span class="ph-note">Photo coming soon</span>`}
      <div class="rc-actions">
          <button type="button" class="rc-act" data-print aria-label="Print ${esc(r.title)}" title="Print">${icon("printer")}</button>
          <button type="button" class="rc-act" data-share aria-label="Share ${esc(r.title)} as an image" title="Share as an image">${icon("share")}</button>
      </div>
    </div>
    <div class="rc-body">
    <header class="rc-head">
      <h2 id="${r.id}-t"><a href="#${r.id}" data-hl>${esc(r.title)}</a></h2>
      <p class="rc-blurb" data-hl>${esc(r.blurb)}</p>
      <div class="rc-meta-row">
        <ul class="rc-meta">
          <li>${icon("clock")}${mins(r.minutes)}</li>
          <li>${icon("list")}${esc(r.type)}</li>
        </ul>
            <div class="rc-serves" role="group" aria-label="Servings">
          ${icon("users")}<span>Serves</span>
          <button type="button" data-serve="-1" aria-label="Fewer servings">${icon("minus")}</button>
          <output aria-live="polite">${r.serves}</output>
          <button type="button" data-serve="1" aria-label="More servings">${icon("plus")}</button>
        </div>
      </div>
    </header>
    <div class="rc-cols">
      <div class="rc-ing">
        <h3>Ingredients</h3>
        <ul>${r.ingredients.map(([a, i]) => `<li>
          <span class="amt" data-amt="${esc(a)}">${esc(a)}</span>
          <span>${icon(itemIcon(i)) || '<i class="ic-gap"></i>'}${shopLink(i, `<span data-hl>${esc(i)}</span>`)}</span></li>`).join("")}</ul>
      </div>
      <div class="rc-steps">
        <h3>Steps</h3>
        <ol>${r.steps.map(s => `<li><span data-hl data-step="${esc(s)}">${esc(scaleStep(s, 1))}</span></li>`).join("")}</ol>
      </div>
    </div>
    </div>
  </article>`;
}).join("");
const cards = RECIPES.map(r => ({ r, el: document.getElementById(r.id),
  text: [r.title, r.blurb, r.type, ...r.ingredients.map(i => i[1]), ...r.steps.map(s => scaleStep(s, 1)), ...r.products.map(p => PRODUCTS[p].name)].join(" ").toLowerCase() }));
// remember each highlightable element's plain text, so highlights can be redrawn from it
const hlEls = [...list.querySelectorAll("[data-hl]")].map(el => ({ el, text: el.textContent }));
let lastWords = [];

// ---------- servings: rescale every amount in the card, steps included ----------
const serves = new Map(RECIPES.map(r => [r.id, r.serves]));
function setServes(r, el, n) {
  n = Math.min(24, Math.max(1, n)); serves.set(r.id, n);
  const k = n / r.serves;
  el.querySelector(".rc-serves output").textContent = n;
  el.querySelector('[data-serve="-1"]').disabled = n === 1;
  el.querySelectorAll("[data-amt]").forEach(a => { a.textContent = scaleAmount(a.dataset.amt, k); });
  el.querySelectorAll("[data-step]").forEach(sp => { hlEls.find(h => h.el === sp).text = scaleStep(sp.dataset.step, k); });
  highlight(lastWords);
}

// ---------- print (just this card) and share (an image of it) ----------
function printCard(el) {
  document.body.classList.add("print-one"); el.classList.add("print-me");
  const done = () => { document.body.classList.remove("print-one"); el.classList.remove("print-me"); removeEventListener("afterprint", done); };
  addEventListener("afterprint", done);
  print();
}
async function shareCard(r, btn) {
  btn.disabled = true; btn.classList.add("busy");
  try {
    const blob = await recipeImage(r, { serves: serves.get(r.id), color: PRODUCTS[r.products[0]]?.color || "#F3EEE6", minutes: mins(r.minutes).toUpperCase() });
    const file = new File([blob], `samabila-${r.id}.png`, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: r.title }).catch(() => {});   // phones: the share sheet
    } else {   // desktops: save the image
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: file.name });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      flash(btn, "Image saved");
    }
  } catch (e) { flash(btn, "Couldn't make the image"); }
  btn.disabled = false; btn.classList.remove("busy");
}
function flash(btn, msg) {
  const t = Object.assign(document.createElement("span"), { className: "rc-flash", textContent: msg });
  t.setAttribute("role", "status");
  btn.parentElement.append(t); setTimeout(() => t.remove(), 2200);
}

list.addEventListener("click", e => {
  const el = e.target.closest(".rc"); if (!el) return;
  const r = RECIPES.find(x => x.id === el.id), b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.serve) setServes(r, el, serves.get(r.id) + +b.dataset.serve);
  else if (b.hasAttribute("data-print")) printCard(el);
  else if (b.hasAttribute("data-share")) shareCard(r, b);
});
cards.forEach(({ r, el }) => setServes(r, el, r.serves));

// ---------- filters ----------
const state = { q: "", made: "", type: "" };
made.insertAdjacentHTML("beforeend", Object.entries(PRODUCTS).map(([id, p]) => `<option value="${id}" data-short="${esc(p.name)}">Made with ${esc(p.name)}</option>`).join(""));
type.insertAdjacentHTML("beforeend", TYPES.map(t => `<option value="${esc(t)}" data-short="${esc(t)}">Type: ${esc(t)}</option>`).join(""));
enhance(made, { label: "Made with" }); enhance(type, { label: "Type" });
made.addEventListener("change", () => { state.made = made.value; apply(true); });
type.addEventListener("change", () => { state.type = type.value; apply(true); });
document.getElementById("rpSearchIc").outerHTML = icon("search");

function highlight(words) {
  lastWords = words;
  const re = words.length ? new RegExp(`(${words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi") : null;
  for (const { el, text } of hlEls) el.innerHTML = re ? esc(text).replace(re, "<mark>$1</mark>") : esc(text);
}

// ---------- moving between results ----------
// Cards that no longer match blur and fade out; the ones that stay then slide from where they were
// to where they now sit; new matches blur in one after another. (Reduced motion: they just swap.)
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE = "cubic-bezier(.2, .8, .3, 1)";
let turn = 0;
async function transition(next, animate) {
  const t = ++turn, els = cards.map(c => c.el);
  if (!animate || still) {
    els.forEach(el => { el.getAnimations().forEach(a => a.cancel()); el.hidden = !next.has(el); });
    empty.hidden = next.size > 0;
    return;
  }
  const leaving = els.filter(el => !el.hidden && !next.has(el));
  const entering = els.filter(el => el.hidden && next.has(el));
  // 1. out
  leaving.forEach(el => el.animate([{ opacity: 0, filter: "blur(6px)", transform: "translateY(-10px) scale(.985)" }],
    { duration: 180, easing: "ease-in", fill: "forwards" }));
  if (leaving.length) await new Promise(r => setTimeout(r, 180));
  if (t !== turn) return;                                   // a newer search took over
  // 2. slide the cards that stay (measure, change the layout, then animate from the old spot)
  const staying = els.filter(el => !el.hidden && next.has(el));
  const before = new Map(staying.map(el => [el, el.getBoundingClientRect().top]));
  leaving.forEach(el => { el.hidden = true; el.getAnimations().forEach(a => a.cancel()); });
  entering.forEach(el => { el.hidden = false; });
  staying.forEach(el => {
    el.getAnimations().forEach(a => a.cancel());
    const dy = before.get(el) - el.getBoundingClientRect().top;
    if (Math.abs(dy) > 1) el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 520, easing: EASE });
  });
  // 3. in
  entering.forEach((el, i) => el.animate([{ opacity: 0, filter: "blur(8px)", transform: "translateY(18px)" }, { opacity: 1, filter: "blur(0)", transform: "none" }],
    { duration: 440, delay: 60 + i * 70, easing: EASE, fill: "backwards" }));
  const wasEmpty = !empty.hidden;
  empty.hidden = next.size > 0;
  if (!empty.hidden && !wasEmpty) empty.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 360, easing: EASE });
}

function apply(push, animate = push) {
  const words = state.q.toLowerCase().split(/\s+/).filter(w => w.length > 1);
  const next = new Set();
  for (const { r, el, text } of cards) {
    const ok = (!state.made || r.products.includes(state.made)) && (!state.type || r.type === state.type) && words.every(w => text.includes(w));
    if (ok) next.add(el);
  }
  const shown = next.size;
  transition(next, animate);
  highlight(words);
  made.value = state.made; type.value = state.type;
  made.dd.refresh(); type.dd.refresh();
  reset.hidden = !state.q;   // Clear, inside the search box, shows once there is something to clear
  count.textContent = shown === RECIPES.length ? `${shown} recipes` : `${shown} of ${RECIPES.length} recipes`;
  if (push) {   // keep the view in the address, without adding a history step per keystroke
    const p = new URLSearchParams();
    for (const k of ["q", "made", "type"]) if (state[k]) p.set(k, state[k]);
    history.replaceState(null, "", `${location.pathname}${p.size ? `?${p}` : ""}${location.hash}`);
  }
}

// typing waits for a short pause before the results move, so they don't restart on every key
let typing = 0;
query.addEventListener("input", () => { clearTimeout(typing); typing = setTimeout(() => { state.q = query.value.trim(); apply(true); }, 140); });
// the empty state's button clears everything; Clear in the search box clears just the search
document.getElementById("rpClear").addEventListener("click", () => { state.q = state.made = state.type = ""; query.value = ""; apply(true); query.focus(); });
reset.addEventListener("click", () => { state.q = ""; query.value = ""; apply(true); query.focus(); });

// start from the address: ?q=&made=&type=
const p = new URLSearchParams(location.search);
state.q = p.get("q") || ""; query.value = state.q;
state.made = PRODUCTS[p.get("made")] ? p.get("made") : "";
state.type = TYPES.includes(p.get("type")) ? p.get("type") : "";
apply(false);
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();

// the bag count, from the bag the home page keeps (the bag itself opens on the home page)
try {
  const bag = JSON.parse(localStorage.getItem("samabila-bag")) || {}, n = Object.values(bag).reduce((a, b) => a + b, 0);
  const btn = document.getElementById("bagBtn");
  btn.querySelector(".b-count").textContent = n; btn.setAttribute("aria-label", `Bag, ${n} item${n === 1 ? "" : "s"}. Opens the shop.`);
} catch (e) {}
