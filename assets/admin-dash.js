/* Owner portal: Dashboard tab.
   Visitor numbers come from hq_site_stats (same source as Analytics). The to-do list is the site_todos table:
   checked off = done_at set, "2 weeks" = remind_on set 14 days out, then it shows up again by itself. */
(function () {
  "use strict";
  var TZ = "America/New_York", STALE = 5 * 60 * 1000;

  function dayKey(offset) {
    var today = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    var p = today.split("-");
    return new Date(Date.UTC(+p[0], p[1] - 1, +p[2] + (offset || 0))).toISOString().slice(0, 10);
  }
  function nice(key, long) {
    return new Date(key + "T12:00:00Z").toLocaleDateString("en-US", long ? { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" } : { month: "short", day: "numeric", timeZone: "UTC" });
  }

  function start() {
    var A = window.ADM;
    if (!A || start.done) return;
    start.done = true;
    var sb = A.sb, $ = A.$, esc = A.esc, items = [], lastLoad = 0;
    var nf = function (n) { return Number(n || 0).toLocaleString("en-US"); };

    /* ---------- numbers ---------- */
    function loadStats() {
      sb.rpc("hq_site_stats", { p_days: 15 }).then(function (r) {
        if (r.error) { A.setMsg($("#ds-msg"), A.friendly(r.error), true); return; }
        A.setMsg($("#ds-msg"), "");
        var map = {}, days = [], i;
        ((r.data && r.data.by_day) || []).forEach(function (d) { map[d.day] = d; });
        for (i = -13; i <= 0; i++) { var k = dayKey(i), d = map[k] || {}; days.push({ k: k, v: d.visitors || 0, p: d.views || 0 }); }
        var sum = function (a, f) { return a.reduce(function (t, x) { return t + x[f]; }, 0); };
        var week = days.slice(7), before = days.slice(0, 7);
        $("#ds-today").textContent = nf(days[13].v);
        $("#ds-yest").textContent = nf(days[12].v) + " yesterday";
        $("#ds-week").textContent = nf(sum(week, "v"));
        $("#ds-prev").textContent = nf(sum(before, "v")) + " the 7 days before";
        $("#ds-views").textContent = nf(sum(week, "p"));
        var max = Math.max.apply(null, days.map(function (x) { return x.v; })) || 1;
        $("#ds-days").innerHTML = days.map(function (x, n) {
          return '<div title="' + esc(nice(x.k) + ": " + nf(x.v)) + '"' + (n === 13 ? ' class="now"' : "") + '><b>' + nf(x.v) + '</b><i style="height:' + (x.v ? Math.max(4, x.v / max * 100) : 0).toFixed(1) + '%"></i></div>';
        }).join("");
        $("#ds-days").setAttribute("aria-label", "Visitors per day: " + days.map(function (x) { return nice(x.k) + " " + x.v; }).join(", "));
        $("#ds-day0").textContent = nice(days[0].k);
      });
      sb.from("smyh_bookings").select("id", { count: "exact", head: true }).eq("status", "new").then(function (r) {
        if (!r.error) $("#ds-book").textContent = nf(r.count);
      });
    }

    /* ---------- to-do list ---------- */
    function loadTodos() {
      return sb.from("site_todos").select("*").order("created_at", { ascending: true }).limit(1000).then(function (r) {
        if (r.error) { A.setMsg($("#td-msg"), A.friendly(r.error), true); return; }
        A.setMsg($("#td-msg"), ""); items = r.data || []; draw();
      });
    }
    function words(t) {
      var chat = /^https:\/\/claude\.ai\//.test(t.chat_url || "") ? '<a href="' + esc(t.chat_url) + '" target="_blank" rel="noopener">Open chat</a>' : "";
      return "<strong>" + esc(t.title) + "</strong>" + (t.note ? "<p>" + esc(t.note) + "</p>" : "") + chat;
    }
    function draw() {
      var today = dayKey(0);
      var open = items.filter(function (t) { return !t.done_at && (!t.remind_on || t.remind_on <= today); });
      var later = items.filter(function (t) { return !t.done_at && t.remind_on && t.remind_on > today; }).sort(function (a, b) { return a.remind_on < b.remind_on ? -1 : 1; });
      var done = items.filter(function (t) { return t.done_at; }).sort(function (a, b) { return a.done_at < b.done_at ? 1 : -1; });
      $("#td-count").textContent = open.length ? open.length + " open" : "";
      $("#td-list").innerHTML = open.length ? open.map(function (t) {
        return '<li class="td"><label class="td-check"><input type="checkbox" data-done="' + esc(t.id) + '" aria-label="Mark done: ' + esc(t.title) + '"></label>' +
          '<div class="td-txt">' + (t.remind_on ? '<span class="chip-s new">Reminder</span>' : "") + words(t) + "</div>" +
          '<button class="btn small ghost td-later" type="button" data-later="' + esc(t.id) + '" aria-label="Remind me in 2 weeks: ' + esc(t.title) + '">2 weeks</button></li>';
      }).join("") : '<li class="muted">Nothing open right now.</li>';
      function side(box, list, label, when, back) {
        $(box).hidden = !list.length;
        $(box + " summary").textContent = label + " (" + list.length + ")";
        $(box + " ul").innerHTML = list.slice(0, 50).map(function (t) {
          return '<li class="td"><div class="td-txt"><strong>' + esc(t.title) + "</strong><p>" + esc(when(t)) + '</p></div><button class="btn small ghost" type="button" data-back="' + esc(t.id) + '" aria-label="' + back + ": " + esc(t.title) + '">' + back + "</button></li>";
        }).join("");
      }
      side("#td-snoozed", later, "Coming back later", function (t) { return "Back on " + nice(t.remind_on); }, "Bring back");
      side("#td-done", done, "Finished", function (t) { return "Done " + new Date(t.done_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: TZ }); }, "Reopen");
    }

    var barTimer;
    function undoBar(text, undo) {
      var bar = $("#td-undo");
      bar.querySelector("span").textContent = text;
      bar.querySelector("button").onclick = function () { bar.hidden = true; undo(); };
      bar.hidden = false;
      clearTimeout(barTimer); barTimer = setTimeout(function () { bar.hidden = true; }, 7000);
    }
    // Shows the change right away, then saves. Puts it back if the save fails.
    function change(id, patch, text) {
      var t = items.find(function (x) { return x.id === id; });
      if (!t) return;
      var old = { done_at: t.done_at, remind_on: t.remind_on };
      Object.assign(t, patch); draw();
      sb.from("site_todos").update(Object.assign({ updated_at: new Date().toISOString() }, patch)).eq("id", id).select("id").then(function (r) {
        if (r.error || !r.data || !r.data.length) {
          Object.assign(t, old); draw(); $("#td-undo").hidden = true;
          A.setMsg($("#td-msg"), r.error ? A.friendly(r.error) : "That didn't save. Refresh and try again.", true);
          return;
        }
        A.setMsg($("#td-msg"), "");
        if (text) undoBar(text, function () { change(id, old); });
      });
    }
    $("#panel-dash").addEventListener("change", function (e) {
      var id = e.target.dataset && e.target.dataset.done;
      if (id) change(id, { done_at: new Date().toISOString() }, "Marked done.");
    });
    $("#panel-dash").addEventListener("click", function (e) {
      var l = e.target.closest("[data-later]"), b = e.target.closest("[data-back]");
      if (l) { var on = dayKey(14); change(l.dataset.later, { remind_on: on }, "Back on " + nice(on) + "."); }
      if (b) change(b.dataset.back, { done_at: null, remind_on: null });
    });
    $("#td-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var input = $("#td-new"), title = input.value.trim(), btn = $("#td-add");
      if (!title) { input.focus(); return; }
      btn.disabled = true;
      sb.from("site_todos").insert({ title: title }).select().single().then(function (r) {
        btn.disabled = false;
        if (r.error) { A.setMsg($("#td-msg"), A.friendly(r.error), true); return; }
        A.setMsg($("#td-msg"), ""); input.value = ""; items.push(r.data); draw();
      });
    });

    function load() { lastLoad = Date.now(); $("#ds-date").textContent = nice(dayKey(0), true); loadStats(); loadTodos(); }
    $("#ds-gobook").addEventListener("click", function () { $("#tab-smyh").click(); window.scrollTo(0, 0); });
    $("#tab-dash").addEventListener("click", load);
    // Reopening the home screen app shows fresh numbers.
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && !$("#panel-dash").hidden && Date.now() - lastLoad > STALE) load();
    });
    load();
  }

  if (window.ADM && window.ADM.ready) start();
  else document.addEventListener("adm:ready", start);
})();
