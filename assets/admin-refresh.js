/* Owner portal: pull down from the top of the page to refresh everything.
   Reloads the portal and comes back to the same tab. Warns first if something typed hasn't been saved. */
(function () {
  "use strict";
  var KEY = "adm_tab", NEED = 90, MAX = 140;
  var dirty = false, y0 = null, pull = 0, busy = false;

  document.addEventListener("input", function (e) { if (e.target && e.target.closest && e.target.closest("#view-app") && !e.target.closest("#panel-dash")) dirty = true; }, true);

  var bar = document.createElement("div");
  bar.className = "ptr"; bar.setAttribute("role", "status"); bar.setAttribute("aria-live", "polite"); bar.hidden = true;
  document.body.appendChild(bar);

  function activeTab() {
    var b = document.querySelector('.ad-tabs [role="tab"][aria-selected="true"]');
    return b ? b.id : "";
  }
  function skip(t) {
    return !!(t && t.closest && t.closest('input, textarea, select, [contenteditable="true"], .ad-tabs, dialog, [role="dialog"], .modal, .lightbox'));
  }
  function atTop() { return (window.scrollY || document.documentElement.scrollTop || 0) <= 0; }
  function show(p) {
    bar.hidden = false;
    bar.style.transform = "translateY(" + Math.round(Math.min(p, MAX) - 56) + "px)";
    bar.textContent = p >= NEED ? "Release to refresh" : "Pull down to refresh";
    bar.classList.toggle("ready", p >= NEED);
  }
  function hide() { bar.hidden = true; bar.classList.remove("ready"); }

  function refresh() {
    if (dirty && !window.confirm("You have changes that aren't saved. Refresh anyway?")) { hide(); return; }
    busy = true;
    bar.hidden = false; bar.style.transform = "translateY(0)"; bar.textContent = "Refreshing…"; bar.classList.add("ready");
    try { sessionStorage.setItem(KEY, activeTab()); } catch (e) {}
    setTimeout(function () { window.location.reload(); }, 250);
  }

  document.addEventListener("touchstart", function (e) {
    if (busy || e.touches.length !== 1 || !atTop() || skip(e.target)) { y0 = null; return; }
    y0 = e.touches[0].clientY; pull = 0;
  }, { passive: true });
  document.addEventListener("touchmove", function (e) {
    if (y0 === null || busy) return;
    var dy = e.touches[0].clientY - y0;
    if (dy <= 0 || !atTop()) { if (pull) { pull = 0; hide(); } if (dy <= 0) y0 = null; return; }
    pull = dy * 0.6;
    if (e.cancelable) e.preventDefault();
    show(pull);
  }, { passive: false });
  function end() {
    if (y0 === null || busy) { y0 = null; return; }
    var go = pull >= NEED; y0 = null; pull = 0;
    if (go) refresh(); else hide();
  }
  document.addEventListener("touchend", end, { passive: true });
  document.addEventListener("touchcancel", function () { y0 = null; pull = 0; hide(); }, { passive: true });

  // After a refresh, go back to the tab you were on.
  document.addEventListener("adm:ready", function () {
    var id = null;
    try { id = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch (e) {}
    var b = id && document.getElementById(id);
    if (b) b.click();
  });
})();
