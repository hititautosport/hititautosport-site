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
    var filePosts = ((window.HIA || {}).blog || []).slice();
    var posts = [];
    var meta = {}, edited = {}, cur = null, cover = "", draftId = "";
    function allPosts() {
      var written = Object.keys(meta).filter(function (k) { var o = meta[k]; return o && o.custom && !o.deleted; })
        .map(function (k) { var o = meta[k]; return { slug: k, custom: true, title: o.title || "", summary: o.summary || "", date: o.date || "", tags: o.tags || [], image: o.image || "" }; });
      posts = filePosts.concat(written).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    }
    function today() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }

    function fmt(d) { var p = String(d).split("-"); return ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+p[1] - 1] + " " + (+p[2]) + ", " + p[0]; }

    function load() {
      return sb.from("site_content").select("key,value").or("key.eq.blogPosts,key.like.post:*").then(function (r) {
        if (r.error) { A.setMsg($("#bl-msg"), A.friendly(r.error), true); return; }
        meta = {}; edited = {};
        (r.data || []).forEach(function (row) {
          if (row.key === "blogPosts") meta = row.value || {};
          else if (row.value && row.value.html) edited[row.key.slice(5)] = row.value;
        });
        allPosts(); draw();
      });
    }

    function draw() {
      var box = $("#bl-list");
      allPosts();
      if (!posts.length) { box.innerHTML = '<p class="muted">No posts yet.</p>'; return; }
      box.innerHTML = posts.map(function (p) {
        var m = meta[p.slug] || {}, on = m.on !== false;
        var changed = !p.custom && !!(m.title || m.summary || edited[p.slug]);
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
    function decoratePhotos(root) {
      root.querySelectorAll("figure.post-img").forEach(function (f) {
        f.setAttribute("contenteditable", "false");
        var cap = f.querySelector("figcaption"); if (cap) cap.setAttribute("contenteditable", "true");
        if (!f.querySelector(".bl-x")) f.insertAdjacentHTML("afterbegin", '<button type="button" class="bl-x" aria-label="Remove photo">Remove</button>');
      });
    }
    function lockBlocks(root) {
      decoratePhotos(root);
      Array.prototype.forEach.call(root.children, function (el) {
        if (el.matches("figure.post-img")) return;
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
      c.querySelectorAll(".bl-x").forEach(function (el) { el.remove(); });
      c.querySelectorAll("[contenteditable]").forEach(function (el) { el.removeAttribute("contenteditable"); });
      c.querySelectorAll(".post-img figcaption").forEach(function (el) { if (!el.textContent.trim()) el.remove(); });
      c.querySelectorAll(".locked").forEach(function (el) {
        el.removeAttribute("contenteditable"); el.classList.remove("locked"); el.removeAttribute("data-lock");
        if (!el.className) el.removeAttribute("class");
      });
      c.querySelectorAll("[style]").forEach(function (el) { if (!el.closest("figure:not(.post-img), .table-wrap, .callout")) el.removeAttribute("style"); });
      c.querySelectorAll("span:not([class]):not([itemprop])").forEach(function (sp) { sp.replaceWith.apply(sp, sp.childNodes); });
      c.querySelectorAll("p, h2, h3, li").forEach(function (el) { if (!el.textContent.trim() && !el.querySelector("img")) el.remove(); });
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
      showEditor(!!p.custom);
      $("#bl-etitle").textContent = "Edit post";
      draftId = slug;
      if (p.custom) {
        $("#bl-date").value = p.date || today(); $("#bl-tags").value = (p.tags || []).join(", ");
        setCover(p.image || ""); $("#bl-live").checked = m.on !== false;
      }
      $("#bl-title").value = m.title || p.title;
      $("#bl-summary").value = m.summary || p.summary || "";
      $("#bl-view").href = "blog-" + slug + ".html"; $("#bl-view").hidden = false;
      A.setMsg($("#bl-emsg"), "");
      $("#bl-body").innerHTML = '<p class="muted">Loading the post…</p>';
      window.scrollTo(0, 0);
      var saved = edited[slug] && edited[slug].html;
      if (p.custom) { fill(saved || "<p></p>"); return; }
      (saved ? Promise.resolve({ body: saved }) : fetchOriginal(slug)).then(function (o) { fill(o.body); })
        .catch(function (e) { $("#bl-body").innerHTML = ""; A.setMsg($("#bl-emsg"), e.message, true); });
    }
    function closeEditor() { cur = null; $("#bl-edit-view").hidden = true; $("#bl-list-view").hidden = false; draw(); }
    function showEditor(isNew) {
      $("#bl-list-view").hidden = true; $("#bl-edit-view").hidden = false;
      $(".bl-new-only").hidden = !isNew;
      $("#bl-restore").hidden = isNew;
      $("#bl-delete").hidden = !isNew;
      $("#bl-help").textContent = isNew ? "Write the post here. Use Add photo to drop a picture where the cursor is." : "Click into the text to edit it. Photos, charts and the calculator are locked (gray boxes) and stay where they are.";
    }
    function setCover(url) {
      cover = url || "";
      $("#bl-cover-img").style.backgroundImage = cover ? 'url("' + cover.replace(/"/g, "%22") + '")' : "";
      $("#bl-cover-remove").hidden = !cover;
    }
    $("#bl-new").addEventListener("click", function () {
      cur = { slug: null, custom: true, title: "", summary: "" };
      draftId = "new-" + Date.now().toString(36);
      showEditor(true);
      $("#bl-etitle").textContent = "New post";
      $("#bl-title").value = ""; $("#bl-summary").value = ""; $("#bl-date").value = today(); $("#bl-tags").value = "";
      $("#bl-live").checked = true; setCover("");
      $("#bl-view").removeAttribute("href"); $("#bl-view").hidden = true;
      A.setMsg($("#bl-emsg"), "");
      fill("<p></p>");
      window.scrollTo(0, 0); $("#bl-title").focus();
    });

    /* ---------- photos ---------- */
    function uploadPhoto(file) {
      return A.shrink(file).then(function (blob) {
        var type = blob.type || file.type;
        if (["image/jpeg", "image/png", "image/webp"].indexOf(type) < 0) throw new Error("Use a JPG or PNG photo.");
        var ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
        var path = "blog/" + draftId + "/" + Date.now() + "-" + Math.random().toString(36).slice(2, 7) + "." + ext;
        return sb.storage.from(A.BUCKET).upload(path, blob, { contentType: type, cacheControl: "604800", upsert: false }).then(function (r) {
          if (r.error) throw new Error("Photo upload failed: " + r.error.message);
          return sb.storage.from(A.BUCKET).getPublicUrl(path).data.publicUrl;
        });
      });
    }
    var savedRange = null;
    function rememberCursor() {
      var sel = window.getSelection();
      if (sel.rangeCount && $("#bl-body").contains(sel.getRangeAt(0).startContainer)) savedRange = sel.getRangeAt(0).cloneRange();
    }
    $("#bl-body").addEventListener("keyup", rememberCursor);
    $("#bl-body").addEventListener("mouseup", rememberCursor);
    $("#bl-body").addEventListener("click", function (e) {
      var x = e.target.closest(".bl-x");
      if (x) { e.preventDefault(); x.closest("figure").remove(); }
    });
    $("#bl-addimg").addEventListener("click", function () { rememberCursor(); $("#bl-imgfile").click(); });
    $("#bl-imgfile").addEventListener("change", function (e) {
      var f = (e.target.files || [])[0]; e.target.value = "";
      if (!f) return;
      var msg = $("#bl-emsg");
      A.setMsg(msg, "Uploading photo…");
      uploadPhoto(f).then(function (url) {
        var fig = document.createElement("figure");
        fig.className = "post-img";
        fig.innerHTML = '<img src="' + esc(url) + '" alt="" loading="lazy"><figcaption></figcaption>';
        var body = $("#bl-body"), block = null;
        if (savedRange) { block = savedRange.startContainer; while (block && block.parentNode !== body) block = block.parentNode; }
        if (block) block.after(fig); else body.appendChild(fig);
        if (!fig.nextElementSibling) fig.insertAdjacentHTML("afterend", "<p><br></p>");
        decoratePhotos(body);
        A.setMsg(msg, "Photo added. Click under it to keep writing.");
      }).catch(function (err) { A.setMsg(msg, err.message || "That photo couldn't upload.", true); });
    });
    $("#bl-cover-file").addEventListener("change", function (e) {
      var f = (e.target.files || [])[0]; e.target.value = "";
      if (!f) return;
      A.setMsg($("#bl-emsg"), "Uploading cover photo…");
      uploadPhoto(f).then(function (url) { setCover(url); A.setMsg($("#bl-emsg"), "Cover photo added."); })
        .catch(function (err) { A.setMsg($("#bl-emsg"), err.message || "That photo couldn't upload.", true); });
    });
    $("#bl-cover-remove").addEventListener("click", function () { setCover(""); });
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

    function freeSlug(title) {
      var base = (A.slug ? A.slug(title) : title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")).slice(0, 60).replace(/-+$/, "") || "post";
      var taken = function (k) { return filePosts.some(function (p) { return p.slug === k; }) || !!meta[k] || k === "post"; };
      var k = base, n = 2;
      while (taken(k)) k = base + "-" + n++;
      return k;
    }
    function saveWritten() {
      var msg = $("#bl-emsg");
      var title = $("#bl-title").value.trim(), summary = $("#bl-summary").value.trim();
      var date = $("#bl-date").value || today();
      var tags = $("#bl-tags").value.split(",").map(function (t) { return t.trim(); }).filter(Boolean).slice(0, 8);
      if (!title) { A.setMsg(msg, "Give the post a title.", true); $("#bl-title").focus(); return; }
      if (!summary) { A.setMsg(msg, "Add a short summary. It shows on the post card and in Google.", true); $("#bl-summary").focus(); return; }
      var html = cleanHTML();
      if (html.replace(/<[^>]+>/g, "").trim().length < 40) { A.setMsg(msg, "Write a little more before saving.", true); return; }
      var isNew = !cur.slug, slug = cur.slug || freeSlug(title);
      var next = JSON.parse(JSON.stringify(meta));
      next[slug] = { custom: true, on: $("#bl-live").checked, title: title, summary: summary, date: date, tags: tags, image: cover };
      var btn = $("#bl-save"); btn.disabled = true;
      A.setMsg(msg, "Saving…");
      sb.from("site_content").upsert({ key: "post:" + slug, value: { html: html, updated: new Date().toISOString() } }).then(function (r) {
        if (r.error) throw r.error;
        edited[slug] = { html: html };
        return saveMeta(next);
      }).then(function () {
        cur = { slug: slug, custom: true, title: title, summary: summary };
        $("#bl-etitle").textContent = "Edit post";
        $("#bl-view").href = "blog-" + slug + ".html"; $("#bl-view").hidden = false;
        A.setMsg(msg, ($("#bl-live").checked ? (isNew ? "Published. " : "Saved. ") + "It shows on the site within a minute." : "Saved as hidden. Switch on Live on the site when it's ready."));
        A.toast(isNew ? "Post saved" : "Post saved");
      }).catch(function (err) { A.setMsg(msg, A.friendly(err), true); }).then(function () { btn.disabled = false; });
    }
    $("#bl-delete").addEventListener("click", function () {
      if (!cur || !cur.slug) { closeEditor(); return; }
      if (!window.confirm("Delete this post? It comes off the site right away.")) return;
      var slug = cur.slug, next = JSON.parse(JSON.stringify(meta));
      next[slug] = Object.assign({}, next[slug] || {}, { deleted: true, on: false });
      saveMeta(next).then(function () { A.toast("Post deleted"); closeEditor(); })
        .catch(function (err) { A.setMsg($("#bl-emsg"), A.friendly(err), true); });
    });

    $("#bl-save").addEventListener("click", function () {
      if (!cur) return;
      if (cur.custom) { saveWritten(); return; }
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
