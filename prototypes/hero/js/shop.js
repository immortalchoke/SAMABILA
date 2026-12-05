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

import { FLAVORS } from "./hero.js";
import { mountPouch } from "./pouch3d.js";
import { badgeHTML, wireBadges } from "./badges.js";
import { glideTo } from "./nav.js";

// The products, from samabila.com's Shopify store (checked Dec 4, 2026): each one's Shopify
// variant id (used to send the bag to checkout), price and stock. The label says what it is; the
// title is the flavor; the description is a short version of the store's own copy. color: the
// flavor packet's (used behind the pouch in the bag). flavor: links to the hero flavor (for the diet badges).
const STORE = "https://www.samabila.com";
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
        <div class="s-title"><h3>${esc(p.name)}</h3><span class="s-price" data-price>$${p.price.toFixed(2)}</span></div>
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
    card.querySelector(".s-add").addEventListener("click", e => { add(e.currentTarget.dataset.add, out ? +out.textContent : 1, card); if (out) out.textContent = 1; });
  });

  // the 3D pouches load as they come near the screen (the flat picture shows until then)
  const pio = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    pio.unobserve(e.target);
    const el = e.target;
    mountPouch(el, { front: el.dataset.front, back: el.dataset.back, label: el.getAttribute("aria-label") })
      .then(() => el.querySelector(".s-fallback")?.remove()).catch(() => {});
    el.addEventListener("bagflip", ev => el.setAttribute("aria-pressed", ev.detail));
  }), { rootMargin: "300px" });
  grid.querySelectorAll(".s-pouch3d").forEach(el => pio.observe(el));

  // scroll-linked entrance: each product starts lower, tipped back and leaning outward, then settles
  const items = [...grid.children];
  function enter() {
    if (still) return;
    const vh = innerHeight, cols = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
    items.forEach((it, i) => {
      const top = it.getBoundingClientRect().top - (parseFloat(it.style.getPropertyValue("--dy")) || 0);
      const k = Math.pow(1 - Math.min(1, Math.max(0, (vh - top) / (vh * 0.5))), 3);
      const col = i % cols, lean = cols === 1 ? (i % 2 ? 1 : -1) : Math.sign(col - (cols - 1) / 2);
      it.style.setProperty("--dy", k * 160);
      it.style.transform = `perspective(1400px) translateY(${k * 160}px) rotateX(${k * 24}deg) rotateZ(${lean * k * 4}deg)`;
    });
  }
  addEventListener("scroll", () => requestAnimationFrame(enter), { passive: true });
  addEventListener("resize", enter);
  enter();

  // the hero's Shop button: scroll here and point out the flavor you were looking at
  document.getElementById("cta")?.addEventListener("click", e => {
    const id = e.currentTarget.dataset.flavor, card = id && document.getElementById(`shop-${id}`);
    if (!card) return;
    e.preventDefault();
    // fit the whole product (its pouch, which floats a little above it, through the Add row) in
    // the space under the nav: measured from layout, so its entrance animation doesn't throw it off
    let top = 0;
    for (let el = card; el; el = el.offsetParent) top += el.offsetTop;
    const art = card.querySelector(".s-art"), from = top - art.offsetHeight * 0.14, to = top + card.offsetHeight + 16;
    const navBottom = document.querySelector(".tn-dragon-link").getBoundingClientRect().bottom + 12;
    const room = innerHeight - navBottom, h = to - from;
    glideTo(h <= room ? from - navBottom - (room - h) / 2 : from - navBottom);
    card.classList.remove("ping"); void card.offsetWidth; card.classList.add("ping");
  });

  // ---------- bag ----------
  function add(id, qty, card) {
    bag[id] = (bag[id] || 0) + qty;
    store.set("samabila-bag", bag);
    if (!still) flyToBag(card.querySelector(".s-art"), PRODUCTS.find(p => p.id === id));
    const b = card.querySelector(".s-add"); b.textContent = "Added"; b.classList.add("done");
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
  addEventListener("keydown", e => { if (e.key === "Escape" && drawer.classList.contains("open")) close(); });
  foot.querySelector(".b-checkout").addEventListener("click", async () => {
    const items = Object.entries(bag).filter(([, q]) => q > 0);
    if (!items.length) return;
    if (live()) { await pushing; if (cart?.checkoutUrl) { location.href = cart.checkoutUrl; return; } }
    location.href = checkoutLink(items);         // the store's checkout, with these items in the cart
  });

  render();
  if (live()) loadProducts().then(() => { render(); return syncCart(); }).then(render).catch(err => { console.warn("shop", err); });
}
