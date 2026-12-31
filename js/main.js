/* ===== Yuki Colours: page behaviour. Prices, colours and phone number are in products.js ===== */
{
  const $ = (id) => document.getElementById(id);
  const bySlug = Object.fromEntries(COLOURS.map((c) => [c.slug, c]));
  const byCode = Object.fromEntries(COLOURS.map((c) => [c.code, c]));
  const packsOf = (c) => c.packs || SHOP.packs; // White has its own size and price
  const sizesOf = (c) => Object.keys(packsOf(c));
  const weight = (size) => `${size} (approx)`;
  const rupee = (n) => "₹" + n.toLocaleString("en-IN");
  const photo = (c) => `images/colours/${c.slug}.jpg`;
  const powder = (c) => `background:${c.hex} url(images/texture/${c.slug}.jpg)`;

  let toastTimer;
  function toast(text) {
    $("toast").textContent = text;
    $("toast").classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("is-on"), 2400);
  }

  /* ---------- Rangoli drawing ---------- */
  const petal = (r0, r1, w) => {
    const l = r1 - r0, a = r0 + l * 0.3, b = r1 - l * 0.22;
    return `M${r0} 0C${a} ${-w * 0.72} ${b} ${-w * 0.6} ${r1} 0C${b} ${w * 0.6} ${a} ${w * 0.72} ${r0} 0Z`;
  };
  const around = (n, d, offset = 0) =>
    Array.from({ length: n }, (_, i) => `<path d="${d}" transform="rotate(${offset + (360 / n) * i})"/>`).join("");

  // Listed from the outside in, which is also the order they are painted.
  const RINGS = [
    ["Outer petals", around(16, petal(190, 284, 62), 11.25)],
    ["Outer circle", `<circle r="216"/>`],
    ["Back petals", around(8, petal(70, 212, 104), 22.5)],
    ["Front petals", around(8, petal(70, 236, 112))],
    ["Petal hearts", around(8, petal(118, 204, 44))],
    ["Inner circle", `<circle r="94"/>`],
    ["Flower", around(8, petal(24, 90, 46), 22.5)],
    ["Centre", `<circle r="27"/>`],
  ];
  const DOTS = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8;
    return `<circle cx="${(Math.cos(a) * 262).toFixed(1)}" cy="${(Math.sin(a) * 262).toFixed(1)}" r="5.5"/>`;
  }).join("");

  function drawRangoli(rings, interactive) {
    const defs = interactive
      ? `<defs>${COLOURS.map((c) => `<pattern id="p-${c.slug}" width="150" height="150" patternUnits="userSpaceOnUse"><rect width="150" height="150" fill="${c.hex}"/><image href="images/texture/${c.slug}.jpg" width="150" height="150"/></pattern>`).join("")}</defs>`
      : "";
    const paint = (s) => (!s ? "#35343c" : interactive ? `url(#p-${s})` : bySlug[s].hex);
    const body = RINGS.map(([name, shape], i) => {
      const s = rings[i];
      const attrs = interactive
        ? `data-ring="${i}" tabindex="0" role="button" aria-label="${name}: ${s ? bySlug[s].name : "empty"}"`
        : "";
      return `<g class="ring" fill="${paint(s)}" ${attrs}>${shape}</g>`;
    }).join("");
    return `<svg viewBox="-292 -292 584 584" ${interactive ? 'role="group" aria-label="Rangoli to colour in"' : 'aria-hidden="true"'}>${defs}${body}<g class="pulli">${DOTS}</g></svg>`;
  }

  /* ---------- Try a rangoli ---------- */
  let rings = [...SETS[0].rings];
  let brush = "magenta";

  function showRangoli() {
    const focused = document.activeElement?.dataset?.ring;
    $("rangoli").innerHTML = drawRangoli(rings, true);
    if (focused !== undefined) $("rangoli").querySelector(`[data-ring="${focused}"]`).focus();
    const n = new Set(rings.filter(Boolean)).size;
    $("addRangoli").disabled = !n;
    $("addRangoli").textContent = n ? `Add ${n === 1 ? "this colour" : `these ${n} colours`} to cart` : "Add these colours to cart";
  }
  function showBrush() {
    const c = bySlug[brush];
    $("picked").textContent = `${c.name}, ${c.code}, ${c.hex}`;
    for (const b of $("palette").children) b.setAttribute("aria-pressed", b.dataset.slug === brush);
  }
  function fillRing(el) {
    const ring = el.closest("[data-ring]");
    if (!ring) return;
    rings[ring.dataset.ring] = brush;
    $("rangoli").classList.remove("is-new"); // they have got the idea
    showRangoli();
  }
  $("palette").innerHTML = COLOURS.map((c) =>
    `<button type="button" class="chip" data-slug="${c.slug}" style="${powder(c)}" title="${c.name} ${c.code}" aria-label="${c.name}, ${c.code}"></button>`).join("");
  $("palette").addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (b) { brush = b.dataset.slug; showBrush(); }
  });
  $("rangoli").classList.add("is-new");
  $("rangoli").addEventListener("click", (e) => fillRing(e.target));
  $("rangoli").addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fillRing(e.target); }
  });
  $("shuffle").addEventListener("click", () => {
    const pool = COLOURS.map((c) => c.slug).sort(() => Math.random() - 0.5).slice(0, 5);
    rings = RINGS.map((_, i) => pool[i % pool.length]); // neighbours always differ
    showRangoli();
  });
  $("clear").addEventListener("click", () => { rings = RINGS.map(() => null); showRangoli(); });
  $("addRangoli").addEventListener("click", () => addMany(rings));

  /* ---------- Header colour menu ---------- */
  const nav = $("nav"), drop = $("drop");
  const setDrop = (open) => { drop.classList.toggle("is-open", open); $("dropBtn").setAttribute("aria-expanded", open); };
  const setNav = (open) => { nav.classList.toggle("is-open", open); $("menuBtn").setAttribute("aria-expanded", open); if (!open) setDrop(false); };

  $("dropMenu").innerHTML = COLOURS.map((c) =>
    `<a href="#${c.slug}"><img src="${photo(c)}" alt="" loading="lazy" width="48" height="48" /><span><b>${c.name}</b><small>${c.code}, ${c.hex}</small></span></a>`).join("");
  $("dropBtn").addEventListener("click", () => setDrop(!drop.classList.contains("is-open")));
  $("menuBtn").addEventListener("click", () => setNav(!nav.classList.contains("is-open")));
  nav.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a) return;
    if (a.closest("#dropMenu")) { family = "all"; query = ""; $("search").value = ""; showGrid(); } // the card must be on the page to jump to it
    setNav(false);
  });
  document.addEventListener("click", (e) => { if (!e.target.closest(".header")) setNav(false); else if (!e.target.closest("#drop")) setDrop(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (drop.classList.contains("is-open")) { setDrop(false); $("dropBtn").focus(); }
    else if (nav.classList.contains("is-open")) { setNav(false); $("menuBtn").focus(); }
  });

  /* ---------- Colour menu ---------- */
  let family = "all", query = "";
  const chosen = {}; // pack size picked per colour, kept while filtering
  const MAX = 99; // most packets of one colour and size

  $("grid").innerHTML = COLOURS.map((c) => `
    <article class="card" id="${c.slug}" data-code="${c.code}">
      <div class="card__img"><img src="${photo(c)}" alt="Bag of ${c.name.toLowerCase()} rangoli powder" loading="lazy" width="640" height="800" /></div>
      <h3>${c.name}</h3>
      <div class="codes"><b>${c.code}</b><button type="button" class="hex" data-hex="${c.hex}" aria-label="Copy shade code ${c.hex}"><i style="background:${c.hex}"></i>${c.hex}</button></div>
      ${sizesOf(c).length === 1 ? "" : `<div class="sizes" role="group" aria-label="Pack size">${sizesOf(c).map((s, i) => `<button type="button" class="size" data-size="${s}" aria-pressed="${i === 0}">${s}</button>`).join("")}</div>`}
      <p class="pack"><span class="pack__size">${weight(sizesOf(c)[0])}</span><span class="price">${rupee(packsOf(c)[sizesOf(c)[0]])}</span></p>
      <div class="buy"><div class="step" role="group" aria-label="Packets of ${c.name}"><button type="button" data-count="-1" aria-label="One less" disabled>−</button><span class="count" aria-live="polite">0</span><button type="button" data-count="1" aria-label="One more">+</button></div><button type="button" class="btn btn--main" data-add aria-label="Add ${c.name} to cart">Add</button></div>
    </article>`).join("");

  function showGrid() {
    const q = query.trim().toLowerCase();
    const plain = q.replace(/[\s-]/g, "");
    let shown = 0;
    for (const card of $("grid").children) {
      const c = byCode[card.dataset.code];
      const hit = !q || c.name.toLowerCase().includes(q) || c.hex.toLowerCase().includes(q) ||
        FAMILIES[c.family].toLowerCase().includes(q) || c.code.toLowerCase().replace("-", "").includes(plain);
      card.hidden = !(hit && (family === "all" || c.family === family));
      card.style.display = card.hidden ? "none" : "";
      if (!card.hidden) shown++;
    }
    $("empty").hidden = shown > 0;
    for (const t of $("tabs").children) t.setAttribute("aria-pressed", t.dataset.family === family);
  }
  $("tabs").innerHTML = Object.entries(FAMILIES).map(([k, v]) => `<button type="button" class="tab" data-family="${k}">${v}</button>`).join("");
  $("tabs").addEventListener("click", (e) => { const t = e.target.closest(".tab"); if (t) { family = t.dataset.family; showGrid(); } });
  $("search").addEventListener("input", (e) => { query = e.target.value; if (query) family = "all"; showGrid(); });

  // The counter on each card is the number of packets in the cart, so the two always agree.
  const sizeOn = (c) => chosen[c.code] || sizesOf(c)[0];
  function showCounts() {
    for (const card of $("grid").children) {
      const c = byCode[card.dataset.code], n = qtyOf(c.code, sizeOn(c)), count = card.querySelector(".count");
      if (count.textContent !== String(n)) count.textContent = n; // only real changes are read out
      card.querySelector('[data-count="-1"]').disabled = n === 0;
      card.querySelector(".step").classList.toggle("is-on", n > 0);
    }
  }
  $("grid").addEventListener("click", async (e) => {
    const card = e.target.closest(".card"), btn = e.target.closest("button");
    if (!card || !btn) return;
    const c = byCode[card.dataset.code];
    if (btn.dataset.size) {
      chosen[c.code] = btn.dataset.size;
      for (const b of card.querySelectorAll(".size")) b.setAttribute("aria-pressed", b === btn);
      card.querySelector(".pack__size").textContent = weight(btn.dataset.size);
      card.querySelector(".price").textContent = rupee(packsOf(c)[btn.dataset.size]);
      showCounts();
    } else if (btn.dataset.hex) {
      try { await navigator.clipboard.writeText(c.hex); toast(`${c.hex} copied`); }
      catch { toast(`${c.name} is ${c.hex}`); }
    } else {
      // Add and + put one more packet in the cart; - takes one out.
      const size = sizeOn(c), n = qtyOf(c.code, size) + Number(btn.dataset.count || 1);
      const ok = setQty(c.code, size, n);
      saveCart();
      if (ok) toast(n ? `${c.name}: ${n} ${n === 1 ? "packet" : "packets"} in cart` : `${c.name} removed from cart`);
      if (!n) card.querySelector("[data-add]").focus(); // - is now switched off
    }
  });

  /* ---------- Colour sets ---------- */
  $("setsGrid").innerHTML = SETS.map((s, i) => `
    <article class="set">
      <div class="set__art">${drawRangoli(s.rings, false)}</div>
      <div class="set__body">
        <h3>${s.name}</h3><p>${s.note}</p>
        <ul>${[...new Set(s.rings)].map((x) => `<li><i style="background:${bySlug[x].hex}"></i>${bySlug[x].name}<span>${bySlug[x].code}</span></li>`).join("")}</ul>
        <div class="set__cta"><button type="button" class="btn btn--main" data-set="${i}" data-do="add">Add set to cart</button><button type="button" class="btn btn--line" data-set="${i}" data-do="try">Try in the rangoli</button></div>
      </div>
    </article>`).join("");
  $("setsGrid").addEventListener("click", (e) => {
    const b = e.target.closest("[data-set]");
    if (!b) return;
    const set = SETS[b.dataset.set];
    if (b.dataset.do === "add") return addMany(set.rings);
    rings = [...set.rings];
    showRangoli();
    $("try").scrollIntoView();
  });

  /* ---------- Cart, saved on this device ---------- */
  const KEY = "yuki-colours-cart";
  let cart = [];
  try {
    cart = JSON.parse(localStorage.getItem(KEY) || "[]")
      .filter((l) => byCode[l.code] && packsOf(byCode[l.code])[l.size] !== undefined && Number.isInteger(l.qty) && l.qty > 0);
  } catch { cart = []; }

  const lineOf = (code, size) => cart.findIndex((l) => l.code === code && l.size === size);
  const qtyOf = (code, size) => cart[lineOf(code, size)]?.qty || 0;
  // Every change to the cart goes through here. Returns false if the limit was reached.
  function setQty(code, size, n) {
    const i = lineOf(code, size);
    if (n > MAX && n > qtyOf(code, size)) { toast(`For more than ${MAX} packets, write it in the message box in your cart`); return false; }
    if (n < 1) { if (i >= 0) cart.splice(i, 1); }
    else if (i >= 0) cart[i].qty = n;
    else cart.push({ code, size, qty: n });
    return true;
  }
  function addMany(slugs) {
    const list = [...new Set(slugs.filter(Boolean))];
    const ok = list.map((s) => { const c = bySlug[s], z = sizesOf(c)[0]; return setQty(c.code, z, qtyOf(c.code, z) + 1); });
    saveCart();
    if (ok.every(Boolean)) toast(`${list.length} ${list.length === 1 ? "colour" : "colours"} added, 1 packet each`);
  }
  const priceOf = (l) => packsOf(byCode[l.code])[l.size];
  const total = () => cart.reduce((sum, l) => sum + priceOf(l) * l.qty, 0);

  function saveCart() {
    try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch { /* private mode: the cart lasts for this visit */ }
    showCart();
  }
  // A custom order can be sent on its own, without any packets in the cart.
  const NOTE_KEY = "yuki-colours-note";
  const note = () => $("orderNote").value.trim();
  const PLACES = { elegance: "Elegance Apartments", near: "Within 2 km" };
  const place = () => document.querySelector("[name=where]:checked")?.value;
  // Rupees still needed for free delivery. Only for "Within 2 km"; a custom order on its own has no price yet.
  const shortBy = () => (place() === "near" && cart.length ? Math.max(0, SHOP.minOrder - total()) : 0);
  const showCheckout = () => {
    const short = shortBy();
    $("checkout").disabled = !cart.length && !note();
    $("cartMin").hidden = !short;
    $("cartMin").textContent = short ? `Delivery charges may apply on orders below ${rupee(SHOP.minOrder)}. We will let you know on WhatsApp. Add ${rupee(short)} more for free delivery.` : "";
    $("cartNote").textContent = (SHOP.pricesAreSamples ? "Sample prices. " : "") + (note() ? "Your custom request is not in this total. We confirm its price on WhatsApp. " : "");
    $("custFlat").placeholder = place() === "near" ? "House no., street" : "e.g. B2-117";
  };
  try { $("orderNote").value = localStorage.getItem(NOTE_KEY) || ""; } catch { /* private mode */ }
  $("orderNote").addEventListener("input", () => {
    try { localStorage.setItem(NOTE_KEY, $("orderNote").value); } catch { /* private mode */ }
    showCheckout();
  });

  // Place, name and flat or house number, remembered on this device for the next order.
  const WHO = ["custName", "custFlat"];
  const WHO_KEY = "yuki-colours-customer";
  const who = (id) => $(id).value.trim();
  const showMissing = (id, missing) => { $(id).setAttribute("aria-invalid", missing); $(id + "Err").hidden = !missing; };
  try {
    const saved = JSON.parse(localStorage.getItem(WHO_KEY) || "{}") || {};
    for (const id of WHO) if (typeof saved[id] === "string") $(id).value = saved[id];
    for (const r of document.getElementsByName("where")) r.checked = r.value === saved.where;
  } catch { /* private mode */ }
  function saveWho() {
    try { localStorage.setItem(WHO_KEY, JSON.stringify({ where: place(), ...Object.fromEntries(WHO.map((k) => [k, $(k).value])) })); } catch { /* private mode */ }
  }
  for (const id of WHO) $(id).addEventListener("input", () => {
    if (who(id)) showMissing(id, false);
    saveWho();
  });
  $("where").addEventListener("change", () => { showMissing("where", false); saveWho(); showCheckout(); });

  function showCart() {
    showCounts();
    const count = cart.reduce((n, l) => n + l.qty, 0);
    $("cartCount").textContent = count;
    $("cartBtn").setAttribute("aria-label", `Open cart, ${count} ${count === 1 ? "pack" : "packs"}`);
    $("cartTotal").textContent = rupee(total());
    showCheckout();
    $("cartItems").innerHTML = !count
      ? `<li class="none">Your cart is empty. Pick a few colours from the menu, or write a custom order below.</li>`
      : cart.map((l, i) => {
          const c = byCode[l.code];
          return `<li><img src="${photo(c)}" alt="" />
            <div><h3>${c.name}</h3><small>${c.code}, ${weight(l.size)}, ${rupee(priceOf(l))}</small>
              <div class="qty"><button type="button" data-i="${i}" data-step="-1" aria-label="One less ${c.name}">−</button><span>${l.qty}</span><button type="button" data-i="${i}" data-step="1" aria-label="One more ${c.name}">+</button></div></div>
            <div class="cart__end">${rupee(priceOf(l) * l.qty)}<button type="button" class="remove" data-i="${i}" data-step="0" aria-label="Remove ${c.name}">Remove</button></div></li>`;
        }).join("");
  }
  $("cartItems").addEventListener("click", (e) => {
    const b = e.target.closest("[data-step]");
    if (!b) return;
    const { i, step } = b.dataset, line = cart[i];
    setQty(line.code, line.size, step === "0" ? 0 : line.qty + Number(step));
    saveCart();
    // The list was redrawn, so put keyboard focus back where it was.
    ($("cartItems").querySelector(`[data-i="${i}"][data-step="${step}"]`) || $("cartClose")).focus();
  });
  $("cartBtn").addEventListener("click", () => { setNav(false); $("cart").showModal(); });
  $("cartClose").addEventListener("click", () => $("cart").close());
  $("cart").addEventListener("click", (e) => { if (e.target === $("cart")) $("cart").close(); });

  $("checkout").addEventListener("click", () => {
    const missing = WHO.filter((id) => !who(id));
    for (const id of WHO) showMissing(id, missing.includes(id));
    showMissing("where", !place());
    // Bring the first gap to the middle of the cart, so its message shows too.
    const goTo = (id) => { $(id).scrollIntoView({ block: "center" }); $(id).focus({ preventScroll: true }); };
    if (!place()) return goTo("whereElegance");
    if (missing.length) return goTo(missing[0]);
    const lines = cart.map((l) => {
      const c = byCode[l.code];
      return `• ${c.code} ${c.name}, ${weight(l.size)} x ${l.qty} = ${rupee(priceOf(l) * l.qty)}`;
    });
    const parts = [];
    if (cart.length) {
      parts.push(`Hi ${SHOP.name}, I would like to order:\n${lines.join("\n")}`);
      parts.push(`Total: ${rupee(total())}${SHOP.pricesAreSamples ? " (sample prices, please confirm)" : ""}`);
      if (note()) parts.push(`Custom order / message:\n${note()}`);
    } else {
      parts.push(`Hi ${SHOP.name}, I have a custom order / message:\n${note()}`);
    }
    parts.push(`Deliver to: ${PLACES[place()]}\nName: ${who("custName")}\nFlat / House No: ${who("custFlat")}`);
    parts.push(`Please confirm stock${note() ? ", price for the custom request" : ""} and ${shortBy() ? `delivery charges (order is below ${rupee(SHOP.minOrder)})` : "delivery"}.`);
    const msg = parts.join("\n\n");
    window.open(`https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  });

  window.YUKI = { toast, addMany, powder }; // used by photo.js

  /* ---------- Visitor count, shown at /admin ----------
     The ID is random and says nothing about the person. Devices that signed in at /admin are not counted. */
  function countVisit() {
    if (location.hostname !== "yukicolours.vjsolutions.tech") return; // only the live site
    let visitor = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16).padStart(8, "0")).join("");
    try {
      if (localStorage.getItem("yuki-staff")) return;
      visitor = localStorage.getItem("yuki-visitor") || visitor;
      localStorage.setItem("yuki-visitor", visitor);
    } catch { /* private mode: counted as a new visitor */ }
    fetch("/api/visit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ page: "home", visitor }), keepalive: true }).catch(() => {});
  }

  /* ---------- Start ---------- */
  countVisit();
  $("sampleNote").hidden = !SHOP.pricesAreSamples;
  $("strip").innerHTML = COLOURS.map((c) => `<i style="${powder(c)}"></i>`).join("");
  $("year").textContent = new Date().getFullYear();
  showBrush();
  showRangoli();
  showGrid();
  showCart();
  // Cards are drawn by this script, so a shared link such as /#violet needs a nudge.
  if (bySlug[location.hash.slice(1)]) $(location.hash.slice(1)).scrollIntoView({ behavior: "instant" });
}
