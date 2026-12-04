// The shop: a shelf of flavor cards and a bag (cart) that checks out through SAMABILA's Shopify store.
//
// Connecting the store: fill in SHOPIFY.domain with the store's myshopify.com address and each
// flavor's product handle (the last part of the product's web address in Shopify, like
// "korean-ramen-seasoning"). Shopify's Storefront API allows products and carts without a token;
// if the store requires one, paste a public Storefront access token from Shopify's Headless
// channel into SHOPIFY.token (it is meant to be public; never put a private token here).
//
// Until the store is connected the shop runs in demo mode: everything works, prices read
// "Price soon", and the bag explains that checkout opens once the store is linked.

import { FLAVORS } from "./hero.js";

export const SHOPIFY = {
  domain: "",                       // e.g. "samabila.myshopify.com"
  token: "",                        // optional public Storefront API token
  version: "2026-10",               // Storefront API version
  handles: { korean: "", chicken: "", lite: "", pho: "", multigrain: "" },
};
const live = () => !!SHOPIFY.domain;
const fmt = (amount, code = "USD") => new Intl.NumberFormat(undefined, { style: "currency", currency: code }).format(+amount);

// ---------- Shopify Storefront API ----------
async function gql(query, variables = {}) {
  const headers = { "Content-Type": "application/json" };
  if (SHOPIFY.token) headers["X-Shopify-Storefront-Access-Token"] = SHOPIFY.token;
  const r = await fetch(`https://${SHOPIFY.domain}/api/${SHOPIFY.version}/graphql.json`, { method: "POST", headers, body: JSON.stringify({ query, variables }) });
  const j = await r.json();
  if (j.errors) throw new Error(j.errors.map(e => e.message).join("; "));
  return j.data;
}
const CART_FIELDS = `id checkoutUrl totalQuantity cost { subtotalAmount { amount currencyCode } }
  lines(first: 50) { nodes { id quantity merchandise { ... on ProductVariant { id } } } }`;

// ---------- the bag ----------
// Lines are kept by flavor: { flavor: quantity }. With Shopify connected, the same lines live in a
// Shopify cart (its id is remembered on this device) and its checkout link opens checkout.
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
                set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
let bag = store.get("samabila-bag") || {}, cart = null, products = {};

async function loadProducts() {
  const ids = Object.entries(SHOPIFY.handles).filter(([, h]) => h);
  if (!ids.length) return;
  const q = `{ ${ids.map(([id, h]) => `${id}: product(handle: ${JSON.stringify(h)}) { title variants(first: 1) { nodes { id availableForSale price { amount currencyCode } } } }`).join("\n")} }`;
  const d = await gql(q);
  for (const [id] of ids) { const v = d[id]?.variants.nodes[0]; if (v) products[id] = { variant: v.id, price: v.price, available: v.availableForSale }; }
}
async function syncCart() {
  // send the bag to Shopify: create the cart, or set each line to the bag's quantity
  const lines = Object.entries(bag).filter(([id, q]) => q > 0 && products[id]);
  if (!cart) {
    const saved = store.get("samabila-cart");
    if (saved) { try { cart = (await gql(`query($id: ID!) { cart(id: $id) { ${CART_FIELDS} } }`, { id: saved })).cart; } catch (e) { cart = null; } }
  }
  if (!cart) {
    if (!lines.length) return;
    cart = (await gql(`mutation($input: CartInput!) { cartCreate(input: $input) { cart { ${CART_FIELDS} } userErrors { message } } }`,
      { input: { lines: lines.map(([id, q]) => ({ merchandiseId: products[id].variant, quantity: q })) } })).cartCreate.cart;
  } else {
    const have = new Map(cart.lines.nodes.map(l => [l.merchandise.id, l]));
    const update = [], add = [];
    for (const id of Object.keys(products)) {
      const q = bag[id] || 0, l = have.get(products[id].variant);
      if (l) { if (l.quantity !== q) update.push({ id: l.id, quantity: q }); }   // 0 removes the line
      else if (q > 0) add.push({ merchandiseId: products[id].variant, quantity: q });
    }
    if (update.length) cart = (await gql(`mutation($c: ID!, $l: [CartLineUpdateInput!]!) { cartLinesUpdate(cartId: $c, lines: $l) { cart { ${CART_FIELDS} } } }`, { c: cart.id, l: update })).cartLinesUpdate.cart;
    if (add.length) cart = (await gql(`mutation($c: ID!, $l: [CartLineInput!]!) { cartLinesAdd(cartId: $c, lines: $l) { cart { ${CART_FIELDS} } } }`, { c: cart.id, l: add })).cartLinesAdd.cart;
  }
  if (cart) store.set("samabila-cart", cart.id);
}

