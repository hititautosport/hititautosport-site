/* Owner portal: Analytics tab.
   Reads two summary functions in the Hit It HQ Supabase (hq_site_stats and hq_calc_stats).
   They only return data to HQ admins; the tables are written by site.js and brake-calc.js. */
(function () {
  "use strict";

  var FRONT = {
    sn95gt9498: "94–98 GT/V6 single piston", sn95gt9904: "99–04 GT/V6 PBR (45mm)", cobra9498: "94–98 Cobra PBR",
    cobra9904: "99–04 Cobra / Bullitt / Mach 1 PBR", cobrar00: "2000 Cobra R Brembo", fiat: "Fiat Coupe Brembo",
    ats: "Cadillac ATS Brembo", xts: "Cadillac XTS Brembo (14\")", s197gt: "05–10 GT / 11–14 V6 PBR", s197gt11: "11–14 GT PBR (13.2\")",
    gt500: "GT500 / Boss / GT Brembo", gt500_6: "13–14 GT500 6-piston", s550gt: "S550 GT 4-piston (46mm)",
    s550pp: "S550 PP 6-piston", wil_fnsl6r13: "Wilwood FNSL6R 12.88\"", wil_fnsl6r14: "Wilwood FNSL6R 14\"",
    wil_aero6: "Wilwood AERO6 14\"", wil_fsl4r12: "Wilwood FSL4R 12.19\"", wil_fsl4r13: "Wilwood FSL4R 12.88\"",
    baer6p13: "Baer Pro+ 6P 13\"", baer6p14: "Baer Pro+ 6P 14\"", baer6s14: "Baer Extreme+ 6S 14\"",
    st40_332: "StopTech ST-40 332mm", st40_355: "StopTech ST-40 355mm", aero_ac251: "Aerospace AC-251 drag", custom: "Custom caliper"
  };
  var REAR = {
    sn95r: "SN95 38mm (factory)", cobrar: "Cobra 38mm on 11.65\"", sn95big: "38mm on 13.8\" (relocation)",
    taurus: "Taurus/Sable 43mm", tauruscobra: "Taurus 43mm on 11.65\"", s197r: "S197 42.8mm",
    s550r: "S550 13\" (45mm)", explorer20: "20+ Explorer EPB 41mm (12.6\")", explorer20hd: "20+ Explorer ST/PIU EPB 45mm (13.78\")",
    wil_cpb: "Wilwood CPB 12.88\"", baer6p_r13: "Baer Pro+ rear 6P 13\"", baer6s_r14: "Baer Extreme+ rear 6S 14\"", custom: "Custom rear"
  };
  var HREAR = Object.assign({}, REAR, { d154_112: "Wilwood D154 dual 1.12\"", d154_162: "Wilwood D154 dual 1.62\"", d154_250: "Wilwood D154 single 2.50\"" });
  var LEVER = { wil: "Wilwood, 11:1", sikky: "Sikky, 9:1", ex6: "Short lever, 6:1", custom: "Other ratio" };
  var HBORE = { "0.625": "5/8\"", "0.7": ".70\"", "0.75": "3/4\"", "0.8125": "13/16\"", "0.875": "7/8\"", "1": "1\"" };
  var SUSP = { mcp: "MacPherson strut", slat: "SLA, tall knuckle", slas: "SLA, short knuckle", sol: "Solid axle" };
  var CALCS = [["brake", "Brake"], ["rear_calc", "Suspension"], ["handbrake", "Handbrake"], ["wheel_fit", "Wheel fitment"]];
  var LAYOUT = { f4: "Factory 4-link", ph: "5-link", p3: "3-link + panhard", wa: "Wishbone, point on axle", ta: "Torque arm + panhard", wc: "Wishbone, point on chassis" };
  var USE = { drift: "Drift", auto: "Autocross", road: "Road course", drag: "Drag" };
  var TAB = { setup: "Setup", measure: "Measure", tune: "Tune", report: "Report", settings: "Settings" };
  var KIND = { txt: "Text file (can reopen)", pdf: "PDF report", jpg: "Image" };
  var ASSIST = { manual: "Manual", vac: "Vacuum booster", hydro: "Hydroboost" };
  var PAGES = {
    "/": "Home", "/blog": "Blog", "/resources": "Resources", "/brake-calculator": "Brake calculator",
    "/blog-mustang-manual-brake-conversion": "Blog: manual brake conversion",
    "/coyote-swap-guides": "Coyote Swap Guides", "/merch-tent": "Merch Tent", "/hard-parts": "Hard Parts",
    "/cad-3d-printing": "CAD & 3D Printing", "/about-us": "About Us", "/team": "Team", "/contact": "Contact",
    "/builds": "Builds", "/part": "Part page", "/rear-suspension-calculator": "Rear suspension calculator", "/wheel-fitment-calculator": "Wheel it Fit?", "/handbrake-calculator": "Handbrake calculator"
  };

  function bore(b) {
    var m = { "0.8268": "21mm (Fox)", "0.875": "7/8\" (79–81 Fox)", "0.9375": "15/16\"", "1": "1\"", "1.0625": "1-1/16\"", "1.125": "1-1/8\"" };
    var k = String(Number(b));
    return m[k] || (Number(b).toFixed(3) + "\"");
  }
  function source(s) {
    s = String(s || "").toLowerCase();
    if (!s) return "Direct or typed in";
    if (/(^|\.)facebook\.com$|^fb$|facebook/.test(s)) return "Facebook";
    if (/instagram/.test(s)) return "Instagram";
    if (/(^|\.)google\./.test(s)) return "Google";
    if (/bing\.com$/.test(s)) return "Bing";
    if (/duckduckgo/.test(s)) return "DuckDuckGo";
    if (/^t\.co$|twitter|x\.com$/.test(s)) return "X / Twitter";
    if (/tiktok/.test(s)) return "TikTok";
    if (/youtube/.test(s)) return "YouTube";
    if (/reddit/.test(s)) return "Reddit";
    return s;
  }
  function pageName(p) {
    if (PAGES[p]) return PAGES[p];
    var m = /^\/blog-(.+)$/.exec(p);
    if (m) return "Blog: " + m[1].replace(/-/g, " ");
    m = /^\/build\?car=(.+)$/.exec(p);
    if (m) return "Build: " + decodeURIComponent(m[1]).replace(/-/g, " ");
    return p;
  }

  function start() {
    var A = window.ADM;
    if (!A || start.done) return;
    start.done = true;
    var sb = A.sb, $ = A.$, esc = A.esc;
    var loaded = false, busy = false;
    var nf = function (n) { return Number(n || 0).toLocaleString("en-US"); };

    // Don't count the owner's own visits on this device (default on once signed in here).
    var ownerBox = $("#an-owner");
    try {
      if (localStorage.getItem("hia_owner") === null) localStorage.setItem("hia_owner", "1");
      ownerBox.checked = localStorage.getItem("hia_owner") === "1";
    } catch (e) { ownerBox.disabled = true; }
    ownerBox.addEventListener("change", function () {
      try { localStorage.setItem("hia_owner", ownerBox.checked ? "1" : "0"); } catch (e) {}
      A.toast(ownerBox.checked ? "Your visits on this device won't be counted." : "Your visits on this device will be counted.");
    });

    function range() { var r = document.querySelector('input[name="an-range"]:checked'); return r ? Number(r.value) : 30; }

    function bars(el, rows, label, value, sub) {
      if (!rows.length) { el.innerHTML = '<p class="muted">Nothing yet.</p>'; return; }
      var max = Math.max.apply(null, rows.map(value)) || 1;
      el.innerHTML = '<ul class="an-bars">' + rows.map(function (r) {
        var v = value(r);
        return '<li><div class="an-bl"><span>' + esc(label(r)) + "</span>" + (sub ? "<small>" + esc(sub(r)) + "</small>" : "") + "</div>" +
          '<div class="an-bt"><div style="width:' + Math.max(2, v / max * 100).toFixed(1) + '%"></div></div><b>' + nf(v) + "</b></li>";
      }).join("") + "</ul>";
    }
    function table(el, head, rows) {
      if (!rows.length) { el.innerHTML = '<p class="muted">Nothing yet.</p>'; return; }
      el.innerHTML = "<table><thead><tr>" + head.map(function (h) { return '<th scope="col">' + esc(h) + "</th>"; }).join("") +
        "</tr></thead><tbody>" + rows.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + esc(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>";
    }
    function days(byDay, n) {
      var map = {}; byDay.forEach(function (d) { map[d.day] = d.visitors; });
      var out = [], now = new Date();
      for (var i = n - 1; i >= 0; i--) {
        var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        var key = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
        out.push({ key: key, d: d, v: map[key] || 0 });
      }
      var max = Math.max.apply(null, out.map(function (x) { return x.v; })) || 1;
      var fmt = function (d) { return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }); };
      $("#an-days").innerHTML = out.map(function (x) {
        return '<div title="' + esc(fmt(x.d) + ": " + x.v + " visitor" + (x.v === 1 ? "" : "s")) + '"><i style="height:' + (x.v ? Math.max(4, x.v / max * 100) : 0).toFixed(1) + '%"></i></div>';
      }).join("");
      $("#an-days").setAttribute("aria-label", "Visitors per day, " + fmt(out[0].d) + " to " + fmt(out[out.length - 1].d) + ". Busiest day: " + max + ".");
      $("#an-day0").textContent = fmt(out[0].d);
      $("#an-day1").textContent = "Today · busiest day " + nf(max === 1 && !out.some(function (x) { return x.v; }) ? 0 : max);
    }

    function load() {
      if (busy) return; busy = true;
      var n = range(), msg = $("#an-msg");
      A.setMsg(msg, "Loading…");
      Promise.all([sb.rpc("hq_site_stats", { p_days: n }), sb.rpc("hq_calc_stats", { p_days: n })]).then(function (res) {
        busy = false;
        var err = res[0].error || res[1].error;
        if (err) { A.setMsg(msg, A.friendly(err), true); return; }
        A.setMsg(msg, "");
        loaded = true;
        var s = res[0].data || {}, c = res[1].data || {};
        $("#an-visitors").textContent = nf(s.visitors);
        $("#an-views").textContent = nf(s.views);
        $("#an-calcpeople").textContent = nf(c.people);
        $("#an-combos").textContent = nf(c.combos);
        days(s.by_day || [], n);
        bars($("#an-pages"), s.pages || [], function (r) { return pageName(r.path); }, function (r) { return r.visitors; }, function (r) { return nf(r.views) + " views"; });
        var src = {};
        (s.sources || []).forEach(function (r) { var k = source(r.source); src[k] = (src[k] || 0) + r.visitors; });
        bars($("#an-sources"), Object.keys(src).map(function (k) { return { k: k, v: src[k] }; }).sort(function (a, b) { return b.v - a.v; }),
          function (r) { return r.k; }, function (r) { return r.v; });
        bars($("#an-devices"), s.devices || [], function (r) { return r.device.charAt(0).toUpperCase() + r.device.slice(1); }, function (r) { return r.visitors; });
        bars($("#an-fronts"), c.fronts || [], function (r) { return FRONT[r.id] || r.id; }, function (r) { return r.people; }, function (r) { return nf(r.runs) + " calculations"; });
        bars($("#an-rears"), c.rears || [], function (r) { return REAR[r.id] || r.id; }, function (r) { return r.people; }, function (r) { return nf(r.runs) + " calculations"; });
        table($("#an-pairs"), ["Front", "Rear", "People", "Runs", "Avg bias", "Avg pedal"], (c.pairs || []).map(function (r) {
          return [FRONT[r.front] || r.front, REAR[r.rear] || r.rear, nf(r.people), nf(r.runs), r.bias == null ? "–" : r.bias + "%", r.pedal == null ? "–" : r.pedal + " lb"];
        }));
        loadRear(n);
        loadTools(n);
        bars($("#an-assist"), c.assist || [], function (r) { return ASSIST[r.assist] || r.assist; }, function (r) { return r.people; });
        bars($("#an-bores"), c.bores || [], function (r) { return bore(r.bore); }, function (r) { return r.people; });
        table($("#an-recent"), ["When", "Front", "Rear", "Setup", "Bias", "Pedal", "Page"], (c.recent || []).map(function (r) {
          var when = new Date(r.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
          return [when, FRONT[r.front] || r.front, REAR[r.rear] || r.rear, (ASSIST[r.assist] || "–") + (r.bore ? ", " + bore(r.bore) : ""),
            r.bias == null ? "–" : r.bias + "%", r.pedal == null ? "–" : r.pedal + " lb", r.page === "blog" ? "Blog post" : "Calculator page"];
        }));
      }).catch(function (e) { busy = false; A.setMsg(msg, A.friendly(e), true); });
    }

    function pct(a, b) { return b ? Math.round(a / b * 100) + "% of visitors" : ""; }
    function loadRear(n) {
      sb.rpc("hq_rear_stats", { p_days: n }).then(function (r) {
        var hint = $("#an-rear-hint");
        if (r.error) { hint.hidden = false; return; }
        hint.hidden = true;
        var d = r.data || {};
        $("#an-r-visitors").textContent = nf(d.visitors);
        $("#an-r-views").textContent = nf(d.views) + " page views";
        $("#an-r-users").textContent = nf(d.users);
        $("#an-r-userrate").textContent = pct(d.users, d.visitors);
        $("#an-r-exports").textContent = nf(d.exports);
        $("#an-r-exprate").textContent = d.exporters ? nf(d.exporters) + " people" + (d.users ? " (" + Math.round(d.exporters / d.users * 100) + "% of users)" : "") : "";
        $("#an-r-imports").textContent = nf(d.imports);
        bars($("#an-r-kinds"), d.export_kinds || [], function (x) { return KIND[x.kind] || x.kind; }, function (x) { return x.exports; });
        bars($("#an-r-layouts"), d.layouts || [], function (x) { return LAYOUT[x.layout] || x.layout; }, function (x) { return x.people; });
        bars($("#an-r-uses"), d.uses || [], function (x) { return USE[x.use] || x.use; }, function (x) { return x.people; });
        bars($("#an-r-tabs"), d.tabs || [], function (x) { return TAB[x.tab] || x.tab; }, function (x) { return x.people; });
        var src = {};
        (d.sources || []).forEach(function (x) { var k = source(x.source); src[k] = (src[k] || 0) + x.visitors; });
        bars($("#an-r-sources"), Object.keys(src).map(function (k) { return { k: k, v: src[k] }; }).sort(function (a, b) { return b.v - a.v; }), function (x) { return x.k; }, function (x) { return x.v; });
        bars($("#an-r-devices"), d.devices || [], function (x) { return x.device.charAt(0).toUpperCase() + x.device.slice(1); }, function (x) { return x.visitors; });
        var extra = [];
        if (d.setups) extra.push(nf(d.setups) + " setups added to compare");
        if (d.autotuners) extra.push(nf(d.autotuners) + " " + (d.autotuners === 1 ? "person" : "people") + " ran auto-tune");
        if (d.pdf_failed) extra.push(nf(d.pdf_failed) + " PDF export" + (d.pdf_failed === 1 ? "" : "s") + " failed");
        $("#an-r-extra").textContent = extra.join(" · ");
      });
    }

    // Handbrake and wheel fitment calculators, plus the side-by-side table
    function loadTools(n) {
      sb.rpc("hq_tool_stats", { p_days: n }).then(function (r) {
        if (r.error) { A.setMsg($("#an-msg"), A.friendly(r.error), true); return; }
        var all = r.data || {};
        table($("#an-all"), ["Calculator", "Visitors", "Used it", "Page views"], CALCS.map(function (c) {
          var d = all[c[0]] || {};
          return [c[1], nf(d.visitors), nf(d.users), nf(d.views)];
        }));
        function one(tool, p, lists) {
          var d = all[tool] || {}, put = function (id, v) { var el = $("#an-" + p + "-" + id); if (el) el.textContent = v; };
          var picks = function (key) {
            return (d.picks || []).filter(function (x) { return x.pick.indexOf(key + ":") === 0; }).map(function (x) { return { k: x.pick.slice(key.length + 1), v: x.people }; });
          };
          put("visitors", nf(d.visitors)); put("views", nf(d.views) + " page views"); put("users", nf(d.users));
          put("rate", d.users <= d.visitors ? pct(d.users, d.visitors) : "");
          put("compares", nf(d.compares)); put("shares", nf(d.shares));
          put("measured", nf((picks("meas").filter(function (x) { return x.k === "yes"; })[0] || {}).v));
          Object.keys(lists).forEach(function (key) {
            bars($("#an-" + p + "-" + key), picks(key).slice(0, 15), function (x) { return lists[key](x.k); }, function (x) { return x.v; });
          });
          var src = {};
          (d.sources || []).forEach(function (x) { var k = source(x.source); src[k] = (src[k] || 0) + x.visitors; });
          bars($("#an-" + p + "-sources"), Object.keys(src).map(function (k) { return { k: k, v: src[k] }; }).sort(function (a, b) { return b.v - a.v; }), function (x) { return x.k; }, function (x) { return x.v; });
          bars($("#an-" + p + "-devices"), d.devices || [], function (x) { return x.device.charAt(0).toUpperCase() + x.device.slice(1); }, function (x) { return x.visitors; });
        }
        var same = function (k) { return k; };
        one("handbrake", "h", { rear: function (k) { return HREAR[k] || k; }, lever: function (k) { return LEVER[k] || k; }, bore: function (k) { return HBORE[k] || k; } });
        one("wheel_fit", "w", { size: same, tire: same, susp: function (k) { return SUSP[k] || k; } });
      });
    }

    // Which stats to show: website, brake calculator or suspension calculator (remembered on this device)
    // Settings-style menu: Analytics shows a row for each; tap one to open its stats.
    var NAMES = { site: "Website visits", all: "All calculators", brake: "Brake calculator", rear: "Suspension calculator", hand: "Handbrake calculator", wheel: "Wheel fitment calculator" };
    function showView(v) {
      var open = !!NAMES[v];
      $("#an-menu").hidden = open;
      $("#an-back").hidden = !open;
      $("#an-controls").hidden = !open;
      $("#an-sub").hidden = open;
      $("#an-title").textContent = open ? NAMES[v] : "Analytics";
      document.querySelectorAll(".an-view").forEach(function (el) { el.hidden = el.dataset.an !== v; });
      window.scrollTo(0, 0);
      if (open && !loaded) load();
    }
    document.querySelectorAll(".an-menu [data-view]").forEach(function (b) {
      b.addEventListener("click", function () { showView(b.dataset.view); });
    });
    $("#an-back").addEventListener("click", function () { showView(""); });
    showView("");

    $("#tab-analytics").addEventListener("click", function () { showView(""); if (!loaded) load(); });
    $("#an-refresh").addEventListener("click", load);
    document.querySelectorAll('input[name="an-range"]').forEach(function (r) { r.addEventListener("change", load); });
  }

  if (window.ADM && window.ADM.ready) start();
  else document.addEventListener("adm:ready", start);
})();
