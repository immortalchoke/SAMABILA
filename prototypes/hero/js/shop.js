// The shop: SAMABILA's products floating on the page as 3D stand-up pouches (no color panels;
// hover turns a pouch around, the pointer tilts it), each with a label, name, price, badges,
// quantity and Add to bag, and a bag (cart) that checks out through SAMABILA's Shopify store.
//
// Connecting the store: fill in SHOPIFY.domain with the store's myshopify.com address and each
// flavor's product handle (the last part of the product's web address in Shopify, like
// "korean-ramen-seasoning"). Shopify's Storefront API allows products and carts without a token;
// if the store requires one, paste a public Storefront access token from Shopify's Headless
// channel into SHOPIFY.token (it is meant to be public; never put a private token here).
//
// Checkout works without any of that: the bag sends shoppers to the store's checkout with a
// Shopify cart link (product variant ids and quantities). Filling in SHOPIFY below is optional:
// it adds live prices and stock from the Storefront API.

import { FLAVORS } from "./hero.js?v=261206133123";
import { mountPouch } from "./pouch3d.js?v=261206133123";
import { BADGES, badgeHTML, wireBadges } from "./badges.js?v=261206133123";
import { glideTo } from "./nav.js?v=261206133123";
import { DETAILS, photoURL, productURL } from "./product-details.js?v=261206133123";
import { REVIEWS } from "./reviews.js?v=261206133123";
import { RECIPES } from "./recipes-data.js?v=261206133123";

// The products, from samabila.com's Shopify store (checked Dec 4, 2026): each one's Shopify
// variant id (used to send the bag to checkout), price and stock. The label says what it is; the
// title is the flavor; the description is a short version of the store's own copy. color: the
// flavor packet's (used behind the pouch in the bag). flavor: links to the hero flavor (for the diet badges).
const PRODUCTS = [
  { id: "korean", flavor: "korean", variant: 42180700340412, label: "Instant ramen seasoning", name: "Korean", price: 14.99, color: "#DF5E42",
    note: "Bold and beefy, with a little heat. Great on noodles, tofu, rice and veggies, or as a base for stews and fried rice.", pouch: ["korean-front", "korean-back"] },
  { id: "chicken", flavor: "chicken", variant: 42180776657084, label: "Instant ramen seasoning", name: "Chicken", price: 14.99, color: "#E6B559",
    note: "Chicken with a hint of curry. Our best seller, for noodles and anything that needs a savory boost.", pouch: ["chicken-front", "chicken-back"] },
  { id: "lite", flavor: "lite", variant: 42585194528956, label: "Instant ramen seasoning", name: "Chicken Lite", price: 14.99, color: "#C5CF62",
    note: "Chicken with ginger and garlic. 35% less sodium, and no added salt, sugar or MSG.", pouch: ["lite-front", "lite-back"] },
  { id: "pho", flavor: "pho", variant: 42585196331196, label: "Instant ramen seasoning", name: "Pho", price: 14.99, color: "#814184", labelLight: true,
    note: "Beef-style pho broth in minutes. Just add hot water.", pouch: ["pho-front", "pho-front"] },
  { id: "multigrain", flavor: "multigrain", variant: 44715727913148, label: "Ramen noodles, pack of 6", name: "Multigrain", price: 14.99, color: "#B4A178",
    note: "Air-dried brown rice, buckwheat and millet noodles. Never fried, made in a wheat-free facility.", pouch: ["multigrain-front", "multigrain-front"] },
  { id: "stickers", variant: 42374341558460, label: "Merch", name: "Sticker Pack No. 1", price: 6, color: "#231F20", labelLight: true,
    note: "A limited-edition sticker pack.", art: "shop/smile-character.webp", soldOut: true },
];
import { STORE } from "./product-details.js?v=261206133123";
// checkout: Shopify's cart link opens the store's checkout with these items already in the cart
const checkoutLink = items => `${STORE}/cart/${items.map(([id, q]) => `${PRODUCTS.find(p => p.id === id).variant}:${q}`).join(",")}`;

