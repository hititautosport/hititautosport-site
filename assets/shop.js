/* Hit It Autosport — cart, product picker and checkout.
   Merch comes live from Printify through /api/products. Hard parts come from the database (catalog.json is the backup).
   Checkout goes through /api/checkout (Stripe). Nothing in here needs editing for price changes. */
(function () {
  "use strict";
  var D = window.HIA || {};
  var page = document.body.getAttribute("data-page") || "";
  var photo = window.HIAphoto;
  var CART_KEY = "hia-cart-v1";

  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }
  function money(c) { return "$" + (c / 100).toFixed(2); }

  /* ---------- cart storage ---------- */
  var cart = [];
  try { cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]") || []; } catch (e) { cart = []; }
  function save() { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {} updateCounts(); renderCart(); }
  function count() { return cart.reduce(function (n, i) { return n + i.qty; }, 0); }
  function subtotal() { return cart.reduce(function (n, i) { return n + i.price * i.qty; }, 0); }
  function updateCounts() {
    var n = count();
    document.querySelectorAll("[data-cart-count]").forEach(function (el) { el.textContent = n; el.hidden = n === 0 && el.closest(".cart-top"); });
  }

  /* ---------- discounts: timed sale (from /admin) and one code typed in the cart ---------- */
  var CODE_KEY = "hia-code-v1";
  var code = null;
  try { code = JSON.parse(localStorage.getItem(CODE_KEY) || "null"); } catch (e) { code = null; }
  function setCode(c) { code = c; try { if (c) localStorage.setItem(CODE_KEY, JSON.stringify(c)); else localStorage.removeItem(CODE_KEY); } catch (e) {} renderCart(); }
  function covers(a, kind) { return !a || a === "all" || (a === "parts" && kind === "part") || (a === "merch" && kind === "merch"); }
  function sale() { var h = window.HIA || {}; return h.saleNow ? h.saleNow() : null; }
  function salePct(kind) { var s = sale(); return s && covers(s.appliesTo, kind) ? s.percent : 0; }
  function codeExpired() { return !!(code && code.endsAt && Date.parse(code.endsAt) <= Date.now()); }
  function codeShort() { return code && code.minOrder ? Math.max(0, Math.round(code.minOrder * 100) - subtotal()) : 0; }
  function codeOk() { return !!code && !codeExpired() && codeShort() === 0; }
  function linePct(kind) { return Math.max(salePct(kind), codeOk() && covers(code.appliesTo, kind) ? code.percent : 0); }
  function off(c, pct) { return pct > 0 ? Math.round(c * (100 - pct) / 100) : c; }
  function total() { return cart.reduce(function (n, i) { return n + off(i.price, linePct(i.kind)) * i.qty; }, 0); }
  // Price with the sale applied, plus the struck-through old price when there is one.
  function priceHTML(c, wasC, kind) {
    var pct = salePct(kind), now = off(c, pct), was = pct ? Math.max(c, wasC || 0) : wasC;
    return money(now) + (was && was > now ? '<span class="was">' + money(was) + "</span>" : "");
  }
  function saleTag(p) { var pct = salePct("part"); return pct ? pct + "% off" : p.wasPrice ? "Sale" : ""; }
  function codeWords(c) {
    var w = [];
    if (c.percent) w.push(c.percent + "% off " + ((window.HIA && window.HIA.scopeWords) ? window.HIA.scopeWords(c.appliesTo) : "everything"));
    if (c.freeShipping) w.push("free shipping");
    return w.join(" + ");
  }

  function addToCart(item) {
    var key = [item.kind, item.id, item.variantId || "", item.option || ""].join("|");
    var found = cart.find(function (i) { return i.key === key; });
    if (found) found.qty = Math.min(10, found.qty + item.qty);
    else { item.key = key; cart.push(item); }
    save();
  }

  /* ---------- cart panel ---------- */
  var panel = document.createElement("aside");
  panel.className = "cart-panel";
  panel.id = "cart";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-labelledby", "cart-title");
  panel.hidden = true;
  panel.innerHTML =
    '<div class="cart-head"><h2 id="cart-title">Your cart</h2><button type="button" class="icon-btn" data-cart-close aria-label="Close cart">' +
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>' +
    '<div class="cart-body" id="cart-body"></div>' +
    '<div class="cart-foot" id="cart-foot"></div>';
  var veil = document.createElement("div");
  veil.className = "cart-veil";
  veil.hidden = true;
  document.body.appendChild(veil);
  document.body.appendChild(panel);
  var lastFocus = null;

  function openCart() {
    lastFocus = document.activeElement;
    document.body.classList.remove("nav-open");
    panel.hidden = false; veil.hidden = false;
    document.body.classList.add("cart-open");
    renderCart();
    $("[data-cart-close]", panel).focus();
  }
  function closeCart() {
    panel.hidden = true; veil.hidden = true;
    document.body.classList.remove("cart-open");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-cart-open]")) { e.preventDefault(); openCart(); }
    if (e.target.closest("[data-cart-close]")) closeCart();
  });
  veil.addEventListener("click", closeCart);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) closeCart(); });

  function renderCart() {
    var body = $("#cart-body"), foot = $("#cart-foot");
    if (!body) return;
    if (!cart.length) {
      body.innerHTML = '<div class="cart-empty"><p>Your cart is empty.</p><div class="btn-row"><a class="btn orange" href="merch-tent.html">Shop merch</a><a class="btn ghost" href="hard-parts.html">Hard parts</a></div></div>';
      foot.innerHTML = "";
      return;
    }
    body.innerHTML = "";
    cart.forEach(function (it, idx) {
      var row = document.createElement("div");
      row.className = "cart-line";
      var ph = photo(it.image || "", null, it.name);
      ph.classList.add("thumb");
      row.appendChild(ph);
      row.insertAdjacentHTML("beforeend",
        '<div class="cl-main"><div class="cl-name">' + esc(it.name) + "</div>" +
        (it.detail ? '<div class="cl-detail">' + esc(it.detail) + "</div>" : "") +
        '<div class="cl-kind">' + (it.kind === "merch" ? "Printed and shipped by Printify" : isFile(it.name, it.option) ? "STL file, no shipping" : "Ships from our shop") + "</div>" +
        '<div class="qty" role="group" aria-label="Quantity for ' + esc(it.name) + '">' +
        '<button type="button" data-q="-1" data-i="' + idx + '" aria-label="One fewer">−</button><span>' + it.qty + '</span>' +
        '<button type="button" data-q="1" data-i="' + idx + '" aria-label="One more">+</button>' +
        '<button type="button" class="remove" data-rm="' + idx + '">Remove</button></div></div>' +
        '<div class="cl-price">' + (function () {
          var pct = linePct(it.kind), full = it.price * it.qty, now = off(it.price, pct) * it.qty;
          return pct ? money(now) + '<span class="was">' + money(full) + '</span><span class="cl-off">' + pct + "% off</span>" : money(full);
        })() + "</div>");
      body.appendChild(row);
    });
    var s = sale(), saved = subtotal() - total(), freeShip = codeOk() && code.freeShipping;
    var codeHTML;
    if (code) {
      codeHTML = '<div class="cart-code on"><span><strong>' + esc(code.code) + "</strong> " + esc(codeWords(code)) + "</span>" +
        '<button type="button" class="linkish" data-code-rm>Remove</button></div>' +
        (codeExpired() ? '<p class="form-msg err">This code has expired. Remove it to check out.</p>'
          : codeShort() ? '<p class="cart-note">Add ' + money(codeShort()) + " more to use this code (" + money(Math.round(code.minOrder * 100)) + " minimum).</p>" : "") +
        (codeOk() && s && code.percent && code.percent <= s.percent && !code.freeShipping ? '<p class="cart-note">The sale is already a bigger discount, so you get the sale price. Codes and sales don\'t stack.</p>' : "");
    } else {
      codeHTML = '<form class="cart-code" id="code-form" novalidate><label class="sr-only" for="code-in">Discount code</label>' +
        '<input id="code-in" maxlength="30" placeholder="Discount code" autocomplete="off" autocapitalize="characters" spellcheck="false">' +
        '<button type="submit" class="btn ghost small">Apply</button></form><p class="form-msg" id="code-msg" role="status" aria-live="polite"></p>';
    }
    foot.innerHTML =
      (s ? '<p class="cart-sale">' + esc(window.HIA.saleLine(s)) + "</p>" : "") +
      codeHTML +
      (saved > 0 ? '<div class="cart-save"><span>You save</span><span>' + money(saved) + "</span></div>" : "") +
      '<div class="cart-total"><span>Subtotal</span><span>' + money(total()) + "</span></div>" +
      '<p class="cart-note">' + (cart.every(function (i) { return i.kind === "part" && isFile(i.name, i.option); }) ? "No shipping. STL files are digital." : freeShip ? "Free shipping with code " + esc(code.code) + "." : "Shipping is added at checkout.") + (cart.some(function (i) { return i.kind === "merch"; }) ? " Merch is printed when you order and usually ships within a week." : "") + "</p>" +
      '<button type="button" class="btn orange block" id="checkout-btn">Check out</button>' +
      '<p class="form-msg" id="cart-msg" role="status" aria-live="polite"></p>';
    $("#checkout-btn").addEventListener("click", checkout);
  }
  panel.addEventListener("click", function (e) {
    var q = e.target.closest("[data-q]"), rm = e.target.closest("[data-rm]");
    if (q) {
      var it = cart[+q.dataset.i];
      it.qty = Math.max(1, Math.min(10, it.qty + +q.dataset.q));
      save();
    }
    if (rm) { cart.splice(+rm.dataset.rm, 1); save(); }
    if (e.target.closest("[data-code-rm]")) setCode(null);
  });
  panel.addEventListener("submit", function (e) {
    if (e.target.id !== "code-form") return;
    e.preventDefault();
    var input = $("#code-in"), msg = $("#code-msg"), btn = e.target.querySelector("button");
    var text = input.value.trim();
    if (!text) { msg.className = "form-msg err"; msg.textContent = "Type a code first."; input.focus(); return; }
    btn.disabled = true; msg.className = "form-msg"; msg.textContent = "Checking…";
    fetch("/api/discount", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: text }) })
      .then(function (r) { return r.json().catch(function () { return { error: "Codes can't be checked on this copy of the site." }; }); })
      .then(function (b) {
        if (b && b.code) { setCode(b.code); return; }
        btn.disabled = false; msg.className = "form-msg err"; msg.textContent = (b && b.error) || "That code isn't valid or has expired.";
      })
      .catch(function () { btn.disabled = false; msg.className = "form-msg err"; msg.textContent = "Codes can't be checked right now. Try again in a minute."; });
  });
  document.addEventListener("hia:live", function () { renderCart(); });

  function checkout() {
    var btn = $("#checkout-btn"), msg = $("#cart-msg");
    if (!shopOpen()) { msg.className = "form-msg err"; msg.textContent = closedMsg(); return; }
    if (codeExpired()) { msg.className = "form-msg err"; msg.textContent = "Your discount code has expired. Remove it to check out."; return; }
    if (cart.some(function (i) { return i.kind === "merch"; }) && !H.pageOn("merch")) { msg.className = "form-msg err"; msg.textContent = "Merch is unavailable right now. Remove shirts from your cart to check out."; return; }
    var sample = cart.some(function (i) { return i.kind === "merch" && !i.variantId; });
    if (sample) {
      msg.className = "form-msg err";
      msg.textContent = "Some shirts in your cart are sample listings. Remove them; real sizes and colors appear once Printify is connected.";
      return;
    }
    btn.disabled = true; btn.textContent = "Opening secure checkout…";
    msg.className = "form-msg"; msg.textContent = "";
    fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: code ? code.code : "", items: cart.map(function (i) { return { kind: i.kind, id: i.id, variantId: i.variantId, option: i.option, qty: i.qty }; }) })
    }).then(function (r) {
      return r.json().catch(function () { return { error: "Checkout isn't connected on this copy of the site yet." }; }).then(function (b) { return { ok: r.ok, b: b }; });
    }).then(function (res) {
      if (res.ok && res.b.url) { location.href = res.b.url; return; }
      throw new Error(res.b.error || "Checkout couldn't start.");
    }).catch(function (err) {
      msg.className = "form-msg err";
      msg.textContent = (err && err.message && !/Failed to fetch|NetworkError|Load failed/i.test(err.message)) ? err.message : "Checkout isn't connected on this copy of the site yet.";
      btn.disabled = false; btn.textContent = "Check out";
    });
  }

  /* ---------- merch catalog ---------- */
  function typeOf(p) {
    var t = (p.title + " " + (p.tags || []).join(" ")).toLowerCase();
    if (/long sleeve/.test(t)) return "long sleeve";
    if (/sweatshirt|hoodie|crewneck|fleece/.test(t)) return "sweatshirt";
    return "shirt";
  }
  var products = null, sampleMode = false;
  function loadProducts() {
    if (products) return Promise.resolve(products);
    return fetch("/api/products").then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
      .then(function (b) { if (!b.products || !b.products.length) throw new Error(); products = b.products; return products; })
      .catch(function () {
        sampleMode = true;
        products = (D.merch || []).map(function (m, i) {
          return { id: "sample-" + i, title: m.name, fromPrice: Math.round(m.price * 100), fromLabel: m.from, images: [{ src: m.image, variants: [] }], options: [], variants: [], sample: true, type: m.type };
        });
        return products;
      });
  }
  function firstImage(p) { var d = (p.images || []).find(function (i) { return i.isDefault; }) || (p.images || [])[0]; return d ? d.src : ""; }

  function productCard(p) {
    var a = document.createElement("a");
    a.className = "product";
    a.href = "merch-tent.html#p-" + p.id;
    a.dataset.type = p.type || typeOf(p);
    a.appendChild(photo(firstImage(p), null, p.title));
    var multi = p.sample ? p.fromLabel : (p.variants || []).some(function (v) { return v.price !== p.fromPrice; });
    a.insertAdjacentHTML("beforeend", "<h3>" + esc(p.title) + '</h3><span class="price">' + (multi ? "from " : "") + priceHTML(p.fromPrice, 0, "merch") + '</span><span class="shop">Choose size &amp; color</span>');
    a.addEventListener("click", function (e) {
      if (page === "merch") { e.preventDefault(); openProduct(p); history.replaceState(null, "", "#p-" + p.id); }
    });
    return a;
  }

  function renderMerchGrid(target, limit) {
    var el = $(target);
    if (!el) return;
    el.innerHTML = [0,1,2,3].map(function () { return '<div class="sk-card" aria-hidden="true"><div class="sk sk-img"></div><div class="sk sk-h"></div><div class="sk sk-l short"></div></div>'; }).join('') + '<span class="sr-only">Loading designs</span>';
    Promise.all([loadProducts(), (window.HIA && window.HIA.liveReady) || null]).then(function (r) {
      var list = r[0];
      el.innerHTML = "";
      list.slice(0, limit || 999).forEach(function (p) { el.appendChild(productCard(p)); });
      var note = $("#sample-note");
      if (note) note.hidden = !sampleMode;
      var countEl = $("#merch-count");
      if (countEl) countEl.textContent = "See all " + list.length + " designs";
      if (page === "merch") { filters(list); openFromHash(); shopNotice(el); }
    });
  }
  function filters(list) {
    var bar = $("#merch-filters");
    if (!bar) return;
    var types = ["all"];
    list.forEach(function (p) { var t = p.type || typeOf(p); if (types.indexOf(t) < 0) types.push(t); });
    if (types.length < 3) { bar.hidden = true; return; }
    var label = { all: "All", shirt: "Shirts", sweatshirt: "Sweatshirts", "long sleeve": "Long sleeve" };
    bar.innerHTML = types.map(function (t, i) { return '<button class="chip" type="button" data-type="' + esc(t) + '" aria-pressed="' + (i === 0) + '">' + esc(label[t] || t) + "</button>"; }).join("");
    bar.onclick = function (e) {
      var b = e.target.closest(".chip");
      if (!b) return;
      bar.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-pressed", c === b ? "true" : "false"); });
      document.querySelectorAll("#merch-grid .product").forEach(function (c) { c.hidden = !(b.dataset.type === "all" || c.dataset.type === b.dataset.type); });
    };
  }
  function openFromHash() {
    var h = location.hash;
    if (h === "#cart") { openCart(); return; }
    if (h.indexOf("#p-") === 0 && products) {
      var p = products.find(function (x) { return String(x.id) === h.slice(3); });
      if (p) openProduct(p);
    }
  }

  /* ---------- product sheet ---------- */
  var sheet = null, current = null, chosen = {}, qty = 1;
  function ensureSheet() {
    if (sheet) return sheet;
    sheet = document.createElement("div");
    sheet.className = "sheet";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-labelledby", "sheet-title");
    sheet.hidden = true;
    sheet.innerHTML = '<div class="sheet-card"><button type="button" class="icon-btn sheet-close" aria-label="Close">' +
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>' +
      '<div class="sheet-media"><div class="sheet-main"></div><div class="sheet-thumbs"></div></div><div class="sheet-info"></div></div>';
    document.body.appendChild(sheet);
    sheet.addEventListener("click", function (e) { if (e.target === sheet || e.target.closest(".sheet-close")) closeProduct(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && sheet && !sheet.hidden) closeProduct(); });
    return sheet;
  }
  function variantFor(p, sel) {
    var ids = Object.keys(sel).map(function (k) { return sel[k]; });
    return (p.variants || []).find(function (v) { return ids.every(function (id) { return v.options.indexOf(id) >= 0; }); });
  }
  function openProduct(p) {
    ensureSheet();
    current = p; qty = 1; chosen = {};
    if (p.variants && p.variants.length) {
      var start = p.variants.slice().sort(function (a, b) { return a.price - b.price; })[0];
      (p.options || []).forEach(function (o, i) { var hit = o.values.find(function (v) { return start.options.indexOf(v.id) >= 0; }); if (hit) chosen[i] = hit.id; });
    }
    drawProduct();
    sheet.hidden = false;
    document.body.classList.add("cart-open");
    $(".sheet-close", sheet).focus();
  }
  function closeProduct() {
    sheet.hidden = true;
    document.body.classList.remove("cart-open");
    if (location.hash.indexOf("#p-") === 0) history.replaceState(null, "", location.pathname + location.search);
  }
  function drawProduct() {
    var p = current, v = variantFor(p, chosen);
    var imgs = (p.images || []).filter(function (im) { return v && im.variants && im.variants.indexOf(v.id) >= 0; });
    if (!imgs.length) imgs = p.images || [];
    var main = $(".sheet-main", sheet), thumbs = $(".sheet-thumbs", sheet);
    main.innerHTML = ""; thumbs.innerHTML = "";
    main.appendChild(photo(imgs[0] ? imgs[0].src : "", null, p.title));
    imgs.slice(0, 8).forEach(function (im, i) {
      var b = document.createElement("button");
      b.type = "button"; b.setAttribute("aria-label", "Show photo " + (i + 1));
      b.appendChild(photo(im.src, null, p.title));
      b.onclick = function () { main.innerHTML = ""; main.appendChild(photo(im.src, null, p.title)); };
      thumbs.appendChild(b);
    });
    if (imgs.length < 2) thumbs.innerHTML = "";

    var html = '<h2 id="sheet-title">' + esc(p.title) + '</h2><div class="sheet-price">' + priceHTML(v ? v.price : p.fromPrice, 0, "merch") + "</div>";
    if (p.sample) {
      html += '<div class="note"><p><strong>Sample listing.</strong> Sizes, colors and real photos load from Printify once it\'s connected.</p></div>';
    }
    (p.options || []).forEach(function (o, oi) {
      var isColor = o.type === "color" || /color/i.test(o.name);
      html += '<fieldset class="opt"><legend>' + esc(o.name.replace(/s$/, "")) + ': <strong>' + esc((o.values.find(function (x) { return x.id === chosen[oi]; }) || {}).title || "") + "</strong></legend><div class=\"opt-row\">";
      o.values.forEach(function (val) {
        var test = Object.assign({}, chosen); test[oi] = val.id;
        var avail = !!variantFor(p, test) || p.variants.some(function (vv) { return vv.options.indexOf(val.id) >= 0; });
        var pressed = chosen[oi] === val.id;
        if (isColor) {
          var c = (val.colors && val.colors[0]) || "#999";
          html += '<button type="button" class="swatch" data-o="' + oi + '" data-v="' + val.id + '" aria-pressed="' + pressed + '" aria-label="' + esc(val.title) + '" title="' + esc(val.title) + '"' + (avail ? "" : " disabled") + ' style="--sw:' + esc(c) + '"></button>';
        } else {
          html += '<button type="button" class="size" data-o="' + oi + '" data-v="' + val.id + '" aria-pressed="' + pressed + '"' + (avail ? "" : " disabled") + ">" + esc(val.title) + "</button>";
        }
      });
      html += "</div></fieldset>";
    });
    html += '<div class="qty big" role="group" aria-label="Quantity"><button type="button" data-sq="-1" aria-label="One fewer">−</button><span>' + qty + '</span><button type="button" data-sq="1" aria-label="One more">+</button></div>';
    var missing = p.variants && p.variants.length && !v;
    html += '<button type="button" class="btn orange block" id="add-btn"' + (missing ? " disabled" : "") + ">" + (missing ? "That combo isn't available" : "Add to cart") + "</button>";
    html += '<p class="cart-note">Printed when you order and shipped straight to you by our print partner.</p>';
    if (p.description) html += '<details class="desc"><summary>Fabric, fit and care</summary><p>' + esc(p.description).replace(/\n/g, "<br>") + "</p></details>";
    var info = $(".sheet-info", sheet);
    info.innerHTML = html;

    info.onclick = function (e) {
      var ob = e.target.closest("[data-o]"), sq = e.target.closest("[data-sq]");
      if (ob && !ob.disabled) {
        var oi = +ob.dataset.o, vid = +ob.dataset.v;
        chosen[oi] = vid;
        if (!variantFor(p, chosen)) {
          var fix = p.variants.find(function (vv) { return vv.options.indexOf(vid) >= 0; });
          if (fix) (p.options || []).forEach(function (o, i) { var hit = o.values.find(function (x) { return fix.options.indexOf(x.id) >= 0; }); if (hit) chosen[i] = hit.id; });
        }
        drawProduct();
        var again = info.querySelector('[data-o="' + oi + '"][data-v="' + vid + '"]'); if (again) again.focus();
      }
      if (sq) { qty = Math.max(1, Math.min(10, qty + +sq.dataset.sq)); drawProduct(); }
      if (e.target.closest("#add-btn")) {
        if (!shopOpen()) { var n = info.querySelector(".cart-note"); if (n) { n.textContent = closedMsg(); n.className = "form-msg err"; } return; }
        var vv = variantFor(p, chosen);
        addToCart({
          kind: "merch", id: p.sample ? p.id : p.id, variantId: vv ? vv.id : null,
          name: p.title, detail: vv ? vv.title : "", price: vv ? vv.price : p.fromPrice,
          image: ((p.images || []).find(function (im) { return vv && im.variants.indexOf(vv.id) >= 0; }) || (p.images || [])[0] || {}).src || "",
          qty: qty
        });
        closeProduct();
        openCart();
      }
    };
  }

  /* ---------- live settings ---------- */
  var H = window.HIA;
  function settings() { return (H.live && H.live.settings) || {}; }
  function shopOpen() { var sh = settings().shop || {}; return sh.open !== false; }
  function closedMsg() { var sh = settings().shop || {}; return sh.closedMessage || "The shop is closed right now. Check back soon."; }
  function shopNotice(el) {
    if (!el) return;
    var n = el.parentNode.querySelector(".shop-closed");
    if (shopOpen()) { if (n) n.remove(); return; }
    if (!n) { n = document.createElement("div"); n.className = "note shop-closed"; el.parentNode.insertBefore(n, el); }
    n.innerHTML = "<p><strong>Shop closed.</strong> " + esc(closedMsg()) + "</p>";
  }

  /* ---------- hard parts ---------- */
  // Hard Parts opens on category tiles (?cat=… shows one category). Each part has its own page: part.html?id=…
  // Categories are edited in /admin (Parts tab) and saved as site_content "partCategories".
  // Shown in place of any hard part photo that hasn't been added yet (site remodel).
  var PART_PH = '<i>HIA</i><b>Placeholder</b><span>Site remodel in progress</span><span>Email or text us for photos &amp; info</span>';
  function biz() {
    var b = (D.C && D.C("business")) || {}, s = D.settings || {};
    return { email: b.email || s.email || "", phone: String(b.phoneDisplay || s.phoneDisplay || "").replace(/[^0-9+]/g, "") };
  }
  function photoAsk(name) {
    var c = biz(), q = "Photos and info: " + name, links = [];
    if (c.email) links.push('<a href="mailto:' + esc(c.email) + "?subject=" + encodeURIComponent(q) + '">Email</a>');
    if (c.phone) links.push('<a href="sms:' + esc(c.phone) + "?&body=" + encodeURIComponent("Hi, can I get photos and info on the " + name + "?") + '">text</a>');
    if (!links.length) return "";
    return '<p class="ph-contact">Photos coming after our site remodel. ' + links.join(" or ") + " us for pictures and details.</p>";
  }
  function qs(k) { var m = new RegExp("[?&]" + k + "=([^&#]*)").exec(location.search); return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : ""; }
  function partHref(p) { return "part.html?id=" + encodeURIComponent(p.id); }
  function catHref(id) { return "hard-parts.html?cat=" + encodeURIComponent(id); }
  function allCats() { var c = (D.C && D.C("partCategories")) || []; return Array.isArray(c) ? c.filter(function (x) { return x && x.id && x.name; }) : []; }
  function liveCats() { return allCats().filter(function (c) { return c.active !== false; }); }
  function catById(id) { return allCats().find(function (c) { return c.id === id; }); }
  function partCats(p) { return (p.categories || []).filter(function (id) { var c = catById(id); return c && c.active !== false; }); }
  function inCat(p, id) {
    if (id === "all") return true;
    if (id === "other") return !partCats(p).length;
    return (p.categories || []).indexOf(id) >= 0;
  }
  function imgsOf(p) { return p.images && p.images.length ? p.images : (p.image ? [p.image] : []); }
  function opts(p) { return p.options && p.options.length ? p.options : null; }
  function lowPrice(p) { var o = opts(p); return o ? Math.min.apply(null, o.map(function (x) { return x.price; })) : p.price; }
  function multi(p) { var o = opts(p); return !!(o && o.length > 1); }
  function paras(t) { return String(t || "").split(/\n\s*\n/).map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) { return "<p>" + esc(x).replace(/\n/g, "<br>") + "</p>"; }).join(""); }
  function lines(t) { return String(t || "").split("\n").map(function (x) { return x.replace(/^[\s•\-*]+/, "").trim(); }).filter(Boolean); }
  // First paragraph of the description, trimmed for list cards.
  function summary(p) {
    var first = String(p.fit || "").split(/\n\s*\n/)[0].replace(/\s*\n\s*/g, " ").trim();
    return first.length > 170 ? first.slice(0, 160).replace(/\s+\S*$/, "") + "…" : first;
  }

  function partRow(p) {
    var row = document.createElement("article");
    row.className = "part" + (p.soldOut ? " sold" : "");
    var imgs = imgsOf(p);
    var link = document.createElement("a");
    link.className = "part-img"; link.href = partHref(p); link.setAttribute("aria-label", p.name);
    var ph = photo(imgs[0] || "", null, p.name, "", PART_PH);
    if (p.soldOut) ph.insertAdjacentHTML("afterbegin", '<span class="tag dark">Sold out</span>');
    else if (saleTag(p)) ph.insertAdjacentHTML("afterbegin", '<span class="tag">' + saleTag(p) + "</span>");
    link.appendChild(ph);
    if (imgs.length > 1) link.insertAdjacentHTML("beforeend", '<span class="photo-count">' + imgs.length + " photos</span>");
    if (p.modelUrl) link.insertAdjacentHTML("beforeend", '<span class="badge-3d">3D</span>');
    var canBuy = !p.soldOut && shopOpen();
    var many = multi(p);
    // Photo + a quick bar that slides up on hover (always showing on touch screens)
    var media = document.createElement("div");
    media.className = "part-media";
    media.appendChild(link);
    media.insertAdjacentHTML("beforeend", '<div class="quick">' +
      (canBuy ? (many ? '<a class="btn orange" href="' + partHref(p) + '">Choose version</a>'
                      : '<button type="button" class="btn orange" data-add-part="' + esc(p.id) + '" data-buzz>Add to cart</button>') : "") +
      '<a class="btn ghost" href="' + partHref(p) + '">More info</a></div>');
    row.appendChild(media);
    row.insertAdjacentHTML("beforeend",
      '<div><h3><a href="' + partHref(p) + '">' + esc(p.name) + '</a></h3><p class="fit">' + esc(summary(p)) + "</p>" + photoAsk(p.name) +
      '<a class="ask" href="' + partHref(p) + '">Details, fitment &amp; install</a></div>' +
      '<div class="buy"><span class="price">' + (many ? '<small>from</small> ' : "") + priceHTML(Math.round(lowPrice(p) * 100), p.wasPrice ? Math.round(p.wasPrice * 100) : 0, "part") + "</span>" +
      (many && canBuy
        ? '<a class="btn orange" href="' + partHref(p) + '">Choose version</a>'
        : '<button type="button" class="btn orange" data-add-part="' + esc(p.id) + '"' + (canBuy ? "" : " disabled") + ">" + (p.soldOut ? "Sold out" : "Add to cart") + "</button>") +
      "</div>");
    return row;
  }

  // "STL file" in the name or version means it's a download, so no shipping (same rule as server/shop.js)
  function isFile(name, label) { return /\bSTL files?\b/i.test(String(name || "") + " | " + String(label || "")); }

  function addPart(p, opt, n) {
    addToCart({
      kind: "part", id: p.id, option: opt && opts(p) ? opt.label : "",
      name: p.name, detail: opt && multi(p) ? opt.label : "", price: Math.round((opt ? opt.price : p.price) * 100),
      image: imgsOf(p)[0] || "", qty: n || 1
    });
    openCart();
  }

  var partsList = [];
  function setHead(title, lede, crumb) {
    var h = $("#parts-title"), l = $("#parts-lede"), c = $("#parts-crumb");
    if (h) h.textContent = title;
    if (l) l.textContent = lede;
    if (c) { c.hidden = !crumb; c.innerHTML = crumb || ""; }
  }
  function catTile(c, list) {
    var a = document.createElement("a");
    a.className = "cat-tile"; a.href = catHref(c.id);
    var withPhoto = list.find(function (p) { return imgsOf(p)[0]; });
    var ph = photo(c.image || (withPhoto ? imgsOf(withPhoto)[0] : ""), null, c.name);
    a.appendChild(ph);
    a.insertAdjacentHTML("beforeend", '<div class="cat-body"><h2>' + esc(c.name) + "</h2>" + (c.blurb ? "<p>" + esc(c.blurb) + "</p>" : "") +
      '<span class="cat-count">' + (list.length ? list.length + " part" + (list.length === 1 ? "" : "s") : "Coming soon") + '</span></div><span class="go" aria-hidden="true">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>');
    return a;
  }
  function catChips(active) {
    var list = liveCats().filter(function (c) { return partsList.some(function (p) { return inCat(p, c.id); }); });
    if (partsList.some(function (p) { return inCat(p, "other"); })) list.push({ id: "other", name: "Other" });
    list.push({ id: "all", name: "All parts" });
    return '<nav class="filters cat-chips" aria-label="Part categories">' + list.map(function (c) {
      return '<a class="chip" href="' + catHref(c.id) + '"' + (c.id === active ? ' aria-current="page"' : "") + ">" + esc(c.name) + "</a>";
    }).join("") + "</nav>";
  }

  function renderParts() {
    var el = $("#parts");
    if (!el) return;
    // The live site already wrote the parts in (functions/hard-parts.js), so keep them up instead of a loading screen
    if (!el.hasAttribute("data-ready")) el.innerHTML = '<div class="sk-list" aria-hidden="true">' + [0,1,2].map(function () { return '<div class="part sk-part"><div class="sk sk-img"></div><div class="sk-lines"><div class="sk sk-h"></div><div class="sk sk-l"></div><div class="sk sk-l short"></div></div><div class="sk sk-btn"></div></div>'; }).join('') + '</div><span class="sr-only">Loading parts</span>';
    H.liveReady.then(function (d) {
      partsList = (d && d.parts) || [];
      el.innerHTML = "";
      el.className = "parts-wrap";
      shopNotice(el);
      if (!partsList.length) { el.innerHTML = '<div class="empty"><h3>New parts coming soon</h3><p>We\'re building the next batch. <a href="contact.html?topic=parts">Tell us what you\'re looking for.</a></p></div>'; return; }
      var want = qs("cat"), cats = liveCats();
      var cat = want === "all" ? { id: "all", name: "All parts" } : want === "other" ? { id: "other", name: "Other parts", blurb: "Parts that aren't in a category yet." } : (want ? cats.find(function (c) { return c.id === want; }) : null);

      // Landing: one tile per category (skipped if no categories are set up yet)
      if (!cat && cats.length) {
        setHead("Hard Parts", "Parts we design, fabricate, test and fit on our own cars before we sell them. Pick a category.", want ? '<a href="hard-parts.html">Hard Parts</a> / That category isn\'t here anymore' : "");
        var grid = document.createElement("div");
        grid.className = "cat-grid";
        cats.forEach(function (c) { grid.appendChild(catTile(c, partsList.filter(function (p) { return inCat(p, c.id); }))); });
        var loose = partsList.filter(function (p) { return inCat(p, "other"); });
        if (loose.length) grid.appendChild(catTile({ id: "other", name: "Other parts", blurb: "Everything else we make." }, loose));
        grid.appendChild(catTile({ id: "all", name: "All parts", blurb: "Every part we sell, in one list." }, partsList));
        el.appendChild(grid);
        document.title = "Hard Parts | Hit It Autosport";
        return;
      }

      // One category (or every part if there are no categories)
      var list = cat ? partsList.filter(function (p) { return inCat(p, cat.id); }) : partsList;
      if (cat) {
        setHead(cat.name, cat.blurb || "Parts we design, fabricate, test and fit on our own cars before we sell them.", '<a href="hard-parts.html">Hard Parts</a> / <span>' + esc(cat.name) + "</span>");
        document.title = cat.name + " | Hard Parts | Hit It Autosport";
        el.insertAdjacentHTML("beforeend", catChips(cat.id));
        crumbLd([["Home", "/"], ["Hard Parts", "/hard-parts"], [cat.name, "/hard-parts?cat=" + encodeURIComponent(cat.id)]]);
      }
      var box = document.createElement("div");
      box.className = "parts";
      if (!list.length) box.innerHTML = '<div class="empty"><h3>Parts for this category are on the bench</h3><p>Nothing listed here yet. <a href="contact.html?topic=parts">Tell us what you\'re looking for</a> or <a href="hard-parts.html">see the other categories</a>.</p></div>';
      list.forEach(function (p) { box.appendChild(partRow(p)); });
      el.appendChild(box);
    });
    el.addEventListener("click", function (e) {
      var b = e.target.closest("[data-add-part]");
      if (!b || b.disabled) return;
      var p = partsList.find(function (x) { return x.id === b.dataset.addPart; });
      if (p) addPart(p, opts(p) ? opts(p)[0] : null, 1);
    });
  }

  /* ---------- 3D viewer (loads only on parts that have a model) ---------- */
  var mvLoad = null;
  function loadViewer() {
    if (window.customElements && customElements.get("model-viewer")) return Promise.resolve();
    if (!mvLoad) mvLoad = new Promise(function (ok, bad) {
      var s = document.createElement("script");
      s.type = "module"; s.src = "assets/vendor/model-viewer.min.js";
      s.onload = function () { customElements.whenDefined("model-viewer").then(ok); };
      s.onerror = bad;
      document.head.appendChild(s);
    });
    return mvLoad;
  }
  // The 3D stage that sits in the photo spot; the viewer loads the first time it's shown
  function make3D(main, p) {
    var stage = document.createElement("div");
    stage.className = "pp-3d"; stage.hidden = true;
    main.parentNode.insertBefore(stage, main.nextSibling);
    var made = false;
    return function open() {
      if (made) return;
      made = true;
      stage.innerHTML = '<p class="pp-3d-load">Loading 3D model…</p>';
      loadViewer().then(function () {
        stage.innerHTML = '<model-viewer src="' + esc(p.modelUrl) + '" alt="3D model of ' + esc(p.name) + '" camera-controls touch-action="pan-y" auto-rotate auto-rotate-delay="1500" interaction-prompt="auto" shadow-intensity="1" exposure="1.05" environment-image="neutral" loading="eager"></model-viewer>' +
          '<p class="pp-3d-tip">Drag to spin, pinch or scroll to zoom.</p>';
      }).catch(function () { stage.innerHTML = '<p class="pp-3d-load">The 3D viewer couldn\'t load. Try again in a minute.</p>'; made = false; });
    };
  }

  // Breadcrumb trail for Google (Home › Hard Parts › category)
  function crumbLd(list) {
    try {
      var old = document.getElementById("crumb-ld"); if (old) old.remove();
      var el = document.createElement("script"); el.type = "application/ld+json"; el.id = "crumb-ld";
      el.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList",
        itemListElement: list.map(function (c, i) { return { "@type": "ListItem", position: i + 1, name: c[0], item: "https://hititautosport.com" + c[1] }; }) });
      document.head.appendChild(el);
    } catch (e) {}
  }

  /* ---------- one part's page ---------- */
  function setMeta(sel, attr, val) { var m = document.querySelector(sel); if (m && val) m.setAttribute(attr, val); }
  function guideInfo(url) {
    var m = /blog-([a-z0-9-]+)\.html/i.exec(url || "") || /\/blog\/([a-z0-9-]+)/i.exec(url || "");
    var post = m && (D.blog || []).find(function (b) { return b.slug === m[1]; });
    return post || null;
  }
  function renderPartPage() {
    var root = $("#part-root");
    if (!root) return;
    H.liveReady.then(function (d) {
      partsList = (d && d.parts) || [];
      var id = qs("id");
      var p = partsList.find(function (x) { return x.id === id; });
      if (!p) {
        root.innerHTML = '<header class="page-head"><p class="crumb"><a href="hard-parts.html">Hard Parts</a></p><h1>That part isn\'t listed right now</h1>' +
          '<p class="lede">It may have been renamed or taken down. Have a look at what we have, or ask us about it.</p></header>' +
          '<div class="btn-row"><a class="btn orange" href="hard-parts.html">See all hard parts</a><a class="btn ghost" href="contact.html?topic=parts">Contact us</a></div>';
        document.title = "Part not found | Hit It Autosport";
        return;
      }
      var cid = qs("cat") && (p.categories || []).indexOf(qs("cat")) >= 0 ? qs("cat") : partCats(p)[0];
      var cat = cid && catById(cid);
      var imgs = imgsOf(p), o = opts(p), pick = o ? o[0] : null, n = 1;
      var canBuy = !p.soldOut && shopOpen();
      var guide = /^(https?:\/\/|[a-z0-9\/._#?=&-]+$)/i.test(p.guideUrl || "") ? p.guideUrl : "", post = guideInfo(guide);
      var fit = lines(p.fitment), box = lines(p.inBox);
      var sum = summary(p) || ("Fabricated in-house by Hit It Autosport: " + p.name + ".");

      document.title = p.name + " | Hit It Autosport";
      setMeta('meta[name="description"]', "content", sum);
      setMeta('meta[property="og:title"]', "content", p.name + " | Hit It Autosport");
      setMeta('meta[property="og:description"]', "content", sum);
      setMeta('meta[property="og:url"]', "content", "https://hititautosport.com/part?id=" + encodeURIComponent(p.id));
      setMeta('link[rel="canonical"]', "href", "https://hititautosport.com/part?id=" + encodeURIComponent(p.id));
      if (imgs[0] && /^https:/.test(imgs[0])) setMeta('meta[property="og:image"]', "content", imgs[0]);

      root.innerHTML =
        '<p class="crumb pp-crumb"><a href="hard-parts.html">Hard Parts</a>' + (cat ? ' / <a href="' + catHref(cat.id) + '">' + esc(cat.name) + "</a>" : "") + "</p>" +
        '<div class="pp">' +
          '<div class="pp-media"><button type="button" class="pp-main" aria-label="Open photos full size"></button><div class="pp-thumbs"></div></div>' +
          '<div class="pp-buy">' +
            "<h1>" + esc(p.name) + "</h1>" +
            '<div class="pp-price" id="pp-price"></div>' +
            (o && o.length > 1 ? '<fieldset class="opt"><legend>Version: <strong id="pp-vname"></strong></legend><div class="opt-row pp-versions">' +
              o.map(function (x, i) { return '<button type="button" class="size" data-ver="' + i + '" aria-pressed="' + (i === 0) + '">' + esc(x.label) + "</button>"; }).join("") + "</div></fieldset>" : "") +
            (canBuy ? '<div class="qty big" role="group" aria-label="Quantity"><button type="button" data-pq="-1" aria-label="One fewer">−</button><span id="pp-qty">1</span><button type="button" data-pq="1" aria-label="One more">+</button></div>' : "") +
            '<button type="button" class="btn orange block" id="pp-add" data-buzz' + (canBuy ? "" : " disabled") + ">" + (p.soldOut ? "Sold out" : canBuy ? "Add to cart" : "Shop closed") + "</button>" +
            '<p class="cart-note" id="pp-ship"></p>' +
            (p.soldOut ? '<div class="note"><p><strong>Sold out for now.</strong> <a href="contact.html?topic=parts&amp;item=' + encodeURIComponent(p.name) + '">Message us</a> and we\'ll tell you when the next batch is ready.</p></div>' : "") +
            '<div class="pp-links">' +
              (guide ? '<a class="btn ghost" href="' + esc(guide) + '">Install guide</a>' : "") +
              '<a href="contact.html?topic=parts&amp;item=' + encodeURIComponent(p.name) + '">Ask about fitment</a></div>' +
          "</div>" +
        "</div>" +
        '<div class="pp-details">' +
          (p.fit ? '<section class="section" aria-labelledby="pp-d"><h2 id="pp-d">Description</h2><div class="prose">' + paras(p.fit) + "</div></section>" : "") +
          (fit.length ? '<section class="section" aria-labelledby="pp-f"><h2 id="pp-f">Fits</h2><ul class="ticks">' + fit.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></section>" : "") +
          (box.length ? '<section class="section" aria-labelledby="pp-b"><h2 id="pp-b">What\'s in the box</h2><ul class="ticks">' + box.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></section>" : "") +
          (guide ? '<section class="section" aria-labelledby="pp-g"><h2 id="pp-g">Install instructions</h2><a class="guide-card" href="' + esc(guide) + '">' +
            '<div class="gc-img"></div><div><span class="gc-k">Step-by-step on our blog</span><h3>' + esc(post ? post.title : "Read the install guide") + "</h3>" +
            (post && post.summary ? "<p>" + esc(post.summary) + "</p>" : "") + '<span class="gc-go">Read the guide →</span></div></a></section>' : "") +
        "</div>" +
        '<section class="section pp-more" id="pp-more" hidden aria-labelledby="pp-m"><div class="section-head"><h2 id="pp-m"></h2><a id="pp-more-all" href="hard-parts.html">See all</a></div><div class="grid" id="pp-more-grid"></div></section>';

      // photos, with the 3D view always in the second spot
      var main = $(".pp-main", root), thumbs = $(".pp-thumbs", root), shown = 0;
      var has3D = !!(p.modelUrl && /^(https:\/\/|[a-z0-9\/._-]+\.glb)/i.test(p.modelUrl));
      var slides = (imgs.length ? imgs : [""]).map(function (src, i) { return { src: src, img: i }; });
      if (has3D) slides.splice(1, 0, { is3D: true });
      var open3D = has3D ? make3D(main, p) : null, stage = has3D ? $(".pp-3d", root) : null;
      var lb = imgs.map(function (src, i) { return [src, null, p.name + " photo " + (i + 1)]; });
      function show(i) {
        var s = slides[i]; shown = i;
        main.hidden = !!s.is3D;
        if (stage) stage.hidden = !s.is3D;
        if (s.is3D) open3D();
        else {
          main.innerHTML = "";
          var ph = photo(s.src || "", null, p.name, "", PART_PH);
          if (p.soldOut) ph.insertAdjacentHTML("afterbegin", '<span class="tag dark">Sold out</span>');
          else if (saleTag(p)) ph.insertAdjacentHTML("afterbegin", '<span class="tag">' + saleTag(p) + "</span>");
          main.appendChild(ph);
        }
        thumbs.querySelectorAll("button").forEach(function (b, k) { b.setAttribute("aria-pressed", k === i ? "true" : "false"); });
      }
      if (slides.length > 1) slides.forEach(function (s, i) {
        var b = document.createElement("button");
        b.type = "button";
        if (s.is3D) {
          b.className = "pp-thumb-3d"; b.setAttribute("aria-label", "View in 3D");
          b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 2l9 5v10l-9 5-9-5V7l9-5z"/><path d="M12 12l9-5M12 12v10M12 12L3 7"/></svg><b>3D</b>';
        } else {
          b.setAttribute("aria-label", "Show photo " + (s.img + 1));
          b.appendChild(photo(s.src, null, p.name, "", PART_PH));
        }
        b.onclick = function () { show(i); };
        thumbs.appendChild(b);
      });
      show(0);
      // Load the 3D model in the background, after everything else on the page has finished
      if (has3D) {
        var later = function () { (window.requestIdleCallback || function (f) { setTimeout(f, 300); })(function () { open3D(); }, { timeout: 4000 }); };
        if (document.readyState === "complete") later(); else window.addEventListener("load", later, { once: true });
      }
      main.addEventListener("click", function () { var s = slides[shown]; if (imgs.length && !s.is3D && window.HIAlightbox) window.HIAlightbox(lb, s.img); });
      if (!imgs.length) { main.disabled = true; root.querySelector(".pp-buy").insertAdjacentHTML("beforeend", photoAsk(p.name).replace("ph-contact", "ph-contact show")); }
      if (post && post.image) $(".gc-img", root).appendChild(photo(post.image, null, post.title));
      else { var gi = $(".gc-img", root); if (gi) gi.remove(); }

      // price, version, shipping
      function draw() {
        var price = pick ? pick.price : p.price;
        var ship = pick && typeof pick.shipping === "number" ? pick.shipping : p.shipping;
        $("#pp-price").innerHTML = priceHTML(Math.round(price * 100), p.wasPrice && !o ? Math.round(p.wasPrice * 100) : 0, "part");
        var vn = $("#pp-vname"); if (vn && pick) vn.textContent = pick.label;
        $("#pp-ship").textContent = isFile(p.name, pick && pick.label) ? "This is a digital STL file you print yourself. " + (p.hasFile ? "Download it right after you pay." : "We email it to you after you order.") + " No shipping." : "Made and shipped from our shop in North Carolina. " + (ship ? "Shipping " + money(Math.round(ship * 100)) + " each, added at checkout." : "Free shipping.");
        var q = $("#pp-qty"); if (q) q.textContent = n;
      }
      draw();
      root.addEventListener("click", function (e) {
        var v = e.target.closest("[data-ver]"), q = e.target.closest("[data-pq]");
        if (v) {
          pick = o[+v.dataset.ver];
          root.querySelectorAll("[data-ver]").forEach(function (b) { b.setAttribute("aria-pressed", b === v ? "true" : "false"); });
          draw();
        }
        if (q) { n = Math.max(1, Math.min(10, n + +q.dataset.pq)); draw(); }
        if (e.target.closest("#pp-add") && canBuy) addPart(p, pick, n);
      });

      // more from this category
      var more = partsList.filter(function (x) { return x.id !== p.id && (cat ? inCat(x, cat.id) : true); }).slice(0, 4);
      if (more.length) {
        $("#pp-more").hidden = false;
        $("#pp-m").textContent = cat ? "More " + cat.name : "More hard parts";
        if (cat) $("#pp-more-all").href = catHref(cat.id);
        more.forEach(function (x) {
          var a = document.createElement("a");
          a.className = "product"; a.href = partHref(x) + (cat ? "&cat=" + encodeURIComponent(cat.id) : "");
          a.appendChild(photo(imgsOf(x)[0] || "", null, x.name, "", PART_PH));
          a.insertAdjacentHTML("beforeend", "<h3>" + esc(x.name) + '</h3><span class="price">' + (multi(x) ? "from " : "") + money(Math.round(lowPrice(x) * 100)) + "</span>");
          $("#pp-more-grid").appendChild(a);
        });
      }

      // search engines: product details (the server already adds them on the live site)
      if (!document.getElementById("part-ld")) try {
        var ld = document.createElement("script");
        ld.type = "application/ld+json";
        ld.textContent = JSON.stringify({
          "@context": "https://schema.org", "@type": "Product", name: p.name, description: sum,
          image: imgs.filter(function (s) { return /^https:/.test(s); }),
          brand: { "@type": "Brand", name: "Hit It Autosport" },
          offers: { "@type": "AggregateOffer", priceCurrency: "USD", lowPrice: lowPrice(p), highPrice: o ? Math.max.apply(null, o.map(function (x) { return x.price; })) : p.price,
            availability: p.soldOut ? "https://schema.org/OutOfStock" : "https://schema.org/InStock" }
        });
        document.head.appendChild(ld);
      } catch (e2) {}
    });
  }

  /* ---------- order page: download buttons for STL files ---------- */
  function showDownloads(box) {
    var S = window.HIA.settings || {}, sid = "", tries = 0;
    try { sid = new URLSearchParams(location.search).get("session_id") || ""; } catch (e) {}
    function byEmail(why) {
      box.innerHTML = "<h2>Your STL file</h2><p>" + why + ' Email <a href="mailto:' + esc(S.email) + "?subject=" + encodeURIComponent("STL file from my order") + '">' + esc(S.email) + "</a> from the address you used at checkout and we'll send it to you.</p>";
    }
    function load() {
      box.innerHTML = "<h2>Your STL file</h2><p>Getting your download ready…</p>";
      fetch(S.supabaseUrl + "/functions/v1/part-files?session_id=" + encodeURIComponent(sid)).then(function (r) {
        return r.json().then(function (d) { return { status: r.status, d: d }; });
      }).then(function (r) {
        if (r.status === 402 && tries++ < 4) { setTimeout(load, 2500); return; } // the payment can take a moment to show up
        if (r.status === 410) { byEmail("This download page has expired."); return; }
        var files = (r.d && r.d.files) || [];
        if (r.status !== 200 || !files.length) { byEmail("The download isn't available on this page."); return; }
        box.innerHTML = "<h2>Your STL file" + (files.length > 1 ? "s" : "") + "</h2>" +
          files.map(function (f) { return '<p><a class="btn orange" href="' + esc(f.url) + '">Download ' + esc(f.file) + "</a></p>"; }).join("") +
          "<p>Save the file before you leave. If you need it again, this page keeps working for 30 days, so bookmark it." +
          (r.d.missing ? " One of your files isn't here yet. We'll email it to you." : "") + "</p>";
      }).catch(function () {
        byEmail("The download couldn't load.");
      });
    }
    if (sid) load(); else byEmail("We couldn't find your order on this page.");
  }

  /* ---------- go ---------- */
  updateCounts();
  renderCart();
  if (page === "merch") renderMerchGrid("#merch-grid");
  if (page === "home" && H.pageOn("merch")) renderMerchGrid("#featured", 4);
  if (page === "parts") renderParts();
  if (page === "part") renderPartPage();
  if (page === "order-complete") {
    cart = []; save();
    var fileNote = $("#files-note");
    if (fileNote && /[?&]files=1/.test(location.search)) { fileNote.hidden = false; showDownloads(fileNote); }
  }
  if (location.hash === "#cart" && page !== "merch") openCart();
  window.addEventListener("hashchange", openFromHash);
})();
