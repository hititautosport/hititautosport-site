/* Owner portal: Fox 2 Edge tab.
   Reads one summary function in the Hit It HQ Supabase (hq_f2e_stats). It only returns data to HQ admins;
   the rows are written by the beta page at /f2e-cm3z9ju248/. */
(function () {
  "use strict";

  var SCREEN = { home: "Home", specs: "Specs", calc: "Calculators", garage: "Garage", settings: "Settings", pick: "Picking a car", profile: "Car setup" };
  var BAR = {
    "specs:torque": "Torque specs", c0: "Tire size compare", c1: "RPM at speed", c2: "Offset and backspacing", c3: "Torque units",
    c4: "Brake calculator", c5: "Rear suspension calculator", "c:wif": "Wheel it Fit?",
    "set:display": "Settings: Display", "set:data": "Settings: Data and units", "set:start": "Settings: Start up", "set:mine": "Settings: Your data",
    "set:help": "Settings: Help and tour", "set:suggest": "Settings: Suggest a change", "set:inbox": "Settings: Suggestions inbox",
    "set:privacy": "Settings: Privacy policy", "set:about": "Settings: About"
  };
  var PREFIX = { s: "Specs", tc: "Torque (chassis)", te: "Torque (engine)" };
  var SCROLL = ["Didn't scroll", "Reached 25%", "Reached 50%", "Reached 75%", "Reached the bottom"];
  var TIME = ["Under 1 minute", "1 to 3 minutes", "3 to 10 minutes", "10 minutes or more"];
  var SOURCES = [[/facebook|^fb$/, "Facebook"], [/instagram/, "Instagram"], [/(^|\.)google\./, "Google"], [/bing\.com$/, "Bing"], [/duckduckgo/, "DuckDuckGo"],
    [/^t\.co$|twitter|x\.com$/, "X / Twitter"], [/tiktok/, "TikTok"], [/youtube/, "YouTube"], [/reddit/, "Reddit"]];

  function source(s) {
    s = String(s || "").toLowerCase();
    if (!s) return "Direct link, text or email";
    for (var i = 0; i < SOURCES.length; i++) if (SOURCES[i][0].test(s)) return SOURCES[i][1];
    return s;
  }
  function cap(t) { t = String(t || ""); return t.charAt(0).toUpperCase() + t.slice(1); }
  function actionName(a) {
    a = String(a || "");
    if (a === "suggest_fix") return "Tapped Suggest a fix";
    if (a.indexOf("setting:") === 0) return "Changed a setting: " + a.slice(8);
    if (a.indexOf("bar:") === 0) {
      var id = a.slice(4);
      if (BAR[id]) return BAR[id];
      var parts = id.split(":"), pre = PREFIX[parts[0]];
      if (pre) return pre + ": " + parts.slice(parts[0] === "te" ? 2 : 1).map(cap).join(" › ");
      return id;
    }
    return a;
  }
  function dur(s) {
    s = Math.round(Number(s) || 0);
    if (s < 60) return s + "s";
    var m = Math.floor(s / 60), r = s % 60;
    if (m < 60) return m + "m" + (r ? " " + r + "s" : "");
    var h = Math.floor(m / 60); m = m % 60;
    return h + "h" + (m ? " " + m + "m" : "");
  }

  function start() {
    var A = window.ADM;
    if (!A || start.done) return;
    start.done = true;
    var sb = A.sb, $ = A.$, esc = A.esc, loaded = false, busy = false;
    var nf = function (n) { return Number(n || 0).toLocaleString("en-US"); };
    function range() { var r = document.querySelector('input[name="f2-range"]:checked'); return r ? Number(r.value) : 30; }

    function bars(el, rows, label, value, sub) {
      if (!rows.length) { el.innerHTML = '<p class="muted">Nothing yet.</p>'; return; }
      var max = Math.max.apply(null, rows.map(value)) || 1;
      el.innerHTML = '<ul class="an-bars">' + rows.map(function (r) {
        var v = value(r);
        return '<li><div class="an-bl"><span>' + esc(label(r)) + "</span>" + (sub ? "<small>" + esc(sub(r)) + "</small>" : "") + "</div>" +
          '<div class="an-bt"><div style="width:' + (v ? Math.max(2, v / max * 100) : 0).toFixed(1) + '%"></div></div><b>' + nf(v) + "</b></li>";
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
        out.push({ d: d, v: map[key] || 0 });
      }
      var max = Math.max.apply(null, out.map(function (x) { return x.v; })) || 1;
      var fmt = function (d) { return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }); };
      $("#f2-days").innerHTML = out.map(function (x) {
        return '<div title="' + esc(fmt(x.d) + ": " + x.v + " " + (x.v === 1 ? "person" : "people")) + '"><i style="height:' + (x.v ? Math.max(4, x.v / max * 100) : 0).toFixed(1) + '%"></i></div>';
      }).join("");
      $("#f2-days").setAttribute("aria-label", "People per day, " + fmt(out[0].d) + " to " + fmt(out[out.length - 1].d));
      $("#f2-day0").textContent = fmt(out[0].d);
      $("#f2-day1").textContent = "Today";
    }

    function load() {
      if (busy) return; busy = true;
      var n = range(), msg = $("#f2-msg");
      A.setMsg(msg, "Loading…");
      sb.rpc("hq_f2e_stats", { p_days: n }).then(function (r) {
        busy = false;
        if (r.error) {
          if (/hq_f2e_stats|does not exist|schema cache|PGRST202/i.test(String(r.error.message || r.error.code || ""))) { $("#f2-hint").hidden = false; A.setMsg(msg, ""); }
          else A.setMsg(msg, A.friendly(r.error), true);
          return;
        }
        $("#f2-hint").hidden = true;
        A.setMsg(msg, "");
        loaded = true;
        var d = r.data || {};
        $("#f2-visitors").textContent = nf(d.visitors);
        $("#f2-returning").textContent = d.returning ? nf(d.returning) + " came back on another day" : "";
        $("#f2-visits").textContent = nf(d.visits);
        $("#f2-bounced").textContent = d.bounced ? nf(d.bounced) + " left right away" : "";
        $("#f2-avg").textContent = d.avg_secs ? dur(d.avg_secs) : "–";
        $("#f2-median").textContent = d.median_secs ? "Typical visit " + dur(d.median_secs) : "";
        $("#f2-total").textContent = d.total_secs ? dur(d.total_secs) : "–";
        $("#f2-longest").textContent = d.longest_secs ? "Longest visit " + dur(d.longest_secs) : "";
        days(d.by_day || [], n);
        bars($("#f2-time"), (d.time_buckets || []).map(function (v, i) { return { k: TIME[i], v: v }; }), function (x) { return x.k; }, function (x) { return x.v; });
        bars($("#f2-scroll"), (d.scroll_buckets || []).map(function (v, i) { return { k: SCROLL[i], v: v }; }), function (x) { return x.k; }, function (x) { return x.v; });
        bars($("#f2-screens"), d.screens || [], function (x) { return SCREEN[x.screen] || x.screen; }, function (x) { return x.people; }, function (x) { return nf(x.opens) + " opens"; });
        bars($("#f2-actions"), d.actions || [], function (x) { return actionName(x.action); }, function (x) { return x.people; }, function (x) { return nf(x.times) + "×"; });
        var src = {};
        (d.sources || []).forEach(function (x) { var k = source(x.source); src[k] = (src[k] || 0) + x.visitors; });
        bars($("#f2-sources"), Object.keys(src).map(function (k) { return { k: k, v: src[k] }; }).sort(function (a, b) { return b.v - a.v; }), function (x) { return x.k; }, function (x) { return x.v; });
        bars($("#f2-devices"), d.devices || [], function (x) { return cap(x.device); }, function (x) { return x.visitors; });
        table($("#f2-recent"), ["When", "Device", "From", "Time", "Screens", "Scrolled", "Taps"], (d.recent || []).map(function (x) {
          var when = new Date(x.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
          return [when + (x.returning ? " (returning)" : ""), cap(x.device), source(x.src), x.secs ? dur(x.secs) : "under 20s", nf(x.screens), x.depth ? x.depth + "%" : "–", nf(x.actions)];
        }));
      }).catch(function (e) { busy = false; A.setMsg(msg, A.friendly(e), true); });
    }

    $("#tab-f2e").addEventListener("click", function () { if (!loaded) load(); });
    $("#f2-refresh").addEventListener("click", load);
    document.querySelectorAll('input[name="f2-range"]').forEach(function (r) { r.addEventListener("change", load); });
  }

  if (window.ADM && window.ADM.ready) start();
  else document.addEventListener("adm:ready", start);
})();
