/* Owner portal: SMYH tab (Show Me Your Headlights).
   Bookings live in smyh_bookings, page settings in site_content under "smyh", customer photos in the private smyh-photos bucket. */
(function () {
  "use strict";
  var M = window.SMYH;
  var VIEWS = {
    bookings: ["Bookings", "Tap Confirm to lock a time in, then send them the text."],
    times: ["Days & times", "When people can book you."],
    packages: ["Packages & prices", "Shows in the packages section and the booking form."],
    words: ["Page wording", "Everything the headlights page says."],
    gallery: ["Before & after photos", "The sliders people drag."]
  };
  var STATUS = { "new": "New", confirmed: "Confirmed", done: "Done", cancelled: "Cancelled" };
  var WORDS = [
    ["Top of the page", [["place", "General location, top and bottom of the page"], ["areas", "Towns in the top strip"], ["kicker", "Script line"], ["headline", "Headline"], ["headlineRed", "Headline, red part"], ["lede", "Paragraph", 1], ["fact1", "Bullet 1"], ["fact2", "Bullet 2"], ["fact3", "Bullet 3"]]],
    ["Before & after, packages", [["baIntro", "Line above the sliders"], ["packIntro", "Line above the packages", 1], ["packNote", "Note under the packages", 1]]],
    ["Why it stays clear", [["coatHead", "Heading"], ["coat1", "First paragraph", 1], ["coat2", "Second paragraph", 1]]],
    ["How it works", [["step1", "Step 1, Show me", 1], ["step2", "Step 2, Pick a day", 1], ["step3", "Step 3, I come to you", 1]]],
    ["Booking and fine print", [["bookIntro", "Line above the booking form", 1], ["fine", "Fine print", 1]]]
  ];

  function start() {
    var A = window.ADM;
    if (!A || start.done) return;
    start.done = true;
    var sb = A.sb, $ = A.$, esc = A.esc;
    var cfg = M.merge(null), haveCfg = false, rows = [], urls = {}, editing = null, view = "";
    function all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
    function usd(n) { n = Number(n); return "$" + (n % 1 ? n.toFixed(2) : n); }
    function today() { return M.addDays(0); }

    /* ---------- menu ---------- */
    function go(v) {
      view = v;
      $("#sm-menu").hidden = $("#sm-kpis").hidden = !!v; $("#sm-back").hidden = !v;
      $("#sm-title").textContent = v ? VIEWS[v][0] : "Show Me Your Headlights";
      $("#sm-sub").textContent = v ? VIEWS[v][1] : "Bookings, open times, prices and everything on the headlights page.";
      all(".sm-view").forEach(function (x) { x.hidden = x.dataset.sm !== v; });
      if (v === "bookings") { closeForm(); drawList(); }
      if (v && v !== "bookings") {
        all("[data-smst]").forEach(function (x) { A.setMsg(x, ""); });
        loadCfg().then(function () { ({ times: drawTimes, packages: drawPacks, words: drawWords, gallery: drawGal })[v](); });
      }
      window.scrollTo(0, 0);
    }
    all("[data-smview]").forEach(function (b) { b.addEventListener("click", function () { go(b.dataset.smview); }); });
    $("#sm-back").addEventListener("click", function () { go(""); });
    $("#tab-smyh").addEventListener("click", function () { if (view) go(""); load(); });

    /* ---------- load ---------- */
    function loadCfg() {
      return sb.from("site_content").select("value").eq("key", "smyh").maybeSingle().then(function (r) {
        if (r.error) { haveCfg = false; A.setMsg($("#sm-msg"), A.friendly(r.error), true); return; }
        cfg = M.merge(r.data && r.data.value); haveCfg = true;
      });
    }
    function load() {
      return sb.from("smyh_bookings").select("*").order("job_date", { ascending: true, nullsFirst: true }).order("job_time", { ascending: true }).limit(1000).then(function (r) {
        if (r.error) {
          A.setMsg($("#sm-msg"), /smyh_bookings/.test(r.error.message || "") && !/permission/.test(r.error.message) ? "The bookings database update hasn't been run yet." : A.friendly(r.error), true);
          return;
        }
        A.setMsg($("#sm-msg"), ""); rows = r.data || []; counts(); if (view === "bookings") drawList();
      });
    }
    function counts() {
      var n = rows.filter(function (b) { return b.status === "new"; }).length;
      $("#sm-badge").textContent = n; $("#sm-badge").hidden = !n;
      $("#sm-badge").setAttribute("aria-label", n + " new");
      $("#sm-k-new").textContent = n;
      $("#sm-k-up").textContent = rows.filter(function (b) { return b.status === "confirmed" && (!b.job_date || b.job_date >= today()); }).length;
      var mo = today().slice(0, 7);
      $("#sm-k-money").textContent = usd(rows.reduce(function (t, b) { return t + (b.status === "done" && String(b.job_date || "").slice(0, 7) === mo ? Number(b.price || 0) : 0); }, 0));
      $('[data-smview="bookings"] .an-txt').textContent = "Bookings" + (n ? " (" + n + " new)" : "");
    }
    function visits() {
      sb.from("site_page_views").select("id", { count: "exact", head: true }).eq("path", "/showmeyourheadlights").gte("created_at", new Date(Date.now() - 30 * 864e5).toISOString())
        .then(function (r) { if (!r.error) $("#sm-k-visits").textContent = r.count || 0; });
    }

    /* ---------- bookings ---------- */
    function phone(p) { var d = String(p || "").replace(/\D/g, ""); return d.length === 10 ? "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6) : p; }
    function when(b) { return b.job_date ? M.day(b.job_date, { weekday: "short", month: "short", day: "numeric" }) + (b.job_time ? ", " + M.time(b.job_time) : "") : "No day set"; }
    function message(b) {
      var first = String(b.name).split(/\s+/)[0], day = b.job_date ? M.day(b.job_date, { weekday: "long", month: "long", day: "numeric" }) + (b.job_time ? " at " + M.time(b.job_time) : "") : "";
      if (b.status === "confirmed" && day) return "Hi " + first + ", it's Show Me Your Headlights. You're confirmed for " + day + (b.location ? " at " + b.location : "") + "." + (b.price !== null ? " Total is " + usd(b.price) + "." : "") + " See you then!";
      return "Hi " + first + ", it's Show Me Your Headlights. Got your booking" + (day ? " for " + day : "") + ". ";
    }
    var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    function sms(b) { return "sms:+1" + String(b.phone).replace(/\D/g, "") + (ios ? "&" : "?") + "body=" + encodeURIComponent(message(b)); }

    function drawList() {
      var f = document.querySelector('input[name="sm-f"]:checked').value, box = $("#sm-list");
      var list = rows.filter(function (b) { return f === "open" ? b.status === "new" || b.status === "confirmed" : b.status === f; });
      if (f !== "open") list = list.slice().reverse();
      if (!list.length) { box.innerHTML = '<div class="empty-ad">' + (f === "open" ? "No open bookings. New ones from the headlights page land here." : "Nothing here yet.") + "</div>"; return; }
      box.innerHTML = list.map(function (b) {
        var p = String(b.phone).replace(/\D/g, ""), late = f === "open" && b.job_date && b.job_date < today();
        var info = [["Vehicle", esc([b.vehicle, b.ride && "(" + b.ride + ")"].filter(Boolean).join(" "))], ["Work", esc(b.package + (b.fogs ? " + fog lights" : ""))],
          ["Where", b.location ? '<a href="https://maps.google.com/?q=' + encodeURIComponent(b.location) + '" target="_blank" rel="noopener">' + esc(b.location) + "</a>" : ""],
          ["Cell", p ? '<a href="tel:+1' + esc(p) + '">' + esc(phone(p)) + "</a>" : ""], ["Email", b.email ? '<a href="mailto:' + esc(b.email) + '">' + esc(b.email) + "</a>" : ""],
          ["They said", esc(b.notes)], ["My notes", esc(b.owner_notes)]];
        return '<article class="sm-bk ' + b.status + '" data-id="' + b.id + '"><div class="sm-bk-top"><div><h3>' + esc(when(b)) + '</h3><p class="who">' + esc(b.name) + '</p></div><span class="amt">' + (b.price !== null ? usd(b.price) : "Quote") + "</span></div>" +
          '<div class="chips"><span class="chip-s ' + (b.status === "new" ? "new" : "") + '">' + STATUS[b.status] + "</span>" + (late ? '<span class="chip-s off">Day has passed</span>' : "") + (b.source === "owner" ? '<span class="chip-s">Added by you</span>' : "") + "</div>" +
          "<dl>" + info.map(function (r) { return r[1] ? "<dt>" + r[0] + "</dt><dd>" + r[1] + "</dd>" : ""; }).join("") + "</dl>" +
          ((b.photos || []).length ? '<div class="sm-pics">' + b.photos.map(function (x, i) { return '<a data-pic="' + esc(x) + '" target="_blank" rel="noopener" aria-label="Photo ' + (i + 1) + '"></a>'; }).join("") + "</div>" : "") +
          '<div class="row-btns">' + (b.status === "new" ? '<button class="btn orange small" type="button" data-do="confirmed">Confirm</button>' : "") +
          (b.status === "confirmed" ? '<button class="btn orange small" type="button" data-do="done">Mark done</button>' : "") +
          (p ? '<a class="btn small" href="' + esc(sms(b)) + '">Text ' + esc(String(b.name).split(/\s+/)[0]) + '</a><button class="btn ghost small" type="button" data-do="copy">Copy text</button>' : "") +
          '<button class="btn ghost small" type="button" data-do="edit">Edit</button>' +
          (b.status === "new" || b.status === "confirmed" ? '<button class="btn ghost small" type="button" data-do="cancelled">Cancel</button>' : '<button class="btn ghost small" type="button" data-do="delete">Delete</button>') +
          "</div></article>";
      }).join("");
      signPics();
    }
    function signPics() {
      var need = all("#sm-list [data-pic]").map(function (a) { return a.dataset.pic; }).filter(function (p) { return !urls[p]; });
      function paint() { all("#sm-list [data-pic]").forEach(function (a) { var u = urls[a.dataset.pic]; if (u && !a.firstChild) { a.href = u; var i = new Image(); i.src = u; i.alt = "Customer's headlight photo"; a.appendChild(i); } }); }
      paint(); if (!need.length) return;
      sb.storage.from("smyh-photos").createSignedUrls(need, 3600).then(function (r) { (r.data || []).forEach(function (x) { if (x.signedUrl) urls[x.path] = x.signedUrl; }); paint(); });
      setTimeout(function () { urls = {}; }, 50 * 60000);
    }
    function patch(b, v, done) {
      v.updated_at = new Date().toISOString();
      return sb.from("smyh_bookings").update(v).eq("id", b.id).select().then(function (r) {
        if (r.error || !(r.data || []).length) { A.toast(r.error ? A.friendly(r.error) : "That booking isn't there anymore."); return load(); }
        A.toast(done); return load();
      });
    }
    $("#sm-list").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-do]"); if (!btn) return;
      var id = btn.closest("[data-id]").dataset.id, b = rows.filter(function (x) { return x.id === id; })[0], act = btn.dataset.do;
      if (!b) return;
      if (act === "edit") return openForm(b);
      if (act === "copy") { navigator.clipboard.writeText(message(b)).then(function () { A.toast("Copied. Paste it in Google Voice or Messages."); }, function () { A.toast("Couldn't copy. Use the Text button."); }); return; }
      if (act === "cancelled" && !window.confirm("Cancel " + b.name + "'s booking? The time opens back up on the page. They won't be told unless you text them.")) return;
      if (act === "delete") {
        if (!window.confirm("Delete " + b.name + "'s booking and photos for good? This can't be undone.")) return;
        var gone = (b.photos || []).length ? sb.storage.from("smyh-photos").remove(b.photos) : Promise.resolve({});
        gone.then(function (r) {
          if (r.error) { A.toast(A.friendly(r.error)); return; }
          return sb.from("smyh_bookings").delete().eq("id", b.id).then(function (r2) { A.toast(r2.error ? A.friendly(r2.error) : "Deleted"); return load(); });
        });
        return;
      }
      btn.disabled = true;
      patch(b, { status: act }, act === "confirmed" ? "Confirmed. Now tap Text to tell them." : act === "done" ? "Marked done" : "Cancelled");
    });
    all('input[name="sm-f"]').forEach(function (r) { r.addEventListener("change", drawList); });

    function closeForm() { $("#sm-form").hidden = true; editing = null; }
    function openForm(b) {
      loadCfg().then(function () {
        editing = b || null;
        var names = cfg.packages.map(function (p) { return p.name; }).concat("Not sure yet"); if (b && b.package && names.indexOf(b.package) < 0) names.push(b.package);
        $("#sf-package").innerHTML = names.map(function (n) { return "<option>" + esc(n) + "</option>"; }).join("");
        var v = b || { package: names[0], status: "confirmed", price: cfg.packages[0] ? cfg.packages[0].price : null };
        ["name", "phone", "vehicle", "location", "package", "status"].forEach(function (k) { $("#sf-" + k).value = v[k] || ""; });
        $("#sf-date").value = v.job_date || ""; $("#sf-time").value = String(v.job_time || "").slice(0, 5);
        $("#sf-price").value = v.price === null || v.price === undefined ? "" : v.price; $("#sf-fogs").checked = !!v.fogs; $("#sf-owner").value = v.owner_notes || "";
        $("#sm-form-h").textContent = b ? "Edit " + b.name + "'s booking" : "Add a booking"; A.setMsg($("#sf-msg"), "");
        $("#sm-form").hidden = false; $("#sm-form").scrollIntoView({ block: "start" });
      });
    }
    $("#sm-add").addEventListener("click", function () { openForm(null); });
    $("#sf-cancel").addEventListener("click", closeForm);
    $("#sf-package").addEventListener("change", function () { var p = cfg.packages.filter(function (x) { return x.name === $("#sf-package").value; })[0]; if (p) $("#sf-price").value = p.price; });
    $("#sm-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = $("#sf-msg"), price = amount($("#sf-price").value), v = { fogs: $("#sf-fogs").checked, owner_notes: $("#sf-owner").value.trim(), updated_at: new Date().toISOString() };
      ["name", "vehicle", "location", "package", "status"].forEach(function (k) { v[k] = $("#sf-" + k).value.trim(); });
      v.phone = $("#sf-phone").value.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, ""); v.job_date = $("#sf-date").value || null; v.job_time = $("#sf-time").value || null; v.price = price;
      if (!v.name) return A.setMsg(msg, "Add a name.", true);
      if (price === false) return A.setMsg(msg, "Price should be a number, or blank.", true);
      var clash = rows.filter(function (b) { return (!editing || b.id !== editing.id) && (b.status === "new" || b.status === "confirmed") && v.job_time && b.job_date === v.job_date && String(b.job_time || "").slice(0, 5) === v.job_time; })[0];
      if (clash && (v.status === "new" || v.status === "confirmed") && !window.confirm(clash.name + " already has that time. Save it anyway?")) return;
      if (!editing) v.source = "owner";
      (editing ? sb.from("smyh_bookings").update(v).eq("id", editing.id) : sb.from("smyh_bookings").insert(v)).then(function (r) {
        if (r.error) { A.setMsg(msg, A.friendly(r.error), true); return; }
        closeForm(); A.toast("Booking saved"); load();
      });
    });
    // "" is blank (null), a bad entry is false
    function amount(t) { t = String(t).replace(/[$,\s]/g, ""); if (!t) return null; var n = Number(t); return n >= 0 && n < 100000 ? Math.round(n * 100) / 100 : false; }

    /* ---------- settings: every save sends the whole set, starting from what's in the database ---------- */
    function save(form, change) {
      var st = form.querySelector("[data-smst]");
      return loadCfg().then(function () {
        if (!haveCfg) { A.setMsg(st, "Couldn't load your current settings, so nothing was saved. Try again.", true); return; }
        change(cfg);
        return sb.from("site_content").upsert({ key: "smyh", value: cfg }).then(function (r) {
          if (r.error) A.setMsg(st, A.friendly(r.error), true); else A.setMsg(st, "Saved. The page updates within a minute.");
        });
      });
    }

    /* days & times */
    var week = {}, blocked = [], LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    var GAPS = [[60, "1 hour"], [90, "1½ hours"], [120, "2 hours"], [150, "2½ hours"], [180, "3 hours"], [240, "4 hours"]];
    function startsText(d) {
      var h = week[d], s = M.starts(h);
      return !h.on ? "" : s.length ? "Customers can pick: " + s.map(M.time).join(", ") : "The last job needs to be the same as or later than the first.";
    }
    function drawWeek() {
      $("#st-week").innerHTML = [1, 2, 3, 4, 5, 6, 0].map(function (d) {
        var h = week[d];
        return '<div class="sm-day"><label class="switch"><input type="checkbox" data-hd="' + d + '" data-hf="on"' + (h.on ? " checked" : "") + "><span>" + LONG[d] + "</span>" + (h.on ? "" : '<span class="muted">Closed</span>') + "</label>" + (h.on ?
          '<div class="sm-hrs"><label>First job<input type="time" data-hd="' + d + '" data-hf="first" value="' + esc(h.first) + '"></label><label>Last job<input type="time" data-hd="' + d + '" data-hf="last" value="' + esc(h.last) + '"></label><label>One every<select data-hd="' + d + '" data-hf="gap">' +
          GAPS.map(function (g) { return '<option value="' + g[0] + '"' + (+h.gap === g[0] ? " selected" : "") + ">" + g[1] + "</option>"; }).join("") + '</select></label></div><p class="muted" data-hs="' + d + '">' + startsText(d) + "</p>" : "") + "</div>";
      }).join("");
    }
    function drawBlocked() {
      $("#st-blocked").innerHTML = blocked.length ? blocked.map(function (b) { return '<span class="sm-chip">' + esc(M.day(b, { weekday: "short", month: "short", day: "numeric", year: "numeric" })) + '<button type="button" data-bx="' + b + '" aria-label="Unblock ' + esc(M.day(b)) + '">×</button></span>'; }).join("") : '<span class="muted">None coming up.</span>';
    }
    function drawTimes() {
      week = JSON.parse(JSON.stringify(cfg.schedule.hours));
      blocked = (cfg.schedule.blocked || []).filter(function (b) { return b >= today(); }).sort();
      $("#st-on").checked = cfg.booking.on !== false; $("#st-closed").value = cfg.booking.closedMessage || "";
      $("#st-lead").value = String(cfg.schedule.leadDays); $("#st-weeks").value = String(cfg.schedule.weeksOut); $("#st-bdate").min = today();
      drawWeek(); drawBlocked();
    }
    $("#st-week").addEventListener("input", function (e) {
      var i = e.target, d = i.dataset.hd; if (!d) return;
      if (i.dataset.hf === "on") { week[d].on = i.checked; drawWeek(); $('[data-hd="' + d + '"]').focus(); return; }
      week[d][i.dataset.hf] = i.dataset.hf === "gap" ? +i.value : i.value;
      $('[data-hs="' + d + '"]').textContent = startsText(d);
    });
    $("#sm-times").addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.id === "st-same") {
        var from = [1, 2, 3, 4, 5].filter(function (d) { return week[d].on; })[0];
        if (!from) { A.toast("Turn on one weekday first."); return; }
        [1, 2, 3, 4, 5].forEach(function (d) { week[d] = JSON.parse(JSON.stringify(week[from])); }); drawWeek(); A.toast("Mon to Fri now match " + LONG[from] + ". Save to keep it.");
      }
      if (b.dataset.bx) { blocked = blocked.filter(function (x) { return x !== b.dataset.bx; }); drawBlocked(); }
      if (b.id === "st-badd") { var v = $("#st-bdate").value; if (v && blocked.indexOf(v) < 0) blocked.push(v); blocked.sort(); $("#st-bdate").value = ""; drawBlocked(); }
    });
    $("#sm-times").addEventListener("submit", function (e) {
      e.preventDefault();
      if ($("#st-bdate").value) $("#st-badd").click(); // a day picked but not added yet still counts
      var days = {}, bad = "";
      for (var d = 0; d < 7; d++) { days[d] = M.starts(week[d]); if (week[d].on && !days[d].length) bad = bad || LONG[d]; }
      if (bad) { A.setMsg(e.target.querySelector("[data-smst]"), "Check " + bad + "'s first and last job times.", true); return; }
      save(e.target, function (c) {
        c.booking = { on: $("#st-on").checked, closedMessage: $("#st-closed").value.trim() };
        c.schedule = { hours: JSON.parse(JSON.stringify(week)), days: days, blocked: blocked.slice(), leadDays: Number($("#st-lead").value), weeksOut: Number($("#st-weeks").value) };
      });
    });

    /* packages */
    function packCard(p) {
      var d = document.createElement("div"), k = Math.random().toString(36).slice(2, 7); d.className = "ad-card ad-form"; d.dataset.pack = "";
      d.innerHTML = '<div class="ad-grid3"><div class="field"><label for="n' + k + '">Name</label><input id="n' + k + '" data-f="name" maxlength="60" value="' + esc(p.name) + '"></div><div class="field"><label for="p' + k + '">Price ($)</label><input id="p' + k + '" data-f="price" inputmode="decimal" maxlength="8" value="' + esc(p.price) + '"></div><div class="field"><label for="w' + k + '">Warranty</label><input id="w' + k + '" data-f="warranty" maxlength="60" value="' + esc(p.warranty) + '"></div></div>' +
        '<div class="field"><label for="b' + k + '">Who it\'s for</label><input id="b' + k + '" data-f="blurb" maxlength="120" value="' + esc(p.blurb) + '"></div>' +
        '<div class="field"><label for="l' + k + '">What\'s included <span class="muted">one per line</span></label><textarea id="l' + k + '" data-f="bullets" class="sm-short" maxlength="600">' + esc((p.bullets || []).join("\n")) + "</textarea></div>" +
        '<div class="sm-bar"><label class="switch"><input type="checkbox" data-f="star"' + (p.star ? " checked" : "") + '><span>Most popular ribbon</span></label><button class="btn ghost small" type="button" data-px>Remove</button></div>';
      return d;
    }
    function drawPacks() {
      $("#sp2-list").innerHTML = ""; cfg.packages.forEach(function (p) { $("#sp2-list").appendChild(packCard(p)); });
      $("#sp2-fog").value = cfg.extras.fog === null ? "" : cfg.extras.fog; $("#sp2-big").value = cfg.extras.big === null ? "" : cfg.extras.big;
    }
    $("#sp2-add").addEventListener("click", function () { var c = packCard({ name: "", price: "", warranty: "", blurb: "" }); $("#sp2-list").appendChild(c); c.querySelector("input").focus(); });
    $("#sp2-list").addEventListener("click", function (e) { var b = e.target.closest("[data-px]"); if (b) b.closest("[data-pack]").remove(); });
    $("#sm-packs").addEventListener("submit", function (e) {
      e.preventDefault();
      var st = e.target.querySelector("[data-smst]"), bad = "", names = {}, fog = amount($("#sp2-fog").value), big = amount($("#sp2-big").value);
      var list = all("#sp2-list [data-pack]").map(function (c) {
        function g(f) { return c.querySelector('[data-f="' + f + '"]'); }
        var p = { name: g("name").value.trim(), blurb: g("blurb").value.trim(), price: amount(g("price").value), warranty: g("warranty").value.trim(), star: g("star").checked,
          bullets: g("bullets").value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean) };
        if (!p.name || !p.price) bad = "Every package needs a name and a price.";
        else if (names[p.name.toLowerCase()]) bad = "Two packages have the same name.";
        names[p.name.toLowerCase()] = 1; return p;
      });
      if (!list.length) bad = "Keep at least one package.";
      if (fog === false || big === false) bad = "Extras should be numbers, or blank.";
      if (bad) { A.setMsg(st, bad, true); return; }
      save(e.target, function (c) { c.packages = list; c.extras = { fog: fog, big: big }; });
    });

    /* wording */
    function drawWords() {
      $("#sw-phone").value = cfg.phone;
      $("#sw-list").innerHTML = WORDS.map(function (g) {
        return '<div class="ad-card ad-form"><h2>' + esc(g[0]) + "</h2>" + g[1].map(function (f) {
          var id = "sw-" + f[0], v = esc(cfg.text[f[0]]);
          return '<div class="field"><label for="' + id + '">' + esc(f[1]) + "</label>" + (f[2] ? '<textarea class="sm-short" id="' + id + '" data-w="' + f[0] + '" maxlength="900">' + v + "</textarea>" : '<input id="' + id + '" data-w="' + f[0] + '" maxlength="200" value="' + v + '">') + "</div>";
        }).join("") + "</div>";
      }).join("");
    }
    $("#sm-words").addEventListener("submit", function (e) {
      e.preventDefault();
      if ($("#sw-phone").value.replace(/\D/g, "").replace(/^1/, "").length !== 10) { A.setMsg(e.target.querySelector("[data-smst]"), "The phone number needs 10 digits.", true); return; }
      save(e.target, function (c) {
        c.phone = $("#sw-phone").value.trim();
        all("[data-w]").forEach(function (i) { c.text[i.dataset.w] = i.value.trim() || M.defaults.text[i.dataset.w]; });
      }).then(drawWords);
    });

    /* before & after */
    var pairs = [];
    function drawGal() { pairs = JSON.parse(JSON.stringify(cfg.gallery)); paintGal(); }
    function paintGal() {
      $("#sg-list").innerHTML = pairs.map(function (p, i) {
        return '<div class="ad-card ad-form"><div class="sm-pair">' + ["before", "after"].map(function (k) {
          return '<div class="sm-shot"><strong>' + (k === "before" ? "Before" : "After") + '</strong><div class="pv"' + (p[k] ? ' style="background-image:url(&quot;' + esc(encodeURI(p[k])) + '&quot;)"' : "") + ">" + (p[k] ? "" : "No photo") + '</div><label class="btn ghost small file-btn">' + (p[k] ? "Change" : "Add") + '<input type="file" accept="image/*" data-gf="' + i + " " + k + '" aria-label="' + k + " photo for pair " + (i + 1) + '"></label></div>';
        }).join("") + '</div><div class="field"><label for="sg-c' + i + '">Caption</label><input id="sg-c' + i + '" data-gc="' + i + '" maxlength="120" value="' + esc(p.caption) + '"></div><button class="btn ghost small" type="button" data-gx="' + i + '">Remove this pair</button></div>';
      }).join("");
    }
    $("#sg-add").addEventListener("click", function () { pairs.push({ before: "", after: "", caption: "" }); paintGal(); });
    $("#sg-list").addEventListener("input", function (e) { if (e.target.dataset.gc) pairs[+e.target.dataset.gc].caption = e.target.value; });
    $("#sg-list").addEventListener("click", function (e) { var b = e.target.closest("[data-gx]"); if (b) { pairs.splice(+b.dataset.gx, 1); paintGal(); } });
    $("#sg-list").addEventListener("change", function (e) {
      if (!e.target.dataset.gf) return;
      var f = (e.target.files || [])[0], p = e.target.dataset.gf.split(" "), pair = pairs[+p[0]], st = $("#sm-gal [data-smst]"); if (!f) return;
      A.setMsg(st, "Uploading…");
      A.shrink(f).then(function (blob) {
        if (["image/jpeg", "image/png", "image/webp"].indexOf(blob.type) < 0) throw new Error("Use a JPG or PNG photo.");
        var path = "smyh/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + (blob.type === "image/png" ? ".png" : blob.type === "image/webp" ? ".webp" : ".jpg");
        return sb.storage.from(A.BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: "604800" }).then(function (r) {
          if (r.error) throw r.error;
          pair[p[1]] = sb.storage.from(A.BUCKET).getPublicUrl(path).data.publicUrl; paintGal(); A.setMsg(st, "Photo added. Save to put it on the page.");
        });
      }).catch(function (err) { A.setMsg(st, A.friendly(err), true); });
    });
    $("#sm-gal").addEventListener("submit", function (e) {
      e.preventDefault();
      if (pairs.some(function (p) { return !p.before || !p.after; })) { A.setMsg(e.target.querySelector("[data-smst]"), "Every pair needs both photos.", true); return; }
      save(e.target, function (c) { c.gallery = pairs.map(function (p) { return { before: p.before, after: p.after, caption: String(p.caption || "").trim() }; }); });
    });

    load(); visits();
    // New bookings show up when you come back to the portal
    document.addEventListener("visibilitychange", function () { if (!document.hidden && $("#sm-form").hidden) load(); });
  }

  if (window.ADM && window.ADM.ready) start();
  else document.addEventListener("adm:ready", start);
})();
