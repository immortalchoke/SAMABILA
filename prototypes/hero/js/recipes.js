// Recipes page: renders every recipe as a card, then narrows them as you type or pick filters.
// Search matches the title, description, ingredients, steps, type and SAMABILA product names, and
// highlights the words it matched. "Made with" and "Type" each pick one option (or All). The
// search and filters are kept in the page address (?q=&made=&type=), so a filtered view can be
// shared or bookmarked, and #<recipe id> links to a single recipe.
import { RECIPES } from "./recipes-data.js";

// SAMABILA products: name and packet color (the same colors as the shop)
const PRODUCTS = {
  korean: { name: "Korean", color: "#DF5E42" },
  chicken: { name: "Chicken", color: "#E6B559" },
  lite: { name: "Chicken Lite", color: "#C5CF62" },
  pho: { name: "Pho", color: "#814184" },
  multigrain: { name: "Multigrain", color: "#B4A178" },
};
const TYPES = ["Noodles", "Soups", "Rice", "Sides & snacks"];

const list = document.getElementById("rpList"), empty = document.getElementById("rpEmpty"), count = document.getElementById("rpCount");
const query = document.getElementById("rpQuery"), madeRow = document.getElementById("rpMade"), typeRow = document.getElementById("rpType");
const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ICON = {
  time: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>`,
  serves: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16a8 8 0 0 1-16 0Z"/><path d="M8 8c0-1.5 1-1.5 1-3M12 8c0-1.5 1-1.5 1-3M16 8c0-1.5 1-1.5 1-3"/></svg>`,
  type: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg>`,
};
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
    <header class="rc-head">
      <h2 id="${r.id}-t"><a href="#${r.id}" data-hl>${esc(r.title)}</a></h2>
      <p class="rc-blurb" data-hl>${esc(r.blurb)}</p>
      <ul class="rc-meta">
        <li>${ICON.time}${mins(r.minutes)}</li>
        <li>${ICON.serves}Serves ${r.serves}</li>
        <li>${ICON.type}${esc(r.type)}</li>
      </ul>
    </header>
    <div class="rc-cols">
      <div class="rc-ing">
        <h3>Ingredients</h3>
        <table><tbody>${r.ingredients.map(([a, i]) => `<tr><td>${esc(a)}</td><td data-hl>${esc(i)}</td></tr>`).join("")}</tbody></table>
        <div class="rc-uses"><h3>Made with</h3><div>${r.products.map(p => `<a href="index.html#product-${p}" style="--c:${PRODUCTS[p].color}"><i></i>${PRODUCTS[p].name}</a>`).join("")}</div></div>
      </div>
      <div class="rc-steps">
        <h3>Steps</h3>
        <ol>${r.steps.map(s => `<li><span data-hl>${esc(s)}</span></li>`).join("")}</ol>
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
function chips(row, key, options) {
  row.innerHTML = [["", "All"], ...options].map(([v, label, color]) =>
    `<button type="button" class="rp-chip" data-v="${v}" aria-pressed="false"${color ? ` style="--c:${color}"` : ""}>${color ? "<i></i>" : ""}${esc(label)}</button>`).join("");
  row.addEventListener("click", e => {
    const b = e.target.closest(".rp-chip");
    if (!b) return;
    state[key] = b.dataset.v; apply(true);
  });
}
chips(madeRow, "made", Object.entries(PRODUCTS).map(([id, p]) => [id, p.name, p.color]));
chips(typeRow, "type", TYPES.map(t => [t, t]));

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
  for (const [row, key] of [[madeRow, "made"], [typeRow, "type"]])
    row.querySelectorAll(".rp-chip").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === state[key]));
  count.textContent = shown === RECIPES.length ? `${shown} recipes` : `${shown} of ${RECIPES.length} recipes`;
  empty.hidden = shown > 0;
  if (push) {   // keep the view in the address, without adding a history step per keystroke
    const p = new URLSearchParams();
    for (const k of ["q", "made", "type"]) if (state[k]) p.set(k, state[k]);
    history.replaceState(null, "", `${location.pathname}${p.size ? `?${p}` : ""}${location.hash}`);
  }
}

query.addEventListener("input", () => { state.q = query.value.trim(); apply(true); });
document.getElementById("rpClear").addEventListener("click", () => { state.q = state.made = state.type = ""; query.value = ""; apply(true); query.focus(); });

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
