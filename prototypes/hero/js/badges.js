// Diet badges, shared by the hero and the shop. Each badge is a button. Hover, focus or tap it and a
// rounded card grows out of it to the right (the icon stays put), showing a short title and
// description; it shrinks back when you leave. Styles: .badges / .badge in index.html.
export const BADGES = {
  vegan: { title: "Vegan", text: "Plant-based all the way: no meat, fish, egg or dairy." },
  "gluten-free": { title: "Gluten free", text: "Made without wheat or other gluten ingredients." },
};
export const badgeHTML = list => list.map(id => `
  <button class="badge" type="button" aria-expanded="false" aria-label="${BADGES[id].title}">
    <span class="badge-card"><span class="badge-text"><b>${BADGES[id].title}</b>${BADGES[id].text}</span></span>
    <img src="icons/${id}.svg" alt="">
  </button>`).join("");

// Wire up one row of badges. Returns open(btn, on) so the owner can close them.
export function wireBadges(row) {
  function open(btn, on) {
    for (const b of row.querySelectorAll(".badge")) {
      const o = b === btn && on, card = b.querySelector(".badge-card");
      if (o === (b.getAttribute("aria-expanded") === "true")) continue;
      b.setAttribute("aria-expanded", o);
      card.style.height = o ? `${b.querySelector(".badge-text").scrollHeight}px` : "";
      b.closest(".s-item")?.classList.toggle("badge-open", o);     // in the shop, lift its product above the neighbors
    }
  }
  row.addEventListener("pointerover", e => { const b = e.target.closest(".badge"); if (b && e.pointerType === "mouse") open(b, true); });
  row.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") open(null, false); });
  row.addEventListener("click", e => { const b = e.target.closest(".badge"); if (b) open(b, b.getAttribute("aria-expanded") !== "true"); });
  // keyboard focus opens it; a tap's focus doesn't (the tap's click toggles it instead)
  row.addEventListener("focusin", e => { const b = e.target.closest(".badge"); if (b && b.matches(":focus-visible")) open(b, true); });
  row.addEventListener("focusout", e => { if (!row.contains(e.relatedTarget)) open(null, false); });
  document.addEventListener("pointerdown", e => { if (!row.contains(e.target)) open(null, false); });
  return open;
}
