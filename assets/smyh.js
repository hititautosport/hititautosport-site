/* Show Me Your Headlights page: fills in what's saved in the owner portal (SMYH tab) and runs the booking panel.
   Bookings go to the "smyh-book" function in the Hit It HQ Supabase and show up in the portal. */
(function () {
  "use strict";
  var M = window.SMYH, S = (window.HIA && window.HIA.settings) || {};
  var API = S.supabaseUrl || "https://fwikgcxmdibizkconcok.supabase.co", KEY = S.supabaseKey;
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function usd(n) { n = Number(n); return "$" + (n % 1 ? n.toFixed(2) : n); }
  function num(v) { return v === null || v === undefined || v === "" ? null : Number(v); }

  var cfg = M.merge(null), taken = null, cfgReady = false, shown = 8, sending = false;
  var pick = { ride: "", work: "", fogs: false, date: "", time: "" }, pics = [];
  var UNSURE = "Not sure yet";

  /* ---------- page words, packages, photos ---------- */
  var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  function smsHref(body) {
    var d = String(cfg.phone).replace(/\D/g, ""); if (d.length === 10) d = "1" + d;
    return "sms:+" + d + (ios ? "&" : "?") + "body=" + encodeURIComponent(body);
  }
  function slider(ba) {
    var r = $("input", ba); function set() { ba.style.setProperty("--x", r.value + "%"); }
    r.addEventListener("input", set); set();
  }
  function drawPage() {
    $$("[data-t]").forEach(function (el) { var v = cfg.text[el.getAttribute("data-t")]; if (v && el.textContent !== v) el.textContent = v; });
    $$("[data-phone]").forEach(function (el) { el.textContent = cfg.phone; });
    $$(".sms-link").forEach(function (a) { a.href = smsHref("Hi! I'd like a headlight restoration quote. Here are my headlights:"); });
    $("#packs").innerHTML = cfg.packages.map(function (p) {
      return '<article class="pack' + (p.star ? " star" : "") + '">' + (p.star ? '<span class="ribbon">Most popular</span>' : "") +
        "<h3>" + esc(p.name) + '</h3><p class="for">' + esc(p.blurb) + '</p><p class="price"><sup>$</sup>' + esc(usd(p.price).slice(1)) + "</p><ul>" +
        (p.bullets || []).map(function (b) { return "<li>" + esc(b) + "</li>"; }).join("") + (p.warranty ? "<li><b>" + esc(p.warranty) + "</b></li>" : "") +
        '</ul><a class="btn ' + (p.star ? "red" : "ghost") + '" href="#book" data-pack="' + esc(p.name) + '">Book ' + esc(p.name) + "</a></article>";
    }).join("");
    var g = cfg.gallery.filter(function (x) { return x.before && x.after; });
    $("#reveal").hidden = !g.length;
    $("#pairs").innerHTML = g.map(function (x, i) {
      var c = esc(x.caption || "Headlight " + (i + 1));
      return '<figure><div class="ba"><img src="' + esc(x.before) + '" alt="Before: ' + c + '" loading="lazy"><img class="after" src="' + esc(x.after) + '" alt="After: ' + c + '" loading="lazy">' +
        '<span class="tag b">Before</span><span class="tag a">After</span><span class="bar"></span><span class="knob"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 6l-6 6 6 6zM15 6l6 6-6 6z"/></svg></span>' +
        '<input type="range" min="0" max="100" value="50" aria-label="Slide between before and after: ' + c + '"></div>' + (x.caption ? "<figcaption>" + c + "</figcaption>" : "") + "</figure>";
    }).join("");
    $$(".ba").forEach(slider);
  }

  /* ---------- booking panel ---------- */
  function pressed(sel, attr, val) { $$(sel).forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute(attr) === val ? "true" : "false"); }); }
  function drawWorks() {
    $("#works").innerHTML = cfg.packages.map(function (p) {
      return '<button class="tile" type="button" data-work="' + esc(p.name) + '"><strong>' + esc(p.name) + "</strong><span>" + esc(p.blurb) + (p.warranty ? ", " + esc(p.warranty) : "") + "</span><em>" + usd(p.price) + "</em></button>";
    }).join("") + '<button class="tile" type="button" data-work="' + UNSURE + '"><strong>Not sure yet</strong><span>I\'ll look at your photos and tell you which one you need</span></button>';
    pressed("[data-work]", "data-work", pick.work);
  }
  function open(date) {
    var dow = new Date(date + "T12:00:00Z").getUTCDay(), sc = cfg.schedule;
    if ((sc.blocked || []).indexOf(date) >= 0) return [];
    var now = new Intl.DateTimeFormat("en-GB", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
    return ((sc.days || {})[dow] || []).slice().sort().filter(function (t) { return date !== M.addDays(0) || t > now; });
  }
  function free(date) { return open(date).filter(function (t) { return (taken || []).indexOf(date + " " + t) < 0; }); }
  function drawDays() {
    var box = $("#days"), sc = cfg.schedule, list = [];
    if (taken === null || !cfgReady) return;
    for (var i = Number(sc.leadDays); i <= Number(sc.weeksOut) * 7; i++) { var d = M.addDays(i); if (open(d).length) list.push(d); }
    if (pick.date && free(pick.date).indexOf(pick.time) < 0) pick.time = "";
    if (pick.date && !free(pick.date).length) pick.date = "";
    if (!list.length) box.innerHTML = '<p class="hint">Nothing open right now. Text me and we\'ll find a time.</p>';
    else box.innerHTML = list.slice(0, shown).map(function (d) {
      var n = free(d).length;
      return '<button class="tile" type="button" data-day="' + d + '" aria-pressed="' + (d === pick.date) + '"' + (n ? "" : " disabled") + ">" + M.day(d, { weekday: "short" }) + "<br>" + M.day(d, { month: "short", day: "numeric" }) + "<small>" + (n ? n + " left" : "Full") + "</small></button>";
    }).join("");
    $("#more").hidden = list.length <= shown;
    var t = $("#times"); t.hidden = !pick.date;
    t.innerHTML = pick.date ? open(pick.date).map(function (x) {
      return '<button class="tile" type="button" data-time="' + x + '" aria-pressed="' + (x === pick.time) + '"' + (free(pick.date).indexOf(x) < 0 ? " disabled" : "") + ">" + M.time(x) + "</button>";
    }).join("") : "";
  }
  function price() {
    var p = cfg.packages.filter(function (x) { return x.name === pick.work; })[0];
    if (!p) return { n: null, plus: [] };
    var n = Number(p.price), plus = [], fog = num(cfg.extras.fog), big = num(cfg.extras.big);
    if (pick.fogs) { if (fog === null) plus.push("fog lights"); else n += fog; }
    if (pick.ride === "Big truck") { if (big === null) plus.push("big lights"); else n += big; }
    return { n: n, plus: plus };
  }
  function summary() {
    var p = price(), car = $("#b-car").value.trim();
    var rows = [["Ride", [car, pick.ride].filter(Boolean).join(", ")], ["Work", pick.work + (pick.work && pick.fogs ? " + fog lights" : "")],
      ["When", pick.date ? M.day(pick.date, { weekday: "short", month: "short", day: "numeric" }) + (pick.time ? ", " + M.time(pick.time) : "") : ""], ["Where", $("#b-where").value.trim()]];
    return rows.map(function (r) { return "<dt>" + r[0] + "</dt><dd>" + (esc(r[1]) || "–") + "</dd>"; }).join("") +
      '<dt class="tot">Price</dt><dd class="tot">' + (p.n !== null ? usd(p.n) + (p.plus.length ? "+" : "") : pick.work ? "I'll quote it" : "–") + "</dd>" +
      (p.plus.length ? '<dt></dt><dd style="font-weight:500">plus ' + p.plus.join(" and ") + ", I'll quote that by text</dd>" : "");
  }
  function digits() { var d = $("#b-phone").value.replace(/\D/g, ""); return d.length === 11 && d[0] === "1" ? d.slice(1) : d; }
  function details() { return $("#b-name").value.trim() && digits().length === 10 && $("#b-car").value.trim() && $("#b-where").value.trim(); }
  function refresh() {
    $("#sum").innerHTML = summary();
    var ok = [pick.ride, pick.work, pick.time, details()];
    $$(".prog i").forEach(function (el, i) { el.classList.toggle("on", !!ok[i]); });
  }
  function choose(work) { pick.work = work; pressed("[data-work]", "data-work", work); refresh(); }

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-ride],[data-work],[data-day],[data-time],[data-pack],[data-rmpic]");
    if (!b) return;
    if (b.dataset.pack) { choose(b.dataset.pack); return; }
    if (b.dataset.ride) { pick.ride = b.dataset.ride; pressed("[data-ride]", "data-ride", pick.ride); }
    else if (b.dataset.work) { choose(b.dataset.work); }
    else if (b.dataset.day) { pick.date = b.dataset.day; pick.time = ""; drawDays(); var f = $('[data-day="' + pick.date + '"]'); if (f) f.focus({ preventScroll: true }); }
    else if (b.dataset.time) { pick.time = b.dataset.time; pressed("[data-time]", "data-time", pick.time); }
    else if (b.dataset.rmpic) { pics.splice(+b.dataset.rmpic, 1); drawPics(); }
    $("#b-msg").textContent = "";
    refresh();
  });
  $("#b-fog").addEventListener("click", function () {
    pick.fogs = !pick.fogs; this.setAttribute("aria-pressed", pick.fogs); this.textContent = pick.fogs ? "✓ Fog lights added" : "+ Do my fog lights too"; refresh();
  });
  $("#more").addEventListener("click", function () { shown = 99; drawDays(); });
  $("#book-form").addEventListener("input", function (e) { if (e.target.classList) e.target.classList.remove("bad"); refresh(); });

  /* photos: shrunk on the phone first so they send fast */
  function shrink(file) {
    return new Promise(function (ok, no) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var k = Math.min(1, 1500 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = function () { URL.revokeObjectURL(url); no(); }; img.src = url;
    });
  }
  function drawPics() {
    $$(".pic").forEach(function (x) { x.remove(); });
    pics.forEach(function (src, i) {
      var d = document.createElement("div"); d.className = "pic";
      d.innerHTML = '<img src="' + src + '" alt="Your photo ' + (i + 1) + '"><button type="button" data-rmpic="' + i + '" aria-label="Remove photo ' + (i + 1) + '">×</button>';
      $("#pics").insertBefore(d, $("#addpic"));
    });
    $("#addpic").hidden = pics.length >= 4;
  }
  $("#b-pics").addEventListener("change", function (e) {
    var files = Array.prototype.slice.call(e.target.files || []).slice(0, 4 - pics.length); e.target.value = "";
    files.reduce(function (p, f) {
      return p.then(function () { return shrink(f); }).then(function (d) { if (pics.length < 4) pics.push(d); drawPics(); }, function () { $("#b-msg").textContent = "One of those photos wouldn't open. Try a different one, or text it to me."; });
    }, Promise.resolve());
  });

  /* availability */
  function headers() { return { apikey: KEY, "Content-Type": "application/json" }; }
  function loadTaken() {
    return fetch(API + "/rest/v1/rpc/smyh_taken", { method: "POST", headers: headers(), body: "{}" })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) { taken = d || []; }).catch(function () { if (taken === null) taken = []; });
  }
  function drawBooking() {
    drawWorks(); drawDays(); refresh();
    var on = cfg.booking.on !== false;
    if (!$("#b-done").hidden) return;
    $("#book-form").hidden = !on; $("#b-closed").hidden = on; $("#closed-msg").textContent = cfg.booking.closedMessage || "";
  }

  /* send */
  var ERR = {
    slot_gone: "Someone just grabbed that time. Pick another one above.",
    closed: "I just turned bookings off. Text me instead.",
    too_many: "That's a lot of bookings at once. Text me and I'll get you in.",
    missing: "Check your name, cell, vehicle and where the car is."
  };
  $("#book-form").addEventListener("submit", function (e) {
    e.preventDefault(); if (sending) return;
    var msg = $("#b-msg"), first = null;
    function need(ok, el, text) { if (!ok && !first) first = { el: el, text: text }; }
    need(pick.ride, $("#st1"), "Pick your ride first."); need(pick.work, $("#st2"), "Pick a package, or Not sure yet.");
    need(pick.date, $("#st3"), "Pick a day."); need(pick.time, $("#st3"), "Pick a time.");
    [["#b-name", $("#b-name").value.trim(), "Add your name."], ["#b-phone", digits().length === 10, "Add a 10-digit cell number so I can text you."],
      ["#b-car", $("#b-car").value.trim(), "Add the year, make and model."], ["#b-where", $("#b-where").value.trim(), "Tell me where the car is."]].forEach(function (x) {
      $(x[0]).classList.toggle("bad", !x[1]); $(x[0]).setAttribute("aria-invalid", !x[1]); need(x[1], $(x[0]), x[2]);
    });
    if (first) { msg.textContent = first.text; first.el.scrollIntoView({ block: "center" }); var f = first.el.matches("input") ? first.el : $("button:not([disabled])", first.el); if (f) f.focus({ preventScroll: true }); return; }
    msg.textContent = ""; sending = true;
    var btn = $("#b-send"); btn.disabled = true; btn.textContent = pics.length ? "Sending your photos…" : "Saving your spot…";
    fetch(API + "/functions/v1/smyh-book", {
      method: "POST", headers: headers(),
      body: JSON.stringify({ website: $("#b-hp").value, ride: pick.ride, package: pick.work, fogs: pick.fogs, date: pick.date, time: pick.time, name: $("#b-name").value.trim(), phone: digits(),
        vehicle: $("#b-car").value.trim(), location: $("#b-where").value.trim(), email: $("#b-email").value.trim(), notes: $("#b-notes").value.trim(), photos: pics })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) {
        msg.textContent = ERR[d.error] || "That didn't go through. Try again, or text me.";
        if (d.error === "slot_gone") return loadTaken().then(function () { pick.time = ""; drawDays(); refresh(); $("#st3").scrollIntoView({ block: "center" }); });
        return;
      }
      $("#done-name").textContent = $("#b-name").value.trim().split(/\s+/)[0] + ".";
      $("#done-sum").innerHTML = summary();
      $("#book-form").hidden = true; $("#b-done").hidden = false; $("#panel").scrollIntoView({ block: "start" }); $("#b-done").focus({ preventScroll: true });
    }).catch(function () { msg.textContent = "Couldn't reach the server. Check your signal and try again, or text me."; })
      .then(function () { sending = false; btn.disabled = false; btn.textContent = "Confirm booking"; });
  });

  /* Book / Text bar on phones: shows after the top section, hides at the form */
  var fl = $("#float"), hero = $(".hero"), book = $("#book");
  function floatBar() { fl.classList.toggle("on", hero.getBoundingClientRect().bottom < 0 && book.getBoundingClientRect().top > window.innerHeight * 0.75); }
  window.addEventListener("scroll", floatBar, { passive: true }); window.addEventListener("resize", floatBar); floatBar();

  function setMail(e) { if (e) $("#mail-link").href = "mailto:" + e; }
  setMail(S.email); drawPage(); drawBooking();
  var site = fetch("/api/site", { headers: { Accept: "application/json" } }).then(function (r) { return r.json(); }).then(function (d) {
    var c = (d && d.content) || {}; setMail(c.business && c.business.email);
    if (c.smyh) { cfg = M.merge(c.smyh); drawPage(); }
  }).catch(function () {});
  Promise.all([site, loadTaken()]).then(function () { cfgReady = true; drawBooking(); });
})();
