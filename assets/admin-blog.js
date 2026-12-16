/* Owner portal: Blog tab. Turn posts on or off and edit a post's title, summary and text.
   Saves to site_content: "blogPosts" holds { slug: { on, title, summary } } and
   "post:<slug>" holds { html, updated } for an edited body. The site applies both
   (functions/[page].js for the post page, site.js for the post lists). */
(function () {
  "use strict";
  function start() {
    var A = window.ADM;
    if (!A || start.done) return;
    start.done = true;
    var sb = A.sb, $ = A.$, esc = A.esc;
    var posts = ((window.HIA || {}).blog || []).slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var meta = {}, edited = {}, cur = null;

    function fmt(d) { var p = String(d).split("-"); return ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+p[1] - 1] + " " + (+p[2]) + ", " + p[0]; }

    function load() {
      return sb.from("site_content").select("key,value").or("key.eq.blogPosts,key.like.post:*").then(function (r) {
        if (r.error) { A.setMsg($("#bl-msg"), A.friendly(r.error), true); return; }
        meta = {}; edited = {};
        (r.data || []).forEach(function (row) {
          if (row.key === "blogPosts") meta = row.value || {};
          else if (row.value && row.value.html) edited[row.key.slice(5)] = row.value;
        });
        draw();
      });
    }

    function draw() {
      var box = $("#bl-list");
      if (!posts.length) { box.innerHTML = '<p class="muted">No posts yet.</p>'; return; }
      box.innerHTML = posts.map(function (p) {
        var m = meta[p.slug] || {}, on = m.on !== false;
        var changed = !!(m.title || m.summary || edited[p.slug]);
        return '<div class="bl-row' + (on ? "" : " off") + '">' +
          '<div><h3>' + esc(m.title || p.title) + '</h3><small>' + fmt(p.date) + (on ? "" : " · hidden") + (changed ? '<span class="edited">Edited</span>' : "") + '</small></div>' +
          '<label class="switch"><input type="checkbox" data-on="' + esc(p.slug) + '"' + (on ? " checked" : "") + '><span>' + (on ? "On" : "Off") + '</span></label>' +
          '<button type="button" class="btn ghost small" data-edit="' + esc(p.slug) + '">Edit</button></div>';
      }).join("");
    }

    function saveMeta(next) {
      return sb.from("site_content").upsert({ key: "blogPosts", value: next }).then(function (r) {
        if (r.error) throw r.error;
        meta = next;
      });
    }

    $("#bl-list").addEventListener("change", function (e) {
      var t = e.target.closest("[data-on]");
      if (!t) return;
      var slug = t.getAttribute("data-on"), next = JSON.parse(JSON.stringify(meta));
      next[slug] = Object.assign({}, next[slug] || {}, { on: t.checked });
      t.disabled = true;
      saveMeta(next).then(function () {
        draw();
        A.toast(t.checked ? "Post is on" : "Post hidden from the site");
      }).catch(function (err) { t.checked = !t.checked; t.disabled = false; A.setMsg($("#bl-msg"), A.friendly(err), true); });
    });
    $("#bl-list").addEventListener("click", function (e) {
      var b = e.target.closest("[data-edit]");
      if (b) openPost(b.getAttribute("data-edit"));
    });

    /* ---------- editor ---------- */
    var LOCK = [
      ["[data-photo]", "Photo"], ["figure", "Photo or chart"], ["[id]:empty", "Calculator"],
      ["script", "Code"], ["iframe", "Embedded content"], [".hbars", "Chart"]
    ];
    function lockBlocks(root) {
      Array.prototype.forEach.call(root.children, function (el) {
        for (var i = 0; i < LOCK.length; i++) {
          if (el.matches(LOCK[i][0])) {
            el.setAttribute("contenteditable", "false");
            el.classList.add("locked");
            el.setAttribute("data-lock", LOCK[i][1] + (el.getAttribute("data-alt") ? ": " + el.getAttribute("data-alt") : "") + " (locked)");
            if (el.matches("[data-photo]") && !el.textContent) el.innerHTML = "";
            return;
          }
        }
      });
    }
    function cleanHTML() {
      var c = $("#bl-body").cloneNode(true);
      c.querySelectorAll(".locked").forEach(function (el) {
        el.removeAttribute("contenteditable"); el.classList.remove("locked"); el.removeAttribute("data-lock");
        if (!el.className) el.removeAttribute("class");
      });
      c.querySelectorAll("[style]").forEach(function (el) { if (!el.closest("figure, .table-wrap, .callout")) el.removeAttribute("style"); });
      c.querySelectorAll("span:not([class]):not([itemprop])").forEach(function (sp) { sp.replaceWith.apply(sp, sp.childNodes); });
      c.querySelectorAll("p, h2, h3, li").forEach(function (el) { if (!el.textContent.trim() && !el.querySelector("img, br + *")) el.remove(); });
      c.querySelectorAll("font, script").forEach(function (el) { el.remove(); });
      return "\n" + c.innerHTML.trim() + "\n";
    }
    function fetchOriginal(slug) {
      return fetch("blog-" + slug + ".html?raw=1", { cache: "no-store" }).then(function (r) {
        if (!r.ok) throw new Error("Couldn't load the original post.");
        return r.text();
      }).then(function (html) {
        var doc = new DOMParser().parseFromString(html, "text/html");
        var body = doc.querySelector("article .post-body");
        if (!body) throw new Error("This post can't be edited here yet.");
        return { body: body.innerHTML, title: (doc.querySelector("article h1") || {}).textContent || "" };
      });
    }
    function fill(html) {
      var box = $("#bl-body");
      box.innerHTML = html;
      lockBlocks(box);
    }
    function openPost(slug) {
      var p = posts.find(function (x) { return x.slug === slug; });
      if (!p) return;
      cur = p;
      var m = meta[slug] || {};
      $("#bl-list-view").hidden = true; $("#bl-edit-view").hidden = false;
      $("#bl-etitle").textContent = "Edit post";
      $("#bl-title").value = m.title || p.title;
      $("#bl-summary").value = m.summary || p.summary || "";
      $("#bl-view").href = "blog-" + slug + ".html";
      A.setMsg($("#bl-emsg"), "");
      $("#bl-body").innerHTML = '<p class="muted">Loading the post…</p>';
      window.scrollTo(0, 0);
      var saved = edited[slug] && edited[slug].html;
      (saved ? Promise.resolve({ body: saved }) : fetchOriginal(slug)).then(function (o) { fill(o.body); })
        .catch(function (e) { $("#bl-body").innerHTML = ""; A.setMsg($("#bl-emsg"), e.message, true); });
    }
    function closeEditor() { cur = null; $("#bl-edit-view").hidden = true; $("#bl-list-view").hidden = false; draw(); }
    $("#bl-back").addEventListener("click", closeEditor);

    // Toolbar
    try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch (e) {}
    $(".bl-tools").addEventListener("mousedown", function (e) { if (e.target.closest("button")) e.preventDefault(); });
    $(".bl-tools").addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      $("#bl-body").focus();
      if (b.dataset.cmd) document.execCommand(b.dataset.cmd, false, null);
      else if (b.dataset.block) document.execCommand("formatBlock", false, b.dataset.block);
      else if (b.dataset.link) {
        var url = window.prompt("Link to (a full web address, or a page like hard-parts.html):", "https://");
        if (url && url !== "https://") document.execCommand("createLink", false, url.trim());
      }
    });
    // Paste as plain text so formatting from other sites doesn't come along
    $("#bl-body").addEventListener("paste", function (e) {
      var t = (e.clipboardData || window.clipboardData).getData("text/plain");
      if (t == null) return;
      e.preventDefault();
      document.execCommand("insertText", false, t);
    });

    $("#bl-save").addEventListener("click", function () {
      if (!cur) return;
      var slug = cur.slug, msg = $("#bl-emsg");
      var title = $("#bl-title").value.trim(), summary = $("#bl-summary").value.trim();
      if (!title) { A.setMsg(msg, "Give the post a title.", true); $("#bl-title").focus(); return; }
      var html = cleanHTML();
      if (html.replace(/<[^>]+>/g, "").trim().length < 40) { A.setMsg(msg, "The post looks empty. Add some text or use Restore original.", true); return; }
      var next = JSON.parse(JSON.stringify(meta));
      var m = Object.assign({}, next[slug] || {});
      if (title !== cur.title) m.title = title; else delete m.title;
      if (summary !== (cur.summary || "")) m.summary = summary; else delete m.summary;
      next[slug] = m;
      var btn = $("#bl-save"); btn.disabled = true;
      A.setMsg(msg, "Saving…");
      sb.from("site_content").upsert({ key: "post:" + slug, value: { html: html, updated: new Date().toISOString() } }).then(function (r) {
        if (r.error) throw r.error;
        edited[slug] = { html: html };
        return saveMeta(next);
      }).then(function () {
        A.setMsg(msg, "Saved. It shows on the site within a minute.");
        A.toast("Post saved");
      }).catch(function (err) { A.setMsg(msg, A.friendly(err), true); }).then(function () { btn.disabled = false; });
    });

    $("#bl-restore").addEventListener("click", function () {
      if (!cur) return;
      if (!window.confirm("Put this post back the way it was first published? Your edits to the title, summary and text will be removed.")) return;
      var slug = cur.slug, msg = $("#bl-emsg");
      var next = JSON.parse(JSON.stringify(meta));
      if (next[slug]) { delete next[slug].title; delete next[slug].summary; }
      sb.from("site_content").upsert({ key: "post:" + slug, value: { html: null, updated: new Date().toISOString() } }).then(function (r) {
        if (r.error) throw r.error;
        delete edited[slug];
        return saveMeta(next);
      }).then(function () {
        $("#bl-title").value = cur.title; $("#bl-summary").value = cur.summary || "";
        return fetchOriginal(slug).then(function (o) { fill(o.body); });
      }).then(function () { A.setMsg(msg, "Restored to the original."); })
        .catch(function (err) { A.setMsg(msg, A.friendly(err), true); });
    });

    $("#tab-blog").addEventListener("click", function () { if (!cur) load(); });
    load();
  }
  if (window.ADM && window.ADM.ready) start();
  else document.addEventListener("adm:ready", start);
})();
