// Recipes page: renders every recipe as a card, then narrows them as you type or pick filters.
// Search matches the title, description, ingredients, steps, type and SAMABILA product names, and
// highlights the words it matched. The "Made with" and "Type" dropdowns each pick one option. The
// search and filters are kept in the page address (?q=&made=&type=), so a filtered view can be
// shared or bookmarked, and #<recipe id> links to a single recipe.
import { RECIPES } from "./recipes-data.js";
import { icon, itemIcon, unitIcon } from "./icons.js";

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
const mins = m => m >= 60 ? `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`;

// ---------- cards ----------
list.innerHTML = RECIPES.map(r => {
  const c = PRODUCTS[r.products[0]]?.color || "#F3EEE6";
  return `
  <article class="rc" id="${r.id}" aria-labelledby="${r.id}-t">
    <div class="rc-photo" style="--c:${c}">
      ${r.photo ? `<img class="photo" src="${esc(r.photo)}" alt="" loading="lazy">`
        : `<img class="ph" src="recipes/placeholder.svg" alt="" loading="lazy"><span class="ph-note">Photo coming soon</span>`}
    </div>
    <div class="rc-body">
    <header class="rc-head">
      <h2 id="${r.id}-t"><a href="#${r.id}" data-hl>${esc(r.title)}</a></h2>
      <p class="rc-blurb" data-hl>${esc(r.blurb)}</p>
      <ul class="rc-meta">
        <li>${icon("clock")}${mins(r.minutes)}</li>
        <li>${icon("users")}Serves ${r.serves}</li>
        <li>${icon("list")}${esc(r.type)}</li>
      </ul>
    </header>
    <div class="rc-cols">
      <div class="rc-ing">
        <h3>Ingredients</h3>
        <ul>${r.ingredients.map(([a, i]) => `<li>
          <span class="amt">${icon(unitIcon(a)) || '<i class="ic-gap"></i>'}${esc(a)}</span>
          <span>${icon(itemIcon(i)) || '<i class="ic-gap"></i>'}<span data-hl>${esc(i)}</span></span></li>`).join("")}</ul>
        <p class="rc-uses"><span>Made with</span>${r.products.map(p => `<a href="index.html#product-${p}">${PRODUCTS[p].name}</a>`).join(", ")}</p>
      </div>
      <div class="rc-steps">
        <h3>Steps</h3>
        <ol>${r.steps.map(s => `<li><span data-hl>${esc(s)}</span></li>`).join("")}</ol>
      </div>
    </div>
    </div>
  </article>`;
}).join("");
const cards = RECIPES.map(r => ({ r, el: document.getElementById(r.id),
  text: [r.title, r.blurb, r.type, ...r.ingredients.map(i => i[1]), ...r.steps, ...r.products.map(p => PRODUCTS[p].name)].join(" ").toLowerCase() }));
// remember each highlightable element's plain text, so highlights can be redrawn from it
const hlEls = [...list.querySelectorAll("[data-hl]")].map(el => ({ el, text: el.textContent }));

// ---------- filters ----------
const state = { q: "", made: "", type: "" };
made.insertAdjacentHTML("beforeend", Object.entries(PRODUCTS).map(([id, p]) => `<option value="${id}">Made with ${esc(p.name)}</option>`).join(""));
type.insertAdjacentHTML("beforeend", TYPES.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join(""));
made.addEventListener("change", () => { state.made = made.value; apply(true); });
type.addEventListener("change", () => { state.type = type.value; apply(true); });
document.getElementById("rpSearchIc").outerHTML = icon("search");
document.querySelectorAll(".rp-chev").forEach(c => c.innerHTML = icon("chevron-down"));

function highlight(words) {
  const re = words.length ? new RegExp(`(${words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi") : null;
  for (const { el, text } of hlEls) el.innerHTML = re ? esc(text).replace(re, "<mark>$1</mark>") : esc(text);
}

function apply(push) {
  const words = state.q.toLowerCase().split(/\s+/).filter(w => w.length > 1);
  let shown = 0;
  for (const { r, el, text } of cards) {
    const ok = (!state.made || r.products.includes(state.made)) && (!state.type || r.type === state.type) && words.every(w => text.includes(w));
    el.hidden = !ok; if (ok) shown++;
  }
  highlight(words);
  made.value = state.made; type.value = state.type;
  made.classList.toggle("on", !!state.made); type.classList.toggle("on", !!state.type);   // a dropdown in use is filled in
  reset.hidden = !(state.q || state.made || state.type);
  count.textContent = shown === RECIPES.length ? `${shown} recipes` : `${shown} of ${RECIPES.length} recipes`;
  empty.hidden = shown > 0;
  if (push) {   // keep the view in the address, without adding a history step per keystroke
    const p = new URLSearchParams();
    for (const k of ["q", "made", "type"]) if (state[k]) p.set(k, state[k]);
    history.replaceState(null, "", `${location.pathname}${p.size ? `?${p}` : ""}${location.hash}`);
  }
}

query.addEventListener("input", () => { state.q = query.value.trim(); apply(true); });
const clear = () => { state.q = state.made = state.type = ""; query.value = ""; apply(true); query.focus(); };
document.getElementById("rpClear").addEventListener("click", clear);
reset.addEventListener("click", clear);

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
