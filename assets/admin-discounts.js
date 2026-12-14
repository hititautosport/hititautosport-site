/* Owner portal: Discounts tab.
   Timed sale -> site_settings key "sale". Codes -> site_discount_codes table (admins only).
   Checkout (/api/checkout) re-checks both on the server, so nothing here can be faked by a customer. */
(function () {
  "use strict";
  function start() {
    var A = window.ADM, sb = A.sb, $ = A.$, esc = A.esc, money = A.money, toast = A.toast, setMsg = A.setMsg, friendly = A.friendly;
    var codes = [], editing = null, dbReady = true;
    var SCOPE = { all: "everything", parts: "hard parts", merch: "merch" };

    // datetime-local <-> ISO (the browser's own time zone, so Eastern on your phone)
    function toLocal(iso) {
      if (!iso) return "";
      var d = new Date(iso); if (isNaN(d)) return "";
      var p = function (n) { return String(n).padStart(2, "0"); };
      return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes());
    }
    function fromLocal(v) { if (!v) return null; var d = new Date(v); return isNaN(d) ? undefined : d.toISOString(); }
    function when(iso) {
      var d = new Date(iso);
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" }) +
        " " + d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    }
    function pct(v) { var n = Number(String(v).replace(/[^\d.]/g, "")); return String(v).trim() === "" ? null : Math.round(n); }
    function status(on, s, e) {
      var now = Date.now();
      if (!on) return ["Off", "off"];
      if (e && Date.parse(e) <= now) return ["Ended", "off"];
      if (s && Date.parse(s) > now) return ["Starts " + when(s), "cat"];
      return ["Running now" + (e ? " · ends " + when(e) : ""), "live"];
    }

    /* ---------- database check ---------- */
    function checkDb() {
      return sb.from("site_discount_codes").select("code").limit(1).then(function (r) {
        dbReady = !r.error;
        $("#dc-db").hidden = dbReady;
      });
    }
    $("#dc-db-copy").addEventListener("click", function () {
      var msg = $("#dc-db-msg");
      fetch("supabase/2026-12-discounts.sql").then(function (r) { if (!r.ok) throw new Error(); return r.text(); })
        .then(function (sql) { return navigator.clipboard.writeText(sql); })
        .then(function () { setMsg(msg, "Copied. Paste it into a new query in the SQL Editor and tap Run, then reload this page."); })
        .catch(function () { setMsg(msg, "Couldn't copy here. Open supabase/2026-12-discounts.sql in your GitHub repo and copy it from there.", true); });
    });
    function needDb(err) {
      if (!dbReady || /site_settings_key_check|site_discount_codes|does not exist|schema cache/i.test((err && err.message) || "")) {
        $("#dc-db").hidden = false;
        return "Run the one-time database update at the top of this tab first.";
      }
      return friendly(err);
    }

    /* ---------- timed sale ---------- */
    var sale = {};
    function drawSaleState() {
      var on = $("#sa-on").checked, st = status(on, fromLocal($("#sa-start").value), fromLocal($("#sa-end").value));
      var chip = $("#sale-state");
      chip.textContent = st[0];
      chip.className = "chip-s " + st[1];
    }
    function fillSale() {
      $("#sa-on").checked = !!sale.on;
      $("#sa-label").value = sale.label || "";
      $("#sa-pct").value = sale.percent || "";
      $("#sa-scope").value = sale.appliesTo || "all";
      $("#sa-start").value = toLocal(sale.startsAt);
      $("#sa-end").value = toLocal(sale.endsAt);
      $("#sa-banner").checked = sale.banner !== false;
      drawSaleState();
    }
    function loadSale() {
      return sb.from("site_settings").select("value").eq("key", "sale").maybeSingle().then(function (r) {
        sale = (r.data && r.data.value) || {};
        fillSale();
      });
    }
    ["sa-on", "sa-start", "sa-end"].forEach(function (id) { $("#" + id).addEventListener("change", drawSaleState); });
    $("#sale-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var st = $("#sa-status"), on = $("#sa-on").checked, p = pct($("#sa-pct").value);
      var s = fromLocal($("#sa-start").value), en = fromLocal($("#sa-end").value);
      if (on && !(p >= 1 && p <= 90)) { setMsg(st, "Enter a percent off between 1 and 90.", true); $("#sa-pct").focus(); return; }
      if (s === undefined || en === undefined) { setMsg(st, "Check the start and end dates.", true); return; }
      if (s && en && Date.parse(en) <= Date.parse(s)) { setMsg(st, "The end has to be after the start.", true); return; }
      if (on && en && Date.parse(en) <= Date.now()) { setMsg(st, "That end time has already passed. Pick a later one or clear it.", true); return; }
      var next = { on: on, label: $("#sa-label").value.trim() || "Sale", percent: p || 0, appliesTo: $("#sa-scope").value,
        startsAt: s, endsAt: en, banner: $("#sa-banner").checked };
      sb.from("site_settings").upsert({ key: "sale", value: next }).then(function (r) {
        if (r.error) { setMsg(st, needDb(r.error), true); return; }
        sale = next; drawSaleState();
        var txt = !on ? "Saved. The sale is off." : status(true, s, en)[0].indexOf("Starts") === 0
          ? "Saved. " + next.percent + "% off " + SCOPE[next.appliesTo] + " starts " + when(s) + "."
          : "Saved. " + next.percent + "% off " + SCOPE[next.appliesTo] + " is live (shows on the site within a minute).";
        setMsg(st, txt);
      });
    });

    /* ---------- codes ---------- */
    function loadCodes() {
      return sb.from("site_discount_codes").select("*").order("created_at", { ascending: false }).then(function (r) {
        if (r.error) { codes = []; drawCodes(); return; }
        codes = r.data || []; drawCodes();
      });
    }
    function codeSummary(c) {
      var w = [];
      if (c.percent) w.push(c.percent + "% off " + SCOPE[c.applies_to]);
      if (c.free_shipping) w.push("free shipping");
      if (c.min_order) w.push("over " + money(c.min_order));
      return w.join(" · ");
    }
    function drawCodes() {
      var list = $("#dc-list");
      if (!codes.length) { list.innerHTML = '<div class="empty-ad">No codes yet. Tap <strong>Add a code</strong> to make one.</div>'; return; }
      list.innerHTML = codes.map(function (c, i) {
        var st = status(c.active, c.starts_at, c.ends_at);
        return '<article class="ad-row noimg"><div><h3 class="dc-code">' + esc(c.code) + '</h3><div class="meta">' + esc(codeSummary(c)) + "</div>" +
          (c.note ? '<div class="meta">' + esc(c.note) + "</div>" : "") +
          '<div class="chips"><span class="chip-s ' + st[1] + '">' + esc(st[0]) + "</span></div></div>" +
          '<div class="acts"><button class="btn small" type="button" data-dc-edit="' + i + '">Edit</button></div></article>';
      }).join("");
    }
    $("#dc-list").addEventListener("click", function (e) { var b = e.target.closest("[data-dc-edit]"); if (b) openCode(codes[+b.dataset.dcEdit]); });

    function openCode(c) {
      if (!dbReady) { $("#dc-db").hidden = false; $("#dc-db").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
      editing = c || null;
      $("#dc-title").textContent = c ? "Edit " + c.code : "Add a code";
      $("#dc-code").value = c ? c.code : "";
      $("#dc-code").disabled = !!c;
      $("#dc-pct").value = c ? (c.percent || "") : "";
      $("#dc-scope").value = c ? c.applies_to : "all";
      $("#dc-free").checked = !!(c && c.free_shipping);
      $("#dc-min").value = c && c.min_order != null ? Number(c.min_order).toFixed(2) : "";
      $("#dc-start").value = toLocal(c && c.starts_at);
      $("#dc-end").value = toLocal(c && c.ends_at);
      $("#dc-note").value = c ? c.note || "" : "";
      $("#dc-active").checked = c ? !!c.active : true;
      $("#dc-delete").hidden = !c;
      $("#dc-confirm").hidden = true;
      setMsg($("#dc-msg"), "");
      $("#dc-form").hidden = false;
      (c ? $("#dc-pct") : $("#dc-code")).focus();
    }
    function closeCode() { $("#dc-form").hidden = true; editing = null; }
    $("#dc-new").addEventListener("click", function () { openCode(null); });
    $("#dc-cancel").addEventListener("click", closeCode);
    $("#dc-code").addEventListener("input", function () {
      var v = this.value.toUpperCase().replace(/\s+/g, "").replace(/[^A-Z0-9_-]/g, "");
      if (v !== this.value) this.value = v;
    });

    $("#dc-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = $("#dc-msg");
      var code = $("#dc-code").value.trim().toUpperCase();
      var p = pct($("#dc-pct").value) || 0, free = $("#dc-free").checked;
      var minRaw = $("#dc-min").value.trim(), min = minRaw ? A.dollars(minRaw) : null;
      var s = fromLocal($("#dc-start").value), en = fromLocal($("#dc-end").value);
      if (!/^[A-Z0-9_-]{3,30}$/.test(code)) { setMsg(msg, "Codes are 3 to 30 letters or numbers (dashes and underscores are fine, no spaces).", true); $("#dc-code").focus(); return; }
      if (!editing && codes.some(function (c) { return c.code === code; })) { setMsg(msg, code + " already exists. Edit that one instead.", true); return; }
      if (p < 0 || p > 90) { setMsg(msg, "Percent off has to be between 1 and 90.", true); $("#dc-pct").focus(); return; }
      if (!p && !free) { setMsg(msg, "Give the code a percent off, free shipping, or both.", true); $("#dc-pct").focus(); return; }
      if (minRaw && !(min >= 0)) { setMsg(msg, "Enter the minimum order as a dollar amount, or leave it blank.", true); return; }
      if (s === undefined || en === undefined) { setMsg(msg, "Check the start and expiry dates.", true); return; }
      if (s && en && Date.parse(en) <= Date.parse(s)) { setMsg(msg, "It has to expire after it starts.", true); return; }
      var row = { percent: p, applies_to: $("#dc-scope").value, free_shipping: free, min_order: min || null,
        starts_at: s, ends_at: en, note: $("#dc-note").value.trim() || null, active: $("#dc-active").checked };
      var btn = $("#dc-save"); btn.disabled = true;
      var q = editing ? sb.from("site_discount_codes").update(row).eq("code", editing.code)
        : sb.from("site_discount_codes").insert(Object.assign({ code: code }, row));
      q.then(function (r) {
        btn.disabled = false;
        if (r.error) { setMsg(msg, /duplicate|unique/i.test(r.error.message) ? code + " already exists." : needDb(r.error), true); return; }
        toast(editing ? code + " saved" : code + " added");
        closeCode(); loadCodes();
      });
    });

    $("#dc-delete").addEventListener("click", function () { $("#dc-confirm").hidden = false; $("#dc-confirm-no").focus(); });
    $("#dc-confirm-no").addEventListener("click", function () { $("#dc-confirm").hidden = true; $("#dc-delete").focus(); });
    $("#dc-confirm-yes").addEventListener("click", function () {
      if (!editing) return;
      var code = editing.code;
      sb.from("site_discount_codes").delete().eq("code", code).then(function (r) {
        if (r.error) { setMsg($("#dc-msg"), friendly(r.error), true); return; }
        toast(code + " deleted"); closeCode(); loadCodes();
      });
    });

    checkDb().then(function () { loadSale(); loadCodes(); });
  }
  if (window.ADM && window.ADM.ready) start();
  else document.addEventListener("adm:ready", start);
})();