export function initShop(root) {
  const grid = root.querySelector(".s-grid"), drawer = document.getElementById("bag"), bagBtn = document.getElementById("bagBtn");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- cards ----------
  grid.innerHTML = FLAVORS.map(f => `
    <article class="s-card${f.dark ? " dark" : ""}" id="shop-${f.id}" style="--c:${f.color}">
      <div class="s-pouch"><img src="packets/${f.id}-front.webp" alt="SAMABILA ${f.name} pouch" loading="lazy" draggable="false"></div>
      <h3>${f.name}</h3>
      <p class="s-sub">${f.sub}</p>
      ${f.badges.length ? `<p class="s-badges">${f.badges.map(b => `<img src="icons/${b}.svg" alt="${b === "vegan" ? "Vegan" : "Gluten free"}" title="${b === "vegan" ? "Vegan" : "Gluten free"}">`).join("")}</p>` : ""}
      <div class="s-buy">
        <span class="s-price" data-price>${live() ? "" : "Price soon"}</span>
        <div class="s-qty" role="group" aria-label="${f.name} quantity">
          <button type="button" data-step="-1" aria-label="One fewer">−</button><output aria-live="polite">1</output><button type="button" data-step="1" aria-label="One more">+</button>
        </div>
        <button type="button" class="s-add" data-add="${f.id}">Add to bag</button>
      </div>
    </article>`).join("");
  grid.querySelectorAll(".s-card").forEach(card => {
    const out = card.querySelector("output");
    card.querySelectorAll("[data-step]").forEach(b => b.addEventListener("click", () => {
      out.textContent = Math.max(1, Math.min(24, +out.textContent + +b.dataset.step));
    }));
    card.querySelector(".s-add").addEventListener("click", e => { add(e.currentTarget.dataset.add, +out.textContent, card); out.textContent = 1; });
  });

  // cards rise in as the shelf comes into view
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.2 });
  grid.querySelectorAll(".s-card").forEach((c, i) => { c.style.setProperty("--i", i); io.observe(c); });

  // the hero's Shop button: scroll here and point out the flavor you were looking at
  document.getElementById("cta")?.addEventListener("click", e => {
    const id = e.currentTarget.dataset.flavor, card = id && document.getElementById(`shop-${id}`);
    if (!card) return;
    e.preventDefault();
    card.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
    card.classList.remove("ping"); void card.offsetWidth; card.classList.add("ping");
  });

  // ---------- bag ----------
  function add(id, qty, card) {
    bag[id] = (bag[id] || 0) + qty;
    store.set("samabila-bag", bag);
    if (!still) flyToBag(card.querySelector(".s-pouch img"));
    const b = card.querySelector(".s-add"); b.textContent = "Added"; b.classList.add("done");
    setTimeout(() => { b.textContent = "Add to bag"; b.classList.remove("done"); }, 1400);
    render(); push();
  }
  function setQty(id, q) { if (q <= 0) delete bag[id]; else bag[id] = q; store.set("samabila-bag", bag); render(); push(); }
  let pushing = Promise.resolve();
  function push() { if (!live()) return; pushing = pushing.then(syncCart).then(render).catch(err => { console.warn("shop", err); showNote("We couldn't reach the store just now. Your bag is saved; try checkout again in a moment."); }); }

  // a pouch flies from its card into the bag button
  function flyToBag(img) {
    const a = img.getBoundingClientRect(); bagBtn.classList.add("show");
    const b = bagBtn.getBoundingClientRect();
    const f = img.cloneNode(); Object.assign(f.style, { position: "fixed", left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, zIndex: 60, pointerEvents: "none" });
    document.body.append(f);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    f.animate([
      { transform: "translate(0,0) scale(1) rotate(0deg)", opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 140}px) scale(.55) rotate(-12deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(.12) rotate(-20deg)`, opacity: 0.9 },
    ], { duration: 720, easing: "cubic-bezier(.45,0,.25,1)" }).onfinish = () => { f.remove(); bagBtn.animate([{ scale: 1 }, { scale: 1.18 }, { scale: 1 }], { duration: 320, easing: "ease-out" }); };
  }

  const list = drawer.querySelector(".b-list"), foot = drawer.querySelector(".b-foot"), note = drawer.querySelector(".b-note");
  const showNote = t => { note.textContent = t; note.hidden = !t; };
  function render() {
    const ids = Object.keys(bag).filter(id => bag[id] > 0);
    const count = ids.reduce((n, id) => n + bag[id], 0);
    bagBtn.querySelector(".b-count").textContent = count;
    bagBtn.setAttribute("aria-label", `Bag, ${count} item${count === 1 ? "" : "s"}`);
    bagBtn.classList.toggle("show", count > 0 || drawer.classList.contains("open"));
    // prices on the cards
    grid.querySelectorAll(".s-card").forEach(card => {
      const id = card.id.slice(5), p = products[id], el = card.querySelector("[data-price]"), btn = card.querySelector(".s-add");
      if (live()) el.textContent = p ? fmt(p.price.amount, p.price.currencyCode) : "";
      if (p && !p.available) { btn.disabled = true; btn.textContent = "Sold out"; }
    });
    list.innerHTML = ids.length ? ids.map(id => {
      const f = FLAVORS.find(x => x.id === id), p = products[id];
      return `<li style="--c:${f.color}">
        <img src="packets/${id}-front.webp" alt="">
        <div><strong>${f.name}</strong><span>${p ? fmt(p.price.amount * bag[id], p.price.currencyCode) : ""}</span></div>
        <div class="s-qty" role="group" aria-label="${f.name} quantity">
          <button type="button" data-id="${id}" data-d="-1" aria-label="One fewer ${f.name}">−</button><output>${bag[id]}</output><button type="button" data-id="${id}" data-d="1" aria-label="One more ${f.name}">+</button>
        </div></li>`;
    }).join("") : `<li class="empty">Your bag is empty. Pick a flavor.</li>`;
    list.querySelectorAll("[data-d]").forEach(b => b.addEventListener("click", () => setQty(b.dataset.id, (bag[b.dataset.id] || 0) + +b.dataset.d)));
    const sub = cart?.cost?.subtotalAmount;
    foot.querySelector(".b-sub").textContent = live() && sub && ids.length ? `Subtotal ${fmt(sub.amount, sub.currencyCode)}` : "";
    const go = foot.querySelector(".b-checkout");
    go.disabled = !ids.length;
    if (!live()) showNote(ids.length ? "Demo bag: checkout opens once the shop is connected to SAMABILA's Shopify store." : "");
  }

  // open and close; Esc closes, focus goes in and comes back
  let lastFocus = null;
  const open = () => { lastFocus = document.activeElement; drawer.classList.add("open"); drawer.removeAttribute("inert"); drawer.setAttribute("aria-hidden", "false"); bagBtn.classList.add("show"); drawer.querySelector(".b-close").focus(); };
  const close = () => { drawer.classList.remove("open"); drawer.setAttribute("inert", ""); drawer.setAttribute("aria-hidden", "true"); render(); lastFocus?.focus?.(); };
  bagBtn.addEventListener("click", open);
  drawer.querySelector(".b-close").addEventListener("click", close);
  drawer.querySelector(".b-scrim").addEventListener("click", close);
  addEventListener("keydown", e => { if (e.key === "Escape" && drawer.classList.contains("open")) close(); });
  foot.querySelector(".b-checkout").addEventListener("click", async () => {
    if (!live()) return showNote("Demo bag: checkout opens once the shop is connected to SAMABILA's Shopify store.");
    await pushing;
    if (cart?.checkoutUrl) location.href = cart.checkoutUrl;
    else showNote("We couldn't reach the store just now. Try again in a moment.");
  });

  render();
  if (live()) loadProducts().then(() => { render(); return syncCart(); }).then(render).catch(err => { console.warn("shop", err); });
}
