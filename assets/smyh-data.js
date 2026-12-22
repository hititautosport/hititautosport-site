/* Show Me Your Headlights: starting settings.
   Shared by /showmeyourheadlights and the owner portal's SMYH tab. Anything saved in the portal
   (site_content, key "smyh") replaces what's here; this is the backup if the database can't be reached. */
(function () {
  "use strict";
  var D = {
    booking: { on: true, closedMessage: "I'm not taking bookings right now. Text me and I'll let you know when I'm open." },
    phone: "(704) 326-1245",
    text: {
      place: "Triad, NC",
      areas: "Greensboro · High Point · Lexington · Thomasville",
      kicker: "Let's see 'em.",
      headline: "Cloudy, yellow headlights",
      headlineRed: "made clear again.",
      lede: "I come to you, take the lens back to clear and seal it with a GlasWeld UV hard coat. That's factory-level protection you can't buy at the parts store.",
      fact1: "I come to you", fact2: "GlasWeld UV hard coat", fact3: "1 to 5 year warranty",
      baIntro: "Real jobs, same headlight. Slide to see the difference.",
      packIntro: "Every package ends with the GlasWeld UV hard coat. Not sure which one you need? Send me photos and I'll tell you.",
      packNote: "Prices cover both headlights, left and right. Fog lights and oversized lights, like on an F-250 or other big trucks, are extra. Final package and price are set once I see the lights in person.",
      coatHead: "Not a wipe-on sealer. A real hard coat.",
      coat1: "Headlights go yellow when the factory UV coating wears off and the sun gets to the bare plastic. Sanding them clear is only half the job. If nothing goes back on, they fog right back up.",
      coat2: "I finish every lens with a GlasWeld UV hard coat, a pro-only product that puts back the kind of protection your headlights had from the factory.",
      step1: "Send a photo of your headlights by text or email.",
      step2: "Choose from my open days and times. I'll text you to confirm it and the price.",
      step3: "At home or at work, within about 20 miles of Trinity. Greensboro, High Point, Lexington and everywhere in between.",
      bookIntro: "Pick your package and a time that works. I'll text you to lock it in, and you'll know the price before I start.",
      fine: "Results vary. Restoration may not remove haze or moisture inside the lens, cracks or crazing, deep pitting, delamination or discoloration within the plastic. Final package and price are set after inspection."
    },
    packages: [
      { name: "Quick Flash", blurb: "Light haze, coating mostly intact", price: 130, warranty: "1 year warranty", star: false, bullets: ["Light correction", "Factory coating mostly intact", "GlasWeld UV hard coat"] },
      { name: "Full Reveal", blurb: "Yellowed and cloudy, the usual", price: 170, warranty: "3 year warranty", star: true, bullets: ["Multi-stage correction", "Complete restoration", "GlasWeld UV hard coat"] },
      { name: "Bare It All", blurb: "The worst ones on the road", price: 230, warranty: "5 year warranty", star: false, bullets: ["Heavy oxidation or failed coating", "Coarse sanding and extra passes", "GlasWeld UV hard coat"] }
    ],
    extras: { fog: null, big: null },
    /* hours: what's set in the portal, 0 is Sunday. days: the start times worked out from them. 24-hour times. */
    schedule: {
      hours: {
        "0": { on: false, first: "12:00", last: "16:00", gap: 120 }, "1": { on: false, first: "17:30", last: "19:00", gap: 90 },
        "2": { on: true, first: "17:30", last: "19:00", gap: 90 }, "3": { on: true, first: "17:30", last: "19:00", gap: 90 },
        "4": { on: true, first: "17:30", last: "19:00", gap: 90 }, "5": { on: true, first: "17:30", last: "19:00", gap: 90 },
        "6": { on: true, first: "08:00", last: "14:00", gap: 120 }
      },
      days: { "0": [], "1": [], "2": ["17:30", "19:00"], "3": ["17:30", "19:00"], "4": ["17:30", "19:00"], "5": ["17:30", "19:00"], "6": ["08:00", "10:00", "12:00", "14:00"] },
      blocked: ["2026-12-24", "2026-12-25", "2027-01-01"], leadDays: 1, weeksOut: 3
    },
    gallery: [
      { before: "images/headlights/silver-before.jpg", after: "images/headlights/silver-after.jpg", caption: "Peeling factory coating, taken all the way back" },
      { before: "images/headlights/van-before.jpg", after: "images/headlights/van-after.jpg", caption: "Yellowed work van, back to clear" }
    ]
  };
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  window.SMYH = {
    defaults: D,
    rides: ["Car", "SUV", "Truck / van", "Big truck"],
    // Saved settings on top of the starting ones. Blank wording falls back to the original.
    merge: function (live) {
      var c = copy(D); live = live || {};
      ["booking", "extras", "schedule"].forEach(function (k) { if (live[k]) Object.keys(live[k]).forEach(function (f) { c[k][f] = live[k][f]; }); });
      if (live.text) Object.keys(live.text).forEach(function (f) { if (String(live.text[f] || "").trim()) c.text[f] = live.text[f]; });
      if (live.phone) c.phone = live.phone;
      if (Array.isArray(live.packages) && live.packages.length) c.packages = live.packages;
      if (Array.isArray(live.gallery)) c.gallery = live.gallery;
      return copy(c);
    },
    // Start times for one day: first job, then every gap minutes up to the last.
    starts: function (h) {
      function m(t) { var p = String(t || "").split(":"); return p.length === 2 ? +p[0] * 60 + +p[1] : NaN; }
      var out = [], a = m(h.first), z = m(h.last), g = Math.max(30, +h.gap || 90);
      if (h.on) for (; a <= z; a += g) out.push(("0" + Math.floor(a / 60)).slice(-2) + ":" + ("0" + a % 60).slice(-2));
      return out;
    },
    time: function (t) { var p = String(t || "").split(":"), h = +p[0]; return ((h % 12) || 12) + ":" + p[1] + (h < 12 ? " AM" : " PM"); },
    day: function (iso, opts) { var p = String(iso).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString("en-US", opts || { weekday: "short", month: "short", day: "numeric" }); },
    // Today plus n days, as YYYY-MM-DD in North Carolina time.
    addDays: function (n) {
      var p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()).split("-");
      return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)).toISOString().slice(0, 10);
    }
  };
})();