export const SHOPIFY = {
  domain: "",                       // e.g. "samabila.myshopify.com"
  token: "",                        // optional public Storefront API token
  version: "2026-10",               // Storefront API version
  handles: { korean: "korean-instant-ramen-seasoning", chicken: "chicken-instant-ramen-seasoning",
             lite: "chicken-lite-instant-ramen-seasoning-35-less-sodium", pho: "viet-beef-phở-powder",
             multigrain: "samabila-multigrain-ramen", stickers: "samabila-sticker-pack-no-1" },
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

  // ---------- products ----------
  const esc = t => t.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  grid.innerHTML = PRODUCTS.map((p, i) => {
    const badges = FLAVORS.find(f => f.id === p.flavor)?.badges || [];
    return `
    <article class="s-item" id="shop-${p.id}" style="--i:${i}">
      <div class="s-art">${p.pouch
        ? `<button class="s-pouch3d" type="button" data-front="packets/${p.pouch[0]}.webp" data-back="packets/${p.pouch[1]}.webp" aria-pressed="false"
             aria-label="SAMABILA ${esc(p.name)} packet. Flip to see the back."><img class="s-fallback" src="packets/${p.pouch[0]}.webp" alt=""></button>`
        : `<img class="s-flat" src="${p.art}" alt="" loading="lazy">`}</div>
      <div class="s-info">
        <span class="s-chip">${esc(p.label)}</span>
        <div class="s-title"><h3><a href="#product-${p.id}" data-detail="${p.id}">${esc(p.name)}</a></h3><span class="s-price" data-price>$${p.price.toFixed(2)}</span></div>
        <p class="s-note">${esc(p.note)}</p>
        ${badges.length ? `<div class="badges s-badges">${badgeHTML(badges)}</div>` : ""}
        <div class="s-buy">
          ${p.soldOut ? "" : `<div class="s-qty" role="group" aria-label="${esc(p.name)} quantity">
            <button type="button" data-step="-1" aria-label="One fewer">−</button><output aria-live="polite">1</output><button type="button" data-step="1" aria-label="One more">+</button>
          </div>`}
          <button type="button" class="s-add" data-add="${p.id}" ${p.soldOut ? "disabled" : ""}>${p.soldOut ? "Sold out" : "Add"}</button>
        </div>
      </div>
    </article>`;
  }).join("");
  grid.querySelectorAll(".s-badges").forEach(wireBadges);   // the same expanding badges as the hero
  grid.querySelectorAll(".s-item").forEach(card => {
    const out = card.querySelector("output");
    card.querySelectorAll("[data-step]").forEach(b => b.addEventListener("click", () => {
      out.textContent = Math.max(1, Math.min(24, +out.textContent + +b.dataset.step));
    }));
    card.querySelector(".s-add").addEventListener("click", e => { add(e.currentTarget.dataset.add, out ? +out.textContent : 1, card.querySelector(".s-art"), e.currentTarget); if (out) out.textContent = 1; });
    // a mouse click on the pouch (or the sticker art) opens its details; touch and keyboard still flip it
    card.querySelector(".s-art").addEventListener("click", e => { if (e.pointerType === "mouse") openDetail(card.id.slice(5), true); });
  });

  // the 3D pouches load as they come near the screen (the flat picture shows until then)
  // Phones get a simple flip card made of the two photos instead: phone browsers allow only a few 3D
  // canvases per page (extra bags came up blank until you scrolled away and back), and the 3D cut-out
  // edge looks jagged at phone sizes. The photos are crisp and show right away.
  const coarse = matchMedia("(pointer: coarse)").matches;
  function flipCard(el) {
    el.classList.add("s-flipcard");
    el.querySelector(".s-fallback")?.remove();
    el.insertAdjacentHTML("beforeend", `<span class="s-flip"><img class="s-face" src="${el.dataset.front}" alt=""><img class="s-face s-back" src="${el.dataset.back}" alt=""></span>`);
    const state = { flipped: false, set(f) { state.flipped = f; el.classList.toggle("flipped", f); el.dispatchEvent(new CustomEvent("bagflip", { detail: f })); } };
    el.addEventListener("click", () => state.set(!state.flipped));
    return state;
  }
  function mountOnce(el) {
    if (el.dataset.mounted) return;
    el.dataset.mounted = 1; pio.unobserve(el);
    if (coarse) { el.pouch = flipCard(el); el.addEventListener("bagflip", ev => el.setAttribute("aria-pressed", ev.detail)); return; }
    mountPouch(el, { front: el.dataset.front, back: el.dataset.back, label: el.getAttribute("aria-label") })
      .then(state => { el.pouch = state; el.querySelector(".s-fallback")?.remove(); }).catch(() => {});
    el.addEventListener("bagflip", ev => el.setAttribute("aria-pressed", ev.detail));
  }
  const pio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) mountOnce(e.target); }), { rootMargin: "300px" });
  grid.querySelectorAll(".s-pouch3d").forEach(el => pio.observe(el));

  // scroll-linked entrance: each product starts lower, tipped back and leaning outward, then settles
  const items = [...grid.children];
  let cols = 1;
  const measureCols = () => { cols = getComputedStyle(grid).gridTemplateColumns.split(" ").length; };
  function enter() {
    if (still) return;
    const g = grid.getBoundingClientRect(), vh = innerHeight;
    if (g.top > vh * 1.5 || g.bottom < -vh) return;       // the grid is nowhere near the screen
    items.forEach((it, i) => {
      const top = it.getBoundingClientRect().top - (parseFloat(it.style.getPropertyValue("--dy")) || 0);
      const k = Math.pow(1 - Math.min(1, Math.max(0, (vh - top) / (vh * 0.5))), 3);
      const col = i % cols, lean = cols === 1 ? (i % 2 ? 1 : -1) : Math.sign(col - (cols - 1) / 2);
      it.style.setProperty("--dy", k * 160);
      // settled: no transform at all. Safari on iPhone hid a card left with a flat 3D transform
      // (perspective with zero tilt) once scrolling stopped.
      it.style.transform = k < 0.002 ? "none" : `perspective(1400px) translateY(${k * 160}px) rotateX(${k * 24}deg) rotateZ(${lean * k * 4}deg)`;
    });
  }
  addEventListener("scroll", () => requestAnimationFrame(enter), { passive: true });
  addEventListener("resize", () => { measureCols(); enter(); });
  measureCols(); enter();

  // the hero's Shop button: scroll here and point out the flavor you were looking at
  document.getElementById("cta")?.addEventListener("click", e => {
    const id = e.currentTarget.dataset.flavor, card = id && document.getElementById(`shop-${id}`);
    if (!card) return;
    e.preventDefault();
    // the top of the pouch lands just under the nav, so as much of the description and the Add
    // row as fits shows below it. Measured from layout, so its entrance animation doesn't throw it
    // off; the pouch's top edge sits about 8% down its art box (6% leaves room for its float).
    let top = 0;
    for (let el = card; el; el = el.offsetParent) top += el.offsetTop;
    const art = card.querySelector(".s-art"), pouchTop = top + art.offsetHeight * 0.06;
    const navBottom = document.querySelector(".tn-dragon-link").getBoundingClientRect().bottom + 8;
    glideTo(pouchTop - navBottom);
    card.classList.remove("ping"); void card.offsetWidth; card.classList.add("ping");
  });

  // ---------- bag ----------
  function add(id, qty, art, b) {
    bag[id] = (bag[id] || 0) + qty;
    store.set("samabila-bag", bag);
    if (!still) flyToBag(art, PRODUCTS.find(p => p.id === id));
    b.textContent = "Added"; b.classList.add("done");
    setTimeout(() => { b.textContent = "Add"; b.classList.remove("done"); }, 1400);
    render(); push();
  }
  function setQty(id, q) { if (q <= 0) delete bag[id]; else bag[id] = q; store.set("samabila-bag", bag); render(); push(); }
  let pushing = Promise.resolve();
  function push() { if (!live()) return; pushing = pushing.then(syncCart).then(render).catch(err => { console.warn("shop", err); showNote("We couldn't reach the store just now. Your bag is saved; try checkout again in a moment."); }); }

  // a pouch flies from its card into the bag button
  function flyToBag(art, p) {
    const r = art.getBoundingClientRect(), s = r.width * 0.5;
    const a = { left: r.left + (r.width - s) / 2, top: r.top + (r.height - s) / 2, width: s, height: s };
    const b = bagBtn.getBoundingClientRect();
    const f = new Image(); f.src = p.pouch ? `packets/${p.pouch[0]}.webp` : p.art; f.style.objectFit = "contain";
    Object.assign(f.style, { position: "fixed", left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, zIndex: 60, pointerEvents: "none" });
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
    // prices from Shopify once connected (demo mode keeps the listed prices)
    grid.querySelectorAll(".s-item").forEach(card => {
      const id = card.id.slice(5), p = products[id], el = card.querySelector("[data-price]"), btn = card.querySelector(".s-add");
      if (p) el.textContent = fmt(p.price.amount, p.price.currencyCode);
      if (p && !p.available) { btn.disabled = true; btn.textContent = "Sold out"; }
    });
    if (shown) {
      const p = products[shown], el = sheet.querySelector("[data-price]"), btn = sheet.querySelector(".s-add");
      if (p && el) el.textContent = fmt(p.price.amount, p.price.currencyCode);
      if (p && !p.available && btn) { btn.disabled = true; btn.textContent = "Sold out"; }
    }
    list.innerHTML = ids.length ? ids.map(id => {
      const f = PRODUCTS.find(x => x.id === id), p = products[id];
      const line = p ? fmt(p.price.amount * bag[id], p.price.currencyCode) : fmt(f.price * bag[id]);
      return `<li style="--c:${f.color}">
        <img src="${f.pouch ? `packets/${f.pouch[0]}.webp` : f.art}" alt="">
        <div><strong>${esc(f.name)}</strong><span>${esc(f.label)} · ${line}</span></div>
        <div class="s-qty" role="group" aria-label="${esc(f.name)} quantity">
          <button type="button" data-id="${id}" data-d="-1" aria-label="One fewer ${esc(f.name)}">−</button><output>${bag[id]}</output><button type="button" data-id="${id}" data-d="1" aria-label="One more ${esc(f.name)}">+</button>
        </div></li>`;
    }).join("") : `<li class="empty">Your bag is empty. Pick a flavor.</li>`;
    list.querySelectorAll("[data-d]").forEach(b => b.addEventListener("click", () => setQty(b.dataset.id, (bag[b.dataset.id] || 0) + +b.dataset.d)));
    const sub = cart?.cost?.subtotalAmount;
    const demoSub = ids.reduce((t, id) => t + (PRODUCTS.find(x => x.id === id)?.price || 0) * bag[id], 0);
    foot.querySelector(".b-sub").textContent = !ids.length ? "" : live() && sub ? `Subtotal ${fmt(sub.amount, sub.currencyCode)}` : live() ? "" : `Subtotal ${fmt(demoSub)}`;
    const go = foot.querySelector(".b-checkout");
    go.disabled = !ids.length;
    if (!live()) showNote(ids.length ? "Checkout opens on samabila.com." : "");
  }

  // open and close; Esc closes, focus goes in and comes back
  let lastFocus = null;
  const open = () => { lastFocus = document.activeElement; drawer.classList.add("open"); drawer.removeAttribute("inert"); drawer.setAttribute("aria-hidden", "false"); drawer.querySelector(".b-close").focus(); };
  const close = () => { drawer.classList.remove("open"); drawer.setAttribute("inert", ""); drawer.setAttribute("aria-hidden", "true"); render(); lastFocus?.focus?.(); };
  bagBtn.addEventListener("click", open);
  drawer.querySelector(".b-close").addEventListener("click", close);
  drawer.querySelector(".b-scrim").addEventListener("click", close);
  addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (drawer.classList.contains("open")) close(); else if (shown) closeDetail();
  });
  foot.querySelector(".b-checkout").addEventListener("click", async () => {
    const items = Object.entries(bag).filter(([, q]) => q > 0);
    if (!items.length) return;
    if (live()) { await pushing; if (cart?.checkoutUrl) { location.href = cart.checkoutUrl; return; } }
    location.href = checkoutLink(items);         // the store's checkout, with these items in the cart
  });


  // ---------- product detail sheet ----------
  // Opens from a product's title, its "Details" link, a mouse click on its pouch, or the address
  // #product-<id> (so a detail can be linked to and the back button closes it). The product's own
  // 3D pouch moves into the sheet while it's open and back to its card after, so no second copy runs.
  const sheet = document.getElementById("pd"), stage = sheet.querySelector(".pd-stage"), info = sheet.querySelector(".pd-info"), tail = sheet.querySelector(".pd-tail");
  // stars: five outlines, filled to the rating (4.5 fills four and a half)
  // stars: the Feather star (the site's icon set), as outlines that fill with ink to the rating, a
  // half star filling its left half. The first time a row of stars comes into view, the ink sweeps
  // in from the left, star by star, and each full star gives a little pop as it fills.
  const STAR = `<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>`;
  const stars = n => `<span class="pd-stars" role="img" aria-label="${(+n).toFixed(1)} out of 5 stars">${[0, 1, 2, 3, 4].map(i => {
    const f = Math.min(1, Math.max(0, n - i));
    return `<i class="st"><svg class="st-off" viewBox="0 0 24 24">${STAR}</svg><b style="width:${f * 100}%"><svg class="st-on" viewBox="0 0 24 24">${STAR}</svg></b></i>`;
  }).join("")}</span>`;
  const starIO = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    starIO.unobserve(e.target);
    let delay = 80;
    e.target.querySelectorAll(".st").forEach(st => {
      const b = st.querySelector("b"), f = parseFloat(b.style.width) / 100;
      if (!f) return;
      const d = 210 * f;
      b.animate([{ width: "0%" }, { width: b.style.width }], { duration: d, delay, easing: "ease-in-out", fill: "backwards" });
      if (f === 1) st.animate([{ scale: 1 }, { scale: 1.22 }, { scale: 1 }], { duration: 360, delay: delay + d * 0.7, easing: "cubic-bezier(.3, 1.4, .5, 1)" });
      delay += d * 0.8;
    });
  }), { threshold: 0.6 });
  const watchStars = root => { if (!still) root.querySelectorAll(".pd-stars").forEach(el => starIO.observe(el)); };
  const when = d => new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  let shown = null, moved = null, home = null, pushed = false, from = null;

  function fill(p) {
    const d = DETAILS[p.id] || {}, badges = FLAVORS.find(f => f.id === p.flavor)?.badges || [];
    const i = PRODUCTS.indexOf(p), prev = PRODUCTS[(i + PRODUCTS.length - 1) % PRODUCTS.length], next = PRODUCTS[(i + 1) % PRODUCTS.length];
    const url = d.handle ? productURL(p.id) : STORE;
    const ingredients = d.ingredients ? esc(d.ingredients) : "";
    const facts = [
      d.uses?.length && ["Good on", `<ul class="pd-uses">${d.uses.map(u => `<li>${esc(u)}</li>`).join("")}</ul>`],
      ingredients && ["Ingredients", ingredients],
      d.allergens && ["Allergens", esc(d.allergens)],
      d.facility && ["Made in", esc(d.facility)],
    ].filter(Boolean);
    info.innerHTML = `
      <a class="pd-back" href="#shop" data-close><span aria-hidden="true">←</span> All products</a>
      <span class="s-chip">${esc(p.label)}</span>
      <h2 id="pd-title">${esc(p.name)}</h2>
      <span class="pd-price" data-price>$${p.price.toFixed(2)}</span>
      <p class="pd-about">${esc(d.about || p.note)}</p>
      ${badges.length ? `<ul class="pd-diet" aria-label="Diet">${badges.map(b => `
        <li><img src="icons/${b}.svg" alt=""><div><strong>${BADGES[b].title}</strong><span>${esc(d.diet?.[b] || BADGES[b].text)}</span></div></li>`).join("")}
      </ul>` : ""}
      <div class="s-buy">
        ${p.soldOut ? "" : `<div class="s-qty" role="group" aria-label="${esc(p.name)} quantity">
          <button type="button" data-step="-1" aria-label="One fewer">−</button><output aria-live="polite">1</output><button type="button" data-step="1" aria-label="One more">+</button>
        </div>`}
        <button type="button" class="s-add" ${p.soldOut ? "disabled" : ""}>${p.soldOut ? "Sold out" : "Add to bag"}</button>
      </div>
      ${d.reviews ? `<a class="pd-rating" href="#pd-reviews" data-to-reviews>${stars(d.reviews.average)}<span>${d.reviews.average.toFixed(1)} · ${d.reviews.count} reviews</span></a>` : ""}
      ${facts.length ? `<dl class="pd-facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>` : ""}
      <div class="pd-photos" aria-label="Photos from samabila.com"></div>`;
    // reviews and the previous/next links run the full width, under both columns
    // recipes that use this product (only shown when there are some)
    const recipes = RECIPES.filter(r => r.products.includes(p.id));
    const recipeColor = r => PRODUCTS.find(x => x.id === r.products[0])?.color || "#F3EEE6";
    tail.innerHTML = `
      ${recipes.length ? `<section class="pd-recipes" aria-labelledby="pd-rc-title">
        <div class="pd-sec-head">
          <h3 id="pd-rc-title">Recipes</h3>
          <div class="pd-rc-arrows" hidden>
            <button type="button" data-rc="-1" aria-label="Previous recipes"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6"/></svg></button>
            <button type="button" data-rc="1" aria-label="More recipes"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6l6 6-6 6"/></svg></button>
          </div>
        </div>
        <ul class="pd-rc-list">${recipes.map(r => `
          <li><a class="pd-rc" href="recipes.html#${r.id}">
            <span class="pd-rc-photo" style="--c:${recipeColor(r)}">${r.photo ? `<img class="photo" src="${esc(r.photo)}" alt="">` : `<img src="recipes/placeholder.svg" alt="">`}</span>
            <span class="pd-rc-body">
              <strong>${esc(r.title)}</strong>
              <span class="pd-rc-meta">${r.minutes} min · ${esc(r.type)}</span>
            </span>
          </a></li>`).join("")}
        </ul>
      </section>` : ""}
      ${d.reviews ? `<section class="pd-reviews" id="pd-reviews" aria-labelledby="pd-rev-title">
        <div class="pd-rev-sum">
          <h3 id="pd-rev-title">Reviews</h3>
          <p class="pd-rev-avg">${d.reviews.average.toFixed(1)}</p>
          ${stars(d.reviews.average)}
          <p class="pd-rev-count">${d.reviews.count} reviews</p>
          <ul class="pd-rev-bars" aria-label="Reviews by star rating">${[5, 4, 3, 2, 1].map(n => {
            const k = (REVIEWS[p.id] || []).filter(r => r.stars === n).length, all = (REVIEWS[p.id] || []).length || 1;
            return `<li><span>${n}<svg viewBox="0 0 24 24" aria-hidden="true">${STAR}</svg></span><i><b style="width:${k / all * 100}%"></b></i><span>${k}</span></li>`;
          }).join("")}</ul>
          <a class="pd-rev-btn" href="${url}" target="_blank" rel="noopener">Write a review</a>
        </div>
        <div class="pd-rev-main">
          <ul class="pd-rev-list"></ul>
          <nav class="pd-pages" aria-label="Review pages"></nav>
        </div>
      </section>` : ""}
      <nav class="pd-nav" aria-label="Other products">
        <button type="button" data-go="${prev.id}"><small>Previous</small><strong>${esc(prev.name)}</strong></button>
        <button type="button" data-go="${next.id}"><small>Next</small><strong>${esc(next.name)}</strong></button>
      </nav>`;
    // the recipes row scrolls sideways; arrows show when it's wider than the sheet
    const row = tail.querySelector(".pd-rc-list"), arrows = tail.querySelector(".pd-rc-arrows");
    if (row) {
      const sync = () => {
        const over = row.scrollWidth > row.clientWidth + 4;
        arrows.hidden = !over;
        arrows.querySelector('[data-rc="-1"]').disabled = row.scrollLeft < 4;
        arrows.querySelector('[data-rc="1"]').disabled = row.scrollLeft > row.scrollWidth - row.clientWidth - 4;
      };
      arrows.addEventListener("click", e => {
        const b = e.target.closest("[data-rc]"); if (!b) return;
        row.scrollBy({ left: +b.dataset.rc * row.clientWidth * 0.8, behavior: still ? "auto" : "smooth" });
      });
      row.addEventListener("scroll", sync, { passive: true });
      requestAnimationFrame(sync);
    }
    if (d.reviews) showReviews(p.id, 1, false);
    watchStars(info); watchStars(tail);
    info.querySelector("[data-to-reviews]")?.addEventListener("click", e => {
      e.preventDefault();
      const r = sheet.querySelector("#pd-reviews"), cap = sheet.querySelector(".pd-cap").offsetHeight;
      sheet.scrollTo({ top: r.getBoundingClientRect().top - sheet.getBoundingClientRect().top + sheet.scrollTop - cap, behavior: still ? "auto" : "smooth" });
    });
    // the store's photos load from Shopify's image server; any that can't load just drop out
    const strip = info.querySelector(".pd-photos");
    (d.photos || []).slice(p.pouch ? 1 : 0).forEach(src => {
      const img = new Image(); img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.referrerPolicy = "no-referrer";
      img.onerror = () => img.remove(); img.src = photoURL(src) + (src.includes("?") ? "&" : "?") + "width=480";
      strip.append(img);
    });
    const out = info.querySelector("output");
    info.querySelectorAll("[data-step]").forEach(b => b.addEventListener("click", () => { out.textContent = Math.max(1, Math.min(24, +out.textContent + +b.dataset.step)); }));
    info.querySelector(".s-add").addEventListener("click", e => {
      add(p.id, out ? +out.textContent : 1, stage, e.currentTarget);
      setTimeout(() => { if (shown === p.id) e.currentTarget.textContent = "Add to bag"; }, 1450);
      if (out) out.textContent = 1;
    });
    info.querySelector("[data-close]").addEventListener("click", e => { e.preventDefault(); closeDetail(); });
    tail.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => openDetail(b.dataset.go, false, true)));
  }

  // reviews, a page at a time (6 per page: three rows of two on wide screens)
  const PER_PAGE = 6;
  function showReviews(id, page, jump) {
    const all = REVIEWS[id] || [], pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
    page = Math.min(pages, Math.max(1, page));
    const list = tail.querySelector(".pd-rev-list"), nav = tail.querySelector(".pd-pages");
    list.innerHTML = all.slice((page - 1) * PER_PAGE, page * PER_PAGE).map(r => `
      <li>
        <div class="pd-rev-top">${stars(r.stars)}<time datetime="${r.date}">${when(r.date)}</time></div>
        ${r.title && !r.text.startsWith(r.title.replace(/[.!]+$/, "")) ? `<strong>${esc(r.title)}</strong>` : ""}
        <p>${esc(r.text)}</p>
        <span class="pd-rev-name">${esc(r.name)}</span>
      </li>`).join("");
    list.querySelectorAll("li").forEach(li => {
      const t = li.querySelector("p");
      li.classList.add("long");            // long reviews fold at 5 lines, with a button to read the rest
      if (t.scrollHeight <= t.clientHeight + 2) { li.classList.remove("long"); return; }
      const more = document.createElement("button"); more.type = "button"; more.className = "pd-rev-more"; more.textContent = "Read more";
      more.addEventListener("click", () => { li.classList.toggle("open"); more.textContent = li.classList.contains("open") ? "Show less" : "Read more"; });
      t.after(more);
    });
    // pagination: previous, page numbers, next (hidden when everything fits on one page)
    const first = (page - 1) * PER_PAGE + 1, last = Math.min(all.length, page * PER_PAGE);
    nav.hidden = pages < 2;
    nav.innerHTML = pages < 2 ? "" : `
      <span class="pd-pages-of">${first}–${last} of ${all.length}</span>
      <div class="pd-pages-btns">
        <button type="button" data-page="${page - 1}" aria-label="Previous page" ${page === 1 ? "disabled" : ""}>‹</button>
        ${Array.from({ length: pages }, (_, i) => `<button type="button" data-page="${i + 1}" ${i + 1 === page ? 'aria-current="page"' : ""} aria-label="Page ${i + 1}">${i + 1}</button>`).join("")}
        <button type="button" data-page="${page + 1}" aria-label="Next page" ${page === pages ? "disabled" : ""}>›</button>
      </div>`;
    nav.querySelectorAll("[data-page]").forEach(b => b.addEventListener("click", () => showReviews(id, +b.dataset.page, true)));
    watchStars(list);
    if (jump) {   // keep the top of the reviews in view when the page changes, and move focus to the new page
      const sec = tail.querySelector(".pd-reviews"), cap = sheet.querySelector(".pd-cap").offsetHeight;
      const top = sec.getBoundingClientRect().top - sheet.getBoundingClientRect().top + sheet.scrollTop - cap;
      if (sheet.scrollTop > top) sheet.scrollTo({ top, behavior: still ? "auto" : "smooth" });
      nav.querySelector('[aria-current="page"]')?.focus({ preventScroll: true });
    }
  }

  // the pouch (or sticker picture) goes into the sheet, and back to its card when done
  function borrow(p) {
    giveBack();
    const card = document.getElementById(`shop-${p.id}`);
    home = card.querySelector(".s-art");
    moved = home.querySelector(".s-pouch3d, .s-flat");
    if (moved.classList.contains("s-pouch3d")) { mountOnce(moved); moved.pouch?.set?.(false); }   // front side first
    stage.style.setProperty("--i", PRODUCTS.indexOf(p));
    stage.append(moved);
  }
  function giveBack() { if (moved && home) home.append(moved); moved = home = null; }

  function openDetail(id, push, swap) {
    const p = PRODUCTS.find(x => x.id === id);
    if (!p) return;
    if (!shown) from = id;
    fill(p); borrow(p);
    shown = id;
    sheet.scrollTop = 0;
    if (push) { history.pushState({ pd: id }, "", `#product-${id}`); pushed = true; }
    else if (swap || location.hash !== `#product-${id}`) history.replaceState(history.state, "", `#product-${id}`);
    if (!sheet.classList.contains("open")) {
      sheet.classList.add("open"); sheet.removeAttribute("inert"); sheet.setAttribute("aria-hidden", "false");
      document.documentElement.classList.add("pd-open"); dispatchEvent(new Event("pdtoggle"));
      lastSheetFocus = document.activeElement;
    }
    info.querySelector("h2").setAttribute("tabindex", "-1");
    info.querySelector("h2").focus({ preventScroll: true });   // screen readers start at the product name
    document.title = `${p.name} · SAMABILA`;
    render();
  }
  let lastSheetFocus = null;
  const baseTitle = document.title;
  addEventListener("closedetail", () => closeDetail(false, true));   // a nav link was used while the sheet was open
  // leaving: closed by a nav link, so no jump back to the product card (the link decides where to go)
  function closeDetail(fromHistory, leaving = false) {
    if (!shown) return;
    const id = shown;
    shown = null;
    sheet.classList.remove("open"); sheet.setAttribute("inert", ""); sheet.setAttribute("aria-hidden", "true");
    document.documentElement.classList.remove("pd-open"); dispatchEvent(new Event("pdtoggle"));
    document.title = baseTitle;
    // if you browsed to another product in the sheet, the page waits at that product's card
    const card = document.getElementById(`shop-${id}`);
    if (!leaving && id !== from && card) {
      let top = 0; for (let el = card; el; el = el.offsetParent) top += el.offsetTop;
      setTimeout(() => scrollTo({ top: top - innerHeight * 0.18, behavior: "instant" }));   // after the back button's own scroll restore
    }
    setTimeout(() => { if (!shown) giveBack(); }, still ? 0 : 320);   // after the sheet fades
    if (!fromHistory) { if (pushed && !leaving) history.back(); else history.replaceState(null, "", leaving ? location.pathname + location.search : "#shop"); }
    pushed = false;
    if (!leaving) (id === from ? lastSheetFocus : card?.querySelector("h3 a"))?.focus?.({ preventScroll: true });
  }

  grid.addEventListener("click", e => {
    const a = e.target.closest("[data-detail]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); openDetail(a.dataset.detail, true);
  });
  const route = () => {
    const m = location.hash.match(/^#product-([\w-]+)$/);
    if (m && m[1] !== shown) openDetail(m[1]);
    else if (!m && shown) closeDetail(true);
  };
  addEventListener("popstate", () => { pushed = false; route(); });
  addEventListener("hashchange", route);

  render();
  route();
  if (live()) loadProducts().then(() => { render(); return syncCart(); }).then(render).catch(err => { console.warn("shop", err); });
}
